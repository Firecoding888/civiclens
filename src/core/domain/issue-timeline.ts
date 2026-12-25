import { z } from 'zod';

import { SafeIdSchema } from '@/core/domain/types';

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

export const REOPEN_NOTE_MIN_LENGTH = 10;
export const REOPEN_NOTE_MAX_LENGTH = 1000;
export const OVERRIDE_NOTE_MAX_LENGTH = 400;
export const MAX_PROVENANCE_FACTORS = 8;

export const TIMELINE_FILTER_BUCKETS = [
  'all',
  'evidence',
  'ai',
  'accountability',
] as const;

// ---------------------------------------------------------------------------
// Schemas & Types
// ---------------------------------------------------------------------------

export const TimelineFilterBucketSchema = z.enum(TIMELINE_FILTER_BUCKETS);
export const TimelineSortOrderSchema = z.enum(['oldest', 'newest']);
export const ConfirmActionSchema = z.enum(['confirm', 'unconfirm']);

/**
 * Strictly non-PII AI provenance summary safe for unauthenticated public DTOs.
 * Explicitly excludes overrideByUserId, email, userId, actorUserId, reporterId,
 * reportId, s3Key, and raw outputJson.
 */
export const PublicAiProvenanceSchema = z
  .object({
    taskType: z.string().min(1).max(64).optional(),
    modelId: z.string().min(1).max(160),
    promptVersion: z.string().min(1).max(40),
    mode: z.enum(['live_aws', 'demo_fallback']),
    confidence: z.number().finite().min(0).max(1),
    factors: z
      .array(z.string().min(1).max(200))
      .max(MAX_PROVENANCE_FACTORS),
    isHumanOverridden: z.boolean(),
    overrideNote: z.string().max(OVERRIDE_NOTE_MAX_LENGTH).nullable(),
  })
  .strict();

export const IssueViewerStateSchema = z
  .object({
    isAuthenticated: z.boolean(),
    isConfirmed: z.boolean(),
    canReopen: z.boolean(),
    hasAuthoredReport: z.boolean(),
  })
  .strict();

export const ConfirmIssueRequestSchema = z
  .object({
    action: ConfirmActionSchema.default('confirm'),
  })
  .strict();

export const ConfirmIssueResponseSchema = z
  .object({
    issueId: SafeIdSchema,
    isConfirmed: z.boolean(),
    confirmCount: z.number().int().min(0),
    evidenceCount: z.number().int().min(0),
    uniqueReporters: z.number().int().min(0),
    corroborationScore: z.number().finite(),
    priorityIndex: z.number().finite(),
    version: z.number().int().min(1),
    updatedAtIso: z.string().datetime(),
  })
  .strict();

export const ReopenIssueRequestSchema = z
  .object({
    note: z
      .string()
      .trim()
      .min(REOPEN_NOTE_MIN_LENGTH, {
        message: `Reopen note must be at least ${REOPEN_NOTE_MIN_LENGTH} characters.`,
      })
      .max(REOPEN_NOTE_MAX_LENGTH, {
        message: `Reopen note must be at most ${REOPEN_NOTE_MAX_LENGTH} characters.`,
      }),
    expectedVersion: z.number().int().min(1),
    photoKey: z.string().min(1).max(512).nullable().optional(),
  })
  .strict();

export const ReopenIssueResponseSchema = z
  .object({
    issueId: SafeIdSchema,
    workflowStatus: z.literal('reopened'),
    open311Status: z.literal('open'),
    version: z.number().int().min(1),
    evidenceCount: z.number().int().min(0),
    confirmCount: z.number().int().min(0),
    uniqueReporters: z.number().int().min(0),
    corroborationScore: z.number().finite(),
    priorityIndex: z.number().finite(),
    attachedEvidenceId: SafeIdSchema.nullable(),
    timelineEventId: z.string().min(1),
    updatedAtIso: z.string().datetime(),
  })
  .strict();

