'use client';

import {
  AlertTriangleIcon,
  ArrowLeftRightIcon,
  ArrowRightIcon,
  GitMergeIcon,
  Loader2Icon,
} from 'lucide-react';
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
  MergeIssuesResponseSchema,
  type ModeratorIssueItem,
} from '@/core/domain/moderation';
import { hasDevanagari } from '@/lib/format-ist';
import { useI18n } from '@/lib/i18n/I18nProvider';
import { cn } from '@/lib/utils';

export interface MergeIssueDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  sourceIssue: ModeratorIssueItem | null;
  targetIssue: ModeratorIssueItem | null;
  duplicateCandidateId?: string | null;
  onMerged: () => Promise<void> | void;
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

function isMergeEligible(issue: ModeratorIssueItem | null): boolean {
  if (!issue) return false;
  return issue.workflowStatus !== 'merged' && issue.workflowStatus !== 'rejected';
}

interface MergeIssueFormProps {
  sourceIssue: ModeratorIssueItem;
  targetIssue: ModeratorIssueItem;
  duplicateCandidateId: string | null;
  onClose: () => void;
  onBusyChange: (busy: boolean) => void;
  onMerged: () => Promise<void> | void;
  onConflict: () => void;
}

function MergeIssueForm({
  sourceIssue,
  targetIssue,
  duplicateCandidateId,
  onClose,
  onBusyChange,
  onMerged,
  onConflict,
}: MergeIssueFormProps) {
  const { t, formatNumber } = useI18n();
  const [swapped, setSwapped] = useState(false);
  const [reason, setReason] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const activeSource = swapped ? targetIssue : sourceIssue;
  const activeTarget = swapped ? sourceIssue : targetIssue;
  const canSwap = isMergeEligible(sourceIssue) && isMergeEligible(targetIssue);
  const trimmedReason = reason.trim();
  const isReasonValid =
    trimmedReason.length >= MODERATION_REASON_MIN_LENGTH &&
    trimmedReason.length <= MODERATION_REASON_MAX_LENGTH;

  const handleSwap = () => {
    if (!canSwap) {
      setErrorMessage(t.moderator.mergeDialog.invalidTargetError);
      return;
    }
    setErrorMessage(null);
    setSwapped((prev) => !prev);
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isSubmitting || !isReasonValid) {
      return;
    }

    setErrorMessage(null);
    setIsSubmitting(true);
    onBusyChange(true);

    try {
      const response = await fetch('/api/moderator/merges', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        cache: 'no-store',
        body: JSON.stringify({
          sourceIssueId: activeSource.id,
          targetIssueId: activeTarget.id,
          sourceExpectedVersion: activeSource.version,
          targetExpectedVersion: activeTarget.version,
          reason: trimmedReason,
          duplicateCandidateId,
        }),
      });

      if (response.status === 409) {
        onClose();
        onConflict();
        return;
      }

      if (!response.ok) {
        let serverError = t.moderator.mergeDialog.errorFallback;
        try {
          const payload = (await response.json()) as {
            message?: unknown;
            error?: unknown;
          };
          if (
            typeof payload.message === 'string' &&
            payload.message.trim().length > 0
          ) {
            serverError = payload.message;
          } else if (
            typeof payload.error === 'string' &&
            payload.error.trim().length > 0
          ) {
            serverError = payload.error;
          }
        } catch {
          // Fallback to localized message
        }
        setErrorMessage(serverError);
        return;
      }

      const raw = (await response.json()) as unknown;
      const parsed = MergeIssuesResponseSchema.safeParse(raw);
      if (!parsed.success) {
        setErrorMessage(t.moderator.mergeDialog.errorFallback);
        return;
      }

      toast.success(t.moderator.mergeDialog.successToast);
      onClose();
      await onMerged();
    } catch {
      setErrorMessage(t.moderator.mergeDialog.errorFallback);
    } finally {
      setIsSubmitting(false);
      onBusyChange(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="mt-2 space-y-4">
      <div className="space-y-3 rounded-xl border border-border bg-background/70 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-[14px] leading-[1.5] font-semibold text-muted-foreground">
            {t.moderator.mergeDialog.directionLabel}
          </span>
          <Button
            type="button"
            variant="outline"
            disabled={!canSwap || isSubmitting}
            onClick={handleSwap}
            className="min-h-12 rounded-xl border-border bg-card px-3.5 text-[14px] leading-[1.5] font-semibold text-foreground hover:bg-muted"
          >
            <ArrowLeftRightIcon aria-hidden="true" className="size-4" />
            <span>{t.moderator.duplicate.swapDirection}</span>
          </Button>
        </div>

        <div className="grid grid-cols-1 items-center gap-3 sm:grid-cols-[1fr_auto_1fr]">
          <div className="min-w-0 rounded-xl border border-[var(--civic-orange-border)] bg-[var(--civic-orange-surface)] p-3">
            <p className="text-[14px] leading-[1.5] font-semibold text-[var(--civic-orange)]">
              {t.moderator.mergeDialog.sourceBadge}
            </p>
            <p className="mt-1 text-[14px] leading-[1.5] font-semibold tabular-nums text-foreground">
              {activeSource.id}
            </p>
            <p
              lang={
                activeSource.language === 'hi' || hasDevanagari(activeSource.title)
                  ? 'hi'
                  : undefined
              }
              className="mt-0.5 text-[14px] leading-[1.5] font-normal text-foreground break-words [overflow-wrap:anywhere]"
            >
              {activeSource.title}
            </p>
            <p className="mt-1 text-[14px] leading-[1.5] font-normal tabular-nums text-muted-foreground">
              {formatNumber(activeSource.evidenceCount)}{' '}
              {t.moderator.counts.evidenceLabel} ·{' '}
              {formatNumber(activeSource.confirmCount)}{' '}
              {t.moderator.counts.confirmLabel} ·{' '}
              {fillTemplate(t.moderator.counts.versionTemplate, {
                version: formatNumber(activeSource.version),
              })}
            </p>
          </div>

          <ArrowRightIcon
            aria-hidden="true"
            className="mx-auto size-5 shrink-0 rotate-90 text-muted-foreground sm:rotate-0"
          />

          <div className="min-w-0 rounded-xl border border-[var(--mint-border)] bg-[var(--mint)] p-3">
            <p className="text-[14px] leading-[1.5] font-semibold text-[var(--mint-ink)]">
              {t.moderator.mergeDialog.targetBadge}
            </p>
            <p className="mt-1 text-[14px] leading-[1.5] font-semibold tabular-nums text-foreground">
              {activeTarget.id}
            </p>
            <p
              lang={
                activeTarget.language === 'hi' || hasDevanagari(activeTarget.title)
                  ? 'hi'
                  : undefined
              }
              className="mt-0.5 text-[14px] leading-[1.5] font-normal text-foreground break-words [overflow-wrap:anywhere]"
            >
              {activeTarget.title}
            </p>
            <p className="mt-1 text-[14px] leading-[1.5] font-normal tabular-nums text-muted-foreground">
              {formatNumber(activeTarget.evidenceCount)}{' '}
              {t.moderator.counts.evidenceLabel} ·{' '}
              {formatNumber(activeTarget.confirmCount)}{' '}
              {t.moderator.counts.confirmLabel} ·{' '}
              {fillTemplate(t.moderator.counts.versionTemplate, {
                version: formatNumber(activeTarget.version),
              })}
            </p>
          </div>
        </div>

        <p className="text-[14px] leading-[1.5] font-normal text-muted-foreground">
          {t.moderator.mergeDialog.nonDestructiveNote}
        </p>
      </div>

      <div className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <label
            htmlFor="merge-reason-input"
            className="text-[14px] leading-[1.5] font-semibold text-foreground"
          >
            {t.moderator.mergeDialog.reasonLabel}
          </label>
          <span className="text-[14px] leading-[1.5] font-normal tabular-nums text-muted-foreground">
            {fillTemplate(t.moderator.mergeDialog.charCountTemplate, {
              count: formatNumber(trimmedReason.length),
              min: formatNumber(MODERATION_REASON_MIN_LENGTH),
            })}
          </span>
        </div>
        <Textarea
          id="merge-reason-input"
          value={reason}
          onChange={(event) => setReason(event.target.value)}
          maxLength={MODERATION_REASON_MAX_LENGTH}
          placeholder={t.moderator.mergeDialog.reasonPlaceholder}
          disabled={isSubmitting}
          className="min-h-24 rounded-xl border-input bg-card p-3 text-[16px] leading-[1.6] font-normal text-foreground"
        />
        <p className="text-[14px] leading-[1.5] font-normal text-muted-foreground">
          {t.moderator.mergeDialog.reasonHint}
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
            <GitMergeIcon aria-hidden="true" className="size-4" />
          )}
          <span>
            {isSubmitting
              ? t.moderator.actions.submitting
              : t.moderator.mergeDialog.submitCta}
          </span>
        </Button>
      </div>
    </form>
  );
}

