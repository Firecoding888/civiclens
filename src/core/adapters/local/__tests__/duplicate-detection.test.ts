// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { createLocalReportRepository } from '@/core/adapters/local';
import { getLocalStore, resetLocalStore } from '@/core/adapters/local/store';
import {
  createSemanticEmbedding,
  DUPLICATE_SCORER_VERSION,
  formatEmbeddingInputText,
  NO_VECTOR_MAX_SCORE,
  SEED_EMBEDDING_MODEL,
} from '@/core/domain/duplicate-detection';
import { recomputeMetricsFromRows } from '@/core/domain/metrics';

const TEST_NOW = new Date('2026-12-25T09:00:00.000Z');
const PII_KEYS = ['email', 'displayName', 'userId', 's3Key', 'internalNote'];

function embedFor(
  title: string,
  summary: string,
  category: 'pothole' | 'garbage' | 'water_leakage' | 'streetlight' | 'drainage',
  modelId: string = SEED_EMBEDDING_MODEL,
) {
  return {
    vector: createSemanticEmbedding(
      formatEmbeddingInputText(title, summary),
      category,
    ),
    modelId,
  };
}

describe('local repository duplicate detection, branching, confirmations, and undo-unlink', () => {
  beforeEach(() => {
    resetLocalStore();
  });

  afterEach(() => {
    resetLocalStore();
  });

  it('returns confirm_prompt for Rohini water_leakage near dl-wl-003/dl-rh-004 with zero PII and excludes merged issues', async () => {
    const repo = createLocalReportRepository();
    const title = 'DJB water pipeline leak near Rohini Sector 7 metro road';
    const summary =
      'Continuous potable water leakage from DJB supply pipeline along Rohini Sector 7 metro road near feeder.';

    const res = await repo.findDuplicateCandidates!({
      normalizedTitleEn: title,
      normalizedSummaryEn: summary,
      category: 'water_leakage',
      // ~55m from dl-wl-003 (28.7079, 77.1157) -> outside 50m tight radius, confirm_prompt
      lat: 28.7079,
      lng: 77.11626,
      queryEmbedding: embedFor(title, summary, 'water_leakage'),
      aiMode: 'demo_fallback',
      now: TEST_NOW,
    });

    expect(res.ok).toBe(true);
    if (!res.ok) return;

    expect(res.data.routingBand).toBe('confirm_prompt');
    expect(res.data.candidates.length).toBeGreaterThanOrEqual(1);
    expect(res.data.candidates.length).toBeLessThanOrEqual(3);
    expect(res.data.scorerVersion).toBe(DUPLICATE_SCORER_VERSION);
    expect(res.data.vectorCheckAvailable).toBe(true);

    const topKeys = res.data.candidates.map((c) => c.publicKey);
    expect(topKeys).toContain('dl-wl-003');
    expect(topKeys).not.toContain('dl-cp-004-merged');

    for (const candidate of res.data.candidates) {
      for (const piiKey of PII_KEYS) {
        expect(candidate).not.toHaveProperty(piiKey);
      }
    }

    // Verify merged shadow issue (dl-cp-004-merged at 28.6313, 77.2226) is excluded directly
    const mergedRes = await repo.findDuplicateCandidates!({
      normalizedTitleEn: 'Outer Circle Block M road surface depression',
      normalizedSummaryEn:
        'Duplicate report cluster on Outer Circle Block M road surface near bus stop.',
      category: 'pothole',
      lat: 28.6313,
      lng: 77.2226,
      queryEmbedding: embedFor(
        'Outer Circle Block M road surface depression',
        'Duplicate report cluster on Outer Circle Block M road surface near bus stop.',
        'pothole',
      ),
      aiMode: 'demo_fallback',
      now: TEST_NOW,
    });
    expect(mergedRes.ok).toBe(true);
    if (!mergedRes.ok) return;
    expect(
      mergedRes.data.candidates.map((c) => c.publicKey),
    ).not.toContain('dl-cp-004-merged');
  });

  it('enforces embedding_model equality guard (D-10) and caps score <= 0.85 without mixing vector spaces', async () => {
    const repo = createLocalReportRepository();
    const title = 'Deep road pothole near Rajiv Chowk Metro Gate 4';
    const summary =
      'Deep water-filled pothole outside Rajiv Chowk Metro Gate 4 slowing peak-hour traffic.';

    const res = await repo.findDuplicateCandidates!({
      normalizedTitleEn: title,
      normalizedSummaryEn: summary,
      category: 'pothole',
      lat: 28.63281,
      lng: 77.21951,
      queryEmbedding: embedFor(
        title,
        summary,
        'pothole',
        'cohere.embed-multilingual-v3',
      ),
      aiMode: 'live_aws',
      now: TEST_NOW,
    });

    expect(res.ok).toBe(true);
    if (!res.ok) return;

    expect(res.data.routingBand).not.toBe('auto_link');
    const rd001 = res.data.candidates.find((c) => c.publicKey === 'dl-rd-001');
    expect(rd001).toBeDefined();
    expect(rd001?.vectorExcluded).toBe(true);
    expect(rd001?.vectorSimilarity).toBeNull();
    expect(rd001?.combinedScore).toBeLessThanOrEqual(NO_VECTOR_MAX_SCORE);
  });

  it('auto-links high-confidence duplicate, persists candidate/inference/public timeline, keeps confirmCount unchanged, and recomputes metrics', async () => {
    const repo = createLocalReportRepository();
    const beforeStore = getLocalStore();
    const beforeRd001 = beforeStore.canonicalIssues.find(
      (i) => i.publicKey === 'dl-rd-001',
    )!;
    const beforeEvidenceCount = beforeRd001.evidenceCount;
    const beforeConfirmCount = beforeRd001.confirmCount;

    const title = 'Deep road pothole near Rajiv Chowk Metro Gate 4';
    const summary =
      'Deep water-filled pothole outside Rajiv Chowk Metro Gate 4 slowing peak-hour traffic.';
    const emb = embedFor(title, summary, 'pothole');

    const submitted = await repo.submitReport!({
      normalizedTitleEn: title,
      normalizedSummaryEn: summary,
      category: 'pothole',
      severity: 4,
      suggestedAgency: 'NDMC',
      originalLanguage: 'en',
      originalText: summary,
      lat: 28.63285,
      lng: 77.21955,
      hideNamePublicly: true,
      humanEditedFields: [],
      duplicateDecision: 'auto_check',
      reporterUserId: 'auto-link-resident-01',
      reporterDisplayName: 'Auto Link Tester',
      reporterRole: 'residents',
      queryEmbedding: emb,
      documentEmbedding: emb,
      aiMode: 'demo_fallback',
      now: TEST_NOW,
    });

    expect(submitted.ok).toBe(true);
    if (!submitted.ok) return;

    expect(submitted.data.wasAutoLinked).toBe(true);
    expect(submitted.data.attachedToExisting).toBe(false);
    expect(submitted.data.canonicalIssueId).toBe(beforeRd001.id);
    expect(submitted.data.canonicalPublicKey).toBe('dl-rd-001');
    expect(submitted.data.linkedCanonicalIssueId).toBe(beforeRd001.id);
    expect(submitted.data.linkedCanonicalPublicKey).toBe('dl-rd-001');
    expect(submitted.data.didAddConfirmation).toBe(false);
    expect(submitted.data.aiInferenceId).toBeTruthy();

    const store = getLocalStore();
    const afterRd001 = store.canonicalIssues.find(
      (i) => i.id === beforeRd001.id,
    )!;
    const expectedMetrics = recomputeMetricsFromRows({
      severity: afterRd001.severity,
      evidenceRows: store.evidenceItems.filter(
        (e) => e.canonicalIssueId === beforeRd001.id,
      ),
      confirmCount: beforeConfirmCount,
    });

    expect(afterRd001.evidenceCount).toBe(beforeEvidenceCount + 1);
    expect(afterRd001.confirmCount).toBe(beforeConfirmCount);
    expect(afterRd001.corroborationScore).toBe(
      expectedMetrics.corroborationScore,
    );
    expect(afterRd001.priorityIndex).toBe(expectedMetrics.priorityIndex);

    const dupRow = store.duplicateCandidates.find(
      (dc) => dc.id === submitted.data.duplicateCandidateId,
    );
    expect(dupRow).toMatchObject({
      sourceReportId: submitted.data.reportId,
      candidateIssueId: beforeRd001.id,
      confidenceTier: 'auto_link',
      residentDecision: 'auto_linked',
      moderatorDecision: 'pending',
    });
    expect(dupRow?.rationaleJson.vectorExcluded).toBe(false);

    const matchInference = store.aiInferences.find(
      (ai) =>
        ai.reportId === submitted.data.reportId &&
        ai.taskType === 'duplicate_match',
    );
    expect(matchInference).toBeDefined();
    expect(matchInference?.modelId).toBe(SEED_EMBEDDING_MODEL);
    expect(matchInference?.promptVersion).toBe(DUPLICATE_SCORER_VERSION);
    expect(matchInference?.mode).toBe('demo_fallback');

    const timelineEvent = store.issueTimelineEvents.find(
      (ev) =>
        ev.canonicalIssueId === beforeRd001.id &&
        ev.eventType === 'ai_auto_linked',
    );
    expect(timelineEvent).toBeDefined();
    expect(timelineEvent?.visibility).toBe('public');
    expect(timelineEvent?.summary).not.toContain('Auto Link Tester');
  });

  it('preserves seed confirmCount (8 -> 9 -> 9, never dropping to 3) on idempotent attach_existing', async () => {
    const repo = createLocalReportRepository();
    const initialStore = getLocalStore();
    const target = initialStore.canonicalIssues.find(
      (i) => i.publicKey === 'dl-rd-001',
    )!;
    expect(target.confirmCount).toBe(8);
    expect(
      initialStore.issueConfirmations.filter(
        (c) => c.canonicalIssueId === target.id,
      ).length,
    ).toBe(2);
    const initialEvidenceCount = target.evidenceCount;

    const first = await repo.submitReport!({
      normalizedTitleEn: 'Additional photo of Rajiv Chowk pothole',
      normalizedSummaryEn:
        'Confirming deep water-filled pothole outside Rajiv Chowk Gate 4.',
      category: 'pothole',
      severity: 4,
      suggestedAgency: 'NDMC',
      originalLanguage: 'en',
      originalText: 'Still very deep today.',
      lat: 28.6328,
      lng: 77.2195,
      hideNamePublicly: false,
      humanEditedFields: [],
      duplicateDecision: 'attach_existing',
      targetCanonicalIssueId: target.id,
      reporterUserId: 'new-confirm-resident-99',
      reporterDisplayName: 'New Resident',
      reporterRole: 'residents',
      now: TEST_NOW,
    });

    expect(first.ok).toBe(true);
    if (!first.ok) return;
    expect(first.data.canonicalIssueId).toBe(target.id);
    expect(first.data.canonicalPublicKey).toBe('dl-rd-001');
    expect(first.data.attachedToExisting).toBe(true);
    expect(first.data.didAddConfirmation).toBe(true);
    expect(first.data.aiInferenceId).toBeNull();

    const afterFirst = getLocalStore().canonicalIssues.find(
      (i) => i.id === target.id,
    )!;
    expect(afterFirst.confirmCount).toBe(9);
    expect(afterFirst.evidenceCount).toBe(initialEvidenceCount + 1);

    // Same resident attaches second piece of evidence -> evidenceCount +1, confirmCount stays 9!
    const second = await repo.submitReport!({
      normalizedTitleEn: 'Follow-up note on Rajiv Chowk pothole',
      normalizedSummaryEn:
        'Sharing second evening update on Rajiv Chowk Gate 4 pothole hazard.',
      category: 'pothole',
      severity: 4,
      suggestedAgency: 'NDMC',
      originalLanguage: 'en',
      originalText: 'Evening update, water still pooled.',
      lat: 28.6328,
      lng: 77.2195,
      hideNamePublicly: false,
      humanEditedFields: [],
      duplicateDecision: 'attach_existing',
      targetCanonicalIssueId: target.id,
      reporterUserId: 'new-confirm-resident-99',
      reporterDisplayName: 'New Resident',
      reporterRole: 'residents',
      now: TEST_NOW,
    });

    expect(second.ok).toBe(true);
    if (!second.ok) return;
    expect(second.data.didAddConfirmation).toBe(false);

    const afterSecond = getLocalStore().canonicalIssues.find(
      (i) => i.id === target.id,
    )!;
    expect(afterSecond.confirmCount).toBe(9);
    expect(afterSecond.evidenceCount).toBe(initialEvidenceCount + 2);
  });

  it('logs rejected_separate on separate_new and queues borderline matches (0.45-0.59) with aiInferenceId null when manual-only', async () => {
    const repo = createLocalReportRepository();
    const initialStore = getLocalStore();
    const wl003 = initialStore.canonicalIssues.find(
      (i) => i.publicKey === 'dl-wl-003',
    )!;

    const separateRes = await repo.submitReport!({
      normalizedTitleEn: 'Separate water seepage near Rohini lane',
      normalizedSummaryEn:
        'Distinct street valve leak farther down Rohini Sector 7 service lane.',
      category: 'water_leakage',
      severity: 3,
      suggestedAgency: 'DJB',
      originalLanguage: 'en',
      originalText: 'Different valve leak on side lane.',
      lat: 28.7079,
      lng: 77.11626,
      hideNamePublicly: false,
      humanEditedFields: [],
      duplicateDecision: 'separate_new',
      rejectedCandidateIds: [wl003.id],
      reporterUserId: 'separate-resident-01',
      reporterDisplayName: 'Separate Tester',
      reporterRole: 'residents',
      now: TEST_NOW,
    });

    expect(separateRes.ok).toBe(true);
    if (!separateRes.ok) return;
    expect(separateRes.data.aiInferenceId).toBeNull();
    expect(separateRes.data.wasAutoLinked).toBe(false);

    const storeAfterSep = getLocalStore();
    const rejectedRow = storeAfterSep.duplicateCandidates.find(
      (dc) =>
        dc.sourceReportId === separateRes.data.reportId &&
        dc.candidateIssueId === wl003.id,
    );
    expect(rejectedRow).toBeDefined();
    expect(rejectedRow?.residentDecision).toBe('rejected_separate');
    expect(rejectedRow?.moderatorDecision).toBe('pending');

    // Borderline pair (0.45 <= score < 0.60): same-category unrelated pothole 20m from dl-rd-001
    const borderlineTitle = 'Broken manhole rim beside Outer Circle footpath';
    const borderlineSummary =
      'Cracked concrete manhole slab near shop veranda causing pedestrians to trip.';
    const borderlineRes = await repo.submitReport!({
      normalizedTitleEn: borderlineTitle,
      normalizedSummaryEn: borderlineSummary,
      category: 'pothole',
      severity: 3,
      suggestedAgency: 'NDMC',
      originalLanguage: 'en',
      originalText: borderlineSummary,
      lat: 28.63298,
      lng: 77.2195,
      hideNamePublicly: false,
      humanEditedFields: [],
      duplicateDecision: 'auto_check',
      reporterUserId: 'borderline-resident-01',
      reporterDisplayName: 'Borderline Tester',
      reporterRole: 'residents',
      now: TEST_NOW,
    });

    expect(borderlineRes.ok).toBe(true);
    if (!borderlineRes.ok) return;
    expect(borderlineRes.data.wasAutoLinked).toBe(false);
    expect(borderlineRes.data.aiInferenceId).toBeNull();

    const storeAfterBorderline = getLocalStore();
    const borderlineRows = storeAfterBorderline.duplicateCandidates.filter(
      (dc) =>
        dc.sourceReportId === borderlineRes.data.reportId &&
        dc.moderatorDecision === 'pending' &&
        dc.confidenceTier === 'new_issue',
    );
    expect(borderlineRows.length).toBeGreaterThanOrEqual(1);
    expect(borderlineRows[0].combinedScore).toBeGreaterThanOrEqual(0.45);
    expect(borderlineRows[0].combinedScore).toBeLessThan(0.6);
  });

  it('reversibly unlinks an auto-linked report, enforces FORBIDDEN on non-author and CONFLICT on repeat/stale version', async () => {
    const repo = createLocalReportRepository();
    const rd001Before = getLocalStore().canonicalIssues.find(
      (i) => i.publicKey === 'dl-rd-001',
    )!;

    const title = 'Deep road pothole near Rajiv Chowk Metro Gate 4';
    const summary =
      'Deep water-filled pothole outside Rajiv Chowk Metro Gate 4 slowing peak-hour traffic.';
    const emb = embedFor(title, summary, 'pothole');

    const submitted = await repo.submitReport!({
      normalizedTitleEn: title,
      normalizedSummaryEn: summary,
      category: 'pothole',
      severity: 4,
      suggestedAgency: 'NDMC',
      originalLanguage: 'en',
      originalText: summary,
      lat: 28.63284,
      lng: 77.21954,
      hideNamePublicly: true,
      humanEditedFields: [],
      duplicateDecision: 'auto_check',
      reporterUserId: 'undo-author-01',
      reporterDisplayName: 'Undo Author',
      reporterRole: 'residents',
      queryEmbedding: emb,
      documentEmbedding: emb,
      aiMode: 'demo_fallback',
      now: TEST_NOW,
    });
    expect(submitted.ok).toBe(true);
    if (!submitted.ok) return;
    expect(submitted.data.wasAutoLinked).toBe(true);

    // Non-author rejected with FORBIDDEN
    const forbidden = await repo.unlinkAutoLinkedReport!({
      reportId: submitted.data.reportId,
      actorUserId: 'other-resident-02',
    });
    expect(forbidden.ok).toBe(false);
    if (!forbidden.ok) {
      expect(forbidden.error.code).toBe('FORBIDDEN');
    }

    // Stale expectedVersion rejected with CONFLICT
    const stale = await repo.unlinkAutoLinkedReport!({
      reportId: submitted.data.reportId,
      actorUserId: 'undo-author-01',
      expectedVersion: (submitted.data.canonicalVersion ?? 2) + 99,
    });
    expect(stale.ok).toBe(false);
    if (!stale.ok) {
      expect(stale.error.code).toBe('CONFLICT');
    }

    // Author succeeds
    const unlinked = await repo.unlinkAutoLinkedReport!({
      reportId: submitted.data.reportId,
      actorUserId: 'undo-author-01',
      expectedVersion: submitted.data.canonicalVersion,
      reason: 'Different pothole across the intersection.',
    });
    expect(unlinked.ok).toBe(true);
    if (!unlinked.ok) return;

    const store = getLocalStore();
    const sourceAfter = store.canonicalIssues.find(
      (i) => i.id === rd001Before.id,
    )!;
    const newIssue = store.canonicalIssues.find(
      (i) => i.id === unlinked.data.newCanonicalIssueId,
    )!;
    expect(newIssue).toBeDefined();
    expect(newIssue.evidenceCount).toBe(1);
    expect(newIssue.uniqueReporters).toBe(1);
    expect(sourceAfter.evidenceCount).toBe(rd001Before.evidenceCount);
    expect(sourceAfter.confirmCount).toBe(rd001Before.confirmCount);

    const movedEvidence = store.evidenceItems.find(
      (e) => e.id === submitted.data.evidenceItemId,
    )!;
    expect(movedEvidence.canonicalIssueId).toBe(newIssue.id);
    expect(movedEvidence.isOriginalEvidence).toBe(true);

    const dupRow = store.duplicateCandidates.find(
      (dc) => dc.id === submitted.data.duplicateCandidateId,
    )!;
    expect(dupRow.residentDecision).toBe('undone_separate');

    const undoneEvent = store.issueTimelineEvents.find(
      (ev) =>
        ev.canonicalIssueId === sourceAfter.id &&
        ev.eventType === 'ai_auto_link_undone',
    );
    const splitEvent = store.issueTimelineEvents.find(
      (ev) =>
        ev.canonicalIssueId === newIssue.id &&
        ev.eventType === 'report_split_created',
    );
    expect(undoneEvent?.visibility).toBe('public');
    expect(splitEvent?.visibility).toBe('public');

    // Second unlink attempt rejected with CONFLICT
    const repeat = await repo.unlinkAutoLinkedReport!({
      reportId: submitted.data.reportId,
      actorUserId: 'undo-author-01',
    });
    expect(repeat.ok).toBe(false);
    if (!repeat.ok) {
      expect(repeat.error.code).toBe('CONFLICT');
    }
  });
});