export type TimelineFilterBucket = z.infer<typeof TimelineFilterBucketSchema>;
export type TimelineSortOrder = z.infer<typeof TimelineSortOrderSchema>;
export type ConfirmAction = z.infer<typeof ConfirmActionSchema>;
export type PublicAiProvenance = z.infer<typeof PublicAiProvenanceSchema>;
export type IssueViewerState = z.infer<typeof IssueViewerStateSchema>;
export type ConfirmIssueRequest = z.infer<typeof ConfirmIssueRequestSchema>;
export type ConfirmIssueResponse = z.infer<typeof ConfirmIssueResponseSchema>;
export type ReopenIssueRequest = z.infer<typeof ReopenIssueRequestSchema>;
export type ReopenIssueResponse = z.infer<typeof ReopenIssueResponseSchema>;

export interface TimelineBucketCounts {
  all: number;
  evidence: number;
  ai: number;
  accountability: number;
}

// ---------------------------------------------------------------------------
// Pure Helpers
// ---------------------------------------------------------------------------

/**
 * Classifies every timeline event type into exactly one non-'all' filter bucket
 * so counts.all === counts.evidence + counts.ai + counts.accountability with
 * zero silent drops.
 */
export function classifyTimelineBucket(
  eventType: string,
): Exclude<TimelineFilterBucket, 'all'> {
  if (eventType === 'evidence_added' || eventType === 'report_submitted') {
    return 'evidence';
  }
  if (
    eventType.startsWith('ai_') ||
    eventType === 'ai_classified' ||
    eventType === 'ai_auto_linked' ||
    eventType === 'ai_auto_link_undone' ||
    eventType === 'ai_overridden' ||
    eventType === 'ai_closing_photo_check'
  ) {
    return 'ai';
  }
  // Accountability events: report_verified, issue_rejected, issue_unmerged_restored,
  // issue_unmerged_detached, evidence_split_out, report_split_created, issue_resolved,
  // issue_merged_out, issue_merged_in, issue_reopened, status_changed, etc.
  if (
    eventType === 'report_verified' ||
    eventType === 'issue_rejected' ||
    eventType === 'issue_unmerged_restored' ||
    eventType === 'issue_unmerged_detached' ||
    eventType === 'evidence_split_out' ||
    eventType === 'issue_resolved'
  ) {
    return 'accountability';
  }
  return 'accountability';
}

/**
 * Identifies reopened accountability events across both Phase 8 explicit
 * `issue_reopened` rows and seeded `status_changed` rows with statusTo='reopened'
 * (e.g., hr-rd-006).
 */
export function isReopenedTimelineEvent(event: {
  eventType: string;
  statusTo: string | null;
}): boolean {
  return event.eventType === 'issue_reopened' || event.statusTo === 'reopened';
}

export interface RawAiProvenanceInput {
  taskType?: string | null;
  modelId: string;
  promptVersion: string;
  mode: 'live_aws' | 'demo_fallback';
  confidence: number;
  factorsJson: Record<string, unknown> | null | undefined;
  overrideByUserId?: string | null;
  overrideNote?: string | null;
}

function clampConfidence(value: number): number {
  if (!Number.isFinite(value)) {
    return 0;
  }
  if (value < 0) return 0;
  if (value > 1) return 1;
  return Number(value.toFixed(4));
}

function extractReadableFactors(
  factorsJson: Record<string, unknown> | null | undefined,
): string[] {
  if (!factorsJson || typeof factorsJson !== 'object') {
    return [];
  }

  const rawList = factorsJson.factors;
  if (Array.isArray(rawList)) {
    return rawList
      .filter((item): item is string => typeof item === 'string')
      .map((item) => item.trim().slice(0, 200))
      .filter((item) => item.length > 0)
      .slice(0, MAX_PROVENANCE_FACTORS);
  }

  const derived: string[] = [];
  if (typeof factorsJson.category === 'string' && factorsJson.category.trim()) {
    derived.push(`Category: ${factorsJson.category.trim()}`);
  }
  if (
    typeof factorsJson.jurisdiction === 'string' &&
    factorsJson.jurisdiction.trim()
  ) {
    derived.push(`Agency: ${factorsJson.jurisdiction.trim()}`);
  }
  if (
    typeof factorsJson.evidenceCount === 'number' &&
    Number.isFinite(factorsJson.evidenceCount)
  ) {
    derived.push(`Evidence count: ${Math.trunc(factorsJson.evidenceCount)}`);
  }
  if (
    typeof factorsJson.geoDistanceMeters === 'number' &&
    Number.isFinite(factorsJson.geoDistanceMeters)
  ) {
    derived.push(
      `Distance: ${Math.round(factorsJson.geoDistanceMeters)}m`,
    );
  }
  if (
    typeof factorsJson.vectorSimilarity === 'number' &&
    Number.isFinite(factorsJson.vectorSimilarity)
  ) {
    derived.push(
      `Similarity: ${Math.round(factorsJson.vectorSimilarity * 100)}%`,
    );
  }

  return derived
    .map((item) => item.slice(0, 200))
    .filter((item) => item.length > 0)
    .slice(0, MAX_PROVENANCE_FACTORS);
}

