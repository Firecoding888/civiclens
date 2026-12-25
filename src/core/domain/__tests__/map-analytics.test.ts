// @vitest-environment node
import { describe, expect, it } from 'vitest';

import {
  DELHI_NCR_LOCALITIES,
  searchLocalities,
} from '@/core/domain/delhi-ncr-localities';
import {
  formatSlaWindow,
  getJurisdictionRoutingHint,
  JURISDICTION_SLA_MAP,
} from '@/core/domain/jurisdictions';
import {
  computeAgencyBreakdown,
  computeCategoryBreakdown,
  computeHotspotClusters,
  computeMapAnalytics,
  computeSlaAgingBuckets,
  DEFAULT_MAP_FILTERS,
  DEFAULT_MAP_STYLE_URL,
  filterMapFeatures,
  hasActiveMapFilters,
  isSafeMapStyleUrl,
  resolveMapStyleUrl,
  type MapFeature,
} from '@/core/domain/map-analytics';
import type { Jurisdiction } from '@/core/domain/types';

function makeFeature(overrides: {
  id: string;
  category?: MapFeature['properties']['category'];
  open311Status?: MapFeature['properties']['open311Status'];
  workflowStatus?: MapFeature['properties']['workflowStatus'];
  severity?: number;
  wardZone?: string;
  jurisdiction?: Jurisdiction;
  evidenceCount?: number;
  confirmCount?: number;
  createdAtIso?: string;
  updatedAtIso?: string;
  coordinates?: [number, number];
}): MapFeature {
  return {
    type: 'Feature',
    geometry: {
      type: 'Point',
      coordinates: overrides.coordinates ?? [77.2195, 28.6328],
    },
    properties: {
      id: overrides.id,
      title: `Issue ${overrides.id}`,
      language: 'en',
      category: overrides.category ?? 'pothole',
      open311Status: overrides.open311Status ?? 'open',
      workflowStatus: overrides.workflowStatus ?? 'reported',
      severity: overrides.severity ?? 3,
      wardZone: overrides.wardZone ?? 'Connaught Place',
      areaLabel: 'Central Delhi',
      jurisdiction: overrides.jurisdiction ?? 'NDMC',
      evidenceCount: overrides.evidenceCount ?? 2,
      confirmCount: overrides.confirmCount ?? 4,
      previewAssetPath: '/seed-evidence/pothole-preview.svg',
      createdAtIso: overrides.createdAtIso ?? '2026-12-23T06:45:00.000Z',
      updatedAtIso: overrides.updatedAtIso ?? '2026-12-24T06:00:00.000Z',
    },
  };
}

describe('JURISDICTION_SLA_MAP', () => {
  const EXPECTED_AGENCIES: Jurisdiction[] = [
    'NDMC',
    'MCD',
    'PWD',
    'DJB',
    'DDA',
    'Noida Authority',
    'GMDA',
  ];

  it('covers all 7 Delhi NCR agencies with positive SLA hours, advisory flag, and EN/HI labels', () => {
    expect(Object.keys(JURISDICTION_SLA_MAP).sort()).toEqual(
      [...EXPECTED_AGENCIES].sort(),
    );

    for (const agency of EXPECTED_AGENCIES) {
      const meta = getJurisdictionRoutingHint(agency);
      expect(meta.code).toBe(agency);
      expect(meta.targetSlaHours).toBeGreaterThan(0);
      expect(meta.isAdvisory).toBe(true);
      expect(meta.nameEn.trim().length).toBeGreaterThan(0);
      expect(meta.nameHi.trim().length).toBeGreaterThan(0);
      expect(meta.scopeEn.trim().length).toBeGreaterThan(0);
      expect(meta.scopeHi.trim().length).toBeGreaterThan(0);
    }
  });

  it('formats SLA windows using Western numerals in EN and HI', () => {
    expect(formatSlaWindow(24, 'en')).toBe('24h (1d)');
    expect(formatSlaWindow(48, 'en')).toBe('48h (2d)');
    expect(formatSlaWindow(72, 'hi')).toBe('72 घंटे (3 दिन)');
    expect(formatSlaWindow(12, 'en')).toBe('12h');
    expect(formatSlaWindow(12, 'hi')).toBe('12 घंटे');
  });
});

describe('DELHI_NCR_LOCALITIES & searchLocalities', () => {
  it('contains 12 curated localities within valid Delhi NCR bounds', () => {
    expect(DELHI_NCR_LOCALITIES).toHaveLength(12);
    for (const loc of DELHI_NCR_LOCALITIES) {
      expect(loc.lat).toBeGreaterThanOrEqual(28.4);
      expect(loc.lat).toBeLessThanOrEqual(28.8);
      expect(loc.lng).toBeGreaterThanOrEqual(76.9);
      expect(loc.lng).toBeLessThanOrEqual(77.5);
      expect(loc.nameEn.trim().length).toBeGreaterThan(0);
      expect(loc.nameHi.trim().length).toBeGreaterThan(0);
    }
  });

  it('matches EN, HI, aliases, empty queries, and treats regex metacharacters literally', () => {
    expect(searchLocalities('')).toHaveLength(12);
    expect(searchLocalities('   ')).toHaveLength(12);
    expect(searchLocalities('Rajiv Chowk').map((l) => l.id)).toEqual([
      'connaught-place',
    ]);
    expect(searchLocalities('कनॉट').map((l) => l.id)).toEqual([
      'connaught-place',
    ]);
    expect(searchLocalities('dlf').map((l) => l.id)).toEqual(['gurugram']);
    expect(() => searchLocalities('[a-z]+')).not.toThrow();
    expect(searchLocalities('[a-z]+')).toEqual([]);
  });
});

