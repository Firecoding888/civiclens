'use client';

import { useGSAP } from '@gsap/react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { AlertCircleIcon, RefreshCwIcon } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useEffect, useRef } from 'react';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import type { ImpactStats } from '@/core/domain/types';
import { CALLOUT_BANNER_STYLES } from '@/lib/civic-styles';
import { useI18n } from '@/lib/i18n/I18nProvider';
import { cn } from '@/lib/utils';

gsap.registerPlugin(ScrollTrigger);

export interface ImpactKpiBandProps {
  stats: ImpactStats | null;
  errorMessage?: string;
  loading?: boolean;
}

export function ImpactKpiBand({
  stats,
  errorMessage,
  loading = false,
}: ImpactKpiBandProps) {
  const { locale, t, formatNumber } = useI18n();
  const router = useRouter();
  const containerRef = useRef<HTMLElement>(null);
  const formatNumberRef = useRef(formatNumber);
  const animatedStatsKeyRef = useRef<string | null>(null);

  useEffect(() => {
    formatNumberRef.current = formatNumber;
  }, [formatNumber]);

  const isZeroState =
    stats !== null &&
    !loading &&
    !errorMessage &&
    stats.totalEvidenceReports === 0 &&
    stats.canonicalIssues === 0;

  const statsKey =
    stats && !loading && !errorMessage && !isZeroState
      ? `${stats.canonicalIssues}:${stats.totalEvidenceReports}:${stats.duplicatesConsolidated}:${stats.noiseReductionPercent}:${stats.activeWards}`
      : null;

  useGSAP(
    () => {
      if (!stats || !statsKey || typeof window === 'undefined') return;
      if (animatedStatsKeyRef.current === statsKey) return;

      const prefersReducedMotion =
        typeof window.matchMedia === 'function' &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      if (prefersReducedMotion) return;

      const triggerEl = containerRef.current;
      if (!triggerEl) return;

      const nodes = triggerEl.querySelectorAll<HTMLElement>('[data-kpi-target]');
      if (nodes.length === 0) return;

      // Never overwrite authoritative SSR/React KPI values with 0 on mount.
      // Only start the count-up once the band actually enters the viewport.
      ScrollTrigger.create({
        trigger: triggerEl,
        start: 'top 88%',
        once: true,
        onEnter: () => {
          if (animatedStatsKeyRef.current === statsKey) return;
          animatedStatsKeyRef.current = statsKey;

          nodes.forEach((node) => {
            const target = Number(node.dataset.kpiTarget ?? '0');
            const suffix = node.dataset.kpiSuffix ?? '';
            if (!Number.isFinite(target) || target <= 0) {
              node.textContent = `${formatNumberRef.current(0)}${suffix}`;
              return;
            }

            const counter = { value: 0 };
            gsap.to(counter, {
              value: target,
              duration: 0.9,
              ease: 'power2.out',
              onUpdate: () => {
                node.textContent = `${formatNumberRef.current(Math.round(counter.value))}${suffix}`;
              },
              onComplete: () => {
                node.textContent = `${formatNumberRef.current(target)}${suffix}`;
              },
            });
          });
        },
      });
    },
    { scope: containerRef, dependencies: [statsKey] },
  );

  const items = stats
    ? [
        {
          key: 'canonicalIssues',
          value: stats.canonicalIssues,
          suffix: '',
          label: t.impact.canonicalIssues,
        },
        {
          key: 'totalEvidenceReports',
          value: stats.totalEvidenceReports,
          suffix: '',
          label: t.impact.totalEvidenceReports,
        },
        {
          key: 'noiseReductionPercent',
          value: stats.noiseReductionPercent,
          suffix: '%',
          label: t.impact.noiseReduction,
        },
        {
          key: 'activeWards',
          value: stats.activeWards,
          suffix: '',
          label: t.impact.activeWards,
        },
      ]
    : [];

  const canonicalPercent =
    stats && stats.totalEvidenceReports > 0
      ? Math.max(
          6,
          Math.min(
            100,
            Math.round((stats.canonicalIssues / stats.totalEvidenceReports) * 100),
          ),
        )
      : 0;
  const duplicatesPercent =
    stats && stats.totalEvidenceReports > 0
      ? Math.max(0, 100 - canonicalPercent)
      : 0;

  return (
    <section
      ref={containerRef}
      aria-labelledby="impact-kpi-heading"
      className="border-y border-[var(--mint-border)] bg-[var(--mint)]"
    >
      <div className="mx-auto max-w-7xl px-4 py-12 md:px-6 lg:px-8 lg:py-16">
        <div className="mb-8 max-w-2xl space-y-2">
          <h2
            id="impact-kpi-heading"
            className="font-display text-[24px] leading-[1.3] font-semibold text-foreground"
          >
            {t.impact.heading}
          </h2>
          <p className="text-[16px] leading-[1.6] text-muted-foreground">
            {t.impact.subheading}
          </p>
        </div>

        {loading ? (
          <div
            role="status"
            aria-busy="true"
            aria-label={t.impact.heading}
            className="space-y-6"
          >
            <Skeleton className="h-20 w-full rounded-2xl bg-card/80" />
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {Array.from({ length: 4 }).map((_, index) => (
                <div
                  key={index}
                  className="space-y-3 rounded-2xl border border-[var(--mint-border)] bg-card p-6"
                >
                  <Skeleton className="h-9 w-24 rounded-xl" />
                  <Skeleton className="h-4 w-36 rounded-lg" />
                </div>
              ))}
            </div>
          </div>
        ) : errorMessage || !stats ? (
          <div
            role="alert"
            className={cn(
              'flex flex-col gap-4 rounded-2xl border p-6 sm:flex-row sm:items-center sm:justify-between',
              CALLOUT_BANNER_STYLES.error,
            )}
          >
            <div className="flex items-start gap-3">
              <AlertCircleIcon
                aria-hidden="true"
                className="mt-0.5 size-5 shrink-0 text-destructive"
              />
              <p className="text-[16px] leading-[1.6] text-destructive">
                {t.impact.errorMessage}
              </p>
            </div>
            <Button
              type="button"
              variant="outline"
              onClick={() => router.refresh()}
              className="min-h-12 shrink-0 gap-2 rounded-xl border-[var(--status-error-border)] bg-card px-5 text-[14px] leading-[1.5] font-semibold text-destructive hover:bg-card/80"
            >
              <RefreshCwIcon aria-hidden="true" className="size-4" />
              <span>{t.impact.retryCta}</span>
            </Button>
          </div>
        ) : isZeroState ? (
          <div
            data-testid="impact-empty-state"
            className="rounded-2xl border border-dashed border-[var(--mint-border)] bg-card/85 p-8 text-center"
          >
            <p
              lang={locale === 'hi' ? 'hi' : undefined}
              className="font-display text-[24px] leading-[1.3] font-semibold text-foreground"
            >
              {t.samples.emptyHeading}
            </p>
            <p
              lang={locale === 'hi' ? 'hi' : undefined}
              className="mx-auto mt-2 max-w-xl text-[16px] leading-[1.6] text-muted-foreground"
            >
              {t.samples.emptyBody}
            </p>
          </div>
        ) : (
          <div className="space-y-6">
            {/* Live consolidation ratio bar (same authoritative stats source as KPI cards) */}
            {stats.totalEvidenceReports > 0 && (
              <div className="rounded-2xl border border-[var(--mint-border)] bg-card/90 p-5 shadow-[var(--shadow-card)]">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-[14px] leading-[1.5]">
                  <span className="inline-flex items-center gap-2 font-semibold text-foreground">
                    <span
                      className="size-2.5 rounded-full bg-[var(--mint-ink)]"
                      aria-hidden="true"
                    />
                    <span className="tabular-nums">
                      {formatNumber(stats.canonicalIssues)} {t.impact.canonicalIssues}
                    </span>
                  </span>
                  <span className="inline-flex items-center gap-2 font-semibold text-[var(--status-progress-ink)]">
                    <span
                      className="size-2.5 rounded-full bg-primary"
                      aria-hidden="true"
                    />
                    <span className="tabular-nums">
                      {formatNumber(stats.duplicatesConsolidated)} {t.impact.noiseReduction} (
                      {`${formatNumber(stats.noiseReductionPercent)}%`})
                    </span>
                  </span>
                </div>
                <div
                  role="img"
                  aria-label={`${stats.canonicalIssues} canonical issues vs ${stats.duplicatesConsolidated} duplicates consolidated`}
                  className="flex h-3.5 w-full overflow-hidden rounded-full bg-muted"
                >
                  <div
                    className="h-full bg-[var(--mint-ink)] transition-[width] duration-500"
                    style={{ width: `${canonicalPercent}%` }}
                  />
                  <div
                    className="h-full bg-primary/80 transition-[width] duration-500"
                    style={{ width: `${duplicatesPercent}%` }}
                  />
                </div>
              </div>
            )}

            <dl className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {items.map((item) => (
                <div
                  key={item.key}
                  className="rounded-2xl border border-[var(--mint-border)] bg-card p-6 shadow-[var(--shadow-card)] transition-[border-color,box-shadow] hover:border-[var(--mint-ink)]/30 hover:shadow-[var(--shadow-card-hover)]"
                >
                  <dd
                    data-testid={`impact-kpi-${item.key}`}
                    data-kpi-target={item.value}
                    data-kpi-suffix={item.suffix}
                    className="font-display text-[36px] leading-[1.2] font-semibold tabular-nums text-[var(--mint-ink)]"
                  >
                    {`${formatNumber(item.value)}${item.suffix}`}
                  </dd>
                  <dt className="mt-2 text-[14px] leading-[1.5] font-semibold text-muted-foreground">
                    {item.label}
                  </dt>
                </div>
              ))}
            </dl>
          </div>
        )}
      </div>
    </section>
  );
}
