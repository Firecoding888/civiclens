import 'server-only';

import { and, asc, count, desc, eq, inArray, isNotNull, ne, or, sql } from 'drizzle-orm';
import type { PgDatabase, PgQueryResultHKT } from 'drizzle-orm/pg-core';

import {
  BORDERLINE_FLOOR_SCORE,
  buildDuplicateFactorChips,
  CheckDuplicatesResponseSchema,
  computeHybridDuplicateScore,
  DUPLICATE_SCORER_VERSION,
  DuplicateCandidatePreviewSchema,
  effectiveSearchRadiusMeters,
  haversineDistanceMeters,
  isValidEmbeddingVector,
  MAX_DUPLICATE_PROMPT_CANDIDATES,
  MAX_SEARCH_RADIUS_METERS,
  routeDuplicateMatch,
  UnlinkReportResultSchema,
  type CheckDuplicatesRequest,
  type CheckDuplicatesResponse,
  type DuplicateCandidatePreview,
  type DuplicateConfidenceTier,
} from '@/core/domain/duplicate-detection';
import {
  computeMapAnalytics,
  PublicMapPayloadSchema,
  type MapFeature,
  type PublicMapPayload,
} from '@/core/domain/map-analytics';
import {
  computeImpactStats,
  recomputeCanonicalMetrics,
  recomputeMetricsFromRows,
} from '@/core/domain/metrics';
import {
  canTransitionWorkflowStatus,
  DismissDuplicateResponseSchema,
  MergeIssuesResponseSchema,
  MODERATION_NOTE_MIN_LENGTH,
  MODERATION_OVERRIDE_NOTE_MIN_LENGTH,
  MODERATION_REASON_MIN_LENGTH,
  ModeratorActionResponseSchema,
  ModeratorQueueDTOSchema,
  normalizeMergeSnapshot,
  OverrideIssueAiResponseSchema,
  selectOverrideTargetInference,
  SplitIssueResponseSchema,
  syncOpen311Status,
  UnmergeIssuesResponseSchema,
  type ModeratorAiProvenanceSummary,
  type ModeratorDuplicatePair,
  type ModeratorIssueItem,
  type ModeratorMergeRecord,
  type WorkflowStatus,
} from '@/core/domain/moderation';
import {
  mapWorkflowToSampleStatus,
  maskAuthorName,
  toPublicIssueDTO,
  type PublicIssueDTO,
} from '@/core/domain/public-dto';
import {
  computeResidentImpact,
  computeResidentKpis,
  createEmptyResidentDashboardDTO,
  ResidentDashboardDTOSchema,
  type ResidentActivityItem,
  type ResidentDashboardDTO,
  type ResidentIssueRow,
} from '@/core/domain/resident-dashboard';
import {
  SafeIdSchema,
  SampleIssueSchema,
  type ImpactStats,
  type ReportSnippet,
  type SampleIssue,
} from '@/core/domain/types';
import {
  extractOwnerFromStorageKey,
  inferWardAndJurisdiction,
  PROMPT_VERSION,
  sanitizeOwnerEntityId,
  SubmitReportRequestSchema,
  SubmitReportResultSchema,
  validateScopedStorageKey,
} from '@/core/domain/report-intake';
import {
  compareTimelineEventsChronological,
  ConfirmIssueResponseSchema,
  createAnonymousViewerState,
  REOPEN_NOTE_MAX_LENGTH,
  REOPEN_NOTE_MIN_LENGTH,
  ReopenIssueResponseSchema,
  toPublicAiProvenance,
  type ConfirmIssueResponse,
  type IssueViewerState,
  type PublicAiProvenance,
  type ReopenIssueResponse,
} from '@/core/domain/issue-timeline';
import type {
  AuthPort,
  IssueRepository,
  ModerationRepository,
  ReportRepository,
} from '@/core/ports';
import { createDbAsync } from '@/db';
import * as schema from '@/db/schema';
import {
  aiInferences,
  canonicalIssues,
  duplicateCandidates,
  evidenceItems,
  issueConfirmations,
  issueMerges,
  issueTimelineEvents,
  reports,
  userProfiles,
} from '@/db/schema';

type AnyCivicPgDb = PgDatabase<PgQueryResultHKT, typeof schema>;

async function getPgDb(): Promise<AnyCivicPgDb> {
  return (await createDbAsync()) as unknown as AnyCivicPgDb;
}

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const PHASE_1_PRIORITY_ORDER = [
  'dl-rd-001',
  'dl-gb-002',
  'dl-wl-003',
  'dl-sl-004',
  'up-dr-005',
  'hr-rd-006',
] as const;

const PRIORITY_RANK = new Map<string, number>(
  PHASE_1_PRIORITY_ORDER.map((id, idx) => [id, idx]),
);

const publicIssueColumns = {
  id: canonicalIssues.id,
  publicKey: canonicalIssues.publicKey,
  title: canonicalIssues.title,
  summaryEn: canonicalIssues.summaryEn,
  language: canonicalIssues.language,
  category: canonicalIssues.category,
  open311Status: canonicalIssues.open311Status,
  workflowStatus: canonicalIssues.workflowStatus,
  severity: canonicalIssues.severity,
  wardZone: canonicalIssues.wardZone,
  areaLabel: canonicalIssues.areaLabel,
  jurisdiction: canonicalIssues.jurisdiction,
  lat: canonicalIssues.lat,
  lng: canonicalIssues.lng,
  evidenceCount: canonicalIssues.evidenceCount,
  confirmCount: canonicalIssues.confirmCount,
  uniqueReporters: canonicalIssues.uniqueReporters,
  corroborationScore: canonicalIssues.corroborationScore,
  priorityIndex: canonicalIssues.priorityIndex,
  isCanonicalHighlight: canonicalIssues.isCanonicalHighlight,
  mergedIntoIssueId: canonicalIssues.mergedIntoIssueId,
  resolutionNote: canonicalIssues.resolutionNote,
  version: canonicalIssues.version,
  updatedAt: canonicalIssues.updatedAt,
};

function formatSnippetAgeLabel(createdAt: Date, reference: Date): string {
  const diffMs = Math.max(0, reference.getTime() - createdAt.getTime());
  const diffMin = Math.round(diffMs / 60_000);
  if (diffMin < 60) {
    return `${Math.max(1, diffMin)}m ago`;
  }
  const diffHours = Math.round(diffMin / 60);
  if (diffHours < 48) {
    return `${diffHours}h ago`;
  }
  return `${Math.round(diffHours / 24)}d ago`;
}