describe('isSafeMapStyleUrl & resolveMapStyleUrl', () => {
  it('accepts https, pmtiles://https, relative single-slash, and localhost dev URLs', () => {
    expect(isSafeMapStyleUrl('https://tiles.openfreemap.org/styles/positron')).toBe(true);
    expect(isSafeMapStyleUrl('pmtiles://https://cdn.example.com/ncr.pmtiles')).toBe(true);
    expect(isSafeMapStyleUrl('/styles/local.json')).toBe(true);
    expect(isSafeMapStyleUrl('http://localhost:8080/style.json')).toBe(true);
    expect(isSafeMapStyleUrl('http://127.0.0.1:8080/style.json')).toBe(true);
  });

  it('rejects unsafe schemes, plain remote HTTP, protocol-relative, and traversal paths', () => {
    expect(isSafeMapStyleUrl('javascript:alert(1)')).toBe(false);
    expect(isSafeMapStyleUrl('data:application/json,{}')).toBe(false);
    expect(isSafeMapStyleUrl('http://evil.example.com/s.json')).toBe(false);
    expect(isSafeMapStyleUrl('//evil.example.com/s.json')).toBe(false);
    expect(isSafeMapStyleUrl('/../secret.json')).toBe(false);
    expect(isSafeMapStyleUrl('pmtiles://http://insecure.example.com/a.pmtiles')).toBe(false);
    expect(isSafeMapStyleUrl('')).toBe(false);
    expect(isSafeMapStyleUrl(null)).toBe(false);
  });

  it('falls back to DEFAULT_MAP_STYLE_URL for invalid inputs', () => {
    expect(resolveMapStyleUrl('javascript:alert(1)')).toBe(DEFAULT_MAP_STYLE_URL);
    expect(resolveMapStyleUrl(undefined)).toBe(DEFAULT_MAP_STYLE_URL);
    expect(resolveMapStyleUrl(' /styles/custom.json ')).toBe('/styles/custom.json');
  });
});

describe('filterMapFeatures', () => {
  const sample = [
    makeFeature({
      id: 'a',
      category: 'pothole',
      severity: 5,
      workflowStatus: 'reopened',
      jurisdiction: 'PWD',
    }),
    makeFeature({
      id: 'b',
      category: 'garbage',
      severity: 3,
      workflowStatus: 'in_progress',
      jurisdiction: 'MCD',
    }),
    makeFeature({
      id: 'c',
      category: 'water_leakage',
      severity: 4,
      workflowStatus: 'resolved',
      open311Status: 'closed',
      jurisdiction: 'DJB',
    }),
    makeFeature({
      id: 'd',
      category: 'pothole',
      severity: 2,
      workflowStatus: 'reported',
      jurisdiction: 'NDMC',
    }),
  ];

  it('filters by category, minSeverity, status, jurisdiction, combined, and resets cleanly', () => {
    expect(hasActiveMapFilters(DEFAULT_MAP_FILTERS)).toBe(false);
    expect(filterMapFeatures(sample, DEFAULT_MAP_FILTERS)).toHaveLength(4);

    expect(
      filterMapFeatures(sample, { ...DEFAULT_MAP_FILTERS, category: 'pothole' }).map(
        (f) => f.properties.id,
      ),
    ).toEqual(['a', 'd']);

    expect(
      filterMapFeatures(sample, { ...DEFAULT_MAP_FILTERS, minSeverity: 3 }).map(
        (f) => f.properties.id,
      ),
    ).toEqual(['a', 'b', 'c']);

    expect(
      filterMapFeatures(sample, { ...DEFAULT_MAP_FILTERS, minSeverity: 4 }).map(
        (f) => f.properties.id,
      ),
    ).toEqual(['a', 'c']);

    expect(
      filterMapFeatures(sample, { ...DEFAULT_MAP_FILTERS, minSeverity: 5 }).map(
        (f) => f.properties.id,
      ),
    ).toEqual(['a']);

    expect(
      filterMapFeatures(sample, { ...DEFAULT_MAP_FILTERS, status: 'resolved' }).map(
        (f) => f.properties.id,
      ),
    ).toEqual(['c']);

    expect(
      filterMapFeatures(sample, { ...DEFAULT_MAP_FILTERS, jurisdiction: 'MCD' }).map(
        (f) => f.properties.id,
      ),
    ).toEqual(['b']);

    const combined = {
      category: 'pothole' as const,
      minSeverity: 4 as const,
      status: 'reopened' as const,
      jurisdiction: 'PWD' as const,
    };
    expect(hasActiveMapFilters(combined)).toBe(true);
    expect(filterMapFeatures(sample, combined).map((f) => f.properties.id)).toEqual([
      'a',
    ]);
  });
});

