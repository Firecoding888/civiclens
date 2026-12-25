'use client';

import * as maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import { AlertTriangleIcon, ListIcon, XIcon } from 'lucide-react';
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';
import Map, {
  Layer,
  NavigationControl,
  ScaleControl,
  Source,
  type LayerProps,
  type MapLayerMouseEvent,
  type MapRef,
} from 'react-map-gl/maplibre';
import { MapFallbackList } from '@/components/map/MapFallbackList';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import {
  DELHI_NCR_BOUNDS,
  resolveMapStyleUrl,
  type MapFeature,
  type MapFeatureCollection,
} from '@/core/domain/map-analytics';
import { useI18n } from '@/lib/i18n/I18nProvider';

export const CLUSTERED_SOURCE_ID = 'issues-clustered-source';
export const HEATMAP_SOURCE_ID = 'issues-heatmap-source';

export interface FlyToTarget {
  lng: number;
  lat: number;
  zoom: number;
  nonce: number;
}

export interface CivicMapCanvasProps {
  featureCollection: MapFeatureCollection;
  selectedIssueId: string | null;
  showHeatmap: boolean;
  flyToTarget: FlyToTarget | null;
  onSelectIssue: (feature: MapFeature | null) => void;
  onResetFilters: () => void;
  onTileErrorChange?: (hasError: boolean) => void;
  onSwitchToListView?: () => void;
}

let workerUrlConfigured = false;
let cachedWebGL2Support: boolean | null = null;

function ensureMapLibreWorkerUrl(): void {
  if (typeof window === 'undefined' || workerUrlConfigured) {
    return;
  }
  workerUrlConfigured = true;
  try {
    const workerUrl = new URL(
      'maplibre-gl/dist/maplibre-gl-worker.mjs',
      import.meta.url,
    ).toString();
    maplibregl.setWorkerUrl(workerUrl);
  } catch {
    maplibregl.setWorkerUrl('/vendor/maplibre-gl-worker.mjs');
  }
}

export function isWebGL2Supported(): boolean {
  if (typeof document === 'undefined') {
    return false;
  }
  try {
    const canvas = document.createElement('canvas');
    return Boolean(canvas.getContext('webgl2'));
  } catch {
    return false;
  }
}

function subscribeNoop(): () => void {
  return () => {};
}

function getWebGL2ClientSnapshot(): boolean {
  if (cachedWebGL2Support === null) {
    cachedWebGL2Support = isWebGL2Supported();
  }
  return cachedWebGL2Support;
}

