'use client';

import * as maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import {
  CrosshairIcon,
  MapPinIcon,
  SearchIcon,
} from 'lucide-react';
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';
import Map, {
  Marker,
  NavigationControl,
  type MapLayerMouseEvent,
  type MapRef,
  type MarkerDragEvent,
} from 'react-map-gl/maplibre';
import { Badge } from '@/components/ui/badge';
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
  DELHI_NCR_LOCALITIES,
  searchLocalities,
} from '@/core/domain/delhi-ncr-localities';
import {
  formatSlaWindow,
  JURISDICTION_SLA_MAP,
} from '@/core/domain/jurisdictions';
import {
  DELHI_NCR_BOUNDS,
  resolveMapStyleUrl,
} from '@/core/domain/map-analytics';
import {
  DELHI_NCR_LAT_MAX,
  DELHI_NCR_LAT_MIN,
  DELHI_NCR_LNG_MAX,
  DELHI_NCR_LNG_MIN,
  inferWardAndJurisdiction,
} from '@/core/domain/report-intake';
import { useI18n } from '@/lib/i18n/I18nProvider';

export interface ReportLocationPickerProps {
  lat: number;
  lng: number;
  onChange: (coords: { lat: number; lng: number }) => void;
}

const CONNAUGHT_PLACE_COORDS = {
  lat: 28.6328,
  lng: 77.2195,
} as const;

let pickerWorkerConfigured = false;
let cachedPickerWebGL2: boolean | null = null;

function ensureMapLibreWorkerUrl(): void {
  if (typeof window === 'undefined' || pickerWorkerConfigured) {
    return;
  }
  pickerWorkerConfigured = true;
  try {
    const workerUrl = new URL(
      'maplibre-gl/dist/maplibre-gl-worker.mjs',
      import.meta.url,
    ).toString();
    maplibregl.setWorkerUrl(workerUrl);
  } catch {
    // Allow MapLibre default behavior if worker URL resolution fails in test/non-module runtimes.
  }
}

