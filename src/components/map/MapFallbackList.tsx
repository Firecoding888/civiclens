'use client';

import {
  AlertTriangleIcon,
  ArrowRightIcon,
  Building2Icon,
  ClockIcon,
  FilterXIcon,
  InfoIcon,
  MapPinIcon,
} from 'lucide-react';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import {
  formatSlaWindow,
  getJurisdictionRoutingHint,
} from '@/core/domain/jurisdictions';
import type { MapFeature } from '@/core/domain/map-analytics';
import { mapWorkflowToSampleStatus } from '@/core/domain/public-dto';
import type { IssueStatus } from '@/core/domain/types';
import { formatIstDateTime, hasDevanagari } from '@/lib/format-ist';
import { useI18n } from '@/lib/i18n/I18nProvider';
import { cn } from '@/lib/utils';

export interface MapFallbackListProps {
  features: MapFeature[];
  reason: 'webgl_unsupported' | 'tile_error';
  onSelectIssue: (feature: MapFeature) => void;
  onResetFilters: () => void;
}

const STATUS_BADGE_STYLES: Record<IssueStatus, string> = {
  resolved: 'border-[var(--mint-border)] bg-[var(--mint)] text-[var(--mint-ink)]',
  in_progress:
    'border-primary/20 bg-[var(--status-progress-bg)] text-[var(--status-progress-ink)]',
  needs_review:
    'border-amber-200 bg-[var(--status-review-bg)] text-[var(--status-review-ink)]',
  reopened:
    'border-[var(--civic-orange-border)] bg-[var(--civic-orange-surface)] text-[var(--civic-orange)]',
  reported:
    'border-border bg-[var(--status-neutral-bg)] text-[var(--status-neutral-ink)]',
};

