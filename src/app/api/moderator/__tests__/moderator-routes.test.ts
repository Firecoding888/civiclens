// @vitest-environment node
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { POST as dismissDuplicateRoute } from '@/app/api/moderator/duplicates/[candidateId]/dismiss/route';
import { POST as issueActionRoute } from '@/app/api/moderator/issues/[id]/action/route';
import { POST as overrideIssueRoute } from '@/app/api/moderator/issues/[id]/override/route';
import { POST as splitIssueRoute } from '@/app/api/moderator/issues/[id]/split/route';
import { POST as verifyClosingPhotoRoute } from '@/app/api/moderator/issues/[id]/verify-closing-photo/route';
import { POST as unmergeRoute } from '@/app/api/moderator/merges/[mergeId]/unmerge/route';
import { POST as mergeIssuesRoute } from '@/app/api/moderator/merges/route';
import { GET as getQueueRoute } from '@/app/api/moderator/queue/route';
import { getPorts, resetAdapterCache } from '@/core/adapters';
import {
  getLocalStore,
  resetLocalStore,
  saveLocalStore,
} from '@/core/adapters/local/store';
import type { PublicSessionUser } from '@/core/domain/auth';
import {
  buildScopedStorageKey,
  sanitizeOwnerEntityId,
} from '@/core/domain/report-intake';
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
const ANALYST_SESSION = makeSession('analyst@civiclens.local', 'analysts');
const MODERATOR_SESSION = makeSession(
  'moderator@civiclens.local',
  'moderators',
);

const MOD_OWNER_ID = sanitizeOwnerEntityId(MODERATOR_SESSION.userId);
const OTHER_OWNER_ID = sanitizeOwnerEntityId(RESIDENT_SESSION.userId);

