'use client';

import {
  ArrowDownIcon,
  ArrowRightIcon,
  CheckCircle2Icon,
  ChevronLeftIcon,
  ChevronRightIcon,
  ConstructionIcon,
  DropletsIcon,
  GitMergeIcon,
  LightbulbOffIcon,
  Loader2Icon,
  MapPinIcon,
  Trash2Icon,
  WavesIcon,
  XIcon,
  type LucideIcon,
} from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import type {
  ModeratorDuplicatePair,
  ModeratorIssueItem,
} from '@/core/domain/moderation';
import type { IssueCategory } from '@/core/domain/types';
import { formatIstDateTime, hasDevanagari } from '@/lib/format-ist';
import { useI18n } from '@/lib/i18n/I18nProvider';
import { cn } from '@/lib/utils';

const CATEGORY_ICONS: Record<IssueCategory, LucideIcon> = {
  pothole: ConstructionIcon,
  garbage: Trash2Icon,
  water_leakage: DropletsIcon,
  streetlight: LightbulbOffIcon,
  drainage: WavesIcon,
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

export function getSafeModeratorPreviewPhoto(
  issue: ModeratorIssueItem,
): string | null {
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

export interface DuplicateSpotlightCardProps {
  pair: ModeratorDuplicatePair | null;
  activeIndex: number;
  totalPairs: number;
  onSelectIndex: (index: number) => void;
  onMerge: (pair: ModeratorDuplicatePair) => void;
  onDismiss: (pair: ModeratorDuplicatePair) => Promise<void> | void;
  isDismissing?: boolean;
}

export function DuplicateSpotlightCard({
  pair,
  activeIndex,
  totalPairs,
  onSelectIndex,
  onMerge,
  onDismiss,
  isDismissing = false,
}: DuplicateSpotlightCardProps) {
  const { locale, t, formatNumber } = useI18n();
  const isHi = locale === 'hi';

  const renderPreviewTile = (
    issue: ModeratorIssueItem,
    roleLabel: string,
    isTarget: boolean,
  ) => {
    const previewPath = getSafeModeratorPreviewPhoto(issue);
    const CategoryIcon = CATEGORY_ICONS[issue.category];
    const titleIsHi = issue.language === 'hi' || hasDevanagari(issue.title);
    const issueHref = `/issues/${encodeURIComponent(issue.id)}`;

    return (
      <div
        className={cn(
          'flex min-w-0 flex-col overflow-hidden rounded-xl border bg-card transition-colors',
          isTarget
            ? 'border-[var(--mint-border)] bg-[var(--mint)]/35'
            : 'border-border bg-background/60',
        )}
      >
        <div className="relative aspect-[16/10] w-full overflow-hidden bg-muted/40">
          {previewPath ? (
            <Image
              src={previewPath}
              alt={issue.title}
              width={480}
              height={300}
              unoptimized
              className="h-full w-full object-cover"
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center text-muted-foreground">
              <CategoryIcon aria-hidden="true" className="size-7" />
            </div>
          )}
          <span
            className={cn(
              'absolute top-2 left-2 inline-flex min-h-6 items-center rounded-full border px-2 py-0.5 text-[14px] leading-[1.3] font-semibold backdrop-blur-sm',
              isTarget
                ? 'border-[var(--mint-border)] bg-[var(--mint)]/95 text-[var(--mint-ink)]'
                : 'border-[var(--civic-orange-border)] bg-card/90 text-[var(--civic-orange)]',
            )}
          >
            {roleLabel}
          </span>
        </div>

        <div className="flex min-w-0 flex-1 flex-col gap-1.5 p-3">
          <Link
            href={issueHref}
            className="truncate text-[14px] leading-[1.4] font-semibold tabular-nums text-foreground hover:text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            {issue.id}
          </Link>
          <p
            lang={titleIsHi ? 'hi' : undefined}
            className="line-clamp-2 text-[14px] leading-[1.4] font-normal text-muted-foreground break-words [overflow-wrap:anywhere]"
          >
            {issue.title}
          </p>
          <p className="mt-auto flex items-center gap-1 pt-1 text-[14px] leading-[1.35] font-normal tabular-nums text-muted-foreground">
            <MapPinIcon aria-hidden="true" className="size-3.5 shrink-0" />
            <span className="truncate">{issue.areaLabel}</span>
          </p>
          <p className="text-[14px] leading-[1.35] font-normal tabular-nums text-muted-foreground">
            {formatIstDateTime(issue.updatedAtIso)}
          </p>
        </div>
      </div>
    );
  };

  if (!pair) {
    return (
      <section
        data-testid="duplicate-spotlight-card"
        aria-labelledby="duplicate-spotlight-heading"
        className="flex flex-col items-center justify-center rounded-2xl border border-[var(--mint-border)] bg-gradient-to-br from-[var(--mint)]/70 via-card to-[var(--status-progress-bg)]/45 p-6 text-center shadow-[var(--shadow-card)] xl:sticky xl:top-24"
      >
        <div className="mb-3 inline-flex size-12 items-center justify-center rounded-full border border-[var(--mint-border)] bg-card text-[var(--mint-ink)] shadow-[var(--shadow-card)]">
          <CheckCircle2Icon aria-hidden="true" className="size-6" />
        </div>
        <h3
          id="duplicate-spotlight-heading"
          lang={isHi ? 'hi' : undefined}
          className={cn(
            'font-display text-[24px] font-semibold text-foreground',
            isHi ? 'leading-[1.5]' : 'leading-[1.3]',
          )}
        >
          {t.moderator.duplicate.spotlightEmptyHeading}
        </h3>
        <p className="mt-2 max-w-sm text-[14px] leading-[1.55] text-muted-foreground">
          {t.moderator.duplicate.spotlightEmptyBody}
        </p>
      </section>
    );
  }

  const combinedPct = Math.round(pair.combinedScore * 100);
  const similarityPct = Math.round(pair.vectorSimilarity * 100);
  const distanceMeters = Math.round(pair.geoDistanceMeters);

  return (
    <section
      data-testid="duplicate-spotlight-card"
      aria-labelledby="duplicate-spotlight-heading"
      className="flex min-w-0 flex-col gap-4 rounded-2xl border border-border bg-card p-5 shadow-[var(--shadow-card)] sm:p-6 xl:sticky xl:top-24"
    >
      {/* Header + Pair Pager */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <span className="inline-flex size-8 shrink-0 items-center justify-center rounded-lg border border-[var(--mint-border)] bg-[var(--mint)] text-[var(--mint-ink)]">
            <GitMergeIcon aria-hidden="true" className="size-4" />
          </span>
          <h3
            id="duplicate-spotlight-heading"
            lang={isHi ? 'hi' : undefined}
            className={cn(
              'font-display text-[24px] font-semibold text-foreground truncate',
              isHi ? 'leading-[1.45]' : 'leading-[1.25]',
            )}
          >
            {t.moderator.duplicate.spotlightHeading}
          </h3>
        </div>

        {totalPairs > 1 ? (
          <div className="flex shrink-0 items-center gap-1">
            <button
              type="button"
              aria-label={t.moderator.duplicate.spotlightPrevLabel}
              disabled={activeIndex <= 0}
              onClick={() => onSelectIndex(Math.max(0, activeIndex - 1))}
              className="inline-flex size-9 items-center justify-center rounded-lg border border-border bg-card text-foreground transition-colors hover:bg-muted disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              <ChevronLeftIcon aria-hidden="true" className="size-4" />
            </button>
            <span className="px-2 text-[14px] leading-[1.4] font-semibold tabular-nums text-muted-foreground">
              {fillTemplate(t.moderator.duplicate.spotlightPagerTemplate, {
                current: formatNumber(activeIndex + 1),
                total: formatNumber(totalPairs),
              })}
            </span>
            <button
              type="button"
              aria-label={t.moderator.duplicate.spotlightNextLabel}
              disabled={activeIndex >= totalPairs - 1}
              onClick={() =>
                onSelectIndex(Math.min(totalPairs - 1, activeIndex + 1))
              }
              className="inline-flex size-9 items-center justify-center rounded-lg border border-border bg-card text-foreground transition-colors hover:bg-muted disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              <ChevronRightIcon aria-hidden="true" className="size-4" />
            </button>
          </div>
        ) : (
          <span className="inline-flex min-h-6 items-center rounded-full border border-[var(--mint-border)] bg-[var(--mint)] px-2.5 py-0.5 text-[14px] leading-[1.4] font-semibold text-[var(--mint-ink)]">
            {t.moderator.duplicate.spotlightPinnedBadge}
          </span>
        )}
      </div>

      {/* Side-by-side Source -> Canonical Target Photo Comparison */}
      <div className="relative grid grid-cols-1 items-stretch gap-3 sm:grid-cols-2">
        {renderPreviewTile(
          pair.sourceIssue,
          t.moderator.duplicate.spotlightSourceShort,
          false,
        )}

        <div
          aria-hidden="true"
          className="pointer-events-none flex items-center justify-center sm:absolute sm:top-[30%] sm:left-1/2 sm:z-10 sm:-translate-x-1/2 sm:-translate-y-1/2"
        >
          <span className="inline-flex size-9 items-center justify-center rounded-full border border-[var(--mint-border)] bg-card text-[var(--mint-ink)] shadow-[var(--shadow-elevated)]">
            <ArrowDownIcon className="size-4 sm:hidden" />
            <ArrowRightIcon className="hidden size-4 sm:block" />
          </span>
        </div>

        {renderPreviewTile(
          pair.candidateIssue,
          t.moderator.duplicate.spotlightTargetShort,
          true,
        )}
      </div>

      {/* Real Computed Match Verdict Strip */}
      <div className="flex flex-col items-center gap-1.5 rounded-xl border border-[var(--mint-border)] bg-[var(--mint)]/75 px-4 py-3 text-center">
        <p
          data-testid="duplicate-spotlight-match"
          className="text-[14px] leading-[1.45] font-semibold tabular-nums text-[var(--mint-ink)]"
        >
          {fillTemplate(t.moderator.duplicate.spotlightMatchTemplate, {
            percent: formatNumber(combinedPct),
            meters: formatNumber(distanceMeters),
          })}
          {' · '}
          {pair.categoryMatch
            ? t.moderator.duplicate.sameCategoryBadge
            : t.moderator.duplicate.differentCategoryBadge}
        </p>
        <p className="text-[14px] leading-[1.4] font-normal tabular-nums text-muted-foreground">
          {fillTemplate(t.moderator.duplicate.similarityTemplate, {
            percent: formatNumber(similarityPct),
          })}
        </p>
      </div>

      {pair.summary ? (
        <p
          lang={hasDevanagari(pair.summary) || isHi ? 'hi' : undefined}
          className="rounded-xl border border-border bg-muted/35 px-3.5 py-2.5 text-[14px] leading-[1.5] text-foreground break-words [overflow-wrap:anywhere]"
        >
          <span className="font-semibold text-muted-foreground">
            {t.moderator.duplicate.summaryLabel}:{' '}
          </span>
          {pair.summary}
        </p>
      ) : null}

      {/* Primary Action Stack */}
      <div className="flex flex-col gap-2">
        <Button
          type="button"
          data-testid="duplicate-spotlight-merge"
          disabled={isDismissing}
          onClick={() => onMerge(pair)}
          className="min-h-12 w-full rounded-xl bg-foreground px-5 text-[14px] leading-[1.5] font-semibold text-card shadow-[var(--shadow-card)] hover:bg-foreground/90"
        >
          <GitMergeIcon aria-hidden="true" className="size-4" />
          <span>{t.moderator.duplicate.spotlightMergeCta}</span>
        </Button>

        <Button
          type="button"
          variant="outline"
          data-testid="duplicate-spotlight-dismiss"
          disabled={isDismissing}
          onClick={() => void onDismiss(pair)}
          className="min-h-11 w-full rounded-xl border-border bg-card px-4 text-[14px] leading-[1.5] font-semibold text-muted-foreground hover:bg-muted hover:text-foreground"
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
      </div>
    </section>
  );
}
