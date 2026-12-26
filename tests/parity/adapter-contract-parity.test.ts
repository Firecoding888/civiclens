// @vitest-environment node
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';

// ---------------------------------------------------------------------------
// Offline Drizzle DB stub (zero live PostgreSQL / Aurora / AWS connections)
// ---------------------------------------------------------------------------

type QueryResultQueue = unknown[][];

interface ChainableStub {
  from: () => ChainableStub;
  leftJoin: () => ChainableStub;
  innerJoin: () => ChainableStub;
  where: () => ChainableStub;
  orderBy: () => ChainableStub;
  limit: () => ChainableStub;
  offset: () => ChainableStub;
  groupBy: () => ChainableStub;
  set: () => ChainableStub;
  values: () => ChainableStub;
  returning: () => ChainableStub;
  onConflictDoNothing: () => ChainableStub;
  then: Promise<unknown[]>['then'];
  catch: Promise<unknown[]>['catch'];
  finally: Promise<unknown[]>['finally'];
}

function makeChain(rows: unknown[]): ChainableStub {
  const promise = Promise.resolve(rows);
  const chain: ChainableStub = {
    from: () => chain,
    leftJoin: () => chain,
    innerJoin: () => chain,
    where: () => chain,
    orderBy: () => chain,
    limit: () => chain,
    offset: () => chain,
    groupBy: () => chain,
    set: () => chain,
    values: () => chain,
    returning: () => chain,
    onConflictDoNothing: () => chain,
    then: promise.then.bind(promise),
    catch: promise.catch.bind(promise),
    finally: promise.finally.bind(promise),
  };
  return chain;
}

let stubQueue: QueryResultQueue = [];

function nextRows(): unknown[] {
  return stubQueue.length > 0 ? (stubQueue.shift() ?? []) : [];
}

interface StubDb {
  select: () => ChainableStub;
  insert: () => ChainableStub;
  update: () => ChainableStub;
  delete: () => ChainableStub;
  execute: () => Promise<{ rows: unknown[] }>;
  transaction: <T>(fn: (tx: StubDb) => Promise<T>) => Promise<T>;
}

const mockStubDb: StubDb = {
  select: () => makeChain(nextRows()),
  insert: () => makeChain(nextRows()),
  update: () => makeChain(nextRows()),
  delete: () => makeChain(nextRows()),
  execute: () => Promise.resolve({ rows: nextRows() }),
  transaction: async <T>(fn: (tx: StubDb) => Promise<T>): Promise<T> =>
    fn(mockStubDb),
};

vi.mock('@/db', () => ({
  createDb: () => mockStubDb,
  createDbAsync: async () => mockStubDb,
}));

// Imports must follow vi.mock('@/db', ...)
import {
  createLocalIssueRepository,
  createLocalModerationRepository,
  createLocalReportRepository,
} from '@/core/adapters/local';
import {
  getLocalStore,
  resetLocalStore,
  saveLocalStore,
} from '@/core/adapters/local/store';
import {
  createPostgresIssueRepository,
  createPostgresModerationRepository,
  createPostgresReportRepository,
} from '@/core/adapters/postgres';
import {
  DUPLICATE_SCORER_VERSION,
  HIGH_CONFIDENCE_THRESHOLD,
  MEDIUM_CONFIDENCE_THRESHOLD,
  SEED_EMBEDDING_MODEL,
  computeHybridDuplicateScore,
  routeDuplicateMatch,
} from '@/core/domain/duplicate-detection';
import {
  ALLOWED_STAGE_TRANSITIONS,
  canTransitionWorkflowStatus,
  syncOpen311Status,
  type WorkflowStatus,
} from '@/core/domain/moderation';
import {
  MASKED_AUTHOR_LABELS,
  PublicIssueDTOSchema,
} from '@/core/domain/public-dto';
import { buildScopedStorageKey } from '@/core/domain/report-intake';

// ---------------------------------------------------------------------------
// Fixtures & Local Store Isolation
// ---------------------------------------------------------------------------

const FIXTURE_ISSUE_UUID = '11111111-1111-4111-8111-111111111111';
const FIXTURE_EV_UUID = '22222222-2222-4222-8222-222222222222';
const FIXTURE_MERGE_UUID = '33333333-3333-4333-8333-333333333333';
const FIXTURE_REPORT_UUID = '44444444-4444-4444-8444-444444444444';
const FIXTURE_AUTHOR_UUID = '55555555-5555-4555-8555-555555555555';
const FIXTURE_OTHER_USER_UUID = '66666666-6666-4666-8666-666666666666';

const MODERATOR_ACTOR = {
  actorUserId: '8989f9ef-8889-485c-ab89-fd158a89fb82',
  actorDisplayName: 'Moderator Demo',
  actorRole: 'moderators' as const,
};

const NOW_ISO = '2026-12-25T10:00:00.000Z';
const NOW_DATE = new Date(NOW_ISO);

function makePgIssueRow(overrides: Record<string, unknown> = {}) {
  return {
    id: FIXTURE_ISSUE_UUID,
    publicKey: 'dl-rd-001',
    title: 'Severe pothole cluster near Rajiv Chowk Gate 6',
    summaryEn: 'Three converging commuter reports of deep potholes at Rajiv Chowk.',
    language: 'en' as const,
    category: 'pothole' as const,
    open311Status: 'open' as const,
    workflowStatus: 'reported' as const,
    severity: 4,
    wardZone: 'Ward 104 - Connaught Place',
    areaLabel: 'Rajiv Chowk, Central Delhi',
    jurisdiction: 'NDMC' as const,
    lat: 28.6328,
    lng: 77.2197,
    evidenceCount: 3,
    confirmCount: 4,
    uniqueReporters: 3,
    corroborationScore: 0.91,
    priorityIndex: 88,
    isCanonicalHighlight: true,
    mergedIntoIssueId: null,
    resolutionNote: null,
    version: 1,
    updatedAt: NOW_DATE,
    ...overrides,
  };
}

