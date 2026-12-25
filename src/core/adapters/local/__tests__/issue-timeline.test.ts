// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { createLocalIssueRepository } from '@/core/adapters/local';
import { getLocalStore, resetLocalStore } from '@/core/adapters/local/store';
import { isReopenedTimelineEvent } from '@/core/domain/issue-timeline';

const RESIDENT_ID = '690bfc0e-6a0b-4da1-a70b-f8e8680bfa7b';
const MODERATOR_ID = '8989f9ef-8889-485c-ab89-fd158a89fb82';
const ANALYST_ID = '13393668-1439-47fb-a539-398e16393b21';

describe('local issue timeline, provenance, confirmation, and reopen parity', () => {
  beforeEach(() => {
    resetLocalStore();
  });

  afterEach(() => {
    resetLocalStore();
  });

  it('hydrates dl-rd-001 with version 1, 3 evidence items, synthesized ai_classified node, and zero internal leaks', async () => {
    const repo = createLocalIssueRepository();
    const dto = await repo.getPublicIssueById('dl-rd-001', { locale: 'en' });

    expect(dto).not.toBeNull();
    expect(dto?.version).toBe(1);
    expect(dto?.evidenceItems).toHaveLength(3);

    const aiEvents = dto!.timelineEvents.filter(
      (ev) => ev.eventType === 'ai_classified',
    );
    expect(aiEvents.length).toBeGreaterThanOrEqual(1);
    expect(aiEvents[0]?.aiProvenance).toBeDefined();
    expect(aiEvents[0]?.aiProvenance?.modelId).toBe(
      'local-seeded-classifier-v1',
    );
    expect(aiEvents[0]?.aiProvenance?.factors.length).toBeGreaterThan(0);

    const serialized = JSON.stringify(dto);
    expect(serialized).not.toContain('overrideByUserId');
    expect(serialized).not.toContain('INTERNAL-TRIAGE-NOTE-ONLY');
    expect(serialized).not.toContain('s3Key');
  });

  it('returns merged shadow issue dl-cp-004-merged with mergedIntoIssueId target', async () => {
    const repo = createLocalIssueRepository();
    const dto = await repo.getPublicIssueById('dl-cp-004-merged');

    expect(dto).not.toBeNull();
    expect(dto?.workflowStatus).toBe('merged');
    expect(dto?.mergedIntoIssueId).toBe('dl-cp-002');
    expect(dto?.evidenceCount).toBe(0);
  });

  it('returns hr-rd-006 with version 4, confirmCount 14, and reopened timeline event', async () => {
    const repo = createLocalIssueRepository();
    const dto = await repo.getPublicIssueById('hr-rd-006');

    expect(dto).not.toBeNull();
    expect(dto?.version).toBe(4);
    expect(dto?.confirmCount).toBe(14);
    expect(dto?.timelineEvents.some(isReopenedTimelineEvent)).toBe(true);
  });

  it('enforces delta-safe idempotent confirm/unconfirm on dl-rd-001 without modifying evidenceCount', async () => {
    const repo = createLocalIssueRepository();

    // Analyst is not initially confirmed -> 8 -> 9 -> 9 (idempotent) -> 8 -> 8
    const analystViewer = await repo.getIssueViewerState!('dl-rd-001', {
      userId: ANALYST_ID,
      groups: ['analysts'],
    });
    expect(analystViewer.isAuthenticated).toBe(true);
    expect(analystViewer.isConfirmed).toBe(false);

    const confirm1 = await repo.toggleIssueConfirmation!({
      id: 'dl-rd-001',
      action: 'confirm',
      userId: ANALYST_ID,
      displayName: 'Analyst Demo',
      role: 'analysts',
    });
    expect(confirm1.ok).toBe(true);
    if (!confirm1.ok) return;
    expect(confirm1.data.isConfirmed).toBe(true);
    expect(confirm1.data.confirmCount).toBe(9);
    expect(confirm1.data.evidenceCount).toBe(3);

    const confirmDup = await repo.toggleIssueConfirmation!({
      id: 'dl-rd-001',
      action: 'confirm',
      userId: ANALYST_ID,
      displayName: 'Analyst Demo',
      role: 'analysts',
    });
    expect(confirmDup.ok).toBe(true);
    if (!confirmDup.ok) return;
    expect(confirmDup.data.confirmCount).toBe(9);
    expect(confirmDup.data.evidenceCount).toBe(3);

    const unconfirm1 = await repo.toggleIssueConfirmation!({
      id: 'dl-rd-001',
      action: 'unconfirm',
      userId: ANALYST_ID,
      displayName: 'Analyst Demo',
      role: 'analysts',
    });
    expect(unconfirm1.ok).toBe(true);
    if (!unconfirm1.ok) return;
    expect(unconfirm1.data.isConfirmed).toBe(false);
    expect(unconfirm1.data.confirmCount).toBe(8);
    expect(unconfirm1.data.evidenceCount).toBe(3);

    const unconfirmDup = await repo.toggleIssueConfirmation!({
      id: 'dl-rd-001',
      action: 'unconfirm',
      userId: ANALYST_ID,
      displayName: 'Analyst Demo',
      role: 'analysts',
    });
    expect(unconfirmDup.ok).toBe(true);
    if (!unconfirmDup.ok) return;
    expect(unconfirmDup.data.confirmCount).toBe(8);

    // Resident IS initially confirmed -> 8 -> 7 -> 8
    const residentViewer = await repo.getIssueViewerState!('dl-rd-001', {
      userId: RESIDENT_ID,
      groups: ['residents'],
    });
    expect(residentViewer.isConfirmed).toBe(true);

    const resUnconfirm = await repo.toggleIssueConfirmation!({
      id: 'dl-rd-001',
      action: 'unconfirm',
      userId: RESIDENT_ID,
      displayName: 'Resident Demo',
      role: 'residents',
    });
    expect(resUnconfirm.ok).toBe(true);
    if (!resUnconfirm.ok) return;
    expect(resUnconfirm.data.confirmCount).toBe(7);
    expect(resUnconfirm.data.evidenceCount).toBe(3);

    const resReconfirm = await repo.toggleIssueConfirmation!({
      id: 'dl-rd-001',
      action: 'confirm',
      userId: RESIDENT_ID,
      displayName: 'Resident Demo',
      role: 'residents',
    });
    expect(resReconfirm.ok).toBe(true);
    if (!resReconfirm.ok) return;
    expect(resReconfirm.data.confirmCount).toBe(8);
    expect(resReconfirm.data.evidenceCount).toBe(3);

    // Merged shadow issue returns CONFLICT
    const mergedConfirm = await repo.toggleIssueConfirmation!({
      id: 'dl-cp-004-merged',
      action: 'confirm',
      userId: ANALYST_ID,
      displayName: 'Analyst Demo',
      role: 'analysts',
    });
    expect(mergedConfirm.ok).toBe(false);
    if (!mergedConfirm.ok) {
      expect(mergedConfirm.error.code).toBe('CONFLICT');
    }
  });

  it('enforces RBAC, optimistic lock, and private photo storage on reopenResolvedIssue', async () => {
    const repo = createLocalIssueRepository();

    // Analyst is neither author, confirmer, nor moderator -> FORBIDDEN
    const analystViewer = await repo.getIssueViewerState!('dl-sl-004', {
      userId: ANALYST_ID,
      groups: ['analysts'],
    });
    expect(analystViewer.canReopen).toBe(false);

    const forbidden = await repo.reopenResolvedIssue!({
      id: 'dl-sl-004',
      note: 'Streetlights on this stretch are still off every night.',
      expectedVersion: 1,
      userId: ANALYST_ID,
      displayName: 'Analyst Demo',
      role: 'analysts',
      groups: ['analysts'],
    });
    expect(forbidden.ok).toBe(false);
    if (!forbidden.ok) expect(forbidden.error.code).toBe('FORBIDDEN');

    // Stale expectedVersion -> CONFLICT
    const stale = await repo.reopenResolvedIssue!({
      id: 'dl-sl-004',
      note: 'Streetlights on this stretch are still off every night.',
      expectedVersion: 99,
      userId: RESIDENT_ID,
      displayName: 'Resident Demo',
      role: 'residents',
      groups: ['residents'],
    });
    expect(stale.ok).toBe(false);
    if (!stale.ok) expect(stale.error.code).toBe('CONFLICT');

    // Resident (author + confirmer) note-only reopen -> ok, evidenceCount unchanged
    const reopened = await repo.reopenResolvedIssue!({
      id: 'dl-sl-004',
      note: 'The lights turned off again two nights after closure.',
      expectedVersion: 1,
      userId: RESIDENT_ID,
      displayName: 'Resident Demo',
      role: 'residents',
      groups: ['residents'],
    });
    expect(reopened.ok).toBe(true);
    if (!reopened.ok) return;
    expect(reopened.data.workflowStatus).toBe('reopened');
    expect(reopened.data.open311Status).toBe('open');
    expect(reopened.data.version).toBe(2);
    expect(reopened.data.evidenceCount).toBe(2);
    expect(reopened.data.attachedEvidenceId).toBeNull();

    // Subsequent reopen on already-reopened issue -> CONFLICT
    const secondReopen = await repo.reopenResolvedIssue!({
      id: 'dl-sl-004',
      note: 'Attempting a second reopen after already reopened.',
      expectedVersion: 2,
      userId: RESIDENT_ID,
      displayName: 'Resident Demo',
      role: 'residents',
      groups: ['residents'],
    });
    expect(secondReopen.ok).toBe(false);
    if (!secondReopen.ok) expect(secondReopen.error.code).toBe('CONFLICT');

    // Foreign photoKey owned by a different user -> FORBIDDEN
    const foreignPhoto = await repo.reopenResolvedIssue!({
      id: 'dl-ln-004',
      note: 'Attaching another user photo should be rejected.',
      expectedVersion: 1,
      photoKey: `evidence/raw/${RESIDENT_ID}/reopen-proof.jpg`,
      userId: MODERATOR_ID,
      displayName: 'Moderator Demo',
      role: 'moderators',
      groups: ['moderators'],
    });
    expect(foreignPhoto.ok).toBe(false);
    if (!foreignPhoto.ok) expect(foreignPhoto.error.code).toBe('FORBIDDEN');

    // Moderator reopen on dl-ln-004 with valid owner photoKey -> increments evidenceCount, s3Key private
    const validPhotoKey = `evidence/raw/${MODERATOR_ID}/reopen-proof.jpg`;
    const modReopen = await repo.reopenResolvedIssue!({
      id: 'dl-ln-004',
      note: 'Field verification confirmed issue remains unresolved.',
      expectedVersion: 1,
      photoKey: validPhotoKey,
      userId: MODERATOR_ID,
      displayName: 'Moderator Demo',
      role: 'moderators',
      groups: ['moderators'],
    });
    expect(modReopen.ok).toBe(true);
    if (!modReopen.ok) return;
    expect(modReopen.data.evidenceCount).toBe(3);
    expect(modReopen.data.attachedEvidenceId).not.toBeNull();

    const store = getLocalStore();
    const attached = store.evidenceItems.find(
      (ev) => ev.publicKey === modReopen.data.attachedEvidenceId,
    );
    expect(attached?.s3Key).toBe(validPhotoKey);
    expect(attached?.publicAssetPath).toBeNull();

    const publicAfter = await repo.getPublicIssueById('dl-ln-004');
    expect(publicAfter?.workflowStatus).toBe('reopened');
    expect(publicAfter?.timelineEvents.some(isReopenedTimelineEvent)).toBe(
      true,
    );
    expect(JSON.stringify(publicAfter)).not.toContain('s3Key');
    expect(JSON.stringify(publicAfter)).not.toContain(validPhotoKey);
  });
});