export function createPostgresIssueRepository(): IssueRepository {
  async function loadPublicHydratedIssues(
    rows: Array<{
      id: string;
      publicKey: string;
      title: string;
      summaryEn: string;
      language: 'en' | 'hi' | 'hinglish';
      category: 'pothole' | 'garbage' | 'water_leakage' | 'streetlight' | 'drainage';
      open311Status: 'open' | 'closed';
      workflowStatus:
        | 'reported'
        | 'in_progress'
        | 'needs_review'
        | 'reopened'
        | 'resolved'
        | 'merged'
        | 'rejected';
      severity: number;
      wardZone: string;
      areaLabel: string;
      jurisdiction:
        | 'MCD'
        | 'PWD'
        | 'DJB'
        | 'NDMC'
        | 'DDA'
        | 'Noida Authority'
        | 'GMDA';
      lat: number;
      lng: number;
      evidenceCount: number;
      confirmCount: number;
      uniqueReporters: number;
      corroborationScore: number;
      priorityIndex: number;
      isCanonicalHighlight: boolean;
      mergedIntoIssueId: string | null;
      resolutionNote: string | null;
      version: number;
      updatedAt: Date;
    }>,
    locale: 'en' | 'hi',
  ): Promise<PublicIssueDTO[]> {
    if (rows.length === 0) {
      return [];
    }
    const db = await createDbAsync();
    const issueIds = rows.map((row) => row.id);

    const mergeTargetIds = Array.from(
      new Set(
        rows
          .map((row) => row.mergedIntoIssueId)
          .filter((id): id is string => Boolean(id)),
      ),
    );

    const [evRows, timelineRows, inferenceRows, mergeTargetRows] =
      await Promise.all([
        db
          .select({
            id: evidenceItems.id,
            publicKey: evidenceItems.publicKey,
            canonicalIssueId: evidenceItems.canonicalIssueId,
            mediaType: evidenceItems.mediaType,
            language: evidenceItems.language,
            originalText: evidenceItems.originalText,
            normalizedTextEn: evidenceItems.normalizedTextEn,
            publicAssetPath: evidenceItems.publicAssetPath,
            transcriptText: evidenceItems.transcriptText,
            reportHideName: evidenceItems.hideNamePublicly,
            createdAt: evidenceItems.createdAt,
            authorDisplayName: userProfiles.displayName,
            authorHideName: userProfiles.hideNamePublicly,
          })
          .from(evidenceItems)
          .leftJoin(userProfiles, eq(evidenceItems.reporterId, userProfiles.id))
          .where(inArray(evidenceItems.canonicalIssueId, issueIds))
          .orderBy(asc(evidenceItems.createdAt)),
        db
          .select({
            id: issueTimelineEvents.id,
            canonicalIssueId: issueTimelineEvents.canonicalIssueId,
            eventType: issueTimelineEvents.eventType,
            visibility: issueTimelineEvents.visibility,
            actorLabel: issueTimelineEvents.actorLabel,
            hideActorName: issueTimelineEvents.hideActorName,
            summary: issueTimelineEvents.summary,
            originalText: issueTimelineEvents.originalText,
            normalizedTextEn: issueTimelineEvents.normalizedTextEn,
            language: issueTimelineEvents.language,
            payloadJson: issueTimelineEvents.payloadJson,
            statusFrom: issueTimelineEvents.statusFrom,
            statusTo: issueTimelineEvents.statusTo,
            statusNotes: issueTimelineEvents.statusNotes,
            createdAt: issueTimelineEvents.createdAt,
            actorDisplayName: userProfiles.displayName,
            actorHideName: userProfiles.hideNamePublicly,
          })
          .from(issueTimelineEvents)
          .leftJoin(
            userProfiles,
            eq(issueTimelineEvents.actorUserId, userProfiles.id),
          )
          .where(
            and(
              inArray(issueTimelineEvents.canonicalIssueId, issueIds),
              eq(issueTimelineEvents.visibility, 'public'),
            ),
          )
          .orderBy(asc(issueTimelineEvents.createdAt)),
        db
          .select({
            id: aiInferences.id,
            canonicalIssueId: aiInferences.canonicalIssueId,
            taskType: aiInferences.taskType,
            modelId: aiInferences.modelId,
            promptVersion: aiInferences.promptVersion,
            mode: aiInferences.mode,
            confidence: aiInferences.confidence,
            factorsJson: aiInferences.factorsJson,
            overrideByUserId: aiInferences.overrideByUserId,
            overrideNote: aiInferences.overrideNote,
            createdAt: aiInferences.createdAt,
          })
          .from(aiInferences)
          .where(inArray(aiInferences.canonicalIssueId, issueIds))
          .orderBy(asc(aiInferences.createdAt)),
        mergeTargetIds.length > 0
          ? db
              .select({
                id: canonicalIssues.id,
                publicKey: canonicalIssues.publicKey,
              })
              .from(canonicalIssues)
              .where(inArray(canonicalIssues.id, mergeTargetIds))
          : Promise.resolve([]),
      ]);

    const mergeKeyById = new Map(
      mergeTargetRows.map((row) => [row.id, row.publicKey]),
    );

    const evidenceByIssue = new Map<string, typeof evRows>();
    const evById = new Map<string, (typeof evRows)[number]>();
    for (const ev of evRows) {
      evById.set(ev.id, ev);
      const bucket = evidenceByIssue.get(ev.canonicalIssueId) ?? [];
      bucket.push(ev);
      evidenceByIssue.set(ev.canonicalIssueId, bucket);
    }

    const timelineByIssue = new Map<string, typeof timelineRows>();
    for (const event of timelineRows) {
      const bucket = timelineByIssue.get(event.canonicalIssueId) ?? [];
      bucket.push(event);
      timelineByIssue.set(event.canonicalIssueId, bucket);
    }

    const inferencesByIssue = new Map<string, typeof inferenceRows>();
    const inferenceById = new Map<string, (typeof inferenceRows)[number]>();
    for (const inf of inferenceRows) {
      if (!inf.canonicalIssueId) continue;
      inferenceById.set(inf.id, inf);
      const bucket = inferencesByIssue.get(inf.canonicalIssueId) ?? [];
      bucket.push(inf);
      inferencesByIssue.set(inf.canonicalIssueId, bucket);
    }

    return rows.map((row) => {
      const issueInferences = inferencesByIssue.get(row.id) ?? [];
      const linkedInferenceIds = new Set<string>();

      type TimelineDraft = {
        id: string;
        eventType: string;
        visibility: 'public' | 'internal';
        actorLabel: string;
        summary: string;
        originalText: string | null;
        normalizedTextEn: string | null;
        language: 'en' | 'hi' | 'hinglish' | null;
        statusFrom: string | null;
        statusTo: string | null;
        statusNotes: string | null;
        createdAtIso: string;
        aiProvenance?: PublicAiProvenance | null;
        mediaType?: 'photo' | 'audio' | 'text' | null;
        publicAssetPath?: string | null;
        evidenceKey?: string | null;
      };

      const mappedEvents: TimelineDraft[] = (
        timelineByIssue.get(row.id) ?? []
      ).map((event) => {
        const payload = event.payloadJson;

        let aiProvenance: PublicAiProvenance | undefined;
        const rawInferenceId =
          payload && typeof payload.aiInferenceId === 'string'
            ? payload.aiInferenceId
            : null;
        if (rawInferenceId) {
          const matchedInf = inferenceById.get(rawInferenceId);
          if (matchedInf && matchedInf.canonicalIssueId === row.id) {
            linkedInferenceIds.add(matchedInf.id);
            aiProvenance = toPublicAiProvenance({
              taskType: matchedInf.taskType,
              modelId: matchedInf.modelId,
              promptVersion: matchedInf.promptVersion,
              mode: matchedInf.mode,
              confidence: parseDbNumber(matchedInf.confidence, 0),
              factorsJson: matchedInf.factorsJson,
              overrideByUserId: matchedInf.overrideByUserId,
              overrideNote: matchedInf.overrideNote,
            });
          }
        }

        const rawEvidenceId =
          payload && typeof payload.evidenceItemId === 'string'
            ? payload.evidenceItemId
            : null;
        const matchedEv = rawEvidenceId ? evById.get(rawEvidenceId) : undefined;

        return {
          id: event.id,
          eventType: event.eventType,
          visibility: event.visibility,
          actorLabel: maskAuthorName({
            displayName: event.actorDisplayName ?? event.actorLabel,
            profileHideNamePublicly: event.actorHideName ?? false,
            reportHideNamePublicly: event.hideActorName,
            locale,
          }),
          summary: event.summary,
          originalText: event.originalText,
          normalizedTextEn: event.normalizedTextEn,
          language: event.language,
          statusFrom: event.statusFrom,
          statusTo: event.statusTo,
          statusNotes: event.statusNotes,
          createdAtIso: event.createdAt.toISOString(),
          ...(aiProvenance ? { aiProvenance } : {}),
          ...(matchedEv
            ? {
                mediaType: matchedEv.mediaType,
                publicAssetPath: matchedEv.publicAssetPath,
                evidenceKey: matchedEv.publicKey,
              }
            : {}),
        };
      });

      for (const inf of issueInferences) {
        if (
          linkedInferenceIds.has(inf.id) ||
          inf.taskType === 'closing_photo_check'
        ) {
          continue;
        }
        const isDuplicateMatch = inf.taskType === 'duplicate_match';
        mappedEvents.push({
          id: `ai-inf-${inf.id}`,
          eventType: isDuplicateMatch ? 'ai_auto_linked' : 'ai_classified',
          visibility: 'public',
          actorLabel: 'CivicLens AI',
          summary: isDuplicateMatch
            ? 'AI analyzed duplicate similarity.'
            : 'AI classified category, severity, and routing hint.',
          originalText: null,
          normalizedTextEn: null,
          language: null,
          statusFrom: null,
          statusTo: null,
          statusNotes: null,
          createdAtIso: inf.createdAt.toISOString(),
          aiProvenance: toPublicAiProvenance({
            taskType: inf.taskType,
            modelId: inf.modelId,
            promptVersion: inf.promptVersion,
            mode: inf.mode,
            confidence: parseDbNumber(inf.confidence, 0),
            factorsJson: inf.factorsJson,
            overrideByUserId: inf.overrideByUserId,
            overrideNote: inf.overrideNote,
          }),
        });
      }

      mappedEvents.sort(compareTimelineEventsChronological);

      return toPublicIssueDTO({
        issue: {
          publicKey: row.publicKey,
          title: row.title,
          summaryEn: row.summaryEn,
          language: row.language,
          category: row.category,
          open311Status: row.open311Status,
          workflowStatus: row.workflowStatus,
          severity: row.severity,
          wardZone: row.wardZone,
          areaLabel: row.areaLabel,
          jurisdiction: row.jurisdiction,
          lat: row.lat,
          lng: row.lng,
          evidenceCount: row.evidenceCount,
          confirmCount: row.confirmCount,
          uniqueReporters: row.uniqueReporters,
          corroborationScore: row.corroborationScore,
          priorityIndex: row.priorityIndex,
          isCanonicalHighlight: row.isCanonicalHighlight,
          resolutionNote: row.resolutionNote,
          version: parseDbNumber(row.version, 1),
          updatedAtIso: row.updatedAt.toISOString(),
        },
        mergedIntoPublicKey: row.mergedIntoIssueId
          ? (mergeKeyById.get(row.mergedIntoIssueId) ?? null)
          : null,
        evidenceItems: (evidenceByIssue.get(row.id) ?? []).map((ev) => ({
          publicKey: ev.publicKey,
          mediaType: ev.mediaType,
          language: ev.language,
          originalText: ev.originalText,
          normalizedTextEn: ev.normalizedTextEn,
          publicAssetPath: ev.publicAssetPath,
          transcriptText: ev.transcriptText,
          authorLabel: maskAuthorName({
            displayName: ev.authorDisplayName ?? 'Verified Resident',
            profileHideNamePublicly: ev.authorHideName ?? false,
            reportHideNamePublicly: ev.reportHideName,
            locale,
          }),
          createdAtIso: ev.createdAt.toISOString(),
        })),
        timelineEvents: mappedEvents,
      });
    });
  }

  return {
    async getImpactStats(): Promise<ImpactStats> {
      const db = await createDbAsync();
      const rows = await db
        .select({
          evidenceCount: canonicalIssues.evidenceCount,
          wardZone: canonicalIssues.wardZone,
        })
        .from(canonicalIssues)
        .where(ne(canonicalIssues.workflowStatus, 'merged'));

      return computeImpactStats(rows);
    },

    async listSampleIssues(limit = 3): Promise<SampleIssue[]> {
      const db = await createDbAsync();
      const safeLimit = Number.isFinite(limit)
        ? Math.max(0, Math.floor(limit))
        : 3;

      const rows = await db
        .select({
          publicKey: canonicalIssues.publicKey,
          title: canonicalIssues.title,
          language: canonicalIssues.language,
          category: canonicalIssues.category,
          workflowStatus: canonicalIssues.workflowStatus,
          severity: canonicalIssues.severity,
          wardZone: canonicalIssues.wardZone,
          areaLabel: canonicalIssues.areaLabel,
          jurisdiction: canonicalIssues.jurisdiction,
          evidenceCount: canonicalIssues.evidenceCount,
          confirmCount: canonicalIssues.confirmCount,
          isCanonicalHighlight: canonicalIssues.isCanonicalHighlight,
          updatedAt: canonicalIssues.updatedAt,
        })
        .from(canonicalIssues)
        .where(ne(canonicalIssues.workflowStatus, 'merged'))
        .orderBy(desc(canonicalIssues.updatedAt));

      const ordered = rows
        .filter((row) => row.evidenceCount >= 1)
        .sort((a, b) => {
          const rankA = PRIORITY_RANK.get(a.publicKey) ?? Number.MAX_SAFE_INTEGER;
          const rankB = PRIORITY_RANK.get(b.publicKey) ?? Number.MAX_SAFE_INTEGER;
          if (rankA !== rankB) {
            return rankA - rankB;
          }
          return b.updatedAt.getTime() - a.updatedAt.getTime();
        });

      return ordered.slice(0, safeLimit).map((row) =>
        SampleIssueSchema.parse({
          id: row.publicKey,
          title: row.title,
          language: row.language,
          category: row.category,
          status: mapWorkflowToSampleStatus(row.workflowStatus),
          severity: row.severity,
          wardZone: row.wardZone,
          areaLabel: row.areaLabel,
          jurisdiction: row.jurisdiction,
          evidenceCount: row.evidenceCount,
          confirmCount: row.confirmCount,
          updatedAtIso: row.updatedAt.toISOString(),
          ...(row.isCanonicalHighlight ? { isCanonicalHighlight: true } : {}),
        }),
      );
    },

    async getIssueById(id: string): Promise<SampleIssue | null> {
      const parsedId = SafeIdSchema.safeParse(id);
      if (!parsedId.success) {
        return null;
      }
      const db = await createDbAsync();
      const condition = UUID_RE.test(parsedId.data)
        ? or(
            eq(canonicalIssues.id, parsedId.data),
            eq(canonicalIssues.publicKey, parsedId.data),
          )
        : eq(canonicalIssues.publicKey, parsedId.data);

      const [row] = await db
        .select(publicIssueColumns)
        .from(canonicalIssues)
        .where(condition)
        .limit(1);

      if (!row || row.evidenceCount < 1) {
        return null;
      }

      let snippets: ReportSnippet[] | undefined;
      if (row.isCanonicalHighlight) {
        const evRows = await db
          .select({
            publicKey: evidenceItems.publicKey,
            language: evidenceItems.language,
            originalText: evidenceItems.originalText,
            reportHideName: evidenceItems.hideNamePublicly,
            createdAt: evidenceItems.createdAt,
            authorDisplayName: userProfiles.displayName,
            authorHideName: userProfiles.hideNamePublicly,
          })
          .from(evidenceItems)
          .leftJoin(userProfiles, eq(evidenceItems.reporterId, userProfiles.id))
          .where(eq(evidenceItems.canonicalIssueId, row.id))
          .orderBy(asc(evidenceItems.createdAt));

        snippets = evRows.map((ev) => ({
          id: ev.publicKey,
          language: ev.language,
          text: ev.originalText,
          submittedAgoLabel: formatSnippetAgeLabel(ev.createdAt, row.updatedAt),
          authorLabel: maskAuthorName({
            displayName: ev.authorDisplayName ?? 'Verified Resident',
            profileHideNamePublicly: ev.authorHideName ?? false,
            reportHideNamePublicly: ev.reportHideName,
            locale: 'en',
          }),
        }));
      }

      return SampleIssueSchema.parse({
        id: row.publicKey,
        title: row.title,
        language: row.language,
        category: row.category,
        status: mapWorkflowToSampleStatus(row.workflowStatus),
        severity: row.severity,
        wardZone: row.wardZone,
        areaLabel: row.areaLabel,
        jurisdiction: row.jurisdiction,
        evidenceCount: row.evidenceCount,
        confirmCount: row.confirmCount,
        updatedAtIso: row.updatedAt.toISOString(),
        ...(row.isCanonicalHighlight ? { isCanonicalHighlight: true } : {}),
        ...(snippets && snippets.length > 0 ? { snippets } : {}),
      });
    },

    async getConvergencePreview(): Promise<SampleIssue> {
      const highlight = await this.getIssueById('dl-rd-001');
      if (highlight) {
        return highlight;
      }
      const fallback = await this.listSampleIssues(1);
      if (fallback.length === 0) {
        throw new Error('No seeded canonical issues found in PostgreSQL.');
      }
      return fallback[0];
    },

    async listPublicIssues(options): Promise<PublicIssueDTO[]> {
      const db = await createDbAsync();
      const includeMerged = Boolean(options?.includeMerged);
      const locale = options?.locale === 'hi' ? 'hi' : 'en';
      const limit =
        options?.limit !== undefined && Number.isFinite(options.limit)
          ? Math.max(0, Math.min(50, Math.floor(options.limit)))
          : 25;

      const baseQuery = db
        .select(publicIssueColumns)
        .from(canonicalIssues);
      const rows = includeMerged
        ? await baseQuery.orderBy(desc(canonicalIssues.updatedAt))
        : await baseQuery
            .where(ne(canonicalIssues.workflowStatus, 'merged'))
            .orderBy(desc(canonicalIssues.updatedAt));

      const ordered = rows.sort((a, b) => {
        const rankA = PRIORITY_RANK.get(a.publicKey) ?? Number.MAX_SAFE_INTEGER;
        const rankB = PRIORITY_RANK.get(b.publicKey) ?? Number.MAX_SAFE_INTEGER;
        if (rankA !== rankB) {
          return rankA - rankB;
        }
        return b.updatedAt.getTime() - a.updatedAt.getTime();
      });

      return loadPublicHydratedIssues(ordered.slice(0, limit), locale);
    },

    async getPublicIssueById(id, options): Promise<PublicIssueDTO | null> {
      const parsedId = SafeIdSchema.safeParse(id);
      if (!parsedId.success) {
        return null;
      }
      const db = await createDbAsync();
      const condition = UUID_RE.test(parsedId.data)
        ? or(
            eq(canonicalIssues.id, parsedId.data),
            eq(canonicalIssues.publicKey, parsedId.data),
          )
        : eq(canonicalIssues.publicKey, parsedId.data);

      const rows = await db
        .select(publicIssueColumns)
        .from(canonicalIssues)
        .where(condition)
        .limit(1);

      if (rows.length === 0) {
        return null;
      }
      const locale = options?.locale === 'hi' ? 'hi' : 'en';
      const [dto] = await loadPublicHydratedIssues(rows, locale);
      return dto ?? null;
    },

    async listPublicMapIssues(): Promise<PublicMapPayload> {
      const db = await createDbAsync();
      const [activeRows, mergedCountRows] = await Promise.all([
        db
          .select({
            id: canonicalIssues.id,
            publicKey: canonicalIssues.publicKey,
            title: canonicalIssues.title,
            language: canonicalIssues.language,
            category: canonicalIssues.category,
            open311Status: canonicalIssues.open311Status,
            workflowStatus: canonicalIssues.workflowStatus,
            severity: canonicalIssues.severity,
            wardZone: canonicalIssues.wardZone,
            areaLabel: canonicalIssues.areaLabel,
            jurisdiction: canonicalIssues.jurisdiction,
            lat: canonicalIssues.lat,
            lng: canonicalIssues.lng,
            evidenceCount: canonicalIssues.evidenceCount,
            confirmCount: canonicalIssues.confirmCount,
            createdAt: canonicalIssues.createdAt,
            updatedAt: canonicalIssues.updatedAt,
          })
          .from(canonicalIssues)
          .where(ne(canonicalIssues.workflowStatus, 'merged')),
        db
          .select({ total: count() })
          .from(canonicalIssues)
          .where(eq(canonicalIssues.workflowStatus, 'merged')),
      ]);

      const previewByIssueId = new Map<string, string>();
      if (activeRows.length > 0) {
        const issueIds = activeRows.map((row) => row.id);
        const assetRows = await db
          .select({
            canonicalIssueId: evidenceItems.canonicalIssueId,
            publicAssetPath: evidenceItems.publicAssetPath,
            createdAt: evidenceItems.createdAt,
          })
          .from(evidenceItems)
          .where(
            and(
              inArray(evidenceItems.canonicalIssueId, issueIds),
              isNotNull(evidenceItems.publicAssetPath),
            ),
          )
          .orderBy(asc(evidenceItems.createdAt));

        for (const asset of assetRows) {
          if (
            asset.publicAssetPath &&
            !previewByIssueId.has(asset.canonicalIssueId)
          ) {
            previewByIssueId.set(asset.canonicalIssueId, asset.publicAssetPath);
          }
        }
      }

      const orderedRows = [...activeRows].sort((a, b) => {
        const rankA = PRIORITY_RANK.get(a.publicKey) ?? Number.MAX_SAFE_INTEGER;
        const rankB = PRIORITY_RANK.get(b.publicKey) ?? Number.MAX_SAFE_INTEGER;
        if (rankA !== rankB) {
          return rankA - rankB;
        }
        return b.updatedAt.getTime() - a.updatedAt.getTime();
      });

      const features: MapFeature[] = orderedRows.map((row) => ({
        type: 'Feature',
        geometry: {
          type: 'Point',
          coordinates: [row.lng, row.lat],
        },
        properties: {
          id: row.publicKey,
          title: row.title,
          language: row.language,
          category: row.category,
          open311Status: row.open311Status,
          workflowStatus: row.workflowStatus,
          severity: row.severity,
          wardZone: row.wardZone,
          areaLabel: row.areaLabel,
          jurisdiction: row.jurisdiction,
          evidenceCount: row.evidenceCount,
          confirmCount: row.confirmCount,
          previewAssetPath: previewByIssueId.get(row.id) ?? null,
          createdAtIso: row.createdAt.toISOString(),
          updatedAtIso: row.updatedAt.toISOString(),
        },
      }));

      const mergedClusterCount = Number(mergedCountRows[0]?.total ?? 0);
      const stats = computeImpactStats(activeRows);
      const generatedAtIso = new Date().toISOString();
      const analytics = computeMapAnalytics(features, generatedAtIso);

      return PublicMapPayloadSchema.parse({
        type: 'FeatureCollection',
        features,
        stats,
        mergedClusterCount,
        analytics,
        generatedAtIso,
      });
    },

    async getResidentDashboardData(userId: string): Promise<ResidentDashboardDTO> {
      const db = await createDbAsync();
      const profileCondition = UUID_RE.test(userId)
        ? or(eq(userProfiles.id, userId), eq(userProfiles.cognitoSub, userId))
        : eq(userProfiles.cognitoSub, userId);

      const [profile] = await db
        .select({
          id: userProfiles.id,
          displayName: userProfiles.displayName,
        })
        .from(userProfiles)
        .where(profileCondition)
        .limit(1);

      if (!profile) {
        return createEmptyResidentDashboardDTO(null);
      }

      const [reportRows, confirmationRows] = await Promise.all([
        db
          .select({
            id: reports.id,
            canonicalIssueId: reports.canonicalIssueId,
          })
          .from(reports)
          .where(eq(reports.reporterId, profile.id)),
        db
          .select({
            canonicalIssueId: issueConfirmations.canonicalIssueId,
          })
          .from(issueConfirmations)
          .where(eq(issueConfirmations.userId, profile.id)),
      ]);

      const totalSubmittedReports = reportRows.length;
      const referencedIssueIds = Array.from(
        new Set([
          ...reportRows
            .map((row) => row.canonicalIssueId)
            .filter((id): id is string => id !== null),
          ...confirmationRows.map((row) => row.canonicalIssueId),
        ]),
      );

      if (referencedIssueIds.length === 0) {
        if (totalSubmittedReports === 0) {
          return createEmptyResidentDashboardDTO(profile.displayName);
        }
        return ResidentDashboardDTOSchema.parse({
          userDisplayName: profile.displayName,
          kpis: computeResidentKpis({
            totalSubmittedReports,
            myReports: [],
            followedIssues: [],
          }),
          impact: computeResidentImpact({
            myReports: [],
            followedIssues: [],
          }),
          myReports: [],
          followedIssues: [],
          recentActivity: [],
          generatedAtIso: new Date().toISOString(),
        });
      }

      const issueRows = await db
        .select(publicIssueColumns)
        .from(canonicalIssues)
        .where(inArray(canonicalIssues.id, referencedIssueIds));

      type PublicIssueRow = (typeof issueRows)[number];
      const issueById = new Map<string, PublicIssueRow>(
        issueRows.map((row) => [row.id, row]),
      );

      const missingMergeTargetIds = Array.from(
        new Set(
          issueRows
            .map((row) => row.mergedIntoIssueId)
            .filter(
              (id): id is string => id !== null && !issueById.has(id),
            ),
        ),
      );

      if (missingMergeTargetIds.length > 0) {
        const mergeTargetRows = await db
          .select(publicIssueColumns)
          .from(canonicalIssues)
          .where(inArray(canonicalIssues.id, missingMergeTargetIds));
        for (const target of mergeTargetRows) {
          issueById.set(target.id, target);
        }
      }

      const resolveActiveIssue = (
        canonicalIssueId: string | null | undefined,
      ): PublicIssueRow | null => {
        if (!canonicalIssueId) {
          return null;
        }
        const initial = issueById.get(canonicalIssueId);
        if (!initial) {
          return null;
        }
        if (initial.mergedIntoIssueId && initial.mergedIntoIssueId !== initial.id) {
          return issueById.get(initial.mergedIntoIssueId) ?? initial;
        }
        return initial;
      };

      const myReportCountByIssue = new Map<string, number>();
      const myActiveIssueById = new Map<string, PublicIssueRow>();

      for (const report of reportRows) {
        if (report.canonicalIssueId === null) {
          continue;
        }
        const activeIssue = resolveActiveIssue(report.canonicalIssueId);
        if (!activeIssue) {
          continue;
        }
        myReportCountByIssue.set(
          activeIssue.id,
          (myReportCountByIssue.get(activeIssue.id) ?? 0) + 1,
        );
        myActiveIssueById.set(activeIssue.id, activeIssue);
      }

      const toIssueRow = (
        issue: PublicIssueRow,
        relation: 'reported' | 'confirmed',
      ): ResidentIssueRow => ({
        id: issue.publicKey,
        title: issue.title,
        language: issue.language,
        category: issue.category,
        status: mapWorkflowToSampleStatus(issue.workflowStatus),
        severity: issue.severity,
        wardZone: issue.wardZone,
        areaLabel: issue.areaLabel,
        jurisdiction: issue.jurisdiction,
        evidenceCount: issue.evidenceCount,
        confirmCount: issue.confirmCount,
        myReportCount: myReportCountByIssue.get(issue.id) ?? 0,
        relation,
        updatedAtIso: issue.updatedAt.toISOString(),
      });

      const myReports: ResidentIssueRow[] = [...myActiveIssueById.values()]
        .sort((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime())
        .map((issue) => toIssueRow(issue, 'reported'));

      const followedActiveIssueById = new Map<string, PublicIssueRow>();
      for (const confirmation of confirmationRows) {
        const activeIssue = resolveActiveIssue(confirmation.canonicalIssueId);
        if (!activeIssue) {
          continue;
        }
        followedActiveIssueById.set(activeIssue.id, activeIssue);
      }

      const followedIssues: ResidentIssueRow[] = [
        ...followedActiveIssueById.values(),
      ]
        .sort((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime())
        .map((issue) => toIssueRow(issue, 'confirmed'));

      const activeIssueIds = Array.from(
        new Set([
          ...myActiveIssueById.keys(),
          ...followedActiveIssueById.keys(),
        ]),
      );

      let recentActivity: ResidentActivityItem[] = [];
      if (activeIssueIds.length > 0) {
        const timelineRows = await db
          .select({
            id: issueTimelineEvents.id,
            canonicalIssueId: issueTimelineEvents.canonicalIssueId,
            eventType: issueTimelineEvents.eventType,
            actorLabel: issueTimelineEvents.actorLabel,
            hideActorName: issueTimelineEvents.hideActorName,
            summary: issueTimelineEvents.summary,
            statusTo: issueTimelineEvents.statusTo,
            createdAt: issueTimelineEvents.createdAt,
            actorDisplayName: userProfiles.displayName,
            actorHideName: userProfiles.hideNamePublicly,
          })
          .from(issueTimelineEvents)
          .leftJoin(
            userProfiles,
            eq(issueTimelineEvents.actorUserId, userProfiles.id),
          )
          .where(
            and(
              inArray(issueTimelineEvents.canonicalIssueId, activeIssueIds),
              eq(issueTimelineEvents.visibility, 'public'),
            ),
          )
          .orderBy(desc(issueTimelineEvents.createdAt))
          .limit(20);

        recentActivity = timelineRows.flatMap((event) => {
          const issue = issueById.get(event.canonicalIssueId);
          if (!issue) {
            return [];
          }
          return [
            {
              id: event.id,
              issueId: issue.publicKey,
              issueTitle: issue.title,
              issueLanguage: issue.language,
              eventType: event.eventType,
              actorLabel: maskAuthorName({
                displayName: event.actorDisplayName ?? event.actorLabel,
                profileHideNamePublicly: event.actorHideName ?? false,
                reportHideNamePublicly: event.hideActorName,
                locale: 'en',
              }),
              summary: event.summary,
              statusTo: event.statusTo,
              createdAtIso: event.createdAt.toISOString(),
            },
          ];
        });
      }

      const kpis = computeResidentKpis({
        totalSubmittedReports,
        myReports,
        followedIssues,
      });
      const impact = computeResidentImpact({ myReports, followedIssues });

      return ResidentDashboardDTOSchema.parse({
        userDisplayName: profile.displayName,
        kpis,
        impact,
        myReports,
        followedIssues,
        recentActivity,
        generatedAtIso: new Date().toISOString(),
      });
    },

    async getIssueViewerState(id, viewer): Promise<IssueViewerState> {
      const parsedId = SafeIdSchema.safeParse(id);
      if (!parsedId.success) {
        return createAnonymousViewerState();
      }
      const db = await createDbAsync();
      const issueCondition = UUID_RE.test(parsedId.data)
        ? or(
            eq(canonicalIssues.id, parsedId.data),
            eq(canonicalIssues.publicKey, parsedId.data),
          )
        : eq(canonicalIssues.publicKey, parsedId.data);

      const [issue] = await db
        .select({ id: canonicalIssues.id })
        .from(canonicalIssues)
        .where(issueCondition)
        .limit(1);

      if (!issue) {
        return createAnonymousViewerState();
      }

      const profileCondition = UUID_RE.test(viewer.userId)
        ? or(
            eq(userProfiles.id, viewer.userId),
            eq(userProfiles.cognitoSub, viewer.userId),
          )
        : eq(userProfiles.cognitoSub, viewer.userId);

      const [profile] = await db
        .select({ id: userProfiles.id })
        .from(userProfiles)
        .where(profileCondition)
        .limit(1);

      const isModerator = viewer.groups.includes('moderators');
      if (!profile) {
        return {
          isAuthenticated: true,
          isConfirmed: false,
          hasAuthoredReport: false,
          canReopen: isModerator,
        };
      }

      const [confirmRows, authorRows] = await Promise.all([
        db
          .select({ id: issueConfirmations.id })
          .from(issueConfirmations)
          .where(
            and(
              eq(issueConfirmations.userId, profile.id),
              eq(issueConfirmations.canonicalIssueId, issue.id),
            ),
          )
          .limit(1),
        db
          .select({ id: reports.id })
          .from(reports)
          .where(
            and(
              eq(reports.reporterId, profile.id),
              eq(reports.canonicalIssueId, issue.id),
            ),
          )
          .limit(1),
      ]);

      const isConfirmed = confirmRows.length > 0;
      const hasAuthoredReport = authorRows.length > 0;

      return {
        isAuthenticated: true,
        isConfirmed,
        hasAuthoredReport,
        canReopen: isModerator || hasAuthoredReport || isConfirmed,
      };
    },

    async toggleIssueConfirmation(input) {
      const parsedId = SafeIdSchema.safeParse(input.id);
      if (!parsedId.success) {
        return {
          ok: false,
          error: {
            code: 'VALIDATION_ERROR',
            message: 'Invalid issue identifier.',
          },
        };
      }

      const db = await getPgDb();
      const now = new Date();

      return db.transaction(async (tx) => {
        const issueCondition = UUID_RE.test(parsedId.data)
          ? or(
              eq(canonicalIssues.id, parsedId.data),
              eq(canonicalIssues.publicKey, parsedId.data),
            )
          : eq(canonicalIssues.publicKey, parsedId.data);

        const [issue] = await tx
          .select({
            id: canonicalIssues.id,
            publicKey: canonicalIssues.publicKey,
            workflowStatus: canonicalIssues.workflowStatus,
            severity: canonicalIssues.severity,
            evidenceCount: canonicalIssues.evidenceCount,
            confirmCount: canonicalIssues.confirmCount,
            uniqueReporters: canonicalIssues.uniqueReporters,
            corroborationScore: canonicalIssues.corroborationScore,
            priorityIndex: canonicalIssues.priorityIndex,
            version: canonicalIssues.version,
            updatedAt: canonicalIssues.updatedAt,
          })
          .from(canonicalIssues)
          .where(issueCondition)
          .limit(1);

        if (!issue) {
          return {
            ok: false as const,
            error: {
              code: 'NOT_FOUND' as const,
              message: 'Canonical issue not found.',
            },
          };
        }

        if (
          issue.workflowStatus === 'merged' ||
          issue.workflowStatus === 'rejected'
        ) {
          return {
            ok: false as const,
            error: {
              code: 'CONFLICT' as const,
              message:
                'Cannot confirm or follow a merged or rejected canonical issue.',
            },
          };
        }

        const profileCondition = UUID_RE.test(input.userId)
          ? or(
              eq(userProfiles.id, input.userId),
              eq(userProfiles.cognitoSub, input.userId),
            )
          : eq(userProfiles.cognitoSub, input.userId);

        const [existingProfile] = await tx
          .select({ id: userProfiles.id })
          .from(userProfiles)
          .where(profileCondition)
          .limit(1);

        let profileId: string;
        if (existingProfile) {
          profileId = existingProfile.id;
        } else {
          const [upserted] = await tx
            .insert(userProfiles)
            .values({
              cognitoSub: input.userId,
              displayName: input.displayName.trim() || 'Resident',
              email: `${input.userId}@cognito.civiclens.invalid`,
              role: input.role,
              hideNamePublicly: false,
              isSeedPersona: false,
              createdAt: now,
              updatedAt: now,
            })
            .onConflictDoUpdate({
              target: userProfiles.cognitoSub,
              set: { updatedAt: now },
            })
            .returning({ id: userProfiles.id });
          profileId = upserted.id;
        }

        const currentConfirmCount = parseDbNumber(issue.confirmCount, 0);
        const currentVersion = parseDbNumber(issue.version, 1);
        let nextConfirmCount = currentConfirmCount;
        let didChange = false;
        let isConfirmed = false;

        if (input.action === 'confirm') {
          const inserted = await tx
            .insert(issueConfirmations)
            .values({
              userId: profileId,
              canonicalIssueId: issue.id,
              createdAt: now,
            })
            .onConflictDoNothing({
              target: [
                issueConfirmations.userId,
                issueConfirmations.canonicalIssueId,
              ],
            })
            .returning({ id: issueConfirmations.id });
          didChange = inserted.length > 0;
          if (didChange) {
            nextConfirmCount = currentConfirmCount + 1;
          }
          isConfirmed = true;
        } else {
          const deleted = await tx
            .delete(issueConfirmations)
            .where(
              and(
                eq(issueConfirmations.userId, profileId),
                eq(issueConfirmations.canonicalIssueId, issue.id),
              ),
            )
            .returning({ id: issueConfirmations.id });
          didChange = deleted.length > 0;
          if (didChange) {
            nextConfirmCount = Math.max(0, currentConfirmCount - 1);
          }
          isConfirmed = false;
        }

        if (!didChange) {
          const data: ConfirmIssueResponse = ConfirmIssueResponseSchema.parse({
            issueId: issue.publicKey,
            isConfirmed,
            confirmCount: currentConfirmCount,
            evidenceCount: parseDbNumber(issue.evidenceCount, 0),
            uniqueReporters: parseDbNumber(issue.uniqueReporters, 0),
            corroborationScore: parseDbNumber(issue.corroborationScore, 0),
            priorityIndex: parseDbNumber(issue.priorityIndex, 0),
            version: currentVersion,
            updatedAtIso: parseDbTimestampIso(issue.updatedAt),
          });
          return { ok: true as const, data };
        }

        const evidenceRows = await tx
          .select({ reporterId: evidenceItems.reporterId })
          .from(evidenceItems)
          .where(eq(evidenceItems.canonicalIssueId, issue.id));

        const metrics = recomputeMetricsFromRows({
          severity: parseDbNumber(issue.severity, 3),
          evidenceRows,
          confirmCount: nextConfirmCount,
        });
        const nextVersion = currentVersion + 1;

        await tx
          .update(canonicalIssues)
          .set({
            confirmCount: metrics.confirmCount,
            uniqueReporters: metrics.uniqueReporters,
            corroborationScore: metrics.corroborationScore,
            priorityIndex: metrics.priorityIndex,
            version: nextVersion,
            updatedAt: now,
          })
          .where(eq(canonicalIssues.id, issue.id));

        const data: ConfirmIssueResponse = ConfirmIssueResponseSchema.parse({
          issueId: issue.publicKey,
          isConfirmed,
          confirmCount: metrics.confirmCount,
          evidenceCount: metrics.evidenceCount,
          uniqueReporters: metrics.uniqueReporters,
          corroborationScore: metrics.corroborationScore,
          priorityIndex: metrics.priorityIndex,
          version: nextVersion,
          updatedAtIso: now.toISOString(),
        });
        return { ok: true as const, data };
      });
    },

    async reopenResolvedIssue(input) {
      const parsedId = SafeIdSchema.safeParse(input.id);
      if (!parsedId.success) {
        return {
          ok: false,
          error: {
            code: 'VALIDATION_ERROR',
            message: 'Invalid issue identifier.',
          },
        };
      }

      const trimmedNote = input.note.trim();
      if (
        trimmedNote.length < REOPEN_NOTE_MIN_LENGTH ||
        trimmedNote.length > REOPEN_NOTE_MAX_LENGTH
      ) {
        return {
          ok: false,
          error: {
            code: 'VALIDATION_ERROR',
            message: `Reopen note must be between ${REOPEN_NOTE_MIN_LENGTH} and ${REOPEN_NOTE_MAX_LENGTH} characters.`,
          },
        };
      }

      const photoKey =
        typeof input.photoKey === 'string' && input.photoKey.length > 0
          ? input.photoKey
          : null;
      if (photoKey) {
        if (!validateScopedStorageKey(photoKey, 'photo')) {
          return {
            ok: false,
            error: {
              code: 'VALIDATION_ERROR',
              message: 'Invalid scoped photo storage key.',
            },
          };
        }
        let expectedOwner: string;
        try {
          expectedOwner = sanitizeOwnerEntityId(input.userId);
        } catch {
          return {
            ok: false,
            error: {
              code: 'VALIDATION_ERROR',
              message: 'Invalid actor identifier for photo upload.',
            },
          };
        }
        const actualOwner = extractOwnerFromStorageKey(photoKey);
        if (!actualOwner || actualOwner !== expectedOwner) {
          return {
            ok: false,
            error: {
              code: 'FORBIDDEN',
              message: 'Cannot attach a photo uploaded by another user.',
            },
          };
        }
      }

      const db = await getPgDb();
      const now = new Date();

      return db.transaction(async (tx) => {
        const issueCondition = UUID_RE.test(parsedId.data)
          ? or(
              eq(canonicalIssues.id, parsedId.data),
              eq(canonicalIssues.publicKey, parsedId.data),
            )
          : eq(canonicalIssues.publicKey, parsedId.data);

        const [issue] = await tx
          .select({
            id: canonicalIssues.id,
            publicKey: canonicalIssues.publicKey,
            workflowStatus: canonicalIssues.workflowStatus,
            severity: canonicalIssues.severity,
            confirmCount: canonicalIssues.confirmCount,
            version: canonicalIssues.version,
          })
          .from(canonicalIssues)
          .where(issueCondition)
          .limit(1);

        if (!issue) {
          return {
            ok: false as const,
            error: {
              code: 'NOT_FOUND' as const,
              message: 'Canonical issue not found.',
            },
          };
        }

        const profileCondition = UUID_RE.test(input.userId)
          ? or(
              eq(userProfiles.id, input.userId),
              eq(userProfiles.cognitoSub, input.userId),
            )
          : eq(userProfiles.cognitoSub, input.userId);

        const [existingProfile] = await tx
          .select({
            id: userProfiles.id,
            displayName: userProfiles.displayName,
            hideNamePublicly: userProfiles.hideNamePublicly,
          })
          .from(userProfiles)
          .where(profileCondition)
          .limit(1);

        const isModerator = input.groups.includes('moderators');
        let isAuthor = false;
        let isConfirmer = false;

        if (existingProfile) {
          const [authorRows, confirmRows] = await Promise.all([
            tx
              .select({ id: reports.id })
              .from(reports)
              .where(
                and(
                  eq(reports.reporterId, existingProfile.id),
                  eq(reports.canonicalIssueId, issue.id),
                ),
              )
              .limit(1),
            tx
              .select({ id: issueConfirmations.id })
              .from(issueConfirmations)
              .where(
                and(
                  eq(issueConfirmations.userId, existingProfile.id),
                  eq(issueConfirmations.canonicalIssueId, issue.id),
                ),
              )
              .limit(1),
          ]);
          isAuthor = authorRows.length > 0;
          isConfirmer = confirmRows.length > 0;
        }

        if (!isModerator && !isAuthor && !isConfirmer) {
          return {
            ok: false as const,
            error: {
              code: 'FORBIDDEN' as const,
              message:
                'Only report authors, confirmers, or moderators can reopen a resolved issue.',
            },
          };
        }

        if (issue.workflowStatus !== 'resolved') {
          return {
            ok: false as const,
            error: {
              code: 'CONFLICT' as const,
              message: 'Only resolved issues can be reopened.',
            },
          };
        }

        const currentVersion = parseDbNumber(issue.version, 1);
        if (currentVersion !== input.expectedVersion) {
          return {
            ok: false as const,
            error: {
              code: 'CONFLICT' as const,
              message:
                'Issue version changed concurrently. Refresh and try again.',
            },
          };
        }

        const nextVersion = currentVersion + 1;
        const locked = await tx
          .update(canonicalIssues)
          .set({
            workflowStatus: 'reopened',
            open311Status: 'open',
            resolutionNote: null,
            version: nextVersion,
            updatedAt: now,
          })
          .where(
            and(
              eq(canonicalIssues.id, issue.id),
              eq(canonicalIssues.version, input.expectedVersion),
              eq(canonicalIssues.workflowStatus, 'resolved'),
            ),
          )
          .returning({ id: canonicalIssues.id });

        if (locked.length === 0) {
          return {
            ok: false as const,
            error: {
              code: 'CONFLICT' as const,
              message:
                'Issue was updated concurrently. Refresh and try again.',
            },
          };
        }

        // Ensure user_profiles row exists for a brand-new Cognito moderator (FK safety)
        let actorProfileId: string;
        let actorDisplayName: string;
        let actorHideNamePublicly: boolean;

        if (existingProfile) {
          actorProfileId = existingProfile.id;
          actorDisplayName = existingProfile.displayName;
          actorHideNamePublicly = existingProfile.hideNamePublicly;
        } else {
          const [upserted] = await tx
            .insert(userProfiles)
            .values({
              cognitoSub: input.userId,
              displayName: input.displayName.trim() || 'Resident',
              email: `${input.userId}@cognito.civiclens.invalid`,
              role: input.role,
              hideNamePublicly: false,
              isSeedPersona: false,
              createdAt: now,
              updatedAt: now,
            })
            .onConflictDoUpdate({
              target: userProfiles.cognitoSub,
              set: { updatedAt: now },
            })
            .returning({
              id: userProfiles.id,
              displayName: userProfiles.displayName,
              hideNamePublicly: userProfiles.hideNamePublicly,
            });
          actorProfileId = upserted.id;
          actorDisplayName = upserted.displayName;
          actorHideNamePublicly = upserted.hideNamePublicly;
        }

        let attachedEvidenceId: string | null = null;
        let rawEvidenceUuid: string | null = null;
        if (photoKey) {
          rawEvidenceUuid = crypto.randomUUID();
          attachedEvidenceId = `ev-reopen-${rawEvidenceUuid.slice(0, 8)}`;
          await tx.insert(evidenceItems).values({
            id: rawEvidenceUuid,
            publicKey: attachedEvidenceId,
            reportId: null,
            canonicalIssueId: issue.id,
            reporterId: actorProfileId,
            mediaType: 'photo',
            language: 'en',
            originalText: trimmedNote,
            normalizedTextEn: trimmedNote,
            s3Key: photoKey,
            publicAssetPath: null,
            transcriptText: null,
            embedding: null,
            embeddingModel: 'embedding-unavailable',
            hideNamePublicly: actorHideNamePublicly,
            isOriginalEvidence: false,
            createdAt: now,
          });
        }

        const evidenceRows = await tx
          .select({ reporterId: evidenceItems.reporterId })
          .from(evidenceItems)
          .where(eq(evidenceItems.canonicalIssueId, issue.id));

        const metrics = recomputeMetricsFromRows({
          severity: parseDbNumber(issue.severity, 3),
          evidenceRows,
          confirmCount: parseDbNumber(issue.confirmCount, 0),
        });

        await tx
          .update(canonicalIssues)
          .set({
            evidenceCount: metrics.evidenceCount,
            confirmCount: metrics.confirmCount,
            uniqueReporters: metrics.uniqueReporters,
            corroborationScore: metrics.corroborationScore,
            priorityIndex: metrics.priorityIndex,
            updatedAt: now,
          })
          .where(eq(canonicalIssues.id, issue.id));

        const timelineEventId = crypto.randomUUID();
        await tx.insert(issueTimelineEvents).values({
          id: timelineEventId,
          canonicalIssueId: issue.id,
          eventType: 'issue_reopened',
          visibility: 'public',
          actorUserId: actorProfileId,
          actorLabel: actorDisplayName,
          hideActorName: actorHideNamePublicly,
          summary:
            'Resident reported the issue is not resolved and reopened it for review.',
          originalText: trimmedNote,
          normalizedTextEn: null,
          language: 'en',
          payloadJson: rawEvidenceUuid ? { evidenceItemId: rawEvidenceUuid } : {},
          statusFrom: 'resolved',
          statusTo: 'reopened',
          statusNotes: trimmedNote,
          createdAt: now,
        });

        const data: ReopenIssueResponse = ReopenIssueResponseSchema.parse({
          issueId: issue.publicKey,
          workflowStatus: 'reopened',
          open311Status: 'open',
          version: nextVersion,
          evidenceCount: metrics.evidenceCount,
          confirmCount: metrics.confirmCount,
          uniqueReporters: metrics.uniqueReporters,
          corroborationScore: metrics.corroborationScore,
          priorityIndex: metrics.priorityIndex,
          attachedEvidenceId,
          timelineEventId,
          updatedAtIso: now.toISOString(),
        });
        return { ok: true as const, data };
      });
    },
  };
}

export function createPostgresProfileOps(): Pick<
  AuthPort,
  'getUserProfile' | 'updateHideNamePublicly'
> {
  return {
    async getUserProfile(userId: string) {
      const db = await createDbAsync();
      const condition = UUID_RE.test(userId)
        ? or(eq(userProfiles.id, userId), eq(userProfiles.cognitoSub, userId))
        : eq(userProfiles.cognitoSub, userId);

      const [row] = await db
        .select({
          id: userProfiles.id,
          displayName: userProfiles.displayName,
          role: userProfiles.role,
          hideNamePublicly: userProfiles.hideNamePublicly,
        })
        .from(userProfiles)
        .where(condition)
        .limit(1);

      if (!row) {
        return { ok: true, data: null };
      }

      return {
        ok: true,
        data: {
          userId: row.id,
          displayName: row.displayName,
          role: row.role,
          hideNamePublicly: row.hideNamePublicly,
        },
      };
    },

    async updateHideNamePublicly(userId, hideNamePublicly, defaults) {
      const db = await getPgDb();
      const now = new Date();

      if (UUID_RE.test(userId)) {
        const [updated] = await db
          .update(userProfiles)
          .set({ hideNamePublicly, updatedAt: now })
          .where(eq(userProfiles.id, userId))
          .returning({
            id: userProfiles.id,
            hideNamePublicly: userProfiles.hideNamePublicly,
          });

        if (updated) {
          return {
            ok: true,
            data: {
              userId: updated.id,
              hideNamePublicly: updated.hideNamePublicly,
            },
          };
        }
      }

      const [upserted] = await db
        .insert(userProfiles)
        .values({
          cognitoSub: userId,
          displayName: defaults?.displayName?.trim() || 'Resident',
          email: `${userId}@cognito.civiclens.invalid`,
          role: defaults?.role ?? 'residents',
          hideNamePublicly,
          isSeedPersona: false,
          createdAt: now,
          updatedAt: now,
        })
        .onConflictDoUpdate({
          target: userProfiles.cognitoSub,
          set: {
            hideNamePublicly,
            updatedAt: now,
          },
        })
        .returning({
          id: userProfiles.id,
          hideNamePublicly: userProfiles.hideNamePublicly,
        });

      return {
        ok: true,
        data: {
          userId: upserted.id,
          hideNamePublicly: upserted.hideNamePublicly,
        },
      };
    },
  };
}

const SAFE_SEED_ASSET_RE = /^\/seed-evidence\/[a-zA-Z0-9_-]+\.svg$/;

function sanitizePreviewAssetPath(
  value: string | null | undefined,
): string | null {
  if (!value || !SAFE_SEED_ASSET_RE.test(value)) {
    return null;
  }
  return value;
}

function parseDbNumber(value: unknown, fallback = 0): number {
  if (typeof value === 'number' && Number.isFinite(value)) {
    return value;
  }
  if (typeof value === 'string' && value.trim().length > 0) {
    const parsed = Number(value);
    if (Number.isFinite(parsed)) {
      return parsed;
    }
  }
  return fallback;
}

function parseDbTimestampIso(value: unknown): string {
  if (value instanceof Date && Number.isFinite(value.getTime())) {
    return value.toISOString();
  }
  if (typeof value === 'string' && value.trim().length > 0) {
    const raw = value.trim();
    const normalized = raw.includes('T')
      ? raw
      : `${raw.replace(' ', 'T')}${raw.endsWith('Z') ? '' : 'Z'}`;
    const parsed = new Date(normalized);
    if (Number.isFinite(parsed.getTime())) {
      return parsed.toISOString();
    }
  }
  return new Date(0).toISOString();
}

function serializeVectorLiteral(vector: unknown): string | null {
  if (!isValidEmbeddingVector(vector)) {
    return null;
  }
  return JSON.stringify(vector);
}

interface SpatialCandidateRowMeta {
  id: string;
  publicKey: string;
  category: 'pothole' | 'garbage' | 'water_leakage' | 'streetlight' | 'drainage';
  workflowStatus:
    | 'reported'
    | 'in_progress'
    | 'needs_review'
    | 'reopened'
    | 'resolved'
    | 'merged'
    | 'rejected';
  severity: number;
  wardZone: string;
  jurisdiction:
    | 'MCD'
    | 'PWD'
    | 'DJB'
    | 'NDMC'
    | 'DDA'
    | 'Noida Authority'
    | 'GMDA';
  confirmCount: number;
  version: number;
}

interface ScoredPostgresCandidate {
  preview: DuplicateCandidatePreview;
  meta: SpatialCandidateRowMeta;
  isBorderlineQueue: boolean;
}

interface PostgresCandidateScoringResult {
  routingBand: DuplicateConfidenceTier;
  topCandidates: ScoredPostgresCandidate[];
  borderlineCandidates: ScoredPostgresCandidate[];
  allScored: ScoredPostgresCandidate[];
  activeModelId: string;
  vectorCheckAvailable: boolean;
}

async function querySpatialCandidates(
  executor: Pick<AnyCivicPgDb, 'execute'>,
  input: CheckDuplicatesRequest & {
    queryEmbedding: { vector: number[]; modelId: string } | null;
    now?: Date;
  },
): Promise<PostgresCandidateScoringResult> {
  const now = input.now ?? new Date();
  const nowIso = now.toISOString();
  const vectorLiteral = input.queryEmbedding
    ? serializeVectorLiteral(input.queryEmbedding.vector)
    : null;
  const hasValidVector = vectorLiteral !== null;
  const activeModelId = hasValidVector
    ? input.queryEmbedding!.modelId
    : 'embedding-unavailable';

  // Explicit ::vector and ::geography casts for dual RDS Data API + node-postgres safety.
  const vectorSimilarityExpr = hasValidVector
    ? sql`CASE
            WHEN ci.embedding IS NOT NULL
              AND ci.embedding_model = ${activeModelId}
            THEN GREATEST(0, LEAST(1, 1 - (ci.embedding <=> ${vectorLiteral}::vector)))
            ELSE NULL
          END AS vector_similarity`
    : sql`NULL::double precision AS vector_similarity`;

  const rawResult = await executor.execute(sql`
    WITH spatial_candidates AS (
      SELECT
        ci.id,
        ci.public_key,
        ci.title,
        ci.summary_en,
        ci.language,
        ci.category,
        ci.open311_status,
        ci.workflow_status,
        ci.severity,
        ci.ward_zone,
        ci.area_label,
        ci.jurisdiction,
        ci.lat,
        ci.lng,
        ci.embedding_model,
        ci.evidence_count,
        ci.confirm_count,
        ci.version,
        ci.updated_at,
        ST_Distance(
          ci.location,
          ST_SetSRID(ST_MakePoint(${input.lng}, ${input.lat}), 4326)::geography
        ) AS geo_distance_meters,
        ${vectorSimilarityExpr},
        (
          SELECT ei.public_asset_path
          FROM evidence_items ei
          WHERE ei.canonical_issue_id = ci.id
            AND ei.public_asset_path IS NOT NULL
          ORDER BY ei.created_at ASC
          LIMIT 1
        ) AS preview_asset_path
      FROM canonical_issues ci
      WHERE ci.workflow_status NOT IN ('merged', 'rejected')
        AND (
          ci.workflow_status <> 'resolved'
          OR ci.updated_at >= (${nowIso}::timestamptz - interval '7 days')
        )
        AND ST_DWithin(
          ci.location,
          ST_SetSRID(ST_MakePoint(${input.lng}, ${input.lat}), 4326)::geography,
          ${MAX_SEARCH_RADIUS_METERS}
        )
      ORDER BY geo_distance_meters ASC
      LIMIT 25
    )
    SELECT * FROM spatial_candidates
  `);

  const rawRows = Array.isArray(rawResult)
    ? (rawResult as Array<Record<string, unknown>>)
    : ((rawResult as { rows?: Array<Record<string, unknown>> }).rows ?? []);

  const scored: ScoredPostgresCandidate[] = [];

  for (const row of rawRows) {
    const candidateCategory = String(row.category) as SpatialCandidateRowMeta['category'];
    const workflowStatus = String(
      row.workflow_status,
    ) as SpatialCandidateRowMeta['workflowStatus'];
    const geoDistanceMeters = parseDbNumber(row.geo_distance_meters, 0);
    const effectiveRadius = effectiveSearchRadiusMeters(
      input.category,
      candidateCategory,
    );
    if (geoDistanceMeters > effectiveRadius) {
      continue;
    }

    const rawVectorSim =
      row.vector_similarity === null || row.vector_similarity === undefined
        ? null
        : parseDbNumber(row.vector_similarity, Number.NaN);
    const rowEmbeddingModel = String(row.embedding_model ?? 'embedding-unavailable');
    const vectorMatchesModel = Boolean(
      hasValidVector &&
        rowEmbeddingModel === activeModelId &&
        rawVectorSim !== null &&
        Number.isFinite(rawVectorSim),
    );
    const updatedAtIso = parseDbTimestampIso(row.updated_at);

    const score = computeHybridDuplicateScore({
      queryCategory: input.category,
      candidateCategory,
      geoDistanceMeters,
      vectorSimilarity: vectorMatchesModel ? rawVectorSim : null,
      vectorMatchesModel,
      updatedAtIso,
      now,
    });

    const routing = routeDuplicateMatch({
      combinedScore: score.combinedScore,
      categoryMatch: score.categoryMatch,
      geoDistanceMeters,
      queryCategory: input.category,
      candidateWorkflowStatus: workflowStatus,
      vectorMatchesModel,
    });

    const factors = buildDuplicateFactorChips({
      categoryMatch: score.categoryMatch,
      geoDistanceMeters,
      vectorSimilarity: score.vectorScore,
      vectorExcluded: score.vectorExcluded,
      workflowStatus,
    });

    const jurisdiction = String(
      row.jurisdiction,
    ) as SpatialCandidateRowMeta['jurisdiction'];
    const severity = Math.min(5, Math.max(1, Math.trunc(parseDbNumber(row.severity, 3))));
    const wardZone = String(row.ward_zone ?? 'Delhi NCR');
    const confirmCount = Math.max(0, Math.trunc(parseDbNumber(row.confirm_count, 0)));
    const evidenceCount = Math.max(0, Math.trunc(parseDbNumber(row.evidence_count, 0)));
    const version = Math.max(1, Math.trunc(parseDbNumber(row.version, 1)));
    const id = String(row.id);
    const publicKey = String(row.public_key);

    const preview = DuplicateCandidatePreviewSchema.parse({
      canonicalIssueId: id,
      publicKey,
      title: String(row.title),
      category: candidateCategory,
      workflowStatus,
      open311Status: String(row.open311_status) as 'open' | 'closed',
      severity,
      wardZone,
      areaLabel: String(row.area_label ?? wardZone),
      jurisdiction,
      evidenceCount,
      confirmCount,
      previewAssetPath: sanitizePreviewAssetPath(
        typeof row.preview_asset_path === 'string' ? row.preview_asset_path : null,
      ),
      geoDistanceMeters: Number(geoDistanceMeters.toFixed(1)),
      vectorSimilarity: score.vectorScore,
      combinedScore: score.combinedScore,
      categoryMatch: score.categoryMatch,
      confidenceTier: routing.confidenceTier,
      embeddingModel: rowEmbeddingModel,
      vectorExcluded: score.vectorExcluded,
      downgradedFromAutoLink: routing.downgradedFromAutoLink,
      factors,
      updatedAtIso,
    });

    scored.push({
      preview,
      meta: {
        id,
        publicKey,
        category: candidateCategory,
        workflowStatus,
        severity,
        wardZone,
        jurisdiction,
        confirmCount,
        version,
      },
      isBorderlineQueue:
        routing.isBorderlineQueue &&
        score.combinedScore >= BORDERLINE_FLOOR_SCORE,
    });
  }

  scored.sort((a, b) => {
    if (b.preview.combinedScore !== a.preview.combinedScore) {
      return b.preview.combinedScore - a.preview.combinedScore;
    }
    return a.preview.geoDistanceMeters - b.preview.geoDistanceMeters;
  });

  const autoLinkMatches = scored.filter(
    (item) => item.preview.confidenceTier === 'auto_link',
  );
  const confirmMatches = scored.filter(
    (item) => item.preview.confidenceTier === 'confirm_prompt',
  );
  const borderlineCandidates = scored.filter((item) => item.isBorderlineQueue);

  let routingBand: DuplicateConfidenceTier = 'new_issue';
  let topCandidates: ScoredPostgresCandidate[] = [];

  if (autoLinkMatches.length > 0) {
    routingBand = 'auto_link';
    const primary = autoLinkMatches[0];
    topCandidates = [
      primary,
      ...scored.filter(
        (item) =>
          item.preview.canonicalIssueId !== primary.preview.canonicalIssueId &&
          (item.preview.confidenceTier === 'auto_link' ||
            item.preview.confidenceTier === 'confirm_prompt'),
      ),
    ].slice(0, MAX_DUPLICATE_PROMPT_CANDIDATES);
  } else if (confirmMatches.length > 0) {
    routingBand = 'confirm_prompt';
    topCandidates = confirmMatches.slice(0, MAX_DUPLICATE_PROMPT_CANDIDATES);
  }

  return {
    routingBand,
    topCandidates,
    borderlineCandidates,
    allScored: scored,
    activeModelId,
    vectorCheckAvailable: hasValidVector,
  };
}

/**
 * Transactional Drizzle PostgreSQL ReportRepository (DATA_SOURCE=aws).
 * Uses longitude-first geographyPoint4326({ lng, lat }), explicit ::vector
 * and ::geography casts for RDS Data API safety, and leaves
 * ai_inferences.overrideByUserId null for Phase 9 moderators (D-12).
 */
export function createPostgresReportRepository(): ReportRepository {
  return {
    async submitDraft() {
      return {
        ok: false,
        error: {
          code: 'VALIDATION_ERROR',
          message:
            'Authenticated reporter identity is required; use submitReport().',
        },
      };
    },

    async listMyReports() {
      return {
        ok: false,
        error: {
          code: 'NOT_IMPLEMENTED',
          ownerPhase: 4,
          message:
            'Resident report listings use issues.getResidentDashboardData().',
        },
      };
    },

    async findDuplicateCandidates(input) {
      const db = await getPgDb();
      const scored = await querySpatialCandidates(db, {
        normalizedTitleEn: input.normalizedTitleEn,
        normalizedSummaryEn: input.normalizedSummaryEn,
        category: input.category,
        lat: input.lat,
        lng: input.lng,
        queryEmbedding: input.queryEmbedding,
        now: input.now,
      });

      const response: CheckDuplicatesResponse =
        CheckDuplicatesResponseSchema.parse({
          routingBand: scored.routingBand,
          candidates: scored.topCandidates.map((item) => item.preview),
          embeddingModel: scored.activeModelId,
          mode: input.aiMode,
          vectorCheckAvailable: scored.vectorCheckAvailable,
          borderlineCount: scored.borderlineCandidates.length,
          scorerVersion: DUPLICATE_SCORER_VERSION,
        });

      return { ok: true, data: response };
    },

    async submitReport(input) {
      const {
        reporterUserId,
        reporterDisplayName,
        reporterRole,
        queryEmbedding: inputQueryEmbedding,
        documentEmbedding: inputDocumentEmbedding,
        aiMode: inputAiMode,
        now: inputNow,
        ...payload
      } = input;

      const parsed = SubmitReportRequestSchema.safeParse(payload);
      if (!parsed.success) {
        return {
          ok: false,
          error: {
            code: 'VALIDATION_ERROR',
            message:
              parsed.error.issues[0]?.message ??
              'Invalid report submission payload.',
          },
        };
      }

      const data = parsed.data;
      const db = await getPgDb();
      const now = inputNow ?? new Date();
      const location = inferWardAndJurisdiction(
        data.lat,
        data.lng,
        data.suggestedAgency,
      );

      const docVectorLiteral = inputDocumentEmbedding
        ? serializeVectorLiteral(inputDocumentEmbedding.vector)
        : null;
      const docEmbeddingValue = docVectorLiteral
        ? sql`${docVectorLiteral}::vector`
        : null;
      const docEmbeddingModel = docVectorLiteral
        ? inputDocumentEmbedding!.modelId
        : 'embedding-unavailable';

      const queryEmbedding =
        inputQueryEmbedding !== undefined
          ? inputQueryEmbedding
          : docVectorLiteral
            ? inputDocumentEmbedding!
            : null;
      const effectiveAiMode: 'live_aws' | 'demo_fallback' =
        inputAiMode ?? data.provenance?.mode ?? 'live_aws';
      const duplicateDecision = data.duplicateDecision ?? 'auto_check';
      const hasAiMetadata = Boolean(data.provenance || data.extraction);
      const rawText =
        data.originalText || data.editedTranscript || data.normalizedSummaryEn;
      const mediaType = data.photoKey
        ? 'photo'
        : data.audioKey
          ? 'audio'
          : 'text';
      const point = { lng: data.lng, lat: data.lat };

      return db.transaction(async (tx) => {
        const profileCondition = UUID_RE.test(reporterUserId)
          ? or(
              eq(userProfiles.id, reporterUserId),
              eq(userProfiles.cognitoSub, reporterUserId),
            )
          : eq(userProfiles.cognitoSub, reporterUserId);

        const [existingProfile] = await tx
          .select({
            id: userProfiles.id,
            displayName: userProfiles.displayName,
          })
          .from(userProfiles)
          .where(profileCondition)
          .limit(1);

        let profileId: string;
        let displayName: string;

        if (existingProfile) {
          profileId = existingProfile.id;
          displayName = existingProfile.displayName;
        } else {
          const [upserted] = await tx
            .insert(userProfiles)
            .values({
              cognitoSub: reporterUserId,
              displayName: reporterDisplayName.trim() || 'Resident',
              email: `${reporterUserId}@cognito.civiclens.invalid`,
              role: reporterRole,
              hideNamePublicly: data.hideNamePublicly,
              isSeedPersona: false,
              createdAt: now,
              updatedAt: now,
            })
            .onConflictDoUpdate({
              target: userProfiles.cognitoSub,
              set: { updatedAt: now },
            })
            .returning({
              id: userProfiles.id,
              displayName: userProfiles.displayName,
            });
          profileId = upserted.id;
          displayName = upserted.displayName;
        }

        const persistIntakeInference = async (
          reportId: string,
          canonicalIssueId: string,
        ): Promise<string | null> => {
          if (!hasAiMetadata) {
            return null;
          }
          const inferenceId = crypto.randomUUID();
          await tx.insert(aiInferences).values({
            id: inferenceId,
            reportId,
            canonicalIssueId,
            taskType: 'report_intake_extract',
            modelId: data.provenance?.modelId ?? 'amazon.nova-lite-v1:0',
            promptVersion: data.provenance?.promptVersion ?? PROMPT_VERSION,
            mode: data.provenance?.mode ?? 'live_aws',
            confidence:
              data.provenance?.confidence ?? data.extraction?.confidence ?? 0.8,
            factorsJson: {
              factors: data.provenance?.factors ?? data.extraction?.factors ?? [],
              humanEditedFields: data.humanEditedFields,
            },
            outputJson: (data.extraction ?? {
              normalizedTitleEn: data.normalizedTitleEn,
              normalizedSummaryEn: data.normalizedSummaryEn,
              category: data.category,
              severity: data.severity,
              suggestedAgency: location.jurisdiction,
              originalLanguage: data.originalLanguage,
            }) as Record<string, unknown>,
            overrideByUserId: null,
            overrideNote: null,
            createdAt: now,
          });
          return inferenceId;
        };

        const scored = await querySpatialCandidates(tx, {
          normalizedTitleEn: data.normalizedTitleEn,
          normalizedSummaryEn: data.normalizedSummaryEn,
          category: data.category,
          lat: data.lat,
          lng: data.lng,
          queryEmbedding,
          now,
        });

        // Branch A: Explicit resident confirm & attach to existing canonical issue
        if (duplicateDecision === 'attach_existing') {
          const targetId = data.targetCanonicalIssueId;
          if (!targetId) {
            return {
              ok: false as const,
              error: {
                code: 'VALIDATION_ERROR' as const,
                message:
                  'targetCanonicalIssueId is required when duplicateDecision is attach_existing.',
              },
            };
          }

          const [target] = await tx
            .select({
              id: canonicalIssues.id,
              publicKey: canonicalIssues.publicKey,
              category: canonicalIssues.category,
              workflowStatus: canonicalIssues.workflowStatus,
              severity: canonicalIssues.severity,
              jurisdiction: canonicalIssues.jurisdiction,
              wardZone: canonicalIssues.wardZone,
              lat: canonicalIssues.lat,
              lng: canonicalIssues.lng,
              confirmCount: canonicalIssues.confirmCount,
              version: canonicalIssues.version,
              updatedAt: canonicalIssues.updatedAt,
            })
            .from(canonicalIssues)
            .where(eq(canonicalIssues.id, targetId))
            .limit(1);

          if (!target) {
            return {
              ok: false as const,
              error: {
                code: 'NOT_FOUND' as const,
                message: 'Target canonical issue not found.',
              },
            };
          }
          if (
            target.workflowStatus === 'merged' ||
            target.workflowStatus === 'rejected'
          ) {
            return {
              ok: false as const,
              error: {
                code: 'CONFLICT' as const,
                message:
                  'Cannot attach evidence to a merged or rejected canonical issue.',
              },
            };
          }

          const reportId = crypto.randomUUID();
          const evidenceItemId = crypto.randomUUID();
          const duplicateCandidateId = crypto.randomUUID();

          await tx.insert(reports).values({
            id: reportId,
            reporterId: profileId,
            canonicalIssueId: target.id,
            rawText,
            normalizedTitleEn: data.normalizedTitleEn,
            normalizedSummaryEn: data.normalizedSummaryEn,
            language: data.originalLanguage,
            category: data.category,
            severity: data.severity,
            location: point,
            lat: data.lat,
            lng: data.lng,
            hideNamePublicly: data.hideNamePublicly,
            status: 'reported',
            internalNote: null,
            createdAt: now,
          });

          await tx.insert(evidenceItems).values({
            id: evidenceItemId,
            publicKey: `usr-ev-${evidenceItemId.slice(0, 8)}`,
            reportId,
            canonicalIssueId: target.id,
            reporterId: profileId,
            mediaType,
            language: data.originalLanguage,
            originalText:
              data.originalText || data.editedTranscript || data.normalizedTitleEn,
            normalizedTextEn: data.normalizedSummaryEn,
            s3Key: data.photoKey ?? data.audioKey ?? null,
            publicAssetPath: null,
            transcriptText: data.editedTranscript ?? null,
            embedding: docEmbeddingValue,
            embeddingModel: docEmbeddingModel,
            hideNamePublicly: data.hideNamePublicly,
            isOriginalEvidence: false,
            createdAt: now,
          });

          // Delta-safe idempotent confirmation (never overwrites seeded confirmCount with COUNT(*))
          const insertedConfirm = await tx
            .insert(issueConfirmations)
            .values({
              userId: profileId,
              canonicalIssueId: target.id,
              createdAt: now,
            })
            .onConflictDoNothing({
              target: [
                issueConfirmations.userId,
                issueConfirmations.canonicalIssueId,
              ],
            })
            .returning({ id: issueConfirmations.id });
          const didAddConfirmation = insertedConfirm.length > 0;

          const targetEvidenceRows = await tx
            .select({ reporterId: evidenceItems.reporterId })
            .from(evidenceItems)
            .where(eq(evidenceItems.canonicalIssueId, target.id));

          const metrics = recomputeMetricsFromRows({
            severity: target.severity,
            evidenceRows: targetEvidenceRows,
            confirmCount:
              parseDbNumber(target.confirmCount, 0) +
              (didAddConfirmation ? 1 : 0),
          });
          const nextVersion = parseDbNumber(target.version, 1) + 1;

          await tx
            .update(canonicalIssues)
            .set({
              evidenceCount: metrics.evidenceCount,
              confirmCount: metrics.confirmCount,
              uniqueReporters: metrics.uniqueReporters,
              corroborationScore: metrics.corroborationScore,
              priorityIndex: metrics.priorityIndex,
              version: nextVersion,
              updatedAt: now,
            })
            .where(eq(canonicalIssues.id, target.id));

          const matched = scored.allScored.find(
            (item) => item.meta.id === target.id,
          )?.preview;
          const dist =
            matched?.geoDistanceMeters ??
            Number(
              haversineDistanceMeters(
                data.lat,
                data.lng,
                parseDbNumber(target.lat, data.lat),
                parseDbNumber(target.lng, data.lng),
              ).toFixed(1),
            );
          const fallbackScore = matched
            ? null
            : computeHybridDuplicateScore({
                queryCategory: data.category,
                candidateCategory: target.category,
                geoDistanceMeters: dist,
                vectorSimilarity: null,
                vectorMatchesModel: false,
                updatedAtIso: parseDbTimestampIso(target.updatedAt),
                now,
              });

          await tx.insert(duplicateCandidates).values({
            id: duplicateCandidateId,
            sourceReportId: reportId,
            sourceIssueId: null,
            candidateIssueId: target.id,
            geoDistanceMeters: dist,
            vectorSimilarity: matched?.vectorSimilarity ?? 0,
            categoryMatch:
              matched?.categoryMatch ??
              fallbackScore?.categoryMatch ??
              data.category === target.category,
            combinedScore:
              matched?.combinedScore ?? fallbackScore?.combinedScore ?? 0,
            confidenceTier: matched?.confidenceTier ?? 'confirm_prompt',
            embeddingModel: scored.activeModelId,
            residentDecision: 'confirmed_attached',
            moderatorDecision: 'pending',
            rationaleJson: {
              didAddConfirmation,
              vectorExcluded: matched?.vectorExcluded ?? true,
              factors: matched?.factors ?? [],
              scorerVersion: DUPLICATE_SCORER_VERSION,
            },
            createdAt: now,
            resolvedAt: now,
          });

          const intakeInferenceId = await persistIntakeInference(
            reportId,
            target.id,
          );

          await tx.insert(issueTimelineEvents).values({
            canonicalIssueId: target.id,
            eventType: 'evidence_added',
            visibility: 'public',
            actorUserId: profileId,
            actorLabel: displayName,
            hideActorName: data.hideNamePublicly,
            summary: didAddConfirmation
              ? 'Resident confirmed this issue and attached supporting evidence.'
              : 'Resident attached additional supporting evidence.',
            originalText: data.originalText || data.editedTranscript || null,
            normalizedTextEn: data.normalizedSummaryEn,
            language: data.originalLanguage,
            payloadJson: {
              reportId,
              evidenceItemId,
              duplicateCandidateId,
              didAddConfirmation,
              aiInferenceId: intakeInferenceId,
              jobId: data.jobId ?? null,
            },
            statusFrom: target.workflowStatus,
            statusTo: target.workflowStatus,
            statusNotes: null,
            createdAt: now,
          });

          return {
            ok: true as const,
            data: SubmitReportResultSchema.parse({
              reportId,
              canonicalIssueId: target.id,
              canonicalPublicKey: target.publicKey,
              evidenceItemId,
              aiInferenceId: intakeInferenceId,
              normalizedTitleEn: data.normalizedTitleEn,
              normalizedSummaryEn: data.normalizedSummaryEn,
              category: data.category,
              severity: data.severity,
              jurisdiction: target.jurisdiction,
              wardZone: target.wardZone,
              lat: data.lat,
              lng: data.lng,
              status: 'reported',
              createdAtIso: now.toISOString(),
              wasAutoLinked: false,
              attachedToExisting: true,
              linkedCanonicalIssueId: target.id,
              linkedCanonicalPublicKey: target.publicKey,
              duplicateConfidenceTier:
                matched?.confidenceTier ?? 'confirm_prompt',
              duplicateMatchScore:
                matched?.combinedScore ?? fallbackScore?.combinedScore ?? 0,
              didAddConfirmation,
              canonicalVersion: nextVersion,
              duplicateCandidateId,
            }),
          };
        }

        // Branch B: High-confidence auto_link on auto_check
        if (
          duplicateDecision === 'auto_check' &&
          scored.routingBand === 'auto_link' &&
          scored.topCandidates.length > 0
        ) {
          const top = scored.topCandidates[0];
          const target = top.meta;
          const previousVersion = target.version;
          const nextVersion = previousVersion + 1;
          const reportId = crypto.randomUUID();
          const evidenceItemId = crypto.randomUUID();
          const duplicateCandidateId = crypto.randomUUID();
          const duplicateMatchInferenceId = crypto.randomUUID();

          await tx.insert(reports).values({
            id: reportId,
            reporterId: profileId,
            canonicalIssueId: target.id,
            rawText,
            normalizedTitleEn: data.normalizedTitleEn,
            normalizedSummaryEn: data.normalizedSummaryEn,
            language: data.originalLanguage,
            category: data.category,
            severity: data.severity,
            location: point,
            lat: data.lat,
            lng: data.lng,
            hideNamePublicly: data.hideNamePublicly,
            status: 'reported',
            internalNote: null,
            createdAt: now,
          });

          await tx.insert(evidenceItems).values({
            id: evidenceItemId,
            publicKey: `usr-ev-${evidenceItemId.slice(0, 8)}`,
            reportId,
            canonicalIssueId: target.id,
            reporterId: profileId,
            mediaType,
            language: data.originalLanguage,
            originalText:
              data.originalText || data.editedTranscript || data.normalizedTitleEn,
            normalizedTextEn: data.normalizedSummaryEn,
            s3Key: data.photoKey ?? data.audioKey ?? null,
            publicAssetPath: null,
            transcriptText: data.editedTranscript ?? null,
            embedding: docEmbeddingValue,
            embeddingModel: docEmbeddingModel,
            hideNamePublicly: data.hideNamePublicly,
            isOriginalEvidence: false,
            createdAt: now,
          });

          const targetEvidenceRows = await tx
            .select({ reporterId: evidenceItems.reporterId })
            .from(evidenceItems)
            .where(eq(evidenceItems.canonicalIssueId, target.id));

          const metrics = recomputeMetricsFromRows({
            severity: target.severity,
            evidenceRows: targetEvidenceRows,
            confirmCount: target.confirmCount,
          });

          await tx
            .update(canonicalIssues)
            .set({
              evidenceCount: metrics.evidenceCount,
              confirmCount: metrics.confirmCount,
              uniqueReporters: metrics.uniqueReporters,
              corroborationScore: metrics.corroborationScore,
              priorityIndex: metrics.priorityIndex,
              version: nextVersion,
              updatedAt: now,
            })
            .where(eq(canonicalIssues.id, target.id));

          await tx.insert(duplicateCandidates).values({
            id: duplicateCandidateId,
            sourceReportId: reportId,
            sourceIssueId: null,
            candidateIssueId: target.id,
            geoDistanceMeters: top.preview.geoDistanceMeters,
            vectorSimilarity: top.preview.vectorSimilarity ?? 0,
            categoryMatch: top.preview.categoryMatch,
            combinedScore: top.preview.combinedScore,
            confidenceTier: 'auto_link',
            embeddingModel: scored.activeModelId,
            residentDecision: 'auto_linked',
            moderatorDecision: 'pending',
            rationaleJson: {
              factors: top.preview.factors,
              vectorExcluded: top.preview.vectorExcluded,
              didAddConfirmation: false,
              previousVersion,
              scorerVersion: DUPLICATE_SCORER_VERSION,
            },
            createdAt: now,
            resolvedAt: null,
          });

          const intakeInferenceId = await persistIntakeInference(
            reportId,
            target.id,
          );

          await tx.insert(aiInferences).values({
            id: duplicateMatchInferenceId,
            reportId,
            canonicalIssueId: target.id,
            taskType: 'duplicate_match',
            modelId: scored.activeModelId,
            promptVersion: DUPLICATE_SCORER_VERSION,
            mode: effectiveAiMode,
            confidence: top.preview.combinedScore,
            factorsJson: {
              factors: top.preview.factors,
              geoDistanceMeters: top.preview.geoDistanceMeters,
              vectorSimilarity: top.preview.vectorSimilarity,
              vectorExcluded: top.preview.vectorExcluded,
              categoryMatch: top.preview.categoryMatch,
              candidatePublicKey: target.publicKey,
              scorerVersion: DUPLICATE_SCORER_VERSION,
            },
            outputJson: {
              confidenceTier: 'auto_link',
              combinedScore: top.preview.combinedScore,
              linkedCanonicalIssueId: target.id,
              linkedCanonicalPublicKey: target.publicKey,
            },
            overrideByUserId: null,
            overrideNote: null,
            createdAt: now,
          });

          await tx.insert(issueTimelineEvents).values({
            canonicalIssueId: target.id,
            eventType: 'ai_auto_linked',
            visibility: 'public',
            actorUserId: profileId,
            actorLabel: displayName,
            hideActorName: data.hideNamePublicly,
            summary: `AI auto-linked supporting evidence (${Math.round(top.preview.combinedScore * 100)}% match, ${Math.round(top.preview.geoDistanceMeters)} m away).`,
            originalText: null,
            normalizedTextEn: data.normalizedSummaryEn,
            language: data.originalLanguage,
            payloadJson: {
              reportId,
              evidenceItemId,
              duplicateCandidateId,
              aiInferenceId: duplicateMatchInferenceId,
              combinedScore: top.preview.combinedScore,
              geoDistanceMeters: top.preview.geoDistanceMeters,
              factors: top.preview.factors,
              scorerVersion: DUPLICATE_SCORER_VERSION,
            },
            statusFrom: target.workflowStatus,
            statusTo: target.workflowStatus,
            statusNotes: null,
            createdAt: now,
          });

          return {
            ok: true as const,
            data: SubmitReportResultSchema.parse({
              reportId,
              canonicalIssueId: target.id,
              canonicalPublicKey: target.publicKey,
              evidenceItemId,
              aiInferenceId: intakeInferenceId ?? duplicateMatchInferenceId,
              normalizedTitleEn: data.normalizedTitleEn,
              normalizedSummaryEn: data.normalizedSummaryEn,
              category: data.category,
              severity: data.severity,
              jurisdiction: target.jurisdiction,
              wardZone: target.wardZone,
              lat: data.lat,
              lng: data.lng,
              status: 'reported',
              createdAtIso: now.toISOString(),
              wasAutoLinked: true,
              attachedToExisting: false,
              linkedCanonicalIssueId: target.id,
              linkedCanonicalPublicKey: target.publicKey,
              duplicateConfidenceTier: 'auto_link',
              duplicateMatchScore: top.preview.combinedScore,
              didAddConfirmation: false,
              canonicalVersion: nextVersion,
              duplicateCandidateId,
            }),
          };
        }

        // Branch C: Create a new canonical issue (+ rejected_separate / borderline queueing)
        const canonicalIssueId = crypto.randomUUID();
        const reportId = crypto.randomUUID();
        const evidenceItemId = crypto.randomUUID();
        const canonicalPublicKey = `usr-rpt-${reportId.slice(0, 8)}`;

        const initialMetrics = recomputeCanonicalMetrics({
          severity: data.severity,
          evidenceCount: 1,
          uniqueReporters: 1,
          confirmCount: 0,
        });

        await tx.insert(canonicalIssues).values({
          id: canonicalIssueId,
          publicKey: canonicalPublicKey,
          title: data.normalizedTitleEn,
          summaryEn: data.normalizedSummaryEn,
          language: data.originalLanguage,
          category: data.category,
          open311Status: 'open',
          workflowStatus: 'reported',
          severity: data.severity,
          wardZone: location.wardZone,
          areaLabel: location.areaLabel,
          jurisdiction: location.jurisdiction,
          location: point,
          lat: data.lat,
          lng: data.lng,
          embedding: docEmbeddingValue,
          embeddingModel: docEmbeddingModel,
          evidenceCount: initialMetrics.evidenceCount,
          confirmCount: initialMetrics.confirmCount,
          uniqueReporters: initialMetrics.uniqueReporters,
          corroborationScore: initialMetrics.corroborationScore,
          priorityIndex: initialMetrics.priorityIndex,
          isCanonicalHighlight: false,
          mergedIntoIssueId: null,
          resolutionNote: null,
          version: 1,
          createdAt: now,
          updatedAt: now,
        });

        await tx.insert(reports).values({
          id: reportId,
          reporterId: profileId,
          canonicalIssueId,
          rawText,
          normalizedTitleEn: data.normalizedTitleEn,
          normalizedSummaryEn: data.normalizedSummaryEn,
          language: data.originalLanguage,
          category: data.category,
          severity: data.severity,
          location: point,
          lat: data.lat,
          lng: data.lng,
          hideNamePublicly: data.hideNamePublicly,
          status: 'reported',
          internalNote: null,
          createdAt: now,
        });

        await tx.insert(evidenceItems).values({
          id: evidenceItemId,
          publicKey: `usr-ev-${evidenceItemId.slice(0, 8)}`,
          reportId,
          canonicalIssueId,
          reporterId: profileId,
          mediaType,
          language: data.originalLanguage,
          originalText:
            data.originalText || data.editedTranscript || data.normalizedTitleEn,
          normalizedTextEn: data.normalizedSummaryEn,
          s3Key: data.photoKey ?? data.audioKey ?? null,
          publicAssetPath: null,
          transcriptText: data.editedTranscript ?? null,
          embedding: docEmbeddingValue,
          embeddingModel: docEmbeddingModel,
          hideNamePublicly: data.hideNamePublicly,
          isOriginalEvidence: true,
          createdAt: now,
        });

        const intakeInferenceId = await persistIntakeInference(
          reportId,
          canonicalIssueId,
        );

        const recordedCandidateIds = new Set<string>();
        if (
          duplicateDecision === 'separate_new' &&
          data.rejectedCandidateIds &&
          data.rejectedCandidateIds.length > 0
        ) {
          for (const candidateId of data.rejectedCandidateIds.slice(0, 5)) {
            if (recordedCandidateIds.has(candidateId)) {
              continue;
            }
            const matched = scored.allScored.find(
              (item) => item.meta.id === candidateId,
            )?.preview;
            let dist = matched?.geoDistanceMeters ?? 0;
            let categoryMatch = matched?.categoryMatch ?? false;
            let combinedScore = matched?.combinedScore ?? 0;
            let confidenceTier = matched?.confidenceTier ?? ('confirm_prompt' as const);
            let vectorSimilarity = matched?.vectorSimilarity ?? 0;
            let vectorExcluded = matched?.vectorExcluded ?? true;

            if (!matched) {
              const [existingCand] = await tx
                .select({
                  id: canonicalIssues.id,
                  category: canonicalIssues.category,
                  lat: canonicalIssues.lat,
                  lng: canonicalIssues.lng,
                  updatedAt: canonicalIssues.updatedAt,
                })
                .from(canonicalIssues)
                .where(eq(canonicalIssues.id, candidateId))
                .limit(1);
              if (!existingCand) {
                continue;
              }
              dist = Number(
                haversineDistanceMeters(
                  data.lat,
                  data.lng,
                  parseDbNumber(existingCand.lat, data.lat),
                  parseDbNumber(existingCand.lng, data.lng),
                ).toFixed(1),
              );
              const fallback = computeHybridDuplicateScore({
                queryCategory: data.category,
                candidateCategory: existingCand.category,
                geoDistanceMeters: dist,
                vectorSimilarity: null,
                vectorMatchesModel: false,
                updatedAtIso: parseDbTimestampIso(existingCand.updatedAt),
                now,
              });
              categoryMatch = fallback.categoryMatch;
              combinedScore = fallback.combinedScore;
              vectorSimilarity = 0;
              vectorExcluded = true;
              confidenceTier = 'confirm_prompt';
            }

            recordedCandidateIds.add(candidateId);
            await tx.insert(duplicateCandidates).values({
              sourceReportId: reportId,
              sourceIssueId: canonicalIssueId,
              candidateIssueId: candidateId,
              geoDistanceMeters: dist,
              vectorSimilarity,
              categoryMatch,
              combinedScore,
              confidenceTier,
              embeddingModel: scored.activeModelId,
              residentDecision: 'rejected_separate',
              moderatorDecision: 'pending',
              rationaleJson: {
                vectorExcluded,
                factors: matched?.factors ?? [],
                scorerVersion: DUPLICATE_SCORER_VERSION,
              },
              createdAt: now,
              resolvedAt: null,
            });
          }
        }

        for (const borderline of scored.borderlineCandidates.slice(0, 5)) {
          if (recordedCandidateIds.has(borderline.meta.id)) {
            continue;
          }
          recordedCandidateIds.add(borderline.meta.id);
          await tx.insert(duplicateCandidates).values({
            sourceReportId: reportId,
            sourceIssueId: canonicalIssueId,
            candidateIssueId: borderline.meta.id,
            geoDistanceMeters: borderline.preview.geoDistanceMeters,
            vectorSimilarity: borderline.preview.vectorSimilarity ?? 0,
            categoryMatch: borderline.preview.categoryMatch,
            combinedScore: borderline.preview.combinedScore,
            confidenceTier: 'new_issue',
            embeddingModel: scored.activeModelId,
            residentDecision: 'pending',
            moderatorDecision: 'pending',
            rationaleJson: {
              vectorExcluded: borderline.preview.vectorExcluded,
              factors: borderline.preview.factors,
              borderlineQueue: true,
              scorerVersion: DUPLICATE_SCORER_VERSION,
            },
            createdAt: now,
            resolvedAt: null,
          });
        }

        await tx.insert(issueTimelineEvents).values({
          canonicalIssueId,
          eventType: 'report_submitted',
          visibility: 'public',
          actorUserId: profileId,
          actorLabel: displayName,
          hideActorName: data.hideNamePublicly,
          summary: 'Report submitted and queued for verification.',
          originalText: data.originalText || data.editedTranscript || null,
          normalizedTextEn: data.normalizedSummaryEn,
          language: data.originalLanguage,
          payloadJson: {
            reportId,
            evidenceItemId,
            aiInferenceId: intakeInferenceId,
            jobId: data.jobId ?? null,
          },
          statusFrom: null,
          statusTo: 'reported',
          statusNotes: null,
          createdAt: now,
        });

        return {
          ok: true as const,
          data: SubmitReportResultSchema.parse({
            reportId,
            canonicalIssueId,
            canonicalPublicKey,
            evidenceItemId,
            aiInferenceId: intakeInferenceId,
            normalizedTitleEn: data.normalizedTitleEn,
            normalizedSummaryEn: data.normalizedSummaryEn,
            category: data.category,
            severity: data.severity,
            jurisdiction: location.jurisdiction,
            wardZone: location.wardZone,
            lat: data.lat,
            lng: data.lng,
            status: 'reported',
            createdAtIso: now.toISOString(),
            wasAutoLinked: false,
            attachedToExisting: false,
            linkedCanonicalIssueId: null,
            linkedCanonicalPublicKey: null,
            duplicateConfidenceTier:
              duplicateDecision === 'separate_new'
                ? 'new_issue'
                : scored.routingBand,
            duplicateMatchScore:
              scored.topCandidates[0]?.preview.combinedScore ?? null,
            didAddConfirmation: false,
            canonicalVersion: 1,
            duplicateCandidateId: null,
          }),
        };
      });
    },

    async unlinkAutoLinkedReport(input) {
      const db = await getPgDb();
      const now = new Date();

      return db.transaction(async (tx) => {
        const [report] = await tx
          .select({
            id: reports.id,
            reporterId: reports.reporterId,
            canonicalIssueId: reports.canonicalIssueId,
            rawText: reports.rawText,
            normalizedTitleEn: reports.normalizedTitleEn,
            normalizedSummaryEn: reports.normalizedSummaryEn,
            language: reports.language,
            category: reports.category,
            severity: reports.severity,
            lat: reports.lat,
            lng: reports.lng,
            hideNamePublicly: reports.hideNamePublicly,
          })
          .from(reports)
          .where(eq(reports.id, input.reportId))
          .limit(1);

        if (!report) {
          return {
            ok: false as const,
            error: {
              code: 'NOT_FOUND' as const,
              message: 'Report not found.',
            },
          };
        }

        const actorCondition = UUID_RE.test(input.actorUserId)
          ? or(
              eq(userProfiles.id, input.actorUserId),
              eq(userProfiles.cognitoSub, input.actorUserId),
            )
          : eq(userProfiles.cognitoSub, input.actorUserId);

        const [actorProfile] = await tx
          .select({
            id: userProfiles.id,
            displayName: userProfiles.displayName,
          })
          .from(userProfiles)
          .where(actorCondition)
          .limit(1);

        if (!actorProfile || report.reporterId !== actorProfile.id) {
          return {
            ok: false as const,
            error: {
              code: 'FORBIDDEN' as const,
              message:
                'Only the report author can unlink an auto-linked report.',
            },
          };
        }

        const [dupCandidate] = await tx
          .select({
            id: duplicateCandidates.id,
            rationaleJson: duplicateCandidates.rationaleJson,
          })
          .from(duplicateCandidates)
          .where(
            and(
              eq(duplicateCandidates.sourceReportId, report.id),
              eq(duplicateCandidates.confidenceTier, 'auto_link'),
              eq(duplicateCandidates.residentDecision, 'auto_linked'),
            ),
          )
          .limit(1);

        if (!dupCandidate || !report.canonicalIssueId) {
          return {
            ok: false as const,
            error: {
              code: 'CONFLICT' as const,
              message:
                'Report is not actively auto-linked or has already been unlinked.',
            },
          };
        }

        const [sourceIssue] = await tx
          .select({
            id: canonicalIssues.id,
            publicKey: canonicalIssues.publicKey,
            workflowStatus: canonicalIssues.workflowStatus,
            severity: canonicalIssues.severity,
            confirmCount: canonicalIssues.confirmCount,
            version: canonicalIssues.version,
          })
          .from(canonicalIssues)
          .where(eq(canonicalIssues.id, report.canonicalIssueId))
          .limit(1);

        if (!sourceIssue) {
          return {
            ok: false as const,
            error: {
              code: 'NOT_FOUND' as const,
              message: 'Linked canonical issue not found.',
            },
          };
        }

        const currentVersion = parseDbNumber(sourceIssue.version, 1);
        if (
          input.expectedVersion !== undefined &&
          currentVersion !== input.expectedVersion
        ) {
          return {
            ok: false as const,
            error: {
              code: 'CONFLICT' as const,
              message:
                'Canonical issue version changed concurrently. Refresh and try again.',
            },
          };
        }

        const [evidenceItem] = await tx
          .select({
            id: evidenceItems.id,
            embeddingModel: evidenceItems.embeddingModel,
          })
          .from(evidenceItems)
          .where(eq(evidenceItems.reportId, report.id))
          .limit(1);

        if (!evidenceItem) {
          return {
            ok: false as const,
            error: {
              code: 'NOT_FOUND' as const,
              message: 'Evidence item for this report not found.',
            },
          };
        }

        // Optimistic-lock guard before performing any mutations
        const nextVersion = currentVersion + 1;
        const locked = await tx
          .update(canonicalIssues)
          .set({ version: nextVersion, updatedAt: now })
          .where(
            and(
              eq(canonicalIssues.id, sourceIssue.id),
              eq(canonicalIssues.version, currentVersion),
            ),
          )
          .returning({ id: canonicalIssues.id });

        if (locked.length === 0) {
          return {
            ok: false as const,
            error: {
              code: 'CONFLICT' as const,
              message:
                'Canonical issue was updated concurrently. Refresh and try again.',
            },
          };
        }

        // Read existing embedding as text for safe RDS Data API copy
        const providedVectorLiteral = input.documentEmbedding
          ? serializeVectorLiteral(input.documentEmbedding.vector)
          : null;
        let newEmbeddingValue = providedVectorLiteral
          ? sql`${providedVectorLiteral}::vector`
          : null;
        let newEmbeddingModel = providedVectorLiteral
          ? input.documentEmbedding!.modelId
          : evidenceItem.embeddingModel || 'embedding-unavailable';

        if (!providedVectorLiteral) {
          const embRes = await tx.execute(sql`
            SELECT embedding::text AS embedding_text
            FROM evidence_items
            WHERE id = ${evidenceItem.id}
            LIMIT 1
          `);
          const embRows = Array.isArray(embRes)
            ? (embRes as Array<Record<string, unknown>>)
            : ((embRes as { rows?: Array<Record<string, unknown>> }).rows ?? []);
          const embText = embRows[0]?.embedding_text;
          if (typeof embText === 'string' && embText.startsWith('[')) {
            newEmbeddingValue = sql`${embText}::vector`;
          } else {
            newEmbeddingValue = null;
            newEmbeddingModel = 'embedding-unavailable';
          }
        }

        const newCanonicalIssueId = crypto.randomUUID();
        const newCanonicalPublicKey = `usr-rpt-${report.id.slice(0, 8)}`;
        const reportLat = parseDbNumber(report.lat, 0);
        const reportLng = parseDbNumber(report.lng, 0);
        const location = inferWardAndJurisdiction(reportLat, reportLng);
        const newMetrics = recomputeCanonicalMetrics({
          severity: parseDbNumber(report.severity, 3),
          evidenceCount: 1,
          uniqueReporters: 1,
          confirmCount: 0,
        });

        await tx.insert(canonicalIssues).values({
          id: newCanonicalIssueId,
          publicKey: newCanonicalPublicKey,
          title: report.normalizedTitleEn,
          summaryEn: report.normalizedSummaryEn,
          language: report.language,
          category: report.category,
          open311Status: 'open',
          workflowStatus: 'reported',
          severity: parseDbNumber(report.severity, 3),
          wardZone: location.wardZone,
          areaLabel: location.areaLabel,
          jurisdiction: location.jurisdiction,
          location: { lng: reportLng, lat: reportLat },
          lat: reportLat,
          lng: reportLng,
          embedding: newEmbeddingValue,
          embeddingModel: newEmbeddingModel,
          evidenceCount: newMetrics.evidenceCount,
          confirmCount: newMetrics.confirmCount,
          uniqueReporters: newMetrics.uniqueReporters,
          corroborationScore: newMetrics.corroborationScore,
          priorityIndex: newMetrics.priorityIndex,
          isCanonicalHighlight: false,
          mergedIntoIssueId: null,
          resolutionNote: null,
          version: 1,
          createdAt: now,
          updatedAt: now,
        });

        await tx
          .update(evidenceItems)
          .set({
            canonicalIssueId: newCanonicalIssueId,
            isOriginalEvidence: true,
          })
          .where(eq(evidenceItems.id, evidenceItem.id));

        await tx
          .update(reports)
          .set({ canonicalIssueId: newCanonicalIssueId })
          .where(eq(reports.id, report.id));

        // Reverse confirmation strictly if this auto-link created it
        let didReverseConfirmation = false;
        let nextConfirmCount = parseDbNumber(sourceIssue.confirmCount, 0);
        if (dupCandidate.rationaleJson?.didAddConfirmation === true) {
          const deleted = await tx
            .delete(issueConfirmations)
            .where(
              and(
                eq(issueConfirmations.userId, actorProfile.id),
                eq(issueConfirmations.canonicalIssueId, sourceIssue.id),
              ),
            )
            .returning({ id: issueConfirmations.id });
          if (deleted.length > 0) {
            nextConfirmCount = Math.max(0, nextConfirmCount - 1);
            didReverseConfirmation = true;
          }
        }

        const remainingRows = await tx
          .select({ reporterId: evidenceItems.reporterId })
          .from(evidenceItems)
          .where(eq(evidenceItems.canonicalIssueId, sourceIssue.id));
        const sourceMetrics = recomputeMetricsFromRows({
          severity: parseDbNumber(sourceIssue.severity, 3),
          evidenceRows: remainingRows,
          confirmCount: nextConfirmCount,
        });

        await tx
          .update(canonicalIssues)
          .set({
            evidenceCount: sourceMetrics.evidenceCount,
            confirmCount: sourceMetrics.confirmCount,
            uniqueReporters: sourceMetrics.uniqueReporters,
            corroborationScore: sourceMetrics.corroborationScore,
            priorityIndex: sourceMetrics.priorityIndex,
            updatedAt: now,
          })
          .where(eq(canonicalIssues.id, sourceIssue.id));

        await tx
          .update(duplicateCandidates)
          .set({
            residentDecision: 'undone_separate',
            sourceIssueId: newCanonicalIssueId,
            resolvedAt: now,
          })
          .where(eq(duplicateCandidates.id, dupCandidate.id));

        await tx.insert(issueTimelineEvents).values([
          {
            canonicalIssueId: sourceIssue.id,
            eventType: 'ai_auto_link_undone',
            visibility: 'public',
            actorUserId: actorProfile.id,
            actorLabel: actorProfile.displayName,
            hideActorName: report.hideNamePublicly,
            summary:
              'Resident split auto-linked evidence into a separate canonical issue.',
            originalText: null,
            normalizedTextEn: input.reason ?? null,
            language: report.language,
            payloadJson: {
              reportId: report.id,
              evidenceItemId: evidenceItem.id,
              duplicateCandidateId: dupCandidate.id,
              newCanonicalIssueId,
              newCanonicalPublicKey,
              didReverseConfirmation,
            },
            statusFrom: sourceIssue.workflowStatus,
            statusTo: sourceIssue.workflowStatus,
            statusNotes: null,
            createdAt: now,
          },
          {
            canonicalIssueId: newCanonicalIssueId,
            eventType: 'report_split_created',
            visibility: 'public',
            actorUserId: actorProfile.id,
            actorLabel: actorProfile.displayName,
            hideActorName: report.hideNamePublicly,
            summary:
              'Separate canonical issue created after undoing an AI auto-link.',
            originalText: report.rawText,
            normalizedTextEn: report.normalizedSummaryEn,
            language: report.language,
            payloadJson: {
              reportId: report.id,
              evidenceItemId: evidenceItem.id,
              duplicateCandidateId: dupCandidate.id,
              previousCanonicalIssueId: sourceIssue.id,
              previousCanonicalPublicKey: sourceIssue.publicKey,
            },
            statusFrom: null,
            statusTo: 'reported',
            statusNotes: null,
            createdAt: now,
          },
        ]);

        return {
          ok: true as const,
          data: UnlinkReportResultSchema.parse({
            reportId: report.id,
            previousCanonicalIssueId: sourceIssue.id,
            previousCanonicalPublicKey: sourceIssue.publicKey,
            newCanonicalIssueId,
            newCanonicalPublicKey,
            evidenceItemId: evidenceItem.id,
            didReverseConfirmation,
            previousCanonicalVersion: nextVersion,
            createdAtIso: now.toISOString(),
          }),
        };
      });
    },
  };
}

class ModerationConflictError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ModerationConflictError';
  }
}

