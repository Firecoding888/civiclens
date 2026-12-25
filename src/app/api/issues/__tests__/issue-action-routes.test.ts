// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { POST as confirmIssueRoute } from '@/app/api/issues/[id]/confirm/route';
import { POST as reopenIssueRoute } from '@/app/api/issues/[id]/reopen/route';
import { GET as getPublicIssueByIdRoute } from '@/app/api/public/issues/[id]/route';
import { resetAdapterCache } from '@/core/adapters';
import { resetLocalStore } from '@/core/adapters/local/store';
import type { PublicSessionUser } from '@/core/domain/auth';
import { buildScopedStorageKey } from '@/core/domain/report-intake';
import { buildDelhiNcrSeed } from '@/core/seed/delhi-ncr';

const { getServerSessionMock } = vi.hoisted(() => ({
  getServerSessionMock: vi.fn<() => Promise<PublicSessionUser | null>>(),
}));

vi.mock('@/lib/auth/session', () => ({
  getServerSession: getServerSessionMock,
}));

const seed = buildDelhiNcrSeed();

function makeSession(
  email: string,
  role: 'residents' | 'moderators' | 'analysts',
): PublicSessionUser {
  const profile = seed.userProfiles.find((p) => p.email === email);
  if (!profile) {
    throw new Error(`Seed user profile not found for ${email}`);
  }
  return {
    userId: profile.id,
    displayName: profile.displayName,
    role,
    groups: [role],
    hideNamePublicly: profile.hideNamePublicly,
    mode: 'local',
    isDemoPersona: true,
  };
}

const RESIDENT_SESSION = makeSession('resident@civiclens.local', 'residents');
const MODERATOR_SESSION = makeSession(
  'moderator@civiclens.local',
  'moderators',
);
const ANALYST_SESSION = makeSession('analyst@civiclens.local', 'analysts');

