// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const { getServerSessionMock } = vi.hoisted(() => ({
  getServerSessionMock: vi.fn(),
}));

vi.mock('@/lib/auth/session', () => ({
  getServerSession: () => getServerSessionMock(),
}));

import { GET as dashboardGET } from '@/app/api/resident/dashboard/route';
import { getPorts, resetAdapterCache } from '@/core/adapters';
import { resetLocalStore } from '@/core/adapters/local/store';
import { ResidentDashboardDTOSchema } from '@/core/domain/resident-dashboard';
import { DEMO_PERSONA_IDS } from '@/core/seed/delhi-ncr';

function collectObjectKeys(value: unknown, out = new Set<string>()): Set<string> {
  if (Array.isArray(value)) {
    for (const item of value) {
      collectObjectKeys(item, out);
    }
  } else if (value !== null && typeof value === 'object') {
    for (const [key, nested] of Object.entries(value)) {
      out.add(key);
      collectObjectKeys(nested, out);
    }
  }
  return out;
}

describe('GET /api/resident/dashboard', () => {
  beforeEach(() => {
    resetAdapterCache();
    resetLocalStore();
    getServerSessionMock.mockReset();
    vi.stubEnv('NODE_ENV', 'test');
    vi.stubEnv('DATA_SOURCE', 'local');
    vi.stubEnv('AUTH_MODE', 'local');
    vi.stubEnv('AI_MODE', 'mock');
    vi.stubEnv('STORAGE_MODE', 'local');
    vi.stubEnv('ALLOW_DEMO_FALLBACK', 'true');
  });

  afterEach(() => {
    resetAdapterCache();
    resetLocalStore();
    vi.unstubAllEnvs();
  });

  it('returns 401 with no-store when unauthenticated', async () => {
    getServerSessionMock.mockResolvedValueOnce(null);

    const res = await dashboardGET();

    expect(res.status).toBe(401);
    expect(res.headers.get('cache-control')).toBe('no-store');
    expect(await res.json()).toEqual({ error: 'UNAUTHENTICATED' });
  });

  it('returns 200 with strict seeded ResidentDashboardDTO and zero PII keys for resident-demo', async () => {
    getServerSessionMock.mockResolvedValueOnce({
      userId: DEMO_PERSONA_IDS.resident.id,
      displayName: DEMO_PERSONA_IDS.resident.displayName,
      role: 'residents',
      groups: ['residents'],
      hideNamePublicly: false,
      mode: 'local',
      isDemoPersona: true,
    });

    const res = await dashboardGET();

    expect(res.status).toBe(200);
    expect(res.headers.get('cache-control')).toBe('no-store');

    const json: unknown = await res.json();
    const parsed = ResidentDashboardDTOSchema.parse(json);

    expect(parsed.userDisplayName).toBe(DEMO_PERSONA_IDS.resident.displayName);
    expect(parsed.kpis.submitted).toBe(20);
    expect(parsed.myReports).toHaveLength(17);
    expect(parsed.followedIssues).toHaveLength(21);
    expect(parsed.recentActivity.length).toBeGreaterThan(0);
    expect(parsed.recentActivity.length).toBeLessThanOrEqual(20);

    const keys = collectObjectKeys(json);
    for (const forbiddenKey of [
      'email',
      'cognitoSub',
      'internalNote',
      's3Key',
      'embedding',
    ]) {
      expect(keys.has(forbiddenKey)).toBe(false);
    }
  });

  it('returns 200 with zeroed KPIs and empty arrays for a fresh Cognito-style userId', async () => {
    getServerSessionMock.mockResolvedValueOnce({
      userId: 'cognito-sub-fresh-user',
      displayName: 'New Resident',
      role: 'residents',
      groups: ['residents'],
      hideNamePublicly: false,
      mode: 'cognito',
      isDemoPersona: false,
    });

    const res = await dashboardGET();

    expect(res.status).toBe(200);
    expect(res.headers.get('cache-control')).toBe('no-store');

    const parsed = ResidentDashboardDTOSchema.parse(await res.json());
    expect(parsed.userDisplayName).toBeNull();
    expect(parsed.kpis).toEqual({
      submitted: 0,
      linkedConfirmed: 0,
      inProgress: 0,
      resolved: 0,
    });
    expect(parsed.impact).toEqual({
      canonicalIssuesLinked: 0,
      totalClusterEvidence: 0,
      duplicateReportsConsolidated: 0,
      clusterNoiseReductionPercent: 0,
      confirmationsAdded: 0,
    });
    expect(parsed.myReports).toEqual([]);
    expect(parsed.followedIssues).toEqual([]);
    expect(parsed.recentActivity).toEqual([]);
  });

  it('returns 200 cleanly for authenticated moderator demo persona', async () => {
    getServerSessionMock.mockResolvedValueOnce({
      userId: DEMO_PERSONA_IDS.moderator.id,
      displayName: DEMO_PERSONA_IDS.moderator.displayName,
      role: 'moderators',
      groups: ['moderators'],
      hideNamePublicly: false,
      mode: 'local',
      isDemoPersona: true,
    });

    const res = await dashboardGET();

    expect(res.status).toBe(200);
    expect(res.headers.get('cache-control')).toBe('no-store');
    const parsed = ResidentDashboardDTOSchema.parse(await res.json());
    expect(parsed.userDisplayName).toBe(DEMO_PERSONA_IDS.moderator.displayName);
  });

  it('resolves cognitoSub identically to UUID in getResidentDashboardData', async () => {
    const repo = getPorts().issues;
    const byUuid = await repo.getResidentDashboardData(
      DEMO_PERSONA_IDS.resident.id,
    );
    const bySub = await repo.getResidentDashboardData('local:resident-demo');

    const { generatedAtIso: _uuidTs, ...uuidPayload } = byUuid;
    const { generatedAtIso: _subTs, ...subPayload } = bySub;

    void _uuidTs;
    void _subTs;

    expect(subPayload).toEqual(uuidPayload);
  });
});
