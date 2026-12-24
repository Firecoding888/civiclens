'use client';

import { useGSAP } from '@gsap/react';
import gsap from 'gsap';
import { ArrowDownIcon, ArrowRightIcon, CheckCircle2Icon, MapPinIcon } from 'lucide-react';
import Link from 'next/link';
import { useRef, useState } from 'react';
import type { IssueStatus, LanguageCode, SampleIssue } from '@/core/domain/types';
import { useI18n } from '@/lib/i18n/I18nProvider';
import { cn } from '@/lib/utils';

export interface HeroConvergencePreviewProps {
  issue: SampleIssue | null;
}

const LANGUAGE_BADGE_LABELS: Record<LanguageCode, string> = {
  en: 'EN',
  hi: 'हिं · HI',
  hinglish: 'Hinglish',
};

const STATUS_BADGE_STYLES: Record<IssueStatus, string> = {
  resolved: 'border-[var(--mint-border)] bg-[var(--mint)] text-[var(--mint-ink)]',
  in_progress: 'border-primary/20 bg-[var(--status-progress-bg)] text-[var(--status-progress-ink)]',
  needs_review: 'border-amber-200 bg-[var(--status-review-bg)] text-[var(--status-review-ink)]',
  reopened:
    'border-[var(--civic-orange-border)] bg-[var(--civic-orange-surface)] text-[var(--civic-orange)]',
  reported: 'border-border bg-[var(--status-neutral-bg)] text-[var(--status-neutral-ink)]',
};

