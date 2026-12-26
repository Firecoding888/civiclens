'use client';

import {
  ArrowDownIcon,
  ArrowRightIcon,
  ExternalLinkIcon,
  GitMergeIcon,
  Loader2Icon,
  MapPinIcon,
  PinIcon,
  XIcon,
} from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import type {
  ModeratorDuplicatePair,
  ModeratorIssueItem,
} from '@/core/domain/moderation';
import { WORKFLOW_STATUS_BADGE_STYLES } from '@/lib/civic-styles';
import { formatIstDateTime, hasDevanagari } from '@/lib/format-ist';
import { useI18n } from '@/lib/i18n/I18nProvider';
import { cn } from '@/lib/utils';

export interface DuplicateReviewCardProps {
  pair: ModeratorDuplicatePair;
  onMerge: (pair: ModeratorDuplicatePair) => void;
  onDismiss: (pair: ModeratorDuplicatePair) => Promise<void> | void;
  isDismissing?: boolean;
  isPinned?: boolean;
  onPin?: (pair: ModeratorDuplicatePair) => void;
}

function isSafePublicAssetPath(value: string | null | undefined): value is string {
  if (!value) return false;
  return (
    value.startsWith('/') &&
    !value.startsWith('//') &&
    !value.includes('\\') &&
    !value.includes('..') &&
    !/^https?:\/\//i.test(value)
  );
}

