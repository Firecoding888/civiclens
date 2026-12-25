// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const { getServerSessionMock } = vi.hoisted(() => ({
  getServerSessionMock: vi.fn(),
}));

vi.mock('@/lib/auth/session', () => ({
  getServerSession: () => getServerSessionMock(),
}));

import { POST as checkDuplicatesPOST } from '@/app/api/reports/duplicates/check/route';
import { POST as submitPOST } from '@/app/api/reports/submit/route';
import { POST as unlinkPOST } from '@/app/api/reports/[reportId]/unlink/route';
import { resetAdapterCache } from '@/core/adapters';
import { getLocalStore, resetLocalStore } from '@/core/adapters/local/store';
import { DEMO_PERSONA_IDS } from '@/core/seed/delhi-ncr';

const RESIDENT_A = {
  userId: DEMO_PERSONA_IDS.resident.id,
  displayName: DEMO_PERSONA_IDS.resident.displayName,
  role: 'residents' as const,
  groups: ['residents' as const],
  hideNamePublicly: false,
  mode: 'local' as const,
  isDemoPersona: true,
};

const RESIDENT_B = {
  userId: 'resident-b-dup-route-test',
  displayName: 'Resident Two',
  role: 'residents' as const,
  groups: ['residents' as const],
  hideNamePublicly: false,
  mode: 'local' as const,
  isDemoPersona: false,
};

const PII_KEYS = ['email', 'displayName', 'userId', 's3Key', 'internalNote'];

