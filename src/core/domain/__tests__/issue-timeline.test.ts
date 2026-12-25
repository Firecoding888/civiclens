// @vitest-environment node
import { describe, expect, it } from 'vitest';

import {
  classifyTimelineBucket,
  compareTimelineEventsChronological,
  computeTimelineBucketCounts,
  createAnonymousViewerState,
  isReopenedTimelineEvent,
  PublicAiProvenanceSchema,
  ReopenIssueRequestSchema,
  sortTimelineEvents,
  toPublicAiProvenance,
} from '@/core/domain/issue-timeline';

describe('classifyTimelineBucket & computeTimelineBucketCounts', () => {
  const EVENT_CASES: Array<[string, 'evidence' | 'ai' | 'accountability']> = [
    ['evidence_added', 'evidence'],
    ['report_submitted', 'evidence'],
    ['ai_classified', 'ai'],
    ['ai_auto_linked', 'ai'],
    ['ai_auto_link_undone', 'ai'],
    ['ai_overridden', 'ai'],
    ['status_changed', 'accountability'],
    ['report_split_created', 'accountability'],
    ['issue_merged_out', 'accountability'],
    ['issue_merged_in', 'accountability'],
    ['issue_reopened', 'accountability'],
    ['issue_confirmed', 'accountability'],
    ['issue_merged', 'accountability'],
    ['issue_unmerged', 'accountability'],
    ['issue_resolved', 'accountability'],
    ['report_verified', 'accountability'],
    ['report_rejected', 'accountability'],
  ];

  it('maps all known event types into exactly one bucket with zero silent drops', () => {
    for (const [eventType, expectedBucket] of EVENT_CASES) {
      expect(classifyTimelineBucket(eventType)).toBe(expectedBucket);
    }

    const events = EVENT_CASES.map(([eventType]) => ({ eventType }));
    const counts = computeTimelineBucketCounts(events);
    expect(counts.all).toBe(EVENT_CASES.length);
    expect(counts.evidence + counts.ai + counts.accountability).toBe(
      counts.all,
    );
    expect(counts.evidence).toBe(2);
    expect(counts.ai).toBe(4);
    expect(counts.accountability).toBe(11);
  });
});

describe('isReopenedTimelineEvent', () => {
  it('returns true for both issue_reopened and status_changed with statusTo=reopened', () => {
    expect(
      isReopenedTimelineEvent({
        eventType: 'issue_reopened',
        statusTo: 'reopened',
      }),
    ).toBe(true);
    expect(
      isReopenedTimelineEvent({
        eventType: 'status_changed',
        statusTo: 'reopened',
      }),
    ).toBe(true);
    expect(
      isReopenedTimelineEvent({
        eventType: 'issue_reopened',
        statusTo: null,
      }),
    ).toBe(true);
  });

  it('returns false for resolved and in_progress events', () => {
    expect(
      isReopenedTimelineEvent({
        eventType: 'status_changed',
        statusTo: 'resolved',
      }),
    ).toBe(false);
    expect(
      isReopenedTimelineEvent({
        eventType: 'status_changed',
        statusTo: 'in_progress',
      }),
    ).toBe(false);
  });
});

