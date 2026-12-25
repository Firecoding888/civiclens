'use client';

import { ListIcon, MapIcon } from 'lucide-react';
import dynamic from 'next/dynamic';
import { useCallback, useMemo, useRef, useState } from 'react';
import { LocalDemoPill } from '@/components/layout/LocalDemoPill';
import { AnalystDrawer } from '@/components/map/AnalystDrawer';
import type { FlyToTarget } from '@/components/map/CivicMapCanvas';
import { IssuePreviewCard } from '@/components/map/IssuePreviewCard';
import { MapFallbackList } from '@/components/map/MapFallbackList';
import { MapFilterBar } from '@/components/map/MapFilterBar';
import { Button } from '@/components/ui/button';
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
  const { locale } = useI18n();
  const initialFocusFeature = focusIssueId
    ? initialPayload.features.find(
        (feature) => feature.properties.id === focusIssueId,
      ) ?? null
    : null;
  const [filters, setFilters] = useState<MapFilters>(DEFAULT_MAP_FILTERS);
  const [selectedIssueId, setSelectedIssueId] = useState<string | null>(
    initialFocusFeature?.properties.id ?? null,
  );
  const [analyticsOpen, setAnalyticsOpen] = useState(false);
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
  const [listViewOverride, setListViewOverride] = useState(false);
  const [hasTileError, setHasTileError] = useState(false);
  const flyToNonceRef = useRef(initialFocusFeature ? 1 : 0);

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

  const handleSelectIssue = useCallback((feature: MapFeature | null) => {
    setSelectedIssueId(feature ? feature.properties.id : null);
  }, []);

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
    },
    [forceFallbackList, listViewOverride],
  );

  const showingList = forceFallbackList || listViewOverride;

  return (
    <div
      data-lenis-prevent
      className="relative h-full w-full overflow-x-clip bg-background"
    >
      <div className="absolute inset-0">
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
            showHeatmap={showHeatmap}
            flyToTarget={flyToTarget}
            onSelectIssue={handleSelectIssue}
            onResetFilters={handleResetFilters}
            onTileErrorChange={setHasTileError}
            onSwitchToListView={() => setListViewOverride(true)}
          />
        )}
      </div>

      {/* Floating top filter & locality search strip */}
      <div className="pointer-events-none absolute inset-x-0 top-0 z-20 p-3 md:p-4">
        <MapFilterBar
          filters={filters}
          onFiltersChange={setFilters}
          onReset={handleResetFilters}
          matchingCount={filteredFeatures.length}
          totalCount={initialPayload.features.length}
          onSelectLocality={handleSelectLocality}
          onOpenAnalytics={() => setAnalyticsOpen(true)}
          analyticsOpen={analyticsOpen}
        />
      </div>

      {/* Floating bottom-left demo pill & map/list toggle */}
      <div
        className={cn(
          'pointer-events-none absolute left-3 z-10 flex flex-wrap items-center gap-2 md:left-4',
          showingList ? 'bottom-3 md:bottom-4' : 'bottom-32 md:bottom-36',
        )}
      >
        <LocalDemoPill
          isDemoMode={isDemoMode}
          className="pointer-events-auto shadow-sm backdrop-blur-sm"
        />
        {!forceFallbackList && (
          <Button
            type="button"
            variant="outline"
            onClick={() => setListViewOverride((prev) => !prev)}
            className="pointer-events-auto min-h-12 md:min-h-10 rounded-full border-border/80 bg-card/95 px-3.5 text-sm font-semibold leading-[1.5] text-foreground shadow-[var(--shadow-card)] backdrop-blur-md hover:bg-card"
          >
            {listViewOverride ? (
              <>
                <MapIcon className="size-4" aria-hidden="true" />
                <span>{locale === 'hi' ? 'मैप दृश्य' : 'Map view'}</span>
              </>
            ) : (
              <>
                <ListIcon className="size-4" aria-hidden="true" />
                <span>{locale === 'hi' ? 'सूची दृश्य' : 'List view'}</span>
              </>
            )}
          </Button>
        )}
      </div>

      {/* Floating selected issue preview card */}
      {selectedFeature && (
        <div className="pointer-events-none absolute right-3 bottom-3 z-20 flex w-[calc(100%-1.5rem)] max-w-[360px] justify-end md:right-4 md:bottom-4">
          <IssuePreviewCard
            feature={selectedFeature}
            onClose={handleClosePreview}
          />
        </div>
      )}

      {/* Right-side Civic Analyst Drawer */}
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