export function MergeIssueDialog({
  open,
  onOpenChange,
  sourceIssue,
  targetIssue,
  duplicateCandidateId = null,
  onMerged,
  onConflict,
}: MergeIssueDialogProps) {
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
        className="max-h-[90vh] w-[min(94vw,38rem)] overflow-y-auto rounded-2xl border border-border bg-card p-6 text-foreground shadow-[var(--shadow-card-hover)] sm:max-w-[38rem]"
      >
        <DialogHeader className="space-y-2 pr-8 text-left">
          <DialogTitle
            lang={isHi ? 'hi' : undefined}
            className={cn(
              'font-display text-[24px] font-semibold text-foreground break-words [overflow-wrap:anywhere]',
              isHi ? 'leading-[1.5]' : 'leading-[1.3]',
            )}
          >
            {t.moderator.mergeDialog.title}
          </DialogTitle>
          <DialogDescription className="text-[14px] leading-[1.5] font-normal text-muted-foreground break-words [overflow-wrap:anywhere]">
            {t.moderator.mergeDialog.description}
          </DialogDescription>
        </DialogHeader>

        {open && sourceIssue && targetIssue ? (
          <MergeIssueForm
            key={`${sourceIssue.id}:${sourceIssue.version}:${targetIssue.id}:${targetIssue.version}`}
            sourceIssue={sourceIssue}
            targetIssue={targetIssue}
            duplicateCandidateId={duplicateCandidateId}
            onClose={() => onOpenChange(false)}
            onBusyChange={setBusy}
            onMerged={onMerged}
            onConflict={onConflict}
          />
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
