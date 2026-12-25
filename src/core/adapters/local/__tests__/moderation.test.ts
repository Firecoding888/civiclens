// @vitest-environment node
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import {
  createLocalIssueRepository,
  createLocalModerationRepository,
} from '@/core/adapters/local';
import { getLocalStore, resetLocalStore } from '@/core/adapters/local/store';

const MODERATOR_ACTOR = {
  actorUserId: '8989f9ef-8889-485c-ab89-fd158a89fb82',
  actorDisplayName: 'Moderator Demo',
  actorRole: 'moderators' as const,
};

let tempDir: string;
let prevStorePath: string | undefined;

describe('local moderation transactional repository', () => {
  beforeEach(() => {
    prevStorePath = process.env.CIVICLENS_LOCAL_STORE_PATH;
    tempDir = mkdtempSync(join(tmpdir(), 'civiclens-mod-test-'));
    process.env.CIVICLENS_LOCAL_STORE_PATH = join(tempDir, 'db.json');
    resetLocalStore();
  });

  afterEach(() => {
    resetLocalStore();
    if (prevStorePath === undefined) {
      delete process.env.CIVICLENS_LOCAL_STORE_PATH;
    } else {
      process.env.CIVICLENS_LOCAL_STORE_PATH = prevStorePath;
    }
    rmSync(tempDir, { recursive: true, force: true });
  });

  it('surfaces seeded duplicate review, reopened, high-severity, and merged history stories', async () => {
    const modRepo = createLocalModerationRepository();
    const res = await modRepo.listTriageQueue();

    expect(res.ok).toBe(true);
    if (!res.ok) return;

    const dupPair = res.data.duplicateReview.find(
      (p) =>
        p.sourceIssue.id === 'dl-rh-004' &&
        p.candidateIssue.id === 'dl-wl-003',
    );
    expect(dupPair).toBeDefined();

    expect(res.data.reopened.some((i) => i.id === 'hr-rd-006')).toBe(true);
    expect(res.data.highSeverity.some((i) => i.id === 'hr-rd-006')).toBe(true);

    const merged = res.data.mergedHistory.find(
      (m) =>
        m.sourceIssueId === 'dl-cp-004-merged' &&
        m.targetIssueId === 'dl-cp-002',
    );
    expect(merged).toBeDefined();
    expect(merged?.isReversed).toBe(false);

    // Zero private fields leaked
    const serialized = JSON.stringify(res.data);
    expect(serialized).not.toContain('overrideByUserId');
    expect(serialized).not.toContain('mergedByUserId');
    expect(serialized).not.toContain('reversedByUserId');
    expect(serialized).not.toContain('s3Key');
  });

  it('unmerges seeded dl-cp-004-merged -> dl-cp-002 keeping all 5 confirmations on dl-cp-002', async () => {
    const modRepo = createLocalModerationRepository();
    const queue = await modRepo.listTriageQueue();
    expect(queue.ok).toBe(true);
    if (!queue.ok) return;

    const seededMerge = queue.data.mergedHistory.find(
      (m) => m.sourceIssueId === 'dl-cp-004-merged',
    );
    expect(seededMerge).toBeDefined();

    const unmerge = await modRepo.unmergeIssues({
      mergeId: seededMerge!.id,
      expectedTargetVersion: seededMerge!.targetVersion,
      reason: 'Re-examining carriageway blocks separately after site check.',
      ...MODERATOR_ACTOR,
    });

    expect(unmerge.ok).toBe(true);
    if (!unmerge.ok) return;

    expect(unmerge.data.isReversed).toBe(true);
    expect(unmerge.data.sourceWorkflowStatus).toBe('reported');
    expect(unmerge.data.sourceOpen311Status).toBe('open');
    expect(unmerge.data.sourceEvidenceCount).toBe(2);
    expect(unmerge.data.targetEvidenceCount).toBe(2);
    expect(unmerge.data.targetConfirmCount).toBe(5);

    const issueRepo = createLocalIssueRepository();
    const restored = await issueRepo.getPublicIssueById('dl-cp-004-merged');
    const target = await issueRepo.getPublicIssueById('dl-cp-002');
    expect(restored?.mergedIntoIssueId).toBeNull();
    expect(restored?.resolutionNote).toBeNull();
    expect(restored?.evidenceItems).toHaveLength(2);
    expect(
      restored?.timelineEvents.some(
        (e) => e.eventType === 'issue_unmerged_restored',
      ),
    ).toBe(true);
    expect(target?.confirmCount).toBe(5);
    expect(target?.evidenceItems).toHaveLength(2);
    expect(
      target?.timelineEvents.some(
        (e) => e.eventType === 'issue_unmerged_detached',
      ),
    ).toBe(true);

    // Double-unmerge rejected with CONFLICT
    const secondUnmerge = await modRepo.unmergeIssues({
      mergeId: seededMerge!.id,
      expectedTargetVersion: unmerge.data.targetVersion,
      reason: 'Attempting a duplicate unmerge should conflict.',
      ...MODERATOR_ACTOR,
    });
    expect(secondUnmerge.ok).toBe(false);
    if (!secondUnmerge.ok) {
      expect(secondUnmerge.error.code).toBe('CONFLICT');
    }
  });

  it('executes merge -> unmerge round-trip on dl-rh-004 -> dl-wl-003 with optimistic lock guards', async () => {
    const modRepo = createLocalModerationRepository();
    const queue = await modRepo.listTriageQueue();
    expect(queue.ok).toBe(true);
    if (!queue.ok) return;

    const dup = queue.data.duplicateReview.find(
      (p) =>
        p.sourceIssue.id === 'dl-rh-004' &&
        p.candidateIssue.id === 'dl-wl-003',
    )!;
    const srcVer = dup.sourceIssue.version;
    const tgtVer = dup.candidateIssue.version;
    const initialTargetConfirms = dup.candidateIssue.confirmCount;
    const initialTotalEv =
      dup.sourceIssue.evidenceCount + dup.candidateIssue.evidenceCount;

    // Self-merge rejected
    const selfMerge = await modRepo.mergeIssues({
      sourceIssueId: 'dl-rh-004',
      targetIssueId: 'dl-rh-004',
      sourceExpectedVersion: srcVer,
      targetExpectedVersion: srcVer,
      reason: 'Cannot merge an issue with itself.',
      ...MODERATOR_ACTOR,
    });
    expect(selfMerge.ok).toBe(false);

    // Stale version rejected with CONFLICT
    const staleMerge = await modRepo.mergeIssues({
      sourceIssueId: 'dl-rh-004',
      targetIssueId: 'dl-wl-003',
      sourceExpectedVersion: srcVer + 99,
      targetExpectedVersion: tgtVer,
      reason: 'Stale source version should return conflict.',
      ...MODERATOR_ACTOR,
    });
    expect(staleMerge.ok).toBe(false);
    if (!staleMerge.ok) {
      expect(staleMerge.error.code).toBe('CONFLICT');
    }

    // Valid merge
    const merged = await modRepo.mergeIssues({
      sourceIssueId: 'dl-rh-004',
      targetIssueId: 'dl-wl-003',
      sourceExpectedVersion: srcVer,
      targetExpectedVersion: tgtVer,
      duplicateCandidateId: dup.id,
      reason: 'Verified same DJB pipeline leak in Rohini Sector 7.',
      ...MODERATOR_ACTOR,
    });
    expect(merged.ok).toBe(true);
    if (!merged.ok) return;
    expect(merged.data.targetEvidenceCount).toBe(initialTotalEv);
    expect(merged.data.sourceVersion).toBe(srcVer + 1);
    expect(merged.data.targetVersion).toBe(tgtVer + 1);

    // Double merge rejected
    const doubleMerge = await modRepo.mergeIssues({
      sourceIssueId: 'dl-rh-004',
      targetIssueId: 'dl-wl-003',
      sourceExpectedVersion: merged.data.sourceVersion,
      targetExpectedVersion: merged.data.targetVersion,
      reason: 'Cannot merge an already merged issue.',
      ...MODERATOR_ACTOR,
    });
    expect(doubleMerge.ok).toBe(false);
    if (!doubleMerge.ok) {
      expect(doubleMerge.error.code).toBe('CONFLICT');
    }

    // Unmerge restores cleanly
    const unmerged = await modRepo.unmergeIssues({
      mergeId: merged.data.mergeId,
      expectedTargetVersion: merged.data.targetVersion,
      reason: 'Field team confirmed separate feeder valve branches.',
      ...MODERATOR_ACTOR,
    });
    expect(unmerged.ok).toBe(true);
    if (!unmerged.ok) return;
    expect(unmerged.data.targetConfirmCount).toBe(initialTargetConfirms);

    const queueAfter = await modRepo.listTriageQueue();
    expect(queueAfter.ok).toBe(true);
    if (queueAfter.ok) {
      expect(
        queueAfter.data.duplicateReview.some((p) => p.id === dup.id),
      ).toBe(true);
    }
  });

  it('splits selected evidence out while refusing to empty the original issue', async () => {
    const modRepo = createLocalModerationRepository();
    const issueRepo = createLocalIssueRepository();
    const issue = await issueRepo.getPublicIssueById('dl-rd-001');
    expect(issue).not.toBeNull();
    expect(issue!.evidenceItems.length).toBeGreaterThanOrEqual(2);

    // Attempt to split ALL evidence -> VALIDATION_ERROR
    const splitAll = await modRepo.splitIssue({
      issueId: 'dl-rd-001',
      expectedVersion: issue!.version,
      evidenceItemIds: issue!.evidenceItems.map((e) => e.id),
      newTitle: 'Should fail emptying original issue',
      reason: 'Trying to move every item off the source issue.',
      ...MODERATOR_ACTOR,
    });
    expect(splitAll.ok).toBe(false);
    if (!splitAll.ok) {
      expect(splitAll.error.code).toBe('VALIDATION_ERROR');
    }

    // Split exactly 1 item
    const splitOne = await modRepo.splitIssue({
      issueId: 'dl-rd-001',
      expectedVersion: issue!.version,
      evidenceItemIds: [issue!.evidenceItems[0]!.id],
      newTitle: 'Separate pothole across opposite carriageway',
      reason: 'Photo shows a different lane 120m west of original spot.',
      ...MODERATOR_ACTOR,
    });
    expect(splitOne.ok).toBe(true);
    if (!splitOne.ok) return;

    expect(splitOne.data.movedEvidenceCount).toBe(1);
    expect(splitOne.data.newEvidenceCount).toBe(1);
    expect(splitOne.data.originalEvidenceCount).toBe(
      issue!.evidenceItems.length - 1,
    );
    expect(splitOne.data.originalVersion).toBe(issue!.version + 1);

    const updatedOriginal = await issueRepo.getPublicIssueById('dl-rd-001');
    const createdSplit = await issueRepo.getPublicIssueById(
      splitOne.data.newIssueId,
    );
    expect(
      updatedOriginal?.timelineEvents.some(
        (e) => e.eventType === 'evidence_split_out',
      ),
    ).toBe(true);
    expect(
      createdSplit?.timelineEvents.some(
        (e) => e.eventType === 'report_split_created',
      ),
    ).toBe(true);
  });

  it('handles verify, reject, resolve with private closing photo, and suppresses bogus closing_photo_check synth', async () => {
    const modRepo = createLocalModerationRepository();
    const issueRepo = createLocalIssueRepository();
    const issue = await issueRepo.getPublicIssueById('hr-rd-006');
    expect(issue).not.toBeNull();

    // Record advisory closing-photo check
    const check = await modRepo.recordClosingPhotoCheck({
      issueId: 'hr-rd-006',
      assessment: {
        assessment: 'warning',
        flags: ['low_clarity'],
        rationale: 'Closing image appears slightly blurred in low light.',
        confidence: 0.78,
        factors: ['sha256_checked', 'filename_cue:low_clarity'],
      },
      provenance: {
        modelId: 'local-closing-photo-heuristic-v1',
        promptVersion: 'closing-photo-v1.0.0',
        mode: 'demo_fallback',
        confidence: 0.78,
        factors: ['sha256_checked', 'filename_cue:low_clarity'],
        isHumanOverridden: false,
        overrideNote: null,
      },
    });
    expect(check.ok).toBe(true);
    if (!check.ok) return;

    // BEFORE resolving (unlinked): closing_photo_check must NOT synthesize ai_classified!
    const beforeResolve = await issueRepo.getPublicIssueById('hr-rd-006');
    const bogusEvents = beforeResolve!.timelineEvents.filter(
      (e) => e.id === `ai-inf-${check.data.inferenceId}`,
    );
    expect(bogusEvents).toHaveLength(0);

    // Resolve with private closing photo & linked closingPhotoInferenceId
    const photoKey = 'evidence/raw/mod-demo/close-001.jpg';
    const resolved = await modRepo.performIssueAction({
      issueId: 'hr-rd-006',
      action: 'transition',
      nextStatus: 'resolved',
      note: 'PWD patched full lane and verified overnight.',
      expectedVersion: issue!.version,
      closingPhotoKey: photoKey,
      closingPhotoInferenceId: check.data.inferenceId,
      ...MODERATOR_ACTOR,
    });
    expect(resolved.ok).toBe(true);
    if (!resolved.ok) return;

    expect(resolved.data.workflowStatus).toBe('resolved');
    expect(resolved.data.open311Status).toBe('closed');
    expect(resolved.data.resolutionNote).toBe(
      'PWD patched full lane and verified overnight.',
    );

    const afterResolve = await issueRepo.getPublicIssueById('hr-rd-006');
    const resolvedEv = afterResolve!.timelineEvents.find(
      (e) => e.eventType === 'issue_resolved',
    );
    expect(resolvedEv?.aiProvenance?.taskType).toBe('closing_photo_check');
    expect(JSON.stringify(afterResolve)).not.toContain(photoKey);

    // Reject a different issue without deleting evidence
    const targetForReject = await issueRepo.getPublicIssueById('dl-cp-003');
    expect(targetForReject).not.toBeNull();
    const rejected = await modRepo.performIssueAction({
      issueId: 'dl-cp-003',
      action: 'reject',
      note: 'Duplicate test submission outside NDMC boundary.',
      expectedVersion: targetForReject!.version,
      ...MODERATOR_ACTOR,
    });
    expect(rejected.ok).toBe(true);
    if (!rejected.ok) return;
    expect(rejected.data.workflowStatus).toBe('rejected');
    expect(rejected.data.open311Status).toBe('closed');
    const afterReject = await issueRepo.getPublicIssueById('dl-cp-003');
    expect(afterReject?.evidenceItems.length).toBe(
      targetForReject!.evidenceItems.length,
    );
  });

  it('overrides AI category/severity without mutating outputJson or factorsJson and hides overrideByUserId publicly', async () => {
    const modRepo = createLocalModerationRepository();
    const issueRepo = createLocalIssueRepository();
    const store = getLocalStore();

    const issue = await issueRepo.getPublicIssueById('dl-rd-001');
    expect(issue).not.toBeNull();
    const issueRow = store.canonicalIssues.find(
      (i) => i.publicKey === 'dl-rd-001',
    )!;
    const origInf = store.aiInferences.find(
      (inf) =>
        inf.canonicalIssueId === issueRow.id &&
        inf.taskType === 'classify_issue',
    )!;
    const outputBefore = structuredClone(origInf.outputJson);
    const factorsBefore = structuredClone(origInf.factorsJson);

    const overridden = await modRepo.overrideIssueAi({
      issueId: 'dl-rd-001',
      expectedVersion: issue!.version,
      category: 'drainage',
      severity: 5,
      overrideNote: 'Field inspection confirmed collapsed storm drain culvert.',
      ...MODERATOR_ACTOR,
    });

    expect(overridden.ok).toBe(true);
    if (!overridden.ok) return;
    expect(overridden.data.category).toBe('drainage');
    expect(overridden.data.severity).toBe(5);
    expect(overridden.data.isHumanOverridden).toBe(true);

    // Original AI output & factors strictly untouched (re-read persisted store)!
    const storeAfter = getLocalStore();
    const updatedInf = storeAfter.aiInferences.find(
      (inf) => inf.id === origInf.id,
    )!;
    expect(updatedInf.outputJson).toEqual(outputBefore);
    expect(updatedInf.factorsJson).toEqual(factorsBefore);
    expect(updatedInf.overrideByUserId).toBe(MODERATOR_ACTOR.actorUserId);
    expect(overridden.data.aiInferenceId).toBe(origInf.id);

    const dto = await issueRepo.getPublicIssueById('dl-rd-001');
    expect(dto?.category).toBe('drainage');
    expect(dto?.severity).toBe(5);
    const overrideEvent = dto?.timelineEvents.find(
      (e) => e.eventType === 'ai_overridden',
    );
    expect(overrideEvent?.aiProvenance?.isHumanOverridden).toBe(true);
    expect(overrideEvent?.aiProvenance?.overrideNote).toBe(
      'Field inspection confirmed collapsed storm drain culvert.',
    );
    expect(JSON.stringify(dto)).not.toContain('overrideByUserId');
    expect(JSON.stringify(dto)).not.toContain(MODERATOR_ACTOR.actorUserId);
  });
});