describe('duplicate check, submit branching, and unlink API routes', () => {
  beforeEach(() => {
    resetAdapterCache();
    resetLocalStore();
    getServerSessionMock.mockReset();
    vi.stubEnv('NODE_ENV', 'test');
    vi.stubEnv('DATA_SOURCE', 'local');
    vi.stubEnv('AI_MODE', 'mock');
    vi.stubEnv('STORAGE_MODE', 'local');
    vi.stubEnv('AUTH_MODE', 'local');
    vi.stubEnv('ALLOW_DEMO_FALLBACK', 'true');
  });

  afterEach(() => {
    resetAdapterCache();
    resetLocalStore();
    vi.unstubAllEnvs();
  });

  it('enforces 401 unauthenticated with Cache-Control: private, no-store on duplicate check and unlink', async () => {
    getServerSessionMock.mockResolvedValue(null);

    const checkRes = await checkDuplicatesPOST(
      new Request('http://localhost:3000/api/reports/duplicates/check', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          normalizedTitleEn: 'Deep pothole near Rajiv Chowk',
          normalizedSummaryEn: 'Large water-filled pothole slowing traffic.',
          category: 'pothole',
          lat: 28.6328,
          lng: 77.2195,
        }),
      }),
    );
    expect(checkRes.status).toBe(401);
    expect(checkRes.headers.get('cache-control')).toBe('private, no-store');

    const unlinkRes = await unlinkPOST(
      new Request(
        'http://localhost:3000/api/reports/11111111-1111-4111-8111-111111111111/unlink',
        { method: 'POST' },
      ),
      {
        params: Promise.resolve({
          reportId: '11111111-1111-4111-8111-111111111111',
        }),
      },
    );
    expect(unlinkRes.status).toBe(401);
    expect(unlinkRes.headers.get('cache-control')).toBe('private, no-store');
  });

  it('returns PII-stripped candidates with private, no-store and enforces Zod .strict() 400 on unknown fields', async () => {
    getServerSessionMock.mockResolvedValue(RESIDENT_A);

    const strictFail = await checkDuplicatesPOST(
      new Request('http://localhost:3000/api/reports/duplicates/check', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          normalizedTitleEn: 'Deep road pothole near Rajiv Chowk Metro Gate 4',
          normalizedSummaryEn:
            'Deep water-filled pothole outside Rajiv Chowk Metro Gate 4.',
          category: 'pothole',
          lat: 28.6328,
          lng: 77.2195,
          unexpectedField: 'should-fail',
        }),
      }),
    );
    expect(strictFail.status).toBe(400);
    expect(strictFail.headers.get('cache-control')).toBe('private, no-store');

    const checkRes = await checkDuplicatesPOST(
      new Request('http://localhost:3000/api/reports/duplicates/check', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          normalizedTitleEn: 'Deep road pothole near Rajiv Chowk Metro Gate 4',
          normalizedSummaryEn:
            'Deep water-filled pothole outside Rajiv Chowk Metro Gate 4 slowing peak-hour traffic.',
          category: 'pothole',
          lat: 28.63282,
          lng: 77.21952,
        }),
      }),
    );
    expect(checkRes.status).toBe(200);
    expect(checkRes.headers.get('cache-control')).toBe('private, no-store');

    const payload = (await checkRes.json()) as {
      candidates: Array<Record<string, unknown>>;
    };
    expect(payload.candidates.length).toBeGreaterThanOrEqual(1);
    for (const candidate of payload.candidates) {
      for (const piiKey of PII_KEYS) {
        expect(candidate).not.toHaveProperty(piiKey);
      }
    }
  });

  it('returns 404 for non-existent target and 409 for merged target on attach_existing submit', async () => {
    getServerSessionMock.mockResolvedValue(RESIDENT_A);
    const mergedIssue = getLocalStore().canonicalIssues.find(
      (i) => i.publicKey === 'dl-cp-004-merged',
    )!;

    const missingTargetRes = await submitPOST(
      new Request('http://localhost:3000/api/reports/submit', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          normalizedTitleEn: 'Attaching to nonexistent issue',
          normalizedSummaryEn:
            'Trying to attach evidence to a missing canonical issue UUID.',
          category: 'pothole',
          severity: 3,
          suggestedAgency: 'NDMC',
          originalLanguage: 'en',
          lat: 28.6328,
          lng: 77.2195,
          hideNamePublicly: true,
          duplicateDecision: 'attach_existing',
          targetCanonicalIssueId: '99999999-9999-4999-8999-999999999999',
        }),
      }),
    );
    expect(missingTargetRes.status).toBe(404);
    expect(missingTargetRes.headers.get('cache-control')).toBe(
      'private, no-store',
    );

    const mergedTargetRes = await submitPOST(
      new Request('http://localhost:3000/api/reports/submit', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          normalizedTitleEn: 'Attaching to merged issue',
          normalizedSummaryEn:
            'Trying to attach evidence to a merged canonical shadow record.',
          category: 'pothole',
          severity: 3,
          suggestedAgency: 'NDMC',
          originalLanguage: 'en',
          lat: 28.6313,
          lng: 77.2226,
          hideNamePublicly: true,
          duplicateDecision: 'attach_existing',
          targetCanonicalIssueId: mergedIssue.id,
        }),
      }),
    );
    expect(mergedTargetRes.status).toBe(409);
    expect(mergedTargetRes.headers.get('cache-control')).toBe(
      'private, no-store',
    );
  });

  it('supports auto-link submit -> cross-user unlink 403 -> author unlink 200 -> repeat unlink 409', async () => {
    getServerSessionMock.mockResolvedValue(RESIDENT_A);

    const submitRes = await submitPOST(
      new Request('http://localhost:3000/api/reports/submit', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          normalizedTitleEn: 'Deep road pothole near Rajiv Chowk Metro Gate 4',
          normalizedSummaryEn:
            'Deep water-filled pothole outside Rajiv Chowk Metro Gate 4 slowing peak-hour traffic.',
          category: 'pothole',
          severity: 4,
          suggestedAgency: 'NDMC',
          originalLanguage: 'en',
          originalText: 'Same pothole outside Gate 4',
          lat: 28.63284,
          lng: 77.21954,
          hideNamePublicly: true,
          duplicateDecision: 'auto_check',
        }),
      }),
    );
    expect(submitRes.status).toBe(201);
    expect(submitRes.headers.get('cache-control')).toBe('private, no-store');

    const submitted = (await submitRes.json()) as {
      reportId: string;
      wasAutoLinked: boolean;
      canonicalVersion: number;
    };
    expect(submitted.wasAutoLinked).toBe(true);

    // Cross-user attempt -> 403 FORBIDDEN
    getServerSessionMock.mockResolvedValue(RESIDENT_B);
    const forbiddenRes = await unlinkPOST(
      new Request(
        `http://localhost:3000/api/reports/${submitted.reportId}/unlink`,
        {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ expectedVersion: submitted.canonicalVersion }),
        },
      ),
      { params: Promise.resolve({ reportId: submitted.reportId }) },
    );
    expect(forbiddenRes.status).toBe(403);
    expect(forbiddenRes.headers.get('cache-control')).toBe('private, no-store');

    // Author happy path -> 200
    getServerSessionMock.mockResolvedValue(RESIDENT_A);
    const okRes = await unlinkPOST(
      new Request(
        `http://localhost:3000/api/reports/${submitted.reportId}/unlink`,
        {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({
            expectedVersion: submitted.canonicalVersion,
            reason: 'Separate road crater nearby',
          }),
        },
      ),
      { params: Promise.resolve({ reportId: submitted.reportId }) },
    );
    expect(okRes.status).toBe(200);
    expect(okRes.headers.get('cache-control')).toBe('private, no-store');
    const unlinked = (await okRes.json()) as { newCanonicalIssueId: string };
    expect(unlinked.newCanonicalIssueId).toBeTruthy();

    // Repeat unlink -> 409 CONFLICT
    const repeatRes = await unlinkPOST(
      new Request(
        `http://localhost:3000/api/reports/${submitted.reportId}/unlink`,
        { method: 'POST' },
      ),
      { params: Promise.resolve({ reportId: submitted.reportId }) },
    );
    expect(repeatRes.status).toBe(409);
    expect(repeatRes.headers.get('cache-control')).toBe('private, no-store');
  });
});
