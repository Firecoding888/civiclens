'use client';

import dynamic from 'next/dynamic';
import {
  CameraIcon,
  FileAudioIcon,
  MicIcon,
  SquareIcon,
  Trash2Icon,
  UploadIcon,
  WandSparklesIcon,
  XIcon,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { Textarea } from '@/components/ui/textarea';
import {
  AUDIO_MAX_DURATION_MS,
  type VoiceLanguageHint,
} from '@/core/domain/report-intake';
import {
  compressAndStripExif,
  formatBytesKb,
  formatDurationMmSs,
  type CompressedPhotoResult,
} from '@/components/report/media-utils';
import type { VoiceRecorderState } from '@/components/report/useVoiceRecorder';
import { useI18n } from '@/lib/i18n/I18nProvider';
import { cn } from '@/lib/utils';

const ReportLocationPicker = dynamic(
  () => import('@/components/report/ReportLocationPicker'),
  {
    ssr: false,
    loading: () => <Skeleton className="h-64 w-full rounded-2xl" />,
  },
);

export interface StepCaptureProps {
  photo: CompressedPhotoResult | null;
  onPhotoChange: (photo: CompressedPhotoResult | null) => void;
  descriptionText: string;
  onDescriptionChange: (value: string) => void;
  languageHint: VoiceLanguageHint;
  onLanguageHintChange: (value: VoiceLanguageHint) => void;
  voiceRecorder: VoiceRecorderState;
  hasTranscript: boolean;
  lat: number;
  lng: number;
  onLocationChange: (coords: { lat: number; lng: number }) => void;
  isBusy: boolean;
  statusMessage: string | null;
  errorMessage: string | null;
  onRunPrimaryAction: () => void;
  onSkipToManualReview: () => void;
}

export function StepCapture({
  photo,
  onPhotoChange,
  descriptionText,
  onDescriptionChange,
  languageHint,
  onLanguageHintChange,
  voiceRecorder,
  hasTranscript,
  lat,
  lng,
  onLocationChange,
  isBusy,
  statusMessage,
  errorMessage,
  onRunPrimaryAction,
  onSkipToManualReview,
}: StepCaptureProps) {
  const { locale, t } = useI18n();
  const photoInputRef = useRef<HTMLInputElement | null>(null);
  const audioInputRef = useRef<HTMLInputElement | null>(null);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [compressing, setCompressing] = useState(false);
  const [isDraggingPhoto, setIsDraggingPhoto] = useState(false);
  const photoPreviewUrl = useMemo(
    () => (photo ? URL.createObjectURL(photo.file) : null),
    [photo],
  );

  useEffect(() => {
    if (!photoPreviewUrl) {
      return;
    }
    return () => {
      URL.revokeObjectURL(photoPreviewUrl);
    };
  }, [photoPreviewUrl]);

  const handlePhotoSelect = async (file: File | undefined) => {
    if (!file) return;
    setPhotoError(null);
    setCompressing(true);
    try {
      const compressed = await compressAndStripExif(file);
      onPhotoChange(compressed);
    } catch (err) {
      const code = err instanceof Error ? err.message : '';
      if (code === 'PHOTO_TOO_LARGE') {
        setPhotoError(t.reportWizard.photoTooLarge);
      } else {
        setPhotoError(t.reportWizard.photoInvalidType);
      }
    } finally {
      setCompressing(false);
      if (photoInputRef.current) {
        photoInputRef.current.value = '';
      }
    }
  };

  const handleAudioFileSelect = (file: File | undefined) => {
    if (!file) return;
    voiceRecorder.setUploadedAudio(file);
    if (audioInputRef.current) {
      audioInputRef.current.value = '';
    }
  };

  const hasAudio = Boolean(voiceRecorder.audioBlob);
  const needsTranscribeFirst = hasAudio && !hasTranscript;
  const canProceed =
    Boolean(photo) ||
    descriptionText.trim().length > 0 ||
    hasAudio;

  const languageOptions: ReadonlyArray<{
    value: VoiceLanguageHint;
    label: string;
  }> = [
    { value: 'auto', label: t.reportWizard.languageAuto },
    { value: 'hi-IN', label: t.reportWizard.languageHindi },
    { value: 'en-IN', label: t.reportWizard.languageEnglish },
  ];

  const voiceErrorLabel =
    voiceRecorder.error === 'too_large'
      ? t.reportWizard.audioTooLarge
      : voiceRecorder.error === 'invalid_type'
        ? t.reportWizard.audioInvalidType
        : voiceRecorder.error === 'unsupported'
          ? t.reportWizard.audioUnsupported
          : voiceRecorder.error === 'permission_denied'
            ? locale === 'hi'
              ? 'माइक्रोफ़ोन अनुमति नहीं मिली। कृपया ऑडियो फ़ाइल अपलोड करें।'
              : 'Microphone permission denied. Please upload an audio file instead.'
            : voiceRecorder.error
              ? t.reportWizard.statusFailed
              : null;

  return (
    <div className="min-w-0 max-w-full space-y-6">
      <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,300px),1fr))] gap-6">
        {/* Photo Evidence Card */}
        <Card className="min-w-0 max-w-full border border-border bg-card shadow-[var(--shadow-card)]">
          <CardHeader className="px-6">
            <CardTitle className="flex items-center gap-2 font-display text-[24px] leading-[1.3] font-semibold text-foreground">
              <CameraIcon aria-hidden="true" className="size-5 shrink-0 text-primary" />
              <span className="min-w-0 break-words [overflow-wrap:anywhere]">
                {t.reportWizard.photoHeading}
              </span>
            </CardTitle>
            <p className="text-[14px] leading-[1.5] font-normal text-muted-foreground break-words [overflow-wrap:anywhere]">
              {t.reportWizard.photoHint}
            </p>
          </CardHeader>
          <CardContent className="space-y-4 px-6">
            <input
              ref={photoInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="sr-only"
              onChange={(e) => void handlePhotoSelect(e.target.files?.[0])}
              aria-label={t.reportWizard.photoHeading}
            />

            {photo && photoPreviewUrl ? (
              <div className="space-y-3">
                <div className="relative aspect-[16/10] w-full overflow-hidden rounded-2xl border border-border bg-muted/30">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={photoPreviewUrl}
                    alt={t.reportWizard.photoHeading}
                    className="h-full w-full object-cover"
                  />
                  <button
                    type="button"
                    disabled={isBusy || compressing}
                    onClick={() => {
                      setPhotoError(null);
                      onPhotoChange(null);
                    }}
                    aria-label={t.reportWizard.photoRemove}
                    className="absolute top-2.5 right-2.5 inline-flex size-9 items-center justify-center rounded-full border border-border bg-card/90 text-foreground shadow-sm backdrop-blur-sm transition-colors hover:bg-card hover:text-destructive focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:opacity-50"
                  >
                    <XIcon aria-hidden="true" className="size-4" />
                  </button>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <Badge className="min-h-7 max-w-full rounded-full border border-mint-border bg-mint px-3 py-1 text-[14px] leading-[1.5] font-semibold text-mint-ink tabular-nums whitespace-normal break-words [overflow-wrap:anywhere]">
                    {t.reportWizard.photoCompressedTemplate.replace(
                      '{sizeKb}',
                      formatBytesKb(photo.compressedBytes),
                    )}
                  </Badge>
                  <Button
                    type="button"
                    variant="outline"
                    disabled={isBusy || compressing}
                    onClick={() => photoInputRef.current?.click()}
                    className="min-h-11 rounded-xl px-4 text-[14px] leading-[1.5] font-semibold"
                  >
                    <UploadIcon aria-hidden="true" className="size-4" />
                    {t.reportWizard.photoReplace}
                  </Button>
                </div>
              </div>
            ) : (
              <button
                type="button"
                disabled={isBusy || compressing}
                onClick={() => photoInputRef.current?.click()}
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDraggingPhoto(true);
                }}
                onDragLeave={() => setIsDraggingPhoto(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setIsDraggingPhoto(false);
                  void handlePhotoSelect(e.dataTransfer.files?.[0]);
                }}
                className={cn(
                  'flex min-h-48 w-full flex-col items-center justify-center gap-3 rounded-2xl border-2 border-dashed p-6 text-center transition-[border-color,background-color,transform] focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:outline-none disabled:opacity-50',
                  isDraggingPhoto
                    ? 'border-primary bg-primary/8 scale-[1.01]'
                    : 'border-border bg-muted/25 hover:border-primary/50 hover:bg-primary/5',
                )}
              >
                <div className="flex size-12 items-center justify-center rounded-full border border-border bg-card text-primary shadow-[var(--shadow-card)]">
                  <UploadIcon aria-hidden="true" className="size-5" />
                </div>
                <span className="text-[16px] leading-[1.5] font-semibold text-foreground break-words [overflow-wrap:anywhere]">
                  {compressing
                    ? locale === 'hi'
                      ? 'फोटो तैयार हो रही है...'
                      : 'Preparing photo...'
                    : t.reportWizard.photoDropLabel}
                </span>
              </button>
            )}

            {photoError && (
              <p
                role="alert"
                className="rounded-xl border border-[var(--status-error-border)] bg-[var(--status-error-bg)] px-3 py-2 text-[14px] leading-[1.5] font-normal text-destructive break-words [overflow-wrap:anywhere]"
              >
                {photoError}
              </p>
            )}
          </CardContent>
        </Card>

        {/* Description & Voice Card */}
        <Card className="min-w-0 max-w-full border border-border bg-card shadow-[var(--shadow-card)]">
          <CardHeader className="px-6">
            <CardTitle className="flex items-center gap-2 font-display text-[24px] leading-[1.3] font-semibold text-foreground">
              <MicIcon aria-hidden="true" className="size-5 shrink-0 text-primary" />
              <span className="min-w-0 break-words [overflow-wrap:anywhere]">
                {t.reportWizard.voiceHeading}
              </span>
            </CardTitle>
            <p className="text-[14px] leading-[1.5] font-normal text-muted-foreground break-words [overflow-wrap:anywhere]">
              {t.reportWizard.voiceHint}
            </p>
          </CardHeader>
          <CardContent className="space-y-5 px-6">
            <div className="space-y-2">
              <label
                htmlFor="report-description"
                className="block text-[14px] leading-[1.5] font-semibold text-foreground"
              >
                {t.reportWizard.descriptionLabel}
              </label>
              <Textarea
                id="report-description"
                value={descriptionText}
                onChange={(e) => onDescriptionChange(e.target.value)}
                placeholder={t.reportWizard.descriptionPlaceholder}
                rows={4}
                maxLength={2000}
                className="min-h-28 rounded-xl bg-card px-3 py-2.5 text-[16px] leading-[1.5] font-normal text-foreground"
              />
            </div>

            <div className="space-y-3 rounded-2xl border border-border bg-muted/25 p-4">
              <div
                role="group"
                aria-label={t.reportWizard.voiceHeading}
                className="flex flex-wrap gap-2"
              >
                {languageOptions.map((opt) => {
                  const active = languageHint === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      aria-pressed={active}
                      disabled={isBusy || voiceRecorder.isRecording}
                      onClick={() => onLanguageHintChange(opt.value)}
                      className={cn(
                        'min-h-12 rounded-full border px-4 py-2 text-[14px] leading-[1.5] font-semibold transition-colors',
                        'focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:outline-none disabled:opacity-50',
                        active
                          ? 'border-primary bg-primary text-primary-foreground'
                          : 'border-border bg-card text-foreground hover:bg-muted',
                      )}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {voiceRecorder.isRecording ? (
                  <Button
                    type="button"
                    variant="destructive"
                    onClick={voiceRecorder.stopRecording}
                    className="min-h-12 rounded-xl bg-destructive px-4 text-[14px] leading-[1.5] font-semibold text-destructive-foreground hover:bg-destructive/90"
                  >
                    <SquareIcon aria-hidden="true" className="size-4" />
                    <span>{t.reportWizard.recordStop}</span>
                  </Button>
                ) : (
                  <Button
                    type="button"
                    variant="outline"
                    disabled={isBusy || !voiceRecorder.isSupported}
                    onClick={() => void voiceRecorder.startRecording()}
                    className="min-h-12 rounded-xl bg-card px-4 text-[14px] leading-[1.5] font-semibold text-foreground hover:bg-muted"
                  >
                    <MicIcon aria-hidden="true" className="size-4" />
                    <span>{t.reportWizard.recordStart}</span>
                  </Button>
                )}

                <input
                  ref={audioInputRef}
                  type="file"
                  accept=".webm,.mp4,.m4a,.wav,.mp3,audio/*"
                  className="sr-only"
                  onChange={(e) => handleAudioFileSelect(e.target.files?.[0])}
                  aria-label={t.reportWizard.uploadAudioFallback}
                />
                <Button
                  type="button"
                  variant="outline"
                  disabled={isBusy || voiceRecorder.isRecording}
                  onClick={() => audioInputRef.current?.click()}
                  className="min-h-12 rounded-xl bg-card px-4 text-[14px] leading-[1.5] font-semibold text-foreground hover:bg-muted"
                >
                  <FileAudioIcon aria-hidden="true" className="size-4" />
                  <span>{t.reportWizard.uploadAudioFallback}</span>
                </Button>

                {voiceRecorder.isRecording && (
                  <span
                    role="status"
                    aria-live="polite"
                    className="inline-flex min-h-12 items-center gap-2 rounded-full border border-[var(--status-error-border)] bg-[var(--status-error-bg)] px-3.5 text-[14px] leading-[1.5] font-semibold text-destructive tabular-nums"
                  >
                    <span className="size-2 rounded-full bg-destructive motion-safe:animate-pulse" aria-hidden="true" />
                    <span>{t.reportWizard.recordingLabel}</span>
                    <span>
                      {formatDurationMmSs(voiceRecorder.durationMs)} /{' '}
                      {formatDurationMmSs(AUDIO_MAX_DURATION_MS)}
                    </span>
                  </span>
                )}
              </div>

              {!voiceRecorder.isSupported && !hasAudio && (
                <p className="text-[14px] leading-[1.5] font-normal text-muted-foreground break-words [overflow-wrap:anywhere]">
                  {t.reportWizard.audioUnsupported}
                </p>
              )}

              {voiceRecorder.previewUrl && (
                <div className="space-y-2 rounded-xl border border-border bg-card p-3">
                  <audio
                    controls
                    src={voiceRecorder.previewUrl}
                    className="w-full"
                    preload="metadata"
                  />
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[14px] leading-[1.5] font-normal text-muted-foreground tabular-nums">
                      {voiceRecorder.durationMs > 0
                        ? formatDurationMmSs(voiceRecorder.durationMs)
                        : formatBytesKb(voiceRecorder.audioBlob?.size ?? 0) + ' KB'}
                    </span>
                    <Button
                      type="button"
                      variant="ghost"
                      disabled={isBusy}
                      onClick={voiceRecorder.clearRecording}
                      className="min-h-12 rounded-xl px-3 text-[14px] leading-[1.5] font-semibold text-destructive hover:bg-[var(--status-error-bg)] hover:text-destructive"
                    >
                      <Trash2Icon aria-hidden="true" className="size-4" />
                      <span>{t.reportWizard.audioRemove}</span>
                    </Button>
                  </div>
                </div>
              )}

              {voiceErrorLabel && (
                <p
                  role="alert"
                  className="rounded-xl border border-[var(--status-error-border)] bg-[var(--status-error-bg)] px-3 py-2 text-[14px] leading-[1.5] font-normal text-destructive break-words [overflow-wrap:anywhere]"
                >
                  {voiceErrorLabel}
                </p>
              )}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Location Picker Card */}
      <Card className="min-w-0 max-w-full border border-border bg-card shadow-[var(--shadow-card)]">
        <CardHeader className="px-6">
          <CardTitle className="font-display text-[24px] leading-[1.3] font-semibold text-foreground break-words [overflow-wrap:anywhere]">
            {t.reportWizard.locationHeading}
          </CardTitle>
        </CardHeader>
        <CardContent className="px-6">
          <ReportLocationPicker
            lat={lat}
            lng={lng}
            onChange={onLocationChange}
          />
        </CardContent>
      </Card>

      {statusMessage && (
        <p
          role="status"
          aria-live="polite"
          className="rounded-xl border border-mint-border bg-mint px-4 py-3 text-[14px] leading-[1.5] font-semibold text-mint-ink break-words [overflow-wrap:anywhere]"
        >
          {statusMessage}
        </p>
      )}

      {errorMessage && (
        <p
          role="alert"
          className="rounded-xl border border-destructive/20 bg-[var(--status-error-bg)] px-4 py-3 text-[14px] leading-[1.5] font-normal text-destructive break-words [overflow-wrap:anywhere]"
        >
          {errorMessage}
        </p>
      )}

      <div className="flex min-w-0 flex-wrap items-center justify-between gap-3">
        <Button
          type="button"
          variant="outline"
          disabled={isBusy}
          onClick={onSkipToManualReview}
          className="min-h-12 rounded-xl px-5 text-[14px] leading-[1.5] font-semibold"
        >
          {locale === 'hi' ? 'मैनुअल समीक्षा पर जाएं' : 'Continue to Review'}
        </Button>

        <Button
          type="button"
          disabled={isBusy || voiceRecorder.isRecording || !canProceed}
          onClick={onRunPrimaryAction}
          className="min-h-12 rounded-xl bg-foreground px-6 text-[16px] leading-[1.5] font-semibold text-card shadow-[var(--shadow-card)] hover:bg-foreground/90"
        >
          <WandSparklesIcon aria-hidden="true" className="size-4" />
          <span>
            {needsTranscribeFirst
              ? t.reportWizard.transcribeFirstCta
              : t.reportWizard.analyzeCta}
          </span>
        </Button>
      </div>
    </div>
  );
}