function postJson(url: string, body?: unknown): Request {
  return new Request(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

describe('POST /api/issues/[id]/confirm', () => {
  beforeEach(() => {
    resetAdapterCache();
    resetLocalStore();
    getServerSessionMock.mockReset();
    vi.stubEnv('NODE_ENV', 'test');
    vi.stubEnv('DATA_SOURCE', 'local');
    vi.stubEnv('AI_MODE', 'mock');
    vi.stubEnv('STORAGE_MODE', 'local');
    vi.stubEnv('AUTH_MODE', 'local');
  });

  afterEach(() => {
    resetAdapterCache();
    resetLocalStore();
    vi.unstubAllEnvs();
  });

  it('returns 401 with private, no-store when unauthenticated', async () => {
    getServerSessionMock.mockResolvedValueOnce(null);

    const res = await confirmIssueRoute(
      postJson('http://localhost:3000/api/issues/dl-rd-001/confirm', {
        action: 'confirm',
      }),
      { params: Promise.resolve({ id: 'dl-rd-001' }) },
    );

    expect(res.status).toBe(401);
    expect(res.headers.get('Cache-Control')).toBe('private, no-store');
    expect(await res.json()).toEqual({ error: 'UNAUTHENTICATED' });
  });

  it('returns 400 for invalid slug, 404 for unknown slug, and 409 for merged shadow issue', async () => {
    getServerSessionMock.mockResolvedValue(ANALYST_SESSION);

    const badRes = await confirmIssueRoute(
      postJson('http://localhost:3000/api/issues/bad/confirm', {
        action: 'confirm',
      }),
      { params: Promise.resolve({ id: '../bad' }) },
    );
    expect(badRes.status).toBe(400);
    expect(badRes.headers.get('Cache-Control')).toBe('private, no-store');

    const missingRes = await confirmIssueRoute(
      postJson('http://localhost:3000/api/issues/nonexistent-id/confirm', {
        action: 'confirm',
      }),
      { params: Promise.resolve({ id: 'nonexistent-id' }) },
    );
    expect(missingRes.status).toBe(404);
    expect(missingRes.headers.get('Cache-Control')).toBe('private, no-store');

    const mergedRes = await confirmIssueRoute(
      postJson('http://localhost:3000/api/issues/dl-cp-004-merged/confirm', {
        action: 'confirm',
      }),
      { params: Promise.resolve({ id: 'dl-cp-004-merged' }) },
    );
    expect(mergedRes.status).toBe(409);
    expect(mergedRes.headers.get('Cache-Control')).toBe('private, no-store');
  });

  it('handles malformed JSON cleanly with 400 and private, no-store', async () => {
    getServerSessionMock.mockResolvedValueOnce(ANALYST_SESSION);

    const res = await confirmIssueRoute(
      new Request('http://localhost:3000/api/issues/dl-rd-001/confirm', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: '{invalid-json',
      }),
      { params: Promise.resolve({ id: 'dl-rd-001' }) },
    );

    expect(res.status).toBe(400);
    expect(res.headers.get('Cache-Control')).toBe('private, no-store');
    expect(await res.json()).toEqual({ error: 'INVALID_JSON' });
  });

  it('enforces idempotent delta-safe confirm/unconfirm for analyst and resident without mutating evidenceCount', async () => {
    // Analyst: 8 -> 9 -> 9 (idempotent) -> 8
    getServerSessionMock.mockResolvedValue(ANALYST_SESSION);

    const analystConfirm1 = await confirmIssueRoute(
      postJson('http://localhost:3000/api/issues/dl-rd-001/confirm', {
        action: 'confirm',
      }),
      { params: Promise.resolve({ id: 'dl-rd-001' }) },
    );
    expect(analystConfirm1.status).toBe(200);
    expect(analystConfirm1.headers.get('Cache-Control')).toBe(
      'private, no-store',
    );
    expect(await analystConfirm1.json()).toMatchObject({
      issueId: 'dl-rd-001',
      isConfirmed: true,
      confirmCount: 9,
      evidenceCount: 3,
    });

    const analystConfirmDup = await confirmIssueRoute(
      postJson('http://localhost:3000/api/issues/dl-rd-001/confirm', {}),
      { params: Promise.resolve({ id: 'dl-rd-001' }) },
    );
    expect(analystConfirmDup.status).toBe(200);
    expect(analystConfirmDup.headers.get('Cache-Control')).toBe(
      'private, no-store',
    );
    expect(await analystConfirmDup.json()).toMatchObject({
      isConfirmed: true,
      confirmCount: 9,
      evidenceCount: 3,
    });

    const analystUnconfirm = await confirmIssueRoute(
      postJson('http://localhost:3000/api/issues/dl-rd-001/confirm', {
        action: 'unconfirm',
      }),
      { params: Promise.resolve({ id: 'dl-rd-001' }) },
    );
    expect(analystUnconfirm.status).toBe(200);
    expect(analystUnconfirm.headers.get('Cache-Control')).toBe(
      'private, no-store',
    );
    expect(await analystUnconfirm.json()).toMatchObject({
      isConfirmed: false,
      confirmCount: 8,
      evidenceCount: 3,
    });

    // Resident: initially confirmed -> 8 -> 7 -> 8
    getServerSessionMock.mockResolvedValue(RESIDENT_SESSION);

    const resUnconfirm = await confirmIssueRoute(
      postJson('http://localhost:3000/api/issues/dl-rd-001/confirm', {
        action: 'unconfirm',
      }),
      { params: Promise.resolve({ id: 'dl-rd-001' }) },
    );
    expect(resUnconfirm.status).toBe(200);
    expect(resUnconfirm.headers.get('Cache-Control')).toBe('private, no-store');
    expect(await resUnconfirm.json()).toMatchObject({
      isConfirmed: false,
      confirmCount: 7,
      evidenceCount: 3,
    });

    const resReconfirm = await confirmIssueRoute(
      postJson('http://localhost:3000/api/issues/dl-rd-001/confirm', {
        action: 'confirm',
      }),
      { params: Promise.resolve({ id: 'dl-rd-001' }) },
    );
    expect(resReconfirm.status).toBe(200);
    expect(resReconfirm.headers.get('Cache-Control')).toBe('private, no-store');
    expect(await resReconfirm.json()).toMatchObject({
      isConfirmed: true,
      confirmCount: 8,
      evidenceCount: 3,
    });
  });
});

describe('POST /api/issues/[id]/reopen', () => {
  beforeEach(() => {
    resetAdapterCache();
    resetLocalStore();
    getServerSessionMock.mockReset();
    vi.stubEnv('NODE_ENV', 'test');
    vi.stubEnv('DATA_SOURCE', 'local');
    vi.stubEnv('AI_MODE', 'mock');
    vi.stubEnv('STORAGE_MODE', 'local');
    vi.stubEnv('AUTH_MODE', 'local');
  });

  afterEach(() => {
    resetAdapterCache();
    resetLocalStore();
    vi.unstubAllEnvs();
  });

  it('returns 401 with private, no-store when unauthenticated', async () => {
    getServerSessionMock.mockResolvedValueOnce(null);

    const res = await reopenIssueRoute(
      postJson('http://localhost:3000/api/issues/dl-sl-004/reopen', {
        note: 'The lights turned off again two nights after closure.',
        expectedVersion: 1,
      }),
      { params: Promise.resolve({ id: 'dl-sl-004' }) },
    );

    expect(res.status).toBe(401);
    expect(res.headers.get('Cache-Control')).toBe('private, no-store');
    expect(await res.json()).toEqual({ error: 'UNAUTHENTICATED' });
  });

  it('rejects invalid slug, empty body, invalid note, invalid photoKey (400), and cross-user photoKey (403)', async () => {
    getServerSessionMock.mockResolvedValue(RESIDENT_SESSION);

    const badSlugRes = await reopenIssueRoute(
      postJson('http://localhost:3000/api/issues/bad/reopen', {
        note: 'Valid note explaining why the issue is still broken.',
        expectedVersion: 1,
      }),
      { params: Promise.resolve({ id: '../bad' }) },
    );
    expect(badSlugRes.status).toBe(400);
    expect(badSlugRes.headers.get('Cache-Control')).toBe('private, no-store');

    const emptyBodyRes = await reopenIssueRoute(
      postJson('http://localhost:3000/api/issues/dl-sl-004/reopen'),
      { params: Promise.resolve({ id: 'dl-sl-004' }) },
    );
    expect(emptyBodyRes.status).toBe(400);
    expect(emptyBodyRes.headers.get('Cache-Control')).toBe('private, no-store');
    expect(await emptyBodyRes.json()).toEqual({ error: 'INVALID_JSON' });

    const shortNoteRes = await reopenIssueRoute(
      postJson('http://localhost:3000/api/issues/dl-sl-004/reopen', {
        note: 'too short',
        expectedVersion: 1,
      }),
      { params: Promise.resolve({ id: 'dl-sl-004' }) },
    );
    expect(shortNoteRes.status).toBe(400);
    expect(shortNoteRes.headers.get('Cache-Control')).toBe('private, no-store');

    const badPhotoRes = await reopenIssueRoute(
      postJson('http://localhost:3000/api/issues/dl-sl-004/reopen', {
        note: 'Valid note with malformed photo storage key.',
        expectedVersion: 1,
        photoKey: '../secret.jpg',
      }),
      { params: Promise.resolve({ id: 'dl-sl-004' }) },
    );
    expect(badPhotoRes.status).toBe(400);
    expect(badPhotoRes.headers.get('Cache-Control')).toBe('private, no-store');

    const crossUserPhotoRes = await reopenIssueRoute(
      postJson('http://localhost:3000/api/issues/dl-sl-004/reopen', {
        note: 'Valid note attempting to attach another user photo.',
        expectedVersion: 1,
        photoKey: 'evidence/raw/other-user-99/photo.jpg',
      }),
      { params: Promise.resolve({ id: 'dl-sl-004' }) },
    );
    expect(crossUserPhotoRes.status).toBe(403);
    expect(crossUserPhotoRes.headers.get('Cache-Control')).toBe(
      'private, no-store',
    );
  });

  it('rejects unauthorized analyst (403) and stale expectedVersion (409)', async () => {
    getServerSessionMock.mockResolvedValueOnce(ANALYST_SESSION);

    const forbiddenRes = await reopenIssueRoute(
      postJson('http://localhost:3000/api/issues/dl-sl-004/reopen', {
        note: 'Streetlights remain out along the main lane.',
        expectedVersion: 1,
      }),
      { params: Promise.resolve({ id: 'dl-sl-004' }) },
    );
    expect(forbiddenRes.status).toBe(403);
    expect(forbiddenRes.headers.get('Cache-Control')).toBe('private, no-store');

    getServerSessionMock.mockResolvedValueOnce(RESIDENT_SESSION);

    const staleRes = await reopenIssueRoute(
      postJson('http://localhost:3000/api/issues/dl-sl-004/reopen', {
        note: 'Streetlights remain out along the main lane.',
        expectedVersion: 99,
      }),
      { params: Promise.resolve({ id: 'dl-sl-004' }) },
    );
    expect(staleRes.status).toBe(409);
    expect(staleRes.headers.get('Cache-Control')).toBe('private, no-store');
  });

  it('allows note-only reopen by resident on dl-sl-004 (200) and rejects duplicate reopen (409)', async () => {
    getServerSessionMock.mockResolvedValue(RESIDENT_SESSION);

    const okRes = await reopenIssueRoute(
      postJson('http://localhost:3000/api/issues/dl-sl-004/reopen', {
        note: 'The lights turned off again two nights after closure.',
        expectedVersion: 1,
      }),
      { params: Promise.resolve({ id: 'dl-sl-004' }) },
    );
    expect(okRes.status).toBe(200);
    expect(okRes.headers.get('Cache-Control')).toBe('private, no-store');
    expect(await okRes.json()).toMatchObject({
      issueId: 'dl-sl-004',
      workflowStatus: 'reopened',
      open311Status: 'open',
      version: 2,
      evidenceCount: 2,
      attachedEvidenceId: null,
    });

    const repeatRes = await reopenIssueRoute(
      postJson('http://localhost:3000/api/issues/dl-sl-004/reopen', {
        note: 'Trying to reopen an already reopened issue.',
        expectedVersion: 2,
      }),
      { params: Promise.resolve({ id: 'dl-sl-004' }) },
    );
    expect(repeatRes.status).toBe(409);
    expect(repeatRes.headers.get('Cache-Control')).toBe('private, no-store');
  });

  it('allows moderator reopen on dl-ln-004 with valid owner photoKey and keeps s3Key out of public DTO', async () => {
    getServerSessionMock.mockResolvedValueOnce(MODERATOR_SESSION);

    const photoKey = buildScopedStorageKey({
      kind: 'photo',
      ownerEntityId: MODERATOR_SESSION.userId,
      fileId: 'reopen-proof-01',
      ext: 'jpg',
    });

    const res = await reopenIssueRoute(
      postJson('http://localhost:3000/api/issues/dl-ln-004/reopen', {
        note: 'Field verification confirmed the issue remains unresolved.',
        expectedVersion: 1,
        photoKey,
      }),
      { params: Promise.resolve({ id: 'dl-ln-004' }) },
    );
    expect(res.status).toBe(200);
    expect(res.headers.get('Cache-Control')).toBe('private, no-store');

    const payload = await res.json();
    expect(payload).toMatchObject({
      issueId: 'dl-ln-004',
      workflowStatus: 'reopened',
      open311Status: 'open',
      version: 2,
      evidenceCount: 3,
    });
    expect(typeof payload.attachedEvidenceId).toBe('string');

    const publicRes = await getPublicIssueByIdRoute(
      new Request('http://localhost:3000/api/public/issues/dl-ln-004'),
      { params: Promise.resolve({ id: 'dl-ln-004' }) },
    );
    expect(publicRes.status).toBe(200);
    const publicIssue = await publicRes.json();

    const serialized = JSON.stringify(publicIssue);
    expect(serialized).not.toContain('s3Key');
    expect(serialized).not.toContain(photoKey);

    const newEvidence = publicIssue.evidenceItems.find(
      (item: { id: string }) => item.id === payload.attachedEvidenceId,
    );
    expect(newEvidence).toBeDefined();
    expect(newEvidence.publicAssetPath).toBeNull();
  });
});
