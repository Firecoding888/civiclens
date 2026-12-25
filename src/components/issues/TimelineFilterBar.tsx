'use client';

import { ArrowDownWideNarrowIcon, ArrowUpNarrowWideIcon } from 'lucide-react';

import { Button } from '@/components/ui/button';
import type {
  TimelineBucketCounts,
  TimelineFilterBucket,
  TimelineSortOrder,
} from '@/core/domain/issue-timeline';
import { useI18n } from '@/lib/i18n/I18nProvider';

export interface TimelineFilterBarProps {
  activeBucket: TimelineFilterBucket;
  onBucketChange: (bucket: TimelineFilterBucket) => void;
  sortOrder: TimelineSortOrder;
  onSortOrderChange: (order: TimelineSortOrder) => void;
  counts: TimelineBucketCounts;
}

export function TimelineFilterBar({
  activeBucket,
  onBucketChange,
  sortOrder,
  onSortOrderChange,
  counts,
}: TimelineFilterBarProps) {
  const { locale, t } = useI18n();

  const pills: Array<{
    key: TimelineFilterBucket;
    label: string;
    count: number;
  }> = [
    { key: 'all', label: t.issueTimeline.filterAll, count: counts.all },
    {
      key: 'evidence',
      label: t.issueTimeline.filterEvidence,
      count: counts.evidence,
    },
    { key: 'ai', label: t.issueTimeline.filterAi, count: counts.ai },
    {
      key: 'accountability',
      label: t.issueTimeline.filterAccountability,
      count: counts.accountability,
    },
  ];

  const isNewest = sortOrder === 'newest';

  return (
    <div className="flex min-w-0 max-w-full flex-col gap-3 rounded-2xl border border-border bg-card p-3 sm:flex-row sm:items-center sm:justify-between sm:p-4">
      <div
        role="group"
        aria-label={t.issueTimeline.filtersHeading}
        className="flex min-w-0 flex-wrap items-center gap-2"
      >
        {pills.map((pill) => {
          const isActive = activeBucket === pill.key;
          return (
            <button
              key={pill.key}
              type="button"
              aria-pressed={isActive}
              lang={locale === 'hi' ? 'hi' : undefined}
              onClick={() => onBucketChange(pill.key)}
              className={`inline-flex min-h-12 items-center gap-2 rounded-full border px-4 py-2 text-[14px] leading-[1.5] font-semibold transition-colors focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:outline-none ${
                isActive
                  ? 'border-primary bg-primary text-primary-foreground'
                  : 'border-border bg-background text-foreground hover:bg-muted'
              }`}
            >
              <span>{pill.label}</span>
              <span
                className={`rounded-full px-2 py-0.5 text-[14px] leading-[1.2] font-semibold tabular-nums ${
                  isActive
                    ? 'bg-primary-foreground/20 text-primary-foreground'
                    : 'bg-muted text-muted-foreground'
                }`}
              >
                {pill.count}
              </span>
            </button>
          );
        })}
      </div>

      <Button
        type="button"
        variant="outline"
        aria-pressed={isNewest}
        lang={locale === 'hi' ? 'hi' : undefined}
        onClick={() => onSortOrderChange(isNewest ? 'oldest' : 'newest')}
        className="min-h-12 shrink-0 rounded-xl border-border bg-background px-4 text-[14px] leading-[1.5] font-semibold text-foreground hover:bg-muted"
      >
        {isNewest ? (
          <ArrowDownWideNarrowIcon aria-hidden="true" className="size-4 shrink-0" />
        ) : (
          <ArrowUpNarrowWideIcon aria-hidden="true" className="size-4 shrink-0" />
        )}
        <span>
          {isNewest ? t.issueTimeline.sortNewest : t.issueTimeline.sortOldest}
        </span>
      </Button>
    </div>
  );
}