describe('PublicAiProvenanceSchema & toPublicAiProvenance', () => {
  it('normalizes seeded classify_issue object factorsJson without leaking PII', () => {
    const provenance = toPublicAiProvenance({
      taskType: 'classify_issue',
      modelId: 'local-seeded-classifier-v1',
      promptVersion: 'v1.0.0',
      mode: 'demo_fallback',
      confidence: 0.91,
      factorsJson: {
        category: 'pothole',
        jurisdiction: 'NDMC',
        evidenceCount: 3,
      },
      overrideByUserId: null,
      overrideNote: null,
    });

    expect(provenance).toEqual({
      taskType: 'classify_issue',
      modelId: 'local-seeded-classifier-v1',
      promptVersion: 'v1.0.0',
      mode: 'demo_fallback',
      confidence: 0.91,
      factors: ['Category: pothole', 'Agency: NDMC', 'Evidence count: 3'],
      isHumanOverridden: false,
      overrideNote: null,
    });
  });

  it('normalizes Phase 6/7 string-array factorsJson and derives isHumanOverridden without exposing overrideByUserId', () => {
    const provenance = toPublicAiProvenance({
      taskType: 'duplicate_match',
      modelId: 'cohere.embed-multilingual-v3',
      promptVersion: 'v1.0.0',
      mode: 'live_aws',
      confidence: 1.4,
      factorsJson: {
        factors: ['Same category', 'Within 45m'],
        internalSecret: { leaked: true },
      },
      overrideByUserId: 'mod-uuid-123',
      overrideNote: 'Confirmed same pothole cluster during field review.',
    });

    expect(provenance.confidence).toBe(1);
    expect(provenance.factors).toEqual(['Same category', 'Within 45m']);
    expect(provenance.isHumanOverridden).toBe(true);
    expect(provenance.overrideNote).toBe(
      'Confirmed same pothole cluster during field review.',
    );
    expect('overrideByUserId' in provenance).toBe(false);
    expect(JSON.stringify(provenance)).not.toContain('mod-uuid-123');
    expect(JSON.stringify(provenance)).not.toContain('internalSecret');
  });

  it('clamps negative/NaN confidence to 0 and rejects forbidden PII keys under .strict()', () => {
    const clamped = toPublicAiProvenance({
      modelId: 'test',
      promptVersion: 'v1',
      mode: 'demo_fallback',
      confidence: -0.5,
      factorsJson: {},
    });
    expect(clamped.confidence).toBe(0);

    for (const key of [
      'overrideByUserId',
      'email',
      'userId',
      'actorUserId',
      'reporterId',
      's3Key',
      'outputJson',
    ]) {
      expect(
        PublicAiProvenanceSchema.safeParse({ ...clamped, [key]: 'leak' })
          .success,
      ).toBe(false);
    }
  });
});

describe('compareTimelineEventsChronological & sortTimelineEvents', () => {
  it('orders report_submitted and evidence_added before equal-timestamp ai_classified', () => {
    const sameIso = '2026-12-25T08:00:00.000Z';
    const events = [
      { id: 'ai-1', eventType: 'ai_classified', createdAtIso: sameIso },
      { id: 'sub-1', eventType: 'report_submitted', createdAtIso: sameIso },
      { id: 'ev-1', eventType: 'evidence_added', createdAtIso: sameIso },
      { id: 'st-1', eventType: 'status_changed', createdAtIso: sameIso },
    ];

    const oldest = sortTimelineEvents(events, 'oldest');
    expect(oldest.map((e) => e.id)).toEqual(['ev-1', 'sub-1', 'ai-1', 'st-1']);
    expect(events[0]?.id).toBe('ai-1'); // input not mutated

    const newest = sortTimelineEvents(events, 'newest');
    expect(newest.map((e) => e.id)).toEqual(['st-1', 'ai-1', 'sub-1', 'ev-1']);

    expect(
      compareTimelineEventsChronological(
        { id: 'b', eventType: 'report_submitted', createdAtIso: '2026-12-24T00:00:00.000Z' },
        { id: 'a', eventType: 'report_submitted', createdAtIso: '2026-12-25T00:00:00.000Z' },
      ),
    ).toBeLessThan(0);
  });
});

describe('ReopenIssueRequestSchema & createAnonymousViewerState', () => {
  it('rejects notes shorter than 10 chars or longer than 1000 chars', () => {
    expect(
      ReopenIssueRequestSchema.safeParse({
        note: 'Too short',
        expectedVersion: 1,
      }).success,
    ).toBe(false);

    expect(
      ReopenIssueRequestSchema.safeParse({
        note: 'a'.repeat(1001),
        expectedVersion: 1,
      }).success,
    ).toBe(false);

    expect(
      ReopenIssueRequestSchema.safeParse({
        note: '   '.repeat(5),
        expectedVersion: 1,
      }).success,
    ).toBe(false);
  });

  it('accepts valid reopen payloads with optional photoKey', () => {
    const parsed = ReopenIssueRequestSchema.parse({
      note: 'Streetlight is still completely dark after evening.',
      expectedVersion: 2,
      photoKey: 'evidence/raw/user-1/reopen-photo.jpg',
    });
    expect(parsed.note).toBe(
      'Streetlight is still completely dark after evening.',
    );
    expect(parsed.expectedVersion).toBe(2);
    expect(parsed.photoKey).toBe('evidence/raw/user-1/reopen-photo.jpg');

    expect(createAnonymousViewerState()).toEqual({
      isAuthenticated: false,
      isConfirmed: false,
      canReopen: false,
      hasAuthoredReport: false,
    });
  });
});