export function HeroConvergencePreview({ issue }: HeroConvergencePreviewProps) {
  const { t, formatNumber } = useI18n();
  const containerRef = useRef<HTMLDivElement>(null);
  const snippets = issue?.snippets ?? [];
  const [activeIndex, setActiveIndex] = useState<number>(0);

  useGSAP(
    () => {
      if (typeof window === 'undefined') return;
      const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      if (prefersReducedMotion) return;

      gsap.to('.convergence-pulse-dot', {
        scale: 1.45,
        opacity: 0.35,
        duration: 1.2,
        repeat: -1,
        yoyo: true,
        ease: 'sine.inOut',
        stagger: 0.25,
      });
    },
    { scope: containerRef },
  );

  if (!issue) {
    return (
      <div className="civic-card p-6">
        <p className="text-[16px] leading-[1.6] text-muted-foreground">{t.samples.emptyBody}</p>
      </div>
    );
  }

  const activeSnippet = snippets[activeIndex] ?? snippets[0];
  const isDefaultHighlight = issue.id === 'dl-rd-001';
  const badgeText = isDefaultHighlight
    ? t.hero.convergenceBadge
    : `${formatNumber(issue.evidenceCount)} → 1`;
  const canonicalTitle = isDefaultHighlight ? t.hero.convergenceTitle : issue.title;
  const canonicalLocation = isDefaultHighlight
    ? t.hero.convergenceLocation
    : `${issue.areaLabel} · ${issue.jurisdiction}`;

  return (
    <div
      ref={containerRef}
      data-testid="hero-convergence-preview"
      className="civic-card flex flex-col gap-5 p-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-[14px] leading-[1.5] font-semibold text-muted-foreground">
          {t.hero.incomingLabel}
        </span>
        <span className="inline-flex items-center gap-2 rounded-full border border-[var(--mint-border)] bg-[var(--mint)] px-3 py-1 text-[14px] leading-[1.5] font-semibold text-[var(--mint-ink)]">
          <span
            aria-hidden="true"
            className="convergence-pulse-dot size-2 shrink-0 rounded-full bg-[var(--mint-ink)]"
          />
          <span className="tabular-nums">{badgeText}</span>
        </span>
      </div>

      <div className="flex flex-col gap-3">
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
                'group relative w-full rounded-xl border p-3.5 text-left transition-colors',
                'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2',
                isActive
                  ? 'border-[var(--mint-border)] bg-[var(--mint)]/45'
                  : 'border-border bg-card hover:border-[var(--mint-border)] hover:bg-muted/40',
              )}
            >
              <div className="mb-1.5 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span
                    className={cn(
                      'inline-flex items-center rounded-full border px-2.5 py-0.5 text-[14px] leading-[1.5] font-semibold',
                      isActive
                        ? 'border-[var(--mint-border)] bg-card text-[var(--mint-ink)]'
                        : 'border-border bg-[var(--status-neutral-bg)] text-[var(--status-neutral-ink)]',
                    )}
                  >
                    {LANGUAGE_BADGE_LABELS[snippet.language]}
                  </span>
                  <span className="text-[14px] leading-[1.5] font-semibold text-foreground">
                    {snippet.authorLabel}
                  </span>
                </div>
                <span className="tabular-nums text-[14px] leading-[1.5] text-muted-foreground">
                  {snippet.submittedAgoLabel}
                </span>
              </div>
              <p
                lang={snippet.language === 'hi' ? 'hi' : undefined}
                className="text-[16px] leading-[1.5] text-foreground"
              >
                {snippet.text}
              </p>
            </button>
          );
        })}
      </div>

      <div className="flex flex-col items-center gap-1" aria-hidden="true">
        <div className="grid w-full grid-cols-3 items-center px-8">
          {snippets.slice(0, 3).map((snippet, index) => (
            <div key={snippet.id} className="flex flex-col items-center">
              <span
                className={cn(
                  'h-4 w-px transition-colors',
                  index === activeIndex ? 'bg-[var(--mint-ink)]' : 'bg-border',
                )}
              />
            </div>
          ))}
        </div>
        <div className="flex w-full items-center gap-3">
          <div className="h-px flex-1 bg-[var(--mint-border)]" />
          <span className="inline-flex size-8 items-center justify-center rounded-full border border-[var(--mint-border)] bg-[var(--mint)] text-[var(--mint-ink)]">
            <ArrowDownIcon className="size-4" />
          </span>
          <div className="h-px flex-1 bg-[var(--mint-border)]" />
        </div>
      </div>

      <div className="rounded-2xl border border-[var(--mint-border)] bg-[var(--mint)] p-4 md:p-5">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 text-[14px] leading-[1.5] font-semibold text-[var(--mint-ink)]">
            <CheckCircle2Icon aria-hidden="true" className="size-4 shrink-0" />
            <span>{t.hero.canonicalLabel}</span>
          </span>
          {activeSnippet && (
            <span className="inline-flex items-center rounded-full border border-[var(--mint-border)] bg-card px-2.5 py-0.5 text-[14px] leading-[1.5] font-semibold text-[var(--mint-ink)]">
              {LANGUAGE_BADGE_LABELS[activeSnippet.language]} · {activeSnippet.authorLabel}
            </span>
          )}
        </div>

        <h2 className="font-display text-[24px] leading-[1.3] font-semibold text-foreground">
          {canonicalTitle}
        </h2>

        <p className="mt-1.5 inline-flex items-center gap-1.5 text-[14px] leading-[1.5] font-semibold text-muted-foreground">
          <MapPinIcon aria-hidden="true" className="size-4 shrink-0 text-[var(--mint-ink)]" />
          <span>{canonicalLocation}</span>
        </p>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center rounded-full border border-border bg-card px-3 py-1 text-[14px] leading-[1.5] font-semibold text-foreground">
              {t.categories[issue.category]}
            </span>
            <span
              className={cn(
                'inline-flex items-center rounded-full border px-3 py-1 text-[14px] leading-[1.5] font-semibold',
                STATUS_BADGE_STYLES[issue.status],
              )}
            >
              {t.statuses[issue.status]}
            </span>
          </div>

          <Link
            href={`/issues/${issue.id}`}
            className="inline-flex min-h-12 md:min-h-9 items-center gap-1.5 rounded-xl px-2 text-[14px] leading-[1.5] font-semibold text-foreground underline-offset-4 transition-colors hover:text-[var(--mint-ink)] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
          >
            <span>{t.hero.inspectTimeline}</span>
            <ArrowRightIcon aria-hidden="true" className="size-4 shrink-0" />
          </Link>
        </div>
      </div>
    </div>
  );
}
