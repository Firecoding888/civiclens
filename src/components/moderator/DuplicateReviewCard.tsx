'use client';

import {
  ArrowRightIcon,
  ExternalLinkIcon,
  GitMergeIcon,
  Loader2Icon,
  MapPinIcon,
  XIcon,
} from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import type {
  ModeratorDuplicatePair,
  ModeratorIssueItem,
  WorkflowStatus,
} from '@/core/domain/moderation';
import { formatIstDateTime, hasDevanagari } from '@/lib/format-ist';
import { useI18n } from '@/lib/i18n/I18nProvider';
import { cn } from '@/lib/utils';

export interface DuplicateReviewCardProps {
  pair: ModeratorDuplicatePair;
  onMerge: (pair: ModeratorDuplicatePair) => void;
  onDismiss: (pair: ModeratorDuplicatePair) => Promise<void> | void;
  isDismissing?: boolean;
}

const STATUS_BADGE_STYLES: Record<WorkflowStatus, string> = {
  resolved: 'border-[var(--mint-border)] bg-[var(--mint)] text-[var(--mint-ink)]',
  in_progress:
    'border-primary/20 bg-[var(--status-progress-bg)] text-[var(--status-progress-ink)]',
  needs_review:
    'border-amber-200 bg-[var(--status-review-bg)] text-[var(--status-review-ink)]',
  reopened:
    'border-[var(--civic-orange-border)] bg-[var(--civic-orange-surface)] text-[var(--civic-orange)]',
  reported:
    'border-border bg-[var(--status-neutral-bg)] text-[var(--status-neutral-ink)]',
  merged:
    'border-border bg-[var(--status-neutral-bg)] text-[var(--status-neutral-ink)]',
  rejected:
    'border-destructive/20 bg-[var(--status-error-bg)] text-destructive',
};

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
          'flex min-w-0 max-w-full flex-col justify-between gap-4 rounded-xl border p-4',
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
                STATUS_BADGE_STYLES[issue.workflowStatus],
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
            <div className="overflow-hidden rounded-xl border border-border bg-card">
              <Image
                src={previewPath}
                alt={issue.title}
                width={640}
                height={288}
                unoptimized
                className="h-36 w-full object-cover"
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

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3">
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
      className="min-w-0 max-w-full rounded-2xl border border-border bg-card p-4 shadow-[var(--shadow-card)] sm:p-6"
    >
      {/* Metric Bar */}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
        <div className="flex flex-wrap items-center gap-2 tabular-nums">
          <span className="inline-flex min-h-7 items-center rounded-full border border-primary/20 bg-[var(--status-progress-bg)] px-3 py-1 text-[14px] leading-[1.5] font-semibold text-[var(--status-progress-ink)]">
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
                ? 'border-[var(--mint-border)] bg-[var(--mint)] text-[var(--mint-ink)]'
                : 'border-amber-200 bg-[var(--status-review-bg)] text-[var(--status-review-ink)]',
            )}
          >
            {pair.categoryMatch
              ? t.moderator.duplicate.sameCategoryBadge
              : t.moderator.duplicate.differentCategoryBadge}
          </span>
        </div>

        <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row">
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
            className="min-h-12 w-full rounded-xl bg-primary px-5 text-[14px] leading-[1.5] font-semibold text-primary-foreground hover:bg-primary-hover sm:w-auto"
          >
            <GitMergeIcon aria-hidden="true" className="size-4" />
            <span>{t.moderator.actions.merge}</span>
          </Button>
        </div>
      </div>

      {/* Side-by-side panes */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {renderIssuePane(
          pair.sourceIssue,
          t.moderator.duplicate.sourceLabel,
          false,
        )}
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
