'use client';

import { AlertTriangleIcon, Loader2Icon, SplitIcon } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { toast } from 'sonner';
import { useModalScrollLock } from '@/components/providers/ModalScrollLockProvider';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import {
  MODERATION_NOTE_MIN_LENGTH,
  MODERATION_REASON_MAX_LENGTH,
  MODERATION_REASON_MIN_LENGTH,
  SplitIssueResponseSchema,
  type ModeratorIssueItem,
} from '@/core/domain/moderation';
import { formatIstDateTime, hasDevanagari } from '@/lib/format-ist';
import { useI18n } from '@/lib/i18n/I18nProvider';
import { cn } from '@/lib/utils';

export interface SplitIssueDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  issue: ModeratorIssueItem | null;
  onSplitComplete: () => Promise<void> | void;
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

interface SplitIssueFormProps {
  issue: ModeratorIssueItem;
  onClose: () => void;
  onBusyChange: (busy: boolean) => void;
  onSplitComplete: () => Promise<void> | void;
  onConflict: () => void;
}

function SplitIssueForm({
  issue,
  onClose,
  onBusyChange,
  onSplitComplete,
  onConflict,
}: SplitIssueFormProps) {
  const { t, formatNumber } = useI18n();
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [newTitle, setNewTitle] = useState('');
  const [reason, setReason] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const evidenceItems = issue.evidenceItems;
  const totalCount = evidenceItems.length;
  const selectedCount = selectedIds.length;
  const remainingCount = totalCount - selectedCount;

  const hasValidSelection = selectedCount >= 1 && remainingCount >= 1;
  const trimmedTitle = newTitle.trim();
  const trimmedReason = reason.trim();
  const isTitleValid = trimmedTitle.length >= MODERATION_NOTE_MIN_LENGTH;
  const isReasonValid =
    trimmedReason.length >= MODERATION_REASON_MIN_LENGTH &&
    trimmedReason.length <= MODERATION_REASON_MAX_LENGTH;
  const canSubmit = hasValidSelection && isTitleValid && isReasonValid && !isSubmitting;

  const toggleEvidenceId = (id: string, checked: boolean) => {
    setSelectedIds((prev) => {
      if (checked) {
        return prev.includes(id) ? prev : [...prev, id];
      }
      return prev.filter((item) => item !== id);
    });
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!canSubmit) return;

    setErrorMessage(null);
    setIsSubmitting(true);
    onBusyChange(true);

    try {
      const response = await fetch(
        `/api/moderator/issues/${encodeURIComponent(issue.id)}/split`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          cache: 'no-store',
          body: JSON.stringify({
            expectedVersion: issue.version,
            evidenceItemIds: selectedIds,
            newTitle: trimmedTitle,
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
        let serverError = t.moderator.splitDialog.errorFallback;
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
          // Fallback to localized message
        }
        setErrorMessage(serverError);
        return;
      }

      const raw = (await response.json()) as unknown;
      const parsed = SplitIssueResponseSchema.safeParse(raw);
      if (!parsed.success) {
        setErrorMessage(t.moderator.splitDialog.errorFallback);
        return;
      }

      toast.success(t.moderator.splitDialog.successToast);
      onClose();
      await onSplitComplete();
    } catch {
      setErrorMessage(t.moderator.splitDialog.errorFallback);
    } finally {
      setIsSubmitting(false);
      onBusyChange(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="mt-2 space-y-4">
      <div className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-[14px] leading-[1.5] font-semibold text-foreground">
            {t.moderator.splitDialog.checklistHeading}
          </p>
          <div className="flex flex-wrap items-center gap-2 tabular-nums">
            <span className="inline-flex min-h-6 items-center rounded-full border border-primary/20 bg-[var(--status-progress-bg)] px-2.5 py-0.5 text-[14px] leading-[1.5] font-semibold text-[var(--status-progress-ink)]">
              {fillTemplate(t.moderator.splitDialog.selectedCountTemplate, {
                count: formatNumber(selectedCount),
              })}
            </span>
            <span
              className={cn(
                'inline-flex min-h-6 items-center rounded-full border px-2.5 py-0.5 text-[14px] leading-[1.5] font-semibold',
                remainingCount >= 1
                  ? 'border-[var(--mint-border)] bg-[var(--mint)] text-[var(--mint-ink)]'
                  : 'border-[var(--civic-orange-border)] bg-[var(--civic-orange-surface)] text-[var(--civic-orange)]',
              )}
            >
              {fillTemplate(t.moderator.splitDialog.remainingCountTemplate, {
                count: formatNumber(Math.max(0, remainingCount)),
              })}
            </span>
          </div>
        </div>

        <p className="text-[14px] leading-[1.5] font-normal text-muted-foreground">
          {t.moderator.splitDialog.checklistHint}
        </p>

        <div
          data-lenis-prevent
          className="max-h-64 space-y-2 overflow-y-auto rounded-xl border border-border bg-background/60 p-2"
        >
          {evidenceItems.map((item) => {
            const isChecked = selectedIds.includes(item.id);
            const textIsHi =
              item.language === 'hi' || hasDevanagari(item.originalText);
            const checkboxId = `split-evidence-${item.id}`;

            return (
              <label
                key={item.id}
                htmlFor={checkboxId}
                className={cn(
                  'flex min-h-12 cursor-pointer items-start gap-3 rounded-xl border p-3 transition-colors',
                  isChecked
                    ? 'border-primary/40 bg-[var(--status-progress-bg)]/70'
                    : 'border-border bg-card hover:bg-muted/40',
                )}
              >
                <span className="mt-0.5 shrink-0">
                  <Checkbox
                    id={checkboxId}
                    checked={isChecked}
                    disabled={isSubmitting}
                    onCheckedChange={(checked) =>
                      toggleEvidenceId(item.id, checked === true)
                    }
                  />
                </span>
                <span className="min-w-0 flex-1 space-y-1">
                  <span className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex min-h-6 items-center rounded-full border border-border bg-[var(--status-neutral-bg)] px-2 py-0.5 text-[14px] leading-[1.5] font-semibold uppercase text-[var(--status-neutral-ink)]">
                      {item.language}
                    </span>
                    <span className="inline-flex min-h-6 items-center rounded-full border border-border bg-card px-2 py-0.5 text-[14px] leading-[1.5] font-semibold capitalize text-foreground">
                      {item.mediaType}
                    </span>
                    <span className="text-[14px] leading-[1.5] font-normal tabular-nums text-muted-foreground">
                      {formatIstDateTime(item.createdAtIso)}
                    </span>
                  </span>
                  <span
                    lang={textIsHi ? 'hi' : undefined}
                    className="block text-[14px] leading-[1.5] font-normal text-foreground break-words [overflow-wrap:anywhere]"
                  >
                    {item.originalText}
                  </span>
                </span>
              </label>
            );
          })}
        </div>

        {selectedCount === 0 ? (
          <p className="flex items-center gap-2 rounded-xl border border-[var(--civic-orange-border)] bg-[var(--civic-orange-surface)] px-3 py-2 text-[14px] leading-[1.5] font-semibold text-[var(--civic-orange)]">
            <AlertTriangleIcon aria-hidden="true" className="size-4 shrink-0" />
            <span>{t.moderator.splitDialog.selectAtLeastOneWarning}</span>
          </p>
        ) : remainingCount < 1 ? (
          <p className="flex items-center gap-2 rounded-xl border border-[var(--civic-orange-border)] bg-[var(--civic-orange-surface)] px-3 py-2 text-[14px] leading-[1.5] font-semibold text-[var(--civic-orange)]">
            <AlertTriangleIcon aria-hidden="true" className="size-4 shrink-0" />
            <span>{t.moderator.splitDialog.keepAtLeastOneWarning}</span>
          </p>
        ) : null}
      </div>

      <div className="space-y-2">
        <label
          htmlFor="split-new-title-input"
          className="text-[14px] leading-[1.5] font-semibold text-foreground"
        >
          {t.moderator.splitDialog.newIssueTitleLabel}
        </label>
        <Input
          id="split-new-title-input"
          value={newTitle}
          onChange={(event) => setNewTitle(event.target.value)}
          maxLength={160}
          disabled={isSubmitting}
          placeholder={t.moderator.splitDialog.newIssueTitlePlaceholder}
          className="min-h-12 rounded-xl border-input bg-card px-3 text-[16px] leading-[1.6] font-normal text-foreground"
        />
        <p className="text-[14px] leading-[1.5] font-normal text-muted-foreground">
          {t.moderator.splitDialog.newIssueTitleHint}
        </p>
      </div>

      <div className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <label
            htmlFor="split-reason-input"
            className="text-[14px] leading-[1.5] font-semibold text-foreground"
          >
            {t.moderator.splitDialog.reasonLabel}
          </label>
          <span className="text-[14px] leading-[1.5] font-normal tabular-nums text-muted-foreground">
            {fillTemplate(t.moderator.splitDialog.charCountTemplate, {
              count: formatNumber(trimmedReason.length),
              min: formatNumber(MODERATION_REASON_MIN_LENGTH),
            })}
          </span>
        </div>
        <Textarea
          id="split-reason-input"
          value={reason}
          onChange={(event) => setReason(event.target.value)}
          maxLength={MODERATION_REASON_MAX_LENGTH}
          disabled={isSubmitting}
          placeholder={t.moderator.splitDialog.reasonPlaceholder}
          className="min-h-24 rounded-xl border-input bg-card p-3 text-[16px] leading-[1.6] font-normal text-foreground"
        />
        <p className="text-[14px] leading-[1.5] font-normal text-muted-foreground">
          {t.moderator.splitDialog.reasonHint}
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
          disabled={!canSubmit}
          className="min-h-12 w-full rounded-xl bg-primary px-5 text-[14px] leading-[1.5] font-semibold text-primary-foreground hover:bg-primary-hover sm:w-auto"
        >
          {isSubmitting ? (
            <Loader2Icon aria-hidden="true" className="size-4 animate-spin" />
          ) : (
            <SplitIcon aria-hidden="true" className="size-4" />
          )}
          <span>
            {isSubmitting
              ? t.moderator.actions.submitting
              : t.moderator.splitDialog.submitCta}
          </span>
        </Button>
      </div>
    </form>
  );
}

export function SplitIssueDialog({
  open,
  onOpenChange,
  issue,
  onSplitComplete,
  onConflict,
}: SplitIssueDialogProps) {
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
        className="max-h-[90vh] w-[min(94vw,40rem)] overflow-y-auto rounded-2xl border border-border bg-card p-6 text-foreground shadow-[var(--shadow-card-hover)] sm:max-w-[40rem]"
      >
        <DialogHeader className="space-y-2 pr-8 text-left">
          <DialogTitle
            lang={isHi ? 'hi' : undefined}
            className={cn(
              'font-display text-[24px] font-semibold text-foreground break-words [overflow-wrap:anywhere]',
              isHi ? 'leading-[1.5]' : 'leading-[1.3]',
            )}
          >
            {t.moderator.splitDialog.title}
          </DialogTitle>
          <DialogDescription className="text-[14px] leading-[1.5] font-normal text-muted-foreground break-words [overflow-wrap:anywhere]">
            {t.moderator.splitDialog.description}
          </DialogDescription>
        </DialogHeader>

        {open && issue ? (
          <SplitIssueForm
            key={`${issue.id}:${issue.version}`}
            issue={issue}
            onClose={() => onOpenChange(false)}
            onBusyChange={setBusy}
            onSplitComplete={onSplitComplete}
            onConflict={onConflict}
          />
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