function postJson(url: string, body?: unknown): Request {
  return new Request(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

function makeJpegBytes(size = 2048, fillByte = 0x42): Uint8Array {
  const bytes = new Uint8Array(size);
  bytes.fill(fillByte);
  bytes[0] = 0xff;
  bytes[1] = 0xd8;
  bytes[2] = 0xff;
  bytes[3] = 0xe0;
  return bytes;
}

function expectNoStore(res: Response): void {
  expect(res.headers.get('Cache-Control')).toBe('private, no-store');
}

function expectNoPrivateFields(payload: unknown): void {
  const serialized = JSON.stringify(payload);
  expect(serialized).not.toContain('s3Key');
  expect(serialized).not.toContain('overrideByUserId');
  expect(serialized).not.toContain('mergedByUserId');
  expect(serialized).not.toContain('reversedByUserId');
  expect(serialized).not.toContain('email');
}

let tempDir: string;
let prevStorePath: string | undefined;

describe('/api/moderator/* route handlers', () => {
  beforeEach(() => {
    prevStorePath = process.env.CIVICLENS_LOCAL_STORE_PATH;
    tempDir = mkdtempSync(join(tmpdir(), 'civiclens-mod-routes-'));
    process.env.CIVICLENS_LOCAL_STORE_PATH = join(tempDir, 'db.json');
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
    vi.restoreAllMocks();
    resetAdapterCache();
    resetLocalStore();
    vi.unstubAllEnvs();
    if (prevStorePath === undefined) {
      delete process.env.CIVICLENS_LOCAL_STORE_PATH;
    } else {
      process.env.CIVICLENS_LOCAL_STORE_PATH = prevStorePath;
    }
    rmSync(tempDir, { recursive: true, force: true });
  });

  it('enforces 401 (signed out) and 403 (residents/analysts) with private, no-store across all 8 routes', async () => {
    const endpoints: Array<{
      name: string;
      invoke: () => Promise<Response>;
    }> = [
      {
        name: 'GET /queue',
        invoke: () => getQueueRoute(),
      },
      {
        name: 'POST /merges',
        invoke: () =>
          mergeIssuesRoute(
            postJson('http://localhost:3000/api/moderator/merges', {}),
          ),
      },
      {
        name: 'POST /merges/[mergeId]/unmerge',
        invoke: () =>
          unmergeRoute(
            postJson(
              'http://localhost:3000/api/moderator/merges/merge-1/unmerge',
              {},
            ),
            { params: Promise.resolve({ mergeId: 'merge-1' }) },
          ),
      },
      {
        name: 'POST /duplicates/[candidateId]/dismiss',
        invoke: () =>
          dismissDuplicateRoute(
            postJson(
              'http://localhost:3000/api/moderator/duplicates/cand-1/dismiss',
              {},
            ),
            { params: Promise.resolve({ candidateId: 'cand-1' }) },
          ),
      },
      {
        name: 'POST /issues/[id]/action',
        invoke: () =>
          issueActionRoute(
            postJson(
              'http://localhost:3000/api/moderator/issues/dl-rd-001/action',
              {},
            ),
            { params: Promise.resolve({ id: 'dl-rd-001' }) },
          ),
      },
      {
        name: 'POST /issues/[id]/override',
        invoke: () =>
          overrideIssueRoute(
            postJson(
              'http://localhost:3000/api/moderator/issues/dl-rd-001/override',
              {},
            ),
            { params: Promise.resolve({ id: 'dl-rd-001' }) },
          ),
      },
      {
        name: 'POST /issues/[id]/split',
        invoke: () =>
          splitIssueRoute(
            postJson(
              'http://localhost:3000/api/moderator/issues/dl-rd-001/split',
              {},
            ),
            { params: Promise.resolve({ id: 'dl-rd-001' }) },
          ),
      },
      {
        name: 'POST /issues/[id]/verify-closing-photo',
        invoke: () =>
          verifyClosingPhotoRoute(
            postJson(
              'http://localhost:3000/api/moderator/issues/hr-rd-006/verify-closing-photo',
              {},
            ),
            { params: Promise.resolve({ id: 'hr-rd-006' }) },
          ),
      },
    ];

    for (const ep of endpoints) {
      getServerSessionMock.mockResolvedValueOnce(null);
      const res401 = await ep.invoke();
      expect(res401.status, `${ep.name} signed out`).toBe(401);
      expectNoStore(res401);

      getServerSessionMock.mockResolvedValueOnce(RESIDENT_SESSION);
      const resResident = await ep.invoke();
      expect(resResident.status, `${ep.name} resident`).toBe(403);
      expectNoStore(resResident);

      getServerSessionMock.mockResolvedValueOnce(ANALYST_SESSION);
      const resAnalyst = await ep.invoke();
      expect(resAnalyst.status, `${ep.name} analyst`).toBe(403);
      expectNoStore(resAnalyst);
    }
  });

  it('GET /api/moderator/queue returns seeded triage stories with zero private fields', async () => {
    getServerSessionMock.mockResolvedValue(MODERATOR_SESSION);

    const res = await getQueueRoute();
    expect(res.status).toBe(200);
    expectNoStore(res);

    const data = (await res.json()) as {
      duplicateReview: Array<{
        sourceIssue: { id: string };
        candidateIssue: { id: string };
      }>;
      reopened: Array<{ id: string }>;
      mergedHistory: Array<{ sourceIssueId: string; targetIssueId: string }>;
    };

    expect(
      data.duplicateReview.some(
        (p) =>
          p.sourceIssue.id === 'dl-rh-004' &&
          p.candidateIssue.id === 'dl-wl-003',
      ),
    ).toBe(true);
    expect(data.reopened.some((i) => i.id === 'hr-rd-006')).toBe(true);
    expect(
      data.mergedHistory.some(
        (m) =>
          m.sourceIssueId === 'dl-cp-004-merged' &&
          m.targetIssueId === 'dl-cp-002',
      ),
    ).toBe(true);
    expectNoPrivateFields(data);
  });

  it('POST /api/moderator/merges validates self-merge/short reason, returns 409 on stale version, and succeeds on valid merge', async () => {
    getServerSessionMock.mockResolvedValue(MODERATOR_SESSION);

    const queueRes = await getQueueRoute();
    const queue = (await queueRes.json()) as {
      duplicateReview: Array<{
        id: string;
        sourceIssue: { id: string; version: number };
        candidateIssue: { id: string; version: number };
      }>;
    };
    const dup = queue.duplicateReview.find(
      (p) =>
        p.sourceIssue.id === 'dl-rh-004' &&
        p.candidateIssue.id === 'dl-wl-003',
    )!;

    // Self-merge -> 400
    const selfRes = await mergeIssuesRoute(
      postJson('http://localhost:3000/api/moderator/merges', {
        sourceIssueId: 'dl-rh-004',
        targetIssueId: 'dl-rh-004',
        sourceExpectedVersion: dup.sourceIssue.version,
        targetExpectedVersion: dup.sourceIssue.version,
        reason: 'Self merge must be rejected by Zod schema.',
      }),
    );
    expect(selfRes.status).toBe(400);
    expectNoStore(selfRes);

    // Short reason -> 400
    const shortRes = await mergeIssuesRoute(
      postJson('http://localhost:3000/api/moderator/merges', {
        sourceIssueId: 'dl-rh-004',
        targetIssueId: 'dl-wl-003',
        sourceExpectedVersion: dup.sourceIssue.version,
        targetExpectedVersion: dup.candidateIssue.version,
        reason: 'short',
      }),
    );
    expect(shortRes.status).toBe(400);
    expectNoStore(shortRes);

    // Stale version -> 409
    const staleRes = await mergeIssuesRoute(
      postJson('http://localhost:3000/api/moderator/merges', {
        sourceIssueId: 'dl-rh-004',
        targetIssueId: 'dl-wl-003',
        sourceExpectedVersion: dup.sourceIssue.version + 50,
        targetExpectedVersion: dup.candidateIssue.version,
        reason: 'Stale optimistic lock must return 409 conflict.',
      }),
    );
    expect(staleRes.status).toBe(409);
    expectNoStore(staleRes);

    // Valid merge -> 200
    const okRes = await mergeIssuesRoute(
      postJson('http://localhost:3000/api/moderator/merges', {
        sourceIssueId: 'dl-rh-004',
        targetIssueId: 'dl-wl-003',
        sourceExpectedVersion: dup.sourceIssue.version,
        targetExpectedVersion: dup.candidateIssue.version,
        duplicateCandidateId: dup.id,
        reason: 'Verified same DJB pipeline burst in Rohini Sector 7.',
      }),
    );
    expect(okRes.status).toBe(200);
    expectNoStore(okRes);
    const merged = (await okRes.json()) as {
      mergeId: string;
      sourceVersion: number;
      targetVersion: number;
    };
    expect(merged.mergeId).toBeTruthy();
    expect(merged.sourceVersion).toBe(dup.sourceIssue.version + 1);
    expect(merged.targetVersion).toBe(dup.candidateIssue.version + 1);
    expectNoPrivateFields(merged);
  });

  it('POST /api/moderator/merges/[mergeId]/unmerge reverses dl-cp-004-merged and returns 409 on second unmerge', async () => {
    getServerSessionMock.mockResolvedValue(MODERATOR_SESSION);

    const queue = (await (await getQueueRoute()).json()) as {
      mergedHistory: Array<{
        id: string;
        sourceIssueId: string;
        targetVersion: number;
      }>;
    };
    const seededMerge = queue.mergedHistory.find(
      (m) => m.sourceIssueId === 'dl-cp-004-merged',
    )!;

    const firstRes = await unmergeRoute(
      postJson(
        `http://localhost:3000/api/moderator/merges/${seededMerge.id}/unmerge`,
        {
          expectedTargetVersion: seededMerge.targetVersion,
          reason: 'Field inspection shows separate carriageway drainage blocks.',
        },
      ),
      { params: Promise.resolve({ mergeId: seededMerge.id }) },
    );
    expect(firstRes.status).toBe(200);
    expectNoStore(firstRes);
    const unmerged = (await firstRes.json()) as {
      isReversed: boolean;
      targetConfirmCount: number;
      targetVersion: number;
    };
    expect(unmerged.isReversed).toBe(true);
    expect(unmerged.targetConfirmCount).toBe(5);
    expectNoPrivateFields(unmerged);

    const secondRes = await unmergeRoute(
      postJson(
        `http://localhost:3000/api/moderator/merges/${seededMerge.id}/unmerge`,
        {
          expectedTargetVersion: unmerged.targetVersion,
          reason: 'Double unmerge attempt must return 409 conflict.',
        },
      ),
      { params: Promise.resolve({ mergeId: seededMerge.id }) },
    );
    expect(secondRes.status).toBe(409);
    expectNoStore(secondRes);
  });

  it('POST /api/moderator/duplicates/[candidateId]/dismiss returns 200 and 409 on double dismiss', async () => {
    getServerSessionMock.mockResolvedValue(MODERATOR_SESSION);

    const queue = (await (await getQueueRoute()).json()) as {
      duplicateReview: Array<{ id: string }>;
    };
    const candidateId = queue.duplicateReview[0]!.id;

    const firstRes = await dismissDuplicateRoute(
      postJson(
        `http://localhost:3000/api/moderator/duplicates/${candidateId}/dismiss`,
        {},
      ),
      { params: Promise.resolve({ candidateId }) },
    );
    expect(firstRes.status).toBe(200);
    expectNoStore(firstRes);
    const dismissed = (await firstRes.json()) as {
      candidateId: string;
      moderatorDecision: string;
    };
    expect(dismissed.candidateId).toBe(candidateId);
    expect(dismissed.moderatorDecision).toBe('dismissed');

    const secondRes = await dismissDuplicateRoute(
      postJson(
        `http://localhost:3000/api/moderator/duplicates/${candidateId}/dismiss`,
        { reason: 'Second dismiss should conflict.' },
      ),
      { params: Promise.resolve({ candidateId }) },
    );
    expect(secondRes.status).toBe(409);
    expectNoStore(secondRes);
  });

  it('POST /api/moderator/issues/[id]/split rejects emptying source (400) and succeeds keeping >= 1 item (200)', async () => {
    getServerSessionMock.mockResolvedValue(MODERATOR_SESSION);

    const store = getLocalStore();
    const issue = store.canonicalIssues.find(
      (i) => i.publicKey === 'dl-rd-001',
    )!;
    const evIds = store.evidenceItems
      .filter((e) => e.canonicalIssueId === issue.id)
      .map((e) => e.id);
    expect(evIds.length).toBeGreaterThanOrEqual(2);

    const splitAllRes = await splitIssueRoute(
      postJson('http://localhost:3000/api/moderator/issues/dl-rd-001/split', {
        expectedVersion: issue.version,
        evidenceItemIds: evIds,
        newTitle: 'Invalid split emptying source issue',
        reason: 'Cannot move all evidence items away from source.',
      }),
      { params: Promise.resolve({ id: 'dl-rd-001' }) },
    );
    expect(splitAllRes.status).toBe(400);
    expectNoStore(splitAllRes);

    const splitOneRes = await splitIssueRoute(
      postJson('http://localhost:3000/api/moderator/issues/dl-rd-001/split', {
        expectedVersion: issue.version,
        evidenceItemIds: [evIds[0]!],
        newTitle: 'Separate pothole across opposite carriageway',
        reason: 'Photo shows distinct damage 120m west on opposite lane.',
      }),
      { params: Promise.resolve({ id: 'dl-rd-001' }) },
    );
    expect(splitOneRes.status).toBe(200);
    expectNoStore(splitOneRes);
    const splitData = (await splitOneRes.json()) as {
      movedEvidenceCount: number;
      originalEvidenceCount: number;
      newEvidenceCount: number;
    };
    expect(splitData.movedEvidenceCount).toBe(1);
    expect(splitData.newEvidenceCount).toBe(1);
    expect(splitData.originalEvidenceCount).toBe(evIds.length - 1);
    expectNoPrivateFields(splitData);
  });

  it('POST /api/moderator/issues/[id]/action guards reject reason (400), cross-owner photo (403), and handles verify/reject/resolve', async () => {
    getServerSessionMock.mockResolvedValue(MODERATOR_SESSION);

    const store = getLocalStore();
    const rd = store.canonicalIssues.find((i) => i.publicKey === 'dl-rd-001')!;
    const cp = store.canonicalIssues.find((i) => i.publicKey === 'dl-cp-003')!;
    const hr = store.canonicalIssues.find((i) => i.publicKey === 'hr-rd-006')!;

    // Reject without >= 10 char reason -> 400
    const badReject = await issueActionRoute(
      postJson('http://localhost:3000/api/moderator/issues/dl-cp-003/action', {
        action: 'reject',
        note: 'too short',
        expectedVersion: cp.version,
      }),
      { params: Promise.resolve({ id: 'dl-cp-003' }) },
    );
    expect(badReject.status).toBe(400);
    expectNoStore(badReject);

    // Cross-owner closingPhotoKey -> 403
    const otherKey = buildScopedStorageKey({
      kind: 'photo',
      ownerEntityId: OTHER_OWNER_ID,
      fileId: 'other-photo-01',
      ext: 'jpg',
    });
    const crossOwnerRes = await issueActionRoute(
      postJson('http://localhost:3000/api/moderator/issues/hr-rd-006/action', {
        action: 'transition',
        nextStatus: 'resolved',
        note: 'Attempt using another user closing photo.',
        expectedVersion: hr.version,
        closingPhotoKey: otherKey,
      }),
      { params: Promise.resolve({ id: 'hr-rd-006' }) },
    );
    expect(crossOwnerRes.status).toBe(403);
    expectNoStore(crossOwnerRes);

    // Invalid closingPhotoInferenceId -> 400
    const badInfId = await issueActionRoute(
      postJson('http://localhost:3000/api/moderator/issues/hr-rd-006/action', {
        action: 'transition',
        nextStatus: 'resolved',
        note: 'Invalid inference id should fail validation.',
        expectedVersion: hr.version,
        closingPhotoInferenceId: '../bad',
      }),
      { params: Promise.resolve({ id: 'hr-rd-006' }) },
    );
    expect(badInfId.status).toBe(400);
    expectNoStore(badInfId);

    // Verify -> 200
    const verifyRes = await issueActionRoute(
      postJson('http://localhost:3000/api/moderator/issues/dl-rd-001/action', {
        action: 'verify',
        note: 'Confirmed field photos match location.',
        expectedVersion: rd.version,
      }),
      { params: Promise.resolve({ id: 'dl-rd-001' }) },
    );
    expect(verifyRes.status).toBe(200);
    expectNoStore(verifyRes);

    // Reject -> 200
    const rejectRes = await issueActionRoute(
      postJson('http://localhost:3000/api/moderator/issues/dl-cp-003/action', {
        action: 'reject',
        note: 'Duplicate test submission outside NDMC boundary.',
        expectedVersion: cp.version,
      }),
      { params: Promise.resolve({ id: 'dl-cp-003' }) },
    );
    expect(rejectRes.status).toBe(200);
    expectNoStore(rejectRes);
    const rejectedData = (await rejectRes.json()) as {
      workflowStatus: string;
      open311Status: string;
    };
    expect(rejectedData.workflowStatus).toBe('rejected');
    expect(rejectedData.open311Status).toBe('closed');

    // Resolve with own closingPhotoKey -> 200
    const ownKey = buildScopedStorageKey({
      kind: 'photo',
      ownerEntityId: MOD_OWNER_ID,
      fileId: 'close-photo-01',
      ext: 'jpg',
    });
    const resolveRes = await issueActionRoute(
      postJson('http://localhost:3000/api/moderator/issues/hr-rd-006/action', {
        action: 'transition',
        nextStatus: 'resolved',
        note: 'PWD completed full asphalt patch overnight.',
        expectedVersion: hr.version,
        closingPhotoKey: ownKey,
      }),
      { params: Promise.resolve({ id: 'hr-rd-006' }) },
    );
    expect(resolveRes.status).toBe(200);
    expectNoStore(resolveRes);
    const resolvedData = (await resolveRes.json()) as {
      workflowStatus: string;
      open311Status: string;
    };
    expect(resolvedData.workflowStatus).toBe('resolved');
    expect(resolvedData.open311Status).toBe('closed');
    expectNoPrivateFields(resolvedData);
  });

  it('POST /api/moderator/issues/[id]/override omits overrideByUserId and enforces 409 optimistic locking', async () => {
    getServerSessionMock.mockResolvedValue(MODERATOR_SESSION);

    const store = getLocalStore();
    const issue = store.canonicalIssues.find(
      (i) => i.publicKey === 'dl-rd-001',
    )!;

    const okRes = await overrideIssueRoute(
      postJson('http://localhost:3000/api/moderator/issues/dl-rd-001/override', {
        expectedVersion: issue.version,
        category: 'drainage',
        severity: 5,
        overrideNote: 'Field check showed collapsed storm drain culvert.',
      }),
      { params: Promise.resolve({ id: 'dl-rd-001' }) },
    );
    expect(okRes.status).toBe(200);
    expectNoStore(okRes);
    const data = (await okRes.json()) as {
      category: string;
      severity: number;
      isHumanOverridden: boolean;
      version: number;
    };
    expect(data.category).toBe('drainage');
    expect(data.severity).toBe(5);
    expect(data.isHumanOverridden).toBe(true);
    expectNoPrivateFields(data);
    expect(JSON.stringify(data)).not.toContain(MODERATOR_SESSION.userId);

    // Stale version -> 409
    const staleRes = await overrideIssueRoute(
      postJson('http://localhost:3000/api/moderator/issues/dl-rd-001/override', {
        expectedVersion: issue.version,
        severity: 3,
        overrideNote: 'Using old version should conflict.',
      }),
      { params: Promise.resolve({ id: 'dl-rd-001' }) },
    );
    expect(staleRes.status).toBe(409);
    expectNoStore(staleRes);
  });

  it('POST /api/moderator/issues/[id]/verify-closing-photo enforces ownership, guards optional ports, flags duplicates, and omits s3Key', async () => {
    getServerSessionMock.mockResolvedValue(MODERATOR_SESSION);

    const ownKey = buildScopedStorageKey({
      kind: 'photo',
      ownerEntityId: MOD_OWNER_ID,
      fileId: 'mod-close-check',
      ext: 'jpg',
    });
    const otherKey = buildScopedStorageKey({
      kind: 'photo',
      ownerEntityId: OTHER_OWNER_ID,
      fileId: 'other-close-check',
      ext: 'jpg',
    });

    // Cross-owner -> 403
    const crossRes = await verifyClosingPhotoRoute(
      postJson(
        'http://localhost:3000/api/moderator/issues/hr-rd-006/verify-closing-photo',
        { photoKey: otherKey, fileName: 'after.jpg' },
      ),
      { params: Promise.resolve({ id: 'hr-rd-006' }) },
    );
    expect(crossRes.status).toBe(403);
    expectNoStore(crossRes);

    // W-04: Optional port guard returns 500 UNAVAILABLE if undefined
    const ports = getPorts();
    const origGetObjectBytes = ports.storage.getObjectBytes;
    const origVerifyClosingPhoto = ports.ai.verifyClosingPhoto;
    try {
      ports.storage.getObjectBytes = undefined;
      const missingStorageRes = await verifyClosingPhotoRoute(
        postJson(
          'http://localhost:3000/api/moderator/issues/hr-rd-006/verify-closing-photo',
          { photoKey: ownKey, fileName: 'after.jpg' },
        ),
        { params: Promise.resolve({ id: 'hr-rd-006' }) },
      );
      expect(missingStorageRes.status).toBe(500);
      expectNoStore(missingStorageRes);
      expect((await missingStorageRes.json()).error).toBe('UNAVAILABLE');
    } finally {
      ports.storage.getObjectBytes = origGetObjectBytes;
      ports.ai.verifyClosingPhoto = origVerifyClosingPhoto;
    }

    // Attach an existing evidence s3Key onto hr-rd-006 to test recycled photo detection
    const existingEvKey = buildScopedStorageKey({
      kind: 'photo',
      ownerEntityId: OTHER_OWNER_ID,
      fileId: 'existing-ev-01',
      ext: 'jpg',
    });
    const store = getLocalStore();
    const hr = store.canonicalIssues.find((i) => i.publicKey === 'hr-rd-006')!;
    const hrEv = store.evidenceItems.find((e) => e.canonicalIssueId === hr.id)!;
    hrEv.s3Key = existingEvKey;
    saveLocalStore(store);

    const existingBytes = makeJpegBytes(2048, 0x33);
    const uniqueBytes = makeJpegBytes(2048, 0x77);

    const getBytesSpy = vi
      .spyOn(ports.storage, 'getObjectBytes')
      .mockImplementation(async (key: string) => {
        if (key === existingEvKey) {
          return {
            ok: true,
            data: { bytes: existingBytes, contentType: 'image/jpeg' },
          };
        }
        if (key === ownKey) {
          return {
            ok: true,
            data: { bytes: existingBytes, contentType: 'image/jpeg' },
          };
        }
        return {
          ok: false,
          error: { code: 'NOT_FOUND', message: 'Not found.' },
        };
      });

    // Recycled / duplicate bytes -> warning with recycled_or_duplicate
    const dupRes = await verifyClosingPhotoRoute(
      postJson(
        'http://localhost:3000/api/moderator/issues/hr-rd-006/verify-closing-photo',
        { photoKey: ownKey, fileName: 'after_repair.jpg' },
      ),
      { params: Promise.resolve({ id: 'hr-rd-006' }) },
    );
    expect(dupRes.status).toBe(200);
    expectNoStore(dupRes);
    const dupData = (await dupRes.json()) as {
      assessment: string;
      flags: string[];
      issueId: string;
      provenance: { mode: string };
    };
    expect(dupData.assessment).toBe('warning');
    expect(dupData.flags).toContain('recycled_or_duplicate');
    expect(dupData.issueId).toBe('hr-rd-006');
    expect(dupData.provenance.mode).toBe('demo_fallback');
    expectNoPrivateFields(dupData);

    // Unique valid JPEG bytes -> consistent
    getBytesSpy.mockImplementation(async (key: string) => {
      if (key === existingEvKey) {
        return {
          ok: true,
          data: { bytes: existingBytes, contentType: 'image/jpeg' },
        };
      }
      if (key === ownKey) {
        return {
          ok: true,
          data: { bytes: uniqueBytes, contentType: 'image/jpeg' },
        };
      }
      return {
        ok: false,
        error: { code: 'NOT_FOUND', message: 'Not found.' },
      };
    });

    const okRes = await verifyClosingPhotoRoute(
      postJson(
        'http://localhost:3000/api/moderator/issues/hr-rd-006/verify-closing-photo',
        { photoKey: ownKey, fileName: 'fresh_after_repair.jpg' },
      ),
      { params: Promise.resolve({ id: 'hr-rd-006' }) },
    );
    expect(okRes.status).toBe(200);
    expectNoStore(okRes);
    const okData = (await okRes.json()) as {
      assessment: string;
      flags: string[];
    };
    expect(okData.assessment).toBe('consistent');
    expect(okData.flags).toHaveLength(0);
    expectNoPrivateFields(okData);
  });
});
