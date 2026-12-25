import 'server-only';

import { and, asc, count, desc, eq, inArray, isNotNull, ne, or } from 'drizzle-orm';
import type { PgDatabase, PgQueryResultHKT } from 'drizzle-orm/pg-core';

import {
  computeMapAnalytics,
  PublicMapPayloadSchema,
  type MapFeature,
  type PublicMapPayload,
} from '@/core/domain/map-analytics';
import { computeImpactStats } from '@/core/domain/metrics';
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
  inferWardAndJurisdiction,
  PROMPT_VERSION,
  SubmitReportRequestSchema,
  SubmitReportResultSchema,
} from '@/core/domain/report-intake';
import type { AuthPort, IssueRepository, ReportRepository } from '@/core/ports';
import { createDb } from '@/db';
import * as schema from '@/db/schema';
import {
  aiInferences,
  canonicalIssues,
  evidenceItems,
  issueConfirmations,
  issueTimelineEvents,
  reports,
  userProfiles,
} from '@/db/schema';

type AnyCivicPgDb = PgDatabase<PgQueryResultHKT, typeof schema>;

function getPgDb(): AnyCivicPgDb {
  return createDb() as unknown as AnyCivicPgDb;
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
      updatedAt: Date;
    }>,
    locale: 'en' | 'hi',
  ): Promise<PublicIssueDTO[]> {
    if (rows.length === 0) {
      return [];
    }
    const db = createDb();
    const issueIds = rows.map((row) => row.id);

    const mergeTargetIds = Array.from(
      new Set(
        rows
          .map((row) => row.mergedIntoIssueId)
          .filter((id): id is string => Boolean(id)),
      ),
    );

    const [evRows, timelineRows, mergeTargetRows] = await Promise.all([
      db
        .select({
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
    for (const ev of evRows) {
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

    return rows.map((row) =>
      toPublicIssueDTO({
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
        timelineEvents: (timelineByIssue.get(row.id) ?? []).map((event) => ({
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
        })),
      }),
    );
  }

  return {
    async getImpactStats(): Promise<ImpactStats> {
      const db = createDb();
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
      const db = createDb();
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
      const db = createDb();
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
      const db = createDb();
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
      const db = createDb();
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
      const db = createDb();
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
      const db = createDb();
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
  };
}

export function createPostgresProfileOps(): Pick<
  AuthPort,
  'getUserProfile' | 'updateHideNamePublicly'
> {
  return {
    async getUserProfile(userId: string) {
      const db = createDb();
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
      const db = getPgDb();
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

/**
 * Transactional Drizzle PostgreSQL ReportRepository (DATA_SOURCE=aws).
 * Uses longitude-first geographyPoint4326({ lng, lat }) and leaves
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

    async submitReport(input) {
      const {
        reporterUserId,
        reporterDisplayName,
        reporterRole,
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
      const db = getPgDb();
      const now = new Date();
      const location = inferWardAndJurisdiction(
        data.lat,
        data.lng,
        data.suggestedAgency,
      );

      const saved = await db.transaction(async (tx) => {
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

        const canonicalIssueId = crypto.randomUUID();
        const reportId = crypto.randomUUID();
        const evidenceItemId = crypto.randomUUID();
        const aiInferenceId = crypto.randomUUID();
        const canonicalPublicKey = `usr-rpt-${reportId.slice(0, 8)}`;
        const point = { lng: data.lng, lat: data.lat };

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
          embedding: null,
          embeddingModel: 'pending-phase-7',
          evidenceCount: 1,
          confirmCount: 0,
          uniqueReporters: 1,
          corroborationScore: 1,
          priorityIndex: data.severity * 20,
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
          rawText:
            data.originalText || data.editedTranscript || data.normalizedSummaryEn,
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

        const mediaType = data.photoKey
          ? 'photo'
          : data.audioKey
            ? 'audio'
            : 'text';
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
          embedding: null,
          embeddingModel: 'pending-phase-7',
          hideNamePublicly: data.hideNamePublicly,
          isOriginalEvidence: true,
          createdAt: now,
        });

        const hasAiMetadata = Boolean(data.provenance || data.extraction);
        if (hasAiMetadata) {
          await tx.insert(aiInferences).values({
            id: aiInferenceId,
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
            aiInferenceId: hasAiMetadata ? aiInferenceId : null,
            jobId: data.jobId ?? null,
          },
          statusFrom: null,
          statusTo: 'reported',
          statusNotes: null,
          createdAt: now,
        });

        return SubmitReportResultSchema.parse({
          reportId,
          canonicalIssueId,
          canonicalPublicKey,
          evidenceItemId,
          aiInferenceId,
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
        });
      });

      return { ok: true, data: saved };
    },
  };
}
