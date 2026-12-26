'use client';

import { useCallback, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowLeftIcon,
  ArrowRightIcon,
  GitMergeIcon,
} from 'lucide-react';

import {
  IssueSummaryRail,
  type ResolvedProofMeta,
} from '@/components/issues/IssueSummaryRail';
import { ReopenIssueDialog } from '@/components/issues/ReopenIssueDialog';
import { isSafePublicAssetPath } from '@/components/issues/ResolutionProofCard';
import { TimelineEventCard } from '@/components/issues/TimelineEventCard';
import { TimelineFilterBar } from '@/components/issues/TimelineFilterBar';
import { Button } from '@/components/ui/button';
import {
  classifyTimelineBucket,
  computeTimelineBucketCounts,
  isReopenedTimelineEvent,
  sortTimelineEvents,
  type ConfirmIssueResponse,
  type IssueViewerState,
  type ReopenIssueResponse,
  type TimelineFilterBucket,
  type TimelineSortOrder,
} from '@/core/domain/issue-timeline';
import {
  PublicIssueDTOSchema,
  type PublicEvidenceDTO,
  type PublicIssueDTO,
} from '@/core/domain/public-dto';
import { hasDevanagari } from '@/lib/format-ist';
import { useI18n } from '@/lib/i18n/I18nProvider';

export interface IssueTimelineClientProps {
  initialIssue: PublicIssueDTO;
  initialViewerState: IssueViewerState;
}

