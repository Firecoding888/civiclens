'use client';

import { AlertTriangleIcon, Loader2Icon, RotateCcwIcon } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { toast } from 'sonner';
import { useModalScrollLock } from '@/components/providers/ModalScrollLockProvider';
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
  MODERATION_REASON_MAX_LENGTH,
  MODERATION_REASON_MIN_LENGTH,
  UnmergeIssuesResponseSchema,
  type ModeratorMergeRecord,
} from '@/core/domain/moderation';
import { useI18n } from '@/lib/i18n/I18nProvider';
import { cn } from '@/lib/utils';

export interface UnmergeDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  mergeRecord: ModeratorMergeRecord | null;
  onUnmerged: () => Promise<void> | void;
  onConflict: () => void;
}

function fillTemplate(
  template: string,
  values: Record<string, string | number>,
): string {
  return Object.entries(values).reduce(
    (result, [key, value]) => result.replaceAll(`{${key}}`, String(value)),
    template,
  );
}

interface UnmergeFormProps {
  mergeRecord: ModeratorMergeRecord;
  onClose: () => void;
  onBusyChange: (busy: boolean) => void;
  onUnmerged: () => Promise<void> | void;
  onConflict: () => void;
}

function UnmergeForm({
  mergeRecord,
  onClose,
  onBusyChange,
  onUnmerged,
  onConflict,
}: UnmergeFormProps) {
  const { t, formatNumber } = useI18n();
  const [reason, setReason] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const trimmedReason = reason.trim();
  const isReasonValid =
    trimmedReason.length >= MODERATION_REASON_MIN_LENGTH &&
    trimmedReason.length <= MODERATION_REASON_MAX_LENGTH;

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isSubmitting || !isReasonValid) return;

    setErrorMessage(null);
    setIsSubmitting(true);
    onBusyChange(true);

    try {
      const response = await fetch(
        `/api/moderator/merges/${encodeURIComponent(mergeRecord.id)}/unmerge`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          cache: 'no-store',
          body: JSON.stringify({
            expectedTargetVersion: mergeRecord.targetVersion,
            reason: trimmedReason,
          }),
        },
      );

      if (response.status === 409) {
        onClose();
        onConflict();
        return;
      }

      if (!response.ok) {
        let serverError = t.moderator.unmergeDialog.errorFallback;
        try {
          const payload = (await response.json()) as {
            message?: unknown;
            error?: unknown;
          };
          if (typeof payload.message === 'string' && payload.message.trim().length > 0) {
            serverError = payload.message;
          } else if (typeof payload.error === 'string' && payload.error.trim().length > 0) {
            serverError = payload.error;
          }
        } catch {
          // Fallback to localized string
        }
        setErrorMessage(serverError);
        return;
      }

      const raw = (await response.json()) as unknown;
      const parsed = UnmergeIssuesResponseSchema.safeParse(raw);
      if (!parsed.success) {
        setErrorMessage(t.moderator.unmergeDialog.errorFallback);
        return;
      }

      toast.success(t.moderator.unmergeDialog.successToast);
      onClose();
      await onUnmerged();
    } catch {
      setErrorMessage(t.moderator.unmergeDialog.errorFallback);
    } finally {
      setIsSubmitting(false);
      onBusyChange(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="mt-2 space-y-4">
      <div className="space-y-3 rounded-xl border border-border bg-background/70 p-4">
        <p className="text-[14px] leading-[1.5] font-semibold text-foreground">
          {t.moderator.unmergeDialog.snapshotHeading}
        </p>

        <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="min-w-0 sm:col-span-2">
            <dt className="text-[14px] leading-[1.5] font-normal text-muted-foreground">
              {t.moderator.unmergeDialog.sourceToTargetLabel}
            </dt>
            <dd className="mt-0.5 text-[14px] leading-[1.5] font-semibold tabular-nums text-foreground break-words [overflow-wrap:anywhere]">
              {mergeRecord.sourceIssueId} → {mergeRecord.targetIssueId}
            </dd>
          </div>

          <div className="min-w-0">
            <dt className="text-[14px] leading-[1.5] font-normal text-muted-foreground">
              {t.moderator.unmergeDialog.previousSourceStatusLabel}
            </dt>
            <dd className="mt-1">
              <span className="inline-flex min-h-6 items-center rounded-full border border-border bg-[var(--status-neutral-bg)] px-2.5 py-0.5 text-[14px] leading-[1.5] font-semibold text-[var(--status-neutral-ink)]">
                {t.moderator.statuses[mergeRecord.snapshotPreview.previousSourceStatus]}
              </span>
            </dd>
          </div>

          <div className="min-w-0">
            <dt className="text-[14px] leading-[1.5] font-normal text-muted-foreground">
              {t.moderator.unmergeDialog.confirmDeltaLabel}
            </dt>
            <dd className="mt-0.5 text-[16px] leading-[1.5] font-semibold tabular-nums text-foreground">
              +{formatNumber(mergeRecord.snapshotPreview.confirmCountDelta)}
            </dd>
          </div>

          <div className="min-w-0 sm:col-span-2">
            <dd className="text-[14px] leading-[1.5] font-semibold tabular-nums text-[var(--mint-ink)]">
              {fillTemplate(
                t.moderator.unmergeDialog.movedEvidenceCountTemplate,
                {
                  count: formatNumber(
                    mergeRecord.snapshotPreview.movedEvidenceCount,
                  ),
                },
              )}
            </dd>
          </div>
        </dl>
      </div>

      <div className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <label
            htmlFor="unmerge-reason-input"
            className="text-[14px] leading-[1.5] font-semibold text-foreground"
          >
            {t.moderator.unmergeDialog.reasonLabel}
          </label>
          <span className="text-[14px] leading-[1.5] font-normal tabular-nums text-muted-foreground">
            {fillTemplate(t.moderator.unmergeDialog.charCountTemplate, {
              count: formatNumber(trimmedReason.length),
              min: formatNumber(MODERATION_REASON_MIN_LENGTH),
            })}
          </span>
        </div>
        <Textarea
          id="unmerge-reason-input"
          value={reason}
          onChange={(event) => setReason(event.target.value)}
          maxLength={MODERATION_REASON_MAX_LENGTH}
          placeholder={t.moderator.unmergeDialog.reasonPlaceholder}
          disabled={isSubmitting}
          className="min-h-24 rounded-xl border-input bg-card p-3 text-[16px] leading-[1.6] font-normal text-foreground"
        />
        <p className="text-[14px] leading-[1.5] font-normal text-muted-foreground">
          {t.moderator.unmergeDialog.reasonHint}
        </p>
      </div>

      {errorMessage ? (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-xl border border-destructive/30 bg-[var(--status-error-bg)] px-4 py-3 text-[14px] leading-[1.5] font-normal text-destructive"
        >
          <AlertTriangleIcon aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
          <span className="break-words [overflow-wrap:anywhere]">{errorMessage}</span>
        </div>
      ) : null}

      <div className="flex flex-col-reverse gap-2 border-t border-border pt-4 sm:flex-row sm:justify-end">
        <Button
          type="button"
          variant="outline"
          disabled={isSubmitting}
          onClick={onClose}
          className="min-h-12 w-full rounded-xl border-border bg-card px-5 text-[14px] leading-[1.5] font-semibold text-foreground hover:bg-muted sm:w-auto"
        >
          {t.moderator.actions.cancel}
        </Button>
        <Button
          type="submit"
          disabled={!isReasonValid || isSubmitting}
          className="min-h-12 w-full rounded-xl bg-primary px-5 text-[14px] leading-[1.5] font-semibold text-primary-foreground hover:bg-primary-hover sm:w-auto"
        >
          {isSubmitting ? (
            <Loader2Icon aria-hidden="true" className="size-4 animate-spin" />
          ) : (
            <RotateCcwIcon aria-hidden="true" className="size-4" />
          )}
          <span>
            {isSubmitting
              ? t.moderator.actions.submitting
              : t.moderator.unmergeDialog.submitCta}
          </span>
        </Button>
      </div>
    </form>
  );
}

