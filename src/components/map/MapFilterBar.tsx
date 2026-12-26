'use client';

import {
  BarChart3Icon,
  FilterXIcon,
  FlameIcon,
  ListIcon,
  MapIcon,
  MapPinIcon,
  SearchIcon,
  SlidersHorizontalIcon,
  XIcon,
} from 'lucide-react';
import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { useModalScrollLock } from '@/components/providers/ModalScrollLockProvider';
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
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet';
import {
  searchLocalities,
  type DelhiNcrLocality,
} from '@/core/domain/delhi-ncr-localities';
import {
  hasActiveMapFilters,
  type MapFilters,
} from '@/core/domain/map-analytics';
import {
  IssueCategorySchema,
  IssueStatusSchema,
  JurisdictionSchema,
  type IssueCategory,
  type IssueStatus,
  type Jurisdiction,
} from '@/core/domain/types';
import { useI18n } from '@/lib/i18n/I18nProvider';
import { cn } from '@/lib/utils';

export interface MapFilterBarProps {
  filters: MapFilters;
  onFiltersChange: (next: MapFilters) => void;
  onReset: () => void;
  matchingCount: number;
  totalCount: number;
  onSelectLocality: (locality: DelhiNcrLocality) => void;
  onOpenAnalytics: () => void;
  analyticsOpen: boolean;
  showHeatmap?: boolean;
  onToggleHeatmap?: () => void;
  isListView?: boolean;
  onToggleListView?: () => void;
  showListViewToggle?: boolean;
}

const ALL_CATEGORIES = IssueCategorySchema.options;
const ALL_STATUSES = IssueStatusSchema.options;
const ALL_JURISDICTIONS = JurisdictionSchema.options;

function fillTemplate(
  template: string,
  values: Record<string, string | number>,
): string {
  return Object.entries(values).reduce(
    (result, [key, value]) => result.replaceAll(`{${key}}`, String(value)),
    template,
  );
}

function countActiveFilters(filters: MapFilters): number {
  let count = 0;
  if (filters.category !== 'all') count += 1;
  if (filters.minSeverity !== 'all') count += 1;
  if (filters.status !== 'all') count += 1;
  if (filters.jurisdiction !== 'all') count += 1;
  return count;
}

function parseMinSeverity(value: string): MapFilters['minSeverity'] {
  if (value === '3') return 3;
  if (value === '4') return 4;
  if (value === '5') return 5;
  return 'all';
}

