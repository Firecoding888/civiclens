'use client';

import { ArrowDownIcon, ArrowRightIcon, CheckCircle2Icon, MapPinIcon } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import type { IssueCategory, LanguageCode, SampleIssue } from '@/core/domain/types';
import { ISSUE_STATUS_BADGE_STYLES } from '@/lib/civic-styles';
import { useI18n } from '@/lib/i18n/I18nProvider';
import { cn } from '@/lib/utils';

export interface HeroConvergencePreviewProps {
  issue: SampleIssue | null;
}

const LANGUAGE_BADGE_LABELS: Record<LanguageCode, string> = {
  en: 'EN',
  hi: 'हिं',
  hinglish: 'Hinglish',
};

const CATEGORY_PREVIEW_ASSETS: Record<IssueCategory, string> = {
  pothole: '/seed-evidence/pothole-preview.svg',
  drainage: '/seed-evidence/drainage-preview.svg',
  garbage: '/seed-evidence/garbage-preview.svg',
  streetlight: '/seed-evidence/streetlight-preview.svg',
  water_leakage: '/seed-evidence/water-leak-preview.svg',
};

const CURVE_PATHS = [
  'M 0 56 C 30 56, 26 172, 54 172',
  'M 0 172 C 20 172, 34 172, 54 172',
  'M 0 288 C 30 288, 26 172, 54 172',
] as const;

