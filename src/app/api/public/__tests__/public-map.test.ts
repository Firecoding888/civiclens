// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { GET as getPublicMapRoute } from '@/app/api/public/map/route';
import { resetAdapterCache } from '@/core/adapters';

const FORBIDDEN_KEYS = new Set([
  'email',
  'phone',
  'userId',
  'reporterId',
  'cognitoSub',
  's3Key',
  'internalNote',
  'actorUserId',
]);

function findForbiddenKeys(value: unknown, trail = '$'): string[] {
  const hits: string[] = [];
  if (Array.isArray(value)) {
    value.forEach((item, idx) => {
      hits.push(...findForbiddenKeys(item, `${trail}[${idx}]`));
    });
    return hits;
  }
  if (value && typeof value === 'object') {
    for (const [key, child] of Object.entries(value)) {
      if (FORBIDDEN_KEYS.has(key)) {
        hits.push(`${trail}.${key}`);
      }
      hits.push(...findForbiddenKeys(child, `${trail}.${key}`));
    }
  }
  return hits;
}

describe('GET /api/public/map', () => {
  beforeEach(() => {
    resetAdapterCache();
    vi.stubEnv('NODE_ENV', 'test');
    vi.stubEnv('DATA_SOURCE', 'local');
    vi.stubEnv('AI_MODE', 'mock');
    vi.stubEnv('STORAGE_MODE', 'local');
    vi.stubEnv('AUTH_MODE', 'local');
  });

  afterEach(() => {
    resetAdapterCache();
    vi.unstubAllEnvs();
  });

  it('returns 21 active Delhi NCR GeoJSON features, mergedClusterCount=1, 61% noise reduction, and zero PII', async () => {
    const res = await getPublicMapRoute();
    expect(res.status).toBe(200);
    expect(res.headers.get('Cache-Control')).toBe('no-store');

    const body = await res.json();
    expect(body.type).toBe('FeatureCollection');
    expect(body.features).toHaveLength(21);
    expect(body.mergedClusterCount).toBe(1);
    expect(body.stats).toMatchObject({
      canonicalIssues: 21,
      totalEvidenceReports: 54,
      duplicatesConsolidated: 33,
      noiseReductionPercent: 61,
      activeWards: 6,
    });

    for (const feature of body.features) {
      expect(feature.type).toBe('Feature');
      expect(feature.geometry.type).toBe('Point');
      const [lng, lat] = feature.geometry.coordinates;
      expect(lng).toBeGreaterThanOrEqual(77.0);
      expect(lng).toBeLessThanOrEqual(77.45);
      expect(lat).toBeGreaterThanOrEqual(28.45);
      expect(lat).toBeLessThanOrEqual(28.76);

      expect(feature.properties.workflowStatus).not.toBe('merged');
      expect(Number.isNaN(Date.parse(feature.properties.createdAtIso))).toBe(false);
      expect(feature.properties.previewAssetPath).toMatch(/^\/seed-evidence\//);
    }

    expect(body.analytics.openIssueCount).toBe(18);
    expect(body.analytics.closedIssueCount).toBe(3);
    expect(body.analytics.hotspots.length).toBeGreaterThan(0);

    expect(findForbiddenKeys(body)).toEqual([]);
    expect(JSON.stringify(body)).not.toContain('INTERNAL-TRIAGE-NOTE-ONLY');
  });
});
