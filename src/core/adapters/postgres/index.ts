import 'server-only';

import { and, asc, desc, eq, inArray, ne, or } from 'drizzle-orm';
import type { PgDatabase, PgQueryResultHKT } from 'drizzle-orm/pg-core';

import { computeImpactStats } from '@/core/domain/metrics';
import {
  mapWorkflowToSampleStatus,
  maskAuthorName,
  toPublicIssueDTO,
  type PublicIssueDTO,
} from '@/core/domain/public-dto';
import {
  SafeIdSchema,
  SampleIssueSchema,
  type ImpactStats,
  type ReportSnippet,
  type SampleIssue,
} from '@/core/domain/types';
import type { AuthPort, IssueRepository } from '@/core/ports';
import { createDb } from '@/db';
import * as schema from '@/db/schema';
import {
  canonicalIssues,
  evidenceItems,
  issueTimelineEvents,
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
