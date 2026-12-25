'use client';

import { useState } from 'react';
import Link from 'next/link';
import { CheckIcon, Loader2Icon, PlusIcon } from 'lucide-react';
import { toast } from 'sonner';

import { Button } from '@/components/ui/button';
import {
  ConfirmIssueResponseSchema,
  type ConfirmIssueResponse,
} from '@/core/domain/issue-timeline';
import { useI18n } from '@/lib/i18n/I18nProvider';

export interface ConfirmFollowButtonProps {
  issueId: string;
  isAuthenticated: boolean;
  isConfirmed: boolean;
  isDisabledMerged: boolean;
  onConfirmSuccess: (res: ConfirmIssueResponse) => void;
}

export function ConfirmFollowButton({
  issueId,
  isAuthenticated,
  isConfirmed,
  isDisabledMerged,
  onConfirmSuccess,
}: ConfirmFollowButtonProps) {
  const { locale, t } = useI18n();
  const [isPending, setIsPending] = useState(false);

  if (isDisabledMerged) {
    return (
      <p
        lang={locale === 'hi' ? 'hi' : undefined}
        className="rounded-xl border border-border bg-muted px-4 py-3 text-[14px] leading-[1.5] font-normal text-muted-foreground break-words [overflow-wrap:anywhere]"
      >
        {t.issueTimeline.confirmUnavailableMerged}
      </p>
    );
  }

  if (!isAuthenticated) {
    const nextPath = `/issues/${issueId}`;
    return (
      <Button
        asChild
        className="min-h-12 w-full rounded-xl bg-primary px-4 py-2.5 text-[14px] leading-[1.5] font-semibold text-primary-foreground hover:bg-[var(--primary-hover)] whitespace-normal break-words [overflow-wrap:anywhere]"
      >
        <Link
          href={`/sign-in?next=${encodeURIComponent(nextPath)}`}
          lang={locale === 'hi' ? 'hi' : undefined}
        >
          <PlusIcon aria-hidden="true" className="size-4 shrink-0" />
          <span>{t.issueTimeline.signInToConfirmCta}</span>
        </Link>
      </Button>
    );
  }

  const handleToggle = async () => {
    if (isPending) return;
    setIsPending(true);
    const nextAction = isConfirmed ? 'unconfirm' : 'confirm';

    try {
      const response = await fetch(
        `/api/issues/${encodeURIComponent(issueId)}/confirm`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          cache: 'no-store',
          body: JSON.stringify({ action: nextAction }),
        },
      );

      if (!response.ok) {
        toast.error(t.issueTimeline.confirmErrorToast);
        return;
      }

      const raw = (await response.json()) as unknown;
      const parsed = ConfirmIssueResponseSchema.safeParse(raw);
      if (!parsed.success) {
        toast.error(t.issueTimeline.confirmErrorToast);
        return;
      }

      onConfirmSuccess(parsed.data);
      toast.success(
        parsed.data.isConfirmed
          ? t.issueTimeline.confirmSuccessToast
          : t.issueTimeline.unconfirmSuccessToast,
      );
    } catch {
      toast.error(t.issueTimeline.confirmErrorToast);
    } finally {
      setIsPending(false);
    }
  };

  return (
    <Button
      type="button"
      onClick={handleToggle}
      disabled={isPending}
      aria-pressed={isConfirmed}
      lang={locale === 'hi' ? 'hi' : undefined}
      variant={isConfirmed ? 'outline' : 'default'}
      className={
        isConfirmed
          ? 'min-h-12 w-full rounded-xl border-[var(--mint-border)] bg-[var(--mint)] px-4 py-2.5 text-[14px] leading-[1.5] font-semibold text-[var(--mint-ink)] hover:bg-[color-mix(in_oklch,var(--mint),var(--foreground)_5%)] whitespace-normal break-words [overflow-wrap:anywhere]'
          : 'min-h-12 w-full rounded-xl bg-primary px-4 py-2.5 text-[14px] leading-[1.5] font-semibold text-primary-foreground hover:bg-[var(--primary-hover)] whitespace-normal break-words [overflow-wrap:anywhere]'
      }
    >
      {isPending ? (
        <Loader2Icon aria-hidden="true" className="size-4 shrink-0 animate-spin" />
      ) : isConfirmed ? (
        <CheckIcon aria-hidden="true" className="size-4 shrink-0" />
      ) : (
        <PlusIcon aria-hidden="true" className="size-4 shrink-0" />
      )}
      <span>
        {isPending
          ? t.issueTimeline.confirmingLabel
          : isConfirmed
            ? t.issueTimeline.followingUnfollowCta
            : t.issueTimeline.confirmFollowCta}
      </span>
    </Button>
  );
}