async function upsertPgActorProfile(
  tx: Parameters<Parameters<AnyCivicPgDb['transaction']>[0]>[0],
  actor: {
    actorUserId: string;
    actorDisplayName: string;
    actorRole: 'residents' | 'moderators' | 'analysts';
  },
  now: Date,
): Promise<{ id: string; displayName: string; hideNamePublicly: boolean }> {
  const existingCond = UUID_RE.test(actor.actorUserId)
    ? or(
        eq(userProfiles.id, actor.actorUserId),
        eq(userProfiles.cognitoSub, actor.actorUserId),
      )
    : eq(userProfiles.cognitoSub, actor.actorUserId);

  const [existing] = await tx
    .select({
      id: userProfiles.id,
      displayName: userProfiles.displayName,
      hideNamePublicly: userProfiles.hideNamePublicly,
    })
    .from(userProfiles)
    .where(existingCond)
    .limit(1);

  if (existing) {
    return existing;
  }

  const [upserted] = await tx
    .insert(userProfiles)
    .values({
      cognitoSub: actor.actorUserId,
      displayName: actor.actorDisplayName.trim() || 'Moderator',
      email: `${actor.actorUserId}@cognito.civiclens.invalid`,
      role: actor.actorRole,
      hideNamePublicly: false,
      isSeedPersona: false,
      createdAt: now,
      updatedAt: now,
    })
    .onConflictDoUpdate({
      target: userProfiles.cognitoSub,
      set: { updatedAt: now },
    })
    .returning({
      id: userProfiles.id,
      displayName: userProfiles.displayName,
      hideNamePublicly: userProfiles.hideNamePublicly,
    });

  return upserted;
}