function getSafePreviewPhoto(issue: ModeratorIssueItem): string | null {
  for (const item of issue.evidenceItems) {
    if (isSafePublicAssetPath(item.publicAssetPath)) {
      return item.publicAssetPath;
    }
  }
  return null;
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

export function DuplicateReviewCard({
  pair,
  onMerge,
  onDismiss,
  isDismissing = false,
  isPinned = false,
  onPin,
}: DuplicateReviewCardProps) {
  const { locale, t, formatNumber } = useI18n();

  const distanceMeters = Math.round(pair.geoDistanceMeters);
  const similarityPct = Math.round(pair.vectorSimilarity * 100);
  const combinedPct = Math.round(pair.combinedScore * 100);

  const renderIssuePane = (
    issue: ModeratorIssueItem,
    roleLabel: string,
    isTarget: boolean,
  ) => {
    const titleIsHi = issue.language === 'hi' || hasDevanagari(issue.title);
    const previewPath = getSafePreviewPhoto(issue);
    const issueHref = `/issues/${encodeURIComponent(issue.id)}`;

    return (
      <div
        className={cn(
          'flex h-full min-w-0 max-w-full flex-col gap-4 rounded-xl border p-4',
          isTarget
            ? 'border-[var(--mint-border)] bg-[var(--mint)]/45'
            : 'border-border bg-background/60',
        )}
      >
        <div className="min-w-0 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span
              className={cn(
                'inline-flex min-h-6 items-center rounded-full border px-2.5 py-0.5 text-[14px] leading-[1.5] font-semibold',
                isTarget
                  ? 'border-[var(--mint-border)] bg-[var(--mint)] text-[var(--mint-ink)]'
                  : 'border-[var(--civic-orange-border)] bg-[var(--civic-orange-surface)] text-[var(--civic-orange)]',
              )}
            >
              {roleLabel}
            </span>
            <span className="text-[14px] leading-[1.5] font-semibold tabular-nums text-muted-foreground">
              {issue.id}
            </span>
          </div>

          <h4
            lang={titleIsHi ? 'hi' : undefined}
            className="text-[16px] leading-[1.5] font-semibold text-foreground break-words [overflow-wrap:anywhere]"
          >
            {issue.title}
          </h4>

          <div className="flex flex-wrap gap-2">
            <span className="inline-flex min-h-6 items-center rounded-full border border-border bg-[var(--status-neutral-bg)] px-2.5 py-0.5 text-[14px] leading-[1.5] font-semibold text-[var(--status-neutral-ink)]">
              {t.categories[issue.category]}
            </span>
            <span
              className={cn(
                'inline-flex min-h-6 items-center rounded-full border px-2.5 py-0.5 text-[14px] leading-[1.5] font-semibold tabular-nums',
                issue.severity >= 4
                  ? 'border-[var(--civic-orange-border)] bg-[var(--civic-orange-surface)] text-[var(--civic-orange)]'
                  : 'border-border bg-[var(--status-neutral-bg)] text-[var(--status-neutral-ink)]',
              )}
            >
              {fillTemplate(t.moderator.counts.severityTemplate, {
                severity: formatNumber(issue.severity),
              })}
            </span>
            <span
              className={cn(
                'inline-flex min-h-6 items-center rounded-full border px-2.5 py-0.5 text-[14px] leading-[1.5] font-semibold',
                WORKFLOW_STATUS_BADGE_STYLES[issue.workflowStatus],
              )}
            >
              {t.moderator.statuses[issue.workflowStatus]}
            </span>
            <span className="inline-flex min-h-6 items-center rounded-full border border-border bg-card px-2.5 py-0.5 text-[14px] leading-[1.5] font-semibold text-foreground">
              {issue.jurisdiction}
            </span>
          </div>

          <p className="flex items-center gap-1.5 text-[14px] leading-[1.5] font-normal text-muted-foreground break-words [overflow-wrap:anywhere]">
            <MapPinIcon aria-hidden="true" className="size-4 shrink-0" />
            <span>
              {issue.areaLabel} · {issue.wardZone}
            </span>
          </p>

          {previewPath ? (
            <div className="aspect-[16/10] w-full overflow-hidden rounded-xl border border-border bg-muted/30">
              <Image
                src={previewPath}
                alt={issue.title}
                width={480}
                height={300}
                unoptimized
                className="h-full w-full object-cover"
              />
            </div>
          ) : null}

          <div className="grid grid-cols-2 gap-2 rounded-xl border border-border bg-card p-3 tabular-nums">
            <div className="min-w-0">
              <p className="text-[14px] leading-[1.5] font-normal text-muted-foreground">
                {t.moderator.counts.evidenceLabel}
              </p>
              <p className="text-[16px] leading-[1.5] font-semibold text-foreground">
                {formatNumber(issue.evidenceCount)}
              </p>
            </div>
            <div className="min-w-0">
              <p className="text-[14px] leading-[1.5] font-normal text-muted-foreground">
                {t.moderator.counts.confirmLabel}
              </p>
              <p className="text-[16px] leading-[1.5] font-semibold text-[var(--mint-ink)]">
                {formatNumber(issue.confirmCount)}
              </p>
            </div>
          </div>
        </div>

        <div className="mt-auto flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3">
          <span className="text-[14px] leading-[1.5] font-normal tabular-nums text-muted-foreground">
            {formatIstDateTime(issue.updatedAtIso)}
          </span>
          <Link
            href={issueHref}
            className="inline-flex min-h-12 items-center gap-1.5 rounded-xl px-3 text-[14px] leading-[1.5] font-semibold text-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
          >
            <span>{t.moderator.actions.inspect}</span>
            <ExternalLinkIcon aria-hidden="true" className="size-4" />
          </Link>
        </div>
      </div>
    );
  };

  return (
    <article
      data-testid={`duplicate-pair-${pair.id}`}
      className={cn(
        'min-w-0 max-w-full rounded-2xl border bg-card p-4 shadow-[var(--shadow-card)] transition-[border-color,box-shadow] sm:p-5',
        isPinned
          ? 'border-[var(--mint-border)] ring-1 ring-[var(--mint-border)]'
          : 'border-border hover:border-border/80',
      )}
    >
      {/* Metric Bar */}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
        <div className="flex flex-wrap items-center gap-2 tabular-nums">
          <span className="inline-flex min-h-7 items-center rounded-full border border-[var(--mint-border)] bg-[var(--mint)] px-3 py-1 text-[14px] leading-[1.5] font-semibold text-[var(--mint-ink)]">
            {fillTemplate(t.moderator.duplicate.combinedScoreTemplate, {
              percent: formatNumber(combinedPct),
            })}
          </span>
          <span className="inline-flex min-h-7 items-center rounded-full border border-border bg-[var(--status-neutral-bg)] px-3 py-1 text-[14px] leading-[1.5] font-semibold text-[var(--status-neutral-ink)]">
            {fillTemplate(t.moderator.duplicate.distanceTemplate, {
              meters: formatNumber(distanceMeters),
            })}
          </span>
          <span className="inline-flex min-h-7 items-center rounded-full border border-border bg-[var(--status-neutral-bg)] px-3 py-1 text-[14px] leading-[1.5] font-semibold text-[var(--status-neutral-ink)]">
            {fillTemplate(t.moderator.duplicate.similarityTemplate, {
              percent: formatNumber(similarityPct),
            })}
          </span>
          <span
            className={cn(
              'inline-flex min-h-7 items-center rounded-full border px-3 py-1 text-[14px] leading-[1.5] font-semibold',
              pair.categoryMatch
                ? 'border-[var(--mint-border)] bg-[var(--mint)]/70 text-[var(--mint-ink)]'
                : 'border-[var(--status-review-border)] bg-[var(--status-review-bg)] text-[var(--status-review-ink)]',
            )}
          >
            {pair.categoryMatch
              ? t.moderator.duplicate.sameCategoryBadge
              : t.moderator.duplicate.differentCategoryBadge}
          </span>
        </div>

        <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row">
          {onPin ? (
            <Button
              type="button"
              variant="outline"
              aria-pressed={isPinned}
              onClick={() => onPin(pair)}
              className={cn(
                'min-h-12 w-full rounded-xl px-4 text-[14px] leading-[1.5] font-semibold sm:w-auto',
                isPinned
                  ? 'border-[var(--mint-border)] bg-[var(--mint)] text-[var(--mint-ink)]'
                  : 'border-border bg-card text-foreground hover:bg-muted',
              )}
            >
              <PinIcon aria-hidden="true" className="size-4" />
              <span>
                {isPinned
                  ? t.moderator.duplicate.spotlightPinnedBadge
                  : t.moderator.duplicate.spotlightPinButton}
              </span>
            </Button>
          ) : null}
          <Button
            type="button"
            variant="outline"
            disabled={isDismissing}
            onClick={() => void onDismiss(pair)}
            className="min-h-12 w-full rounded-xl border-border bg-card px-4 text-[14px] leading-[1.5] font-semibold text-foreground hover:bg-muted sm:w-auto"
          >
            {isDismissing ? (
              <Loader2Icon aria-hidden="true" className="size-4 animate-spin" />
            ) : (
              <XIcon aria-hidden="true" className="size-4" />
            )}
            <span>
              {isDismissing
                ? t.moderator.actions.dismissing
                : t.moderator.actions.dismiss}
            </span>
          </Button>
          <Button
            type="button"
            disabled={isDismissing}
            onClick={() => onMerge(pair)}
            className="min-h-12 w-full rounded-xl bg-foreground px-5 text-[14px] leading-[1.5] font-semibold text-card shadow-[var(--shadow-card)] hover:bg-foreground/90 sm:w-auto"
          >
            <GitMergeIcon aria-hidden="true" className="size-4" />
            <span>{t.moderator.actions.merge}</span>
          </Button>
        </div>
      </div>

      {/* Side-by-side panes with directional Source -> Target connector */}
      <div className="grid grid-cols-1 items-stretch gap-3 lg:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] lg:gap-4">
        {renderIssuePane(
          pair.sourceIssue,
          t.moderator.duplicate.sourceLabel,
          false,
        )}
        <div
          aria-hidden="true"
          className="flex items-center justify-center py-1 lg:py-0"
        >
          <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-full border border-[var(--mint-border)] bg-[var(--mint)] text-[var(--mint-ink)] shadow-[var(--shadow-card)]">
            <ArrowDownIcon className="size-4 lg:hidden" />
            <ArrowRightIcon className="hidden size-4 lg:block" />
          </span>
        </div>
        {renderIssuePane(
          pair.candidateIssue,
          t.moderator.duplicate.targetLabel,
          true,
        )}
      </div>

      {pair.summary ? (
        <div className="mt-4 flex items-start gap-2 rounded-xl border border-border bg-muted/40 px-4 py-3">
          <ArrowRightIcon
            aria-hidden="true"
            className="mt-1 size-4 shrink-0 text-muted-foreground"
          />
          <p
            lang={hasDevanagari(pair.summary) || locale === 'hi' ? 'hi' : undefined}
            className="text-[14px] leading-[1.5] font-normal text-foreground break-words [overflow-wrap:anywhere]"
          >
            <span className="font-semibold text-muted-foreground">
              {t.moderator.duplicate.summaryLabel}:{' '}
            </span>
            {pair.summary}
          </p>
        </div>
      ) : null}
    </article>
  );
}