function getSeverityBadgeClass(severity: number): string {
  if (severity >= 5) {
    return 'border-red-200 bg-[var(--status-error-bg)] text-destructive';
  }
  if (severity === 4) {
    return 'border-[var(--civic-orange-border)] bg-[var(--civic-orange-surface)] text-[var(--civic-orange)]';
  }
  return 'border-border bg-muted text-muted-foreground';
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

export function MapFallbackList({
  features,
  reason,
  onSelectIssue,
  onResetFilters,
}: MapFallbackListProps) {
  const { locale, t, formatNumber } = useI18n();
  const isTileError = reason === 'tile_error';

  return (
    <div
      data-lenis-prevent
      className="h-full overflow-y-auto bg-background p-4 pt-36 md:p-6 md:pt-24"
    >
      <div className="mx-auto max-w-7xl space-y-5 pb-16">
        <div
          role="status"
          className={cn(
            'flex items-start gap-3 rounded-2xl border p-4',
            isTileError
              ? 'border-[var(--civic-orange-border)] bg-[var(--civic-orange-surface)] text-[var(--civic-orange)]'
              : 'border-border bg-card text-foreground',
          )}
        >
          {isTileError ? (
            <AlertTriangleIcon className="mt-0.5 size-5 shrink-0" aria-hidden="true" />
          ) : (
            <InfoIcon className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden="true" />
          )}
          <p className="text-sm font-normal leading-[1.5]">
            {isTileError ? t.map.tileErrorBanner : t.map.fallbackNotice}
          </p>
        </div>

        {features.length === 0 ? (
          <div className="civic-card flex flex-col items-center justify-center gap-3 p-8 text-center">
            <h2 className="font-display text-2xl font-semibold leading-[1.5] text-foreground">
              {t.map.emptyFilteredHeading}
            </h2>
            <p className="max-w-md text-base font-normal leading-[1.6] text-muted-foreground">
              {t.map.emptyFilteredBody}
            </p>
            <Button
              type="button"
              variant="outline"
              onClick={onResetFilters}
              className="mt-2 min-h-12 rounded-xl px-4 text-sm font-semibold leading-[1.5] md:min-h-10"
            >
              <FilterXIcon className="size-4" aria-hidden="true" />
              {t.map.resetFilters}
            </Button>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {features.map((feature) => {
              const { properties } = feature;
              const status = mapWorkflowToSampleStatus(properties.workflowStatus);
              const routingHint = getJurisdictionRoutingHint(properties.jurisdiction);
              const slaWindow = formatSlaWindow(routingHint.targetSlaHours, locale);
              const titleIsHindi = hasDevanagari(properties.title);

              return (
                <article
                  key={properties.id}
                  className="civic-card flex h-full min-w-0 flex-col gap-3 p-4"
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center rounded-full border border-border bg-muted px-2.5 py-0.5 text-sm font-semibold leading-[1.5] text-foreground">
                      {t.categories[properties.category]}
                    </span>
                    <span
                      className={cn(
                        'inline-flex items-center rounded-full border px-2.5 py-0.5 text-sm font-semibold leading-[1.5]',
                        STATUS_BADGE_STYLES[status],
                      )}
                    >
                      {t.statuses[status]}
                    </span>
                    <span
                      className={cn(
                        'inline-flex items-center rounded-full border px-2.5 py-0.5 text-sm font-semibold leading-[1.5] tabular-nums',
                        getSeverityBadgeClass(properties.severity),
                      )}
                    >
                      {fillTemplate(t.map.severityBadgeTemplate, {
                        severity: formatNumber(properties.severity),
                      })}
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={() => onSelectIssue(feature)}
                    className="min-h-12 min-w-0 text-left transition-colors hover:text-primary focus-visible:rounded-lg focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none md:min-h-0"
                  >
                    <h3
                      lang={titleIsHindi ? 'hi' : undefined}
                      className="break-words [overflow-wrap:anywhere] text-base font-semibold leading-[1.5] text-foreground"
                    >
                      {properties.title}
                    </h3>
                    <p className="mt-1 flex items-start gap-1.5 break-words [overflow-wrap:anywhere] text-sm font-normal leading-[1.5] text-muted-foreground">
                      <MapPinIcon className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                      <span className="min-w-0">
                        {properties.areaLabel} · {properties.wardZone}
                      </span>
                    </p>
                  </button>

                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm font-normal leading-[1.5] text-muted-foreground tabular-nums">
                    <span>
                      <span className="font-semibold text-foreground">
                        {formatNumber(properties.evidenceCount)}
                      </span>{' '}
                      {t.map.evidenceCountLabel}
                    </span>
                    <span>
                      <span className="font-semibold text-foreground">
                        {formatNumber(properties.confirmCount)}
                      </span>{' '}
                      {t.map.confirmCountLabel}
                    </span>
                  </div>

                  <div className="min-w-0 rounded-xl border border-border bg-muted/60 p-3">
                    <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-sm font-semibold leading-[1.5] text-foreground">
                      <Building2Icon className="size-4 shrink-0 text-primary" aria-hidden="true" />
                      <span>{routingHint.code}</span>
                      <span className="text-muted-foreground">·</span>
                      <span className="break-words text-muted-foreground tabular-nums">
                        {fillTemplate(t.map.targetSlaTemplate, { window: slaWindow })}
                      </span>
                    </div>
                    <p
                      lang={locale === 'hi' ? 'hi' : undefined}
                      className="mt-0.5 break-words [overflow-wrap:anywhere] text-sm font-normal leading-[1.5] text-muted-foreground"
                    >
                      {locale === 'hi' ? routingHint.nameHi : routingHint.nameEn}
                    </p>
                    <p className="mt-1 break-words [overflow-wrap:anywhere] text-sm font-normal leading-[1.5] text-muted-foreground">
                      {t.map.advisoryRoutingLabel}
                    </p>
                  </div>

                  <p className="flex items-start gap-1.5 break-words [overflow-wrap:anywhere] text-sm font-normal leading-[1.5] text-muted-foreground tabular-nums">
                    <ClockIcon className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                    <span className="min-w-0">
                      {t.map.updatedIstLabel}: {formatIstDateTime(properties.updatedAtIso)}
                    </span>
                  </p>

                  <div className="mt-auto pt-1">
                    <Button
                      asChild
                      variant="outline"
                      className="min-h-12 w-full rounded-xl text-sm font-semibold leading-[1.5] md:min-h-10"
                    >
                      <Link href={`/issues/${encodeURIComponent(properties.id)}`}>
                        <span>{t.map.viewTimelineCta}</span>
                        <ArrowRightIcon className="size-4" aria-hidden="true" />
                      </Link>
                    </Button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
