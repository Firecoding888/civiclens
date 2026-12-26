'use client';

import {
  AlertTriangleIcon,
  CheckCircle2Icon,
  ConstructionIcon,
  DropletsIcon,
  ExternalLinkIcon,
  FilterXIcon,
  FlameIcon,
  GitMergeIcon,
  HistoryIcon,
  InfoIcon,
  LightbulbOffIcon,
  Loader2Icon,
  RefreshCwIcon,
  RotateCcwIcon,
  SearchIcon,
  ShieldCheckIcon,
  Trash2Icon,
  WavesIcon,
  type LucideIcon,
} from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';
import { useCallback, useMemo, useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip';
import {
  ModeratorQueueDTOSchema,
  type ModeratorDuplicatePair,
  type ModeratorIssueItem,
  type ModeratorMergeRecord,
  type ModeratorQueueDTO,
} from '@/core/domain/moderation';
import {
  IssueCategorySchema,
  JurisdictionSchema,
  type IssueCategory,
  type Jurisdiction,
} from '@/core/domain/types';
import { WORKFLOW_STATUS_BADGE_STYLES } from '@/lib/civic-styles';
import { formatIstDateTime, hasDevanagari } from '@/lib/format-ist';
import { useI18n } from '@/lib/i18n/I18nProvider';
import { cn } from '@/lib/utils';
import { DuplicateReviewCard } from './DuplicateReviewCard';
import {
  DuplicateSpotlightCard,
  getSafeModeratorPreviewPhoto,
} from './DuplicateSpotlightCard';
import { IssueTriageSheet } from './IssueTriageSheet';
import { MergeIssueDialog } from './MergeIssueDialog';
import { SplitIssueDialog } from './SplitIssueDialog';
import { UnmergeDialog } from './UnmergeDialog';

const CATEGORY_ICONS: Record<IssueCategory, LucideIcon> = {
  pothole: ConstructionIcon,
  garbage: Trash2Icon,
  water_leakage: DropletsIcon,
  streetlight: LightbulbOffIcon,
  drainage: WavesIcon,
};

export interface ModeratorDashboardClientProps {
  initialData: ModeratorQueueDTO;
  moderatorDisplayName: string;
}

type ModeratorTab =
  | 'needs_verification'
  | 'duplicate_review'
  | 'reopened'
  | 'high_severity'
  | 'merged_history';

const ALL_CATEGORIES = IssueCategorySchema.options;
const ALL_JURISDICTIONS = JurisdictionSchema.options;

function fillTemplate(
  template: string,
  values: Record<string, string | number>,
): string {
  return Object.entries(values).reduce(
    (result, [key, value]) => result.replaceAll(`{${key}}`, String(value)),
    template,
  );
}

function matchesIssueFilters(
  issue: ModeratorIssueItem,
  normalizedQuery: string,
  category: 'all' | IssueCategory,
  jurisdiction: 'all' | Jurisdiction,
): boolean {
  if (category !== 'all' && issue.category !== category) {
    return false;
  }
  if (jurisdiction !== 'all' && issue.jurisdiction !== jurisdiction) {
    return false;
  }
  if (!normalizedQuery) {
    return true;
  }
  const haystack = [
    issue.id,
    issue.title,
    issue.summaryEn,
    issue.areaLabel,
    issue.wardZone,
    issue.jurisdiction,
  ]
    .join(' ')
    .toLowerCase();
  return haystack.includes(normalizedQuery);
}

export function ModeratorDashboardClient({
  initialData,
  moderatorDisplayName,
}: ModeratorDashboardClientProps) {
  const { locale, t, formatNumber } = useI18n();
  const isHi = locale === 'hi';

  const [queueData, setQueueData] = useState<ModeratorQueueDTO>(initialData);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [refreshError, setRefreshError] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<ModeratorTab>('needs_verification');
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'all' | IssueCategory>(
    'all',
  );
  const [jurisdictionFilter, setJurisdictionFilter] = useState<
    'all' | Jurisdiction
  >('all');

  const [dismissingPairId, setDismissingPairId] = useState<string | null>(null);
  const [pinnedPairId, setPinnedPairId] = useState<string | null>(null);

  // Dialog & Sheet states
  const [triageIssue, setTriageIssue] = useState<ModeratorIssueItem | null>(null);
  const [triageOpen, setTriageOpen] = useState(false);

  const [mergeState, setMergeState] = useState<{
    open: boolean;
    source: ModeratorIssueItem | null;
    target: ModeratorIssueItem | null;
    duplicateCandidateId: string | null;
  }>({
    open: false,
    source: null,
    target: null,
    duplicateCandidateId: null,
  });

  const [unmergeState, setUnmergeState] = useState<{
    open: boolean;
    record: ModeratorMergeRecord | null;
  }>({ open: false, record: null });

  const [splitState, setSplitState] = useState<{
    open: boolean;
    issue: ModeratorIssueItem | null;
  }>({ open: false, issue: null });

  const refreshQueue = useCallback(async () => {
    setIsRefreshing(true);
    setRefreshError(null);
    try {
      const response = await fetch('/api/moderator/queue', {
        method: 'GET',
        cache: 'no-store',
      });

      if (!response.ok) {
        setRefreshError(t.moderator.errorBody);
        return;
      }

      const raw = (await response.json()) as unknown;
      const parsed = ModeratorQueueDTOSchema.safeParse(raw);
      if (!parsed.success) {
        setRefreshError(t.moderator.errorBody);
        return;
      }

      setQueueData(parsed.data);
    } catch {
      setRefreshError(t.moderator.errorBody);
    } finally {
      setIsRefreshing(false);
    }
  }, [t.moderator.errorBody]);

  // D-06: On any 409 CONFLICT, show bilingual toast and automatically refetch queue data.
  const handleConflict = useCallback(() => {
    toast.warning(t.moderator.conflictToast);
    void refreshQueue();
  }, [refreshQueue, t.moderator.conflictToast]);

  const handleDismissDuplicate = async (pair: ModeratorDuplicatePair) => {
    if (dismissingPairId) return;
    setDismissingPairId(pair.id);
    try {
      const response = await fetch(
        `/api/moderator/duplicates/${encodeURIComponent(pair.id)}/dismiss`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          cache: 'no-store',
          body: JSON.stringify({}),
        },
      );

      if (response.status === 409) {
        handleConflict();
        return;
      }

      if (!response.ok) {
        toast.error(t.moderator.duplicate.dismissErrorToast);
        return;
      }

      toast.success(t.moderator.duplicate.dismissSuccessToast);
      await refreshQueue();
    } catch {
      toast.error(t.moderator.duplicate.dismissErrorToast);
    } finally {
      setDismissingPairId(null);
    }
  };

  const normalizedQuery = searchQuery.trim().toLowerCase();

  const filteredNeedsVerification = useMemo(
    () =>
      queueData.needsVerification.filter((issue) =>
        matchesIssueFilters(
          issue,
          normalizedQuery,
          categoryFilter,
          jurisdictionFilter,
        ),
      ),
    [
      queueData.needsVerification,
      normalizedQuery,
      categoryFilter,
      jurisdictionFilter,
    ],
  );

  const filteredDuplicates = useMemo(
    () =>
      queueData.duplicateReview.filter(
        (pair) =>
          matchesIssueFilters(
            pair.sourceIssue,
            normalizedQuery,
            categoryFilter,
            jurisdictionFilter,
          ) ||
          matchesIssueFilters(
            pair.candidateIssue,
            normalizedQuery,
            categoryFilter,
            jurisdictionFilter,
          ),
      ),
    [
      queueData.duplicateReview,
      normalizedQuery,
      categoryFilter,
      jurisdictionFilter,
    ],
  );

  const filteredReopened = useMemo(
    () =>
      queueData.reopened.filter((issue) =>
        matchesIssueFilters(
          issue,
          normalizedQuery,
          categoryFilter,
          jurisdictionFilter,
        ),
      ),
    [queueData.reopened, normalizedQuery, categoryFilter, jurisdictionFilter],
  );

  const filteredHighSeverity = useMemo(
    () =>
      queueData.highSeverity.filter((issue) =>
        matchesIssueFilters(
          issue,
          normalizedQuery,
          categoryFilter,
          jurisdictionFilter,
        ),
      ),
    [
      queueData.highSeverity,
      normalizedQuery,
      categoryFilter,
      jurisdictionFilter,
    ],
  );

  const filteredMergedHistory = useMemo(() => {
    if (!normalizedQuery) {
      return queueData.mergedHistory;
    }
    return queueData.mergedHistory.filter((record) => {
      const haystack = [
        record.id,
        record.sourceIssueId,
        record.sourceTitle,
        record.targetIssueId,
        record.targetTitle,
        record.reason,
        record.mergedByLabel,
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(normalizedQuery);
    });
  }, [queueData.mergedHistory, normalizedQuery]);

  const hasActiveFilters =
    normalizedQuery.length > 0 ||
    categoryFilter !== 'all' ||
    jurisdictionFilter !== 'all';

  const resetFilters = () => {
    setSearchQuery('');
    setCategoryFilter('all');
    setJurisdictionFilter('all');
  };

  const tabCounts: Record<ModeratorTab, { shown: number; total: number }> = {
    needs_verification: {
      shown: filteredNeedsVerification.length,
      total: queueData.needsVerification.length,
    },
    duplicate_review: {
      shown: filteredDuplicates.length,
      total: queueData.duplicateReview.length,
    },
    reopened: {
      shown: filteredReopened.length,
      total: queueData.reopened.length,
    },
    high_severity: {
      shown: filteredHighSeverity.length,
      total: queueData.highSeverity.length,
    },
    merged_history: {
      shown: filteredMergedHistory.length,
      total: queueData.mergedHistory.length,
    },
  };

  const sortedFilteredDuplicates = useMemo(
    () =>
      [...filteredDuplicates].sort(
        (a, b) => b.combinedScore - a.combinedScore,
      ),
    [filteredDuplicates],
  );

  const activeSpotlightIndex = useMemo(() => {
    if (sortedFilteredDuplicates.length === 0) return 0;
    if (!pinnedPairId) return 0;
    const found = sortedFilteredDuplicates.findIndex(
      (pair) => pair.id === pinnedPairId,
    );
    return found >= 0 ? found : 0;
  }, [pinnedPairId, sortedFilteredDuplicates]);

  const activeSpotlightPair =
    sortedFilteredDuplicates[activeSpotlightIndex] ?? null;

  const totalWorkload = Math.max(
    1,
    queueData.kpis.needsVerification +
      queueData.kpis.duplicateReview +
      queueData.kpis.reopened +
      queueData.kpis.highSeverity,
  );
  const rawActiveWorkload =
    queueData.kpis.needsVerification +
    queueData.kpis.duplicateReview +
    queueData.kpis.reopened;

  const kpiCards = [
    {
      key: 'needsVerification',
      label: t.moderator.kpis.needsVerification,
      hint: t.moderator.kpis.needsVerificationHint,
      tooltip: t.moderator.kpis.needsVerificationTooltip,
      value: queueData.kpis.needsVerification,
      icon: ShieldCheckIcon,
      accentClass: 'text-foreground',
      topBarClass: 'bg-[var(--status-review-ink)]',
      meterClass: 'bg-[var(--status-review-ink)]',
      share: Math.min(
        100,
        Math.round((queueData.kpis.needsVerification / totalWorkload) * 100),
      ),
      iconWrapClass:
        'border-[var(--status-review-border)] bg-[var(--status-review-bg)] text-[var(--status-review-ink)]',
    },
    {
      key: 'duplicateReview',
      label: t.moderator.kpis.duplicateReview,
      hint: t.moderator.kpis.duplicateReviewHint,
      tooltip: t.moderator.kpis.duplicateReviewTooltip,
      value: queueData.kpis.duplicateReview,
      icon: GitMergeIcon,
      accentClass: 'text-foreground',
      topBarClass: 'bg-primary',
      meterClass: 'bg-primary',
      share: Math.min(
        100,
        Math.round((queueData.kpis.duplicateReview / totalWorkload) * 100),
      ),
      iconWrapClass:
        'border-[var(--status-progress-border)] bg-[var(--status-progress-bg)] text-[var(--status-progress-ink)]',
    },
    {
      key: 'reopened',
      label: t.moderator.kpis.reopened,
      hint: t.moderator.kpis.reopenedHint,
      tooltip: t.moderator.kpis.reopenedTooltip,
      value: queueData.kpis.reopened,
      icon: RotateCcwIcon,
      accentClass: 'text-[var(--civic-orange)]',
      topBarClass: 'bg-[var(--civic-orange)]',
      meterClass: 'bg-[var(--civic-orange)]',
      share: Math.min(
        100,
        Math.round((queueData.kpis.reopened / totalWorkload) * 100),
      ),
      iconWrapClass:
        'border-[var(--civic-orange-border)] bg-[var(--civic-orange-surface)] text-[var(--civic-orange)]',
    },
    {
      key: 'highSeverity',
      label: t.moderator.kpis.highSeverity,
      hint: t.moderator.kpis.highSeverityHint,
      tooltip: t.moderator.kpis.highSeverityTooltip,
      value: queueData.kpis.highSeverity,
      icon: FlameIcon,
      accentClass: 'text-foreground',
      topBarClass: 'bg-destructive',
      meterClass: 'bg-destructive',
      share: Math.min(
        100,
        Math.round((queueData.kpis.highSeverity / totalWorkload) * 100),
      ),
      iconWrapClass:
        'border-destructive/20 bg-[var(--status-error-bg)] text-destructive',
    },
  ];

  const openTriageSheet = (issue: ModeratorIssueItem) => {
    setTriageIssue(issue);
    setTriageOpen(true);
  };

  const openMergeFromPair = (pair: ModeratorDuplicatePair) => {
    setMergeState({
      open: true,
      source: pair.sourceIssue,
      target: pair.candidateIssue,
      duplicateCandidateId: pair.id,
    });
  };

  const openSplitForIssue = (issue: ModeratorIssueItem) => {
    setTriageOpen(false);
    setSplitState({ open: true, issue });
  };

  const renderIssueQueueList = (
    items: ModeratorIssueItem[],
    totalSourceCount: number,
    emptyHeading: string,
    emptyBody: string,
    tabKey: string,
  ) => {
    if (items.length === 0) {
      const isFilteredOut = totalSourceCount > 0 && hasActiveFilters;
      return (
        <div
          data-testid={`empty-${tabKey}`}
          className="flex flex-col items-center justify-center rounded-xl border border-dashed border-border bg-background/60 px-6 py-12 text-center"
        >
          <CheckCircle2Icon
            aria-hidden="true"
            className="mb-3 size-8 text-muted-foreground"
          />
          <h3
            lang={isHi ? 'hi' : undefined}
            className={cn(
              'font-display text-[24px] font-semibold text-foreground',
              isHi ? 'leading-[1.5]' : 'leading-[1.3]',
            )}
          >
            {isFilteredOut
              ? t.moderator.emptyStates.filteredHeading
              : emptyHeading}
          </h3>
          <p className="mt-2 max-w-md text-[16px] leading-[1.6] font-normal text-muted-foreground">
            {isFilteredOut ? t.moderator.emptyStates.filteredBody : emptyBody}
          </p>
          {isFilteredOut ? (
            <Button
              type="button"
              variant="outline"
              onClick={resetFilters}
              className="mt-5 min-h-12 rounded-xl border-border bg-card px-5 text-[14px] leading-[1.5] font-semibold text-foreground hover:bg-muted"
            >
              <FilterXIcon aria-hidden="true" className="size-4" />
              <span>{t.moderator.filters.resetFilters}</span>
            </Button>
          ) : null}
        </div>
      );
    }

    return (
      <div
        data-lenis-prevent
        data-testid={`queue-scroll-${tabKey}`}
        className="max-h-[480px] space-y-3 overflow-y-auto pr-1"
      >
        {items.map((issue) => {
          const titleIsHi =
            issue.language === 'hi' || hasDevanagari(issue.title);
          const isReopened = issue.workflowStatus === 'reopened';
          const isHighSeverity = issue.severity >= 4;
          const previewPath = getSafeModeratorPreviewPhoto(issue);
          const CategoryIcon = CATEGORY_ICONS[issue.category];

          return (
            <article
              key={`${tabKey}-${issue.id}`}
              data-testid={`issue-row-${tabKey}-${issue.id}`}
              className={cn(
                'flex min-w-0 max-w-full flex-col gap-4 rounded-2xl border bg-card p-4 transition-[border-color,background-color,box-shadow] sm:flex-row sm:items-start sm:justify-between',
                isReopened
                  ? 'border-[var(--civic-orange-border)] border-l-4 border-l-[var(--civic-orange)] bg-[var(--civic-orange-surface)]/25'
                  : 'border-border hover:border-border/80 hover:bg-muted/20 hover:shadow-[var(--shadow-card)]',
              )}
            >
              <div className="flex min-w-0 flex-1 items-start gap-3.5">
                {/* Scannable 16:10 evidence thumbnail */}
                <div className="hidden aspect-[16/10] w-24 shrink-0 overflow-hidden rounded-xl border border-border bg-muted/40 sm:block">
                  {previewPath ? (
                    <Image
                      src={previewPath}
                      alt={issue.title}
                      width={192}
                      height={120}
                      unoptimized
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center text-muted-foreground">
                      <CategoryIcon aria-hidden="true" className="size-5" />
                    </div>
                  )}
                </div>

                <div className="min-w-0 flex-1 space-y-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-[14px] leading-[1.4] font-semibold tabular-nums text-muted-foreground">
                      {issue.id}
                    </span>
                    <span className="inline-flex min-h-6 items-center gap-1 rounded-full border border-border bg-muted/50 px-2 py-0.5 text-[14px] leading-[1.4] font-semibold text-muted-foreground">
                      <CategoryIcon aria-hidden="true" className="size-3.5 shrink-0" />
                      <span>{t.categories[issue.category]}</span>
                    </span>
                    <span
                      className={cn(
                        'inline-flex min-h-6 items-center rounded-full border px-2 py-0.5 text-[14px] leading-[1.4] font-semibold tabular-nums',
                        isHighSeverity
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
                        'inline-flex min-h-6 items-center rounded-full border px-2 py-0.5 text-[14px] leading-[1.4] font-semibold',
                        WORKFLOW_STATUS_BADGE_STYLES[issue.workflowStatus],
                      )}
                    >
                      {t.moderator.statuses[issue.workflowStatus]}
                    </span>
                    <span className="inline-flex min-h-6 items-center rounded-full border border-border bg-muted/40 px-2 py-0.5 text-[14px] leading-[1.4] font-semibold text-muted-foreground">
                      {issue.jurisdiction}
                    </span>
                    {isReopened ? (
                      <span className="inline-flex min-h-6 items-center gap-1 rounded-full border border-[var(--civic-orange-border)] bg-[var(--civic-orange-surface)] px-2 py-0.5 text-[14px] leading-[1.4] font-semibold text-[var(--civic-orange)]">
                        <RotateCcwIcon aria-hidden="true" className="size-3.5" />
                        <span>{t.moderator.issueMeta.reopenedBadge}</span>
                      </span>
                    ) : null}
                  </div>

                  <h3
                    lang={titleIsHi ? 'hi' : undefined}
                    className="text-[16px] leading-[1.45] font-semibold text-foreground break-words [overflow-wrap:anywhere]"
                  >
                    {issue.title}
                  </h3>

                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[14px] leading-[1.45] font-normal text-muted-foreground">
                    <span>
                      {issue.areaLabel} · {issue.wardZone}
                    </span>
                    <span className="tabular-nums">
                      <span className="font-semibold text-foreground">
                        {formatNumber(issue.evidenceCount)}
                      </span>{' '}
                      {t.moderator.counts.evidenceLabel}
                    </span>
                    <span className="tabular-nums">
                      <span className="font-semibold text-[var(--mint-ink)]">
                        {formatNumber(issue.confirmCount)}
                      </span>{' '}
                      {t.moderator.counts.confirmLabel}
                    </span>
                    <span className="tabular-nums">
                      {formatIstDateTime(issue.updatedAtIso)}
                    </span>
                  </div>
                </div>
              </div>

              <div className="flex w-full shrink-0 flex-row gap-2 sm:w-auto sm:flex-col">
                <Button
                  type="button"
                  onClick={() => openTriageSheet(issue)}
                  className="min-h-12 flex-1 rounded-xl bg-foreground px-4 text-[14px] leading-[1.5] font-semibold text-card shadow-[var(--shadow-card)] hover:bg-foreground/90 sm:min-h-10 sm:flex-none"
                >
                  <span>{t.moderator.actions.reviewIssue}</span>
                </Button>
                <Button
                  asChild
                  variant="outline"
                  className="min-h-12 flex-1 rounded-xl border-border bg-card px-3.5 text-[14px] leading-[1.5] font-semibold text-foreground hover:bg-muted sm:min-h-10 sm:flex-none"
                >
                  <Link href={`/issues/${encodeURIComponent(issue.id)}`}>
                    <span>{t.moderator.actions.openTimeline}</span>
                    <ExternalLinkIcon aria-hidden="true" className="size-3.5" />
                  </Link>
                </Button>
              </div>
            </article>
          );
        })}
      </div>
    );
  };

  const renderMergedHistory = () => {
    if (filteredMergedHistory.length === 0) {
      return (
        <div
          data-testid="empty-merged-history"
          className="flex flex-col items-center justify-center rounded-xl border border-dashed border-border bg-background/60 px-6 py-12 text-center"
        >
          <HistoryIcon
            aria-hidden="true"
            className="mb-3 size-8 text-muted-foreground"
          />
          <h3
            lang={isHi ? 'hi' : undefined}
            className={cn(
              'font-display text-[24px] font-semibold text-foreground',
              isHi ? 'leading-[1.5]' : 'leading-[1.3]',
            )}
          >
            {t.moderator.mergedHistory.emptyHeading}
          </h3>
          <p className="mt-2 max-w-md text-[16px] leading-[1.6] font-normal text-muted-foreground">
            {t.moderator.mergedHistory.emptyBody}
          </p>
        </div>
      );
    }

    return (
      <div
        data-lenis-prevent
        data-testid="queue-scroll-merged_history"
        className="max-h-[480px] space-y-3 overflow-y-auto pr-1"
      >
        {filteredMergedHistory.map((record) => {
          const sourceIsHi = hasDevanagari(record.sourceTitle);
          const targetIsHi = hasDevanagari(record.targetTitle);

          return (
            <article
              key={record.id}
              data-testid={`merge-record-${record.sourceIssueId}`}
              className="flex min-w-0 max-w-full flex-col gap-4 rounded-2xl border border-border bg-card p-4 sm:flex-row sm:items-start sm:justify-between sm:p-5"
            >
              <div className="min-w-0 flex-1 space-y-3">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={cn(
                      'inline-flex min-h-6 items-center rounded-full border px-2.5 py-0.5 text-[14px] leading-[1.5] font-semibold',
                      record.isReversed
                        ? 'border-border bg-[var(--status-neutral-bg)] text-[var(--status-neutral-ink)]'
                        : 'border-[var(--mint-border)] bg-[var(--mint)] text-[var(--mint-ink)]',
                    )}
                  >
                    {record.isReversed
                      ? t.moderator.mergedHistory.reversedBadge
                      : t.moderator.mergedHistory.activeBadge}
                  </span>
                  <span className="text-[14px] leading-[1.5] font-semibold tabular-nums text-foreground">
                    {record.sourceIssueId} → {record.targetIssueId}
                  </span>
                  <span className="text-[14px] leading-[1.5] font-normal tabular-nums text-muted-foreground">
                    {formatIstDateTime(record.createdAtIso)}
                  </span>
                </div>

                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <div className="min-w-0 rounded-xl border border-border bg-background/70 px-3 py-2">
                    <p className="text-[14px] leading-[1.5] font-semibold tabular-nums text-muted-foreground">
                      {record.sourceIssueId}
                    </p>
                    <p
                      lang={sourceIsHi ? 'hi' : undefined}
                      className="text-[14px] leading-[1.5] font-normal text-foreground break-words [overflow-wrap:anywhere]"
                    >
                      {record.sourceTitle}
                    </p>
                  </div>
                  <div className="min-w-0 rounded-xl border border-[var(--mint-border)] bg-[var(--mint)]/45 px-3 py-2">
                    <p className="text-[14px] leading-[1.5] font-semibold tabular-nums text-[var(--mint-ink)]">
                      {record.targetIssueId}
                    </p>
                    <p
                      lang={targetIsHi ? 'hi' : undefined}
                      className="text-[14px] leading-[1.5] font-normal text-foreground break-words [overflow-wrap:anywhere]"
                    >
                      {record.targetTitle}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap gap-2 tabular-nums">
                  <span className="inline-flex min-h-6 items-center rounded-full border border-border bg-[var(--status-neutral-bg)] px-2.5 py-0.5 text-[14px] leading-[1.5] font-semibold text-[var(--status-neutral-ink)]">
                    {fillTemplate(
                      t.moderator.mergedHistory.movedEvidenceTemplate,
                      {
                        count: formatNumber(
                          record.snapshotPreview.movedEvidenceCount,
                        ),
                      },
                    )}
                  </span>
                  <span className="inline-flex min-h-6 items-center rounded-full border border-border bg-card px-2.5 py-0.5 text-[14px] leading-[1.5] font-semibold text-foreground">
                    {fillTemplate(
                      t.moderator.mergedHistory.confirmDeltaTemplate,
                      {
                        count: formatNumber(
                          record.snapshotPreview.confirmCountDelta,
                        ),
                      },
                    )}
                  </span>
                  <span className="inline-flex min-h-6 items-center rounded-full border border-border bg-card px-2.5 py-0.5 text-[14px] leading-[1.5] font-semibold text-foreground">
                    {fillTemplate(
                      t.moderator.mergedHistory.previousStatusTemplate,
                      {
                        status:
                          t.moderator.statuses[
                            record.snapshotPreview.previousSourceStatus
                          ],
                      },
                    )}
                  </span>
                </div>

                <p className="text-[14px] leading-[1.5] font-normal text-foreground break-words [overflow-wrap:anywhere]">
                  <span className="font-semibold text-muted-foreground">
                    {t.moderator.mergedHistory.reasonLabel}:{' '}
                  </span>
                  {record.reason}
                </p>

                <p className="text-[14px] leading-[1.5] font-normal text-muted-foreground">
                  {fillTemplate(t.moderator.mergedHistory.mergedByTemplate, {
                    actor: record.mergedByLabel,
                  })}
                  {record.isReversed && record.reversedByLabel ? (
                    <>
                      {' · '}
                      {fillTemplate(
                        t.moderator.mergedHistory.reversedByTemplate,
                        { actor: record.reversedByLabel },
                      )}
                      {record.reversedAtIso
                        ? ` (${formatIstDateTime(record.reversedAtIso)})`
                        : ''}
                    </>
                  ) : null}
                </p>
              </div>

              <div className="flex w-full shrink-0 flex-col gap-2 sm:w-auto sm:flex-row">
                <Button
                  asChild
                  variant="outline"
                  className="min-h-12 w-full rounded-xl border-border bg-card px-4 text-[14px] leading-[1.5] font-semibold text-foreground hover:bg-muted sm:w-auto"
                >
                  <Link
                    href={`/issues/${encodeURIComponent(record.targetIssueId)}`}
                  >
                    <span>{t.moderator.actions.openTimeline}</span>
                    <ExternalLinkIcon aria-hidden="true" className="size-4" />
                  </Link>
                </Button>
                {!record.isReversed ? (
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setUnmergeState({ open: true, record })}
                    className="min-h-12 w-full rounded-xl border-[var(--civic-orange-border)] bg-[var(--civic-orange-surface)] px-4 text-[14px] leading-[1.5] font-semibold text-[var(--civic-orange)] hover:bg-[var(--civic-orange-border)]/30 sm:w-auto"
                  >
                    <RotateCcwIcon aria-hidden="true" className="size-4" />
                    <span>{t.moderator.actions.unmerge}</span>
                  </Button>
                ) : null}
              </div>
            </article>
          );
        })}
      </div>
    );
  };

  return (
    <TooltipProvider delayDuration={150}>
      <div className="mx-auto flex w-full max-w-[1440px] min-w-0 flex-col gap-6">
      {/* 1. Editorial Moderation Stage */}
      <section className="civic-hero-backdrop relative flex flex-col gap-5 rounded-2xl border border-border/80 p-6 shadow-[var(--shadow-card)] sm:flex-row sm:items-center sm:justify-between md:p-7">
        <div className="min-w-0 space-y-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex min-h-7 items-center gap-1.5 rounded-full border border-[var(--mint-border)] bg-card/90 px-3 py-0.5 text-[14px] leading-[1.5] font-semibold text-[var(--mint-ink)]">
              <span aria-hidden="true" className="size-2 rounded-full bg-[var(--mint-ink)]" />
              <span>{t.moderator.roleBadge}</span>
            </span>
            <span className="inline-flex min-h-7 items-center rounded-full border border-border bg-card/85 px-3 py-0.5 text-[14px] leading-[1.5] font-semibold text-muted-foreground tabular-nums">
              {isHi
                ? `${formatNumber(rawActiveWorkload)} सक्रिय कार्य`
                : `${formatNumber(rawActiveWorkload)} active items`}
            </span>
            <span className="text-[14px] leading-[1.5] font-normal text-muted-foreground">
              {moderatorDisplayName}
            </span>
          </div>
          <h2
            lang={isHi ? 'hi' : undefined}
            className={cn(
              'font-display text-[24px] font-semibold text-foreground break-words [overflow-wrap:anywhere] sm:text-[36px]',
              isHi ? 'leading-[1.45]' : 'leading-[1.18]',
            )}
          >
            {t.moderator.pageTitle}
          </h2>
          <p className="max-w-2xl text-[16px] leading-[1.6] font-normal text-muted-foreground">
            {t.moderator.subtitle}
          </p>
        </div>

        <div className="shrink-0">
          <Button
            type="button"
            variant="outline"
            disabled={isRefreshing}
            onClick={() => void refreshQueue()}
            className="min-h-12 w-full rounded-xl border-border bg-card/95 px-5 text-[14px] leading-[1.5] font-semibold text-foreground shadow-[var(--shadow-card)] hover:bg-card sm:min-h-10 sm:w-auto"
          >
            {isRefreshing ? (
              <Loader2Icon aria-hidden="true" className="size-4 animate-spin" />
            ) : (
              <RefreshCwIcon aria-hidden="true" className="size-4" />
            )}
            <span>
              {isRefreshing
                ? t.moderator.refreshingLabel
                : t.moderator.refreshButton}
            </span>
          </Button>
        </div>
      </section>

      {refreshError ? (
        <div
          role="alert"
          className="flex flex-col gap-3 rounded-2xl border border-destructive/30 bg-[var(--status-error-bg)] p-4 sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="flex items-start gap-2.5">
            <AlertTriangleIcon
              aria-hidden="true"
              className="mt-0.5 size-5 shrink-0 text-destructive"
            />
            <div className="min-w-0 space-y-0.5">
              <p className="text-[14px] leading-[1.5] font-semibold text-destructive">
                {t.moderator.errorHeading}
              </p>
              <p className="text-[14px] leading-[1.5] font-normal text-foreground">
                {refreshError}
              </p>
            </div>
          </div>
          <Button
            type="button"
            variant="outline"
            onClick={() => void refreshQueue()}
            className="min-h-12 shrink-0 rounded-xl border-[var(--status-error-border)] bg-card px-4 text-[14px] leading-[1.5] font-semibold text-destructive"
          >
            {t.moderator.retryCta}
          </Button>
        </div>
      ) : null}

      {/* 2. Dimensional 4-Column KPI Row */}
      <section
        aria-label={t.moderator.pageTitle}
        className="grid grid-cols-1 gap-4 min-[420px]:grid-cols-2 lg:grid-cols-4"
      >
        {kpiCards.map((card) => {
          const Icon = card.icon;
          return (
            <article
              key={card.key}
              className="group relative flex min-w-0 flex-col justify-between gap-4 rounded-2xl border border-border bg-card p-5 shadow-[var(--shadow-card)] transition-[border-color,box-shadow,transform] hover:border-border/80 hover:shadow-[var(--shadow-card-hover)] motion-safe:hover:-translate-y-0.5 sm:p-6"
            >
              {/* Top semantic hairline bar */}
              <span
                aria-hidden="true"
                className={cn(
                  'absolute top-0 left-5 right-5 h-0.5 rounded-full opacity-75',
                  card.topBarClass,
                )}
              />
              <div className="flex items-start justify-between gap-3">
                <div className="flex min-w-0 items-center gap-1.5">
                  <p className="text-[14px] leading-[1.5] font-semibold text-muted-foreground break-words [overflow-wrap:anywhere]">
                    {card.label}
                  </p>
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <button
                        type="button"
                        data-testid={`moderator-kpi-info-${card.key}`}
                        aria-label={`${card.label}: ${card.tooltip}`}
                        className="inline-flex size-6 shrink-0 items-center justify-center rounded-full text-muted-foreground/80 transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1"
                      >
                        <InfoIcon aria-hidden="true" className="size-3.5" />
                      </button>
                    </TooltipTrigger>
                    <TooltipContent
                      side="top"
                      className="max-w-xs text-[14px] leading-[1.45]"
                    >
                      {card.tooltip}
                    </TooltipContent>
                  </Tooltip>
                </div>
                <span
                  className={cn(
                    'inline-flex size-10 shrink-0 items-center justify-center rounded-full border',
                    card.iconWrapClass,
                  )}
                >
                  <Icon aria-hidden="true" className="size-4.5" />
                </span>
              </div>
              <div className="space-y-2.5">
                <div className="space-y-0.5">
                  <p
                    data-testid={`moderator-kpi-${card.key}`}
                    className={cn(
                      'font-display text-[36px] leading-[1.15] font-semibold tabular-nums',
                      card.accentClass,
                    )}
                  >
                    {formatNumber(card.value)}
                  </p>
                  <p className="text-[14px] leading-[1.45] font-normal text-muted-foreground">
                    {card.hint}
                  </p>
                </div>
                {/* Honest share bar relative to live moderation queue workload */}
                <div
                  aria-hidden="true"
                  className="h-1.5 w-full overflow-hidden rounded-full bg-muted"
                >
                  <div
                    className={cn(
                      'h-full rounded-full transition-[width] duration-500',
                      card.meterClass,
                    )}
                    style={{ width: `${card.share}%` }}
                  />
                </div>
              </div>
            </article>
          );
        })}
      </section>

      {/* 3. 7/5 Split Moderation Workbench */}
      <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-12">
      <section className="min-w-0 max-w-full rounded-2xl border border-border bg-card p-4 shadow-[var(--shadow-card)] sm:p-6 xl:col-span-7">
        <Tabs
          value={activeTab}
          onValueChange={(value) => setActiveTab(value as ModeratorTab)}
          className="gap-5"
        >
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div
              data-lenis-prevent
              className="min-w-0 overflow-x-auto pb-1"
            >
              <TabsList className="h-auto w-max flex-nowrap rounded-xl bg-muted p-1 group-data-horizontal/tabs:h-auto">
                <TabsTrigger
                  value="needs_verification"
                  className="min-h-12 rounded-xl px-4 text-[14px] leading-[1.5] font-semibold text-muted-foreground data-[state=active]:bg-card data-[state=active]:text-foreground data-[state=active]:shadow-sm"
                >
                  <span>
                    {t.moderator.tabs.needsVerification} (
                    <span className="tabular-nums">
                      {formatNumber(queueData.needsVerification.length)}
                    </span>
                    )
                  </span>
                </TabsTrigger>
                <TabsTrigger
                  value="duplicate_review"
                  className="min-h-12 rounded-xl px-4 text-[14px] leading-[1.5] font-semibold text-muted-foreground data-[state=active]:bg-card data-[state=active]:text-foreground data-[state=active]:shadow-sm"
                >
                  <span>
                    {t.moderator.tabs.duplicateReview} (
                    <span className="tabular-nums">
                      {formatNumber(queueData.duplicateReview.length)}
                    </span>
                    )
                  </span>
                </TabsTrigger>
                <TabsTrigger
                  value="reopened"
                  className="min-h-12 rounded-xl px-4 text-[14px] leading-[1.5] font-semibold text-muted-foreground data-[state=active]:bg-card data-[state=active]:text-foreground data-[state=active]:shadow-sm"
                >
                  <span>
                    {t.moderator.tabs.reopened} (
                    <span className="tabular-nums">
                      {formatNumber(queueData.reopened.length)}
                    </span>
                    )
                  </span>
                </TabsTrigger>
                <TabsTrigger
                  value="high_severity"
                  className="min-h-12 rounded-xl px-4 text-[14px] leading-[1.5] font-semibold text-muted-foreground data-[state=active]:bg-card data-[state=active]:text-foreground data-[state=active]:shadow-sm"
                >
                  <span>
                    {t.moderator.tabs.highSeverity} (
                    <span className="tabular-nums">
                      {formatNumber(queueData.highSeverity.length)}
                    </span>
                    )
                  </span>
                </TabsTrigger>
                <TabsTrigger
                  value="merged_history"
                  className="min-h-12 rounded-xl px-4 text-[14px] leading-[1.5] font-semibold text-muted-foreground data-[state=active]:bg-card data-[state=active]:text-foreground data-[state=active]:shadow-sm"
                >
                  <span>
                    {t.moderator.tabs.mergedHistory} (
                    <span className="tabular-nums">
                      {formatNumber(queueData.mergedHistory.length)}
                    </span>
                    )
                  </span>
                </TabsTrigger>
              </TabsList>
            </div>

            <p className="shrink-0 text-[14px] leading-[1.5] font-normal tabular-nums text-muted-foreground">
              {fillTemplate(t.moderator.filters.showingTemplate, {
                shown: formatNumber(tabCounts[activeTab].shown),
                total: formatNumber(tabCounts[activeTab].total),
              })}
            </p>
          </div>

          {/* Instant Filter Toolbar */}
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-12">
            <div className="relative md:col-span-2 xl:col-span-5">
              <SearchIcon
                aria-hidden="true"
                className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
              />
              <Input
                type="search"
                value={searchQuery}
                onChange={(event) => setSearchQuery(event.target.value)}
                placeholder={t.moderator.filters.searchPlaceholder}
                aria-label={t.moderator.filters.searchLabel}
                className="min-h-12 rounded-xl pl-9 text-[14px] leading-[1.5] font-normal"
              />
            </div>

            <div className="xl:col-span-3">
              <Select
                value={categoryFilter}
                onValueChange={(value) =>
                  setCategoryFilter(value as 'all' | IssueCategory)
                }
              >
                <SelectTrigger
                  aria-label={t.moderator.filters.categoryLabel}
                  className="h-auto min-h-12 w-full rounded-xl bg-background text-[14px] leading-[1.5] font-normal data-[size=default]:h-auto"
                >
                  <SelectValue placeholder={t.moderator.filters.allCategories} />
                </SelectTrigger>
                <SelectContent data-lenis-prevent>
                  <SelectItem value="all">
                    {t.moderator.filters.allCategories}
                  </SelectItem>
                  {ALL_CATEGORIES.map((category) => (
                    <SelectItem key={category} value={category}>
                      {t.categories[category]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="xl:col-span-2">
              <Select
                value={jurisdictionFilter}
                onValueChange={(value) =>
                  setJurisdictionFilter(value as 'all' | Jurisdiction)
                }
              >
                <SelectTrigger
                  aria-label={t.moderator.filters.jurisdictionLabel}
                  className="h-auto min-h-12 w-full rounded-xl bg-background text-[14px] leading-[1.5] font-normal data-[size=default]:h-auto"
                >
                  <SelectValue
                    placeholder={t.moderator.filters.allJurisdictions}
                  />
                </SelectTrigger>
                <SelectContent data-lenis-prevent>
                  <SelectItem value="all">
                    {t.moderator.filters.allJurisdictions}
                  </SelectItem>
                  {ALL_JURISDICTIONS.map((jurisdiction) => (
                    <SelectItem key={jurisdiction} value={jurisdiction}>
                      {jurisdiction}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="xl:col-span-2">
              <Button
                type="button"
                variant="outline"
                disabled={!hasActiveFilters}
                onClick={resetFilters}
                className="min-h-12 w-full rounded-xl border-border bg-card px-4 text-[14px] leading-[1.5] font-semibold text-foreground hover:bg-muted"
              >
                <FilterXIcon aria-hidden="true" className="size-4" />
                <span>{t.moderator.filters.resetFilters}</span>
              </Button>
            </div>
          </div>

          <TabsContent value="needs_verification">
            {renderIssueQueueList(
              filteredNeedsVerification,
              queueData.needsVerification.length,
              t.moderator.emptyStates.needsVerificationHeading,
              t.moderator.emptyStates.needsVerificationBody,
              'needs_verification',
            )}
          </TabsContent>

          <TabsContent value="duplicate_review">
            {filteredDuplicates.length === 0 ? (
              <div
                data-testid="empty-duplicate-review"
                className="flex flex-col items-center justify-center rounded-xl border border-dashed border-border bg-background/60 px-6 py-12 text-center"
              >
                <GitMergeIcon
                  aria-hidden="true"
                  className="mb-3 size-8 text-muted-foreground"
                />
                <h3
                  lang={isHi ? 'hi' : undefined}
                  className={cn(
                    'font-display text-[24px] font-semibold text-foreground',
                    isHi ? 'leading-[1.5]' : 'leading-[1.3]',
                  )}
                >
                  {t.moderator.duplicate.emptyHeading}
                </h3>
                <p className="mt-2 max-w-md text-[16px] leading-[1.6] font-normal text-muted-foreground">
                  {t.moderator.duplicate.emptyBody}
                </p>
              </div>
            ) : (
              <div
                data-lenis-prevent
                data-testid="queue-scroll-duplicate_review"
                className="max-h-[480px] space-y-4 overflow-y-auto pr-1"
              >
                {sortedFilteredDuplicates.map((pair) => (
                  <DuplicateReviewCard
                    key={pair.id}
                    pair={pair}
                    isPinned={activeSpotlightPair?.id === pair.id}
                    onPin={(selected) => setPinnedPairId(selected.id)}
                    onMerge={openMergeFromPair}
                    onDismiss={handleDismissDuplicate}
                    isDismissing={dismissingPairId === pair.id}
                  />
                ))}
              </div>
            )}
          </TabsContent>

          <TabsContent value="reopened">
            {renderIssueQueueList(
              filteredReopened,
              queueData.reopened.length,
              t.moderator.emptyStates.reopenedHeading,
              t.moderator.emptyStates.reopenedBody,
              'reopened',
            )}
          </TabsContent>

          <TabsContent value="high_severity">
            {renderIssueQueueList(
              filteredHighSeverity,
              queueData.highSeverity.length,
              t.moderator.emptyStates.highSeverityHeading,
              t.moderator.emptyStates.highSeverityBody,
              'high_severity',
            )}
          </TabsContent>

          <TabsContent value="merged_history">
            {renderMergedHistory()}
          </TabsContent>
        </Tabs>
      </section>

      {/* Pinned Right-Hand Duplicate Comparison Spotlight */}
      <div className="min-w-0 xl:col-span-5">
        <DuplicateSpotlightCard
          pair={activeSpotlightPair}
          activeIndex={activeSpotlightIndex}
          totalPairs={sortedFilteredDuplicates.length}
          onSelectIndex={(index) => {
            const next = sortedFilteredDuplicates[index];
            if (next) setPinnedPairId(next.id);
          }}
          onMerge={openMergeFromPair}
          onDismiss={handleDismissDuplicate}
          isDismissing={
            activeSpotlightPair !== null &&
            dismissingPairId === activeSpotlightPair.id
          }
        />
      </div>
      </div>

      {/* Modals & Triage Slide-Over */}
      <IssueTriageSheet
        open={triageOpen}
        onOpenChange={setTriageOpen}
        issue={triageIssue}
        onMutated={refreshQueue}
        onConflict={handleConflict}
        onOpenSplit={openSplitForIssue}
      />

      <MergeIssueDialog
        open={mergeState.open}
        onOpenChange={(open) => setMergeState((prev) => ({ ...prev, open }))}
        sourceIssue={mergeState.source}
        targetIssue={mergeState.target}
        duplicateCandidateId={mergeState.duplicateCandidateId}
        onMerged={refreshQueue}
        onConflict={handleConflict}
      />

      <UnmergeDialog
        open={unmergeState.open}
        onOpenChange={(open) => setUnmergeState((prev) => ({ ...prev, open }))}
        mergeRecord={unmergeState.record}
        onUnmerged={refreshQueue}
        onConflict={handleConflict}
      />

      <SplitIssueDialog
        open={splitState.open}
        onOpenChange={(open) => setSplitState((prev) => ({ ...prev, open }))}
        issue={splitState.issue}
        onSplitComplete={refreshQueue}
        onConflict={handleConflict}
      />
      </div>
    </TooltipProvider>
  );
}