/**
 * Normalizes both seeded classify_issue object factorsJson and Phase 6/7
 * string-array factorsJson into a strictly PII-free PublicAiProvenance object.
 */
export function toPublicAiProvenance(
  row: RawAiProvenanceInput,
): PublicAiProvenance {
  const trimmedNote =
    typeof row.overrideNote === 'string' && row.overrideNote.trim().length > 0
      ? row.overrideNote.trim().slice(0, OVERRIDE_NOTE_MAX_LENGTH)
      : null;

  const isHumanOverridden = Boolean(
    (typeof row.overrideByUserId === 'string' &&
      row.overrideByUserId.trim().length > 0) ||
      trimmedNote !== null,
  );

  const rawTaskType =
    typeof row.taskType === 'string' && row.taskType.trim().length > 0
      ? row.taskType.trim().slice(0, 64)
      : undefined;

  return PublicAiProvenanceSchema.parse({
    ...(rawTaskType ? { taskType: rawTaskType } : {}),
    modelId: row.modelId.trim().slice(0, 160) || 'unknown-model',
    promptVersion: row.promptVersion.trim().slice(0, 40) || 'v1',
    mode: row.mode,
    confidence: clampConfidence(row.confidence),
    factors: extractReadableFactors(row.factorsJson),
    isHumanOverridden,
    overrideNote: trimmedNote,
  });
}

function eventTieBreakRank(eventType: string): number {
  if (eventType === 'report_submitted' || eventType === 'evidence_added') {
    return 0;
  }
  if (eventType === 'ai_classified' || eventType === 'ai_auto_linked') {
    return 1;
  }
  return 2;
}

/**
 * Chronological ascending comparator. On equal timestamps, resident submission
 * events (report_submitted / evidence_added) precede synthetic AI nodes so
 * callers always observe the resident submission first.
 */
export function compareTimelineEventsChronological(
  a: { createdAtIso: string; eventType: string; id?: string },
  b: { createdAtIso: string; eventType: string; id?: string },
): number {
  const timeCmp = a.createdAtIso.localeCompare(b.createdAtIso);
  if (timeCmp !== 0) {
    return timeCmp;
  }
  const rankCmp = eventTieBreakRank(a.eventType) - eventTieBreakRank(b.eventType);
  if (rankCmp !== 0) {
    return rankCmp;
  }
  return (a.id ?? '').localeCompare(b.id ?? '');
}

/**
 * Returns a new sorted copy of timeline events without mutating the input.
 */
export function sortTimelineEvents<
  T extends { createdAtIso: string; eventType: string; id?: string },
>(events: readonly T[], order: TimelineSortOrder): T[] {
  const sorted = [...events].sort(compareTimelineEventsChronological);
  return order === 'newest' ? sorted.reverse() : sorted;
}

export function computeTimelineBucketCounts(
  events: readonly { eventType: string }[],
): TimelineBucketCounts {
  const counts: TimelineBucketCounts = {
    all: events.length,
    evidence: 0,
    ai: 0,
    accountability: 0,
  };
  for (const event of events) {
    const bucket = classifyTimelineBucket(event.eventType);
    counts[bucket] += 1;
  }
  return counts;
}

export function createAnonymousViewerState(): IssueViewerState {
  return {
    isAuthenticated: false,
    isConfirmed: false,
    canReopen: false,
    hasAuthoredReport: false,
  };
}
