import { z } from 'zod';

import {
  mapWorkflowToSampleStatus,
  Open311StatusSchema,
  PublicAssetPathSchema,
  WorkflowStatusSchema,
} from '@/core/domain/public-dto';
import {
  ImpactStatsSchema,
  IssueCategorySchema,
  JurisdictionSchema,
  LanguageCodeSchema,
  SafeIdSchema,
  type IssueCategory,
  type IssueStatus,
  type Jurisdiction,
} from '@/core/domain/types';

export const DEFAULT_MAP_STYLE_URL = 'https://tiles.openfreemap.org/styles/positron';

/** GeoJSON coordinate order: [lng, lat]. */
export const DELHI_NCR_CENTER: [number, number] = [77.211, 28.6025];

/** GeoJSON bounding box: [[minLng, minLat], [maxLng, maxLat]]. */
export const DELHI_NCR_BOUNDS: [[number, number], [number, number]] = [
  [77.02, 28.46],
  [77.4, 28.74],
];

export interface MapFilters {
  category: IssueCategory | 'all';
  minSeverity: 'all' | 3 | 4 | 5;
  status: IssueStatus | 'all';
  jurisdiction: Jurisdiction | 'all';
}

export const DEFAULT_MAP_FILTERS: MapFilters = {
  category: 'all',
  minSeverity: 'all',
  status: 'all',
  jurisdiction: 'all',
};

export function hasActiveMapFilters(filters: MapFilters): boolean {
  return (
    filters.category !== 'all' ||
    filters.minSeverity !== 'all' ||
    filters.status !== 'all' ||
    filters.jurisdiction !== 'all'
  );
}

/**
 * Validates MapLibre style URLs before passing them to the client engine.
 * Permits only https:, pmtiles://https://, local dev http://localhost|127.0.0.1,
 * or safe same-origin relative paths starting with a single '/'.
 */