function prefersReducedMotion(): boolean {
  if (
    typeof window === 'undefined' ||
    typeof window.matchMedia !== 'function'
  ) {
    return false;
  }
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

const CLUSTER_LAYER: LayerProps = {
  id: 'clusters',
  type: 'circle',
  source: CLUSTERED_SOURCE_ID,
  filter: ['has', 'point_count'],
  paint: {
    'circle-color': [
      'case',
      ['>=', ['coalesce', ['get', 'maxSeverity'], 1], 5],
      '#B91C1C',
      ['==', ['coalesce', ['get', 'maxSeverity'], 1], 4],
      '#C2410C',
      '#1D4ED8',
    ],
    'circle-radius': [
      'step',
      ['get', 'point_count'],
      18,
      5,
      24,
      12,
      30,
    ],
    'circle-stroke-width': 2,
    'circle-stroke-color': '#FFFFFF',
    'circle-opacity': 0.94,
  },
};

const CLUSTER_COUNT_LAYER: LayerProps = {
  id: 'cluster-count',
  type: 'symbol',
  source: CLUSTERED_SOURCE_ID,
  filter: ['has', 'point_count'],
  layout: {
    'text-field': '{point_count_abbreviated}',
    'text-font': ['Noto Sans Bold', 'Noto Sans Regular'],
    'text-size': 13,
    'text-allow-overlap': true,
  },
  paint: {
    'text-color': '#FFFFFF',
  },
};

const CLUSTER_PROPERTIES: Record<string, unknown> = {
  maxSeverity: ['max', ['get', 'severity']],
  highSeverityCount: ['+', ['case', ['>=', ['get', 'severity'], 4], 1, 0]],
  totalEvidence: ['+', ['get', 'evidenceCount']],
};

export function CivicMapCanvas({
  featureCollection,
  selectedIssueId,
  showHeatmap,
  flyToTarget,
  onSelectIssue,
  onResetFilters,
  onTileErrorChange,
  onSwitchToListView,
}: CivicMapCanvasProps) {
  const { locale, t } = useI18n();
  const mapRef = useRef<MapRef | null>(null);
  const lastHandledNonceRef = useRef<number | null>(null);
  const [tileError, setTileError] = useState(false);
  const [tileBannerDismissed, setTileBannerDismissed] = useState(false);

  const webgl2Supported = useSyncExternalStore(
    subscribeNoop,
    getWebGL2ClientSnapshot,
    () => null,
  );

  const mapStyleUrl = useMemo(
    () => resolveMapStyleUrl(process.env.NEXT_PUBLIC_MAP_STYLE_URL),
    [],
  );

  const featureById = useMemo(() => {
    const map = new globalThis.Map<string, MapFeature>();
    for (const feature of featureCollection.features) {
      map.set(feature.properties.id, feature);
    }
    return map;
  }, [featureCollection.features]);

  const heatmapLayer = useMemo<LayerProps>(
    () => ({
      id: 'issues-heatmap',
      type: 'heatmap',
      source: HEATMAP_SOURCE_ID,
      layout: {
        visibility: showHeatmap ? 'visible' : 'none',
      },
      paint: {
        'heatmap-weight': [
          'interpolate',
          ['linear'],
          ['+', ['get', 'severity'], ['*', 0.35, ['get', 'evidenceCount']]],
          1,
          0.2,
          4,
          0.65,
          7,
          1,
        ],
        'heatmap-intensity': [
          'interpolate',
          ['linear'],
          ['zoom'],
          9,
          0.8,
          15,
          2.2,
        ],
        'heatmap-color': [
          'interpolate',
          ['linear'],
          ['heatmap-density'],
          0,
          'rgba(29, 78, 216, 0)',
          0.2,
          'rgba(29, 78, 216, 0.28)',
          0.45,
          'rgba(17, 94, 72, 0.45)',
          0.7,
          'rgba(194, 65, 12, 0.68)',
          1,
          'rgba(185, 28, 28, 0.85)',
        ],
        'heatmap-radius': [
          'interpolate',
          ['linear'],
          ['zoom'],
          9,
          24,
          15,
          48,
        ],
        'heatmap-opacity': 0.72,
      },
    }),
    [showHeatmap],
  );

  const unclusteredPointLayer = useMemo<LayerProps>(
    () => ({
      id: 'unclustered-point',
      type: 'circle',
      source: CLUSTERED_SOURCE_ID,
      filter: ['!', ['has', 'point_count']],
      paint: {
        'circle-color': [
          'case',
          ['==', ['get', 'open311Status'], 'closed'],
          '#115E48',
          ['>=', ['get', 'severity'], 5],
          '#B91C1C',
          ['==', ['get', 'severity'], 4],
          '#C2410C',
          '#1D4ED8',
        ],
        'circle-radius': [
          'case',
          ['==', ['get', 'id'], selectedIssueId ?? ''],
          11,
          8,
        ],
        'circle-stroke-width': [
          'case',
          ['==', ['get', 'id'], selectedIssueId ?? ''],
          3,
          2,
        ],
        'circle-stroke-color': '#FFFFFF',
      },
    }),
    [selectedIssueId],
  );

  if (webgl2Supported === true) {
    ensureMapLibreWorkerUrl();
  }

  // Handle programmatic flyTo requests from locality search or hotspot clusters.
  useEffect(() => {
    if (!flyToTarget || lastHandledNonceRef.current === flyToTarget.nonce) {
      return;
    }
    const mapInstance = mapRef.current?.getMap();
    if (!mapInstance) {
      return;
    }
    lastHandledNonceRef.current = flyToTarget.nonce;
    mapInstance.flyTo({
      center: [flyToTarget.lng, flyToTarget.lat],
      zoom: flyToTarget.zoom,
      duration: prefersReducedMotion() ? 0 : 750,
    });
  }, [flyToTarget]);

  // Defensive teardown to avoid React 19 Strict Mode WebGL2 context leaks.
  useEffect(() => {
    return () => {
      const instance = mapRef.current?.getMap();
      if (instance) {
        try {
          instance.remove();
        } catch {
          // react-map-gl may already have detached the map during unmount.
        }
      }
      mapRef.current = null;
    };
  }, []);

  const handleMapClick = useCallback(
    async (event: MapLayerMouseEvent) => {
      const clickedFeature = event.features?.[0];
      if (!clickedFeature) {
        onSelectIssue(null);
        return;
      }

      const props = clickedFeature.properties as
        | Record<string, unknown>
        | undefined;

      if (props?.cluster === true) {
        const clusterId = props.cluster_id;
        const geometry = clickedFeature.geometry;
        if (
          typeof clusterId !== 'number' ||
          geometry.type !== 'Point' ||
          !Array.isArray(geometry.coordinates)
        ) {
          return;
        }
        const mapInstance = mapRef.current?.getMap();
        const source = mapInstance?.getSource(CLUSTERED_SOURCE_ID) as
          | maplibregl.GeoJSONSource
          | undefined;
        if (!mapInstance || !source) {
          return;
        }

        try {
          const zoom = await source.getClusterExpansionZoom(clusterId);
          mapInstance.easeTo({
            center: [geometry.coordinates[0], geometry.coordinates[1]],
            zoom: Math.min(zoom, 17),
            duration: prefersReducedMotion() ? 0 : 450,
          });
        } catch {
          // Ignore transient zoom errors if source data changed mid-click.
        }
        return;
      }

      const issueId = props?.id;
      if (typeof issueId === 'string') {
        const matched = featureById.get(issueId) ?? null;
        onSelectIssue(matched);
      } else {
        onSelectIssue(null);
      }
    },
    [featureById, onSelectIssue],
  );

  const handleMouseEnter = useCallback(() => {
    const canvas = mapRef.current?.getMap()?.getCanvas();
    if (canvas) {
      canvas.style.cursor = 'pointer';
    }
  }, []);

  const handleMouseLeave = useCallback(() => {
    const canvas = mapRef.current?.getMap()?.getCanvas();
    if (canvas) {
      canvas.style.cursor = '';
    }
  }, []);

  const handleMapError = useCallback(() => {
    setTileError(true);
    setTileBannerDismissed(false);
    onTileErrorChange?.(true);
  }, [onTileErrorChange]);

  const handleMapLoad = useCallback(() => {
    setTileError(false);
    onTileErrorChange?.(false);
  }, [onTileErrorChange]);

  if (webgl2Supported === null) {
    return (
      <div
        className="flex h-full w-full items-center justify-center bg-muted/40"
        role="status"
        aria-live="polite"
      >
        <Skeleton className="h-full w-full rounded-none" />
        <span className="sr-only">{t.map.loadingCanvas}</span>
      </div>
    );
  }

  if (webgl2Supported === false) {
    return (
      <MapFallbackList
        features={featureCollection.features}
        reason="webgl_unsupported"
        onSelectIssue={(feature) => onSelectIssue(feature)}
        onResetFilters={onResetFilters}
      />
    );
  }

  return (
    <div data-lenis-prevent className="relative h-full w-full">
      <Map
        ref={mapRef}
        mapLib={maplibregl}
        mapStyle={mapStyleUrl}
        initialViewState={{
          bounds: DELHI_NCR_BOUNDS,
          fitBoundsOptions: { padding: 72 },
        }}
        interactiveLayerIds={['clusters', 'unclustered-point']}
        onClick={handleMapClick}
        onMouseEnter={handleMouseEnter}
        onMouseLeave={handleMouseLeave}
        onError={handleMapError}
        onLoad={handleMapLoad}
        attributionControl={{ compact: true }}
        reuseMaps={false}
        style={{ width: '100%', height: '100%' }}
      >
        {/* Separate unclustered GeoJSON source for accurate severity-weighted heatmap */}
        <Source
          id={HEATMAP_SOURCE_ID}
          type="geojson"
          data={featureCollection}
        >
          <Layer {...heatmapLayer} />
        </Source>

        {/* Native GeoJSON clustered source rendered above heatmap */}
        <Source
          id={CLUSTERED_SOURCE_ID}
          type="geojson"
          data={featureCollection}
          cluster={true}
          clusterMaxZoom={14}
          clusterRadius={50}
          clusterProperties={CLUSTER_PROPERTIES}
        >
          <Layer {...CLUSTER_LAYER} />
          <Layer {...CLUSTER_COUNT_LAYER} />
          <Layer {...unclusteredPointLayer} />
        </Source>

        <NavigationControl position="bottom-left" showCompass={false} />
        <ScaleControl position="bottom-left" unit="metric" />
      </Map>

      {tileError && !tileBannerDismissed && (
        <div
          role="status"
          className="pointer-events-auto absolute top-32 left-1/2 z-20 flex w-[calc(100%-1.5rem)] max-w-xl -translate-x-1/2 items-start gap-2.5 rounded-2xl border border-[var(--civic-orange-border)] bg-[var(--civic-orange-surface)] p-3 text-sm font-normal leading-[1.5] text-[var(--civic-orange)] shadow-[var(--shadow-card)] md:top-20"
        >
          <AlertTriangleIcon
            className="mt-0.5 size-4 shrink-0"
            aria-hidden="true"
          />
          <p className="min-w-0 flex-1">{t.map.tileErrorBanner}</p>
          <div className="flex shrink-0 items-center gap-1.5">
            {onSwitchToListView && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={onSwitchToListView}
                className="min-h-9 rounded-xl border-[var(--civic-orange-border)] bg-card px-2.5 text-sm font-semibold leading-[1.5] text-foreground hover:bg-muted"
              >
                <ListIcon className="size-4" aria-hidden="true" />
                {locale === 'hi' ? 'सूची दृश्य' : 'List view'}
              </Button>
            )}
            <button
              type="button"
              onClick={() => setTileBannerDismissed(true)}
              aria-label={t.map.closePreview}
              className="flex min-h-9 min-w-9 items-center justify-center rounded-xl text-[var(--civic-orange)] hover:bg-card/60 focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none"
            >
              <XIcon className="size-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export default CivicMapCanvas;
