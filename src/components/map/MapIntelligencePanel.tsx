'use client';

import {
  ArrowLeftIcon,
  ConstructionIcon,
  CrosshairIcon,
  DropletsIcon,
  FilterXIcon,
  FlameIcon,
  LightbulbOffIcon,
  MapPinIcon,
  Trash2Icon,
  WavesIcon,
  type LucideIcon,
} from 'lucide-react';
import { useMemo } from 'react';
import { IssuePreviewCard } from '@/components/map/IssuePreviewCard';
import { Button } from '@/components/ui/button';
import type {
  HotspotCluster,
  MapAnalytics,
  MapFeature,
  MapFilters,
} from '@/core/domain/map-analytics';
import type { IssueCategory } from '@/core/domain/types';
import { hasDevanagari } from '@/lib/format-ist';
import { useI18n } from '@/lib/i18n/I18nProvider';
import { cn } from '@/lib/utils';

const CATEGORY_ICONS: Record<IssueCategory, LucideIcon> = {
  pothole: ConstructionIcon,
  garbage: Trash2Icon,
  water_leakage: DropletsIcon,
  streetlight: LightbulbOffIcon,
  drainage: WavesIcon,
};

function fillTemplate(
  template: string,
  values: Record<string, string | number>,
): string {
  return Object.entries(values).reduce(
    (result, [key, value]) => result.replaceAll(`{${key}}`, String(value)),
    template,
  );
}

export interface MapIntelligencePanelProps {
  features: readonly MapFeature[];
  analytics: MapAnalytics;
  filters: MapFilters;
  selectedFeature: MapFeature | null;
  hoveredIssueId: string | null;
  onFiltersChange: (next: MapFilters) => void;
  onResetFilters: () => void;
  onSelectIssue: (feature: MapFeature | null) => void;
  onHoverIssue: (issueId: string | null) => void;
  onFlyToHotspot: (hotspot: HotspotCluster) => void;
  onCenterSelected: (feature: MapFeature) => void;
}

