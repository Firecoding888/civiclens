'use client';

import {
  ListIcon,
  MapIcon,
  PanelRightOpenIcon,
  RotateCcwIcon,
  XIcon,
} from 'lucide-react';
import dynamic from 'next/dynamic';
import { useCallback, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { LocalDemoPill } from '@/components/layout/LocalDemoPill';
import { AnalystDrawer } from '@/components/map/AnalystDrawer';
import type { FlyToTarget } from '@/components/map/CivicMapCanvas';
import { IssuePreviewCard } from '@/components/map/IssuePreviewCard';
import { MapFallbackList } from '@/components/map/MapFallbackList';
import { MapFilterBar } from '@/components/map/MapFilterBar';
import { MapIntelligencePanel } from '@/components/map/MapIntelligencePanel';
import { useModalScrollLock } from '@/components/providers/ModalScrollLockProvider';
import { Button } from '@/components/ui/button';
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet';
import { Skeleton } from '@/components/ui/skeleton';
import type { DelhiNcrLocality } from '@/core/domain/delhi-ncr-localities';
import {
  computeMapAnalytics,
  DEFAULT_MAP_FILTERS,
  filterMapFeatures,
  type HotspotCluster,
  type MapFeature,
  type MapFeatureCollection,
  type MapFilters,
  type PublicMapPayload,
} from '@/core/domain/map-analytics';
import { useI18n } from '@/lib/i18n/I18nProvider';
import { cn } from '@/lib/utils';

function MapCanvasSkeleton() {
  const { t } = useI18n();

  return (
    <div
      role="status"
      aria-live="polite"
      className="relative flex h-full w-full items-center justify-center bg-[var(--mint)]/35"
    >
      <Skeleton className="h-full w-full rounded-none bg-muted/60" />
      <p className="absolute rounded-full border border-border bg-card/90 px-4 py-2 text-sm font-semibold leading-[1.5] text-foreground shadow-sm">
        {t.map.loadingCanvas}
      </p>
    </div>
  );
}

// Keep dynamic(..., { ssr: false }) strictly inside this 'use client' module (Next.js 16 rule).
const CivicMapCanvas = dynamic(() => import('./CivicMapCanvas'), {
  ssr: false,
  loading: () => <MapCanvasSkeleton />,
});

function subscribeDesktopMedia(callback: () => void): () => void {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return () => {};
  }
  const mq = window.matchMedia('(min-width: 1024px)');
  mq.addEventListener('change', callback);
  return () => mq.removeEventListener('change', callback);
}

function getDesktopMediaSnapshot(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return true;
  }
  return window.matchMedia('(min-width: 1024px)').matches;
}

export interface MapWorkspaceClientProps {
  initialPayload: PublicMapPayload;
  isDemoMode: boolean;
  forceFallbackList?: boolean;
  focusIssueId?: string | null;
}

