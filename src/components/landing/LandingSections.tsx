'use client';

import { useGSAP } from '@gsap/react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import {
  ArrowRightIcon,
  CheckCircle2Icon,
  LayersIcon,
  MapPinIcon,
  MessageSquareTextIcon,
} from 'lucide-react';
import Link from 'next/link';
import { useRef } from 'react';
import { Button } from '@/components/ui/button';
import type { ImpactStats, SampleIssue } from '@/core/domain/types';
import { ISSUE_STATUS_BADGE_STYLES } from '@/lib/civic-styles';
import { useI18n } from '@/lib/i18n/I18nProvider';
import { cn } from '@/lib/utils';
import { HeroConvergencePreview } from './HeroConvergencePreview';
import { ImpactKpiBand } from './ImpactKpiBand';

gsap.registerPlugin(ScrollTrigger);

export interface LandingSectionsProps {
  stats: ImpactStats | null;
  convergenceIssue: SampleIssue | null;
  sampleIssues: SampleIssue[];
  impactError?: string;
}

export function LandingSections({
  stats,
  convergenceIssue,
  sampleIssues,
  impactError,
}: LandingSectionsProps) {
  const { t, formatNumber } = useI18n();
  const rootRef = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      if (typeof window === 'undefined') return;
      const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      if (prefersReducedMotion) return;

      const stepCards = rootRef.current?.querySelectorAll('.landing-step-card');
      if (stepCards && stepCards.length > 0) {
        gsap.fromTo(
          stepCards,
          { opacity: 0, y: 16 },
          {
            opacity: 1,
            y: 0,
            duration: 0.6,
            stagger: 0.1,
            ease: 'power2.out',
            clearProps: 'transform,opacity',
            scrollTrigger: {
              trigger: '.landing-steps-grid',
              start: 'top 85%',
              once: true,
            },
          },
        );
      }

      const sampleCards = rootRef.current?.querySelectorAll('.landing-sample-card');
      if (sampleCards && sampleCards.length > 0) {
        gsap.fromTo(
          sampleCards,
          { opacity: 0, y: 16 },
          {
            opacity: 1,
            y: 0,
            duration: 0.6,
            stagger: 0.1,
            ease: 'power2.out',
            clearProps: 'transform,opacity',
            scrollTrigger: {
              trigger: '.landing-samples-grid',
              start: 'top 85%',
              once: true,
            },
          },
        );
      }
    },
    { scope: rootRef },
  );

  const steps = [
    {
      num: '1',
      title: t.steps.step1Title,
      description: t.steps.step1Description,
      icon: MessageSquareTextIcon,
    },
    {
      num: '2',
      title: t.steps.step2Title,
      description: t.steps.step2Description,
      icon: LayersIcon,
    },
    {
      num: '3',
      title: t.steps.step3Title,
      description: t.steps.step3Description,
      icon: CheckCircle2Icon,
    },
  ];

  return (
    <div ref={rootRef} className="w-full">
      {/* Section 1: Split Hero */}
      <section className="civic-hero-backdrop relative overflow-x-clip border-b border-border/60">
        <div className="mx-auto max-w-7xl px-4 py-12 md:px-6 md:py-16 lg:px-8 lg:py-20">
          <div className="grid grid-cols-1 items-center gap-8 lg:grid-cols-12 lg:gap-12">
            <div className="min-w-0 space-y-6 lg:col-span-6">
              <span className="inline-flex w-fit max-w-full items-center gap-2 rounded-full border border-[var(--mint-border)] bg-[var(--mint)]/90 px-3.5 py-1 text-[14px] leading-[1.5] font-semibold text-[var(--mint-ink)] shadow-[var(--shadow-card)]">
                <span
                  aria-hidden="true"
                  className="size-2 shrink-0 rounded-full bg-[var(--mint-ink)]"
                />
                <span className="break-words">{t.hero.eyebrow}</span>
              </span>
              <h1 className="font-display text-[36px] leading-[1.2] font-semibold tracking-tight text-foreground break-words lg:text-[42px]">
                {t.hero.h1}
              </h1>
              <p className="max-w-xl text-[16px] leading-[1.6] text-muted-foreground">
                {t.hero.subtitle}
              </p>
              <div className="flex flex-wrap items-center gap-3 pt-2">
                <Button
                  asChild
                  className="min-h-12 md:min-h-11 rounded-xl bg-primary px-6 text-[14px] leading-[1.5] font-semibold text-primary-foreground transition-[background-color,box-shadow,transform] hover:bg-primary-hover hover:shadow-[var(--shadow-card)] motion-safe:active:scale-[0.99]"
                >
                  <Link href="/map">
                    <span>{t.hero.primaryCta}</span>
                    <ArrowRightIcon aria-hidden="true" className="ml-2 size-4" />
                  </Link>
                </Button>
                <Button
                  asChild
                  variant="outline"
                  className="min-h-12 md:min-h-11 rounded-xl bg-card/90 px-6 text-[14px] leading-[1.5] font-semibold text-foreground transition-[background-color,border-color,box-shadow] hover:bg-card hover:shadow-[var(--shadow-card)]"
                >
                  <Link href="/sign-in">{t.hero.secondaryCta}</Link>
                </Button>
              </div>
            </div>

            <div className="min-w-0 lg:col-span-6">
              <HeroConvergencePreview issue={convergenceIssue} />
            </div>
          </div>
        </div>
      </section>

      {/* Section 2: Live Impact KPI Band */}
      <ImpactKpiBand stats={stats} errorMessage={impactError} />

      {/* Section 3: How Evidence-to-Accountability Works */}
      <section
        aria-labelledby="how-it-works-heading"
        className="mx-auto max-w-7xl px-4 py-12 md:px-6 lg:px-8 lg:py-16"
      >
        <div className="mb-8 max-w-2xl space-y-2">
          <h2
            id="how-it-works-heading"
            className="font-display text-[24px] leading-[1.3] font-semibold text-foreground"
          >
            {t.steps.heading}
          </h2>
          <p className="text-[16px] leading-[1.6] text-muted-foreground">{t.steps.subheading}</p>
        </div>

        <div className="landing-steps-grid grid grid-cols-1 gap-6 md:grid-cols-3">
          {steps.map((step) => {
            const Icon = step.icon;
            return (
              <article key={step.num} className="landing-step-card civic-card flex h-full flex-col gap-4 p-6 transition-[border-color,box-shadow] hover:border-[var(--mint-border)]">
                <div className="flex items-center justify-between gap-3">
                  <span className="inline-flex size-10 items-center justify-center rounded-full border border-[var(--mint-border)] bg-[var(--mint)] text-[14px] leading-[1.5] font-semibold tabular-nums text-[var(--mint-ink)]">
                    {formatNumber(Number(step.num))}
                  </span>
                  <Icon aria-hidden="true" className="size-5 text-muted-foreground" />
                </div>
                <h3 className="font-display text-[24px] leading-[1.3] font-semibold text-foreground">
                  {step.title}
                </h3>
                <p className="text-[16px] leading-[1.6] text-muted-foreground">
                  {step.description}
                </p>
              </article>
            );
          })}
        </div>
      </section>

      {/* Section 4: Sample Delhi NCR Issue Preview Cards */}
      <section
        aria-labelledby="sample-issues-heading"
        className="border-t border-border bg-card/60"
      >
        <div className="mx-auto max-w-7xl px-4 py-12 md:px-6 lg:px-8 lg:py-16">
          <div className="mb-8 max-w-2xl space-y-2">
            <h2
              id="sample-issues-heading"
              className="font-display text-[24px] leading-[1.3] font-semibold text-foreground"
            >
              {t.samples.heading}
            </h2>
            <p className="text-[16px] leading-[1.6] text-muted-foreground">
              {t.samples.subheading}
            </p>
          </div>

          {sampleIssues.length === 0 ? (
            <div className="civic-card p-8 text-center">
              <h3 className="font-display text-[24px] leading-[1.3] font-semibold text-foreground">
                {t.samples.emptyHeading}
              </h3>
              <p className="mx-auto mt-2 max-w-xl text-[16px] leading-[1.6] text-muted-foreground">
                {t.samples.emptyBody}
              </p>
              <div className="mt-6 flex justify-center">
                <Button
                  asChild
                  variant="outline"
                  className="min-h-12 md:min-h-11 rounded-xl px-6 text-[14px] leading-[1.5] font-semibold"
                >
                  <Link href="/design-system">{t.previews.openDesignSystem}</Link>
                </Button>
              </div>
            </div>
          ) : (
            <div className="landing-samples-grid grid grid-cols-1 gap-6 md:grid-cols-3">
              {sampleIssues.map((issue) => (
                <article
                  key={issue.id}
                  className="landing-sample-card civic-card flex h-full flex-col gap-5 p-6 transition-[border-color,box-shadow,transform] hover:border-primary/25 motion-safe:hover:-translate-y-0.5"
                >
                  <div className="space-y-4">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="inline-flex items-center rounded-full border border-border bg-muted/60 px-3 py-1 text-[14px] leading-[1.5] font-semibold text-muted-foreground">
                        {t.categories[issue.category]}
                      </span>
                      <span
                        className={cn(
                          'inline-flex items-center rounded-full border px-3 py-1 text-[14px] leading-[1.5] font-semibold',
                          ISSUE_STATUS_BADGE_STYLES[issue.status],
                        )}
                      >
                        {t.statuses[issue.status]}
                      </span>
                    </div>

                    <h3
                      lang={issue.language === 'hi' ? 'hi' : undefined}
                      className={cn(
                        'font-display text-[24px] font-semibold text-foreground',
                        issue.language === 'hi' ? 'leading-[1.5]' : 'leading-[1.3]',
                      )}
                    >
                      {issue.title}
                    </h3>

                    <div className="flex flex-wrap items-center gap-2">
                      <span className="inline-flex items-center gap-1.5 text-[14px] leading-[1.5] font-semibold text-muted-foreground">
                        <MapPinIcon aria-hidden="true" className="size-4 shrink-0" />
                        <span>{issue.areaLabel}</span>
                      </span>
                      <span className="inline-flex items-center rounded-full border border-border bg-muted/50 px-2.5 py-0.5 text-[14px] leading-[1.5] font-semibold text-muted-foreground">
                        {issue.jurisdiction}
                      </span>
                    </div>
                  </div>

                  <div className="mt-auto space-y-4 border-t border-border pt-4">
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <p className="text-[14px] leading-[1.5] font-semibold text-muted-foreground">
                          {t.samples.evidenceLabel}
                        </p>
                        <p className="tabular-nums text-[24px] leading-[1.3] font-semibold text-foreground">
                          {formatNumber(issue.evidenceCount)}
                        </p>
                      </div>
                      <div>
                        <p className="text-[14px] leading-[1.5] font-semibold text-muted-foreground">
                          {t.samples.confirmLabel}
                        </p>
                        <p className="tabular-nums text-[24px] leading-[1.3] font-semibold text-[var(--mint-ink)]">
                          {formatNumber(issue.confirmCount)}
                        </p>
                      </div>
                    </div>

                    <Link
                      href={`/issues/${issue.id}`}
                      className="inline-flex min-h-12 md:min-h-9 w-full items-center justify-between rounded-xl border border-border bg-background px-4 text-[14px] leading-[1.5] font-semibold text-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
                    >
                      <span>{t.samples.viewTimeline}</span>
                      <ArrowRightIcon aria-hidden="true" className="size-4 shrink-0" />
                    </Link>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