export function MapFilterBar({
  filters,
  onFiltersChange,
  onReset,
  matchingCount,
  totalCount,
  onSelectLocality,
  onOpenAnalytics,
  analyticsOpen,
  showHeatmap = false,
  onToggleHeatmap,
  isListView = false,
  onToggleListView,
  showListViewToggle = false,
}: MapFilterBarProps) {
  const { locale, t, formatNumber } = useI18n();
  const [localityQuery, setLocalityQuery] = useState('');
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [mobileSheetOpen, setMobileSheetOpen] = useState(false);
  const desktopSearchRef = useRef<HTMLDivElement>(null);
  const mobileSearchRef = useRef<HTMLDivElement>(null);
  const baseListboxId = useId();

  useModalScrollLock(mobileSheetOpen);

  const localityMatches = useMemo(
    () => searchLocalities(localityQuery),
    [localityQuery],
  );

  const hasFilters = hasActiveMapFilters(filters);
  const activeCount = countActiveFilters(filters);

  useEffect(() => {
    function handleOutsidePointer(event: PointerEvent) {
      const target = event.target as Node;
      const inDesktop = desktopSearchRef.current?.contains(target) ?? false;
      const inMobile = mobileSearchRef.current?.contains(target) ?? false;
      if (!inDesktop && !inMobile) {
        setDropdownOpen(false);
      }
    }

    document.addEventListener('pointerdown', handleOutsidePointer);
    return () => {
      document.removeEventListener('pointerdown', handleOutsidePointer);
    };
  }, []);

  function handleSelectLocalityItem(locality: DelhiNcrLocality) {
    setLocalityQuery(locale === 'hi' ? locality.nameHi : locality.nameEn);
    setDropdownOpen(false);
    onSelectLocality(locality);
  }

  function handleSearchKeyDown(event: React.KeyboardEvent<HTMLInputElement>) {
    if (event.key === 'Escape') {
      setDropdownOpen(false);
    }
  }

  function handleCategoryChange(value: string) {
    onFiltersChange({
      ...filters,
      category: value === 'all' ? 'all' : (value as IssueCategory),
    });
  }

  function handleSeverityChange(value: string) {
    onFiltersChange({
      ...filters,
      minSeverity: parseMinSeverity(value),
    });
  }

  function handleStatusChange(value: string) {
    onFiltersChange({
      ...filters,
      status: value === 'all' ? 'all' : (value as IssueStatus),
    });
  }

  function handleJurisdictionChange(value: string) {
    onFiltersChange({
      ...filters,
      jurisdiction: value === 'all' ? 'all' : (value as Jurisdiction),
    });
  }

  const countLabel = fillTemplate(t.map.showingCountTemplate, {
    shown: formatNumber(matchingCount),
    total: formatNumber(totalCount),
  });

  function renderLocalitySearch(variant: 'desktop' | 'mobile') {
    const isMobile = variant === 'mobile';
    const listboxId = `${baseListboxId}-${variant}`;
    const containerRef = isMobile ? mobileSearchRef : desktopSearchRef;

    return (
      <div
        ref={containerRef}
        className={cn(
          'relative min-w-0 flex-1 md:max-w-[260px]',
          isMobile && 'basis-full min-[400px]:basis-auto',
        )}
      >
        <SearchIcon
          aria-hidden="true"
          className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
        />
        <Input
          type="text"
          value={localityQuery}
          onChange={(event) => {
            setLocalityQuery(event.target.value);
            setDropdownOpen(true);
          }}
          onFocus={() => setDropdownOpen(true)}
          onKeyDown={handleSearchKeyDown}
          placeholder={t.map.localityPlaceholder}
          aria-label={t.map.localityLabel}
          aria-expanded={dropdownOpen}
          aria-controls={listboxId}
          role="combobox"
          autoComplete="off"
          className="civic-liquid-glass-control h-12 w-full rounded-full pr-11 pl-9 text-base leading-[1.5] text-foreground placeholder:text-foreground/65 md:h-10 md:pr-9 md:text-sm"
        />
        {localityQuery.length > 0 && (
          <button
            type="button"
            onClick={() => {
              setLocalityQuery('');
              setDropdownOpen(true);
            }}
            aria-label={t.map.clearLocalitySearch}
            className="absolute top-1/2 right-1 flex min-h-12 min-w-12 -translate-y-1/2 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none md:right-2 md:min-h-7 md:min-w-7"
          >
            <XIcon className="size-4" aria-hidden="true" />
          </button>
        )}

        {dropdownOpen && (
          <div
            id={listboxId}
            role="listbox"
            aria-label={t.map.localityLabel}
            data-lenis-prevent
            className="absolute top-full left-0 z-50 mt-2 max-h-64 w-full min-w-[260px] overflow-y-auto rounded-xl border border-border bg-card p-1 shadow-[var(--shadow-card-hover)]"
          >
            {localityMatches.length === 0 ? (
              <p className="px-3 py-3 text-sm font-normal leading-[1.5] text-muted-foreground">
                {t.map.noLocalitiesMatch}
              </p>
            ) : (
              localityMatches.map((locality) => {
                const primaryLabel =
                  locale === 'hi' ? locality.nameHi : locality.nameEn;
                const secondaryLabel =
                  locale === 'hi' ? locality.nameEn : locality.nameHi;

                return (
                  <button
                    key={locality.id}
                    type="button"
                    role="option"
                    aria-selected={false}
                    onClick={() => handleSelectLocalityItem(locality)}
                    className="flex min-h-12 w-full items-start gap-2 rounded-lg px-3 py-2 text-left transition-colors hover:bg-muted focus-visible:bg-muted focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none md:min-h-10"
                  >
                    <MapPinIcon
                      aria-hidden="true"
                      className="mt-1 size-4 shrink-0 text-primary"
                    />
                    <span className="min-w-0 flex-1">
                      <span
                        lang={locale === 'hi' ? 'hi' : undefined}
                        className="block truncate text-sm font-semibold leading-[1.5] text-foreground"
                      >
                        {primaryLabel}
                      </span>
                      <span
                        lang={locale === 'hi' ? undefined : 'hi'}
                        className="block truncate text-sm font-normal leading-[1.5] text-muted-foreground"
                      >
                        {secondaryLabel}
                      </span>
                    </span>
                  </button>
                );
              })
            )}
          </div>
        )}
      </div>
    );
  }

  function renderSelectControls(isMobile: boolean) {
    const triggerClass = cn(
      'civic-liquid-glass-control rounded-full text-sm font-normal leading-[1.5] text-foreground',
      isMobile ? 'h-12 min-h-12 w-full' : 'h-10 w-[148px] shrink-0',
    );

    return (
      <>
        <Select value={filters.category} onValueChange={handleCategoryChange}>
          <SelectTrigger aria-label={t.map.categoryLabel} className={triggerClass}>
            <SelectValue placeholder={t.map.allCategories} />
          </SelectTrigger>
          <SelectContent data-lenis-prevent>
            <SelectItem value="all" className="text-sm font-normal leading-[1.5]">
              {t.map.allCategories}
            </SelectItem>
            {ALL_CATEGORIES.map((category) => (
              <SelectItem
                key={category}
                value={category}
                className="text-sm font-normal leading-[1.5]"
              >
                {t.categories[category]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select
          value={String(filters.minSeverity)}
          onValueChange={handleSeverityChange}
        >
          <SelectTrigger aria-label={t.map.severityLabel} className={triggerClass}>
            <SelectValue placeholder={t.map.severityAll} />
          </SelectTrigger>
          <SelectContent data-lenis-prevent>
            <SelectItem value="all" className="text-sm font-normal leading-[1.5]">
              {t.map.severityAll}
            </SelectItem>
            <SelectItem value="3" className="text-sm font-normal leading-[1.5]">
              {t.map.severity3Plus}
            </SelectItem>
            <SelectItem value="4" className="text-sm font-normal leading-[1.5]">
              {t.map.severity4Plus}
            </SelectItem>
            <SelectItem value="5" className="text-sm font-normal leading-[1.5]">
              {t.map.severity5}
            </SelectItem>
          </SelectContent>
        </Select>

        <Select value={filters.status} onValueChange={handleStatusChange}>
          <SelectTrigger aria-label={t.map.statusLabel} className={triggerClass}>
            <SelectValue placeholder={t.map.allStatuses} />
          </SelectTrigger>
          <SelectContent data-lenis-prevent>
            <SelectItem value="all" className="text-sm font-normal leading-[1.5]">
              {t.map.allStatuses}
            </SelectItem>
            {ALL_STATUSES.map((status) => (
              <SelectItem
                key={status}
                value={status}
                className="text-sm font-normal leading-[1.5]"
              >
                {t.statuses[status]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select
          value={filters.jurisdiction}
          onValueChange={handleJurisdictionChange}
        >
          <SelectTrigger
            aria-label={t.map.jurisdictionLabel}
            className={cn(triggerClass, !isMobile && 'w-[164px]')}
          >
            <SelectValue placeholder={t.map.allJurisdictions} />
          </SelectTrigger>
          <SelectContent data-lenis-prevent>
            <SelectItem value="all" className="text-sm font-normal leading-[1.5]">
              {t.map.allJurisdictions}
            </SelectItem>
            {ALL_JURISDICTIONS.map((jurisdiction) => (
              <SelectItem
                key={jurisdiction}
                value={jurisdiction}
                className="text-sm font-normal leading-[1.5]"
              >
                {jurisdiction}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </>
    );
  }

  return (
    <div
      data-testid="map-filter-toolbar"
      className="civic-liquid-glass pointer-events-auto rounded-[22px] p-2 ring-1 ring-foreground/8 md:p-2.5"
      aria-label={t.map.filtersTitle}
    >
      {/* Desktop docked command strip */}
      <div className="hidden flex-wrap items-center gap-2 md:flex">
        {renderLocalitySearch('desktop')}

        {renderSelectControls(false)}

        <div className="ml-auto flex flex-wrap items-center gap-2">
          <span
            className={cn(
              'inline-flex h-10 shrink-0 items-center rounded-full border px-3 text-sm font-semibold leading-[1.5] tabular-nums',
              hasFilters
                ? 'border-[var(--status-progress-border)] bg-[var(--status-progress-bg)] text-[var(--status-progress-ink)]'
                : 'border-[var(--mint-border)] bg-[var(--mint)] text-[var(--mint-ink)]',
            )}
          >
            {countLabel}
          </span>

          {hasFilters && (
            <Button
              type="button"
              variant="outline"
              onClick={onReset}
              className="civic-liquid-glass-control h-10 shrink-0 rounded-full px-3 text-sm font-semibold leading-[1.5] text-foreground"
            >
              <FilterXIcon className="size-4" aria-hidden="true" />
              {t.map.resetFilters}
            </Button>
          )}

          {onToggleHeatmap && !isListView && (
            <Button
              type="button"
              variant="outline"
              aria-pressed={showHeatmap}
              onClick={onToggleHeatmap}
              className={cn(
                'h-10 shrink-0 rounded-full px-3 text-sm font-semibold leading-[1.5]',
                showHeatmap
                  ? 'border-[var(--civic-orange-border)] bg-[var(--civic-orange-surface)]/80 text-[var(--civic-orange)] backdrop-blur-md hover:bg-[var(--civic-orange-surface)]'
                  : 'civic-liquid-glass-control text-foreground',
              )}
            >
              <FlameIcon className="size-4" aria-hidden="true" />
              <span>{t.map.heatmapToggle}</span>
            </Button>
          )}

          {showListViewToggle && onToggleListView && (
            <div
              role="group"
              aria-label={locale === 'hi' ? 'दृश्य चुनें' : 'Toggle view'}
              className="civic-liquid-glass-control inline-flex h-10 items-center rounded-full p-0.5"
            >
              <button
                type="button"
                aria-pressed={!isListView}
                onClick={() => {
                  if (isListView) onToggleListView();
                }}
                className={cn(
                  'inline-flex h-full items-center gap-1.5 rounded-full px-2.5 text-sm font-semibold leading-[1.4] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary',
                  !isListView
                    ? 'bg-card/85 text-foreground shadow-sm'
                    : 'text-foreground/75 hover:text-foreground',
                )}
              >
                <MapIcon className="size-3.5" aria-hidden="true" />
                <span>{locale === 'hi' ? 'मैप' : 'Map'}</span>
              </button>
              <button
                type="button"
                aria-pressed={isListView}
                onClick={() => {
                  if (!isListView) onToggleListView();
                }}
                className={cn(
                  'inline-flex h-full items-center gap-1.5 rounded-full px-2.5 text-sm font-semibold leading-[1.4] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary',
                  isListView
                    ? 'bg-card/85 text-foreground shadow-sm'
                    : 'text-foreground/75 hover:text-foreground',
                )}
              >
                <ListIcon className="size-3.5" aria-hidden="true" />
                <span>{locale === 'hi' ? 'सूची' : 'List'}</span>
              </button>
            </div>
          )}

          <Button
            type="button"
            variant={analyticsOpen ? 'default' : 'outline'}
            onClick={onOpenAnalytics}
            aria-expanded={analyticsOpen}
            className={cn(
              'h-10 shrink-0 rounded-full px-3.5 text-sm font-semibold leading-[1.5] focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 motion-safe:hover:-translate-y-px',
              analyticsOpen
                ? 'bg-foreground text-card shadow-[var(--shadow-card)] hover:bg-foreground/90'
                : 'civic-liquid-glass-control text-foreground ring-1 ring-foreground/10 hover:shadow-[var(--shadow-card)]',
            )}
          >
            <BarChart3Icon className="size-4" aria-hidden="true" />
            {t.map.openAnalytics}
          </Button>
        </div>
      </div>

      {/* Mobile compact filter bar */}
      <div className="flex flex-col gap-2 md:hidden">
        <div className="flex flex-wrap items-center gap-2 min-[400px]:flex-nowrap">
          {renderLocalitySearch('mobile')}

          <Button
            type="button"
            variant="outline"
            onClick={() => setMobileSheetOpen(true)}
            className="min-h-12 shrink-0 rounded-xl border-border px-3 text-sm font-semibold leading-[1.5]"
            aria-expanded={mobileSheetOpen}
          >
            <SlidersHorizontalIcon className="size-4" aria-hidden="true" />
            <span>{t.map.filtersButton}</span>
            {activeCount > 0 && (
              <span className="inline-flex min-w-5 items-center justify-center rounded-full bg-primary px-1.5 text-sm font-semibold leading-[1.5] text-primary-foreground tabular-nums">
                {formatNumber(activeCount)}
              </span>
            )}
          </Button>

          <Button
            type="button"
            variant={analyticsOpen ? 'default' : 'outline'}
            onClick={onOpenAnalytics}
            aria-label={t.map.openAnalytics}
            aria-expanded={analyticsOpen}
            className={cn(
              'min-h-12 min-w-12 shrink-0 rounded-xl px-3',
              analyticsOpen
                ? 'bg-primary text-primary-foreground hover:bg-[var(--primary-hover)]'
                : 'border-primary/40 text-primary hover:bg-primary/5 hover:text-primary',
            )}
          >
            <BarChart3Icon className="size-4" aria-hidden="true" />
          </Button>
        </div>

        <div className="flex items-center justify-between gap-2 px-1">
          <span className="inline-flex items-center rounded-full border border-border bg-muted px-2.5 py-0.5 text-sm font-semibold leading-[1.5] text-foreground tabular-nums">
            {countLabel}
          </span>
          {hasFilters && (
            <button
              type="button"
              onClick={onReset}
              className="inline-flex min-h-12 items-center gap-1 rounded-xl px-3 text-sm font-semibold leading-[1.5] text-primary hover:bg-primary/5 focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none"
            >
              <FilterXIcon className="size-4" aria-hidden="true" />
              {t.map.resetFilters}
            </button>
          )}
        </div>
      </div>

      {/* Mobile filters Sheet */}
      <Sheet open={mobileSheetOpen} onOpenChange={setMobileSheetOpen}>
        <SheetContent
          side="bottom"
          showCloseButton={false}
          data-lenis-prevent
          className="max-h-[85vh] gap-0 rounded-t-2xl border-t border-border bg-card p-0"
        >
          <SheetHeader className="flex-row items-center justify-between border-b border-border px-4 py-3">
            <div className="min-w-0">
              <SheetTitle className="font-display text-2xl font-semibold leading-[1.5] text-foreground">
                {t.map.filtersTitle}
              </SheetTitle>
              <SheetDescription className="text-sm font-normal leading-[1.5] text-muted-foreground tabular-nums">
                {countLabel}
              </SheetDescription>
            </div>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={() => setMobileSheetOpen(false)}
              aria-label={t.nav.closeMenu}
              className="min-h-12 min-w-12 rounded-xl"
            >
              <XIcon className="size-5" aria-hidden="true" />
            </Button>
          </SheetHeader>

          <div
            data-lenis-prevent
            className="flex-1 space-y-4 overflow-y-auto px-4 py-4"
          >
            <div className="space-y-1.5">
              <p className="text-sm font-semibold leading-[1.5] text-foreground">
                {t.map.categoryLabel}
              </p>
              <Select
                value={filters.category}
                onValueChange={handleCategoryChange}
              >
                <SelectTrigger className="h-12 min-h-12 w-full rounded-xl border-border bg-card text-base font-normal leading-[1.5]">
                  <SelectValue placeholder={t.map.allCategories} />
                </SelectTrigger>
                <SelectContent data-lenis-prevent>
                  <SelectItem value="all" className="min-h-11 text-base font-normal leading-[1.5]">
                    {t.map.allCategories}
                  </SelectItem>
                  {ALL_CATEGORIES.map((category) => (
                    <SelectItem
                      key={category}
                      value={category}
                      className="min-h-11 text-base font-normal leading-[1.5]"
                    >
                      {t.categories[category]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <p className="text-sm font-semibold leading-[1.5] text-foreground">
                {t.map.severityLabel}
              </p>
              <Select
                value={String(filters.minSeverity)}
                onValueChange={handleSeverityChange}
              >
                <SelectTrigger className="h-12 min-h-12 w-full rounded-xl border-border bg-card text-base font-normal leading-[1.5]">
                  <SelectValue placeholder={t.map.severityAll} />
                </SelectTrigger>
                <SelectContent data-lenis-prevent>
                  <SelectItem value="all" className="min-h-11 text-base font-normal leading-[1.5]">
                    {t.map.severityAll}
                  </SelectItem>
                  <SelectItem value="3" className="min-h-11 text-base font-normal leading-[1.5]">
                    {t.map.severity3Plus}
                  </SelectItem>
                  <SelectItem value="4" className="min-h-11 text-base font-normal leading-[1.5]">
                    {t.map.severity4Plus}
                  </SelectItem>
                  <SelectItem value="5" className="min-h-11 text-base font-normal leading-[1.5]">
                    {t.map.severity5}
                  </SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <p className="text-sm font-semibold leading-[1.5] text-foreground">
                {t.map.statusLabel}
              </p>
              <Select value={filters.status} onValueChange={handleStatusChange}>
                <SelectTrigger className="h-12 min-h-12 w-full rounded-xl border-border bg-card text-base font-normal leading-[1.5]">
                  <SelectValue placeholder={t.map.allStatuses} />
                </SelectTrigger>
                <SelectContent data-lenis-prevent>
                  <SelectItem value="all" className="min-h-11 text-base font-normal leading-[1.5]">
                    {t.map.allStatuses}
                  </SelectItem>
                  {ALL_STATUSES.map((status) => (
                    <SelectItem
                      key={status}
                      value={status}
                      className="min-h-11 text-base font-normal leading-[1.5]"
                    >
                      {t.statuses[status]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <p className="text-sm font-semibold leading-[1.5] text-foreground">
                {t.map.jurisdictionLabel}
              </p>
              <Select
                value={filters.jurisdiction}
                onValueChange={handleJurisdictionChange}
              >
                <SelectTrigger className="h-12 min-h-12 w-full rounded-xl border-border bg-card text-base font-normal leading-[1.5]">
                  <SelectValue placeholder={t.map.allJurisdictions} />
                </SelectTrigger>
                <SelectContent data-lenis-prevent>
                  <SelectItem value="all" className="min-h-11 text-base font-normal leading-[1.5]">
                    {t.map.allJurisdictions}
                  </SelectItem>
                  {ALL_JURISDICTIONS.map((jurisdiction) => (
                    <SelectItem
                      key={jurisdiction}
                      value={jurisdiction}
                      className="min-h-11 text-base font-normal leading-[1.5]"
                    >
                      {jurisdiction}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <SheetFooter className="flex-row gap-2 border-t border-border px-4 py-3">
            <Button
              type="button"
              variant="outline"
              onClick={onReset}
              disabled={!hasFilters}
              className="min-h-12 flex-1 rounded-xl text-sm font-semibold leading-[1.5]"
            >
              <FilterXIcon className="size-4" aria-hidden="true" />
              {t.map.resetFilters}
            </Button>
            <Button
              type="button"
              onClick={() => setMobileSheetOpen(false)}
              className="min-h-12 flex-1 rounded-xl bg-primary text-sm font-semibold leading-[1.5] text-primary-foreground hover:bg-[var(--primary-hover)]"
            >
              {t.map.applyFilters}
            </Button>
          </SheetFooter>
        </SheetContent>
      </Sheet>
    </div>
  );
}