export function isSafeMapStyleUrl(candidate?: string | null): boolean {
  if (!candidate) {
    return false;
  }
  const value = candidate.trim();
  if (value.length === 0) {
    return false;
  }
  if (/[\r\n\t]/.test(value) || value.includes('\\')) {
    return false;
  }

  if (value.startsWith('/')) {
    if (value.startsWith('//') || value.includes('..')) {
      return false;
    }
    return true;
  }

  if (value.toLowerCase().startsWith('pmtiles://')) {
    const inner = value.slice('pmtiles://'.length);
    try {
      const parsed = new URL(inner);
      return parsed.protocol === 'https:';
    } catch {
      return false;
    }
  }

  try {
    const parsed = new URL(value);
    if (parsed.protocol === 'https:') {
      return true;
    }
    if (
      parsed.protocol === 'http:' &&
      (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1')
    ) {
      return true;
    }
    return false;
  } catch {
    return false;
  }
}

export function resolveMapStyleUrl(candidate?: string | null): string {
  if (isSafeMapStyleUrl(candidate)) {
    return candidate!.trim();
  }
  return DEFAULT_MAP_STYLE_URL;
}

export const MapIssuePropertiesSchema = z
  .object({
    id: SafeIdSchema,
    title: z.string().min(1),
    language: LanguageCodeSchema,
    category: IssueCategorySchema,
    open311Status: Open311StatusSchema,
    workflowStatus: WorkflowStatusSchema,
    severity: z.number().int().min(1).max(5),
    wardZone: z.string().min(1),
    areaLabel: z.string().min(1),
    jurisdiction: JurisdictionSchema,
    evidenceCount: z.number().int().min(0),
    confirmCount: z.number().int().min(0),
    previewAssetPath: PublicAssetPathSchema,
    createdAtIso: z.string().datetime(),
    updatedAtIso: z.string().datetime(),
  })
  .strict();

export const MapPointGeometrySchema = z
  .object({
    type: z.literal('Point'),
    coordinates: z.tuple([
      z.number().finite().min(-180).max(180),
      z.number().finite().min(-90).max(90),
    ]),
  })
  .strict();

export const MapFeatureSchema = z
  .object({
    type: z.literal('Feature'),
    geometry: MapPointGeometrySchema,
    properties: MapIssuePropertiesSchema,
  })
  .strict();

export const MapFeatureCollectionSchema = z
  .object({
    type: z.literal('FeatureCollection'),
    features: z.array(MapFeatureSchema),
  })
  .strict();

export const SlaAgingBucketKeySchema = z.enum(['lt24h', 'd1_3', 'd3_7', 'gt7d']);

export const SlaAgingBucketSchema = z
  .object({
    key: SlaAgingBucketKeySchema,
    label: z.string().min(1),
    count: z.number().int().min(0),
  })
  .strict();

export const BreakdownEntrySchema = z
  .object({
    key: z.string().min(1),
    count: z.number().int().min(0),
    openCount: z.number().int().min(0),
    evidenceTotal: z.number().int().min(0),
  })
  .strict();

export const HotspotClusterSchema = z
  .object({
    wardZone: z.string().min(1),
    centroid: z.tuple([
      z.number().finite().min(-180).max(180),
      z.number().finite().min(-90).max(90),
    ]),
    issueCount: z.number().int().min(1),
    openCount: z.number().int().min(0),
    totalEvidence: z.number().int().min(0),
    maxSeverity: z.number().int().min(1).max(5),
    primaryJurisdiction: JurisdictionSchema,
    weightScore: z.number().int().min(0),
  })
  .strict();

export const MapAnalyticsSchema = z
  .object({
    openIssueCount: z.number().int().min(0),
    closedIssueCount: z.number().int().min(0),
    totalEvidence: z.number().int().min(0),
    totalConfirmations: z.number().int().min(0),
    slaAgingBuckets: z.array(SlaAgingBucketSchema),
    categoryBreakdown: z.array(BreakdownEntrySchema),
    agencyBreakdown: z.array(BreakdownEntrySchema),
    hotspots: z.array(HotspotClusterSchema),
  })
  .strict();

export const PublicMapPayloadSchema = z
  .object({
    type: z.literal('FeatureCollection'),
    features: z.array(MapFeatureSchema),
    stats: ImpactStatsSchema,
    mergedClusterCount: z.number().int().min(0),
    analytics: MapAnalyticsSchema,
    generatedAtIso: z.string().datetime(),
  })
  .strict();

export type MapIssueProperties = z.infer<typeof MapIssuePropertiesSchema>;
export type MapFeature = z.infer<typeof MapFeatureSchema>;
export type MapFeatureCollection = z.infer<typeof MapFeatureCollectionSchema>;
export type SlaAgingBucketKey = z.infer<typeof SlaAgingBucketKeySchema>;
export type SlaAgingBucket = z.infer<typeof SlaAgingBucketSchema>;
export type BreakdownEntry = z.infer<typeof BreakdownEntrySchema>;
export type HotspotCluster = z.infer<typeof HotspotClusterSchema>;
export type MapAnalytics = z.infer<typeof MapAnalyticsSchema>;
export type PublicMapPayload = z.infer<typeof PublicMapPayloadSchema>;

export function filterMapFeatures(
  features: readonly MapFeature[],
  filters: MapFilters,
): MapFeature[] {
  return features.filter((feature) => {
    const props = feature.properties;
    if (filters.category !== 'all' && props.category !== filters.category) {
      return false;
    }
    if (filters.minSeverity !== 'all' && props.severity < filters.minSeverity) {
      return false;
    }
    if (filters.status !== 'all') {
      const sampleStatus = mapWorkflowToSampleStatus(props.workflowStatus);
      if (sampleStatus !== filters.status) {
        return false;
      }
    }
    if (
      filters.jurisdiction !== 'all' &&
      props.jurisdiction !== filters.jurisdiction
    ) {
      return false;
    }
    return true;
  });
}

const HOUR_MS = 3_600_000;

/**
 * Computes SLA aging buckets strictly across OPEN issues using `createdAtIso`
 * (never `updatedAtIso`) relative to an injectable `referenceIso`.
 */
export function computeSlaAgingBuckets(
  features: readonly MapFeature[],
  referenceIso: string,
): SlaAgingBucket[] {
  const referenceMs = new Date(referenceIso).getTime();
  const counts: Record<SlaAgingBucketKey, number> = {
    lt24h: 0,
    d1_3: 0,
    d3_7: 0,
    gt7d: 0,
  };

  for (const feature of features) {
    if (feature.properties.open311Status !== 'open') {
      continue;
    }
    const createdMs = new Date(feature.properties.createdAtIso).getTime();
    const ageHours = Math.max(0, (referenceMs - createdMs) / HOUR_MS);

    if (ageHours < 24) {
      counts.lt24h += 1;
    } else if (ageHours < 72) {
      counts.d1_3 += 1;
    } else if (ageHours < 168) {
      counts.d3_7 += 1;
    } else {
      counts.gt7d += 1;
    }
  }

  return [
    { key: 'lt24h', label: '<24h', count: counts.lt24h },
    { key: 'd1_3', label: '1-3d', count: counts.d1_3 },
    { key: 'd3_7', label: '3-7d', count: counts.d3_7 },
    { key: 'gt7d', label: '>7d', count: counts.gt7d },
  ];
}

function computeBreakdownByKey(
  features: readonly MapFeature[],
  keySelector: (feature: MapFeature) => string,
): BreakdownEntry[] {
  const buckets = new Map<
    string,
    { count: number; openCount: number; evidenceTotal: number }
  >();

  for (const feature of features) {
    const key = keySelector(feature);
    const current = buckets.get(key) ?? {
      count: 0,
      openCount: 0,
      evidenceTotal: 0,
    };
    current.count += 1;
    if (feature.properties.open311Status === 'open') {
      current.openCount += 1;
    }
    current.evidenceTotal += feature.properties.evidenceCount;
    buckets.set(key, current);
  }

  return [...buckets.entries()]
    .map(([key, value]) => ({
      key,
      count: value.count,
      openCount: value.openCount,
      evidenceTotal: value.evidenceTotal,
    }))
    .sort((a, b) => {
      if (b.count !== a.count) {
        return b.count - a.count;
      }
      if (b.evidenceTotal !== a.evidenceTotal) {
        return b.evidenceTotal - a.evidenceTotal;
      }
      return a.key.localeCompare(b.key);
    });
}

export function computeCategoryBreakdown(
  features: readonly MapFeature[],
): BreakdownEntry[] {
  return computeBreakdownByKey(features, (feature) => feature.properties.category);
}

export function computeAgencyBreakdown(
  features: readonly MapFeature[],
): BreakdownEntry[] {
  return computeBreakdownByKey(
    features,
    (feature) => feature.properties.jurisdiction,
  );
}

export function computeHotspotClusters(
  features: readonly MapFeature[],
  limit = 5,
): HotspotCluster[] {
  const groups = new Map<
    string,
    {
      lngSum: number;
      latSum: number;
      issueCount: number;
      openCount: number;
      totalEvidence: number;
      maxSeverity: number;
      jurisdictionCounts: Map<Jurisdiction, number>;
    }
  >();

  for (const feature of features) {
    const [lng, lat] = feature.geometry.coordinates;
    const props = feature.properties;
    const existing = groups.get(props.wardZone) ?? {
      lngSum: 0,
      latSum: 0,
      issueCount: 0,
      openCount: 0,
      totalEvidence: 0,
      maxSeverity: 1,
      jurisdictionCounts: new Map<Jurisdiction, number>(),
    };

    existing.lngSum += lng;
    existing.latSum += lat;
    existing.issueCount += 1;
    if (props.open311Status === 'open') {
      existing.openCount += 1;
    }
    existing.totalEvidence += props.evidenceCount;
    if (props.severity > existing.maxSeverity) {
      existing.maxSeverity = props.severity;
    }
    existing.jurisdictionCounts.set(
      props.jurisdiction,
      (existing.jurisdictionCounts.get(props.jurisdiction) ?? 0) + 1,
    );

    groups.set(props.wardZone, existing);
  }

  const safeLimit = Number.isFinite(limit) ? Math.max(0, Math.floor(limit)) : 5;

  return [...groups.entries()]
    .map(([wardZone, group]) => {
      const sortedJurisdictions = [...group.jurisdictionCounts.entries()].sort(
        (a, b) => {
          if (b[1] !== a[1]) {
            return b[1] - a[1];
          }
          return a[0].localeCompare(b[0]);
        },
      );
      const primaryJurisdiction = sortedJurisdictions[0][0];
      const averageLng = Number((group.lngSum / group.issueCount).toFixed(6));
      const averageLat = Number((group.latSum / group.issueCount).toFixed(6));
      const weightScore =
        group.totalEvidence * 2 + group.maxSeverity * 3 + group.openCount;

      return {
        wardZone,
        centroid: [averageLng, averageLat] as [number, number],
        issueCount: group.issueCount,
        openCount: group.openCount,
        totalEvidence: group.totalEvidence,
        maxSeverity: group.maxSeverity,
        primaryJurisdiction,
        weightScore,
      };
    })
    .sort((a, b) => {
      if (b.weightScore !== a.weightScore) {
        return b.weightScore - a.weightScore;
      }
      if (b.totalEvidence !== a.totalEvidence) {
        return b.totalEvidence - a.totalEvidence;
      }
      return a.wardZone.localeCompare(b.wardZone);
    })
    .slice(0, safeLimit);
}

export function computeMapAnalytics(
  features: readonly MapFeature[],
  referenceIso: string,
): MapAnalytics {
  let openIssueCount = 0;
  let closedIssueCount = 0;
  let totalEvidence = 0;
  let totalConfirmations = 0;

  for (const feature of features) {
    if (feature.properties.open311Status === 'open') {
      openIssueCount += 1;
    } else {
      closedIssueCount += 1;
    }
    totalEvidence += feature.properties.evidenceCount;
    totalConfirmations += feature.properties.confirmCount;
  }

  return MapAnalyticsSchema.parse({
    openIssueCount,
    closedIssueCount,
    totalEvidence,
    totalConfirmations,
    slaAgingBuckets: computeSlaAgingBuckets(features, referenceIso),
    categoryBreakdown: computeCategoryBreakdown(features),
    agencyBreakdown: computeAgencyBreakdown(features),
    hotspots: computeHotspotClusters(features, 5),
  });
}