export function IssueTimelineClient({
  initialIssue,
  initialViewerState,
}: IssueTimelineClientProps) {
  const router = useRouter();
  const { locale, t } = useI18n();

  const [trackedIssueId, setTrackedIssueId] = useState(initialIssue.id);
  const [issue, setIssue] = useState<PublicIssueDTO>(initialIssue);
  const [viewerState, setViewerState] =
    useState<IssueViewerState>(initialViewerState);
  const [activeBucket, setActiveBucket] = useState<TimelineFilterBucket>('all');
  const [sortOrder, setSortOrder] = useState<TimelineSortOrder>('oldest');
  const [reopenOpen, setReopenOpen] = useState(false);

  // Sync state cleanly if route transitions to a different issue ID.
  if (trackedIssueId !== initialIssue.id) {
    setTrackedIssueId(initialIssue.id);
    setIssue(initialIssue);
    setViewerState(initialViewerState);
    setActiveBucket('all');
    setSortOrder('oldest');
    setReopenOpen(false);
  }

  const refreshPublicIssue = useCallback(async () => {
    try {
      const response = await fetch(
        `/api/public/issues/${encodeURIComponent(issue.id)}?lang=${locale}`,
        { cache: 'no-store' },
      );
      if (!response.ok) return;
      const raw = (await response.json()) as unknown;
      const parsed = PublicIssueDTOSchema.safeParse(raw);
      if (parsed.success) {
        setIssue(parsed.data);
      }
    } catch {
      // Keep current visible state if background refresh fails.
    }
  }, [issue.id, locale]);

  const handleConfirmSuccess = useCallback((res: ConfirmIssueResponse) => {
    setIssue((prev) => ({
      ...prev,
      confirmCount: res.confirmCount,
      evidenceCount: res.evidenceCount,
      uniqueReporters: res.uniqueReporters,
      corroborationScore: res.corroborationScore,
      priorityIndex: res.priorityIndex,
      version: res.version,
      updatedAtIso: res.updatedAtIso,
    }));
    setViewerState((prev) => ({
      ...prev,
      isConfirmed: res.isConfirmed,
      canReopen: prev.canReopen || res.isConfirmed,
    }));
  }, []);

  const handleReopenSuccess = useCallback(
    (res: ReopenIssueResponse) => {
      setIssue((prev) => ({
        ...prev,
        workflowStatus: res.workflowStatus,
        open311Status: res.open311Status,
        version: res.version,
        evidenceCount: res.evidenceCount,
        confirmCount: res.confirmCount,
        uniqueReporters: res.uniqueReporters,
        corroborationScore: res.corroborationScore,
        priorityIndex: res.priorityIndex,
        updatedAtIso: res.updatedAtIso,
      }));
      void refreshPublicIssue();
      router.refresh();
    },
    [refreshPublicIssue, router],
  );

  const handleVersionConflict = useCallback(() => {
    void refreshPublicIssue();
    router.refresh();
  }, [refreshPublicIssue, router]);

  const evidenceByKey = useMemo(() => {
    const map = new Map<string, PublicEvidenceDTO>();
    for (const item of issue.evidenceItems) {
      map.set(item.id, item);
    }
    return map;
  }, [issue.evidenceItems]);

  const bucketCounts = useMemo(
    () => computeTimelineBucketCounts(issue.timelineEvents),
    [issue.timelineEvents],
  );

  const visibleEvents = useMemo(() => {
    const filtered =
      activeBucket === 'all'
        ? issue.timelineEvents
        : issue.timelineEvents.filter(
            (event) => classifyTimelineBucket(event.eventType) === activeBucket,
          );
    return sortTimelineEvents(filtered, sortOrder);
  }, [activeBucket, issue.timelineEvents, sortOrder]);

  // Derive resolution proof metadata from the latest public event where statusTo === 'resolved'.
  const resolvedMeta = useMemo<ResolvedProofMeta>(() => {
    const resolvedEvents = sortTimelineEvents(
      issue.timelineEvents.filter((event) => event.statusTo === 'resolved'),
      'newest',
    );
    const latestResolved = resolvedEvents[0] ?? null;
    if (!latestResolved) {
      return {
        resolvedAtIso: null,
        resolvedActorLabel: null,
        proofAssetPath: null,
        hasPrivatePhotoAttached: false,
      };
    }

    const linkedEvidence = latestResolved.evidenceKey
      ? evidenceByKey.get(latestResolved.evidenceKey)
      : undefined;
    const candidatePath =
      latestResolved.publicAssetPath ?? linkedEvidence?.publicAssetPath ?? null;
    const candidateMediaType =
      latestResolved.mediaType ?? linkedEvidence?.mediaType ?? null;

    if (isSafePublicAssetPath(candidatePath)) {
      return {
        resolvedAtIso: latestResolved.createdAtIso,
        resolvedActorLabel: latestResolved.actorLabel,
        proofAssetPath: candidatePath,
        hasPrivatePhotoAttached: false,
      };
    }

    return {
      resolvedAtIso: latestResolved.createdAtIso,
      resolvedActorLabel: latestResolved.actorLabel,
      proofAssetPath: null,
      hasPrivatePhotoAttached:
        candidateMediaType === 'photo' && candidatePath === null,
    };
  }, [evidenceByKey, issue.timelineEvents]);

  const isMergedBannerVisible =
    issue.workflowStatus === 'merged' && Boolean(issue.mergedIntoIssueId);
  const titleHasDevanagari = hasDevanagari(issue.title);
  const showSummaryLine =
    issue.summaryEn.trim().length > 0 &&
    issue.summaryEn.trim() !== issue.title.trim();

  return (
    <div className="min-w-0 max-w-full overflow-x-clip">
      <div className="mx-auto w-full max-w-7xl space-y-6 px-4 py-8 sm:px-6 lg:px-8 lg:py-10">
        {/* Merged shadow redirect banner (D-02) */}
        {isMergedBannerVisible && issue.mergedIntoIssueId ? (
          <section
            role="status"
            aria-label={t.issueTimeline.mergedBannerTitle}
            className="flex min-w-0 max-w-full flex-col gap-4 rounded-2xl border border-[var(--mint-border)] bg-[var(--mint)] p-5 sm:flex-row sm:items-center sm:justify-between"
          >
            <div className="flex min-w-0 items-start gap-3">
              <span className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-full border border-[var(--mint-border)] bg-card text-[var(--mint-ink)]">
                <GitMergeIcon aria-hidden="true" className="size-4 shrink-0" />
              </span>
              <div className="min-w-0 space-y-1">
                <h2
                  lang={locale === 'hi' ? 'hi' : undefined}
                  className="font-display text-[16px] leading-[1.5] font-semibold text-foreground break-words [overflow-wrap:anywhere]"
                >
                  {t.issueTimeline.mergedBannerTitle}
                </h2>
                <p
                  lang={locale === 'hi' ? 'hi' : undefined}
                  className="text-[14px] leading-[1.5] font-normal text-[var(--mint-ink)] break-words [overflow-wrap:anywhere]"
                >
                  {t.issueTimeline.mergedBannerBody}
                </p>
              </div>
            </div>
            <Button
              asChild
              className="min-h-12 shrink-0 rounded-xl bg-primary px-5 text-[14px] leading-[1.5] font-semibold text-primary-foreground hover:bg-[var(--primary-hover)]"
            >
              <Link
                href={`/issues/${encodeURIComponent(issue.mergedIntoIssueId)}`}
                lang={locale === 'hi' ? 'hi' : undefined}
              >
                <span>{t.issueTimeline.mergedBannerCta}</span>
                <ArrowRightIcon aria-hidden="true" className="size-4 shrink-0" />
              </Link>
            </Button>
          </section>
        ) : null}

        {/* Editorial Breadcrumb Header */}
        <header className="min-w-0 max-w-full space-y-3 border-b border-border/80 pb-6">
          <div className="flex min-w-0 flex-wrap items-center justify-between gap-3">
            <nav
              aria-label="Breadcrumb"
              className="flex min-w-0 items-center gap-2 text-[14px] leading-[1.5] text-muted-foreground"
            >
              <Link
                href="/map"
                lang={locale === 'hi' ? 'hi' : undefined}
                className="inline-flex min-h-10 items-center gap-1.5 rounded-lg px-1 font-semibold text-muted-foreground transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none"
              >
                <ArrowLeftIcon aria-hidden="true" className="size-4 shrink-0" />
                <span>{t.issueTimeline.backToMapLabel}</span>
              </Link>
              <span aria-hidden="true" className="text-border">
                /
              </span>
              <span className="truncate font-semibold tabular-nums text-foreground">
                {issue.id}
              </span>
            </nav>

            <span className="inline-flex min-h-7 items-center rounded-full border border-[var(--mint-border)] bg-[var(--mint)] px-3 py-0.5 text-[14px] leading-[1.4] font-semibold tabular-nums text-[var(--mint-ink)]">
              {issue.id}
            </span>
          </div>

          <h1
            lang={titleHasDevanagari ? 'hi' : undefined}
            className="font-display text-[24px] leading-[1.35] font-semibold text-foreground sm:text-[36px] sm:leading-[1.2] break-words [overflow-wrap:anywhere]"
          >
            {issue.title}
          </h1>

          {showSummaryLine ? (
            <p className="max-w-3xl text-[16px] leading-[1.6] font-normal text-muted-foreground break-words [overflow-wrap:anywhere]">
              {issue.summaryEn}
            </p>
          ) : null}
        </header>

        {/* Flipped 8/4 Layout: Cohesive Accountability Timeline card + Sticky Right Rail */}
        <div className="grid min-w-0 max-w-full grid-cols-1 items-start gap-6 lg:grid-cols-12 lg:gap-7">
          <section
            data-testid="accountability-timeline-card"
            aria-label={t.issueTimeline.filtersHeading}
            className="min-w-0 overflow-hidden rounded-2xl border border-border bg-card shadow-[var(--shadow-card)] lg:col-span-8"
          >
            <div className="space-y-4 border-b border-border/80 bg-gradient-to-b from-background/60 to-card p-5 sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2
                  lang={locale === 'hi' ? 'hi' : undefined}
                  className="font-display text-[24px] leading-[1.3] font-semibold text-foreground"
                >
                  {t.issueTimeline.timelineCardHeading}
                </h2>
                <span className="inline-flex min-h-7 items-center rounded-full border border-border bg-muted/60 px-2.5 py-0.5 text-[14px] leading-[1.4] font-semibold tabular-nums text-muted-foreground">
                  {issue.timelineEvents.length}
                </span>
              </div>

              <TimelineFilterBar
                activeBucket={activeBucket}
                onBucketChange={setActiveBucket}
                sortOrder={sortOrder}
                onSortOrderChange={setSortOrder}
                counts={bucketCounts}
              />
            </div>

            <div className="p-5 sm:p-6">
              {issue.timelineEvents.length === 0 ? (
                <div className="min-w-0 space-y-2 rounded-xl border border-dashed border-border bg-muted/20 p-8 text-center">
                  <h3
                    lang={locale === 'hi' ? 'hi' : undefined}
                    className="font-display text-[24px] leading-[1.3] font-semibold text-foreground"
                  >
                    {t.issueTimeline.emptyTimelineHeading}
                  </h3>
                  <p
                    lang={locale === 'hi' ? 'hi' : undefined}
                    className="mx-auto max-w-md text-[16px] leading-[1.5] font-normal text-muted-foreground"
                  >
                    {t.issueTimeline.emptyTimelineBody}
                  </p>
                </div>
              ) : visibleEvents.length === 0 ? (
                <div className="min-w-0 space-y-4 rounded-xl border border-dashed border-border bg-muted/20 p-8 text-center">
                  <h3
                    lang={locale === 'hi' ? 'hi' : undefined}
                    className="font-display text-[24px] leading-[1.3] font-semibold text-foreground"
                  >
                    {t.issueTimeline.emptyFilteredHeading}
                  </h3>
                  <p
                    lang={locale === 'hi' ? 'hi' : undefined}
                    className="mx-auto max-w-md text-[16px] leading-[1.5] font-normal text-muted-foreground"
                  >
                    {t.issueTimeline.emptyFilteredBody}
                  </p>
                  <div className="pt-1">
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => setActiveBucket('all')}
                      lang={locale === 'hi' ? 'hi' : undefined}
                      className="min-h-12 rounded-xl border-border px-5 text-[14px] leading-[1.5] font-semibold text-foreground"
                    >
                      {t.issueTimeline.resetFilterCta}
                    </Button>
                  </div>
                </div>
              ) : (
                <ol className="relative min-w-0 max-w-full space-y-4 pl-7 sm:pl-9">
                  {/* Continuous vertical accountability timeline spine */}
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute top-6 bottom-6 left-[9px] w-0.5 rounded-full bg-border sm:left-[11px]"
                  />
                  {visibleEvents.map((event) => {
                    const linkedEvidence = event.evidenceKey
                      ? evidenceByKey.get(event.evidenceKey)
                      : undefined;
                    const bucket = classifyTimelineBucket(event.eventType);
                    const isReopenedNode = isReopenedTimelineEvent(event);
                    const nodeDotClass = isReopenedNode
                      ? 'border-[var(--civic-orange)] bg-[var(--civic-orange-surface)] ring-2 ring-[var(--civic-orange-border)]'
                      : bucket === 'ai'
                        ? 'border-[var(--status-progress-ink)] bg-[var(--status-progress-bg)] ring-2 ring-[var(--status-progress-border)]'
                        : bucket === 'evidence'
                          ? 'border-[var(--mint-ink)] bg-[var(--mint)] ring-2 ring-[var(--mint-border)]'
                          : 'border-muted-foreground bg-muted ring-2 ring-border';

                    return (
                      <li key={event.id} className="relative min-w-0 max-w-full">
                        <span
                          aria-hidden="true"
                          className={`pointer-events-none absolute top-6 -left-[25px] size-3 rounded-full border-2 sm:-left-[31px] sm:size-3.5 ${nodeDotClass}`}
                        />
                        <TimelineEventCard
                          event={event}
                          evidence={linkedEvidence}
                          defaultLocale={locale}
                        />
                      </li>
                    );
                  })}
                </ol>
              )}
            </div>
          </section>

          <div className="min-w-0 lg:col-span-4">
            <IssueSummaryRail
              issue={issue}
              viewerState={viewerState}
              resolvedMeta={resolvedMeta}
              onConfirmSuccess={handleConfirmSuccess}
              onOpenReopen={() => setReopenOpen(true)}
            />
          </div>
        </div>
      </div>

      <ReopenIssueDialog
        open={reopenOpen}
        onOpenChange={setReopenOpen}
        issueId={issue.id}
        expectedVersion={issue.version}
        onReopenSuccess={handleReopenSuccess}
        onVersionConflict={handleVersionConflict}
      />
    </div>
  );
}
