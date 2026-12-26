'use client';

import { LayersIcon, PlusCircleIcon, SparklesIcon } from 'lucide-react';
import Link from 'next/link';
import { useMemo, useSyncExternalStore } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { buildResidentClusterSeries } from '@/components/dashboard/impact-series';
import { Button } from '@/components/ui/button';
import type {
  ResidentImpactSummary,
  ResidentIssueRow,
} from '@/core/domain/resident-dashboard';
import {
  CIVIC_CHART_COLORS,
  CIVIC_CHART_TOOLTIP_STYLE,
} from '@/lib/civic-styles';
import { useI18n } from '@/lib/i18n/I18nProvider';

export interface CivicImpactChartProps {
  impact: ResidentImpactSummary;
  myReports: readonly ResidentIssueRow[];
}

function subscribeReducedMotion(callback: () => void): () => void {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return () => {};
  }
  const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
  mq.addEventListener('change', callback);
  return () => mq.removeEventListener('change', callback);
}

function getReducedMotionSnapshot(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export function CivicImpactChart({ impact, myReports }: CivicImpactChartProps) {
  const { locale, t, formatNumber } = useI18n();
  const isHi = locale === 'hi';
  const prefersReducedMotion = useSyncExternalStore(
    subscribeReducedMotion,
    getReducedMotionSnapshot,
    () => false,
  );

  const series = useMemo(
    () => buildResidentClusterSeries(myReports),
    [myReports],
  );

  const chartData = useMemo(
    () =>
      series.map((datum) => ({
        category: datum.category,
        label: t.categories[datum.category],
        canonicalIssues: datum.canonicalIssues,
        consolidatedDuplicates: datum.consolidatedDuplicates,
        clusterEvidence: datum.clusterEvidence,
        confirmations: datum.confirmations,
      })),
    [series, t.categories],
  );

  const canonicalPercent =
    impact.totalClusterEvidence > 0
      ? Math.max(
          8,
          Math.min(
            100,
            Math.round(
              (impact.canonicalIssuesLinked / impact.totalClusterEvidence) * 100,
            ),
          ),
        )
      : 0;
  const duplicatesPercent =
    impact.totalClusterEvidence > 0 ? Math.max(0, 100 - canonicalPercent) : 0;

  const metricTiles = [
    {
      key: 'canonical',
      label: t.dashboard.impact.canonicalIssuesLabel,
      value: formatNumber(impact.canonicalIssuesLinked),
      dotClass: 'bg-[var(--mint-ink)]',
    },
    {
      key: 'evidence',
      label: t.dashboard.impact.clusterEvidenceLabel,
      value: formatNumber(impact.totalClusterEvidence),
      dotClass: 'bg-foreground',
    },
    {
      key: 'duplicates',
      label: t.dashboard.impact.duplicatesConsolidatedLabel,
      value: formatNumber(impact.duplicateReportsConsolidated),
      dotClass: 'bg-primary',
    },
    {
      key: 'reduction',
      label: t.dashboard.impact.noiseReductionLabel,
      value: `${formatNumber(impact.clusterNoiseReductionPercent)}%`,
      dotClass: 'bg-[var(--civic-orange)]',
    },
  ];

  const chartHeight = Math.max(180, chartData.length * 46 + 24);

  return (
    <section
      aria-labelledby="civic-impact-heading"
      className="relative flex h-full min-w-0 flex-col gap-5 rounded-2xl border border-[var(--mint-border)] bg-gradient-to-br from-[var(--mint)] via-card to-[var(--status-progress-bg)]/70 p-6 shadow-[var(--shadow-card)]"
    >
      {/* Header + explicit scope provenance badge + floating glass metric pill */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0 space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--mint-border)] bg-card/90 px-2.5 py-0.5 text-[14px] leading-[1.5] font-semibold text-[var(--mint-ink)]">
              <SparklesIcon aria-hidden="true" className="size-3.5 shrink-0" />
              <span lang={isHi ? 'hi' : undefined}>
                {isHi ? 'आपकी गतिविधि' : 'Your Activity'}
              </span>
            </span>
          </div>
          <h3
            id="civic-impact-heading"
            lang={isHi ? 'hi' : undefined}
            className={cnHeading(isHi)}
          >
            {isHi ? 'जुड़े क्लस्टर में आपका प्रभाव' : 'Your Activity — Linked Clusters'}
          </h3>
          <p
            lang={isHi ? 'hi' : undefined}
            className="max-w-xl text-[14px] leading-[1.5] font-normal text-muted-foreground"
          >
            {isHi
              ? 'यह चार्ट केवल आपकी दर्ज रिपोर्ट से जुड़े मुख्य क्लस्टर दिखाता है — पूरे दिल्ली एनसीआर के कुल आँकड़े नहीं।'
              : 'Scoped strictly to canonical clusters linked to your submitted reports — not citywide Delhi NCR totals.'}
          </p>
        </div>

        {/* Restrained glass pill highlighting real consolidation rate */}
        <div className="inline-flex shrink-0 items-center gap-2 rounded-2xl border border-[var(--mint-border)]/80 bg-card/80 px-4 py-2.5 shadow-[var(--shadow-card)] backdrop-blur-md">
          <LayersIcon
            aria-hidden="true"
            className="size-4 shrink-0 text-[var(--mint-ink)]"
          />
          <div className="tabular-nums">
            <p className="font-display text-[24px] leading-[1.1] font-semibold text-[var(--mint-ink)]">
              {`${formatNumber(impact.clusterNoiseReductionPercent)}%`}
            </p>
            <p className="text-[14px] leading-[1.3] font-semibold text-muted-foreground">
              {t.dashboard.impact.noiseReductionLabel}
            </p>
          </div>
        </div>
      </div>

      {/* Category stacked bar chart (exact parity with resident-scoped data.impact) */}
      {chartData.length === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center rounded-xl border border-dashed border-[var(--mint-border)] bg-card/75 px-6 py-10 text-center">
          <LayersIcon
            aria-hidden="true"
            className="mb-3 size-7 text-[var(--mint-ink)]"
          />
          <p
            lang={isHi ? 'hi' : undefined}
            className="text-[16px] leading-[1.5] font-semibold text-foreground"
          >
            {isHi
              ? 'अभी कोई जुड़ा क्लस्टर नहीं है'
              : 'No linked clusters to visualize yet'}
          </p>
          <p
            lang={isHi ? 'hi' : undefined}
            className="mt-1 max-w-sm text-[14px] leading-[1.5] text-muted-foreground"
          >
            {isHi
              ? 'अपनी पहली रिपोर्ट दर्ज करें और देखें कि वह कैसे डुप्लिकेट कम करने में मदद करती है।'
              : 'Submit your first report to see how your evidence converges into canonical civic issues.'}
          </p>
          <Button
            asChild
            className="mt-5 min-h-11 rounded-xl bg-foreground px-5 text-[14px] leading-[1.5] font-semibold text-card hover:bg-foreground/90"
          >
            <Link href="/report">
              <PlusCircleIcon aria-hidden="true" className="size-4" />
              <span>{t.dashboard.reportIssueCta}</span>
            </Link>
          </Button>
        </div>
      ) : (
        <div className="min-w-0 rounded-xl border border-[var(--mint-border)]/80 bg-card/90 p-4">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-[14px] leading-[1.5]">
            <div className="flex flex-wrap items-center gap-4">
              <span className="inline-flex items-center gap-1.5 font-semibold text-foreground">
                <span
                  aria-hidden="true"
                  className="size-2.5 rounded-full bg-[var(--mint-ink)]"
                />
                <span>{t.dashboard.impact.canonicalIssuesLabel}</span>
              </span>
              <span className="inline-flex items-center gap-1.5 font-semibold text-[var(--status-progress-ink)]">
                <span
                  aria-hidden="true"
                  className="size-2.5 rounded-full bg-primary"
                />
                <span>{t.dashboard.impact.duplicatesConsolidatedLabel}</span>
              </span>
            </div>
            <span className="tabular-nums text-muted-foreground">
              {isHi
                ? `कुल क्लस्टर साक्ष्य: ${formatNumber(impact.totalClusterEvidence)}`
                : `Total cluster evidence: ${formatNumber(impact.totalClusterEvidence)}`}
            </span>
          </div>

          <div
            className="w-full min-w-0"
            style={{ height: `${chartHeight}px` }}
            aria-label={t.dashboard.impact.heading}
          >
            <ResponsiveContainer width="100%" height={chartHeight} minWidth={0}>
              <BarChart
                data={chartData}
                layout="vertical"
                margin={{ top: 4, right: 16, left: 4, bottom: 4 }}
              >
                <CartesianGrid
                  strokeDasharray="3 3"
                  stroke={CIVIC_CHART_COLORS.grid}
                  horizontal={false}
                />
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
                  width={120}
                  interval={0}
                  tick={{ fontSize: 14, fill: CIVIC_CHART_COLORS.ink }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  cursor={{ fill: CIVIC_CHART_COLORS.cursor }}
                  contentStyle={CIVIC_CHART_TOOLTIP_STYLE}
                  formatter={(value, name) => {
                    const numeric = Number(value ?? 0);
                    if (name === 'canonicalIssues') {
                      return [
                        formatNumber(numeric),
                        t.dashboard.impact.canonicalIssuesLabel,
                      ];
                    }
                    return [
                      formatNumber(numeric),
                      t.dashboard.impact.duplicatesConsolidatedLabel,
                    ];
                  }}
                />
                <Bar
                  dataKey="canonicalIssues"
                  stackId="cluster"
                  fill={CIVIC_CHART_COLORS.mintInk}
                  radius={[0, 0, 0, 0]}
                  isAnimationActive={!prefersReducedMotion}
                />
                <Bar
                  dataKey="consolidatedDuplicates"
                  stackId="cluster"
                  fill={CIVIC_CHART_COLORS.primary}
                  radius={[0, 6, 6, 0]}
                  isAnimationActive={!prefersReducedMotion}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>

          {/* Cluster consolidation equation bar */}
          {impact.totalClusterEvidence > 0 && (
            <div className="mt-3 space-y-1.5 border-t border-border/70 pt-3">
              <div
                role="img"
                aria-label={`${impact.canonicalIssuesLinked} canonical issues + ${impact.duplicateReportsConsolidated} consolidated duplicates = ${impact.totalClusterEvidence} cluster evidence reports`}
                className="flex h-2.5 w-full overflow-hidden rounded-full bg-muted"
              >
                <div
                  className="h-full bg-[var(--mint-ink)] transition-[width] duration-500"
                  style={{ width: `${canonicalPercent}%` }}
                />
                <div
                  className="h-full bg-primary transition-[width] duration-500"
                  style={{ width: `${duplicatesPercent}%` }}
                />
              </div>
              <p className="text-[14px] leading-[1.4] text-muted-foreground tabular-nums">
                {`${formatNumber(impact.canonicalIssuesLinked)} + ${formatNumber(impact.duplicateReportsConsolidated)} = ${formatNumber(impact.totalClusterEvidence)}`}
              </p>
            </div>
          )}
        </div>
      )}

      {/* 4 precise readouts (preserving existing data-testid hooks) */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {metricTiles.map((metric) => (
          <div
            key={metric.key}
            className="min-w-0 rounded-xl border border-[var(--mint-border)]/90 bg-card/85 px-3.5 py-3"
          >
            <div className="flex items-center gap-1.5">
              <span
                aria-hidden="true"
                className={`size-2 shrink-0 rounded-full ${metric.dotClass}`}
              />
              <p
                data-testid={`impact-value-${metric.key}`}
                className="font-display text-[24px] leading-[1.2] font-semibold tabular-nums text-foreground"
              >
                {metric.value}
              </p>
            </div>
            <p className="mt-1 text-[14px] leading-[1.4] font-semibold text-muted-foreground break-words">
              {metric.label}
            </p>
          </div>
        ))}
      </div>
    </section>
  );
}

function cnHeading(isHi: boolean): string {
  return isHi
    ? 'font-display text-[24px] leading-[1.5] font-semibold text-foreground'
    : 'font-display text-[24px] leading-[1.3] font-semibold text-foreground';
}
