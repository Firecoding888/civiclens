// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { GET as listPublicIssuesRoute } from '@/app/api/public/issues/route';
import { GET as getPublicIssueByIdRoute } from '@/app/api/public/issues/[id]/route';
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
  'overrideByUserId',
  'viewerState',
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

describe('public issues API routes', () => {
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

  it('GET /api/public/issues returns 21 active issues, stats (61%), and zero PII or internal notes', async () => {
    const res = await listPublicIssuesRoute(
      new Request('http://localhost:3000/api/public/issues'),
    );
    expect(res.status).toBe(200);
    expect(res.headers.get('Cache-Control')).toBe('no-store');

    const body = await res.json();
    expect(body.issues).toHaveLength(21);
    expect(body.stats).toMatchObject({
      canonicalIssues: 21,
      totalEvidenceReports: 54,
      duplicatesConsolidated: 33,
      noiseReductionPercent: 61,
      activeWards: 6,
    });
    expect(findForbiddenKeys(body)).toEqual([]);
    expect(JSON.stringify(body)).not.toContain('INTERNAL-TRIAGE-NOTE-ONLY');
  });

  it('GET /api/public/issues?includeMerged=true resolves mergedIntoIssueId to publicKey slug dl-cp-002', async () => {
    const res = await listPublicIssuesRoute(
      new Request('http://localhost:3000/api/public/issues?includeMerged=true'),
    );
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.issues).toHaveLength(22);

    const merged = body.issues.find(
      (i: { id: string }) => i.id === 'dl-cp-004-merged',
    );
    expect(merged).toBeDefined();
    expect(merged.workflowStatus).toBe('merged');
    expect(merged.open311Status).toBe('closed');
    expect(merged.mergedIntoIssueId).toBe('dl-cp-002');
    expect(findForbiddenKeys(body)).toEqual([]);
  });

  it('GET /api/public/issues/[id] returns 200 for dl-rd-001, 400 for invalid ID, and 404 for unknown ID', async () => {
    const okRes = await getPublicIssueByIdRoute(
      new Request('http://localhost:3000/api/public/issues/dl-rd-001'),
      { params: Promise.resolve({ id: 'dl-rd-001' }) },
    );
    expect(okRes.status).toBe(200);
    const issue = await okRes.json();
    expect(issue.id).toBe('dl-rd-001');
    expect(issue.evidenceItems).toHaveLength(3);
    expect(findForbiddenKeys(issue)).toEqual([]);
    expect(JSON.stringify(issue)).not.toContain('INTERNAL-TRIAGE-NOTE-ONLY');

    const provenanceEvent = issue.timelineEvents.find(
      (event: { aiProvenance?: unknown }) =>
        event.aiProvenance !== undefined && event.aiProvenance !== null,
    );
    expect(provenanceEvent).toBeDefined();
    expect(provenanceEvent.aiProvenance).toMatchObject({
      modelId: expect.any(String),
      promptVersion: expect.any(String),
      mode: expect.stringMatching(/^(live_aws|demo_fallback)$/),
      confidence: expect.any(Number),
      factors: expect.any(Array),
      isHumanOverridden: expect.any(Boolean),
    });
    expect(
      provenanceEvent.aiProvenance.overrideNote === null ||
        typeof provenanceEvent.aiProvenance.overrideNote === 'string',
    ).toBe(true);
    expect(provenanceEvent.aiProvenance).not.toHaveProperty('overrideByUserId');
    expect(issue).not.toHaveProperty('viewerState');

    const badRes = await getPublicIssueByIdRoute(
      new Request('http://localhost:3000/api/public/issues/bad'),
      { params: Promise.resolve({ id: '../bad' }) },
    );
    expect(badRes.status).toBe(400);

    const missRes = await getPublicIssueByIdRoute(
      new Request('http://localhost:3000/api/public/issues/nonexistent-id'),
      { params: Promise.resolve({ id: 'nonexistent-id' }) },
    );
    expect(missRes.status).toBe(404);
  });
});
