'use client';

import {
  CrosshairIcon,
  FlameIcon,
  ShieldCheckIcon,
  XIcon,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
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
} from '@/core/domain/map-analytics';
import type { ImpactStats, IssueCategory } from '@/core/domain/types';
import {
  CIVIC_CHART_COLORS,
  CIVIC_CHART_TOOLTIP_STYLE,
  CIVIC_SLA_BUCKET_COLORS,
} from '@/lib/civic-styles';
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

function useContainerWidth(active: boolean) {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);

  useEffect(() => {
    const el = ref.current;
    if (!active || !el) return;

    const measure = () => {
      const next = Math.round(el.getBoundingClientRect().width);
      if (next > 0) {
        setWidth(next);
      }
    };

    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, [active]);

  return { ref, width };
}

function wrapSvgTickLabel(text: string, maxChars: number): string[] {
  const words = text.trim().split(/\s+/);
  if (words.length <= 1 || text.length <= maxChars) {
    return [text];
  }
  const lines: string[] = [];
  let current = '';
  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (candidate.length <= maxChars || !current) {
      current = candidate;
    } else {
      lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  if (lines.length > 2) {
    return [lines[0], lines.slice(1).join(' ')];
  }
  return lines;
}

interface WrappedYAxisTickProps {
  x?: number;
  y?: number;
  payload?: { value?: string };
  maxChars: number;
}

function WrappedYAxisTick({
  x = 0,
  y = 0,
  payload,
  maxChars,
}: WrappedYAxisTickProps) {
  const label = String(payload?.value ?? '');
  const lines = wrapSvgTickLabel(label, maxChars);
  const startOffset = lines.length > 1 ? -6 : 4;

  return (
    <g transform={`translate(${x},${y})`}>
      <text
        x={-6}
        y={0}
        textAnchor="end"
        fill={CIVIC_CHART_COLORS.ink}
        fontSize={14}
        fontWeight={400}
      >
        {lines.map((line, index) => (
          <tspan
            key={`${label}-${index}`}
            x={-6}
            dy={index === 0 ? startOffset : 16}
          >
            {line}
          </tspan>
        ))}
      </text>
    </g>
  );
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
  const { ref: categoryChartRef, width: categoryChartWidth } =
    useContainerWidth(chartsReady);
  const { ref: agencyChartRef, width: agencyChartWidth } =
    useContainerWidth(chartsReady);

  const categoryYAxisWidth =
    categoryChartWidth > 0
      ? Math.max(92, Math.min(132, Math.round(categoryChartWidth * 0.42)))
      : 112;
  const agencyYAxisWidth =
    agencyChartWidth > 0
      ? Math.max(96, Math.min(138, Math.round(agencyChartWidth * 0.44)))
      : 118;
  const categoryMaxChars = categoryYAxisWidth < 112 ? 9 : 13;
  const agencyMaxChars = agencyYAxisWidth < 116 ? 9 : 13;

  const slaChartData = useMemo(
    () =>
      analytics.slaAgingBuckets.map((bucket) => ({
        key: bucket.key,
        label: t.map.slaBuckets[bucket.key],
        count: bucket.count,
        color: CIVIC_SLA_BUCKET_COLORS[bucket.key],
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
        className="flex min-w-0 max-w-full flex-col gap-0 border-[var(--border-subtle)] bg-card/95 p-0 data-[side=right]:w-full data-[side=right]:max-w-full data-[side=right]:sm:max-w-[440px]"
      >
        <SheetHeader className="flex-row items-start justify-between gap-3 border-b border-border px-4 py-4 sm:px-5">
          <div className="min-w-0 flex-1">
            <SheetTitle
              lang={locale === 'hi' ? 'hi' : undefined}
              className="break-words [overflow-wrap:anywhere] font-display text-2xl font-semibold leading-[1.5] text-foreground"
            >
              {t.map.analyticsTitle}
            </SheetTitle>
            <SheetDescription className="mt-1 break-words [overflow-wrap:anywhere] text-sm font-normal leading-[1.5] text-muted-foreground">
              {t.map.analyticsSubtitle}
            </SheetDescription>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={() => onOpenChange(false)}
            aria-label={t.map.closeAnalytics}
            className="min-h-12 min-w-12 shrink-0 rounded-xl"
          >
            <XIcon className="size-5" aria-hidden="true" />
          </Button>
        </SheetHeader>

        <div
          data-lenis-prevent
          className="min-w-0 flex-1 space-y-5 overflow-y-auto p-4 sm:p-5"
        >
          {/* Heatmap layer toggle */}
          <button
            type="button"
            role="switch"
            aria-checked={showHeatmap}
            onClick={onToggleHeatmap}
            className={cn(
              'flex min-h-12 w-full min-w-0 flex-wrap items-center justify-between gap-x-3 gap-y-2 rounded-xl border p-3.5 text-left transition-colors focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none sm:flex-nowrap',
              showHeatmap
                ? 'border-[var(--civic-orange-border)] bg-[var(--civic-orange-surface)]'
                : 'border-border bg-background hover:bg-muted/60',
            )}
          >
            <div className="min-w-0 flex-1 basis-[170px]">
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
                <span className="min-w-0 break-words [overflow-wrap:anywhere] text-sm font-semibold leading-[1.5] text-foreground">
                  {t.map.heatmapLabel}
                </span>
              </div>
              <p className="mt-0.5 break-words [overflow-wrap:anywhere] text-sm font-normal leading-[1.5] text-muted-foreground">
                {t.map.heatmapDescription}
              </p>
            </div>
            <span
              className={cn(
                'shrink-0 max-w-full rounded-full border px-2.5 py-0.5 text-sm font-semibold leading-[1.5]',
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
            className="min-w-0 max-w-full space-y-3 rounded-2xl border border-[var(--mint-border)] bg-[var(--mint)] p-4"
          >
            <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-2">
              <div className="min-w-0 flex-1 basis-[180px]">
                <p className="flex items-start gap-1.5 break-words [overflow-wrap:anywhere] text-sm font-semibold leading-[1.5] text-[var(--mint-ink)]">
                  <ShieldCheckIcon className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                  <span className="min-w-0">{t.map.noiseReductionHeading}</span>
                </p>
                <p className="mt-1 break-words [overflow-wrap:anywhere] text-sm font-normal leading-[1.5] text-foreground/80">
                  {t.map.noiseReductionSubtitle}
                </p>
              </div>
              <span className="shrink-0 font-display text-4xl font-semibold leading-[1.2] text-[var(--mint-ink)] tabular-nums">
                {formatNumber(stats.noiseReductionPercent)}%
              </span>
            </div>

            <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,116px),1fr))] gap-2">
              <div className="min-w-0 rounded-xl border border-[var(--mint-border)] bg-card/85 px-2.5 py-2">
                <p className="break-words [overflow-wrap:anywhere] text-sm font-normal leading-[1.5] text-muted-foreground">
                  {t.map.duplicatesConsolidatedLabel}
                </p>
                <p className="text-base font-semibold leading-[1.5] text-foreground tabular-nums">
                  {formatNumber(stats.duplicatesConsolidated)}
                </p>
              </div>
              <div className="min-w-0 rounded-xl border border-[var(--mint-border)] bg-card/85 px-2.5 py-2">
                <p className="break-words [overflow-wrap:anywhere] text-sm font-normal leading-[1.5] text-muted-foreground">
                  {t.map.openIssuesLabel}
                </p>
                <p className="text-base font-semibold leading-[1.5] text-foreground tabular-nums">
                  {formatNumber(analytics.openIssueCount)}
                </p>
              </div>
              <div className="min-w-0 rounded-xl border border-[var(--mint-border)] bg-card/85 px-2.5 py-2">
                <p className="break-words [overflow-wrap:anywhere] text-sm font-normal leading-[1.5] text-muted-foreground">
                  {t.map.closedIssuesLabel}
                </p>
                <p className="text-base font-semibold leading-[1.5] text-foreground tabular-nums">
                  {formatNumber(analytics.closedIssueCount)}
                </p>
              </div>
            </div>

            <p className="break-words [overflow-wrap:anywhere] text-sm font-normal leading-[1.5] text-[var(--mint-ink)] tabular-nums">
              {fillTemplate(t.map.mergedExcludedTemplate, {
                count: formatNumber(mergedClusterCount),
              })}
            </p>
          </section>

          {/* SLA Aging Buckets BarChart */}
          <section className="min-w-0 max-w-full space-y-2 rounded-2xl border border-border bg-card p-4">
            <div className="min-w-0">
              <h3 className="break-words [overflow-wrap:anywhere] text-base font-semibold leading-[1.5] text-foreground">
                {t.map.slaAgingHeading}
              </h3>
              <p className="break-words [overflow-wrap:anywhere] text-sm font-normal leading-[1.5] text-muted-foreground">
                {t.map.slaAgingSubheading}
              </p>
            </div>

            <div
              className="h-[200px] w-full min-w-0 max-w-full"
              aria-label={t.map.slaAgingHeading}
            >
              {chartsReady ? (
                <ResponsiveContainer width="100%" height={200} minWidth={0}>
                  <BarChart
                    data={slaChartData}
                    margin={{ top: 8, right: 8, left: 0, bottom: 4 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke={CIVIC_CHART_COLORS.grid} vertical={false} />
                    <XAxis
                      dataKey="label"
                      interval={0}
                      tick={{ fontSize: 14, fill: CIVIC_CHART_COLORS.ink }}
                      axisLine={{ stroke: CIVIC_CHART_COLORS.grid }}
                      tickLine={false}
                    />
                    <YAxis
                      width={32}
                      allowDecimals={false}
                      tick={{ fontSize: 14, fill: CIVIC_CHART_COLORS.mutedInk }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip
                      cursor={{ fill: CIVIC_CHART_COLORS.cursor }}
                      contentStyle={CIVIC_CHART_TOOLTIP_STYLE}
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

            <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,72px),1fr))] gap-2 pt-1">
              {slaChartData.map((bucket) => (
                <div
                  key={bucket.key}
                  className="min-w-0 rounded-xl border border-border bg-background px-2 py-1.5 text-center"
                >
                  <p className="break-words text-sm font-normal leading-[1.5] text-muted-foreground">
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
          <section className="min-w-0 max-w-full space-y-2 rounded-2xl border border-border bg-card p-4">
            <h3 className="break-words [overflow-wrap:anywhere] text-base font-semibold leading-[1.5] text-foreground">
              {t.map.categoryBreakdownHeading}
            </h3>
            <div
              ref={categoryChartRef}
              className="h-[220px] w-full min-w-0 max-w-full"
              aria-label={t.map.categoryBreakdownHeading}
            >
              {chartsReady ? (
                <ResponsiveContainer width="100%" height={220} minWidth={0}>
                  <BarChart
                    data={categoryChartData}
                    layout="vertical"
                    margin={{ top: 4, right: 12, left: 4, bottom: 4 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke={CIVIC_CHART_COLORS.grid} horizontal={false} />
                    <XAxis
                      type="number"
                      allowDecimals={false}
                      tick={{ fontSize: 14, fill: CIVIC_CHART_COLORS.mutedInk }}
                      axisLine={{ stroke: CIVIC_CHART_COLORS.grid }}
                      tickLine={false}
                    />
                    <YAxis
                      type="category"
                      dataKey="label"
                      width={categoryYAxisWidth}
                      interval={0}
                      tick={<WrappedYAxisTick maxChars={categoryMaxChars} />}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip
                      cursor={{ fill: CIVIC_CHART_COLORS.cursor }}
                      contentStyle={CIVIC_CHART_TOOLTIP_STYLE}
                    />
                    <Bar
                      dataKey="count"
                      fill={CIVIC_CHART_COLORS.primary}
                      radius={[0, 8, 8, 0]}
                      isAnimationActive={!prefersReducedMotion}
                    />
                  </BarChart>
                </ResponsiveContainer>
              ) : (
                <Skeleton className="h-[220px] w-full rounded-xl" />
              )}
            </div>
          </section>

          {/* Agency Breakdown BarChart */}
          <section className="min-w-0 max-w-full space-y-2 rounded-2xl border border-border bg-card p-4">
            <h3 className="break-words [overflow-wrap:anywhere] text-base font-semibold leading-[1.5] text-foreground">
              {t.map.agencyBreakdownHeading}
            </h3>
            <div
              ref={agencyChartRef}
              className="h-[260px] w-full min-w-0 max-w-full"
              aria-label={t.map.agencyBreakdownHeading}
            >
              {chartsReady ? (
                <ResponsiveContainer width="100%" height={260} minWidth={0}>
                  <BarChart
                    data={agencyChartData}
                    layout="vertical"
                    margin={{ top: 4, right: 12, left: 4, bottom: 4 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke={CIVIC_CHART_COLORS.grid} horizontal={false} />
                    <XAxis
                      type="number"
                      allowDecimals={false}
                      tick={{ fontSize: 14, fill: CIVIC_CHART_COLORS.mutedInk }}
                      axisLine={{ stroke: CIVIC_CHART_COLORS.grid }}
                      tickLine={false}
                    />
                    <YAxis
                      type="category"
                      dataKey="label"
                      width={agencyYAxisWidth}
                      interval={0}
                      tick={<WrappedYAxisTick maxChars={agencyMaxChars} />}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip
                      cursor={{ fill: CIVIC_CHART_COLORS.cursor }}
                      contentStyle={CIVIC_CHART_TOOLTIP_STYLE}
                    />
                    <Bar
                      dataKey="count"
                      fill={CIVIC_CHART_COLORS.ink}
                      radius={[0, 8, 8, 0]}
                      isAnimationActive={!prefersReducedMotion}
                    />
                  </BarChart>
                </ResponsiveContainer>
              ) : (
                <Skeleton className="h-[260px] w-full rounded-xl" />
              )}
            </div>
          </section>

          {/* Top Hotspot Clusters */}
          <section className="min-w-0 max-w-full space-y-3 rounded-2xl border border-border bg-card p-4">
            <div className="min-w-0">
              <h3 className="break-words [overflow-wrap:anywhere] text-base font-semibold leading-[1.5] text-foreground">
                {t.map.hotspotsHeading}
              </h3>
              <p className="break-words [overflow-wrap:anywhere] text-sm font-normal leading-[1.5] text-muted-foreground">
                {t.map.hotspotsSubheading}
              </p>
            </div>

            {analytics.hotspots.length === 0 ? (
              <p className="break-words [overflow-wrap:anywhere] rounded-xl border border-border bg-background p-3 text-sm font-normal leading-[1.5] text-muted-foreground">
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
                      className="flex min-h-12 w-full min-w-0 items-center justify-between gap-3 rounded-xl border border-border bg-background p-3 text-left transition-colors hover:border-primary/40 hover:bg-muted/60 focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none"
                    >
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="min-w-0 break-words [overflow-wrap:anywhere] text-sm font-semibold leading-[1.5] text-foreground">
                            {hotspot.wardZone}
                          </span>
                          <span className="max-w-full break-words rounded-full border border-border bg-card px-2 py-0.5 text-sm font-semibold leading-[1.5] text-foreground tabular-nums">
                            {hint.code} · {slaWindow}
                          </span>
                        </div>
                        <p className="break-words [overflow-wrap:anywhere] text-sm font-normal leading-[1.5] text-muted-foreground tabular-nums">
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