describe('computeSlaAgingBuckets & map analytics', () => {
  const referenceIso = '2026-12-24T06:45:00.000Z';

  it('buckets open issues strictly by createdAtIso (ignoring newer updatedAtIso) and excludes closed issues', () => {
    const features = [
      makeFeature({
        id: 'lt24',
        open311Status: 'open',
        createdAtIso: '2026-12-23T18:45:00.000Z', // 12h old
        updatedAtIso: '2026-12-24T06:30:00.000Z',
      }),
      makeFeature({
        id: 'd1_3',
        open311Status: 'open',
        createdAtIso: '2026-12-22T06:45:00.000Z', // 48h old
        updatedAtIso: '2026-12-24T06:30:00.000Z', // recent update must NOT move bucket
      }),
      makeFeature({
        id: 'd3_7',
        open311Status: 'open',
        createdAtIso: '2026-12-19T06:45:00.000Z', // 5d old
        updatedAtIso: '2026-12-24T06:40:00.000Z',
      }),
      makeFeature({
        id: 'gt7d',
        open311Status: 'open',
        createdAtIso: '2026-12-15T06:45:00.000Z', // 9d old
        updatedAtIso: '2026-12-24T06:40:00.000Z',
      }),
      makeFeature({
        id: 'closed-old',
        open311Status: 'closed',
        workflowStatus: 'resolved',
        createdAtIso: '2026-12-10T06:45:00.000Z', // excluded because closed
        updatedAtIso: '2026-12-24T06:40:00.000Z',
      }),
    ];

    const buckets = computeSlaAgingBuckets(features, referenceIso);
    expect(buckets).toEqual([
      { key: 'lt24h', label: '<24h', count: 1 },
      { key: 'd1_3', label: '1-3d', count: 1 },
      { key: 'd3_7', label: '3-7d', count: 1 },
      { key: 'gt7d', label: '>7d', count: 1 },
    ]);
  });

  it('computes category breakdown, agency breakdown, and deterministic hotspot clusters with centroids', () => {
    const features = [
      makeFeature({
        id: 'cp-1',
        wardZone: 'Connaught Place',
        category: 'pothole',
        jurisdiction: 'NDMC',
        severity: 4,
        evidenceCount: 5,
        confirmCount: 10,
        coordinates: [77.21, 28.63],
      }),
      makeFeature({
        id: 'cp-2',
        wardZone: 'Connaught Place',
        category: 'pothole',
        jurisdiction: 'NDMC',
        severity: 3,
        evidenceCount: 3,
        confirmCount: 4,
        coordinates: [77.23, 28.65],
      }),
      makeFeature({
        id: 'gg-1',
        wardZone: 'Gurugram',
        category: 'drainage',
        jurisdiction: 'GMDA',
        severity: 5,
        evidenceCount: 2,
        confirmCount: 7,
        coordinates: [77.09, 28.49],
      }),
    ];

    expect(computeCategoryBreakdown(features)).toEqual([
      { key: 'pothole', count: 2, openCount: 2, evidenceTotal: 8 },
      { key: 'drainage', count: 1, openCount: 1, evidenceTotal: 2 },
    ]);

    expect(computeAgencyBreakdown(features)).toEqual([
      { key: 'NDMC', count: 2, openCount: 2, evidenceTotal: 8 },
      { key: 'GMDA', count: 1, openCount: 1, evidenceTotal: 2 },
    ]);

    const hotspots = computeHotspotClusters(features, 5);
    expect(hotspots).toEqual([
      {
        wardZone: 'Connaught Place',
        centroid: [77.22, 28.64],
        issueCount: 2,
        openCount: 2,
        totalEvidence: 8,
        maxSeverity: 4,
        primaryJurisdiction: 'NDMC',
        weightScore: 30, // 8*2 + 4*3 + 2
      },
      {
        wardZone: 'Gurugram',
        centroid: [77.09, 28.49],
        issueCount: 1,
        openCount: 1,
        totalEvidence: 2,
        maxSeverity: 5,
        primaryJurisdiction: 'GMDA',
        weightScore: 20, // 2*2 + 5*3 + 1
      },
    ]);

    const analytics = computeMapAnalytics(features, referenceIso);
    expect(analytics.openIssueCount).toBe(3);
    expect(analytics.closedIssueCount).toBe(0);
    expect(analytics.totalEvidence).toBe(10);
    expect(analytics.totalConfirmations).toBe(21);
    expect(analytics.hotspots[0].wardZone).toBe('Connaught Place');
  });
});
