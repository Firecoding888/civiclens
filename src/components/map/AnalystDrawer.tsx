'use client';

import {
  CrosshairIcon,
  FlameIcon,
  ShieldCheckIcon,
  XIcon,
} from 'lucide-react';
import { useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useModalScrollLock } from '@/components/providers/ModalScrollLockProvider';
import { Button } from '@/components/ui/button';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet';
import { Skeleton } from '@/components/ui/skeleton';
import {
  formatSlaWindow,
  getJurisdictionRoutingHint,
} from '@/core/domain/jurisdictions';
import type {
  HotspotCluster,
  MapAnalytics,
  SlaAgingBucketKey,
} from '@/core/domain/map-analytics';
import type { ImpactStats, IssueCategory } from '@/core/domain/types';
import { useI18n } from '@/lib/i18n/I18nProvider';
import { cn } from '@/lib/utils';

export interface AnalystDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  analytics: MapAnalytics;
  stats: ImpactStats;
  mergedClusterCount: number;
  showHeatmap: boolean;
  onToggleHeatmap: () => void;
  onFlyToHotspot: (hotspot: HotspotCluster) => void;
}

const SLA_BUCKET_COLORS: Record<SlaAgingBucketKey, string> = {
  lt24h: '#115E48',
  d1_3: '#1D4ED8',
  d3_7: '#C2410C',
  gt7d: '#B91C1C',
};

const TOOLTIP_CONTENT_STYLE = {
  backgroundColor: '#FFFFFF',
  border: '1px solid #E2E8F0',
  borderRadius: '12px',
  fontSize: '14px',
  color: '#0F1E3A',
  boxShadow: '0 8px 24px -12px rgba(15, 30, 58, 0.16)',
} as const;

function fillTemplate(
  template: string,
  values: Record<string, string | number>,
): string {
  return Object.entries(values).reduce(
    (result, [key, value]) => result.replaceAll(`{${key}}`, String(value)),
    template,
  );
}

function subscribeReducedMotion(callback: () => void): () => void {
  if (
    typeof window === 'undefined' ||
    typeof window.matchMedia !== 'function'
  ) {
    return () => {};
  }
  const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
  mq.addEventListener('change', callback);
  return () => mq.removeEventListener('change', callback);
}

