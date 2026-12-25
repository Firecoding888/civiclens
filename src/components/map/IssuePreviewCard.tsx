'use client';

import {
  AlertTriangleIcon,
  ArrowRightIcon,
  Building2Icon,
  ClockIcon,
  ConstructionIcon,
  DropletsIcon,
  FlameIcon,
  LightbulbOffIcon,
  MapPinIcon,
  Trash2Icon,
  WavesIcon,
  XIcon,
  type LucideIcon,
} from 'lucide-react';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import {
  formatSlaWindow,
  getJurisdictionRoutingHint,
} from '@/core/domain/jurisdictions';
import type { MapFeature } from '@/core/domain/map-analytics';
import { mapWorkflowToSampleStatus } from '@/core/domain/public-dto';
import type { IssueCategory, IssueStatus } from '@/core/domain/types';
import { formatIstDateTime, hasDevanagari } from '@/lib/format-ist';
import { useI18n } from '@/lib/i18n/I18nProvider';
import { cn } from '@/lib/utils';

export interface IssuePreviewCardProps {
  feature: MapFeature;
  onClose: () => void;
  className?: string;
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

const CATEGORY_ICONS: Record<IssueCategory, LucideIcon> = {
  pothole: ConstructionIcon,
  garbage: Trash2Icon,
  water_leakage: DropletsIcon,
  streetlight: LightbulbOffIcon,
  drainage: WavesIcon,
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

export function IssuePreviewCard({
  feature,
  onClose,
  className,
}: IssuePreviewCardProps) {
  const { locale, t, formatNumber } = useI18n();
  const { properties } = feature;
  const status = mapWorkflowToSampleStatus(properties.workflowStatus);
  const routingHint = getJurisdictionRoutingHint(properties.jurisdiction);
  const slaWindow = formatSlaWindow(routingHint.targetSlaHours, locale);
  const titleIsHindi = hasDevanagari(properties.title);
  const CategoryIcon = CATEGORY_ICONS[properties.category];

  return (
    <section
      role="region"
      aria-label={properties.title}
      data-lenis-prevent
      className={cn(
        'pointer-events-auto relative max-h-[75vh] w-full max-w-[380px] overflow-y-auto rounded-2xl border border-border bg-card shadow-[var(--shadow-card-hover)]',
        className,
      )}
    >
      <div className="relative">
        {properties.previewAssetPath ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={properties.previewAssetPath}
            alt={properties.title}
            className="h-28 w-full rounded-t-2xl bg-muted object-cover"
          />
        ) : (
          <div className="flex h-28 w-full flex-col items-center justify-center gap-1.5 rounded-t-2xl border-b border-[var(--mint-border)] bg-[var(--mint)]/70 px-4 text-[var(--mint-ink)]">
            <CategoryIcon className="size-7" aria-hidden="true" />
            <span className="text-sm font-normal leading-[1.5]">
              {t.map.noPreviewAsset}
            </span>
          </div>
        )}

        <Button
          type="button"
          variant="ghost"
          size="icon"
          onClick={onClose}
          aria-label={t.map.closePreview}
          className="absolute top-2 right-2 min-h-12 min-w-12 rounded-xl border border-border bg-card/90 text-foreground shadow-sm backdrop-blur-sm hover:bg-card md:min-h-9 md:min-w-9"
        >
          <XIcon className="size-4" aria-hidden="true" />
        </Button>
      </div>

      <div className="space-y-3 p-4">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1 rounded-full border border-border bg-muted px-2.5 py-0.5 text-sm font-semibold leading-[1.5] text-foreground">
            <CategoryIcon className="size-3.5" aria-hidden="true" />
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
              'inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-sm font-semibold leading-[1.5] tabular-nums',
              getSeverityBadgeClass(properties.severity),
            )}
          >
            {properties.severity >= 5 ? (
              <FlameIcon className="size-3.5" aria-hidden="true" />
            ) : properties.severity === 4 ? (
              <AlertTriangleIcon className="size-3.5" aria-hidden="true" />
            ) : null}
            {fillTemplate(t.map.severityBadgeTemplate, {
              severity: formatNumber(properties.severity),
            })}
          </span>
        </div>

        <div className="min-w-0">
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
        </div>

        <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,116px),1fr))] gap-2">
          <div className="min-w-0 rounded-xl border border-border bg-background px-3 py-2">
            <p className="break-words [overflow-wrap:anywhere] text-sm font-normal leading-[1.5] text-muted-foreground">
              {t.map.evidenceCountLabel}
            </p>
            <p className="text-base font-semibold leading-[1.5] text-foreground tabular-nums">
              {formatNumber(properties.evidenceCount)}
            </p>
          </div>
          <div className="min-w-0 rounded-xl border border-border bg-background px-3 py-2">
            <p className="break-words [overflow-wrap:anywhere] text-sm font-normal leading-[1.5] text-muted-foreground">
              {t.map.confirmCountLabel}
            </p>
            <p className="text-base font-semibold leading-[1.5] text-foreground tabular-nums">
              {formatNumber(properties.confirmCount)}
            </p>
          </div>
        </div>

        <p className="flex items-start gap-1.5 break-words [overflow-wrap:anywhere] text-sm font-normal leading-[1.5] text-muted-foreground tabular-nums">
          <ClockIcon className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          <span className="min-w-0">
            {t.map.updatedIstLabel}: {formatIstDateTime(properties.updatedAtIso)}
          </span>
        </p>

        <div className="min-w-0 space-y-1.5 rounded-xl border border-border bg-muted/60 p-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex min-w-0 items-center gap-1.5 break-words text-sm font-semibold leading-[1.5] text-foreground">
              <Building2Icon className="size-4 shrink-0 text-primary" aria-hidden="true" />
              <span className="min-w-0">{t.map.advisoryRoutingLabel}</span>
            </span>
            <span className="max-w-full break-words rounded-full border border-border bg-card px-2 py-0.5 text-sm font-semibold leading-[1.5] text-foreground tabular-nums">
              {routingHint.code}
            </span>
          </div>
          <p
            lang={locale === 'hi' ? 'hi' : undefined}
            className="break-words [overflow-wrap:anywhere] text-sm font-semibold leading-[1.5] text-foreground"
          >
            {locale === 'hi' ? routingHint.nameHi : routingHint.nameEn}
          </p>
          <p className="break-words text-sm font-semibold leading-[1.5] text-primary tabular-nums">
            {fillTemplate(t.map.targetSlaTemplate, { window: slaWindow })}
          </p>
          <p
            lang={locale === 'hi' ? 'hi' : undefined}
            className="break-words [overflow-wrap:anywhere] text-sm font-normal leading-[1.5] text-muted-foreground"
          >
            {locale === 'hi' ? routingHint.scopeHi : routingHint.scopeEn}
          </p>
          <p className="break-words [overflow-wrap:anywhere] text-sm font-normal leading-[1.5] text-muted-foreground">
            {t.map.advisoryRoutingNote}
          </p>
        </div>

        <Button
          asChild
          className="min-h-12 w-full rounded-xl bg-primary text-sm font-semibold leading-[1.5] text-primary-foreground hover:bg-[var(--primary-hover)] md:min-h-10"
        >
          <Link href={`/issues/${encodeURIComponent(properties.id)}`}>
            <span>{t.map.viewTimelineCta}</span>
            <ArrowRightIcon className="size-4" aria-hidden="true" />
          </Link>
        </Button>
      </div>
    </section>
  );
}