export function HeroConvergencePreview({ issue }: HeroConvergencePreviewProps) {
  const { t, formatNumber } = useI18n();
  const snippets = (issue?.snippets ?? []).slice(0, 3);
  const [activeIndex, setActiveIndex] = useState<number>(0);

  if (!issue) {
    return (
      <div className="rounded-2xl border border-border bg-card/90 p-6 shadow-[var(--shadow-card)] backdrop-blur-sm">
        <p className="text-[16px] leading-[1.6] text-muted-foreground">{t.samples.emptyBody}</p>
      </div>
    );
  }

  const isDefaultHighlight = issue.id === 'dl-rd-001';
  const badgeText = isDefaultHighlight
    ? t.hero.convergenceBadge
    : `${formatNumber(issue.evidenceCount)} → 1`;
  const canonicalTitle = isDefaultHighlight ? t.hero.convergenceTitle : issue.title;
  const canonicalLocation = isDefaultHighlight
    ? t.hero.convergenceLocation
    : `${issue.areaLabel} · ${issue.jurisdiction}`;
  const previewAsset = CATEGORY_PREVIEW_ASSETS[issue.category];
  const activeSnippet = snippets[activeIndex] ?? snippets[0];

  return (
    <div
      data-testid="hero-convergence-preview"
      className="relative w-full"
    >
      {/* Top context pill row */}
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <span className="text-[14px] leading-[1.5] font-semibold text-muted-foreground">
          {t.hero.incomingLabel}
        </span>
        <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--mint-border)] bg-card/95 px-3 py-1 text-[14px] leading-[1.5] font-semibold text-[var(--mint-ink)] shadow-[var(--shadow-card)] backdrop-blur-sm">
          <span
            aria-hidden="true"
            className="size-2 shrink-0 rounded-full bg-[var(--mint-ink)]"
          />
          <span className="tabular-nums">{badgeText}</span>
        </span>
      </div>

      {/* True left-to-right 3->1 Bezier convergence diagram on lg+, stacked on mobile */}
      <div className="grid grid-cols-1 items-center gap-3 lg:grid-cols-[minmax(0,1fr)_56px_minmax(0,1.06fr)] lg:gap-0">
        {/* Left: 3 incoming report mini-cards with real evidence thumbnails */}
        <div className="flex min-w-0 flex-col gap-3">
          {snippets.map((snippet, index) => {
            const isActive = index === activeIndex;
            return (
              <button
                key={snippet.id}
                type="button"
                onClick={() => setActiveIndex(index)}
                onMouseEnter={() => setActiveIndex(index)}
                aria-pressed={isActive}
                className={cn(
                  'group flex min-w-0 items-center gap-3 rounded-2xl border bg-card/95 p-3 text-left backdrop-blur-sm transition-[border-color,box-shadow,transform] duration-200',
                  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2',
                  isActive
                    ? 'border-[var(--mint-ink)]/45 shadow-[var(--shadow-card-hover)] motion-safe:lg:-translate-y-0.5'
                    : 'border-border shadow-[var(--shadow-card)] hover:border-[var(--mint-border)] hover:shadow-[var(--shadow-card-hover)]',
                )}
              >
                <div className="aspect-[16/10] w-20 shrink-0 overflow-hidden rounded-xl border border-border/80 bg-muted/40">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={previewAsset}
                    alt=""
                    aria-hidden="true"
                    className="h-full w-full object-cover"
                  />
                </div>
                <div className="min-w-0 flex-1 space-y-1">
                  <p
                    lang={snippet.language === 'hi' ? 'hi' : undefined}
                    className="line-clamp-2 text-[14px] leading-[1.45] font-semibold text-foreground break-words"
                  >
                    {snippet.text}
                  </p>
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[14px] leading-[1.35] text-muted-foreground">
                    <span
                      className={cn(
                        'font-semibold',
                        isActive ? 'text-[var(--mint-ink)]' : 'text-foreground/75',
                      )}
                    >
                      {LANGUAGE_BADGE_LABELS[snippet.language]}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">{snippet.submittedAgoLabel}</span>
                  </div>
                </div>
              </button>
            );
          })}
        </div>

        {/* Center: Smooth cubic Bezier connector arrows (desktop lg+) */}
        <div
          aria-hidden="true"
          className="hidden h-[344px] w-14 items-center justify-center lg:flex"
        >
          <svg
            viewBox="0 0 56 344"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            className="h-full w-full overflow-visible"
          >
            {CURVE_PATHS.map((d, index) => {
              const isActive = index === activeIndex;
              return (
                <path
                  key={d}
                  d={d}
                  stroke={isActive ? '#115E48' : '#CBD5E1'}
                  strokeWidth={isActive ? 2.5 : 1.75}
                  strokeLinecap="round"
                  className="transition-[stroke,stroke-width] duration-200"
                />
              );
            })}
            {/* Start anchor dots */}
            {[56, 172, 288].map((cy, index) => {
              const isActive = index === activeIndex;
              return (
                <circle
                  key={cy}
                  cx="0"
                  cy={cy}
                  r={isActive ? 4.5 : 3.5}
                  fill={isActive ? '#115E48' : '#FFFFFF'}
                  stroke={isActive ? '#115E48' : '#94A3B8'}
                  strokeWidth="1.75"
                  className="transition-[fill,stroke] duration-200"
                />
              );
            })}
            {/* Convergence arrowhead entering canonical card */}
            <path
              d="M46 165 L54 172 L46 179"
              stroke="#115E48"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </div>

        {/* Mobile vertical funnel indicator (< lg) */}
        <div
          aria-hidden="true"
          className="flex items-center justify-center gap-3 py-1 lg:hidden"
        >
          <div className="h-px flex-1 bg-[var(--mint-border)]" />
          <span className="inline-flex size-8 items-center justify-center rounded-full border border-[var(--mint-border)] bg-[var(--mint)] text-[var(--mint-ink)] shadow-[var(--shadow-card)]">
            <ArrowDownIcon className="size-4" />
          </span>
          <div className="h-px flex-1 bg-[var(--mint-border)]" />
        </div>

        {/* Right: Hero-focal Canonical Issue mint card */}
        <article className="flex min-w-0 flex-col gap-3.5 rounded-2xl border border-[var(--mint-border)] bg-gradient-to-b from-[var(--mint)] to-[#F4FBF8] p-4 shadow-[var(--shadow-elevated)] sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--mint-ink)] px-3 py-1 text-[14px] leading-[1.3] font-semibold text-card">
              <CheckCircle2Icon aria-hidden="true" className="size-4 shrink-0" />
              <span>{t.hero.canonicalLabel}</span>
            </span>
            {activeSnippet && (
              <span className="text-[14px] leading-[1.4] font-semibold text-[var(--mint-ink)] tabular-nums">
                {LANGUAGE_BADGE_LABELS[activeSnippet.language]}
              </span>
            )}
          </div>

          <div className="aspect-[16/10] w-full overflow-hidden rounded-xl border border-[var(--mint-border)] bg-card">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={previewAsset}
              alt={canonicalTitle}
              className="h-full w-full object-cover"
            />
          </div>

          <div className="min-w-0 space-y-1.5">
            <h2 className="font-display text-[24px] leading-[1.28] font-semibold text-foreground break-words">
              {canonicalTitle}
            </h2>
            <p className="inline-flex items-center gap-1.5 text-[14px] leading-[1.5] font-semibold text-[var(--mint-ink)]">
              <MapPinIcon aria-hidden="true" className="size-4 shrink-0" />
              <span>{canonicalLocation}</span>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 pt-0.5">
            <span className="inline-flex items-center rounded-full border border-border bg-card px-2.5 py-0.5 text-[14px] leading-[1.5] font-semibold text-foreground">
              {t.categories[issue.category]}
            </span>
            <span
              className={cn(
                'inline-flex items-center rounded-full border px-2.5 py-0.5 text-[14px] leading-[1.5] font-semibold',
                ISSUE_STATUS_BADGE_STYLES[issue.status],
              )}
            >
              {t.statuses[issue.status]}
            </span>
          </div>

          <Link
            href={`/issues/${issue.id}`}
            className="mt-1 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-foreground px-4 text-[14px] leading-[1.5] font-semibold text-card transition-[background-color,transform] hover:bg-foreground/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 motion-safe:active:scale-[0.99]"
          >
            <span>{t.hero.inspectTimeline}</span>
            <ArrowRightIcon aria-hidden="true" className="size-4 shrink-0" />
          </Link>
        </article>
      </div>
    </div>
  );
}
