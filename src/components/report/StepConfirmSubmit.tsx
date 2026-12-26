'use client';

import {
  ArrowLeftIcon,
  CheckCircle2Icon,
  EyeOffIcon,
  FileAudioIcon,
  Loader2Icon,
  MapPinIcon,
  PlusCircleIcon,
  SendIcon,
  SplitIcon,
} from 'lucide-react';
import Link from 'next/link';
import { useEffect, useMemo } from 'react';
import { DuplicateCandidatesCard } from '@/components/report/DuplicateCandidatesCard';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Switch } from '@/components/ui/switch';
import type { EditableReportFields } from '@/components/report/StepAiReview';
import {
  formatDurationMmSs,
  type CompressedPhotoResult,
} from '@/components/report/media-utils';
import type { CheckDuplicatesResponse } from '@/core/domain/duplicate-detection';
import {
  inferWardAndJurisdiction,
  type SubmitReportResult,
} from '@/core/domain/report-intake';
import { useI18n } from '@/lib/i18n/I18nProvider';

export interface StepConfirmSubmitProps {
  fields: EditableReportFields;
  photo: CompressedPhotoResult | null;
  hasAudio: boolean;
  audioDurationMs: number;
  lat: number;
  lng: number;
  hideNamePublicly: boolean;
  onHideNamePubliclyChange: (checked: boolean) => void;
  userDisplayName: string;
  isSubmitting: boolean;
  errorMessage: string | null;
  submitResult: SubmitReportResult | null;
  isCheckingDuplicates: boolean;
  duplicateCheckError: boolean;
  duplicateResponse: CheckDuplicatesResponse | null;
  selectedSeparate: boolean;
  isUndoingAutoLink: boolean;
  undoSuccessMessage: string | null;
  onConfirmAttach: (canonicalIssueId: string) => void;
  onSelectSeparate: () => void;
  onUndoAutoLink: () => void;
  onBack: () => void;
  onSubmit: () => void;
  onReset: () => void;
}