function toPgModeratorProvenanceSummary(
  inf:
    | {
        taskType: string;
        modelId: string;
        promptVersion: string;
        mode: 'live_aws' | 'demo_fallback';
        confidence: number;
        factorsJson: Record<string, unknown>;
        overrideByUserId: string | null;
        overrideNote: string | null;
      }
    | null,
): ModeratorAiProvenanceSummary | null {
  if (!inf) return null;
  const prov = toPublicAiProvenance({
    taskType: inf.taskType,
    modelId: inf.modelId,
    promptVersion: inf.promptVersion,
    mode: inf.mode,
    confidence: parseDbNumber(inf.confidence, 0),
    factorsJson: inf.factorsJson,
    overrideByUserId: inf.overrideByUserId,
    overrideNote: inf.overrideNote,
  });
  return {
    ...(prov.taskType ? { taskType: prov.taskType } : {}),
    modelId: prov.modelId,
    promptVersion: prov.promptVersion,
    mode: prov.mode,
    confidence: prov.confidence,
    factors: prov.factors,
    isHumanOverridden: prov.isHumanOverridden,
    overrideNote: prov.overrideNote,
  };
}

function safePgPreviewAssetPath(value: string | null): string | null {
  if (!value) return null;
  if (
    !value.startsWith('/') ||
    value.startsWith('//') ||
    value.includes('\\') ||
    value.includes('..') ||
    /^https?:\/\//i.test(value)
  ) {
    return null;
  }
  return value;
}