export function MapWorkspaceClient({
  initialPayload,
  isDemoMode,
  forceFallbackList = false,
  focusIssueId = null,
}: MapWorkspaceClientProps) {
  const { locale, t, formatNumber } = useI18n();
  const isHi = locale === 'hi';
  const initialFocusFeature = focusIssueId
    ? initialPayload.features.find(
        (feature) => feature.properties.id === focusIssueId,
      ) ?? null
    : null;
  const [filters, setFilters] = useState<MapFilters>(DEFAULT_MAP_FILTERS);
  const [selectedIssueId, setSelectedIssueId] = useState<string | null>(
    initialFocusFeature?.properties.id ?? null,
  );
  const [hoveredIssueId, setHoveredIssueId] = useState<string | null>(null);
  const [analyticsOpen, setAnalyticsOpen] = useState(false);
  const [mobilePanelOpen, setMobilePanelOpen] = useState(false);
  const [showHeatmap, setShowHeatmap] = useState(false);
  const [flyToTarget, setFlyToTarget] = useState<FlyToTarget | null>(() =>
    initialFocusFeature
      ? {
          lng: initialFocusFeature.geometry.coordinates[0],
          lat: initialFocusFeature.geometry.coordinates[1],
          zoom: 14.5,
          nonce: 1,
        }
      : null,
  );
  const [resetViewNonce, setResetViewNonce] = useState(0);
  const [listViewOverride, setListViewOverride] = useState(false);
  const [hasTileError, setHasTileError] = useState(false);
  const flyToNonceRef = useRef(initialFocusFeature ? 1 : 0);

  useModalScrollLock(mobilePanelOpen);

  const filteredFeatures = useMemo(
    () => filterMapFeatures(initialPayload.features, filters),
    [initialPayload.features, filters],
  );

  const filteredCollection = useMemo<MapFeatureCollection>(
    () => ({
      type: 'FeatureCollection',
      features: filteredFeatures,
    }),
    [filteredFeatures],
  );

  const analytics = useMemo(
    () => computeMapAnalytics(filteredFeatures, initialPayload.generatedAtIso),
    [filteredFeatures, initialPayload.generatedAtIso],
  );

  // Automatically clear selected preview card if active filters hide the selected issue.
  const selectedFeature = useMemo<MapFeature | null>(() => {
    if (!selectedIssueId) {
      return null;
    }
    return (
      filteredFeatures.find(
        (feature) => feature.properties.id === selectedIssueId,
      ) ?? null
    );
  }, [filteredFeatures, selectedIssueId]);

  const handleResetFilters = useCallback(() => {
    setFilters(DEFAULT_MAP_FILTERS);
  }, []);

  const flyToFeature = useCallback(
    (feature: MapFeature, zoom = 14.5) => {
      flyToNonceRef.current += 1;
      setFlyToTarget({
        lng: feature.geometry.coordinates[0],
        lat: feature.geometry.coordinates[1],
        zoom,
        nonce: flyToNonceRef.current,
      });
      if (!forceFallbackList && listViewOverride) {
        setListViewOverride(false);
      }
    },
    [forceFallbackList, listViewOverride],
  );

  const handleSelectIssue = useCallback(
    (feature: MapFeature | null) => {
      setSelectedIssueId(feature ? feature.properties.id : null);
      if (feature) {
        flyToFeature(feature);
      }
    },
    [flyToFeature],
  );

  const handleClosePreview = useCallback(() => {
    setSelectedIssueId(null);
  }, []);

  const handleToggleHeatmap = useCallback(() => {
    setShowHeatmap((prev) => !prev);
  }, []);

  const handleSelectLocality = useCallback(
    (locality: DelhiNcrLocality) => {
      flyToNonceRef.current += 1;
      setFlyToTarget({
        lng: locality.lng,
        lat: locality.lat,
        zoom: locality.zoom,
        nonce: flyToNonceRef.current,
      });
      if (!forceFallbackList && listViewOverride) {
        setListViewOverride(false);
      }
    },
    [forceFallbackList, listViewOverride],
  );

  const handleFlyToHotspot = useCallback(
    (hotspot: HotspotCluster) => {
      flyToNonceRef.current += 1;
      setFlyToTarget({
        lng: hotspot.centroid[0],
        lat: hotspot.centroid[1],
        zoom: 13.8,
        nonce: flyToNonceRef.current,
      });
      if (!forceFallbackList && listViewOverride) {
        setListViewOverride(false);
      }
      setMobilePanelOpen(false);
    },
    [forceFallbackList, listViewOverride],
  );

  const showingList = forceFallbackList || listViewOverride;
  const topHotspot = analytics.hotspots[0] ?? null;
  const isDesktop = useSyncExternalStore(
    subscribeDesktopMedia,
    getDesktopMediaSnapshot,
    () => true,
  );

  return (
    <div
      data-lenis-prevent
      data-testid="map-workspace-frame"
      className="flex h-full w-full flex-col overflow-hidden bg-card md:rounded-2xl md:border md:border-border/80 md:shadow-[var(--shadow-card)]"
    >
      {/* Split Civic Intelligence Workbench */}
      <div className="relative flex min-h-0 flex-1 overflow-hidden">
        {/* Left: Primary Map or Fallback List Stage */}
        <div className="relative min-w-0 flex-1 bg-background">
          {/* Floating frosted-glass command toolbar hovering over the map stage */}
          <div className="pointer-events-none absolute inset-x-3 top-3 z-20 md:inset-x-4 md:top-4">
            <MapFilterBar
              filters={filters}
              onFiltersChange={setFilters}
              onReset={handleResetFilters}
              matchingCount={filteredFeatures.length}
              totalCount={initialPayload.features.length}
              onSelectLocality={handleSelectLocality}
              onOpenAnalytics={() => setAnalyticsOpen(true)}
              analyticsOpen={analyticsOpen}
              showHeatmap={showHeatmap}
              onToggleHeatmap={handleToggleHeatmap}
              isListView={showingList}
              onToggleListView={() => setListViewOverride((prev) => !prev)}
              showListViewToggle={!forceFallbackList}
            />
          </div>

          {showingList ? (
            <MapFallbackList
              features={filteredFeatures}
              reason={hasTileError ? 'tile_error' : 'webgl_unsupported'}
              onSelectIssue={handleSelectIssue}
              onResetFilters={handleResetFilters}
            />
          ) : (
            <CivicMapCanvas
              featureCollection={filteredCollection}
              selectedIssueId={selectedIssueId}
              hoveredIssueId={hoveredIssueId}
              showHeatmap={showHeatmap}
              flyToTarget={flyToTarget}
              resetViewNonce={resetViewNonce}
              onSelectIssue={handleSelectIssue}
              onHoverIssue={setHoveredIssueId}
              onResetFilters={handleResetFilters}
              onTileErrorChange={setHasTileError}
              onSwitchToListView={() => setListViewOverride(true)}
            />
          )}

          {/* Unified bottom-left Legend + Demo Mode + Reset View dock (single cohesive surface) */}
          <div
            className={cn(
              'pointer-events-none absolute left-3 z-10 flex flex-wrap items-center gap-2 md:left-4',
              showingList ? 'bottom-3 md:bottom-4' : 'bottom-28 lg:bottom-4',
            )}
          >
            <div className="civic-liquid-glass pointer-events-auto flex flex-wrap items-center gap-2.5 rounded-full px-3.5 py-1.5 ring-1 ring-foreground/8">
              <LocalDemoPill isDemoMode={isDemoMode} className="shadow-none" />

              {!showingList && (
                <>
                  <span
                    aria-hidden="true"
                    className="hidden h-4 w-px bg-border sm:inline-block"
                  />
                  <div
                    data-testid="map-marker-legend"
                    aria-label={isHi ? 'मैप मार्कर संकेत' : 'Map marker legend'}
                    className="hidden items-center gap-2.5 text-[14px] leading-[1.4] font-semibold text-muted-foreground sm:inline-flex"
                  >
                    <span className="inline-flex items-center gap-1">
                      <span aria-hidden="true" className="size-2.5 rounded-full bg-primary ring-2 ring-primary/20" />
                      <span>S1–S3</span>
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <span aria-hidden="true" className="size-2.5 rounded-full bg-[var(--civic-orange)] ring-2 ring-[var(--civic-orange)]/25" />
                      <span>S4</span>
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <span aria-hidden="true" className="size-2.5 rounded-full bg-destructive ring-2 ring-destructive/20" />
                      <span>S5</span>
                    </span>
                    <span className="inline-flex items-center gap-1 text-[var(--mint-ink)]">
                      <span aria-hidden="true" className="size-2.5 rounded-full bg-[var(--mint-ink)] ring-2 ring-[var(--mint-border)]" />
                      <span>{isHi ? 'समाधान' : 'Resolved'}</span>
                    </span>
                  </div>

                  <span
                    aria-hidden="true"
                    className="hidden h-4 w-px bg-border sm:inline-block"
                  />
                  <button
                    type="button"
                    onClick={() => setResetViewNonce((prev) => prev + 1)}
                    aria-label={t.map.resetView}
                    title={t.map.resetView}
                    className="hidden items-center gap-1 rounded-lg px-1.5 py-0.5 text-[14px] leading-[1.4] font-semibold text-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary sm:inline-flex"
                  >
                    <RotateCcwIcon aria-hidden="true" className="size-3.5" />
                    <span className="hidden xl:inline">{t.map.resetView}</span>
                  </button>
                </>
              )}
            </div>

            {!forceFallbackList && (
              <Button
                type="button"
                variant="outline"
                onClick={() => setListViewOverride((prev) => !prev)}
                className="pointer-events-auto min-h-11 rounded-full border-border/80 bg-card/92 px-3.5 text-sm font-semibold leading-[1.5] text-foreground shadow-[var(--shadow-card)] backdrop-blur-md hover:bg-card md:hidden"
              >
                {listViewOverride ? (
                  <>
                    <MapIcon className="size-4" aria-hidden="true" />
                    <span>{isHi ? 'मैप दृश्य' : 'Map view'}</span>
                  </>
                ) : (
                  <>
                    <ListIcon className="size-4" aria-hidden="true" />
                    <span>{isHi ? 'सूची दृश्य' : 'List view'}</span>
                  </>
                )}
              </Button>
            )}
          </div>

          {/* Mobile/Tablet (< lg) bottom-docked selected issue card OR compact intelligence peek bar */}
          {!isDesktop && (
            <div className="pointer-events-none absolute inset-x-3 bottom-3 z-20 lg:hidden">
              {selectedFeature ? (
                <div className="mx-auto flex w-full max-w-[440px] justify-center">
                  <IssuePreviewCard
                    feature={selectedFeature}
                    onClose={handleClosePreview}
                  />
                </div>
              ) : !showingList ? (
                <div className="civic-liquid-glass pointer-events-auto mx-auto flex max-w-md items-center justify-between gap-3 rounded-[22px] px-4 py-2.5 ring-1 ring-foreground/8">
                  <div className="min-w-0">
                    <p className="truncate text-[14px] leading-[1.4] font-semibold text-foreground tabular-nums">
                      {formatNumber(filteredFeatures.length)}{' '}
                      {isHi ? 'समस्याएं' : 'issues'} ·{' '}
                      {formatNumber(analytics.openIssueCount)}{' '}
                      {isHi ? 'खुली' : 'open'}
                    </p>
                    {topHotspot && (
                      <p className="truncate text-[14px] leading-[1.35] text-muted-foreground">
                        {topHotspot.wardZone}
                      </p>
                    )}
                  </div>
                  <Button
                    type="button"
                    onClick={() => setMobilePanelOpen(true)}
                    className="min-h-11 shrink-0 rounded-xl bg-foreground px-3.5 text-sm font-semibold text-card hover:bg-foreground/90"
                  >
                    <PanelRightOpenIcon aria-hidden="true" className="size-4" />
                    <span>{t.map.inspectPanelCta}</span>
                  </Button>
                </div>
              ) : null}
            </div>
          )}
        </div>

        {/* Right: Persistent Desktop Contextual Intelligence Panel (lg+) */}
        {isDesktop && (
          <aside
            aria-label={t.map.panelHeading}
            className="hidden h-full w-[372px] shrink-0 border-l border-border bg-card lg:flex lg:flex-col xl:w-[400px]"
          >
            <MapIntelligencePanel
              features={filteredFeatures}
              analytics={analytics}
              filters={filters}
              selectedFeature={selectedFeature}
              hoveredIssueId={hoveredIssueId}
              onFiltersChange={setFilters}
              onResetFilters={handleResetFilters}
              onSelectIssue={handleSelectIssue}
              onHoverIssue={setHoveredIssueId}
              onFlyToHotspot={handleFlyToHotspot}
              onCenterSelected={(feature) => flyToFeature(feature, 15)}
            />
          </aside>
        )}
      </div>

      {/* Mobile Intelligence Sheet (< lg) */}
      <Sheet open={mobilePanelOpen} onOpenChange={setMobilePanelOpen}>
        <SheetContent
          side="bottom"
          showCloseButton={false}
          data-lenis-prevent
          className="flex h-[82vh] max-h-[82vh] flex-col gap-0 rounded-t-2xl border-t border-border bg-card p-0 lg:hidden"
        >
          <SheetHeader className="flex-row items-center justify-between border-b border-border px-4 py-2.5">
            <SheetTitle className="font-display text-xl font-semibold text-foreground">
              {t.map.panelHeading}
            </SheetTitle>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={() => setMobilePanelOpen(false)}
              aria-label={t.nav.closeMenu}
              className="min-h-12 min-w-12 rounded-xl"
            >
              <XIcon className="size-5" aria-hidden="true" />
            </Button>
          </SheetHeader>
          <div className="min-h-0 flex-1 overflow-hidden">
            <MapIntelligencePanel
              features={filteredFeatures}
              analytics={analytics}
              filters={filters}
              selectedFeature={selectedFeature}
              hoveredIssueId={hoveredIssueId}
              onFiltersChange={setFilters}
              onResetFilters={handleResetFilters}
              onSelectIssue={(feature) => {
                handleSelectIssue(feature);
                if (feature) setMobilePanelOpen(false);
              }}
              onHoverIssue={setHoveredIssueId}
              onFlyToHotspot={handleFlyToHotspot}
              onCenterSelected={(feature) => {
                flyToFeature(feature, 15);
                setMobilePanelOpen(false);
              }}
            />
          </div>
        </SheetContent>
      </Sheet>

      {/* Deep-Dive Civic Analyst Drawer (Recharts SLA / Categories / Agencies / 61% Noise Reduction) */}
      <AnalystDrawer
        open={analyticsOpen}
        onOpenChange={setAnalyticsOpen}
        analytics={analytics}
        stats={initialPayload.stats}
        mergedClusterCount={initialPayload.mergedClusterCount}
        showHeatmap={showHeatmap}
        onToggleHeatmap={handleToggleHeatmap}
        onFlyToHotspot={handleFlyToHotspot}
      />
    </div>
  );
}