function checkWebGL2Support(): boolean {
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

function getWebGL2Snapshot(): boolean {
  if (cachedPickerWebGL2 === null) {
    cachedPickerWebGL2 = checkWebGL2Support();
  }
  return cachedPickerWebGL2;
}

function clampCoord(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Number(Math.min(max, Math.max(min, value)).toFixed(5));
}

export function ReportLocationPicker({
  lat,
  lng,
  onChange,
}: ReportLocationPickerProps) {
  const { locale, t } = useI18n();
  const mapRef = useRef<MapRef | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [forceManualMode, setForceManualMode] = useState(false);
  const [isLocating, setIsLocating] = useState(false);
  const [gpsNotice, setGpsNotice] = useState<string | null>(null);
  const [tileError, setTileError] = useState(false);

  const webgl2Supported = useSyncExternalStore(
    subscribeNoop,
    getWebGL2Snapshot,
    () => null,
  );

  const mapStyleUrl = useMemo(
    () => resolveMapStyleUrl(process.env.NEXT_PUBLIC_MAP_STYLE_URL),
    [],
  );

  const matches = useMemo(
    () => searchLocalities(searchQuery),
    [searchQuery],
  );

  const routingHint = useMemo(
    () => inferWardAndJurisdiction(lat, lng),
    [lat, lng],
  );

  const jurisdictionMeta = JURISDICTION_SLA_MAP[routingHint.jurisdiction];
  const slaWindow = formatSlaWindow(jurisdictionMeta.targetSlaHours, locale);

  const useInteractiveMap = webgl2Supported === true && !forceManualMode;

  if (useInteractiveMap) {
    ensureMapLibreWorkerUrl();
  }

  useEffect(() => {
    return () => {
      const instance = mapRef.current?.getMap();
      if (instance) {
        try {
          instance.remove();
        } catch {
          // react-map-gl may already have detached the map.
        }
      }
      mapRef.current = null;
    };
  }, []);

  const flyTo = useCallback((nextLat: number, nextLng: number, zoom = 14.5) => {
    const mapInstance = mapRef.current?.getMap();
    if (mapInstance) {
      mapInstance.flyTo({
        center: [nextLng, nextLat],
        zoom,
        duration: 500,
      });
    }
  }, []);

  const applyCoordinates = useCallback(
    (nextLat: number, nextLng: number, shouldFly = false) => {
      const safeLat = clampCoord(nextLat, DELHI_NCR_LAT_MIN, DELHI_NCR_LAT_MAX);
      const safeLng = clampCoord(nextLng, DELHI_NCR_LNG_MIN, DELHI_NCR_LNG_MAX);
      onChange({ lat: safeLat, lng: safeLng });
      if (shouldFly) {
        flyTo(safeLat, safeLng);
      }
    },
    [flyTo, onChange],
  );

  const handleMapClick = useCallback(
    (event: MapLayerMouseEvent) => {
      const { lng: clickLng, lat: clickLat } = event.lngLat;
      setGpsNotice(null);
      applyCoordinates(clickLat, clickLng, false);
    },
    [applyCoordinates],
  );

  const handleMarkerDragEnd = useCallback(
    (event: MarkerDragEvent) => {
      const { lng: nextLng, lat: nextLat } = event.lngLat;
      setGpsNotice(null);
      applyCoordinates(nextLat, nextLng, false);
    },
    [applyCoordinates],
  );

  const handleUseMyLocation = useCallback(() => {
    setGpsNotice(null);
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setGpsNotice(t.reportWizard.gpsFallbackNotice);
      applyCoordinates(CONNAUGHT_PLACE_COORDS.lat, CONNAUGHT_PLACE_COORDS.lng, true);
      return;
    }

    setIsLocating(true);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setIsLocating(false);
        const { latitude, longitude } = position.coords;
        const withinDelhiNcr =
          latitude >= DELHI_NCR_LAT_MIN &&
          latitude <= DELHI_NCR_LAT_MAX &&
          longitude >= DELHI_NCR_LNG_MIN &&
          longitude <= DELHI_NCR_LNG_MAX;

        if (withinDelhiNcr) {
          applyCoordinates(latitude, longitude, true);
        } else {
          setGpsNotice(t.reportWizard.gpsFallbackNotice);
          applyCoordinates(CONNAUGHT_PLACE_COORDS.lat, CONNAUGHT_PLACE_COORDS.lng, true);
        }
      },
      () => {
        setIsLocating(false);
        setGpsNotice(t.reportWizard.gpsFallbackNotice);
        applyCoordinates(CONNAUGHT_PLACE_COORDS.lat, CONNAUGHT_PLACE_COORDS.lng, true);
      },
      { enableHighAccuracy: true, timeout: 8000 },
    );
  }, [applyCoordinates, t.reportWizard.gpsFallbackNotice]);

  const handleLocalitySelect = useCallback(
    (localityId: string) => {
      const match = DELHI_NCR_LOCALITIES.find((loc) => loc.id === localityId);
      if (!match) return;
      setGpsNotice(null);
      setSearchQuery(locale === 'hi' ? match.nameHi : match.nameEn);
      setShowSuggestions(false);
      applyCoordinates(match.lat, match.lng, true);
    },
    [applyCoordinates, locale],
  );

  const selectedLocalityId = useMemo(() => {
    let best = DELHI_NCR_LOCALITIES[0].id;
    let bestDist = Number.POSITIVE_INFINITY;
    for (const loc of DELHI_NCR_LOCALITIES) {
      const d = (loc.lat - lat) ** 2 + (loc.lng - lng) ** 2;
      if (d < bestDist) {
        bestDist = d;
        best = loc.id;
      }
    }
    return best;
  }, [lat, lng]);

  return (
    <div className="min-w-0 max-w-full space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-0 flex-1 basis-56">
          <SearchIcon
            aria-hidden="true"
            className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
          />
          <Input
            type="search"
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              setShowSuggestions(true);
            }}
            onFocus={() => setShowSuggestions(true)}
            onBlur={() => {
              window.setTimeout(() => setShowSuggestions(false), 150);
            }}
            placeholder={t.reportWizard.localitySearchPlaceholder}
            aria-label={t.reportWizard.localitySearchPlaceholder}
            className="min-h-12 w-full rounded-xl pl-9 text-[16px] leading-[1.5] md:text-[14px]"
          />
          {showSuggestions && matches.length > 0 && (
            <ul
              role="listbox"
              data-lenis-prevent
              className="absolute top-[calc(100%+4px)] right-0 left-0 z-30 max-h-56 overflow-y-auto rounded-xl border border-border bg-card p-1 shadow-[var(--shadow-card)]"
            >
              {matches.map((loc) => (
                <li key={loc.id} role="option" aria-selected={selectedLocalityId === loc.id}>
                  <button
                    type="button"
                    onMouseDown={(e) => {
                      e.preventDefault();
                      handleLocalitySelect(loc.id);
                    }}
                    className="flex min-h-11 w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-left text-[14px] leading-[1.5] text-foreground hover:bg-muted focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none"
                  >
                    <span className="min-w-0 break-words [overflow-wrap:anywhere]" lang={locale === 'hi' ? 'hi' : undefined}>
                      {locale === 'hi' ? loc.nameHi : loc.nameEn}
                    </span>
                    <span className="shrink-0 text-[14px] text-muted-foreground tabular-nums">
                      {loc.lat.toFixed(3)}, {loc.lng.toFixed(3)}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        <Button
          type="button"
          variant="outline"
          onClick={handleUseMyLocation}
          disabled={isLocating}
          className="min-h-12 shrink-0 rounded-xl px-4 text-[14px] leading-[1.5] font-semibold"
        >
          <CrosshairIcon aria-hidden="true" className="size-4" />
          <span>
            {isLocating
              ? t.reportWizard.locatingLabel
              : t.reportWizard.useMyLocation}
          </span>
        </Button>

        {webgl2Supported === true && (
          <Button
            type="button"
            variant="ghost"
            onClick={() => setForceManualMode((prev) => !prev)}
            className="min-h-12 shrink-0 rounded-xl px-3 text-[14px] leading-[1.5] font-semibold text-muted-foreground hover:text-foreground"
          >
            {forceManualMode
              ? locale === 'hi'
                ? 'मैप दिखाएं'
                : 'Show Map'
              : locale === 'hi'
                ? 'मैनुअल निर्देशांक'
                : 'Manual Entry'}
          </Button>
        )}
      </div>

      {gpsNotice && (
        <p
          role="status"
          className="min-w-0 rounded-xl border border-[var(--civic-orange-border)] bg-[var(--civic-orange-surface)] px-3 py-2 text-[14px] leading-[1.5] text-[var(--civic-orange)] break-words [overflow-wrap:anywhere]"
        >
          {gpsNotice}
        </p>
      )}

      {useInteractiveMap ? (
        <div
          data-lenis-prevent
          className="relative h-64 w-full min-w-0 max-w-full overflow-hidden rounded-2xl border border-border bg-muted/40 sm:h-72"
        >
          <Map
            ref={mapRef}
            mapLib={maplibregl}
            mapStyle={mapStyleUrl}
            initialViewState={{
              longitude: lng,
              latitude: lat,
              zoom: 13.5,
              bounds: DELHI_NCR_BOUNDS,
              fitBoundsOptions: { padding: 36 },
            }}
            onClick={handleMapClick}
            onError={() => setTileError(true)}
            onLoad={() => setTileError(false)}
            attributionControl={{ compact: true }}
            reuseMaps={false}
            style={{ width: '100%', height: '100%' }}
          >
            <Marker
              longitude={lng}
              latitude={lat}
              draggable
              onDragEnd={handleMarkerDragEnd}
              anchor="bottom"
            >
              <div
                aria-label={t.reportWizard.locationHeading}
                className="flex size-9 items-center justify-center rounded-full border-2 border-card bg-primary text-primary-foreground shadow-[var(--shadow-card)]"
              >
                <MapPinIcon aria-hidden="true" className="size-5" />
              </div>
            </Marker>
            <NavigationControl position="bottom-left" showCompass={false} />
          </Map>
          {tileError && (
            <div
              role="status"
              className="absolute top-3 right-3 left-3 rounded-xl border border-[var(--civic-orange-border)] bg-[var(--civic-orange-surface)] px-3 py-2 text-[14px] leading-[1.5] text-[var(--civic-orange)]"
            >
              {t.reportWizard.webglFallbackNotice}
            </div>
          )}
        </div>
      ) : (
        <div className="min-w-0 max-w-full space-y-3 rounded-2xl border border-border bg-muted/40 p-4">
          <p className="text-[14px] leading-[1.5] text-muted-foreground break-words [overflow-wrap:anywhere]">
            {t.reportWizard.webglFallbackNotice}
          </p>

          <div className="space-y-1.5">
            <label
              htmlFor="report-locality-fallback"
              className="block text-[14px] leading-[1.5] font-semibold text-foreground"
            >
              {t.map.localityLabel}
            </label>
            <Select value={selectedLocalityId} onValueChange={handleLocalitySelect}>
              <SelectTrigger
                id="report-locality-fallback"
                className="min-h-12 w-full rounded-xl bg-card px-3 text-[16px] leading-[1.5] md:text-[14px]"
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent data-lenis-prevent>
                {DELHI_NCR_LOCALITIES.map((loc) => (
                  <SelectItem
                    key={loc.id}
                    value={loc.id}
                    className="min-h-11 text-[14px] leading-[1.5]"
                  >
                    {locale === 'hi' ? loc.nameHi : loc.nameEn}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,180px),1fr))] gap-3">
            <div className="min-w-0 space-y-1.5">
              <label
                htmlFor="report-manual-lat"
                className="block text-[14px] leading-[1.5] font-semibold text-foreground"
              >
                {t.reportWizard.manualLatLabel}
              </label>
              <Input
                id="report-manual-lat"
                type="number"
                step="0.0001"
                min={DELHI_NCR_LAT_MIN}
                max={DELHI_NCR_LAT_MAX}
                value={lat}
                onChange={(e) => {
                  const next = Number.parseFloat(e.target.value);
                  if (Number.isFinite(next)) {
                    applyCoordinates(next, lng, false);
                  }
                }}
                className="min-h-12 rounded-xl bg-card text-[16px] leading-[1.5] tabular-nums md:text-[14px]"
              />
            </div>

            <div className="min-w-0 space-y-1.5">
              <label
                htmlFor="report-manual-lng"
                className="block text-[14px] leading-[1.5] font-semibold text-foreground"
              >
                {t.reportWizard.manualLngLabel}
              </label>
              <Input
                id="report-manual-lng"
                type="number"
                step="0.0001"
                min={DELHI_NCR_LNG_MIN}
                max={DELHI_NCR_LNG_MAX}
                value={lng}
                onChange={(e) => {
                  const next = Number.parseFloat(e.target.value);
                  if (Number.isFinite(next)) {
                    applyCoordinates(lat, next, false);
                  }
                }}
                className="min-h-12 rounded-xl bg-card text-[16px] leading-[1.5] tabular-nums md:text-[14px]"
              />
            </div>
          </div>
        </div>
      )}

      <div className="flex min-w-0 flex-wrap items-center justify-between gap-2 rounded-xl border border-mint-border bg-mint px-3.5 py-2.5">
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <MapPinIcon aria-hidden="true" className="size-4 shrink-0 text-mint-ink" />
          <span className="min-w-0 text-[14px] leading-[1.5] font-semibold text-foreground break-words [overflow-wrap:anywhere]">
            {t.reportWizard.jurisdictionPreviewTemplate
              .replace('{ward}', routingHint.wardZone)
              .replace('{agency}', routingHint.jurisdiction)}
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Badge className="min-h-6 rounded-full border border-mint-border bg-card px-2.5 py-0.5 text-[14px] leading-[1.5] font-semibold text-mint-ink tabular-nums">
            {routingHint.jurisdiction} · {slaWindow}
          </Badge>
          <span className="text-[14px] leading-[1.5] text-muted-foreground tabular-nums">
            {lat.toFixed(4)}, {lng.toFixed(4)}
          </span>
        </div>
      </div>
    </div>
  );
}

export default ReportLocationPicker;