let tempDir: string;
let prevStorePath: string | undefined;
let prevDatabaseUrl: string | undefined;
let prevAuroraClusterArn: string | undefined;
let prevAuroraSecretArn: string | undefined;

describe('adapter contract parity (local vs mocked postgres)', () => {
  beforeAll(() => {
    prevStorePath = process.env.CIVICLENS_LOCAL_STORE_PATH;
    prevDatabaseUrl = process.env.DATABASE_URL;
    prevAuroraClusterArn = process.env.AURORA_CLUSTER_ARN;
    prevAuroraSecretArn = process.env.AURORA_SECRET_ARN;

    // Guarantee zero live DB/Aurora env vars are required
    delete process.env.DATABASE_URL;
    delete process.env.AURORA_CLUSTER_ARN;
    delete process.env.AURORA_SECRET_ARN;

    tempDir = mkdtempSync(join(tmpdir(), 'civiclens-parity-test-'));
    process.env.CIVICLENS_LOCAL_STORE_PATH = join(tempDir, 'db.json');
    resetLocalStore();
  });

  beforeEach(() => {
    stubQueue = [];
    resetLocalStore();
  });

  afterAll(() => {
    resetLocalStore();
    if (prevStorePath === undefined) {
      delete process.env.CIVICLENS_LOCAL_STORE_PATH;
    } else {
      process.env.CIVICLENS_LOCAL_STORE_PATH = prevStorePath;
    }
    if (prevDatabaseUrl === undefined) {
      delete process.env.DATABASE_URL;
    } else {
      process.env.DATABASE_URL = prevDatabaseUrl;
    }
    if (prevAuroraClusterArn === undefined) {
      delete process.env.AURORA_CLUSTER_ARN;
    } else {
      process.env.AURORA_CLUSTER_ARN = prevAuroraClusterArn;
    }
    if (prevAuroraSecretArn === undefined) {
      delete process.env.AURORA_SECRET_ARN;
    } else {
      process.env.AURORA_SECRET_ARN = prevAuroraSecretArn;
    }
    rmSync(tempDir, { recursive: true, force: true });
  });

  // -------------------------------------------------------------------------
  // 1. Open311 status mapping & workflow guardrails
  // -------------------------------------------------------------------------
  describe('Open311 status mapping and workflow guardrails', () => {
    it('maps open and closed workflow statuses consistently and locks merged issues', () => {
      const openStatuses: WorkflowStatus[] = [
        'reported',
        'in_progress',
        'needs_review',
        'reopened',
      ];
      const closedStatuses: WorkflowStatus[] = [
        'resolved',
        'rejected',
        'merged',
      ];

      for (const status of openStatuses) {
        expect(syncOpen311Status(status)).toBe('open');
      }
      for (const status of closedStatuses) {
        expect(syncOpen311Status(status)).toBe('closed');
      }

      const allStatuses: WorkflowStatus[] = [...openStatuses, ...closedStatuses];
      expect(ALLOWED_STAGE_TRANSITIONS.merged).toEqual([]);
      for (const target of allStatuses) {
        expect(canTransitionWorkflowStatus('merged', target)).toBe(false);
      }
      expect(canTransitionWorkflowStatus('resolved', 'reopened')).toBe(true);
      expect(canTransitionWorkflowStatus('reported', 'resolved')).toBe(true);
    });
  });

  // -------------------------------------------------------------------------
  // 2. Public DTO contract & PII stripping
  // -------------------------------------------------------------------------
  describe('Public DTO contract and PII stripping', () => {
    const queueHydrationRows = (issueRow = makePgIssueRow()) => {
      const evidenceRows = [
        {
          id: FIXTURE_EV_UUID,
          publicKey: 'ev-pg-001',
          canonicalIssueId: issueRow.id,
          mediaType: 'photo' as const,
          language: 'en' as const,
          originalText: 'Deep pothole near metro exit',
          normalizedTextEn: 'Deep pothole near metro exit',
          publicAssetPath: '/images/samples/rajiv-chowk-pothole.jpg',
          transcriptText: null,
          reportHideName: true,
          createdAt: NOW_DATE,
          authorDisplayName: 'private.resident@example.com',
          authorHideName: false,
          // Extra simulated PII fields that must never survive DTO projection
          email: 'private.resident@example.com',
          cognitoSub: 'cognito-sub-secret-999',
          reporterId: FIXTURE_AUTHOR_UUID,
        },
      ];
      const timelineRows = [
        {
          id: 'tl-public-1',
          canonicalIssueId: issueRow.id,
          eventType: 'issue_created',
          visibility: 'public' as const,
          actorLabel: 'private.resident@example.com',
          hideActorName: true,
          summary: 'Issue opened from resident report.',
          originalText: null,
          normalizedTextEn: null,
          language: 'en' as const,
          payloadJson: null,
          statusFrom: null,
          statusTo: 'reported',
          statusNotes: null,
          createdAt: NOW_DATE,
          actorDisplayName: 'private.resident@example.com',
          actorHideName: true,
        },
        {
          id: 'tl-internal-secret',
          canonicalIssueId: issueRow.id,
          eventType: 'moderation_internal_note',
          visibility: 'internal' as const,
          actorLabel: 'mod.secret@example.com',
          hideActorName: true,
          summary: 'Internal moderator escalation note — must never leak.',
          originalText: null,
          normalizedTextEn: null,
          language: 'en' as const,
          payloadJson: null,
          statusFrom: null,
          statusTo: null,
          statusNotes: 'secret.note@example.com',
          createdAt: NOW_DATE,
          actorDisplayName: 'mod.secret@example.com',
          actorHideName: true,
        },
      ];

      stubQueue.push([issueRow], evidenceRows, timelineRows, []);
    };

    it('strictly validates listPublicIssues and getPublicIssueById on local and mocked postgres with zero PII leaks', async () => {
      const localIssues = createLocalIssueRepository();
      const pgIssues = createPostgresIssueRepository();

      // Local EN & HI
      const localList = await localIssues.listPublicIssues({ locale: 'en' });
      expect(localList.length).toBeGreaterThan(0);
      for (const item of localList) {
        const parsed = PublicIssueDTOSchema.parse(item);
        const json = JSON.stringify(parsed);
        expect(json).not.toContain('"email"');
        expect(json).not.toContain('"cognitoSub"');
        expect(json).not.toContain('"reporterId"');
        expect(json).not.toContain('"visibility":"internal"');
      }

      // Isolate masked author + internal timeline event in local temp store
      // to exercise the exact same PII/visibility filters as mocked postgres.
      const store = getLocalStore();
      const localIssueRow = store.canonicalIssues.find(
        (i) => i.publicKey === 'dl-rd-001',
      );
      expect(localIssueRow).toBeDefined();
      const localEvRows = store.evidenceItems.filter(
        (ev) => ev.canonicalIssueId === localIssueRow!.id,
      );
      expect(localEvRows.length).toBeGreaterThan(0);
      for (const ev of localEvRows) {
        ev.hideNamePublicly = true;
      }
      store.issueTimelineEvents.push({
        id: 'tl-local-internal-secret',
        canonicalIssueId: localIssueRow!.id,
        eventType: 'moderation_internal_note',
        visibility: 'internal',
        actorUserId: null,
        actorLabel: 'mod.secret@example.com',
        hideActorName: true,
        summary: 'Internal local note — must never leak.',
        originalText: null,
        normalizedTextEn: null,
        language: 'en',
        payloadJson: {},
        statusFrom: null,
        statusTo: null,
        statusNotes: 'secret.local@example.com',
        createdAtIso: NOW_ISO,
      });
      saveLocalStore(store);

      const localEn = await localIssues.getPublicIssueById('dl-rd-001', {
        locale: 'en',
      });
      const localHi = await localIssues.getPublicIssueById('dl-rd-001', {
        locale: 'hi',
      });
      expect(localEn).not.toBeNull();
      expect(localHi).not.toBeNull();
      PublicIssueDTOSchema.parse(localEn);
      PublicIssueDTOSchema.parse(localHi);

      // Local strips internal event and masks author identically per locale
      const localEnJson = JSON.stringify(localEn);
      expect(localEnJson).not.toContain('tl-local-internal-secret');
      expect(localEnJson).not.toContain('Internal local note');
      expect(localEnJson).not.toContain('@example.com');
      expect(localEn!.evidenceItems[0]?.authorLabel).toBe(
        MASKED_AUTHOR_LABELS.en,
      );
      expect(localHi!.evidenceItems[0]?.authorLabel).toBe(
        MASKED_AUTHOR_LABELS.hi,
      );

      // Mocked Postgres listPublicIssues (EN)
      queueHydrationRows();
      const pgList = await pgIssues.listPublicIssues({ locale: 'en' });
      expect(pgList).toHaveLength(1);
      const parsedPgListItem = PublicIssueDTOSchema.parse(pgList[0]);
      const pgListJson = JSON.stringify(parsedPgListItem);
      expect(pgListJson).not.toContain('@example.com');
      expect(pgListJson).not.toContain('cognito-sub-secret-999');
      expect(pgListJson).not.toContain(FIXTURE_AUTHOR_UUID);
      expect(pgListJson).not.toContain('tl-internal-secret');
      expect(pgListJson).not.toContain('Internal moderator escalation note');
      expect(parsedPgListItem.evidenceItems[0]?.authorLabel).toBe(
        MASKED_AUTHOR_LABELS.en,
      );
      expect(parsedPgListItem.timelineEvents.map((e) => e.id)).toEqual([
        'tl-public-1',
      ]);

      // Mocked Postgres getPublicIssueById (EN & HI)
      queueHydrationRows();
      const pgEn = await pgIssues.getPublicIssueById('dl-rd-001', {
        locale: 'en',
      });
      queueHydrationRows();
      const pgHi = await pgIssues.getPublicIssueById('dl-rd-001', {
        locale: 'hi',
      });
      expect(pgEn).not.toBeNull();
      expect(pgHi).not.toBeNull();
      PublicIssueDTOSchema.parse(pgEn);
      PublicIssueDTOSchema.parse(pgHi);
      expect(pgEn!.evidenceItems[0]?.authorLabel).toBe(MASKED_AUTHOR_LABELS.en);
      expect(pgHi!.evidenceItems[0]?.authorLabel).toBe(MASKED_AUTHOR_LABELS.hi);
      expect(pgEn!.timelineEvents.every((e) => e.id !== 'tl-internal-secret')).toBe(
        true,
      );
      expect(pgHi!.timelineEvents.every((e) => e.id !== 'tl-internal-secret')).toBe(
        true,
      );

      // Shared DTO key shape parity between local and mocked postgres
      expect(Object.keys(pgEn!).sort()).toEqual(Object.keys(localEn!).sort());
      expect(Object.keys(pgEn!.evidenceItems[0]!).sort()).toEqual(
        Object.keys(localEn!.evidenceItems[0]!).sort(),
      );
    });
  });

  // -------------------------------------------------------------------------
  // 3. Error-code parity across local and mocked postgres
  // -------------------------------------------------------------------------
  describe('PortErrorCode parity across local and mocked postgres', () => {
    it('returns VALIDATION_ERROR on invalid ReportRepository.submitReport payloads', async () => {
      const localReports = createLocalReportRepository();
      const pgReports = createPostgresReportRepository();

      const invalidPayload = {
        normalizedTitleEn: 'x',
        normalizedSummaryEn: 'short',
        category: 'pothole' as const,
        severity: 99,
        suggestedAgency: 'NDMC' as const,
        originalLanguage: 'en' as const,
        originalText: 'x',
        lat: 999,
        lng: -999,
        hideNamePublicly: true,
        humanEditedFields: [],
        reporterUserId: 'resident-test',
        reporterDisplayName: 'Resident',
        reporterRole: 'residents' as const,
      };

      const localRes = await localReports.submitReport!(invalidPayload);
      const pgRes = await pgReports.submitReport!(invalidPayload);

      expect(localRes.ok).toBe(false);
      expect(pgRes.ok).toBe(false);
      if (!localRes.ok && !pgRes.ok) {
        expect(localRes.error.code).toBe('VALIDATION_ERROR');
        expect(pgRes.error.code).toBe(localRes.error.code);
      }
    });

    it('matches VALIDATION_ERROR, NOT_FOUND, and CONFLICT across ModerationRepository methods', async () => {
      const localMod = createLocalModerationRepository();
      const pgMod = createPostgresModerationRepository();

      // mergeIssues: same source & target -> VALIDATION_ERROR
      const selfLocal = await localMod.mergeIssues({
        sourceIssueId: 'dl-rd-001',
        targetIssueId: 'dl-rd-001',
        sourceExpectedVersion: 1,
        targetExpectedVersion: 1,
        reason: 'Attempting to merge an issue into itself.',
        ...MODERATOR_ACTOR,
      });
      const selfPg = await pgMod.mergeIssues({
        sourceIssueId: 'dl-rd-001',
        targetIssueId: 'dl-rd-001',
        sourceExpectedVersion: 1,
        targetExpectedVersion: 1,
        reason: 'Attempting to merge an issue into itself.',
        ...MODERATOR_ACTOR,
      });
      expect(selfLocal.ok).toBe(false);
      expect(selfPg.ok).toBe(false);
      if (!selfLocal.ok && !selfPg.ok) {
        expect(selfLocal.error.code).toBe('VALIDATION_ERROR');
        expect(selfPg.error.code).toBe(selfLocal.error.code);
      }

      // mergeIssues: short reason -> VALIDATION_ERROR
      const shortMergeLocal = await localMod.mergeIssues({
        sourceIssueId: 'dl-rh-004',
        targetIssueId: 'dl-wl-003',
        sourceExpectedVersion: 1,
        targetExpectedVersion: 1,
        reason: 'short',
        ...MODERATOR_ACTOR,
      });
      const shortMergePg = await pgMod.mergeIssues({
        sourceIssueId: 'dl-rh-004',
        targetIssueId: 'dl-wl-003',
        sourceExpectedVersion: 1,
        targetExpectedVersion: 1,
        reason: 'short',
        ...MODERATOR_ACTOR,
      });
      expect(shortMergeLocal.ok).toBe(false);
      expect(shortMergePg.ok).toBe(false);
      if (!shortMergeLocal.ok && !shortMergePg.ok) {
        expect(shortMergeLocal.error.code).toBe('VALIDATION_ERROR');
        expect(shortMergePg.error.code).toBe(shortMergeLocal.error.code);
      }

      // mergeIssues: missing issue -> NOT_FOUND
      const missingMergeLocal = await localMod.mergeIssues({
        sourceIssueId: 'no-such-source',
        targetIssueId: 'dl-rd-001',
        sourceExpectedVersion: 1,
        targetExpectedVersion: 1,
        reason: 'Valid reason with more than ten characters.',
        ...MODERATOR_ACTOR,
      });
      stubQueue.push([], [makePgIssueRow()]);
      const missingMergePg = await pgMod.mergeIssues({
        sourceIssueId: 'no-such-source',
        targetIssueId: 'dl-rd-001',
        sourceExpectedVersion: 1,
        targetExpectedVersion: 1,
        reason: 'Valid reason with more than ten characters.',
        ...MODERATOR_ACTOR,
      });
      expect(missingMergeLocal.ok).toBe(false);
      expect(missingMergePg.ok).toBe(false);
      if (!missingMergeLocal.ok && !missingMergePg.ok) {
        expect(missingMergeLocal.error.code).toBe('NOT_FOUND');
        expect(missingMergePg.error.code).toBe(missingMergeLocal.error.code);
      }

      // mergeIssues: already-merged source -> CONFLICT
      const conflictMergeLocal = await localMod.mergeIssues({
        sourceIssueId: 'dl-cp-004-merged',
        targetIssueId: 'dl-rd-001',
        sourceExpectedVersion: 1,
        targetExpectedVersion: 1,
        reason: 'Attempting to re-merge an already merged issue.',
        ...MODERATOR_ACTOR,
      });
      stubQueue.push(
        [
          makePgIssueRow({
            id: '77777777-7777-4777-8777-777777777777',
            publicKey: 'dl-cp-004-merged',
            workflowStatus: 'merged',
          }),
        ],
        [makePgIssueRow()],
      );
      const conflictMergePg = await pgMod.mergeIssues({
        sourceIssueId: 'dl-cp-004-merged',
        targetIssueId: 'dl-rd-001',
        sourceExpectedVersion: 1,
        targetExpectedVersion: 1,
        reason: 'Attempting to re-merge an already merged issue.',
        ...MODERATOR_ACTOR,
      });
      expect(conflictMergeLocal.ok).toBe(false);
      expect(conflictMergePg.ok).toBe(false);
      if (!conflictMergeLocal.ok && !conflictMergePg.ok) {
        expect(conflictMergeLocal.error.code).toBe('CONFLICT');
        expect(conflictMergePg.error.code).toBe(conflictMergeLocal.error.code);
      }

      // unmergeIssues: short reason -> VALIDATION_ERROR
      const shortUnmergeLocal = await localMod.unmergeIssues({
        mergeId: FIXTURE_MERGE_UUID,
        expectedTargetVersion: 1,
        reason: 'no',
        ...MODERATOR_ACTOR,
      });
      const shortUnmergePg = await pgMod.unmergeIssues({
        mergeId: FIXTURE_MERGE_UUID,
        expectedTargetVersion: 1,
        reason: 'no',
        ...MODERATOR_ACTOR,
      });
      expect(shortUnmergeLocal.ok).toBe(false);
      expect(shortUnmergePg.ok).toBe(false);
      if (!shortUnmergeLocal.ok && !shortUnmergePg.ok) {
        expect(shortUnmergeLocal.error.code).toBe('VALIDATION_ERROR');
        expect(shortUnmergePg.error.code).toBe(shortUnmergeLocal.error.code);
      }

      // unmergeIssues: missing merge -> NOT_FOUND
      const missingUnmergeLocal = await localMod.unmergeIssues({
        mergeId: 'missing-merge-id',
        expectedTargetVersion: 1,
        reason: 'Reversing merge record that does not exist.',
        ...MODERATOR_ACTOR,
      });
      stubQueue.push([]);
      const missingUnmergePg = await pgMod.unmergeIssues({
        mergeId: 'missing-merge-id',
        expectedTargetVersion: 1,
        reason: 'Reversing merge record that does not exist.',
        ...MODERATOR_ACTOR,
      });
      expect(missingUnmergeLocal.ok).toBe(false);
      expect(missingUnmergePg.ok).toBe(false);
      if (!missingUnmergeLocal.ok && !missingUnmergePg.ok) {
        expect(missingUnmergeLocal.error.code).toBe('NOT_FOUND');
        expect(missingUnmergePg.error.code).toBe(missingUnmergeLocal.error.code);
      }

      // splitIssue: empty evidence & short reason -> VALIDATION_ERROR
      const badSplitLocal = await localMod.splitIssue({
        issueId: 'dl-rd-001',
        expectedVersion: 1,
        evidenceItemIds: [],
        newTitle: 'Split issue',
        reason: 'bad',
        ...MODERATOR_ACTOR,
      });
      const badSplitPg = await pgMod.splitIssue({
        issueId: 'dl-rd-001',
        expectedVersion: 1,
        evidenceItemIds: [],
        newTitle: 'Split issue',
        reason: 'bad',
        ...MODERATOR_ACTOR,
      });
      expect(badSplitLocal.ok).toBe(false);
      expect(badSplitPg.ok).toBe(false);
      if (!badSplitLocal.ok && !badSplitPg.ok) {
        expect(badSplitLocal.error.code).toBe('VALIDATION_ERROR');
        expect(badSplitPg.error.code).toBe(badSplitLocal.error.code);
      }

      // splitIssue: merged issue -> CONFLICT
      const conflictSplitLocal = await localMod.splitIssue({
        issueId: 'dl-cp-004-merged',
        expectedVersion: 1,
        evidenceItemIds: ['ev-1'],
        newTitle: 'Split merged issue',
        reason: 'Trying to split an already merged canonical issue.',
        ...MODERATOR_ACTOR,
      });
      stubQueue.push([
        makePgIssueRow({
          publicKey: 'dl-cp-004-merged',
          workflowStatus: 'merged',
        }),
      ]);
      const conflictSplitPg = await pgMod.splitIssue({
        issueId: 'dl-cp-004-merged',
        expectedVersion: 1,
        evidenceItemIds: ['ev-1'],
        newTitle: 'Split merged issue',
        reason: 'Trying to split an already merged canonical issue.',
        ...MODERATOR_ACTOR,
      });
      expect(conflictSplitLocal.ok).toBe(false);
      expect(conflictSplitPg.ok).toBe(false);
      if (!conflictSplitLocal.ok && !conflictSplitPg.ok) {
        expect(conflictSplitLocal.error.code).toBe('CONFLICT');
        expect(conflictSplitPg.error.code).toBe(conflictSplitLocal.error.code);
      }

      // performIssueAction: missing note on reject (on valid existing issue) -> VALIDATION_ERROR
      const rejectNoNoteLocal = await localMod.performIssueAction({
        issueId: 'dl-rd-001',
        action: 'reject',
        expectedVersion: 1,
        note: '',
        ...MODERATOR_ACTOR,
      });
      const rejectNoNotePg = await pgMod.performIssueAction({
        issueId: 'dl-rd-001',
        action: 'reject',
        expectedVersion: 1,
        note: '',
        ...MODERATOR_ACTOR,
      });
      expect(rejectNoNoteLocal.ok).toBe(false);
      expect(rejectNoNotePg.ok).toBe(false);
      if (!rejectNoNoteLocal.ok && !rejectNoNotePg.ok) {
        expect(rejectNoNoteLocal.error.code).toBe('VALIDATION_ERROR');
        expect(rejectNoNotePg.error.code).toBe(rejectNoNoteLocal.error.code);
      }

      // performIssueAction: missing issue with valid reject note -> NOT_FOUND
      const rejectMissingLocal = await localMod.performIssueAction({
        issueId: 'non-existent-issue',
        action: 'reject',
        expectedVersion: 1,
        note: 'Duplicate spam report with no civic defect.',
        ...MODERATOR_ACTOR,
      });
      stubQueue.push([]);
      const rejectMissingPg = await pgMod.performIssueAction({
        issueId: 'non-existent-issue',
        action: 'reject',
        expectedVersion: 1,
        note: 'Duplicate spam report with no civic defect.',
        ...MODERATOR_ACTOR,
      });
      expect(rejectMissingLocal.ok).toBe(false);
      expect(rejectMissingPg.ok).toBe(false);
      if (!rejectMissingLocal.ok && !rejectMissingPg.ok) {
        expect(rejectMissingLocal.error.code).toBe('NOT_FOUND');
        expect(rejectMissingPg.error.code).toBe(rejectMissingLocal.error.code);
      }
    });

    it('matches FORBIDDEN parity on adapter-enforced authorization guards (reopenResolvedIssue & unlinkAutoLinkedReport)', async () => {
      // Note: ModerationRepository methods rely on API route-layer RBAC guards
      // (/api/moderator/**) rather than checking input.actorRole inside adapters.
      // Adapter-level FORBIDDEN guards are enforced on reopenResolvedIssue and
      // unlinkAutoLinkedReport; verify exact parity across both adapters.
      const localIssues = createLocalIssueRepository();
      const pgIssues = createPostgresIssueRepository();
      const localReports = createLocalReportRepository();
      const pgReports = createPostgresReportRepository();

      // 1. reopenResolvedIssue: non-author, non-confirmer, non-moderator -> FORBIDDEN
      const reopenForbiddenLocal = await localIssues.reopenResolvedIssue!({
        id: 'dl-rd-001',
        note: 'The pothole opened again after overnight rain.',
        expectedVersion: 1,
        userId: 'unrelated-analyst-sub',
        displayName: 'Analyst User',
        role: 'analysts',
        groups: ['analysts'],
      });
      stubQueue.push(
        [
          {
            id: FIXTURE_ISSUE_UUID,
            publicKey: 'dl-rd-001',
            workflowStatus: 'resolved',
            severity: 3,
            confirmCount: 1,
            version: 1,
          },
        ],
        [], // no matching user profile
      );
      const reopenForbiddenPg = await pgIssues.reopenResolvedIssue!({
        id: 'dl-rd-001',
        note: 'The pothole opened again after overnight rain.',
        expectedVersion: 1,
        userId: 'unrelated-analyst-sub',
        displayName: 'Analyst User',
        role: 'analysts',
        groups: ['analysts'],
      });
      expect(reopenForbiddenLocal.ok).toBe(false);
      expect(reopenForbiddenPg.ok).toBe(false);
      if (!reopenForbiddenLocal.ok && !reopenForbiddenPg.ok) {
        expect(reopenForbiddenLocal.error.code).toBe('FORBIDDEN');
        expect(reopenForbiddenPg.error.code).toBe(
          reopenForbiddenLocal.error.code,
        );
      }

      // 2. reopenResolvedIssue: foreign photoKey owned by another user -> FORBIDDEN
      const foreignPhotoKey = buildScopedStorageKey({
        kind: 'photo',
        ownerEntityId: 'owner-user-a',
        fileId: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
        ext: 'jpg',
      });
      const photoForbiddenLocal = await localIssues.reopenResolvedIssue!({
        id: 'dl-rd-001',
        note: 'Reopening with someone else uploaded photo key.',
        expectedVersion: 1,
        photoKey: foreignPhotoKey,
        userId: 'owner-user-b',
        displayName: 'User B',
        role: 'residents',
        groups: ['residents'],
      });
      const photoForbiddenPg = await pgIssues.reopenResolvedIssue!({
        id: 'dl-rd-001',
        note: 'Reopening with someone else uploaded photo key.',
        expectedVersion: 1,
        photoKey: foreignPhotoKey,
        userId: 'owner-user-b',
        displayName: 'User B',
        role: 'residents',
        groups: ['residents'],
      });
      expect(photoForbiddenLocal.ok).toBe(false);
      expect(photoForbiddenPg.ok).toBe(false);
      if (!photoForbiddenLocal.ok && !photoForbiddenPg.ok) {
        expect(photoForbiddenLocal.error.code).toBe('FORBIDDEN');
        expect(photoForbiddenPg.error.code).toBe(
          photoForbiddenLocal.error.code,
        );
      }

      // 3. unlinkAutoLinkedReport: non-author -> FORBIDDEN
      const store = getLocalStore();
      const firstReport = store.reports[0];
      expect(firstReport).toBeDefined();

      const unlinkForbiddenLocal = await localReports.unlinkAutoLinkedReport!({
        reportId: firstReport!.id,
        actorUserId: FIXTURE_OTHER_USER_UUID,
      });
      stubQueue.push(
        [
          {
            id: FIXTURE_REPORT_UUID,
            reporterId: FIXTURE_AUTHOR_UUID,
            canonicalIssueId: FIXTURE_ISSUE_UUID,
            rawText: 'Duplicate report text',
            normalizedTitleEn: 'Duplicate report',
            normalizedSummaryEn: 'Duplicate report summary',
            language: 'en',
            category: 'pothole',
            severity: 3,
            lat: 28.63,
            lng: 77.21,
            hideNamePublicly: true,
          },
        ],
        [
          {
            id: FIXTURE_OTHER_USER_UUID,
            displayName: 'Different User',
          },
        ],
      );
      const unlinkForbiddenPg = await pgReports.unlinkAutoLinkedReport!({
        reportId: FIXTURE_REPORT_UUID,
        actorUserId: FIXTURE_OTHER_USER_UUID,
      });
      expect(unlinkForbiddenLocal.ok).toBe(false);
      expect(unlinkForbiddenPg.ok).toBe(false);
      if (!unlinkForbiddenLocal.ok && !unlinkForbiddenPg.ok) {
        expect(unlinkForbiddenLocal.error.code).toBe('FORBIDDEN');
        expect(unlinkForbiddenPg.error.code).toBe(
          unlinkForbiddenLocal.error.code,
        );
      }
    });
  });

  // -------------------------------------------------------------------------
  // 4. Reversibility & duplicate-routing invariants
  // -------------------------------------------------------------------------
  describe('Merge/unmerge/split reversibility and 3-band duplicate routing', () => {
    it('preserves evidence counts and restores status across merge -> unmerge and split round-trips', async () => {
      const localIssues = createLocalIssueRepository();
      const localMod = createLocalModerationRepository();

      const queueBefore = await localMod.listTriageQueue();
      expect(queueBefore.ok).toBe(true);
      if (!queueBefore.ok) return;

      const pair = queueBefore.data.duplicateReview.find(
        (p) =>
          p.sourceIssue.id === 'dl-rh-004' &&
          p.candidateIssue.id === 'dl-wl-003',
      );
      expect(pair).toBeDefined();

      const sourceBefore = await localIssues.getPublicIssueById('dl-rh-004');
      const targetBefore = await localIssues.getPublicIssueById('dl-wl-003');
      expect(sourceBefore).not.toBeNull();
      expect(targetBefore).not.toBeNull();

      const combinedEvidenceBefore =
        sourceBefore!.evidenceCount + targetBefore!.evidenceCount;

      const mergeRes = await localMod.mergeIssues({
        sourceIssueId: 'dl-rh-004',
        targetIssueId: 'dl-wl-003',
        sourceExpectedVersion: sourceBefore!.version,
        targetExpectedVersion: targetBefore!.version,
        reason: 'Consolidating matching water leakage reports near Rohini Sector 7.',
        duplicateCandidateId: pair!.id,
        ...MODERATOR_ACTOR,
      });
      expect(mergeRes.ok).toBe(true);
      if (!mergeRes.ok) return;

      expect(mergeRes.data.targetEvidenceCount).toBe(combinedEvidenceBefore);

      const unmergeRes = await localMod.unmergeIssues({
        mergeId: mergeRes.data.mergeId,
        expectedTargetVersion: mergeRes.data.targetVersion,
        reason: 'Reversing merge after verifying distinct pipeline branches.',
        ...MODERATOR_ACTOR,
      });
      expect(unmergeRes.ok).toBe(true);
      if (!unmergeRes.ok) return;

      expect(unmergeRes.data.isReversed).toBe(true);
      expect(unmergeRes.data.sourceWorkflowStatus).toBe(
        sourceBefore!.workflowStatus,
      );
      expect(unmergeRes.data.sourceOpen311Status).toBe(
        syncOpen311Status(sourceBefore!.workflowStatus),
      );
      expect(unmergeRes.data.sourceEvidenceCount).toBe(
        sourceBefore!.evidenceCount,
      );
      expect(unmergeRes.data.targetEvidenceCount).toBe(
        targetBefore!.evidenceCount,
      );

      // Split reversibility/conservation invariant on Rajiv Chowk dl-rd-001
      const store = getLocalStore();
      const parentBefore = await localIssues.getPublicIssueById('dl-rd-001');
      expect(parentBefore).not.toBeNull();
      expect(parentBefore!.evidenceItems.length).toBeGreaterThanOrEqual(2);

      const parentRecord = store.canonicalIssues.find(
        (i) => i.publicKey === 'dl-rd-001',
      );
      const firstEv = store.evidenceItems.find(
        (ev) => ev.canonicalIssueId === parentRecord?.id,
      );
      expect(firstEv).toBeDefined();

      const splitRes = await localMod.splitIssue({
        issueId: 'dl-rd-001',
        expectedVersion: parentBefore!.version,
        evidenceItemIds: [firstEv!.id],
        newTitle: 'Adjacent pavement sinkhole near Metro Gate 5',
        reason: 'Evidence belongs to a separate adjacent defect cluster.',
        ...MODERATOR_ACTOR,
      });
      expect(splitRes.ok).toBe(true);
      if (!splitRes.ok) return;

      const parentAfter = await localIssues.getPublicIssueById('dl-rd-001');
      const childAfter = await localIssues.getPublicIssueById(
        splitRes.data.newIssueId,
      );
      expect(parentAfter).not.toBeNull();
      expect(childAfter).not.toBeNull();
      expect(parentAfter!.evidenceCount + childAfter!.evidenceCount).toBe(
        parentBefore!.evidenceCount,
      );
    });

    it('routes duplicate scores deterministically across auto_link, confirm_prompt, and new_issue bands', () => {
      expect(DUPLICATE_SCORER_VERSION).toBe('hybrid-v1.0.0');
      expect(SEED_EMBEDDING_MODEL).toBe('local-seeded-v1');
      expect(HIGH_CONFIDENCE_THRESHOLD).toBe(0.88);
      expect(MEDIUM_CONFIDENCE_THRESHOLD).toBe(0.6);

      const autoScore = computeHybridDuplicateScore({
        queryCategory: 'pothole',
        candidateCategory: 'pothole',
        geoDistanceMeters: 10,
        vectorSimilarity: 0.96,
        vectorMatchesModel: true,
        updatedAtIso: NOW_ISO,
        now: NOW_DATE,
      });
      const autoScoreRepeat = computeHybridDuplicateScore({
        queryCategory: 'pothole',
        candidateCategory: 'pothole',
        geoDistanceMeters: 10,
        vectorSimilarity: 0.96,
        vectorMatchesModel: true,
        updatedAtIso: NOW_ISO,
        now: NOW_DATE,
      });
      expect(autoScore).toEqual(autoScoreRepeat);
      expect(autoScore.combinedScore).toBeGreaterThanOrEqual(
        HIGH_CONFIDENCE_THRESHOLD,
      );
      expect(
        routeDuplicateMatch({
          combinedScore: autoScore.combinedScore,
          categoryMatch: autoScore.categoryMatch,
          geoDistanceMeters: 10,
          queryCategory: 'pothole',
          candidateWorkflowStatus: 'reported',
          vectorMatchesModel: true,
        }).confidenceTier,
      ).toBe('auto_link');

      const promptScore = computeHybridDuplicateScore({
        queryCategory: 'pothole',
        candidateCategory: 'pothole',
        geoDistanceMeters: 35,
        vectorSimilarity: 0.65,
        vectorMatchesModel: true,
        updatedAtIso: NOW_ISO,
        now: NOW_DATE,
      });
      expect(promptScore.combinedScore).toBeGreaterThanOrEqual(
        MEDIUM_CONFIDENCE_THRESHOLD,
      );
      expect(promptScore.combinedScore).toBeLessThan(HIGH_CONFIDENCE_THRESHOLD);
      expect(
        routeDuplicateMatch({
          combinedScore: promptScore.combinedScore,
          categoryMatch: promptScore.categoryMatch,
          geoDistanceMeters: 35,
          queryCategory: 'pothole',
          candidateWorkflowStatus: 'reported',
          vectorMatchesModel: true,
        }).confidenceTier,
      ).toBe('confirm_prompt');

      const newIssueScore = computeHybridDuplicateScore({
        queryCategory: 'pothole',
        candidateCategory: 'streetlight',
        geoDistanceMeters: 500,
        vectorSimilarity: 0.12,
        vectorMatchesModel: true,
        updatedAtIso: NOW_ISO,
        now: NOW_DATE,
      });
      expect(newIssueScore.combinedScore).toBeLessThan(
        MEDIUM_CONFIDENCE_THRESHOLD,
      );
      expect(
        routeDuplicateMatch({
          combinedScore: newIssueScore.combinedScore,
          categoryMatch: newIssueScore.categoryMatch,
          geoDistanceMeters: 500,
          queryCategory: 'pothole',
          candidateWorkflowStatus: 'reported',
          vectorMatchesModel: true,
        }).confidenceTier,
      ).toBe('new_issue');
    });
  });

  // -------------------------------------------------------------------------
  // ModerationRepository defense-in-depth actorRole authorization parity
  // -------------------------------------------------------------------------
  describe('ModerationRepository actorRole authorization parity', () => {
    it.each(['residents', 'analysts'] as const)(
      'rejects %s on all 6 mutating ModerationRepository methods across local and postgres adapters',
      async (unauthorizedRole) => {
        const localMod = createLocalModerationRepository();
        const pgMod = createPostgresModerationRepository();
        const unauthorizedActor = {
          actorUserId: 'unauth-user-01',
          actorDisplayName: 'Unauthorized Actor',
          actorRole: unauthorizedRole,
        };

        const storeBefore = JSON.stringify(getLocalStore());

        const cases = [
          (repo: typeof localMod) =>
            repo.mergeIssues({
              sourceIssueId: 'dl-rh-004',
              targetIssueId: 'dl-wl-003',
              sourceExpectedVersion: 1,
              targetExpectedVersion: 1,
              reason: 'Unauthorized merge attempt for defense-in-depth test.',
              ...unauthorizedActor,
            }),
          (repo: typeof localMod) =>
            repo.unmergeIssues({
              mergeId: 'merge-001',
              expectedTargetVersion: 2,
              reason: 'Unauthorized unmerge attempt for defense-in-depth test.',
              ...unauthorizedActor,
            }),
          (repo: typeof localMod) =>
            repo.splitIssue({
              issueId: 'dl-rd-001',
              expectedVersion: 1,
              evidenceItemIds: ['ev-001'],
              newTitle: 'Unauthorized split title',
              reason: 'Unauthorized split attempt for defense-in-depth test.',
              ...unauthorizedActor,
            }),
          (repo: typeof localMod) =>
            repo.dismissDuplicateCandidate({
              candidateId: 'cand-001',
              reason: 'Unauthorized dismiss attempt',
              ...unauthorizedActor,
            }),
          (repo: typeof localMod) =>
            repo.performIssueAction({
              issueId: 'dl-rd-001',
              action: 'reject',
              note: 'Unauthorized reject attempt for defense-in-depth test.',
              expectedVersion: 1,
              ...unauthorizedActor,
            }),
          (repo: typeof localMod) =>
            repo.overrideIssueAi({
              issueId: 'dl-rd-001',
              expectedVersion: 1,
              category: 'garbage',
              overrideNote: 'Unauthorized override note',
              ...unauthorizedActor,
            }),
        ];

        for (const run of cases) {
          const [localRes, pgRes] = await Promise.all([
            run(localMod),
            run(pgMod),
          ]);
          expect(localRes.ok).toBe(false);
          expect(pgRes.ok).toBe(false);
          if (!localRes.ok && !pgRes.ok) {
            expect(localRes.error.code).toBe('FORBIDDEN');
            expect(pgRes.error.code).toBe('FORBIDDEN');
            expect(localRes.error.message).toBe(pgRes.error.message);
          }
        }

        // Neither local state nor Postgres DB was touched or queried.
        expect(JSON.stringify(getLocalStore())).toBe(storeBefore);
        expect(stubQueue).toHaveLength(0);
      },
    );
  });
});