export function StepConfirmSubmit({
  fields,
  photo,
  hasAudio,
  audioDurationMs,
  lat,
  lng,
  hideNamePublicly,
  onHideNamePubliclyChange,
  userDisplayName,
  isSubmitting,
  errorMessage,
  submitResult,
  isCheckingDuplicates,
  duplicateCheckError,
  duplicateResponse,
  selectedSeparate,
  isUndoingAutoLink,
  undoSuccessMessage,
  onConfirmAttach,
  onSelectSeparate,
  onUndoAutoLink,
  onBack,
  onSubmit,
  onReset,
}: StepConfirmSubmitProps) {
  const { locale, t } = useI18n();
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

  const routingHint = inferWardAndJurisdiction(
    lat,
    lng,
    fields.suggestedAgency,
  );

  if (submitResult) {
    const successHeading = submitResult.wasAutoLinked
      ? t.reportWizard.dupAutoLinkedSuccessHeading
      : submitResult.attachedToExisting
        ? t.reportWizard.dupAttachedSuccessHeading
        : t.reportWizard.successHeading;
    const successBody = submitResult.wasAutoLinked
      ? t.reportWizard.dupAutoLinkedSuccessBody
      : t.reportWizard.successBody;

    return (
      <Card className="min-w-0 max-w-full border border-mint-border bg-mint shadow-[var(--shadow-card)]">
        <CardContent className="space-y-6 p-6 md:p-8">
          <div className="flex min-w-0 items-start gap-3">
            <div className="flex size-12 shrink-0 items-center justify-center rounded-full bg-card text-mint-ink shadow-[var(--shadow-card)]">
              <CheckCircle2Icon aria-hidden="true" className="size-6" />
            </div>
            <div className="min-w-0 space-y-1.5">
              <h2
                lang={locale === 'hi' ? 'hi' : undefined}
                className="font-display text-[24px] leading-[1.5] font-semibold text-foreground break-words [overflow-wrap:anywhere]"
              >
                {successHeading}
              </h2>
              <p
                lang={locale === 'hi' ? 'hi' : undefined}
                className="text-[16px] leading-[1.6] font-normal text-foreground/85 break-words [overflow-wrap:anywhere]"
              >
                {successBody}
              </p>
            </div>
          </div>

          {undoSuccessMessage && (
            <div
              role="status"
              lang={locale === 'hi' ? 'hi' : undefined}
              className="rounded-xl border border-mint-border bg-card px-4 py-3 text-[14px] leading-[1.5] font-semibold text-mint-ink break-words [overflow-wrap:anywhere]"
            >
              {undoSuccessMessage}
            </div>
          )}

          <div className="flex min-w-0 flex-wrap items-center gap-2 rounded-2xl border border-mint-border bg-card p-4">
            <Badge className="min-h-7 rounded-full border border-mint-border bg-mint px-3 py-1 text-[14px] leading-[1.5] font-semibold text-mint-ink tabular-nums">
              {submitResult.canonicalPublicKey}
            </Badge>
            <Badge className="min-h-7 rounded-full border border-border bg-muted px-3 py-1 text-[14px] leading-[1.5] font-semibold text-foreground">
              {t.categories[submitResult.category]}
            </Badge>
            <Badge className="min-h-7 rounded-full border border-border bg-muted px-3 py-1 text-[14px] leading-[1.5] font-semibold text-foreground tabular-nums">
              {submitResult.wardZone} · {submitResult.jurisdiction}
            </Badge>
          </div>

          {submitResult.wasAutoLinked && !undoSuccessMessage && (
            <div className="flex min-w-0 flex-wrap items-center gap-3 rounded-2xl border border-mint-border bg-card/80 p-4">
              <Button
                type="button"
                variant="outline"
                disabled={isUndoingAutoLink}
                onClick={onUndoAutoLink}
                className="min-h-12 rounded-xl bg-card px-5 text-[14px] leading-[1.5] font-semibold text-foreground"
              >
                {isUndoingAutoLink ? (
                  <Loader2Icon
                    aria-hidden="true"
                    className="size-4 shrink-0 animate-spin"
                  />
                ) : (
                  <SplitIcon aria-hidden="true" className="size-4 shrink-0" />
                )}
                <span className="min-w-0 break-words [overflow-wrap:anywhere]">
                  {isUndoingAutoLink
                    ? t.reportWizard.dupUndoingLabel
                    : t.reportWizard.dupUndoPrompt}
                </span>
              </Button>
            </div>
          )}

          <div className="flex min-w-0 flex-wrap items-center gap-3">
            <Button
              asChild
              className="min-h-12 rounded-xl bg-foreground px-5 text-[14px] leading-[1.5] font-semibold text-card shadow-[var(--shadow-card)] hover:bg-foreground/90"
            >
              <Link href={`/issues/${submitResult.canonicalPublicKey}`}>
                {t.reportWizard.viewIssueTimelineCta}
              </Link>
            </Button>
            <Button
              asChild
              variant="outline"
              className="min-h-12 rounded-xl bg-card px-5 text-[14px] leading-[1.5] font-semibold"
            >
              <Link href="/dashboard">
                {t.reportWizard.goToDashboardCta}
              </Link>
            </Button>
            <Button
              type="button"
              variant="ghost"
              onClick={onReset}
              className="min-h-12 rounded-xl px-4 text-[14px] leading-[1.5] font-semibold text-foreground hover:bg-card/60"
            >
              <PlusCircleIcon aria-hidden="true" className="size-4" />
              <span>{t.reportWizard.reportAnotherCta}</span>
            </Button>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="min-w-0 max-w-full space-y-6">
      {/* Compact Review Summary */}
      <Card className="min-w-0 max-w-full border border-border bg-card shadow-[var(--shadow-card)]">
        <CardHeader className="px-6">
          <CardTitle className="font-display text-[24px] leading-[1.3] font-semibold text-foreground break-words [overflow-wrap:anywhere]">
            {t.reportWizard.reviewSummaryHeading}
          </CardTitle>
        </CardHeader>
        <CardContent className="px-6">
          <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,240px),1fr))] gap-5">
            {photoPreviewUrl && (
              <div className="aspect-[16/10] w-full overflow-hidden rounded-2xl border border-border bg-muted/30">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={photoPreviewUrl}
                  alt={t.reportWizard.photoHeading}
                  className="h-full w-full object-cover"
                />
              </div>
            )}

            <div className="min-w-0 space-y-3">
              <h3 className="font-display text-[24px] leading-[1.3] font-semibold text-foreground break-words [overflow-wrap:anywhere]">
                {fields.normalizedTitleEn}
              </h3>
              <p className="text-[16px] leading-[1.6] font-normal text-muted-foreground break-words [overflow-wrap:anywhere]">
                {fields.normalizedSummaryEn}
              </p>

              <div className="flex flex-wrap gap-2">
                <Badge className="min-h-7 rounded-full border border-border bg-muted px-3 py-1 text-[14px] leading-[1.5] font-semibold text-foreground">
                  {t.categories[fields.category]}
                </Badge>
                <Badge
                  className={
                    fields.severity >= 4
                      ? 'min-h-7 rounded-full border border-[var(--civic-orange-border)] bg-[var(--civic-orange-surface)] px-3 py-1 text-[14px] leading-[1.5] font-semibold text-[var(--civic-orange)] tabular-nums'
                      : 'min-h-7 rounded-full border border-border bg-muted px-3 py-1 text-[14px] leading-[1.5] font-semibold text-foreground tabular-nums'
                  }
                >
                  {t.reportLabels.severity} {fields.severity}/5
                </Badge>
                <Badge className="min-h-7 rounded-full border border-mint-border bg-mint px-3 py-1 text-[14px] leading-[1.5] font-semibold text-mint-ink">
                  {routingHint.wardZone} · {routingHint.jurisdiction}
                </Badge>
                {hasAudio && (
                  <Badge className="min-h-7 rounded-full border border-border bg-card px-3 py-1 text-[14px] leading-[1.5] font-semibold text-foreground tabular-nums">
                    <FileAudioIcon aria-hidden="true" className="size-4" />
                    <span>
                      {audioDurationMs > 0
                        ? formatDurationMmSs(audioDurationMs)
                        : t.reportLabels.voiceNote}
                    </span>
                  </Badge>
                )}
              </div>

              <div className="flex items-center gap-1.5 text-[14px] leading-[1.5] font-normal text-muted-foreground tabular-nums">
                <MapPinIcon aria-hidden="true" className="size-4 shrink-0" />
                <span>
                  {lat.toFixed(4)}, {lng.toFixed(4)}
                </span>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Inline Duplicate Detection Review (D-07, D-08) */}
      {isCheckingDuplicates && (
        <div
          role="status"
          lang={locale === 'hi' ? 'hi' : undefined}
          className="inline-flex min-h-12 max-w-full items-center gap-2.5 rounded-full border border-mint-border bg-mint px-4 py-2 text-[14px] leading-[1.5] font-semibold text-mint-ink break-words [overflow-wrap:anywhere]"
        >
          <Loader2Icon
            aria-hidden="true"
            className="size-4 shrink-0 animate-spin"
          />
          <span>{t.reportWizard.dupCheckingLabel}</span>
        </div>
      )}

      {!isCheckingDuplicates && duplicateCheckError && (
        <p
          role="status"
          lang={locale === 'hi' ? 'hi' : undefined}
          className="rounded-xl border border-border bg-muted/40 px-4 py-3 text-[14px] leading-[1.5] font-normal text-muted-foreground break-words [overflow-wrap:anywhere]"
        >
          {t.reportWizard.dupCheckUnavailable}
        </p>
      )}

      {!isCheckingDuplicates &&
        duplicateResponse &&
        duplicateResponse.candidates.length > 0 &&
        (duplicateResponse.routingBand === 'confirm_prompt' ||
          duplicateResponse.routingBand === 'auto_link') && (
          <DuplicateCandidatesCard
            routingBand={duplicateResponse.routingBand}
            candidates={duplicateResponse.candidates}
            selectedSeparate={selectedSeparate}
            isSubmitting={isSubmitting}
            onConfirmAttach={onConfirmAttach}
            onSubmitSeparate={onSelectSeparate}
          />
        )}

      {/* Public Attribution Privacy Switch (D-01, >= 48px mobile hit target) */}
      <Card className="min-w-0 max-w-full border border-border bg-card shadow-[var(--shadow-card)]">
        <CardHeader className="px-6">
          <CardTitle className="flex items-center gap-2 font-display text-[24px] leading-[1.3] font-semibold text-foreground">
            <EyeOffIcon aria-hidden="true" className="size-5 shrink-0 text-primary" />
            <span className="min-w-0 break-words [overflow-wrap:anywhere]">
              {t.reportWizard.privacyHeading}
            </span>
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3 px-6">
          <label
            htmlFor="report-hide-name-switch"
            className="flex min-h-12 w-full cursor-pointer items-center justify-between gap-4 rounded-xl border border-border bg-muted/25 px-4 py-3"
          >
            <div className="min-w-0 space-y-0.5">
              <span className="block text-[16px] leading-[1.5] font-semibold text-foreground break-words [overflow-wrap:anywhere]">
                {t.reportLabels.hideNamePublicly}
              </span>
              <span className="block text-[14px] leading-[1.5] font-normal text-muted-foreground break-words [overflow-wrap:anywhere]">
                {t.reportWizard.hideNameHint}
              </span>
            </div>
            <Switch
              id="report-hide-name-switch"
              checked={hideNamePublicly}
              onCheckedChange={onHideNamePubliclyChange}
            />
          </label>

          <p className="text-[14px] leading-[1.5] font-normal text-muted-foreground break-words [overflow-wrap:anywhere]">
            {t.reportWizard.publicPreviewLabel}:{' '}
            <span className="font-semibold text-foreground">
              {hideNamePublicly
                ? t.reportWizard.verifiedResidentLabel
                : userDisplayName}
            </span>
          </p>
        </CardContent>
      </Card>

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
          disabled={isSubmitting}
          onClick={onBack}
          className="min-h-12 rounded-xl px-5 text-[14px] leading-[1.5] font-semibold"
        >
          <ArrowLeftIcon aria-hidden="true" className="size-4" />
          <span>{t.reportWizard.back}</span>
        </Button>

        <Button
          type="button"
          disabled={isSubmitting}
          onClick={onSubmit}
          className="min-h-12 rounded-xl bg-foreground px-6 text-[16px] leading-[1.5] font-semibold text-card shadow-[var(--shadow-card)] hover:bg-foreground/90"
        >
          <SendIcon aria-hidden="true" className="size-4" />
          <span>
            {isSubmitting
              ? t.reportWizard.submittingLabel
              : t.reportWizard.submitCta}
          </span>
        </Button>
      </div>
    </div>
  );
}