function getReducedMotionSnapshot(): boolean {
  if (
    typeof window === 'undefined' ||
    typeof window.matchMedia !== 'function'
  ) {
    return false;
  }
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export function AnalystDrawer({
  open,
  onOpenChange,
  analytics,
  stats,
  mergedClusterCount,
  showHeatmap,
  onToggleHeatmap,
  onFlyToHotspot,
}: AnalystDrawerProps) {
  const { locale, t, formatNumber } = useI18n();
  const [mountedForOpen, setMountedForOpen] = useState(false);

  useModalScrollLock(open);

  const prefersReducedMotion = useSyncExternalStore(
    subscribeReducedMotion,
    getReducedMotionSnapshot,
    () => false,
  );

  // Post-open settle delay prevents Recharts width(-1)/height(-1) warnings inside animating Radix Sheet.
  useEffect(() => {
    if (!open) {
      const resetTimer = window.setTimeout(() => {
        setMountedForOpen(false);
      }, 0);
      return () => window.clearTimeout(resetTimer);
    }

    const settleTimer = window.setTimeout(() => {
      setMountedForOpen(true);
    }, 90);

    return () => {
      window.clearTimeout(settleTimer);
    };
  }, [open]);

  const chartsReady = open && mountedForOpen;

  const slaChartData = useMemo(
    () =>
      analytics.slaAgingBuckets.map((bucket) => ({
        key: bucket.key,
        label: t.map.slaBuckets[bucket.key],
        count: bucket.count,
        color: SLA_BUCKET_COLORS[bucket.key],
      })),
    [analytics.slaAgingBuckets, t.map.slaBuckets],
  );

  const categoryChartData = useMemo(
    () =>
      analytics.categoryBreakdown.map((entry) => {
        const categoryKey = entry.key as IssueCategory;
        const localized = t.categories[categoryKey] ?? entry.key;
        return {
          key: entry.key,
          label: localized,
          count: entry.count,
          evidenceTotal: entry.evidenceTotal,
        };
      }),
    [analytics.categoryBreakdown, t.categories],
  );

  const agencyChartData = useMemo(
    () =>
      analytics.agencyBreakdown.map((entry) => ({
        key: entry.key,
        label: entry.key,
        count: entry.count,
        openCount: entry.openCount,
      })),
    [analytics.agencyBreakdown],
  );

  function handleHotspotClick(hotspot: HotspotCluster) {
    onFlyToHotspot(hotspot);
    if (typeof window !== 'undefined' && window.innerWidth < 768) {
      onOpenChange(false);
    }
  }

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="right"
        showCloseButton={false}
        data-lenis-prevent
        className="flex w-full flex-col gap-0 border-l border-border bg-card p-0 sm:max-w-[440px]"
      >
        <SheetHeader className="flex-row items-start justify-between gap-3 border-b border-border px-5 py-4">
          <div className="min-w-0">
            <SheetTitle
              lang={locale === 'hi' ? 'hi' : undefined}
              className="font-display text-2xl font-semibold leading-[1.5] text-foreground"
            >
              {t.map.analyticsTitle}
            </SheetTitle>
            <SheetDescription className="mt-1 text-sm font-normal leading-[1.5] text-muted-foreground">
              {t.map.analyticsSubtitle}
            </SheetDescription>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={() => onOpenChange(false)}
            aria-label={t.map.closeAnalytics}
            className="min-h-12 min-w-12 shrink-0 rounded-xl md:min-h-10 md:min-w-10"
          >
            <XIcon className="size-5" aria-hidden="true" />
          </Button>
        </SheetHeader>

        <div
          data-lenis-prevent
          className="flex-1 space-y-5 overflow-y-auto p-5"
        >
          {/* Heatmap layer toggle */}
          <button
            type="button"
            role="switch"
            aria-checked={showHeatmap}
            onClick={onToggleHeatmap}
            className={cn(
              'flex min-h-12 w-full items-center justify-between gap-3 rounded-xl border p-3.5 text-left transition-colors focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none',
              showHeatmap
                ? 'border-[var(--civic-orange-border)] bg-[var(--civic-orange-surface)]'
                : 'border-border bg-background hover:bg-muted/60',
            )}
          >
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <FlameIcon
                  className={cn(
                    'size-4 shrink-0',
                    showHeatmap
                      ? 'text-[var(--civic-orange)]'
                      : 'text-muted-foreground',
                  )}
                  aria-hidden="true"
                />
                <span className="text-sm font-semibold leading-[1.5] text-foreground">
                  {t.map.heatmapLabel}
                </span>
              </div>
              <p className="mt-0.5 text-sm font-normal leading-[1.5] text-muted-foreground">
                {t.map.heatmapDescription}
              </p>
            </div>
            <span
              className={cn(
                'shrink-0 rounded-full border px-2.5 py-0.5 text-sm font-semibold leading-[1.5]',
                showHeatmap
                  ? 'border-[var(--civic-orange-border)] bg-card text-[var(--civic-orange)]'
                  : 'border-border bg-card text-muted-foreground',
              )}
            >
              {showHeatmap ? t.map.heatmapOn : t.map.heatmapOff}
            </span>
          </button>

          {/* Quiet Mint Noise-Reduction KPI card */}
          <section
            aria-label={t.map.noiseReductionHeading}
            className="space-y-3 rounded-2xl border border-[var(--mint-border)] bg-[var(--mint)] p-4"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="flex items-center gap-1.5 text-sm font-semibold leading-[1.5] text-[var(--mint-ink)]">
                  <ShieldCheckIcon className="size-4 shrink-0" aria-hidden="true" />
                  {t.map.noiseReductionHeading}
                </p>
                <p className="mt-1 text-sm font-normal leading-[1.5] text-foreground/80">
                  {t.map.noiseReductionSubtitle}
                </p>
              </div>
              <span className="shrink-0 font-display text-4xl font-semibold leading-[1.2] text-[var(--mint-ink)] tabular-nums">
                {formatNumber(stats.noiseReductionPercent)}%
              </span>
            </div>

            <div className="grid grid-cols-3 gap-2">
              <div className="rounded-xl border border-[var(--mint-border)] bg-card/85 px-2.5 py-2">
                <p className="text-sm font-normal leading-[1.5] text-muted-foreground">
                  {t.map.duplicatesConsolidatedLabel}
                </p>
                <p className="text-base font-semibold leading-[1.5] text-foreground tabular-nums">
                  {formatNumber(stats.duplicatesConsolidated)}
                </p>
              </div>
              <div className="rounded-xl border border-[var(--mint-border)] bg-card/85 px-2.5 py-2">
                <p className="text-sm font-normal leading-[1.5] text-muted-foreground">
                  {t.map.openIssuesLabel}
                </p>
                <p className="text-base font-semibold leading-[1.5] text-foreground tabular-nums">
                  {formatNumber(analytics.openIssueCount)}
                </p>
              </div>
              <div className="rounded-xl border border-[var(--mint-border)] bg-card/85 px-2.5 py-2">
                <p className="text-sm font-normal leading-[1.5] text-muted-foreground">
                  {t.map.closedIssuesLabel}
                </p>
                <p className="text-base font-semibold leading-[1.5] text-foreground tabular-nums">
                  {formatNumber(analytics.closedIssueCount)}
                </p>
              </div>
            </div>

            <p className="text-sm font-normal leading-[1.5] text-[var(--mint-ink)] tabular-nums">
              {fillTemplate(t.map.mergedExcludedTemplate, {
                count: formatNumber(mergedClusterCount),
              })}
            </p>
          </section>

          {/* SLA Aging Buckets BarChart */}
          <section className="space-y-2 rounded-2xl border border-border bg-card p-4">
            <div>
              <h3 className="text-base font-semibold leading-[1.5] text-foreground">
                {t.map.slaAgingHeading}
              </h3>
              <p className="text-sm font-normal leading-[1.5] text-muted-foreground">
                {t.map.slaAgingSubheading}
              </p>
            </div>

            <div
              className="h-[200px] w-full min-w-0"
              aria-label={t.map.slaAgingHeading}
            >
              {chartsReady ? (
                <ResponsiveContainer width="100%" height={200} minWidth={0}>
                  <BarChart
                    data={slaChartData}
                    margin={{ top: 8, right: 8, left: -16, bottom: 4 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                    <XAxis
                      dataKey="label"
                      tick={{ fontSize: 14, fill: '#0F1E3A' }}
                      axisLine={{ stroke: '#E2E8F0' }}
                      tickLine={false}
                    />
                    <YAxis
                      allowDecimals={false}
                      tick={{ fontSize: 14, fill: '#475569' }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip
                      cursor={{ fill: '#F1F5F9' }}
                      contentStyle={TOOLTIP_CONTENT_STYLE}
                    />
                    <Bar
                      dataKey="count"
                      radius={[8, 8, 0, 0]}
                      isAnimationActive={!prefersReducedMotion}
                    >
                      {slaChartData.map((entry) => (
                        <Cell key={entry.key} fill={entry.color} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              ) : (
                <Skeleton className="h-[200px] w-full rounded-xl" />
              )}
            </div>

            <div className="grid grid-cols-4 gap-2 pt-1">
              {slaChartData.map((bucket) => (
                <div
                  key={bucket.key}
                  className="rounded-xl border border-border bg-background px-2 py-1.5 text-center"
                >
                  <p className="text-sm font-normal leading-[1.5] text-muted-foreground">
                    {bucket.label}
                  </p>
                  <p className="text-sm font-semibold leading-[1.5] text-foreground tabular-nums">
                    {formatNumber(bucket.count)}
                  </p>
                </div>
              ))}
            </div>
          </section>

          {/* Category Breakdown BarChart */}
          <section className="space-y-2 rounded-2xl border border-border bg-card p-4">
            <h3 className="text-base font-semibold leading-[1.5] text-foreground">
              {t.map.categoryBreakdownHeading}
            </h3>
            <div
              className="h-[200px] w-full min-w-0"
              aria-label={t.map.categoryBreakdownHeading}
            >
              {chartsReady ? (
                <ResponsiveContainer width="100%" height={200} minWidth={0}>
                  <BarChart
                    data={categoryChartData}
                    layout="vertical"
                    margin={{ top: 4, right: 12, left: 4, bottom: 4 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" horizontal={false} />
                    <XAxis
                      type="number"
                      allowDecimals={false}
                      tick={{ fontSize: 14, fill: '#475569' }}
                      axisLine={{ stroke: '#E2E8F0' }}
                      tickLine={false}
                    />
                    <YAxis
                      type="category"
                      dataKey="label"
                      width={118}
                      tick={{ fontSize: 14, fill: '#0F1E3A' }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip
                      cursor={{ fill: '#F1F5F9' }}
                      contentStyle={TOOLTIP_CONTENT_STYLE}
                    />
                    <Bar
                      dataKey="count"
                      fill="#1D4ED8"
                      radius={[0, 8, 8, 0]}
                      isAnimationActive={!prefersReducedMotion}
                    />
                  </BarChart>
                </ResponsiveContainer>
              ) : (
                <Skeleton className="h-[200px] w-full rounded-xl" />
              )}
            </div>
          </section>

          {/* Agency Breakdown BarChart */}
          <section className="space-y-2 rounded-2xl border border-border bg-card p-4">
            <h3 className="text-base font-semibold leading-[1.5] text-foreground">
              {t.map.agencyBreakdownHeading}
            </h3>
            <div
              className="h-[200px] w-full min-w-0"
              aria-label={t.map.agencyBreakdownHeading}
            >
              {chartsReady ? (
                <ResponsiveContainer width="100%" height={200} minWidth={0}>
                  <BarChart
                    data={agencyChartData}
                    layout="vertical"
                    margin={{ top: 4, right: 12, left: 4, bottom: 4 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" horizontal={false} />
                    <XAxis
                      type="number"
                      allowDecimals={false}
                      tick={{ fontSize: 14, fill: '#475569' }}
                      axisLine={{ stroke: '#E2E8F0' }}
                      tickLine={false}
                    />
                    <YAxis
                      type="category"
                      dataKey="label"
                      width={126}
                      tick={{ fontSize: 14, fill: '#0F1E3A' }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip
                      cursor={{ fill: '#F1F5F9' }}
                      contentStyle={TOOLTIP_CONTENT_STYLE}
                    />
                    <Bar
                      dataKey="count"
                      fill="#0F1E3A"
                      radius={[0, 8, 8, 0]}
                      isAnimationActive={!prefersReducedMotion}
                    />
                  </BarChart>
                </ResponsiveContainer>
              ) : (
                <Skeleton className="h-[200px] w-full rounded-xl" />
              )}
            </div>
          </section>

          {/* Top Hotspot Clusters */}
          <section className="space-y-3 rounded-2xl border border-border bg-card p-4">
            <div>
              <h3 className="text-base font-semibold leading-[1.5] text-foreground">
                {t.map.hotspotsHeading}
              </h3>
              <p className="text-sm font-normal leading-[1.5] text-muted-foreground">
                {t.map.hotspotsSubheading}
              </p>
            </div>

            {analytics.hotspots.length === 0 ? (
              <p className="rounded-xl border border-border bg-background p-3 text-sm font-normal leading-[1.5] text-muted-foreground">
                {t.map.emptyHotspots}
              </p>
            ) : (
              <div className="space-y-2">
                {analytics.hotspots.map((hotspot) => {
                  const hint = getJurisdictionRoutingHint(
                    hotspot.primaryJurisdiction,
                  );
                  const slaWindow = formatSlaWindow(hint.targetSlaHours, locale);

                  return (
                    <button
                      key={hotspot.wardZone}
                      type="button"
                      onClick={() => handleHotspotClick(hotspot)}
                      aria-label={fillTemplate(t.map.flyToHotspotAria, {
                        wardZone: hotspot.wardZone,
                      })}
                      className="flex min-h-12 w-full items-center justify-between gap-3 rounded-xl border border-border bg-background p-3 text-left transition-colors hover:border-primary/40 hover:bg-muted/60 focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none"
                    >
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-semibold leading-[1.5] text-foreground">
                            {hotspot.wardZone}
                          </span>
                          <span className="rounded-full border border-border bg-card px-2 py-0.5 text-sm font-semibold leading-[1.5] text-foreground tabular-nums">
                            {hint.code} · {slaWindow}
                          </span>
                        </div>
                        <p className="text-sm font-normal leading-[1.5] text-muted-foreground tabular-nums">
                          {fillTemplate(t.map.hotspotMetricsTemplate, {
                            issues: formatNumber(hotspot.issueCount),
                            evidence: formatNumber(hotspot.totalEvidence),
                            severity: formatNumber(hotspot.maxSeverity),
                          })}
                        </p>
                      </div>
                      <CrosshairIcon
                        className="size-4 shrink-0 text-primary"
                        aria-hidden="true"
                      />
                    </button>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      </SheetContent>
    </Sheet>
  );
}
