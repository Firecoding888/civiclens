import { getLocalStore, saveLocalStore } from '@/core/adapters/local/store';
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
import type {
  AiPipelinePort,
  AuthPort,
  IssueRepository,
  ModerationRepository,
  ReportRepository,
  StoragePort,
} from '@/core/ports';
import type {
  DelhiNcrSeedBundle,
  SeedCanonicalIssue,
} from '@/core/seed/delhi-ncr';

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

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function sortActiveIssues(
  issues: readonly SeedCanonicalIssue[],
): SeedCanonicalIssue[] {
  return [...issues].sort((a, b) => {
    const rankA = PRIORITY_RANK.get(a.publicKey) ?? Number.MAX_SAFE_INTEGER;
    const rankB = PRIORITY_RANK.get(b.publicKey) ?? Number.MAX_SAFE_INTEGER;
    if (rankA !== rankB) {
      return rankA - rankB;
    }
    return b.updatedAtIso.localeCompare(a.updatedAtIso);
  });
}

function formatSnippetAgeLabel(iso: string, referenceIso: string): string {
  const diffMs = Math.max(
    0,
    new Date(referenceIso).getTime() - new Date(iso).getTime(),
  );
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

function buildSampleIssueFromSeed(
  store: DelhiNcrSeedBundle,
  issue: SeedCanonicalIssue,
): SampleIssue {
  const userById = new Map(store.userProfiles.map((u) => [u.id, u]));
  const relatedEvidence = store.evidenceItems
    .filter((ev) => ev.canonicalIssueId === issue.id)
    .sort((a, b) => a.createdAtIso.localeCompare(b.createdAtIso));

  const snippets: ReportSnippet[] | undefined =
    relatedEvidence.length > 0 && issue.isCanonicalHighlight
      ? relatedEvidence.map((ev) => {
          const author = userById.get(ev.reporterId);
          return {
            id: ev.publicKey,
            language: ev.language,
            text: ev.originalText,
            submittedAgoLabel: formatSnippetAgeLabel(
              ev.createdAtIso,
              issue.updatedAtIso,
            ),
            authorLabel: maskAuthorName({
              displayName: author?.displayName ?? 'Verified Resident',
              profileHideNamePublicly: author?.hideNamePublicly ?? false,
              reportHideNamePublicly: ev.hideNamePublicly,
              locale: 'en',
            }),
          };
        })
      : undefined;

  return SampleIssueSchema.parse({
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
    updatedAtIso: issue.updatedAtIso,
    ...(issue.isCanonicalHighlight ? { isCanonicalHighlight: true } : {}),
    ...(snippets ? { snippets } : {}),
  });
}

function buildPublicIssueFromSeed(
  store: DelhiNcrSeedBundle,
  issue: SeedCanonicalIssue,
  locale: 'en' | 'hi',
): PublicIssueDTO {
  const userById = new Map(store.userProfiles.map((u) => [u.id, u]));
  const issueKeyById = new Map(
    store.canonicalIssues.map((row) => [row.id, row.publicKey]),
  );

  const evidenceItems = store.evidenceItems
    .filter((ev) => ev.canonicalIssueId === issue.id)
    .sort((a, b) => a.createdAtIso.localeCompare(b.createdAtIso))
    .map((ev) => {
      const author = userById.get(ev.reporterId);
      return {
        publicKey: ev.publicKey,
        mediaType: ev.mediaType,
        language: ev.language,
        originalText: ev.originalText,
        normalizedTextEn: ev.normalizedTextEn,
        publicAssetPath: ev.publicAssetPath,
        transcriptText: ev.transcriptText,
        authorLabel: maskAuthorName({
          displayName: author?.displayName ?? 'Verified Resident',
          profileHideNamePublicly: author?.hideNamePublicly ?? false,
          reportHideNamePublicly: ev.hideNamePublicly,
          locale,
        }),
        createdAtIso: ev.createdAtIso,
      };
    });

  const timelineEvents = store.issueTimelineEvents
    .filter(
      (event) =>
        event.canonicalIssueId === issue.id && event.visibility === 'public',
    )
    .sort((a, b) => a.createdAtIso.localeCompare(b.createdAtIso))
    .map((event) => {
      const actor = event.actorUserId
        ? userById.get(event.actorUserId)
        : undefined;
      return {
        id: event.id,
        eventType: event.eventType,
        visibility: event.visibility,
        actorLabel: maskAuthorName({
          displayName: actor?.displayName ?? event.actorLabel,
          profileHideNamePublicly: actor?.hideNamePublicly ?? false,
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
        createdAtIso: event.createdAtIso,
      };
    });

  return toPublicIssueDTO({
    issue,
    mergedIntoPublicKey: issue.mergedIntoIssueId
      ? (issueKeyById.get(issue.mergedIntoIssueId) ?? null)
      : null,
    evidenceItems,
    timelineEvents,
  });
}

function findSeedIssue(
  store: DelhiNcrSeedBundle,
  id: string,
): SeedCanonicalIssue | undefined {
  return store.canonicalIssues.find(
    (issue) => issue.publicKey === id || issue.id === id,
  );
}

export function createLocalIssueRepository(): IssueRepository {
  return {
    async getImpactStats(): Promise<ImpactStats> {
      const store = getLocalStore();
      const activeIssues = store.canonicalIssues.filter(
        (issue) => issue.workflowStatus !== 'merged',
      );
      return computeImpactStats(activeIssues);
    },

    async listSampleIssues(limit = 3): Promise<SampleIssue[]> {
      const store = getLocalStore();
      const activeIssues = sortActiveIssues(
        store.canonicalIssues.filter(
          (issue) =>
            issue.workflowStatus !== 'merged' && issue.evidenceCount >= 1,
        ),
      );
      const safeLimit = Number.isFinite(limit)
        ? Math.max(0, Math.floor(limit))
        : 3;
      return activeIssues
        .slice(0, safeLimit)
        .map((issue) => buildSampleIssueFromSeed(store, issue));
    },

    async getIssueById(id: string): Promise<SampleIssue | null> {
      const parsedId = SafeIdSchema.safeParse(id);
      if (!parsedId.success) {
        return null;
      }
      const store = getLocalStore();
      const match = findSeedIssue(store, parsedId.data);
      if (!match || match.evidenceCount < 1) {
        return null;
      }
      return buildSampleIssueFromSeed(store, match);
    },

    async getConvergencePreview(): Promise<SampleIssue> {
      const store = getLocalStore();
      const activeIssues = sortActiveIssues(
        store.canonicalIssues.filter(
          (issue) =>
            issue.workflowStatus !== 'merged' && issue.evidenceCount >= 1,
        ),
      );
      const highlight =
        activeIssues.find((issue) => issue.publicKey === 'dl-rd-001') ??
        activeIssues.find((issue) => issue.isCanonicalHighlight) ??
        activeIssues[0];
      return buildSampleIssueFromSeed(store, highlight);
    },

    async listPublicIssues(options): Promise<PublicIssueDTO[]> {
      const store = getLocalStore();
      const includeMerged = Boolean(options?.includeMerged);
      const locale = options?.locale === 'hi' ? 'hi' : 'en';
      const limit =
        options?.limit !== undefined && Number.isFinite(options.limit)
          ? Math.max(0, Math.min(50, Math.floor(options.limit)))
          : 25;

      const filtered = sortActiveIssues(
        store.canonicalIssues.filter(
          (issue) => includeMerged || issue.workflowStatus !== 'merged',
        ),
      );
      return filtered
        .slice(0, limit)
        .map((issue) => buildPublicIssueFromSeed(store, issue, locale));
    },

    async getPublicIssueById(id, options): Promise<PublicIssueDTO | null> {
      const parsedId = SafeIdSchema.safeParse(id);
      if (!parsedId.success) {
        return null;
      }
      const store = getLocalStore();
      const match = findSeedIssue(store, parsedId.data);
      if (!match) {
        return null;
      }
      const locale = options?.locale === 'hi' ? 'hi' : 'en';
      return buildPublicIssueFromSeed(store, match, locale);
    },

    async listPublicMapIssues(): Promise<PublicMapPayload> {
      const store = getLocalStore();
      const activeIssues = store.canonicalIssues.filter(
        (issue) => issue.workflowStatus !== 'merged',
      );
      const mergedClusterCount =
        store.canonicalIssues.length - activeIssues.length;

      const previewByIssueId = new Map<string, string>();
      const sortedEvidence = [...store.evidenceItems]
        .filter((item) => item.publicAssetPath !== null)
        .sort((a, b) => a.createdAtIso.localeCompare(b.createdAtIso));
      for (const item of sortedEvidence) {
        if (item.publicAssetPath && !previewByIssueId.has(item.canonicalIssueId)) {
          previewByIssueId.set(item.canonicalIssueId, item.publicAssetPath);
        }
      }

      const features: MapFeature[] = sortActiveIssues(activeIssues).map(
        (issue) => ({
          type: 'Feature',
          geometry: {
            type: 'Point',
            coordinates: [issue.lng, issue.lat],
          },
          properties: {
            id: issue.publicKey,
            title: issue.title,
            language: issue.language,
            category: issue.category,
            open311Status: issue.open311Status,
            workflowStatus: issue.workflowStatus,
            severity: issue.severity,
            wardZone: issue.wardZone,
            areaLabel: issue.areaLabel,
            jurisdiction: issue.jurisdiction,
            evidenceCount: issue.evidenceCount,
            confirmCount: issue.confirmCount,
            previewAssetPath: previewByIssueId.get(issue.id) ?? null,
            createdAtIso: issue.createdAtIso,
            updatedAtIso: issue.updatedAtIso,
          },
        }),
      );

      const stats = computeImpactStats(activeIssues);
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
      const store = getLocalStore();
      const profile = store.userProfiles.find(
        (row) => row.cognitoSub === userId || row.id === userId,
      );
      if (!profile) {
        return createEmptyResidentDashboardDTO(null);
      }

      const issueById = new Map(
        store.canonicalIssues.map((row) => [row.id, row]),
      );
      const userById = new Map(store.userProfiles.map((row) => [row.id, row]));

      const resolveActiveIssue = (
        canonicalIssueId: string | null | undefined,
      ): SeedCanonicalIssue | null => {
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

      const residentReports = store.reports.filter(
        (report) => report.reporterId === profile.id,
      );
      const totalSubmittedReports = residentReports.length;

      const myReportCountByIssue = new Map<string, number>();
      const myActiveIssueById = new Map<string, SeedCanonicalIssue>();

      for (const report of residentReports) {
        if (!report.canonicalIssueId) {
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
        issue: SeedCanonicalIssue,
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
        updatedAtIso: issue.updatedAtIso,
      });

      const myReports: ResidentIssueRow[] = [...myActiveIssueById.values()]
        .sort((a, b) => b.updatedAtIso.localeCompare(a.updatedAtIso))
        .map((issue) => toIssueRow(issue, 'reported'));

      const followedActiveIssueById = new Map<string, SeedCanonicalIssue>();
      for (const confirmation of store.issueConfirmations) {
        if (confirmation.userId !== profile.id) {
          continue;
        }
        const activeIssue = resolveActiveIssue(confirmation.canonicalIssueId);
        if (!activeIssue) {
          continue;
        }
        followedActiveIssueById.set(activeIssue.id, activeIssue);
      }

      const followedIssues: ResidentIssueRow[] = [
        ...followedActiveIssueById.values(),
      ]
        .sort((a, b) => b.updatedAtIso.localeCompare(a.updatedAtIso))
        .map((issue) => toIssueRow(issue, 'confirmed'));

      const trackedIssueIds = new Set<string>([
        ...myActiveIssueById.keys(),
        ...followedActiveIssueById.keys(),
      ]);

      const recentActivity: ResidentActivityItem[] =
        trackedIssueIds.size === 0
          ? []
          : store.issueTimelineEvents
              .filter(
                (event) =>
                  event.visibility === 'public' &&
                  trackedIssueIds.has(event.canonicalIssueId),
              )
              .sort((a, b) => b.createdAtIso.localeCompare(a.createdAtIso))
              .slice(0, 20)
              .flatMap((event) => {
                const issue = issueById.get(event.canonicalIssueId);
                if (!issue) {
                  return [];
                }
                const actor = event.actorUserId
                  ? userById.get(event.actorUserId)
                  : undefined;
                return [
                  {
                    id: event.id,
                    issueId: issue.publicKey,
                    issueTitle: issue.title,
                    issueLanguage: issue.language,
                    eventType: event.eventType,
                    actorLabel: maskAuthorName({
                      displayName: actor?.displayName ?? event.actorLabel,
                      profileHideNamePublicly: actor?.hideNamePublicly ?? false,
                      reportHideNamePublicly: event.hideActorName,
                      locale: 'en',
                    }),
                    summary: event.summary,
                    statusTo: event.statusTo,
                    createdAtIso: event.createdAtIso,
                  },
                ];
              });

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

export function createLocalReportRepository(): ReportRepository {
  return {
    async submitDraft() {
      return {
        ok: false,
        error: {
          code: 'NOT_IMPLEMENTED',
          ownerPhase: 6,
          message:
            'Report submission ships in Phase 6 (AI Reporting Assistant).',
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
            'Resident report listings ship in Phase 4 (Resident Dashboard).',
        },
      };
    },
  };
}

export function createLocalModerationRepository(): ModerationRepository {
  return {
    async listTriageQueue() {
      return {
        ok: false,
        error: {
          code: 'NOT_IMPLEMENTED',
          ownerPhase: 9,
          message:
            'Moderation triage queue ships in Phase 9 (Moderation & Accountability).',
        },
      };
    },
    async transitionIssueStatus() {
      return {
        ok: false,
        error: {
          code: 'NOT_IMPLEMENTED',
          ownerPhase: 9,
          message:
            'Moderator status transitions ship in Phase 9 (Moderation & Accountability).',
        },
      };
    },
  };
}

export function createLocalAiPipelinePort(): AiPipelinePort {
  return {
    async classifyReport() {
      return {
        ok: false,
        error: {
          code: 'NOT_IMPLEMENTED',
          ownerPhase: 6,
          message:
            'Multimodal issue classification ships in Phase 6 (Bedrock/mock pipeline).',
        },
      };
    },
    async transcribeVoice() {
      return {
        ok: false,
        error: {
          code: 'NOT_IMPLEMENTED',
          ownerPhase: 6,
          message:
            'Voice transcription ships in Phase 6 (Amazon Transcribe/mock pipeline).',
        },
      };
    },
    async generateEmbedding() {
      return {
        ok: false,
        error: {
          code: 'NOT_IMPLEMENTED',
          ownerPhase: 7,
          message:
            'Cross-lingual embedding generation ships in Phase 7 (Deduplication Engine).',
        },
      };
    },
  };
}

export function createLocalStoragePort(): StoragePort {
  return {
    async createPresignedUpload() {
      return {
        ok: false,
        error: {
          code: 'NOT_IMPLEMENTED',
          ownerPhase: 2,
          message:
            'Presigned S3 upload URLs ship in Phase 2 (AWS Infrastructure).',
        },
      };
    },
    async getPublicReadUrl() {
      return {
        ok: false,
        error: {
          code: 'NOT_IMPLEMENTED',
          ownerPhase: 2,
          message: 'Evidence read URLs ship in Phase 2 (AWS Infrastructure).',
        },
      };
    },
  };
}

export function createLocalAuthPort(): AuthPort {
  return {
    async getCurrentSession() {
      return {
        ok: true,
        data: null,
      };
    },

    async getUserProfile(userId: string) {
      const store = getLocalStore();
      const profile = store.userProfiles.find(
        (row) => row.cognitoSub === userId || row.id === userId,
      );
      if (!profile) {
        return { ok: true, data: null };
      }
      return {
        ok: true,
        data: {
          userId: profile.id,
          displayName: profile.displayName,
          role: profile.role,
          hideNamePublicly: profile.hideNamePublicly,
        },
      };
    },

    async updateHideNamePublicly(userId, hideNamePublicly, defaults) {
      const store = getLocalStore();
      const existing = store.userProfiles.find(
        (row) => row.cognitoSub === userId || row.id === userId,
      );
      const nowIso = new Date().toISOString();

      if (existing) {
        existing.hideNamePublicly = hideNamePublicly;
        existing.updatedAtIso = nowIso;
        saveLocalStore(store);
        return {
          ok: true,
          data: { userId: existing.id, hideNamePublicly },
        };
      }

      const newId = UUID_RE.test(userId) ? userId : crypto.randomUUID();
      const cognitoSub = UUID_RE.test(userId) ? `local:${userId}` : userId;
      store.userProfiles.push({
        id: newId,
        cognitoSub,
        displayName: defaults?.displayName?.trim() || 'Resident',
        email: `${newId}@local.civiclens.invalid`,
        role: defaults?.role ?? 'residents',
        hideNamePublicly,
        isSeedPersona: false,
        createdAtIso: nowIso,
        updatedAtIso: nowIso,
      });
      saveLocalStore(store);

      return {
        ok: true,
        data: { userId: newId, hideNamePublicly },
      };
    },
  };
}
