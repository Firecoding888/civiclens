'use client';

import { useGSAP } from '@gsap/react';
import gsap from 'gsap';
import {
  ActivityIcon,
  ArrowRightIcon,
  ArrowUpDownIcon,
  CheckCircle2Icon,
  ClockIcon,
  FileTextIcon,
  FilterXIcon,
  Link2Icon,
  MapPinIcon,
  PlusCircleIcon,
  SearchIcon,
  SparklesIcon,
} from 'lucide-react';
import Link from 'next/link';
import { useMemo, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import type { UserRole } from '@/core/domain/auth';
import {
  filterAndSortResidentIssues,
  type ResidentDashboardDTO,
  type ResidentIssueRow,
  type ResidentIssueSortKey,
} from '@/core/domain/resident-dashboard';
import {
  IssueCategorySchema,
  IssueStatusSchema,
  JurisdictionSchema,
  type IssueCategory,
  type IssueStatus,
  type Jurisdiction,
} from '@/core/domain/types';
import { ISSUE_STATUS_BADGE_STYLES } from '@/lib/civic-styles';
import { formatIstDateTime, hasDevanagari } from '@/lib/format-ist';
import { useI18n } from '@/lib/i18n/I18nProvider';
import { cn } from '@/lib/utils';

export interface ResidentDashboardClientProps {
  data: ResidentDashboardDTO;
  userDisplayName: string;
  role: UserRole;
}

type DashboardTab = 'my_reports' | 'followed';

const ALL_CATEGORIES = IssueCategorySchema.options;
const ALL_STATUSES = IssueStatusSchema.options;
const ALL_JURISDICTIONS = JurisdictionSchema.options;

function isIssueStatus(value: string | null): value is IssueStatus {
  if (!value) return false;
  return (ALL_STATUSES as readonly string[]).includes(value);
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

export function ResidentDashboardClient({
  data,
  userDisplayName,
  role,
}: ResidentDashboardClientProps) {
  const { locale, t, formatNumber } = useI18n();
  const rootRef = useRef<HTMLDivElement>(null);

  const [activeTab, setActiveTab] = useState<DashboardTab>('my_reports');
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<'all' | IssueCategory>('all');
  const [status, setStatus] = useState<'all' | IssueStatus>('all');
  const [jurisdiction, setJurisdiction] = useState<'all' | Jurisdiction>('all');
  const [sortBy, setSortBy] = useState<ResidentIssueSortKey>('updated_desc');

  useGSAP(
    () => {
      if (typeof window === 'undefined') return;
      const prefersReducedMotion =
        typeof window.matchMedia === 'function' &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      if (prefersReducedMotion) return;

      const items = rootRef.current?.querySelectorAll('.dashboard-entrance');
      if (!items || items.length === 0) return;

      gsap.fromTo(
        items,
        { opacity: 0, y: 12 },
        {
          opacity: 1,
          y: 0,
          duration: 0.45,
          stagger: 0.06,
          ease: 'power2.out',
          clearProps: 'transform,opacity',
        },
      );
    },
    { scope: rootRef },
  );

  const activeSourceRows =
    activeTab === 'my_reports' ? data.myReports : data.followedIssues;

  const filteredRows = useMemo(
    () =>
      filterAndSortResidentIssues(activeSourceRows, {
        query,
        category,
        status,
        jurisdiction,
        sortBy,
      }),
    [activeSourceRows, query, category, status, jurisdiction, sortBy],
  );

  const hasActiveFilters =
    query.trim().length > 0 ||
    category !== 'all' ||
    status !== 'all' ||
    jurisdiction !== 'all' ||
    sortBy !== 'updated_desc';

  const resetFilters = () => {
    setQuery('');
    setCategory('all');
    setStatus('all');
    setJurisdiction('all');
    setSortBy('updated_desc');
  };

  const toggleUpdatedSort = () => {
    setSortBy((prev) =>
      prev === 'updated_desc' ? 'updated_asc' : 'updated_desc',
    );
  };

  const kpiCards = [
    {
      key: 'submitted',
      label: t.dashboard.kpis.submitted,
      hint: t.dashboard.kpis.submittedHint,
      value: data.kpis.submitted,
      icon: FileTextIcon,
      accentClass: 'text-foreground',
      iconWrapClass: 'bg-[var(--status-neutral-bg)] text-foreground border-border',
    },
    {
      key: 'linkedConfirmed',
      label: t.dashboard.kpis.linkedConfirmed,
      hint: t.dashboard.kpis.linkedConfirmedHint,
      value: data.kpis.linkedConfirmed,
      icon: Link2Icon,
      accentClass: 'text-foreground',
      iconWrapClass:
        'bg-[var(--status-progress-bg)] text-[var(--status-progress-ink)] border-primary/20',
    },
    {
      key: 'inProgress',
      label: t.dashboard.kpis.inProgress,
      hint: t.dashboard.kpis.inProgressHint,
      value: data.kpis.inProgress,
      icon: ClockIcon,
      accentClass: 'text-foreground',
      iconWrapClass:
        'bg-[var(--civic-orange-surface)] text-[var(--civic-orange)] border-[var(--civic-orange-border)]',
    },
    {
      key: 'resolved',
      label: t.dashboard.kpis.resolved,
      hint: t.dashboard.kpis.resolvedHint,
      value: data.kpis.resolved,
      icon: CheckCircle2Icon,
      accentClass: 'text-[var(--mint-ink)]',
      iconWrapClass:
        'bg-[var(--mint)] text-[var(--mint-ink)] border-[var(--mint-border)]',
    },
  ];

  const impactMetrics = [
    {
      key: 'canonical',
      label: t.dashboard.impact.canonicalIssuesLabel,
      value: formatNumber(data.impact.canonicalIssuesLinked),
    },
    {
      key: 'evidence',
      label: t.dashboard.impact.clusterEvidenceLabel,
      value: formatNumber(data.impact.totalClusterEvidence),
    },
    {
      key: 'duplicates',
      label: t.dashboard.impact.duplicatesConsolidatedLabel,
      value: formatNumber(data.impact.duplicateReportsConsolidated),
    },
    {
      key: 'reduction',
      label: t.dashboard.impact.noiseReductionLabel,
      value: `${formatNumber(data.impact.clusterNoiseReductionPercent)}%`,
    },
  ];

  const welcomeTitle = fillTemplate(t.dashboard.welcomeHeadingTemplate, {
    name: userDisplayName,
  });
  const welcomeTitleIsHi = locale === 'hi' || hasDevanagari(welcomeTitle);

  const renderTablePanel = (tab: DashboardTab, rows: ResidentIssueRow[]) => {
    const sourceRows =
      tab === 'my_reports' ? data.myReports : data.followedIssues;

    if (sourceRows.length === 0) {
      return (
        <div
          data-testid={`empty-state-${tab}`}
          className="flex flex-col items-center justify-center rounded-xl border border-dashed border-border bg-background/60 px-6 py-12 text-center"
        >
          <div className="mb-4 inline-flex size-12 items-center justify-center rounded-full border border-border bg-card text-muted-foreground">
            {tab === 'my_reports' ? (
              <FileTextIcon aria-hidden="true" className="size-5" />
            ) : (
              <MapPinIcon aria-hidden="true" className="size-5" />
            )}
          </div>
          <h3
            lang={locale === 'hi' ? 'hi' : undefined}
            className={cn(
              'font-display text-[24px] font-semibold text-foreground',
              locale === 'hi' ? 'leading-[1.5]' : 'leading-[1.3]',
            )}
          >
            {tab === 'my_reports'
              ? t.dashboard.empty.myReportsHeading
              : t.dashboard.empty.followedHeading}
          </h3>
          <p className="mt-2 max-w-md text-[16px] leading-[1.6] font-normal text-muted-foreground">
            {tab === 'my_reports'
              ? t.dashboard.empty.myReportsBody
              : t.dashboard.empty.followedBody}
          </p>
          <div className="mt-6">
            {tab === 'my_reports' ? (
              <Button
                asChild
                className="min-h-12 sm:min-h-10 rounded-xl bg-primary px-6 text-[14px] leading-[1.5] font-semibold text-primary-foreground hover:bg-primary-hover"
              >
                <Link href="/report">
                  <PlusCircleIcon aria-hidden="true" className="size-4" />
                  <span>{t.dashboard.empty.reportFirstCta}</span>
                </Link>
              </Button>
            ) : (
              <Button
                asChild
                variant="outline"
                className="min-h-12 sm:min-h-10 rounded-xl px-6 text-[14px] leading-[1.5] font-semibold"
              >
                <Link href="/map">
                  <MapPinIcon aria-hidden="true" className="size-4" />
                  <span>{t.dashboard.empty.exploreMapCta}</span>
                </Link>
              </Button>
            )}
          </div>
        </div>
      );
    }

    if (rows.length === 0) {
      return (
        <div
          data-testid={`filtered-empty-${tab}`}
          className="flex flex-col items-center justify-center rounded-xl border border-dashed border-border bg-background/60 px-6 py-12 text-center"
        >
          <div className="mb-4 inline-flex size-12 items-center justify-center rounded-full border border-border bg-card text-muted-foreground">
            <FilterXIcon aria-hidden="true" className="size-5" />
          </div>
          <h3
            lang={locale === 'hi' ? 'hi' : undefined}
            className={cn(
              'font-display text-[24px] font-semibold text-foreground',
              locale === 'hi' ? 'leading-[1.5]' : 'leading-[1.3]',
            )}
          >
            {t.dashboard.empty.filteredHeading}
          </h3>
          <p className="mt-2 max-w-md text-[16px] leading-[1.6] font-normal text-muted-foreground">
            {t.dashboard.empty.filteredBody}
          </p>
          <div className="mt-6">
            <Button
              type="button"
              variant="outline"
              onClick={resetFilters}
              className="min-h-12 sm:min-h-10 rounded-xl px-6 text-[14px] leading-[1.5] font-semibold"
            >
              <FilterXIcon aria-hidden="true" className="size-4" />
              <span>{t.dashboard.filters.resetFilters}</span>
            </Button>
          </div>
        </div>
      );
    }

    return (
      <div
        data-lenis-prevent
        data-testid={`table-scroll-${tab}`}
        className="max-h-[420px] overflow-y-auto overflow-x-auto rounded-xl border border-border bg-card"
      >
        <table data-slot="table" className="w-full caption-bottom text-[14px]">
          <TableHeader className="sticky top-0 z-10 bg-card shadow-[inset_0_-1px_0_0_var(--border)]">
            <TableRow className="hover:bg-card">
              <TableHead className="px-4 py-3 text-[14px] leading-[1.5] font-semibold text-muted-foreground">
                {t.dashboard.columns.issue}
              </TableHead>
              <TableHead className="px-3 py-3 text-[14px] leading-[1.5] font-semibold text-muted-foreground">
                {t.dashboard.columns.category}
              </TableHead>
              <TableHead className="px-3 py-3 text-[14px] leading-[1.5] font-semibold text-muted-foreground">
                <button
                  type="button"
                  onClick={() => setSortBy('status_asc')}
                  className={cn(
                    'inline-flex min-h-11 sm:min-h-8 items-center gap-1 rounded-lg text-[14px] leading-[1.5] font-semibold transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2',
                    sortBy === 'status_asc' && 'text-foreground',
                  )}
                >
                  <span>{t.dashboard.columns.status}</span>
                  <ArrowUpDownIcon aria-hidden="true" className="size-3.5 shrink-0" />
                </button>
              </TableHead>
              <TableHead className="px-3 py-3 text-[14px] leading-[1.5] font-semibold text-muted-foreground">
                <button
                  type="button"
                  onClick={() => setSortBy('severity_desc')}
                  className={cn(
                    'inline-flex min-h-11 sm:min-h-8 items-center gap-1 rounded-lg text-[14px] leading-[1.5] font-semibold transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2',
                    sortBy === 'severity_desc' && 'text-foreground',
                  )}
                >
                  <span>{t.dashboard.columns.severity}</span>
                  <ArrowUpDownIcon aria-hidden="true" className="size-3.5 shrink-0" />
                </button>
              </TableHead>
              <TableHead className="px-3 py-3 text-[14px] leading-[1.5] font-semibold text-muted-foreground">
                <button
                  type="button"
                  onClick={() => setSortBy('evidence_desc')}
                  className={cn(
                    'inline-flex min-h-11 sm:min-h-8 items-center gap-1 rounded-lg text-[14px] leading-[1.5] font-semibold transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2',
                    sortBy === 'evidence_desc' && 'text-foreground',
                  )}
                >
                  <span>{t.dashboard.columns.counts}</span>
                  <ArrowUpDownIcon aria-hidden="true" className="size-3.5 shrink-0" />
                </button>
              </TableHead>
              <TableHead className="px-3 py-3 text-[14px] leading-[1.5] font-semibold text-muted-foreground">
                {t.dashboard.columns.jurisdiction}
              </TableHead>
              <TableHead className="px-3 py-3 text-[14px] leading-[1.5] font-semibold text-muted-foreground">
                <button
                  type="button"
                  onClick={toggleUpdatedSort}
                  className={cn(
                    'inline-flex min-h-11 sm:min-h-8 items-center gap-1 rounded-lg text-[14px] leading-[1.5] font-semibold transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2',
                    (sortBy === 'updated_desc' || sortBy === 'updated_asc') &&
                      'text-foreground',
                  )}
                >
                  <span>{t.dashboard.columns.updatedIst}</span>
                  <ArrowUpDownIcon aria-hidden="true" className="size-3.5 shrink-0" />
                </button>
              </TableHead>
              <TableHead className="px-4 py-3 text-right text-[14px] leading-[1.5] font-semibold text-muted-foreground">
                {t.dashboard.columns.timeline}
              </TableHead>
            </TableRow>
          </TableHeader>

          <TableBody>
            {rows.map((row) => {
              const titleIsHi =
                row.language === 'hi' || hasDevanagari(row.title);
              const isHighUrgency = row.severity >= 4;
              const issueHref = `/issues/${encodeURIComponent(row.id)}`;

              return (
                <TableRow
                  key={`${tab}-${row.id}`}
                  className="border-border transition-colors hover:bg-muted/40"
                >
                  <TableCell className="max-w-[260px] min-w-[210px] px-4 py-3 align-top whitespace-normal">
                    <Link
                      href={issueHref}
                      lang={titleIsHi ? 'hi' : undefined}
                      className="block text-[14px] leading-[1.5] font-semibold text-foreground transition-colors hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
                    >
                      {row.title}
                    </Link>
                    <p className="mt-1 text-[14px] leading-[1.5] font-normal text-muted-foreground">
                      <span>{row.areaLabel}</span>
                      <span aria-hidden="true"> · </span>
                      <span>{row.wardZone}</span>
                      <span aria-hidden="true"> · </span>
                      <span className="tabular-nums">{row.id}</span>
                    </p>
                  </TableCell>

                  <TableCell className="px-3 py-3 align-top">
                    <span className="inline-flex items-center rounded-full border border-border bg-muted/50 px-2.5 py-1 text-[14px] leading-[1.5] font-semibold text-muted-foreground">
                      {t.categories[row.category]}
                    </span>
                  </TableCell>

                  <TableCell className="px-3 py-3 align-top">
                    <span
                      className={cn(
                        'inline-flex items-center rounded-full border px-2.5 py-1 text-[14px] leading-[1.5] font-semibold',
                        ISSUE_STATUS_BADGE_STYLES[row.status],
                      )}
                    >
                      {t.statuses[row.status]}
                    </span>
                  </TableCell>

                  <TableCell className="px-3 py-3 align-top">
                    <span
                      className={cn(
                        'inline-flex items-center rounded-full border px-2.5 py-1 text-[14px] leading-[1.5] font-semibold tabular-nums',
                        isHighUrgency
                          ? 'border-[var(--civic-orange-border)] bg-[var(--civic-orange-surface)] text-[var(--civic-orange)]'
                          : 'border-border bg-[var(--status-neutral-bg)] text-[var(--status-neutral-ink)]',
                      )}
                    >
                      {fillTemplate(t.dashboard.columns.severityTemplate, {
                        severity: formatNumber(row.severity),
                      })}
                    </span>
                  </TableCell>

                  <TableCell className="px-3 py-3 align-top">
                    <div className="space-y-0.5 tabular-nums">
                      <p className="text-[14px] leading-[1.5] font-semibold text-foreground">
                        {formatNumber(row.evidenceCount)}{' '}
                        <span className="font-normal text-muted-foreground">
                          {t.dashboard.columns.evidenceShort}
                        </span>
                        <span aria-hidden="true" className="text-muted-foreground">
                          {' '}
                          /{' '}
                        </span>
                        <span className="text-[var(--mint-ink)]">
                          {formatNumber(row.confirmCount)}
                        </span>{' '}
                        <span className="font-normal text-muted-foreground">
                          {t.dashboard.columns.confirmShort}
                        </span>
                      </p>
                      {row.myReportCount > 1 && (
                        <p className="text-[14px] leading-[1.5] font-normal text-muted-foreground">
                          {fillTemplate(t.dashboard.columns.myReportsShort, {
                            count: formatNumber(row.myReportCount),
                          })}
                        </p>
                      )}
                    </div>
                  </TableCell>

                  <TableCell className="px-3 py-3 align-top">
                    <span className="inline-flex items-center rounded-full border border-border bg-muted/50 px-2.5 py-1 text-[14px] leading-[1.5] font-semibold text-muted-foreground">
                      {row.jurisdiction}
                    </span>
                  </TableCell>

                  <TableCell className="px-3 py-3 align-top">
                    <span className="text-[14px] leading-[1.5] font-normal tabular-nums text-muted-foreground">
                      {formatIstDateTime(row.updatedAtIso)}
                    </span>
                  </TableCell>

                  <TableCell className="px-4 py-3 text-right align-top">
                    <Link
                      href={issueHref}
                      aria-label={fillTemplate(
                        t.dashboard.columns.viewTimeline,
                        { title: row.title },
                      )}
                      className="inline-flex min-h-12 min-w-12 sm:min-h-10 sm:min-w-10 items-center justify-center rounded-xl border border-border bg-background text-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
                    >
                      <ArrowRightIcon aria-hidden="true" className="size-4" />
                    </Link>
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </table>
      </div>
    );
  };

  return (
    <div ref={rootRef} className="mx-auto flex w-full max-w-[1440px] flex-col gap-6">
      {/* Band 1: Welcome Row */}
      <section className="dashboard-entrance flex flex-col gap-4 rounded-2xl border border-border bg-card p-6 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0 space-y-2">
          <span className="inline-flex items-center rounded-full border border-[var(--mint-border)] bg-[var(--mint)] px-3 py-1 text-[14px] leading-[1.5] font-semibold text-[var(--mint-ink)]">
            {t.auth.roles[role]}
          </span>
          <h2
            lang={welcomeTitleIsHi ? 'hi' : undefined}
            className={cn(
              'font-display text-[24px] font-semibold text-foreground',
              welcomeTitleIsHi ? 'leading-[1.5]' : 'leading-[1.3]',
            )}
          >
            {welcomeTitle}
          </h2>
          <p className="max-w-2xl text-[16px] leading-[1.6] font-normal text-muted-foreground">
            {t.dashboard.welcomeSubtitle}
          </p>
        </div>

        <div className="shrink-0">
          <Button
            asChild
            className="min-h-12 sm:min-h-10 w-full sm:w-auto rounded-xl bg-primary px-6 text-[14px] leading-[1.5] font-semibold text-primary-foreground hover:bg-primary-hover"
          >
            <Link href="/report">
              <PlusCircleIcon aria-hidden="true" className="size-4" />
              <span>{t.dashboard.reportIssueCta}</span>
            </Link>
          </Button>
        </div>
      </section>

      {/* Band 2: 4-Column Summary KPI Row */}
      <section
        aria-label={t.dashboard.pageTitle}
        className="dashboard-entrance grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4"
      >
        {kpiCards.map((card) => {
          const Icon = card.icon;
          return (
            <article
              key={card.key}
              className="civic-card flex flex-col justify-between gap-4 rounded-2xl border border-border bg-card p-6"
            >
              <div className="flex items-start justify-between gap-3">
                <p className="text-[14px] leading-[1.5] font-semibold text-muted-foreground">
                  {card.label}
                </p>
                <span
                  className={cn(
                    'inline-flex size-10 shrink-0 items-center justify-center rounded-xl border',
                    card.iconWrapClass,
                  )}
                >
                  <Icon aria-hidden="true" className="size-5" />
                </span>
              </div>
              <div className="space-y-1">
                <p
                  data-testid={`kpi-value-${card.key}`}
                  className={cn(
                    'font-display text-[36px] leading-[1.2] font-semibold tabular-nums',
                    card.accentClass,
                  )}
                >
                  {formatNumber(card.value)}
                </p>
                <p className="text-[14px] leading-[1.5] font-normal text-muted-foreground">
                  {card.hint}
                </p>
              </div>
            </article>
          );
        })}
      </section>

      {/* Band 3: Quiet Mint Civic Impact Strip */}
      <section
        aria-labelledby="civic-impact-heading"
        className="dashboard-entrance rounded-2xl border border-[var(--mint-border)] bg-[var(--mint)] p-6"
      >
        <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
          <div className="max-w-xl space-y-2">
            <div className="flex items-center gap-2 text-[var(--mint-ink)]">
              <SparklesIcon aria-hidden="true" className="size-5 shrink-0" />
              <h3
                id="civic-impact-heading"
                lang={locale === 'hi' ? 'hi' : undefined}
                className={cn(
                  'font-display text-[24px] font-semibold text-foreground',
                  locale === 'hi' ? 'leading-[1.5]' : 'leading-[1.3]',
                )}
              >
                {t.dashboard.impact.heading}
              </h3>
            </div>
            <p className="text-[16px] leading-[1.6] font-normal text-[var(--mint-ink)]">
              {t.dashboard.impact.description}
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {impactMetrics.map((metric) => (
              <div
                key={metric.key}
                className="rounded-xl border border-[var(--mint-border)] bg-card/85 px-4 py-3"
              >
                <p
                  data-testid={`impact-value-${metric.key}`}
                  className="font-display text-[24px] leading-[1.3] font-semibold tabular-nums text-[var(--mint-ink)]"
                >
                  {metric.value}
                </p>
                <p className="mt-1 text-[14px] leading-[1.5] font-semibold text-muted-foreground">
                  {metric.label}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Band 4: 12-Column Split (8 cols Tables / 4 cols Activity Feed) */}
      <div className="dashboard-entrance grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left 8 Columns: Tabbed Tracking Tables */}
        <section className="rounded-2xl border border-border bg-card p-6 lg:col-span-8">
          <Tabs
            value={activeTab}
            onValueChange={(value) => setActiveTab(value as DashboardTab)}
            className="gap-5"
          >
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <TabsList className="h-auto w-full flex-wrap rounded-xl bg-muted p-1 group-data-horizontal/tabs:h-auto sm:w-fit">
                <TabsTrigger
                  value="my_reports"
                  className="min-h-12 sm:min-h-10 rounded-xl px-4 text-[14px] leading-[1.5] font-semibold text-muted-foreground data-[state=active]:bg-card data-[state=active]:text-foreground data-[state=active]:shadow-sm"
                >
                  <span>
                    {t.dashboard.tabs.myReports} (
                    <span className="tabular-nums">
                      {formatNumber(data.myReports.length)}
                    </span>
                    )
                  </span>
                </TabsTrigger>
                <TabsTrigger
                  value="followed"
                  className="min-h-12 sm:min-h-10 rounded-xl px-4 text-[14px] leading-[1.5] font-semibold text-muted-foreground data-[state=active]:bg-card data-[state=active]:text-foreground data-[state=active]:shadow-sm"
                >
                  <span>
                    {t.dashboard.tabs.followedIssues} (
                    <span className="tabular-nums">
                      {formatNumber(data.followedIssues.length)}
                    </span>
                    )
                  </span>
                </TabsTrigger>
              </TabsList>

              <p className="text-[14px] leading-[1.5] font-normal tabular-nums text-muted-foreground">
                {fillTemplate(t.dashboard.filters.showingCountTemplate, {
                  shown: formatNumber(filteredRows.length),
                  total: formatNumber(activeSourceRows.length),
                })}
              </p>
            </div>

            {/* Compact Filter Toolbar */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-12">
              <div className="relative sm:col-span-2 xl:col-span-4">
                <SearchIcon
                  aria-hidden="true"
                  className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
                />
                <Input
                  type="search"
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder={t.dashboard.filters.searchPlaceholder}
                  aria-label={t.dashboard.filters.searchLabel}
                  className="min-h-12 sm:min-h-10 rounded-xl pl-9 text-[14px] leading-[1.5] font-normal"
                />
              </div>

              <div className="xl:col-span-2">
                <Select
                  value={category}
                  onValueChange={(value) =>
                    setCategory(value as 'all' | IssueCategory)
                  }
                >
                  <SelectTrigger
                    aria-label={t.dashboard.filters.categoryLabel}
                    className="h-auto min-h-12 sm:min-h-10 w-full rounded-xl bg-background text-[14px] leading-[1.5] font-normal data-[size=default]:h-auto"
                  >
                    <SelectValue placeholder={t.dashboard.filters.allCategories} />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">
                      {t.dashboard.filters.allCategories}
                    </SelectItem>
                    {ALL_CATEGORIES.map((item) => (
                      <SelectItem key={item} value={item}>
                        {t.categories[item]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="xl:col-span-2">
                <Select
                  value={status}
                  onValueChange={(value) =>
                    setStatus(value as 'all' | IssueStatus)
                  }
                >
                  <SelectTrigger
                    aria-label={t.dashboard.filters.statusLabel}
                    className="h-auto min-h-12 sm:min-h-10 w-full rounded-xl bg-background text-[14px] leading-[1.5] font-normal data-[size=default]:h-auto"
                  >
                    <SelectValue placeholder={t.dashboard.filters.allStatuses} />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">
                      {t.dashboard.filters.allStatuses}
                    </SelectItem>
                    {ALL_STATUSES.map((item) => (
                      <SelectItem key={item} value={item}>
                        {t.statuses[item]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="xl:col-span-2">
                <Select
                  value={jurisdiction}
                  onValueChange={(value) =>
                    setJurisdiction(value as 'all' | Jurisdiction)
                  }
                >
                  <SelectTrigger
                    aria-label={t.dashboard.filters.jurisdictionLabel}
                    className="h-auto min-h-12 sm:min-h-10 w-full rounded-xl bg-background text-[14px] leading-[1.5] font-normal data-[size=default]:h-auto"
                  >
                    <SelectValue
                      placeholder={t.dashboard.filters.allJurisdictions}
                    />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">
                      {t.dashboard.filters.allJurisdictions}
                    </SelectItem>
                    {ALL_JURISDICTIONS.map((item) => (
                      <SelectItem key={item} value={item}>
                        {item}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="xl:col-span-2">
                <Select
                  value={sortBy}
                  onValueChange={(value) =>
                    setSortBy(value as ResidentIssueSortKey)
                  }
                >
                  <SelectTrigger
                    aria-label={t.dashboard.filters.sortLabel}
                    className="h-auto min-h-12 sm:min-h-10 w-full rounded-xl bg-background text-[14px] leading-[1.5] font-normal data-[size=default]:h-auto"
                  >
                    <SelectValue placeholder={t.dashboard.filters.sortLabel} />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="updated_desc">
                      {t.dashboard.filters.sortUpdatedDesc}
                    </SelectItem>
                    <SelectItem value="updated_asc">
                      {t.dashboard.filters.sortUpdatedAsc}
                    </SelectItem>
                    <SelectItem value="severity_desc">
                      {t.dashboard.filters.sortSeverityDesc}
                    </SelectItem>
                    <SelectItem value="evidence_desc">
                      {t.dashboard.filters.sortEvidenceDesc}
                    </SelectItem>
                    <SelectItem value="status_asc">
                      {t.dashboard.filters.sortStatusAsc}
                    </SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            {hasActiveFilters && (
              <div className="flex justify-end">
                <Button
                  type="button"
                  variant="outline"
                  onClick={resetFilters}
                  className="min-h-12 sm:min-h-10 rounded-xl px-4 text-[14px] leading-[1.5] font-semibold"
                >
                  <FilterXIcon aria-hidden="true" className="size-4" />
                  <span>{t.dashboard.filters.resetFilters}</span>
                </Button>
              </div>
            )}

            <TabsContent value="my_reports">
              {renderTablePanel('my_reports', filteredRows)}
            </TabsContent>
            <TabsContent value="followed">
              {renderTablePanel('followed', filteredRows)}
            </TabsContent>
          </Tabs>
        </section>

        {/* Right 4 Columns: Recent Evidence Activity Feed */}
        <section
          aria-labelledby="recent-activity-heading"
          className="flex flex-col rounded-2xl border border-border bg-card p-6 lg:col-span-4"
        >
          <div className="mb-4 space-y-1">
            <div className="flex items-center gap-2">
              <ActivityIcon
                aria-hidden="true"
                className="size-5 shrink-0 text-muted-foreground"
              />
              <h3
                id="recent-activity-heading"
                lang={locale === 'hi' ? 'hi' : undefined}
                className={cn(
                  'font-display text-[24px] font-semibold text-foreground',
                  locale === 'hi' ? 'leading-[1.5]' : 'leading-[1.3]',
                )}
              >
                {t.dashboard.activity.heading}
              </h3>
            </div>
            <p className="text-[14px] leading-[1.5] font-normal text-muted-foreground">
              {t.dashboard.activity.subheading}
            </p>
          </div>

          {data.recentActivity.length === 0 ? (
            <div className="flex flex-1 flex-col items-center justify-center rounded-xl border border-dashed border-border bg-background/60 px-6 py-10 text-center">
              <ActivityIcon
                aria-hidden="true"
                className="mb-3 size-6 text-muted-foreground"
              />
              <p className="text-[16px] leading-[1.6] font-semibold text-foreground">
                {t.dashboard.activity.emptyHeading}
              </p>
              <p className="mt-1 text-[14px] leading-[1.5] font-normal text-muted-foreground">
                {t.dashboard.activity.emptyBody}
              </p>
            </div>
          ) : (
            <div
              data-lenis-prevent
              data-testid="activity-scroll-feed"
              className="relative max-h-[520px] space-y-3 overflow-y-auto pr-1 pl-4"
            >
              <span
                aria-hidden="true"
                className="pointer-events-none absolute top-3 bottom-3 left-[5px] w-px bg-border"
              />
              {data.recentActivity.map((item) => {
                const localizedActor =
                  item.actorLabel === 'Verified Resident'
                    ? t.auth.verifiedResident
                    : item.actorLabel;
                const summaryIsHi = hasDevanagari(item.summary);
                const titleIsHi =
                  item.issueLanguage === 'hi' || hasDevanagari(item.issueTitle);
                const actorIsHi = hasDevanagari(localizedActor);
                const issueHref = `/issues/${encodeURIComponent(item.issueId)}`;

                return (
                  <article
                    key={item.id}
                    className="relative rounded-xl border border-border bg-background/50 p-4 transition-colors hover:bg-muted/30"
                  >
                    <span
                      aria-hidden="true"
                      className="absolute top-5 -left-[15px] size-2.5 rounded-full border-2 border-card bg-[var(--mint-ink)] ring-1 ring-[var(--mint-border)]"
                    />
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span
                        lang={actorIsHi ? 'hi' : undefined}
                        className="text-[14px] leading-[1.5] font-semibold text-foreground"
                      >
                        {localizedActor}
                      </span>
                      {item.statusTo && (
                        <span
                          className={cn(
                            'inline-flex items-center rounded-full border px-2.5 py-0.5 text-[14px] leading-[1.5] font-semibold',
                            isIssueStatus(item.statusTo)
                              ? ISSUE_STATUS_BADGE_STYLES[item.statusTo]
                              : 'border-border bg-[var(--status-neutral-bg)] text-[var(--status-neutral-ink)]',
                          )}
                        >
                          {isIssueStatus(item.statusTo)
                            ? t.statuses[item.statusTo]
                            : item.statusTo}
                        </span>
                      )}
                    </div>

                    <p
                      lang={summaryIsHi ? 'hi' : undefined}
                      className="mt-2 text-[14px] leading-[1.5] font-normal text-foreground"
                    >
                      {item.summary}
                    </p>

                    <div className="mt-3 space-y-2 border-t border-border pt-3">
                      <Link
                        href={issueHref}
                        lang={titleIsHi ? 'hi' : undefined}
                        className="block text-[14px] leading-[1.5] font-semibold text-foreground transition-colors hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
                      >
                        {item.issueTitle}
                      </Link>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-[14px] leading-[1.5] font-normal tabular-nums text-muted-foreground">
                          {formatIstDateTime(item.createdAtIso)}
                        </span>
                        <Link
                          href={issueHref}
                          className="inline-flex min-h-11 sm:min-h-8 items-center gap-1 rounded-lg text-[14px] leading-[1.5] font-semibold text-foreground hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
                        >
                          <span>{t.dashboard.activity.inspectIssue}</span>
                          <ArrowRightIcon aria-hidden="true" className="size-3.5" />
                        </Link>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