export function UnmergeDialog({
  open,
  onOpenChange,
  mergeRecord,
  onUnmerged,
  onConflict,
}: UnmergeDialogProps) {
  const { locale, t } = useI18n();
  useModalScrollLock(open);
  const [busy, setBusy] = useState(false);

  const handleOpenChange = (nextOpen: boolean) => {
    if (!nextOpen && busy) return;
    onOpenChange(nextOpen);
  };

  const isHi = locale === 'hi';

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent
        data-lenis-prevent
        className="max-h-[90vh] w-[min(94vw,34rem)] overflow-y-auto rounded-2xl border border-border bg-card p-6 text-foreground shadow-[var(--shadow-card-hover)] sm:max-w-[34rem]"
      >
        <DialogHeader className="space-y-2 pr-8 text-left">
          <DialogTitle
            lang={isHi ? 'hi' : undefined}
            className={cn(
              'font-display text-[24px] font-semibold text-foreground break-words [overflow-wrap:anywhere]',
              isHi ? 'leading-[1.5]' : 'leading-[1.3]',
            )}
          >
            {t.moderator.unmergeDialog.title}
          </DialogTitle>
          <DialogDescription className="text-[14px] leading-[1.5] font-normal text-muted-foreground break-words [overflow-wrap:anywhere]">
            {t.moderator.unmergeDialog.description}
          </DialogDescription>
        </DialogHeader>

        {open && mergeRecord ? (
          <UnmergeForm
            key={`${mergeRecord.id}:${mergeRecord.targetVersion}`}
            mergeRecord={mergeRecord}
            onClose={() => onOpenChange(false)}
            onBusyChange={setBusy}
            onUnmerged={onUnmerged}
            onConflict={onConflict}
          />
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