const FORBIDDEN_MODERATOR_RESULT = {
  ok: false,
  error: {
    code: 'FORBIDDEN',
    message: 'Moderator role required for this operation.',
  },
} as const;

export function createPostgresModerationRepository(): ModerationRepository {
  return {
    async listTriageQueue() {
      const db = await getPgDb();

      const [
        allIssueRows,
        allEvidenceRows,
        allInferenceRows,
        pendingDupRows,
        allMergeRows,
        allUsers,
      ] = await Promise.all([
        db
          .select({
            id: canonicalIssues.id,
            publicKey: canonicalIssues.publicKey,
            title: canonicalIssues.title,
            summaryEn: canonicalIssues.summaryEn,
            language: canonicalIssues.language,
            category: canonicalIssues.category,
            open311Status: canonicalIssues.open311Status,
            workflowStatus: canonicalIssues.workflowStatus,
            severity: canonicalIssues.severity,
            wardZone: canonicalIssues.wardZone,
            areaLabel: canonicalIssues.areaLabel,
            jurisdiction: canonicalIssues.jurisdiction,
            evidenceCount: canonicalIssues.evidenceCount,
            confirmCount: canonicalIssues.confirmCount,
            uniqueReporters: canonicalIssues.uniqueReporters,
            corroborationScore: canonicalIssues.corroborationScore,
            priorityIndex: canonicalIssues.priorityIndex,
            mergedIntoIssueId: canonicalIssues.mergedIntoIssueId,
            resolutionNote: canonicalIssues.resolutionNote,
            version: canonicalIssues.version,
            updatedAt: canonicalIssues.updatedAt,
          })
          .from(canonicalIssues),
        db
          .select({
            id: evidenceItems.id,
            publicKey: evidenceItems.publicKey,
            canonicalIssueId: evidenceItems.canonicalIssueId,
            reporterId: evidenceItems.reporterId,
            mediaType: evidenceItems.mediaType,
            language: evidenceItems.language,
            originalText: evidenceItems.originalText,
            normalizedTextEn: evidenceItems.normalizedTextEn,
            s3Key: evidenceItems.s3Key,
            publicAssetPath: evidenceItems.publicAssetPath,
            hideNamePublicly: evidenceItems.hideNamePublicly,
            createdAt: evidenceItems.createdAt,
          })
          .from(evidenceItems)
          .orderBy(asc(evidenceItems.createdAt)),
        db
          .select({
            id: aiInferences.id,
            canonicalIssueId: aiInferences.canonicalIssueId,
            taskType: aiInferences.taskType,
            modelId: aiInferences.modelId,
            promptVersion: aiInferences.promptVersion,
            mode: aiInferences.mode,
            confidence: aiInferences.confidence,
            factorsJson: aiInferences.factorsJson,
            overrideByUserId: aiInferences.overrideByUserId,
            overrideNote: aiInferences.overrideNote,
            createdAt: aiInferences.createdAt,
          })
          .from(aiInferences),
        db
          .select()
          .from(duplicateCandidates)
          .where(eq(duplicateCandidates.moderatorDecision, 'pending'))
          .orderBy(desc(duplicateCandidates.createdAt)),
        db.select().from(issueMerges).orderBy(desc(issueMerges.createdAt)),
        db
          .select({
            id: userProfiles.id,
            displayName: userProfiles.displayName,
            hideNamePublicly: userProfiles.hideNamePublicly,
          })
          .from(userProfiles),
      ]);

      const userById = new Map(allUsers.map((u) => [u.id, u]));
      const issueKeyById = new Map(allIssueRows.map((i) => [i.id, i.publicKey]));
      const issueById = new Map(allIssueRows.map((i) => [i.id, i]));

      const evidenceByIssue = new Map<string, typeof allEvidenceRows>();
      for (const ev of allEvidenceRows) {
        const list = evidenceByIssue.get(ev.canonicalIssueId) ?? [];
        list.push(ev);
        evidenceByIssue.set(ev.canonicalIssueId, list);
      }

      const inferencesByIssue = new Map<
        string,
        Array<(typeof allInferenceRows)[number] & { createdAtIso: string }>
      >();
      for (const inf of allInferenceRows) {
        if (!inf.canonicalIssueId) continue;
        const list = inferencesByIssue.get(inf.canonicalIssueId) ?? [];
        list.push({ ...inf, createdAtIso: inf.createdAt.toISOString() });
        inferencesByIssue.set(inf.canonicalIssueId, list);
      }

      const mapItem = (
        row: (typeof allIssueRows)[number],
      ): ModeratorIssueItem => {
        const evRows = evidenceByIssue.get(row.id) ?? [];
        const infRows = inferencesByIssue.get(row.id) ?? [];
        const targetInf = selectOverrideTargetInference(infRows);

        return {
          id: row.publicKey,
          title: row.title,
          summaryEn: row.summaryEn,
          language: row.language,
          category: row.category,
          severity: parseDbNumber(row.severity, 3),
          workflowStatus: row.workflowStatus,
          open311Status: row.open311Status,
          wardZone: row.wardZone,
          areaLabel: row.areaLabel,
          jurisdiction: row.jurisdiction,
          evidenceCount: parseDbNumber(row.evidenceCount, 0),
          confirmCount: parseDbNumber(row.confirmCount, 0),
          uniqueReporters: parseDbNumber(row.uniqueReporters, 0),
          corroborationScore: parseDbNumber(row.corroborationScore, 0),
          priorityIndex: parseDbNumber(row.priorityIndex, 0),
          version: parseDbNumber(row.version, 1),
          resolutionNote: row.resolutionNote,
          mergedIntoIssueId: row.mergedIntoIssueId
            ? (issueKeyById.get(row.mergedIntoIssueId) ?? null)
            : null,
          latestClassification: toPgModeratorProvenanceSummary(targetInf),
          evidenceItems: evRows.map((ev) => {
            const author = ev.reporterId ? userById.get(ev.reporterId) : undefined;
            return {
              id: ev.publicKey,
              mediaType: ev.mediaType,
              language: ev.language,
              originalText: ev.originalText,
              normalizedTextEn: ev.normalizedTextEn,
              publicAssetPath: safePgPreviewAssetPath(ev.publicAssetPath),
              hasPrivatePhoto: Boolean(ev.s3Key && !ev.publicAssetPath),
              authorLabel: maskAuthorName({
                displayName: author?.displayName ?? 'Verified Resident',
                profileHideNamePublicly: author?.hideNamePublicly ?? false,
                reportHideNamePublicly: ev.hideNamePublicly,
                locale: 'en',
              }),
              createdAtIso: ev.createdAt.toISOString(),
            };
          }),
          updatedAtIso: row.updatedAt.toISOString(),
        };
      };

      const sortByPriorityDesc = (a: ModeratorIssueItem, b: ModeratorIssueItem) =>
        b.priorityIndex - a.priorityIndex ||
        b.updatedAtIso.localeCompare(a.updatedAtIso);

      const needsVerification = allIssueRows
        .filter(
          (i) =>
            i.workflowStatus === 'reported' ||
            i.workflowStatus === 'needs_review',
        )
        .map(mapItem)
        .sort(sortByPriorityDesc);

      const reopened = allIssueRows
        .filter((i) => i.workflowStatus === 'reopened')
        .map(mapItem)
        .sort(sortByPriorityDesc);

      const highSeverity = allIssueRows
        .filter(
          (i) =>
            parseDbNumber(i.severity, 0) >= 4 &&
            i.workflowStatus !== 'resolved' &&
            i.workflowStatus !== 'rejected' &&
            i.workflowStatus !== 'merged',
        )
        .map(mapItem)
        .sort(sortByPriorityDesc);

      const duplicateReview: ModeratorDuplicatePair[] = [];
      for (const cand of pendingDupRows) {
        const sourceRow = cand.sourceIssueId
          ? issueById.get(cand.sourceIssueId)
          : undefined;
        const candidateRow = issueById.get(cand.candidateIssueId);
        if (!sourceRow || !candidateRow) continue;
        const summary =
          typeof cand.rationaleJson?.summary === 'string'
            ? cand.rationaleJson.summary.slice(0, 400)
            : '';
        duplicateReview.push({
          id: cand.id,
          sourceIssue: mapItem(sourceRow),
          candidateIssue: mapItem(candidateRow),
          geoDistanceMeters: parseDbNumber(cand.geoDistanceMeters, 0),
          vectorSimilarity: Math.min(
            1,
            Math.max(0, parseDbNumber(cand.vectorSimilarity, 0)),
          ),
          combinedScore: Math.min(
            1,
            Math.max(0, parseDbNumber(cand.combinedScore, 0)),
          ),
          categoryMatch: cand.categoryMatch,
          confidenceTier: cand.confidenceTier,
          summary,
          residentDecision: cand.residentDecision,
          moderatorDecision: cand.moderatorDecision,
          createdAtIso: cand.createdAt.toISOString(),
        });
      }

      const mergedHistory: ModeratorMergeRecord[] = [];
      for (const merge of allMergeRows) {
        const source = issueById.get(merge.sourceIssueId);
        const target = issueById.get(merge.targetIssueId);
        if (!source || !target) continue;
        const snapshot = normalizeMergeSnapshot(merge.snapshotJson);
        const mergedBy = merge.mergedByUserId
          ? userById.get(merge.mergedByUserId)
          : undefined;
        const reversedBy = merge.reversedByUserId
          ? userById.get(merge.reversedByUserId)
          : undefined;
        mergedHistory.push({
          id: merge.id,
          sourceIssueId: source.publicKey,
          sourceTitle: source.title,
          targetIssueId: target.publicKey,
          targetTitle: target.title,
          targetVersion: parseDbNumber(target.version, 1),
          reason: merge.reason,
          mergedByLabel: mergedBy?.displayName ?? 'Moderator',
          isReversed: merge.isReversed,
          reversedByLabel: merge.isReversed
            ? (reversedBy?.displayName ?? 'Moderator')
            : null,
          reversedAtIso: merge.reversedAt
            ? merge.reversedAt.toISOString()
            : null,
          createdAtIso: merge.createdAt.toISOString(),
          snapshotPreview: {
            movedEvidenceCount: snapshot.movedEvidenceKeys.length,
            movedEvidenceKeys: snapshot.movedEvidenceKeys,
            previousSourceStatus: snapshot.previousSourceStatus,
            confirmCountDelta: snapshot.confirmCountDelta,
          },
        });
      }

      const dto = ModeratorQueueDTOSchema.parse({
        kpis: {
          needsVerification: needsVerification.length,
          duplicateReview: duplicateReview.length,
          reopened: reopened.length,
          highSeverity: highSeverity.length,
          mergedActive: mergedHistory.filter((m) => !m.isReversed).length,
        },
        needsVerification,
        duplicateReview,
        reopened,
        highSeverity,
        mergedHistory,
        generatedAtIso: new Date().toISOString(),
      });

      return { ok: true, data: dto };
    },

    async mergeIssues(input) {
      if (input.actorRole !== 'moderators') {
        return FORBIDDEN_MODERATOR_RESULT;
      }
      const reason = input.reason.trim();
      if (reason.length < MODERATION_REASON_MIN_LENGTH) {
        return {
          ok: false,
          error: {
            code: 'VALIDATION_ERROR',
            message: `Merge reason must be at least ${MODERATION_REASON_MIN_LENGTH} characters.`,
          },
        };
      }
      if (input.sourceIssueId === input.targetIssueId) {
        return {
          ok: false,
          error: {
            code: 'VALIDATION_ERROR',
            message: 'Cannot merge an issue into itself.',
          },
        };
      }

      const db = await getPgDb();
      const now = new Date();

      try {
        return await db.transaction(async (tx) => {
          const sourceCond = UUID_RE.test(input.sourceIssueId)
            ? or(
                eq(canonicalIssues.id, input.sourceIssueId),
                eq(canonicalIssues.publicKey, input.sourceIssueId),
              )
            : eq(canonicalIssues.publicKey, input.sourceIssueId);
          const targetCond = UUID_RE.test(input.targetIssueId)
            ? or(
                eq(canonicalIssues.id, input.targetIssueId),
                eq(canonicalIssues.publicKey, input.targetIssueId),
              )
            : eq(canonicalIssues.publicKey, input.targetIssueId);

          const [source] = await tx
            .select()
            .from(canonicalIssues)
            .where(sourceCond)
            .limit(1);
          const [target] = await tx
            .select()
            .from(canonicalIssues)
            .where(targetCond)
            .limit(1);

          if (!source || !target) {
            return {
              ok: false as const,
              error: { code: 'NOT_FOUND' as const, message: 'Issue not found.' },
            };
          }
          if (source.id === target.id) {
            return {
              ok: false as const,
              error: {
                code: 'VALIDATION_ERROR' as const,
                message: 'Cannot merge an issue into itself.',
              },
            };
          }
          if (source.workflowStatus === 'merged') {
            return {
              ok: false as const,
              error: {
                code: 'CONFLICT' as const,
                message: 'Source issue is already merged.',
              },
            };
          }
          if (
            target.workflowStatus === 'merged' ||
            target.workflowStatus === 'rejected'
          ) {
            return {
              ok: false as const,
              error: {
                code: 'CONFLICT' as const,
                message: 'Cannot merge into a merged or rejected target issue.',
              },
            };
          }

          // Lock both issues in deterministic UUID sort order via atomic CAS
          const lockOrder = [
            {
              id: source.id,
              expectedVersion: input.sourceExpectedVersion,
              label: 'Source',
            },
            {
              id: target.id,
              expectedVersion: input.targetExpectedVersion,
              label: 'Target',
            },
          ].sort((a, b) => a.id.localeCompare(b.id));

          for (const lock of lockOrder) {
            const locked = await tx
              .update(canonicalIssues)
              .set({
                version: sql`${canonicalIssues.version} + 1`,
                updatedAt: now,
              })
              .where(
                and(
                  eq(canonicalIssues.id, lock.id),
                  eq(canonicalIssues.version, lock.expectedVersion),
                ),
              )
              .returning({ id: canonicalIssues.id });

            if (locked.length === 0) {
              throw new ModerationConflictError(
                `${lock.label} issue was updated concurrently. Refresh and try again.`,
              );
            }
          }

          const actor = await upsertPgActorProfile(tx, input, now);

          const sourceEvidenceRows = await tx
            .select({
              id: evidenceItems.id,
              publicKey: evidenceItems.publicKey,
              reporterId: evidenceItems.reporterId,
            })
            .from(evidenceItems)
            .where(eq(evidenceItems.canonicalIssueId, source.id));

          const movedEvidenceIds = sourceEvidenceRows.map((ev) => ev.id);
          const movedEvidenceKeys = sourceEvidenceRows.map((ev) => ev.publicKey);

          const sourceReportRows = await tx
            .select({ id: reports.id })
            .from(reports)
            .where(eq(reports.canonicalIssueId, source.id));
          const movedReportIds = sourceReportRows.map((rep) => rep.id);

          const targetEvidenceBeforeRows = await tx
            .select({ id: evidenceItems.id })
            .from(evidenceItems)
            .where(eq(evidenceItems.canonicalIssueId, target.id));
          const targetEvidenceCountBefore = targetEvidenceBeforeRows.length;

          // Idempotent confirmation transfer
          const [sourceConfirmRows, targetConfirmRows] = await Promise.all([
            tx
              .select({ userId: issueConfirmations.userId })
              .from(issueConfirmations)
              .where(eq(issueConfirmations.canonicalIssueId, source.id)),
            tx
              .select({ userId: issueConfirmations.userId })
              .from(issueConfirmations)
              .where(eq(issueConfirmations.canonicalIssueId, target.id)),
          ]);
          const targetConfirmerSet = new Set(
            targetConfirmRows.map((c) => c.userId),
          );
          const transferredConfirmUserIds: string[] = [];
          for (const conf of sourceConfirmRows) {
            if (!targetConfirmerSet.has(conf.userId)) {
              targetConfirmerSet.add(conf.userId);
              transferredConfirmUserIds.push(conf.userId);
              await tx
                .insert(issueConfirmations)
                .values({
                  id: crypto.randomUUID(),
                  userId: conf.userId,
                  canonicalIssueId: target.id,
                  createdAt: now,
                })
                .onConflictDoNothing();
            }
          }
          const confirmCountDelta = transferredConfirmUserIds.length;

          // Duplicate candidate match
          const [matchedCandidate] = input.duplicateCandidateId
            ? await tx
                .select()
                .from(duplicateCandidates)
                .where(eq(duplicateCandidates.id, input.duplicateCandidateId))
                .limit(1)
            : await tx
                .select()
                .from(duplicateCandidates)
                .where(
                  and(
                    eq(duplicateCandidates.moderatorDecision, 'pending'),
                    or(
                      and(
                        eq(duplicateCandidates.sourceIssueId, source.id),
                        eq(duplicateCandidates.candidateIssueId, target.id),
                      ),
                      and(
                        eq(duplicateCandidates.sourceIssueId, target.id),
                        eq(duplicateCandidates.candidateIssueId, source.id),
                      ),
                    ),
                  ),
                )
                .limit(1);

          const previousCandidateModeratorDecision =
            matchedCandidate?.moderatorDecision ?? null;

          const snapshotJson: Record<string, unknown> = {
            sourcePublicKey: source.publicKey,
            targetPublicKey: target.publicKey,
            previousSourceStatus: source.workflowStatus,
            movedEvidenceKeys,
            targetEvidenceCountBefore,
            movedEvidenceIds,
            movedReportIds,
            previousSourceOpen311Status: source.open311Status,
            previousSourceResolutionNote: source.resolutionNote,
            confirmCountDelta,
            transferredConfirmUserIds,
            duplicateCandidateId: matchedCandidate?.id ?? null,
            previousCandidateModeratorDecision,
            sourceSeverityBefore: parseDbNumber(source.severity, 3),
            sourceConfirmCountBefore: parseDbNumber(source.confirmCount, 0),
            targetConfirmCountBefore: parseDbNumber(target.confirmCount, 0),
          };

          // Non-destructive move (W-01: guard inArray!)
          if (movedEvidenceIds.length > 0) {
            await tx
              .update(evidenceItems)
              .set({ canonicalIssueId: target.id })
              .where(inArray(evidenceItems.id, movedEvidenceIds));
          }
          if (movedReportIds.length > 0) {
            await tx
              .update(reports)
              .set({ canonicalIssueId: target.id })
              .where(inArray(reports.id, movedReportIds));
          }

          if (matchedCandidate) {
            await tx
              .update(duplicateCandidates)
              .set({ moderatorDecision: 'merged', resolvedAt: now })
              .where(eq(duplicateCandidates.id, matchedCandidate.id));
          }

          const sourceMetrics = recomputeMetricsFromRows({
            severity: parseDbNumber(source.severity, 3),
            evidenceRows: [],
            confirmCount: parseDbNumber(source.confirmCount, 0),
          });
          await tx
            .update(canonicalIssues)
            .set({
              workflowStatus: 'merged',
              open311Status: 'closed',
              mergedIntoIssueId: target.id,
              resolutionNote: `Merged into canonical issue ${target.publicKey}; evidence preserved.`,
              evidenceCount: sourceMetrics.evidenceCount,
              uniqueReporters: sourceMetrics.uniqueReporters,
              corroborationScore: sourceMetrics.corroborationScore,
              priorityIndex: sourceMetrics.priorityIndex,
              updatedAt: now,
            })
            .where(eq(canonicalIssues.id, source.id));

          const targetEvidenceAfter = await tx
            .select({ reporterId: evidenceItems.reporterId })
            .from(evidenceItems)
            .where(eq(evidenceItems.canonicalIssueId, target.id));
          const targetMetrics = recomputeMetricsFromRows({
            severity: parseDbNumber(target.severity, 3),
            evidenceRows: targetEvidenceAfter,
            confirmCount: parseDbNumber(target.confirmCount, 0) + confirmCountDelta,
          });
          await tx
            .update(canonicalIssues)
            .set({
              evidenceCount: targetMetrics.evidenceCount,
              confirmCount: targetMetrics.confirmCount,
              uniqueReporters: targetMetrics.uniqueReporters,
              corroborationScore: targetMetrics.corroborationScore,
              priorityIndex: targetMetrics.priorityIndex,
              updatedAt: now,
            })
            .where(eq(canonicalIssues.id, target.id));

          const mergeId = crypto.randomUUID();
          await tx.insert(issueMerges).values({
            id: mergeId,
            sourceIssueId: source.id,
            targetIssueId: target.id,
            mergedByUserId: actor.id,
            reason,
            snapshotJson,
            isReversed: false,
            reversedAt: null,
            reversedByUserId: null,
            createdAt: now,
          });

          await tx.insert(issueTimelineEvents).values([
            {
              id: crypto.randomUUID(),
              canonicalIssueId: source.id,
              eventType: 'issue_merged_out',
              visibility: 'public',
              actorUserId: actor.id,
              actorLabel: actor.displayName,
              hideActorName: false,
              summary: `Merged into canonical issue ${target.publicKey} with all evidence preserved.`,
              originalText: null,
              normalizedTextEn: null,
              language: 'en',
              payloadJson: {
                mergeId,
                targetPublicKey: target.publicKey,
                movedEvidenceCount: movedEvidenceIds.length,
              },
              statusFrom: source.workflowStatus,
              statusTo: 'merged',
              statusNotes: reason,
              createdAt: now,
            },
            {
              id: crypto.randomUUID(),
              canonicalIssueId: target.id,
              eventType: 'issue_merged_in',
              visibility: 'public',
              actorUserId: actor.id,
              actorLabel: actor.displayName,
              hideActorName: false,
              summary: `Received ${movedEvidenceIds.length} preserved evidence items merged from ${source.publicKey}.`,
              originalText: null,
              normalizedTextEn: null,
              language: 'en',
              payloadJson: {
                mergeId,
                sourcePublicKey: source.publicKey,
                movedEvidenceCount: movedEvidenceIds.length,
                confirmCountDelta,
              },
              statusFrom: target.workflowStatus,
              statusTo: target.workflowStatus,
              statusNotes: reason,
              createdAt: now,
            },
          ]);

          return {
            ok: true as const,
            data: MergeIssuesResponseSchema.parse({
              mergeId,
              sourceIssueId: source.publicKey,
              targetIssueId: target.publicKey,
              sourceVersion: input.sourceExpectedVersion + 1,
              targetVersion: input.targetExpectedVersion + 1,
              movedEvidenceCount: movedEvidenceIds.length,
              confirmCountDelta,
              targetEvidenceCount: targetMetrics.evidenceCount,
              targetConfirmCount: targetMetrics.confirmCount,
              updatedAtIso: now.toISOString(),
            }),
          };
        });
      } catch (error) {
        if (error instanceof ModerationConflictError) {
          return {
            ok: false,
            error: { code: 'CONFLICT', message: error.message },
          };
        }
        throw error;
      }
    },

    async unmergeIssues(input) {
      if (input.actorRole !== 'moderators') {
        return FORBIDDEN_MODERATOR_RESULT;
      }
      const reason = input.reason.trim();
      if (reason.length < MODERATION_REASON_MIN_LENGTH) {
        return {
          ok: false,
          error: {
            code: 'VALIDATION_ERROR',
            message: `Unmerge reason must be at least ${MODERATION_REASON_MIN_LENGTH} characters.`,
          },
        };
      }

      const db = await getPgDb();
      const now = new Date();

      try {
        return await db.transaction(async (tx) => {
          const [merge] = await tx
            .select()
            .from(issueMerges)
            .where(eq(issueMerges.id, input.mergeId))
            .limit(1);

          if (!merge) {
            return {
              ok: false as const,
              error: {
                code: 'NOT_FOUND' as const,
                message: 'Merge record not found.',
              },
            };
          }
          if (merge.isReversed) {
            return {
              ok: false as const,
              error: {
                code: 'CONFLICT' as const,
                message: 'This merge has already been reversed.',
              },
            };
          }

          const [source] = await tx
            .select()
            .from(canonicalIssues)
            .where(eq(canonicalIssues.id, merge.sourceIssueId))
            .limit(1);
          const [target] = await tx
            .select()
            .from(canonicalIssues)
            .where(eq(canonicalIssues.id, merge.targetIssueId))
            .limit(1);

          if (!source || !target) {
            return {
              ok: false as const,
              error: {
                code: 'NOT_FOUND' as const,
                message: 'Merged issue not found.',
              },
            };
          }

          // Atomic CAS on target version
          const lockedTarget = await tx
            .update(canonicalIssues)
            .set({
              version: sql`${canonicalIssues.version} + 1`,
              updatedAt: now,
            })
            .where(
              and(
                eq(canonicalIssues.id, target.id),
                eq(canonicalIssues.version, input.expectedTargetVersion),
              ),
            )
            .returning({ id: canonicalIssues.id });

          if (lockedTarget.length === 0) {
            throw new ModerationConflictError(
              'Target issue was updated concurrently. Refresh and try again.',
            );
          }

          const actor = await upsertPgActorProfile(tx, input, now);
          const snapshot = normalizeMergeSnapshot(merge.snapshotJson);

          let evidenceToRestore: Array<{ id: string; reportId: string | null }> = [];
          if (snapshot.movedEvidenceIds.length > 0) {
            evidenceToRestore = await tx
              .select({ id: evidenceItems.id, reportId: evidenceItems.reportId })
              .from(evidenceItems)
              .where(
                and(
                  eq(evidenceItems.canonicalIssueId, target.id),
                  inArray(evidenceItems.id, snapshot.movedEvidenceIds),
                ),
              );
          } else if (snapshot.movedEvidenceKeys.length > 0) {
            evidenceToRestore = await tx
              .select({ id: evidenceItems.id, reportId: evidenceItems.reportId })
              .from(evidenceItems)
              .where(
                and(
                  eq(evidenceItems.canonicalIssueId, target.id),
                  inArray(evidenceItems.publicKey, snapshot.movedEvidenceKeys),
                ),
              );
          }

          const restoredEvIds = evidenceToRestore.map((e) => e.id);
          if (restoredEvIds.length > 0) {
            await tx
              .update(evidenceItems)
              .set({ canonicalIssueId: source.id })
              .where(inArray(evidenceItems.id, restoredEvIds));
          }

          const reportIdsToRestore =
            snapshot.movedReportIds.length > 0
              ? snapshot.movedReportIds
              : Array.from(
                  new Set(
                    evidenceToRestore
                      .map((e) => e.reportId)
                      .filter((id): id is string => Boolean(id)),
                  ),
                );
          if (reportIdsToRestore.length > 0) {
            await tx
              .update(reports)
              .set({ canonicalIssueId: source.id })
              .where(
                and(
                  eq(reports.canonicalIssueId, target.id),
                  inArray(reports.id, reportIdsToRestore),
                ),
              );
          }

          // Remove ONLY transferred confirmation rows (W-01: guard inArray!)
          if (snapshot.transferredConfirmUserIds.length > 0) {
            await tx
              .delete(issueConfirmations)
              .where(
                and(
                  eq(issueConfirmations.canonicalIssueId, target.id),
                  inArray(
                    issueConfirmations.userId,
                    snapshot.transferredConfirmUserIds,
                  ),
                ),
              );
          }

          if (
            snapshot.duplicateCandidateId &&
            snapshot.previousCandidateModeratorDecision
          ) {
            await tx
              .update(duplicateCandidates)
              .set({
                moderatorDecision: snapshot.previousCandidateModeratorDecision,
                resolvedAt:
                  snapshot.previousCandidateModeratorDecision === 'pending'
                    ? null
                    : now,
              })
              .where(eq(duplicateCandidates.id, snapshot.duplicateCandidateId));
          }

          const sourceEvidenceAfter = await tx
            .select({ reporterId: evidenceItems.reporterId })
            .from(evidenceItems)
            .where(eq(evidenceItems.canonicalIssueId, source.id));
          const sourceMetrics = recomputeMetricsFromRows({
            severity: parseDbNumber(source.severity, 3),
            evidenceRows: sourceEvidenceAfter,
            confirmCount: parseDbNumber(source.confirmCount, 0),
          });
          const nextSourceVersion = parseDbNumber(source.version, 1) + 1;
          await tx
            .update(canonicalIssues)
            .set({
              workflowStatus: snapshot.previousSourceStatus,
              open311Status: snapshot.previousSourceOpen311Status,
              mergedIntoIssueId: null,
              resolutionNote: snapshot.previousSourceResolutionNote,
              evidenceCount: sourceMetrics.evidenceCount,
              uniqueReporters: sourceMetrics.uniqueReporters,
              corroborationScore: sourceMetrics.corroborationScore,
              priorityIndex: sourceMetrics.priorityIndex,
              version: nextSourceVersion,
              updatedAt: now,
            })
            .where(eq(canonicalIssues.id, source.id));

          const targetEvidenceAfter = await tx
            .select({ reporterId: evidenceItems.reporterId })
            .from(evidenceItems)
            .where(eq(evidenceItems.canonicalIssueId, target.id));
          const nextTargetConfirmCount = Math.max(
            0,
            parseDbNumber(target.confirmCount, 0) - snapshot.confirmCountDelta,
          );
          const targetMetrics = recomputeMetricsFromRows({
            severity: parseDbNumber(target.severity, 3),
            evidenceRows: targetEvidenceAfter,
            confirmCount: nextTargetConfirmCount,
          });
          await tx
            .update(canonicalIssues)
            .set({
              evidenceCount: targetMetrics.evidenceCount,
              confirmCount: targetMetrics.confirmCount,
              uniqueReporters: targetMetrics.uniqueReporters,
              corroborationScore: targetMetrics.corroborationScore,
              priorityIndex: targetMetrics.priorityIndex,
              updatedAt: now,
            })
            .where(eq(canonicalIssues.id, target.id));

          await tx
            .update(issueMerges)
            .set({
              isReversed: true,
              reversedAt: now,
              reversedByUserId: actor.id,
            })
            .where(eq(issueMerges.id, merge.id));

          await tx.insert(issueTimelineEvents).values([
            {
              id: crypto.randomUUID(),
              canonicalIssueId: source.id,
              eventType: 'issue_unmerged_restored',
              visibility: 'public',
              actorUserId: actor.id,
              actorLabel: actor.displayName,
              hideActorName: false,
              summary: `Unmerged from ${target.publicKey}; ${restoredEvIds.length} evidence items restored without deletion.`,
              originalText: null,
              normalizedTextEn: null,
              language: 'en',
              payloadJson: {
                mergeId: merge.id,
                targetPublicKey: target.publicKey,
                restoredEvidenceCount: restoredEvIds.length,
              },
              statusFrom: 'merged',
              statusTo: snapshot.previousSourceStatus,
              statusNotes: reason,
              createdAt: now,
            },
            {
              id: crypto.randomUUID(),
              canonicalIssueId: target.id,
              eventType: 'issue_unmerged_detached',
              visibility: 'public',
              actorUserId: actor.id,
              actorLabel: actor.displayName,
              hideActorName: false,
              summary: `Detached ${restoredEvIds.length} evidence items back to restored issue ${source.publicKey}.`,
              originalText: null,
              normalizedTextEn: null,
              language: 'en',
              payloadJson: {
                mergeId: merge.id,
                sourcePublicKey: source.publicKey,
                restoredEvidenceCount: restoredEvIds.length,
                confirmCountDelta: snapshot.confirmCountDelta,
              },
              statusFrom: target.workflowStatus,
              statusTo: target.workflowStatus,
              statusNotes: reason,
              createdAt: now,
            },
          ]);

          return {
            ok: true as const,
            data: UnmergeIssuesResponseSchema.parse({
              mergeId: merge.id,
              sourceIssueId: source.publicKey,
              targetIssueId: target.publicKey,
              sourceVersion: nextSourceVersion,
              targetVersion: input.expectedTargetVersion + 1,
              restoredEvidenceCount: restoredEvIds.length,
              sourceWorkflowStatus: snapshot.previousSourceStatus,
              sourceOpen311Status: snapshot.previousSourceOpen311Status,
              sourceEvidenceCount: sourceMetrics.evidenceCount,
              targetEvidenceCount: targetMetrics.evidenceCount,
              targetConfirmCount: targetMetrics.confirmCount,
              isReversed: true,
              reversedAtIso: now.toISOString(),
            }),
          };
        });
      } catch (error) {
        if (error instanceof ModerationConflictError) {
          return {
            ok: false,
            error: { code: 'CONFLICT', message: error.message },
          };
        }
        throw error;
      }
    },

    async splitIssue(input) {
      if (input.actorRole !== 'moderators') {
        return FORBIDDEN_MODERATOR_RESULT;
      }
      const reason = input.reason.trim();
      const newTitle = input.newTitle.trim();
      if (
        input.evidenceItemIds.length === 0 ||
        reason.length < MODERATION_REASON_MIN_LENGTH ||
        newTitle.length < MODERATION_NOTE_MIN_LENGTH
      ) {
        return {
          ok: false,
          error: {
            code: 'VALIDATION_ERROR',
            message: 'Provide at least 1 evidence item, title, and reason.',
          },
        };
      }

      const db = await getPgDb();
      const now = new Date();

      try {
        return await db.transaction(async (tx) => {
          const sourceCond = UUID_RE.test(input.issueId)
            ? or(
                eq(canonicalIssues.id, input.issueId),
                eq(canonicalIssues.publicKey, input.issueId),
              )
            : eq(canonicalIssues.publicKey, input.issueId);

          const [source] = await tx
            .select()
            .from(canonicalIssues)
            .where(sourceCond)
            .limit(1);

          if (!source) {
            return {
              ok: false as const,
              error: { code: 'NOT_FOUND' as const, message: 'Issue not found.' },
            };
          }
          if (source.workflowStatus === 'merged') {
            return {
              ok: false as const,
              error: {
                code: 'CONFLICT' as const,
                message: 'Merged issues cannot be split. Unmerge first.',
              },
            };
          }

          const locked = await tx
            .update(canonicalIssues)
            .set({
              version: sql`${canonicalIssues.version} + 1`,
              updatedAt: now,
            })
            .where(
              and(
                eq(canonicalIssues.id, source.id),
                eq(canonicalIssues.version, input.expectedVersion),
              ),
            )
            .returning({ id: canonicalIssues.id });

          if (locked.length === 0) {
            throw new ModerationConflictError(
              'Issue was updated concurrently. Refresh and try again.',
            );
          }

          const sourceEvidence = await tx
            .select()
            .from(evidenceItems)
            .where(eq(evidenceItems.canonicalIssueId, source.id));

          const requestedSet = new Set(input.evidenceItemIds);
          const selectedEvidence = sourceEvidence.filter(
            (ev) => requestedSet.has(ev.id) || requestedSet.has(ev.publicKey),
          );
          if (selectedEvidence.length !== input.evidenceItemIds.length) {
            throw new ModerationConflictError(
              'One or more selected evidence items do not belong to this issue.',
            );
          }
          if (sourceEvidence.length - selectedEvidence.length < 1) {
            return {
              ok: false as const,
              error: {
                code: 'VALIDATION_ERROR' as const,
                message:
                  'Cannot remove all evidence from an issue. Keep at least 1 item on the original issue.',
              },
            };
          }

          const actor = await upsertPgActorProfile(tx, input, now);
          const newIssueUuid = crypto.randomUUID();
          const newPublicKey = `cl-split-${newIssueUuid.slice(0, 8)}`;

          const firstSelected = selectedEvidence[0];
          const newEmbedding =
            firstSelected?.embedding &&
            isValidEmbeddingVector(firstSelected.embedding)
              ? firstSelected.embedding
              : source.embedding;
          const newEmbeddingModel =
            firstSelected?.embedding &&
            isValidEmbeddingVector(firstSelected.embedding)
              ? firstSelected.embeddingModel
              : source.embeddingModel;

          const newMetrics = recomputeMetricsFromRows({
            severity: parseDbNumber(source.severity, 3),
            evidenceRows: selectedEvidence,
            confirmCount: 0,
          });

          await tx.insert(canonicalIssues).values({
            id: newIssueUuid,
            publicKey: newPublicKey,
            title: newTitle,
            summaryEn: firstSelected?.normalizedTextEn || source.summaryEn,
            language: firstSelected?.language ?? source.language,
            category: source.category,
            open311Status: 'open',
            workflowStatus: 'reported',
            severity: source.severity,
            wardZone: source.wardZone,
            areaLabel: source.areaLabel,
            jurisdiction: source.jurisdiction,
            location: sql`ST_SetSRID(ST_MakePoint(${source.lng}, ${source.lat}), 4326)::geography`,
            lat: source.lat,
            lng: source.lng,
            embedding: newEmbedding,
            embeddingModel: newEmbeddingModel,
            evidenceCount: newMetrics.evidenceCount,
            confirmCount: 0,
            uniqueReporters: newMetrics.uniqueReporters,
            corroborationScore: newMetrics.corroborationScore,
            priorityIndex: newMetrics.priorityIndex,
            isCanonicalHighlight: false,
            mergedIntoIssueId: null,
            resolutionNote: null,
            version: 1,
            createdAt: now,
            updatedAt: now,
          });

          const movedEvIds = selectedEvidence.map((ev) => ev.id);
          if (movedEvIds.length > 0) {
            await tx
              .update(evidenceItems)
              .set({ canonicalIssueId: newIssueUuid })
              .where(inArray(evidenceItems.id, movedEvIds));
          }

          const movedReportIds = Array.from(
            new Set(
              selectedEvidence
                .map((ev) => ev.reportId)
                .filter((id): id is string => Boolean(id)),
            ),
          );
          if (movedReportIds.length > 0) {
            await tx
              .update(reports)
              .set({ canonicalIssueId: newIssueUuid })
              .where(
                and(
                  eq(reports.canonicalIssueId, source.id),
                  inArray(reports.id, movedReportIds),
                ),
              );
          }

          const remainingEvidence = await tx
            .select({ reporterId: evidenceItems.reporterId })
            .from(evidenceItems)
            .where(eq(evidenceItems.canonicalIssueId, source.id));
          const sourceMetrics = recomputeMetricsFromRows({
            severity: parseDbNumber(source.severity, 3),
            evidenceRows: remainingEvidence,
            confirmCount: parseDbNumber(source.confirmCount, 0),
          });
          await tx
            .update(canonicalIssues)
            .set({
              evidenceCount: sourceMetrics.evidenceCount,
              uniqueReporters: sourceMetrics.uniqueReporters,
              corroborationScore: sourceMetrics.corroborationScore,
              priorityIndex: sourceMetrics.priorityIndex,
              updatedAt: now,
            })
            .where(eq(canonicalIssues.id, source.id));

          await tx.insert(issueTimelineEvents).values([
            {
              id: crypto.randomUUID(),
              canonicalIssueId: source.id,
              eventType: 'evidence_split_out',
              visibility: 'public',
              actorUserId: actor.id,
              actorLabel: actor.displayName,
              hideActorName: false,
              summary: `Split ${selectedEvidence.length} evidence items into new canonical issue ${newPublicKey}.`,
              originalText: null,
              normalizedTextEn: null,
              language: 'en',
              payloadJson: {
                newIssuePublicKey: newPublicKey,
                movedEvidenceCount: selectedEvidence.length,
              },
              statusFrom: source.workflowStatus,
              statusTo: source.workflowStatus,
              statusNotes: reason,
              createdAt: now,
            },
            {
              id: crypto.randomUUID(),
              canonicalIssueId: newIssueUuid,
              eventType: 'report_split_created',
              visibility: 'public',
              actorUserId: actor.id,
              actorLabel: actor.displayName,
              hideActorName: false,
              summary: `Created as a separate canonical issue split from ${source.publicKey}.`,
              originalText: null,
              normalizedTextEn: null,
              language: 'en',
              payloadJson: {
                sourcePublicKey: source.publicKey,
                movedEvidenceCount: selectedEvidence.length,
              },
              statusFrom: null,
              statusTo: 'reported',
              statusNotes: reason,
              createdAt: now,
            },
          ]);

          return {
            ok: true as const,
            data: SplitIssueResponseSchema.parse({
              originalIssueId: source.publicKey,
              newIssueId: newPublicKey,
              originalVersion: input.expectedVersion + 1,
              newVersion: 1,
              movedEvidenceCount: selectedEvidence.length,
              originalEvidenceCount: sourceMetrics.evidenceCount,
              newEvidenceCount: newMetrics.evidenceCount,
              updatedAtIso: now.toISOString(),
            }),
          };
        });
      } catch (error) {
        if (error instanceof ModerationConflictError) {
          return {
            ok: false,
            error: { code: 'CONFLICT', message: error.message },
          };
        }
        throw error;
      }
    },

    async dismissDuplicateCandidate(input) {
      if (input.actorRole !== 'moderators') {
        return FORBIDDEN_MODERATOR_RESULT;
      }
      const db = await getPgDb();
      const now = new Date();

      return db.transaction(async (tx) => {
        const [cand] = await tx
          .select()
          .from(duplicateCandidates)
          .where(eq(duplicateCandidates.id, input.candidateId))
          .limit(1);

        if (!cand) {
          return {
            ok: false as const,
            error: {
              code: 'NOT_FOUND' as const,
              message: 'Duplicate candidate not found.',
            },
          };
        }
        if (cand.moderatorDecision !== 'pending') {
          return {
            ok: false as const,
            error: {
              code: 'CONFLICT' as const,
              message: 'Duplicate candidate has already been decided.',
            },
          };
        }

        const nextRationale =
          input.reason && input.reason.trim().length > 0
            ? {
                ...cand.rationaleJson,
                dismissReason: input.reason.trim().slice(0, 500),
              }
            : cand.rationaleJson;

        await tx
          .update(duplicateCandidates)
          .set({
            moderatorDecision: 'dismissed',
            resolvedAt: now,
            rationaleJson: nextRationale,
          })
          .where(
            and(
              eq(duplicateCandidates.id, cand.id),
              eq(duplicateCandidates.moderatorDecision, 'pending'),
            ),
          );

        return {
          ok: true as const,
          data: DismissDuplicateResponseSchema.parse({
            candidateId: cand.id,
            moderatorDecision: 'dismissed',
            resolvedAtIso: now.toISOString(),
          }),
        };
      });
    },

    async performIssueAction(input) {
      if (input.actorRole !== 'moderators') {
        return FORBIDDEN_MODERATOR_RESULT;
      }
      const db = await getPgDb();
      const now = new Date();
      const trimmedNote = input.note?.trim() ?? '';

      if (
        input.action === 'reject' &&
        trimmedNote.length < MODERATION_REASON_MIN_LENGTH
      ) {
        return {
          ok: false,
          error: {
            code: 'VALIDATION_ERROR',
            message: `Rejection reason must be at least ${MODERATION_REASON_MIN_LENGTH} characters.`,
          },
        };
      }
      if (input.action === 'transition') {
        if (!input.nextStatus) {
          return {
            ok: false,
            error: {
              code: 'VALIDATION_ERROR',
              message: 'nextStatus is required for stage transitions.',
            },
          };
        }
        if (trimmedNote.length < MODERATION_NOTE_MIN_LENGTH) {
          return {
            ok: false,
            error: {
              code: 'VALIDATION_ERROR',
              message: `Status note must be at least ${MODERATION_NOTE_MIN_LENGTH} characters.`,
            },
          };
        }
      }

      try {
        return await db.transaction(async (tx) => {
          const cond = UUID_RE.test(input.issueId)
            ? or(
                eq(canonicalIssues.id, input.issueId),
                eq(canonicalIssues.publicKey, input.issueId),
              )
            : eq(canonicalIssues.publicKey, input.issueId);

          const [issue] = await tx
            .select()
            .from(canonicalIssues)
            .where(cond)
            .limit(1);

          if (!issue) {
            return {
              ok: false as const,
              error: { code: 'NOT_FOUND' as const, message: 'Issue not found.' },
            };
          }
          if (issue.workflowStatus === 'merged') {
            return {
              ok: false as const,
              error: {
                code: 'CONFLICT' as const,
                message: 'Cannot modify a merged issue. Unmerge it first.',
              },
            };
          }
          if (
            input.action === 'transition' &&
            input.nextStatus &&
            !canTransitionWorkflowStatus(issue.workflowStatus, input.nextStatus)
          ) {
            return {
              ok: false as const,
              error: {
                code: 'CONFLICT' as const,
                message: `Cannot transition from ${issue.workflowStatus} to ${input.nextStatus}.`,
              },
            };
          }

          // W-02: Validate closingPhotoInferenceId belongs to issue.id & taskType='closing_photo_check'
          let verifiedInferenceId: string | null = null;
          if (input.closingPhotoInferenceId) {
            const [inf] = await tx
              .select({
                id: aiInferences.id,
                canonicalIssueId: aiInferences.canonicalIssueId,
                taskType: aiInferences.taskType,
              })
              .from(aiInferences)
              .where(eq(aiInferences.id, input.closingPhotoInferenceId))
              .limit(1);

            if (
              !inf ||
              inf.canonicalIssueId !== issue.id ||
              inf.taskType !== 'closing_photo_check'
            ) {
              return {
                ok: false as const,
                error: {
                  code: 'VALIDATION_ERROR' as const,
                  message:
                    'Invalid closingPhotoInferenceId for this canonical issue.',
                },
              };
            }
            verifiedInferenceId = inf.id;
          }

          const locked = await tx
            .update(canonicalIssues)
            .set({
              version: sql`${canonicalIssues.version} + 1`,
              updatedAt: now,
            })
            .where(
              and(
                eq(canonicalIssues.id, issue.id),
                eq(canonicalIssues.version, input.expectedVersion),
              ),
            )
            .returning({ id: canonicalIssues.id });

          if (locked.length === 0) {
            throw new ModerationConflictError(
              'Issue was updated concurrently. Refresh and try again.',
            );
          }

          const actor = await upsertPgActorProfile(tx, input, now);
          const statusFrom = issue.workflowStatus;

          let attachedEvidenceId: string | null = null;
          let rawEvidenceUuid: string | null = null;
          if (input.closingPhotoKey) {
            if (!validateScopedStorageKey(input.closingPhotoKey, 'photo')) {
              return {
                ok: false as const,
                error: {
                  code: 'VALIDATION_ERROR' as const,
                  message: 'Invalid scoped closing photo storage key.',
                },
              };
            }
            rawEvidenceUuid = crypto.randomUUID();
            attachedEvidenceId = `ev-close-${rawEvidenceUuid.slice(0, 8)}`;
            await tx.insert(evidenceItems).values({
              id: rawEvidenceUuid,
              publicKey: attachedEvidenceId,
              reportId: null,
              canonicalIssueId: issue.id,
              reporterId: actor.id,
              mediaType: 'photo',
              language: 'en',
              originalText: trimmedNote || 'Resolution proof photo attached.',
              normalizedTextEn: trimmedNote || 'Resolution proof photo attached.',
              s3Key: input.closingPhotoKey,
              publicAssetPath: null,
              transcriptText: null,
              embedding: null,
              embeddingModel: 'embedding-unavailable',
              hideNamePublicly: false,
              isOriginalEvidence: false,
              createdAt: now,
            });
          }

          let nextStatus: WorkflowStatus = issue.workflowStatus;
          let nextResolutionNote = issue.resolutionNote;
          let eventType = 'status_changed';
          let summary = '';

          if (input.action === 'verify') {
            eventType = 'report_verified';
            summary =
              'Moderator verified the report and evidence on the public timeline.';
            if (issue.workflowStatus === 'reported') {
              nextStatus = 'needs_review';
            }
          } else if (input.action === 'reject') {
            nextStatus = 'rejected';
            nextResolutionNote = trimmedNote;
            eventType = 'issue_rejected';
            summary =
              'Moderator rejected this issue; evidence record preserved.';
          } else if (input.nextStatus) {
            nextStatus = input.nextStatus;
            eventType =
              nextStatus === 'resolved' ? 'issue_resolved' : 'status_changed';
            // W-03: resolutionNote only on resolved / cleared on reopened / unchanged otherwise
            if (nextStatus === 'resolved') {
              nextResolutionNote = trimmedNote;
              summary =
                'Issue marked resolved with moderator verification note.';
            } else if (nextStatus === 'reopened') {
              nextResolutionNote = null;
              summary = 'Issue reopened by moderator for follow-up review.';
            } else {
              summary = `Workflow status updated from ${statusFrom} to ${nextStatus}.`;
            }
          }

          const nextOpen311 = syncOpen311Status(nextStatus);
          let nextEvidenceCount = parseDbNumber(issue.evidenceCount, 0);

          if (rawEvidenceUuid) {
            const evidenceRows = await tx
              .select({ reporterId: evidenceItems.reporterId })
              .from(evidenceItems)
              .where(eq(evidenceItems.canonicalIssueId, issue.id));
            const metrics = recomputeMetricsFromRows({
              severity: parseDbNumber(issue.severity, 3),
              evidenceRows,
              confirmCount: parseDbNumber(issue.confirmCount, 0),
            });
            nextEvidenceCount = metrics.evidenceCount;
            await tx
              .update(canonicalIssues)
              .set({
                workflowStatus: nextStatus,
                open311Status: nextOpen311,
                resolutionNote: nextResolutionNote,
                evidenceCount: metrics.evidenceCount,
                uniqueReporters: metrics.uniqueReporters,
                corroborationScore: metrics.corroborationScore,
                priorityIndex: metrics.priorityIndex,
                updatedAt: now,
              })
              .where(eq(canonicalIssues.id, issue.id));
          } else {
            await tx
              .update(canonicalIssues)
              .set({
                workflowStatus: nextStatus,
                open311Status: nextOpen311,
                resolutionNote: nextResolutionNote,
                updatedAt: now,
              })
              .where(eq(canonicalIssues.id, issue.id));
          }

          const payloadJson: Record<string, unknown> = {};
          if (rawEvidenceUuid) {
            payloadJson.evidenceItemId = rawEvidenceUuid;
          }
          if (verifiedInferenceId) {
            payloadJson.aiInferenceId = verifiedInferenceId;
          }

          const timelineEventId = crypto.randomUUID();
          await tx.insert(issueTimelineEvents).values({
            id: timelineEventId,
            canonicalIssueId: issue.id,
            eventType,
            visibility: 'public',
            actorUserId: actor.id,
            actorLabel: actor.displayName,
            hideActorName: false,
            summary,
            originalText: null,
            normalizedTextEn: null,
            language: 'en',
            payloadJson,
            statusFrom,
            statusTo: nextStatus,
            statusNotes: trimmedNote || null,
            createdAt: now,
          });

          return {
            ok: true as const,
            data: ModeratorActionResponseSchema.parse({
              issueId: issue.publicKey,
              action: input.action,
              workflowStatus: nextStatus,
              open311Status: nextOpen311,
              version: input.expectedVersion + 1,
              evidenceCount: nextEvidenceCount,
              resolutionNote: nextResolutionNote,
              attachedEvidenceId,
              timelineEventId,
              updatedAtIso: now.toISOString(),
            }),
          };
        });
      } catch (error) {
        if (error instanceof ModerationConflictError) {
          return {
            ok: false,
            error: { code: 'CONFLICT', message: error.message },
          };
        }
        throw error;
      }
    },

    async overrideIssueAi(input) {
      if (input.actorRole !== 'moderators') {
        return FORBIDDEN_MODERATOR_RESULT;
      }
      const overrideNote = input.overrideNote.trim();
      if (overrideNote.length < MODERATION_OVERRIDE_NOTE_MIN_LENGTH) {
        return {
          ok: false,
          error: {
            code: 'VALIDATION_ERROR',
            message: `Override note must be at least ${MODERATION_OVERRIDE_NOTE_MIN_LENGTH} characters.`,
          },
        };
      }
      if (input.category === undefined && input.severity === undefined) {
        return {
          ok: false,
          error: {
            code: 'VALIDATION_ERROR',
            message: 'Provide at least one of category or severity to override.',
          },
        };
      }

      const db = await getPgDb();
      const now = new Date();

      try {
        return await db.transaction(async (tx) => {
          const cond = UUID_RE.test(input.issueId)
            ? or(
                eq(canonicalIssues.id, input.issueId),
                eq(canonicalIssues.publicKey, input.issueId),
              )
            : eq(canonicalIssues.publicKey, input.issueId);

          const [issue] = await tx
            .select()
            .from(canonicalIssues)
            .where(cond)
            .limit(1);

          if (!issue) {
            return {
              ok: false as const,
              error: { code: 'NOT_FOUND' as const, message: 'Issue not found.' },
            };
          }
          if (issue.workflowStatus === 'merged') {
            return {
              ok: false as const,
              error: {
                code: 'CONFLICT' as const,
                message: 'Cannot override AI on a merged issue.',
              },
            };
          }

          const locked = await tx
            .update(canonicalIssues)
            .set({
              version: sql`${canonicalIssues.version} + 1`,
              updatedAt: now,
            })
            .where(
              and(
                eq(canonicalIssues.id, issue.id),
                eq(canonicalIssues.version, input.expectedVersion),
              ),
            )
            .returning({ id: canonicalIssues.id });

          if (locked.length === 0) {
            throw new ModerationConflictError(
              'Issue was updated concurrently. Refresh and try again.',
            );
          }

          const actor = await upsertPgActorProfile(tx, input, now);
          const previousCategory = issue.category;
          const previousSeverity = parseDbNumber(issue.severity, 3);
          const nextCategory = input.category ?? issue.category;
          const nextSeverity = input.severity ?? previousSeverity;

          const evidenceRows = await tx
            .select({ reporterId: evidenceItems.reporterId })
            .from(evidenceItems)
            .where(eq(evidenceItems.canonicalIssueId, issue.id));
          const metrics = recomputeMetricsFromRows({
            severity: nextSeverity,
            evidenceRows,
            confirmCount: parseDbNumber(issue.confirmCount, 0),
          });

          await tx
            .update(canonicalIssues)
            .set({
              category: nextCategory,
              severity: nextSeverity,
              evidenceCount: metrics.evidenceCount,
              uniqueReporters: metrics.uniqueReporters,
              corroborationScore: metrics.corroborationScore,
              priorityIndex: metrics.priorityIndex,
              updatedAt: now,
            })
            .where(eq(canonicalIssues.id, issue.id));

          // D-08: ONLY update overrideByUserId & overrideNote; NEVER overwrite outputJson/factorsJson
          const issueInferences = await tx
            .select({
              id: aiInferences.id,
              taskType: aiInferences.taskType,
              createdAt: aiInferences.createdAt,
            })
            .from(aiInferences)
            .where(eq(aiInferences.canonicalIssueId, issue.id));

          const targetInf = selectOverrideTargetInference(
            issueInferences.map((row) => ({
              ...row,
              createdAtIso: row.createdAt.toISOString(),
            })),
          );

          if (targetInf) {
            await tx
              .update(aiInferences)
              .set({
                overrideByUserId: actor.id,
                overrideNote,
              })
              .where(eq(aiInferences.id, targetInf.id));
          }

          const timelineEventId = crypto.randomUUID();
          await tx.insert(issueTimelineEvents).values({
            id: timelineEventId,
            canonicalIssueId: issue.id,
            eventType: 'ai_overridden',
            visibility: 'public',
            actorUserId: actor.id,
            actorLabel: actor.displayName,
            hideActorName: false,
            summary: `Moderator overrode AI classification (${previousCategory}→${nextCategory}, S${previousSeverity}→S${nextSeverity}).`,
            originalText: null,
            normalizedTextEn: null,
            language: 'en',
            payloadJson: {
              ...(targetInf ? { aiInferenceId: targetInf.id } : {}),
              previousCategory,
              nextCategory,
              previousSeverity,
              nextSeverity,
            },
            statusFrom: null,
            statusTo: null,
            statusNotes: overrideNote,
            createdAt: now,
          });

          return {
            ok: true as const,
            data: OverrideIssueAiResponseSchema.parse({
              issueId: issue.publicKey,
              category: nextCategory,
              severity: nextSeverity,
              priorityIndex: metrics.priorityIndex,
              corroborationScore: metrics.corroborationScore,
              version: input.expectedVersion + 1,
              aiInferenceId: targetInf?.id ?? null,
              isHumanOverridden: Boolean(targetInf),
              overrideNote,
              timelineEventId,
              updatedAtIso: now.toISOString(),
            }),
          };
        });
      } catch (error) {
        if (error instanceof ModerationConflictError) {
          return {
            ok: false,
            error: { code: 'CONFLICT', message: error.message },
          };
        }
        throw error;
      }
    },

    async recordClosingPhotoCheck(input) {
      const db = await getPgDb();
      const now = new Date();
      const cond = UUID_RE.test(input.issueId)
        ? or(
            eq(canonicalIssues.id, input.issueId),
            eq(canonicalIssues.publicKey, input.issueId),
          )
        : eq(canonicalIssues.publicKey, input.issueId);

      const [issue] = await db
        .select({ id: canonicalIssues.id })
        .from(canonicalIssues)
        .where(cond)
        .limit(1);

      if (!issue) {
        return {
          ok: false,
          error: { code: 'NOT_FOUND', message: 'Issue not found.' },
        };
      }

      const inferenceId = crypto.randomUUID();
      await db.insert(aiInferences).values({
        id: inferenceId,
        reportId: null,
        canonicalIssueId: issue.id,
        taskType: 'closing_photo_check',
        modelId: input.provenance.modelId,
        promptVersion: input.provenance.promptVersion,
        mode: input.provenance.mode,
        confidence: input.assessment.confidence,
        factorsJson: {
          factors: input.assessment.factors,
          flags: input.assessment.flags,
          assessment: input.assessment.assessment,
          rationale: input.assessment.rationale,
          ...(input.photoSha256 ? { photoSha256: input.photoSha256 } : {}),
        },
        outputJson: { ...input.assessment },
        overrideByUserId: null,
        overrideNote: null,
        createdAt: now,
      });

      return {
        ok: true,
        data: { inferenceId, createdAtIso: now.toISOString() },
      };
    },

    async getIssueEvidencePhotoContext(input) {
      const db = await getPgDb();
      const cond = UUID_RE.test(input.issueId)
        ? or(
            eq(canonicalIssues.id, input.issueId),
            eq(canonicalIssues.publicKey, input.issueId),
          )
        : eq(canonicalIssues.publicKey, input.issueId);

      const [issue] = await db
        .select({
          id: canonicalIssues.id,
          publicKey: canonicalIssues.publicKey,
          title: canonicalIssues.title,
          summaryEn: canonicalIssues.summaryEn,
          category: canonicalIssues.category,
          areaLabel: canonicalIssues.areaLabel,
        })
        .from(canonicalIssues)
        .where(cond)
        .limit(1);

      if (!issue) {
        return {
          ok: false,
          error: { code: 'NOT_FOUND', message: 'Issue not found.' },
        };
      }

      const rows = await db
        .select({ s3Key: evidenceItems.s3Key })
        .from(evidenceItems)
        .where(
          and(
            eq(evidenceItems.canonicalIssueId, issue.id),
            isNotNull(evidenceItems.s3Key),
          ),
        );

      return {
        ok: true,
        data: {
          issueId: issue.id,
          publicKey: issue.publicKey,
          title: issue.title,
          summaryEn: issue.summaryEn,
          category: issue.category,
          areaLabel: issue.areaLabel,
          evidenceS3Keys: rows
            .map((r) => r.s3Key)
            .filter((k): k is string => Boolean(k)),
        },
      };
    },
  };
}