export function MapIntelligencePanel({
  features,
  analytics,
  filters,
  selectedFeature,
  hoveredIssueId,
  onFiltersChange,
  onResetFilters,
  onSelectIssue,
  onHoverIssue,
  onFlyToHotspot,
  onCenterSelected,
}: MapIntelligencePanelProps) {
  const { locale, t, formatNumber } = useI18n();
  const isHi = locale === 'hi';

  const severityDistribution = useMemo(() => {
    let resolved = 0;
    let s1to3 = 0;
    let s4 = 0;
    let s5 = 0;

    for (const feature of features) {
      const { open311Status, severity } = feature.properties;
      if (open311Status === 'closed') {
        resolved += 1;
      } else if (severity >= 5) {
        s5 += 1;
      } else if (severity === 4) {
        s4 += 1;
      } else {
        s1to3 += 1;
      }
    }

    const total = Math.max(1, features.length);
    return {
      resolved,
      s1to3,
      s4,
      s5,
      totalRaw: features.length,
      pctResolved: Math.round((resolved / total) * 100),
      pctS1to3: Math.round((s1to3 / total) * 100),
      pctS4: Math.round((s4 / total) * 100),
      pctS5: Math.round((s5 / total) * 100),
    };
  }, [features]);

  const sortedIssues = useMemo(
    () =>
      [...features].sort(
        (a, b) =>
          b.properties.severity - a.properties.severity ||
          b.properties.evidenceCount - a.properties.evidenceCount,
      ),
    [features],
  );

  if (selectedFeature) {
    return (
      <div
        data-testid="map-intelligence-detail"
        className="flex h-full min-h-0 flex-col bg-card"
      >
        <div className="flex shrink-0 items-center justify-between gap-2 border-b border-border px-4 py-3">
          <Button
            type="button"
            variant="ghost"
            onClick={() => onSelectIssue(null)}
            className="min-h-10 rounded-xl px-2.5 text-sm font-semibold text-foreground hover:bg-muted"
          >
            <ArrowLeftIcon aria-hidden="true" className="size-4" />
            <span>{t.map.backToOverview}</span>
          </Button>
          <Button
            type="button"
            variant="outline"
            onClick={() => onCenterSelected(selectedFeature)}
            className="min-h-10 rounded-xl border-border px-3 text-sm font-semibold text-foreground hover:bg-muted"
          >
            <CrosshairIcon aria-hidden="true" className="size-4" />
            <span>{t.map.centerOnMap}</span>
          </Button>
        </div>

        <div data-lenis-prevent className="min-h-0 flex-1 overflow-y-auto">
          <IssuePreviewCard
            embedded
            feature={selectedFeature}
            onClose={() => onSelectIssue(null)}
          />
        </div>
      </div>
    );
  }

  const summaryTiles = [
    {
      key: 'open',
      label: t.map.openIssuesLabel,
      value: analytics.openIssueCount,
      tone: 'text-foreground',
    },
    {
      key: 'closed',
      label: t.map.closedIssuesLabel,
      value: analytics.closedIssueCount,
      tone: 'text-[var(--mint-ink)]',
    },
    {
      key: 'evidence',
      label: t.map.evidenceCountLabel,
      value: analytics.totalEvidence,
      tone: 'text-foreground',
    },
    {
      key: 'confirms',
      label: t.map.confirmCountLabel,
      value: analytics.totalConfirmations,
      tone: 'text-primary',
    },
  ];

  const severityFilters: Array<{
    value: MapFilters['minSeverity'];
    label: string;
  }> = [
    { value: 'all', label: isHi ? 'सभी' : 'All' },
    { value: 3, label: 'S3+' },
    { value: 4, label: 'S4+' },
    { value: 5, label: 'S5' },
  ];

  return (
    <div
      data-testid="map-intelligence-overview"
      className="flex h-full min-h-0 flex-col bg-card"
    >
      {/* Panel header */}
      <div className="shrink-0 border-b border-border bg-gradient-to-br from-[var(--mint)]/45 via-card to-card px-4 py-3.5">
        <h2
          lang={isHi ? 'hi' : undefined}
          className={cn(
            'font-display text-[20px] font-semibold text-foreground',
            isHi ? 'leading-[1.45]' : 'leading-[1.25]',
          )}
        >
          {t.map.panelHeading}
        </h2>
        <p className="mt-0.5 text-[14px] leading-[1.4] text-muted-foreground">
          {t.map.panelScopeLabel}
        </p>
      </div>

      {/* Scrollable intelligence content */}
      <div
        data-lenis-prevent
        className="min-h-0 flex-1 space-y-5 overflow-y-auto px-4 py-4"
      >
        {/* 1. Live summary strip (computed strictly from filteredFeatures) */}
        <div className="grid grid-cols-2 gap-2.5">
          {summaryTiles.map((tile) => (
            <div
              key={tile.key}
              className="min-w-0 rounded-xl border border-border bg-background/70 px-3 py-2.5"
            >
              <p
                data-testid={`intel-kpi-${tile.key}`}
                className={cn(
                  'font-display text-[24px] leading-[1.15] font-semibold tabular-nums',
                  tile.tone,
                )}
              >
                {formatNumber(tile.value)}
              </p>
              <p className="mt-0.5 truncate text-[14px] leading-[1.4] text-muted-foreground">
                {tile.label}
              </p>
            </div>
          ))}
        </div>

        {/* 2. Real Severity Distribution Bar + Quick Filter Chips */}
        <section className="space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-[14px] leading-[1.4] font-semibold text-foreground">
              {t.map.severityDistributionHeading}
            </h3>
            <span className="text-[14px] leading-[1.4] font-semibold tabular-nums text-muted-foreground">
              {formatNumber(severityDistribution.totalRaw)}
            </span>
          </div>

          <div
            role="img"
            aria-label={`S1-S3: ${severityDistribution.s1to3}, S4: ${severityDistribution.s4}, S5: ${severityDistribution.s5}, Resolved: ${severityDistribution.resolved}`}
            className="flex h-2.5 w-full overflow-hidden rounded-full bg-muted"
          >
            {severityDistribution.pctS1to3 > 0 && (
              <div
                className="h-full bg-primary transition-[width] duration-300"
                style={{ width: `${severityDistribution.pctS1to3}%` }}
              />
            )}
            {severityDistribution.pctS4 > 0 && (
              <div
                className="h-full bg-[var(--civic-orange)] transition-[width] duration-300"
                style={{ width: `${severityDistribution.pctS4}%` }}
              />
            )}
            {severityDistribution.pctS5 > 0 && (
              <div
                className="h-full bg-destructive transition-[width] duration-300"
                style={{ width: `${severityDistribution.pctS5}%` }}
              />
            )}
            {severityDistribution.pctResolved > 0 && (
              <div
                className="h-full bg-[var(--mint-ink)] transition-[width] duration-300"
                style={{ width: `${severityDistribution.pctResolved}%` }}
              />
            )}
          </div>

          <div className="grid grid-cols-2 gap-1.5 text-[14px] leading-[1.4] tabular-nums">
            <span className="inline-flex items-center gap-1.5 text-muted-foreground">
              <span aria-hidden="true" className="size-2 rounded-full bg-primary" />
              <span>S1–S3: {formatNumber(severityDistribution.s1to3)}</span>
            </span>
            <span className="inline-flex items-center gap-1.5 text-muted-foreground">
              <span aria-hidden="true" className="size-2 rounded-full bg-[var(--civic-orange)]" />
              <span>S4: {formatNumber(severityDistribution.s4)}</span>
            </span>
            <span className="inline-flex items-center gap-1.5 text-muted-foreground">
              <span aria-hidden="true" className="size-2 rounded-full bg-destructive" />
              <span>S5: {formatNumber(severityDistribution.s5)}</span>
            </span>
            <span className="inline-flex items-center gap-1.5 text-[var(--mint-ink)]">
              <span aria-hidden="true" className="size-2 rounded-full bg-[var(--mint-ink)]" />
              <span>
                {isHi ? 'समाधान' : 'Resolved'}:{' '}
                {formatNumber(severityDistribution.resolved)}
              </span>
            </span>
          </div>

          <div className="flex flex-wrap gap-1.5 pt-1">
            {severityFilters.map((chip) => {
              const active = filters.minSeverity === chip.value;
              return (
                <button
                  key={String(chip.value)}
                  type="button"
                  onClick={() =>
                    onFiltersChange({ ...filters, minSeverity: chip.value })
                  }
                  aria-pressed={active}
                  className={cn(
                    'min-h-8 rounded-full border px-3 text-[14px] leading-[1.4] font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary',
                    active
                      ? 'border-foreground bg-foreground text-card'
                      : 'border-border bg-card text-muted-foreground hover:border-foreground/40 hover:text-foreground',
                  )}
                >
                  {chip.label}
                </button>
              );
            })}
          </div>
        </section>

        {/* 3. Active Hotspots (one-click flyTo) */}
        <section className="space-y-2.5 border-t border-border pt-4">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-[14px] leading-[1.4] font-semibold text-foreground">
              {t.map.hotspotsHeading}
            </h3>
            <span className="text-[14px] leading-[1.4] text-muted-foreground tabular-nums">
              {formatNumber(analytics.hotspots.length)}
            </span>
          </div>

          {analytics.hotspots.length === 0 ? (
            <p className="rounded-xl border border-dashed border-border bg-muted/30 px-3 py-3 text-[14px] leading-[1.45] text-muted-foreground">
              {t.map.emptyHotspots}
            </p>
          ) : (
            <div className="space-y-2">
              {analytics.hotspots.slice(0, 4).map((hotspot) => (
                <button
                  key={hotspot.wardZone}
                  type="button"
                  onClick={() => onFlyToHotspot(hotspot)}
                  aria-label={fillTemplate(t.map.flyToHotspotAria, {
                    wardZone: hotspot.wardZone,
                  })}
                  className="group flex w-full min-w-0 items-center justify-between gap-2.5 rounded-xl border border-border bg-background/60 px-3 py-2.5 text-left transition-colors hover:border-primary/40 hover:bg-[var(--status-progress-bg)]/45 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <span
                        aria-hidden="true"
                        className={cn(
                          'size-2 shrink-0 rounded-full',
                          hotspot.maxSeverity >= 5
                            ? 'bg-destructive'
                            : hotspot.maxSeverity === 4
                              ? 'bg-[var(--civic-orange)]'
                              : 'bg-primary',
                        )}
                      />
                      <p className="truncate text-[14px] leading-[1.4] font-semibold text-foreground">
                        {hotspot.wardZone}
                      </p>
                    </div>
                    <p className="mt-0.5 truncate text-[14px] leading-[1.35] text-muted-foreground tabular-nums">
                      {fillTemplate(t.map.hotspotMetricsTemplate, {
                        issues: formatNumber(hotspot.issueCount),
                        evidence: formatNumber(hotspot.totalEvidence),
                        severity: formatNumber(hotspot.maxSeverity),
                      })}
                    </p>
                  </div>
                  <CrosshairIcon
                    aria-hidden="true"
                    className="size-4 shrink-0 text-muted-foreground transition-colors group-hover:text-primary"
                  />
                </button>
              ))}
            </div>
          )}
        </section>

        {/* 4. Linked Active Issues Feed */}
        <section className="space-y-2.5 border-t border-border pt-4">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-[14px] leading-[1.4] font-semibold text-foreground">
              {t.map.issuesFeedHeading}
            </h3>
            <span className="text-[14px] leading-[1.4] text-muted-foreground tabular-nums">
              {formatNumber(sortedIssues.length)}
            </span>
          </div>

          {sortedIssues.length === 0 ? (
            <div className="flex flex-col items-center gap-2.5 rounded-xl border border-dashed border-border bg-muted/30 px-4 py-6 text-center">
              <p className="text-[14px] leading-[1.45] font-semibold text-foreground">
                {t.map.emptyFilteredHeading}
              </p>
              <Button
                type="button"
                variant="outline"
                onClick={onResetFilters}
                className="min-h-10 rounded-xl text-[14px] font-semibold"
              >
                <FilterXIcon aria-hidden="true" className="size-4" />
                <span>{t.map.resetFilters}</span>
              </Button>
            </div>
          ) : (
            <div className="space-y-2">
              {sortedIssues.map((feature) => {
                const props = feature.properties;
                const CategoryIcon = CATEGORY_ICONS[props.category];
                const titleIsHi = hasDevanagari(props.title);
                const isHovered = hoveredIssueId === props.id;

                return (
                  <button
                    key={props.id}
                    type="button"
                    data-testid={`intel-issue-row-${props.id}`}
                    onMouseEnter={() => onHoverIssue(props.id)}
                    onMouseLeave={() => onHoverIssue(null)}
                    onFocus={() => onHoverIssue(props.id)}
                    onBlur={() => onHoverIssue(null)}
                    onClick={() => onSelectIssue(feature)}
                    className={cn(
                      'flex w-full min-w-0 items-start gap-2.5 rounded-xl border p-2.5 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary',
                      isHovered
                        ? 'border-foreground/35 bg-muted/45'
                        : 'border-border bg-card hover:border-foreground/30 hover:bg-muted/30',
                    )}
                  >
                    <div className="relative aspect-[16/10] w-16 shrink-0 overflow-hidden rounded-lg border border-border bg-muted/40">
                      {props.previewAssetPath ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={props.previewAssetPath}
                          alt=""
                          aria-hidden="true"
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center text-muted-foreground">
                          <CategoryIcon aria-hidden="true" className="size-4" />
                        </div>
                      )}
                    </div>

                    <div className="min-w-0 flex-1 space-y-1">
                      <p
                        lang={titleIsHi ? 'hi' : undefined}
                        className="line-clamp-2 text-[14px] leading-[1.35] font-semibold text-foreground break-words [overflow-wrap:anywhere]"
                      >
                        {props.title}
                      </p>
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[14px] leading-[1.3] text-muted-foreground tabular-nums">
                        <span className="inline-flex items-center gap-1 truncate">
                          <MapPinIcon aria-hidden="true" className="size-3 shrink-0" />
                          <span className="truncate">{props.areaLabel}</span>
                        </span>
                        <span className="inline-flex items-center gap-0.5">
                          {props.severity >= 5 ? (
                            <FlameIcon aria-hidden="true" className="size-3 text-destructive" />
                          ) : null}
                          <span
                            className={cn(
                              'font-semibold',
                              props.open311Status === 'closed'
                                ? 'text-[var(--mint-ink)]'
                                : props.severity >= 5
                                  ? 'text-destructive'
                                  : props.severity === 4
                                    ? 'text-[var(--civic-orange)]'
                                    : 'text-primary',
                            )}
                          >
                            {props.open311Status === 'closed'
                              ? isHi
                                ? 'समाधान'
                                : 'Resolved'
                              : `S${formatNumber(props.severity)}`}
                          </span>
                        </span>
                        <span>
                          {formatNumber(props.evidenceCount)}/{formatNumber(props.confirmCount)}
                        </span>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
