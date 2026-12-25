'use client';

import {
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
} from 'react';
import {
  CameraIcon,
  Loader2Icon,
  Trash2Icon,
} from 'lucide-react';
import { toast } from 'sonner';

import {
  compressAndStripExif,
  formatBytesKb,
  type CompressedPhotoResult,
} from '@/components/report/media-utils';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Textarea } from '@/components/ui/textarea';
import {
  REOPEN_NOTE_MAX_LENGTH,
  REOPEN_NOTE_MIN_LENGTH,
  ReopenIssueResponseSchema,
  type ReopenIssueResponse,
} from '@/core/domain/issue-timeline';
import { useI18n } from '@/lib/i18n/I18nProvider';

export interface ReopenIssueDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  issueId: string;
  expectedVersion: number;
  onReopenSuccess: (res: ReopenIssueResponse) => void;
  onVersionConflict: () => void;
}

export function ReopenIssueDialog({
  open,
  onOpenChange,
  issueId,
  expectedVersion,
  onReopenSuccess,
  onVersionConflict,
}: ReopenIssueDialogProps) {
  const { locale, t } = useI18n();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [note, setNote] = useState('');
  const [noteError, setNoteError] = useState<string | null>(null);
  const [photo, setPhoto] = useState<CompressedPhotoResult | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [isCompressing, setIsCompressing] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Revoke object URLs whenever previewUrl changes or dialog unmounts.
  useEffect(() => {
    return () => {
      if (previewUrl) {
        URL.revokeObjectURL(previewUrl);
      }
    };
  }, [previewUrl]);

  const clearPhoto = () => {
    setPhoto(null);
    setPreviewUrl(null);
    setPhotoError(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const resetForm = () => {
    setNote('');
    setNoteError(null);
    clearPhoto();
  };

  const handleOpenChange = (nextOpen: boolean) => {
    if (!nextOpen && !isSubmitting) {
      resetForm();
    }
    onOpenChange(nextOpen);
  };

  const handleFileChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const selectedFile = event.target.files?.[0];
    if (!selectedFile) return;

    setPhotoError(null);
    setIsCompressing(true);
    try {
      const compressed = await compressAndStripExif(selectedFile);
      const nextUrl = URL.createObjectURL(compressed.file);
      setPhoto(compressed);
      setPreviewUrl(nextUrl);
    } catch {
      setPhoto(null);
      setPreviewUrl(null);
      setPhotoError(t.issueTimeline.reopenPhotoError);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    } finally {
      setIsCompressing(false);
    }
  };

  const uploadPhotoIfPresent = async (): Promise<string | null> => {
    if (!photo) return null;

    const presignRes = await fetch('/api/reports/uploads/presign', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      cache: 'no-store',
      body: JSON.stringify({
        kind: 'photo',
        fileName: photo.file.name,
        contentType: photo.contentType,
        sizeBytes: photo.compressedBytes,
      }),
    });

    if (!presignRes.ok) {
      throw new Error('PRESIGN_FAILED');
    }

    const presignData = (await presignRes.json()) as {
      uploadUrl?: unknown;
      storageKey?: unknown;
    };

    if (
      typeof presignData.uploadUrl !== 'string' ||
      !presignData.uploadUrl ||
      typeof presignData.storageKey !== 'string' ||
      !presignData.storageKey
    ) {
      throw new Error('PRESIGN_INVALID');
    }

    const putRes = await fetch(presignData.uploadUrl, {
      method: 'PUT',
      headers: { 'Content-Type': photo.contentType },
      body: photo.file,
    });

    if (!putRes.ok) {
      throw new Error('UPLOAD_FAILED');
    }

    return presignData.storageKey;
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isSubmitting || isCompressing) return;

    const trimmedNote = note.trim();
    if (
      trimmedNote.length < REOPEN_NOTE_MIN_LENGTH ||
      trimmedNote.length > REOPEN_NOTE_MAX_LENGTH
    ) {
      setNoteError(t.issueTimeline.reopenNoteError);
      return;
    }

    setNoteError(null);
    setPhotoError(null);
    setIsSubmitting(true);

    try {
      let photoKey: string | null = null;
      if (photo) {
        try {
          photoKey = await uploadPhotoIfPresent();
        } catch {
          setPhotoError(t.issueTimeline.reopenPhotoError);
          setIsSubmitting(false);
          return;
        }
      }

      const response = await fetch(
        `/api/issues/${encodeURIComponent(issueId)}/reopen`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          cache: 'no-store',
          body: JSON.stringify({
            note: trimmedNote,
            expectedVersion,
            photoKey,
          }),
        },
      );

      if (response.status === 409) {
        toast.error(t.issueTimeline.reopenConflictToast);
        onVersionConflict();
        onOpenChange(false);
        return;
      }

      if (response.status === 403) {
        toast.error(t.issueTimeline.reopenForbiddenNotice);
        return;
      }

      if (!response.ok) {
        toast.error(t.issueTimeline.errorBody);
        return;
      }

      const raw = (await response.json()) as unknown;
      const parsed = ReopenIssueResponseSchema.safeParse(raw);
      if (!parsed.success) {
        toast.error(t.issueTimeline.errorBody);
        return;
      }

      toast.success(t.issueTimeline.reopenSuccessToast);
      resetForm();
      onReopenSuccess(parsed.data);
      onOpenChange(false);
    } catch {
      toast.error(t.issueTimeline.errorBody);
    } finally {
      setIsSubmitting(false);
    }
  };

  const trimmedLength = note.trim().length;

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent
        data-lenis-prevent
        className="max-h-[90vh] w-[min(94vw,32rem)] overflow-y-auto rounded-2xl border border-border bg-card p-6 text-foreground shadow-[var(--shadow-card-hover)] sm:max-w-[32rem]"
      >
        <DialogHeader className="min-w-0 space-y-2 pr-8">
          <DialogTitle
            lang={locale === 'hi' ? 'hi' : undefined}
            className="font-display text-[24px] leading-[1.3] font-semibold text-foreground break-words [overflow-wrap:anywhere]"
          >
            {t.issueTimeline.reopenDialogTitle}
          </DialogTitle>
          <DialogDescription
            lang={locale === 'hi' ? 'hi' : undefined}
            className="text-[16px] leading-[1.5] font-normal text-muted-foreground break-words [overflow-wrap:anywhere]"
          >
            {t.issueTimeline.reopenDialogDescription}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="mt-2 space-y-5">
          <div className="min-w-0 space-y-2">
            <label
              htmlFor="reopen-note-input"
              lang={locale === 'hi' ? 'hi' : undefined}
              className="block text-[14px] leading-[1.5] font-semibold text-foreground"
            >
              {t.issueTimeline.reopenNoteLabel}
            </label>
            <Textarea
              id="reopen-note-input"
              value={note}
              onChange={(event) => {
                setNote(event.target.value);
                if (noteError) setNoteError(null);
              }}
              maxLength={REOPEN_NOTE_MAX_LENGTH}
              placeholder={t.issueTimeline.reopenNotePlaceholder}
              aria-invalid={Boolean(noteError)}
              className="min-h-28 w-full rounded-xl border-input bg-card px-3.5 py-3 text-[16px] leading-[1.5] font-normal text-foreground"
            />
            <div className="flex min-w-0 flex-wrap items-center justify-between gap-2 text-[14px] leading-[1.5]">
              <span
                lang={locale === 'hi' ? 'hi' : undefined}
                className={
                  noteError
                    ? 'font-semibold text-destructive'
                    : 'font-normal text-muted-foreground'
                }
              >
                {noteError ?? t.issueTimeline.reopenNoteHint}
              </span>
              <span className="font-normal text-muted-foreground tabular-nums">
                {trimmedLength}/{REOPEN_NOTE_MAX_LENGTH}
              </span>
            </div>
          </div>

          <div className="min-w-0 space-y-2">
            <label
              htmlFor="reopen-photo-input"
              lang={locale === 'hi' ? 'hi' : undefined}
              className="block text-[14px] leading-[1.5] font-semibold text-foreground"
            >
              {t.issueTimeline.reopenPhotoLabel}
            </label>
            <p
              lang={locale === 'hi' ? 'hi' : undefined}
              className="text-[14px] leading-[1.5] font-normal text-muted-foreground"
            >
              {t.issueTimeline.reopenPhotoHint}
            </p>

            <input
              ref={fileInputRef}
              id="reopen-photo-input"
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={handleFileChange}
              disabled={isCompressing || isSubmitting}
              className="sr-only"
            />

            {previewUrl && photo ? (
              <div className="min-w-0 space-y-3 rounded-xl border border-border bg-muted/40 p-3">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={previewUrl}
                  alt={t.issueTimeline.reopenPhotoLabel}
                  className="max-h-48 w-full rounded-lg object-cover"
                />
                <div className="flex min-w-0 flex-wrap items-center justify-between gap-2">
                  <span
                    lang={locale === 'hi' ? 'hi' : undefined}
                    className="text-[14px] leading-[1.5] font-normal text-[var(--mint-ink)] tabular-nums"
                  >
                    {t.issueTimeline.reopenPhotoReadyTemplate.replace(
                      '{sizeKb}',
                      formatBytesKb(photo.compressedBytes),
                    )}
                  </span>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={clearPhoto}
                    disabled={isSubmitting}
                    lang={locale === 'hi' ? 'hi' : undefined}
                    className="min-h-12 rounded-xl border-border px-3.5 text-[14px] leading-[1.5] font-semibold text-destructive hover:bg-muted"
                  >
                    <Trash2Icon aria-hidden="true" className="size-4 shrink-0" />
                    <span>{t.issueTimeline.reopenPhotoRemove}</span>
                  </Button>
                </div>
              </div>
            ) : (
              <Button
                type="button"
                variant="outline"
                disabled={isCompressing || isSubmitting}
                onClick={() => fileInputRef.current?.click()}
                lang={locale === 'hi' ? 'hi' : undefined}
                className="min-h-12 w-full rounded-xl border-dashed border-border bg-card px-4 text-[14px] leading-[1.5] font-semibold text-foreground hover:bg-muted"
              >
                {isCompressing ? (
                  <Loader2Icon
                    aria-hidden="true"
                    className="size-4 shrink-0 animate-spin"
                  />
                ) : (
                  <CameraIcon aria-hidden="true" className="size-4 shrink-0" />
                )}
                <span>{t.issueTimeline.reopenPhotoLabel}</span>
              </Button>
            )}

            {photoError ? (
              <p
                role="alert"
                lang={locale === 'hi' ? 'hi' : undefined}
                className="text-[14px] leading-[1.5] font-semibold text-destructive"
              >
                {photoError}
              </p>
            ) : null}
          </div>

          <div className="flex flex-col-reverse gap-3 pt-2 sm:flex-row sm:justify-end">
            <Button
              type="button"
              variant="outline"
              disabled={isSubmitting}
              onClick={() => handleOpenChange(false)}
              lang={locale === 'hi' ? 'hi' : undefined}
              className="min-h-12 rounded-xl border-border px-5 text-[14px] leading-[1.5] font-semibold text-foreground"
            >
              {t.issueTimeline.reopenCancelCta}
            </Button>
            <Button
              type="submit"
              disabled={isSubmitting || isCompressing}
              lang={locale === 'hi' ? 'hi' : undefined}
              className="min-h-12 rounded-xl bg-[var(--civic-orange)] px-5 text-[14px] leading-[1.5] font-semibold text-white hover:bg-[color-mix(in_oklch,var(--civic-orange),black_10%)]"
            >
              {isSubmitting ? (
                <Loader2Icon
                  aria-hidden="true"
                  className="size-4 shrink-0 animate-spin"
                />
              ) : null}
              <span>
                {isSubmitting
                  ? t.issueTimeline.reopenSubmittingLabel
                  : t.issueTimeline.reopenSubmitCta}
              </span>
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
