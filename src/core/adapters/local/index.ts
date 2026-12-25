import { getLocalStore, saveLocalStore } from '@/core/adapters/local/store';
import { createLocalAiPipelinePort } from '@/core/adapters/local/ai-pipeline';
import { createLocalStoragePort } from '@/core/adapters/local/upload-store';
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

export { createLocalAiPipelinePort, createLocalStoragePort };
import {
  computeMapAnalytics,
  PublicMapPayloadSchema,
  type MapFeature,
  type PublicMapPayload,
} from '@/core/domain/map-analytics';
import {
  BORDERLINE_FLOOR_SCORE,
  buildDuplicateFactorChips,
  CheckDuplicatesResponseSchema,
  computeHybridDuplicateScore,
  cosineSimilarity,
  createSemanticEmbedding,
  DUPLICATE_SCORER_VERSION,
  DuplicateCandidatePreviewSchema,
  effectiveSearchRadiusMeters,
  formatEmbeddingInputText,
  haversineDistanceMeters,
  isEligibleDuplicateTarget,
  isValidEmbeddingVector,
  MAX_DUPLICATE_PROMPT_CANDIDATES,
  routeDuplicateMatch,
  SEED_EMBEDDING_MODEL,
  UnlinkReportResultSchema,
  type CheckDuplicatesRequest,
  type CheckDuplicatesResponse,
  type DuplicateCandidatePreview,
  type DuplicateConfidenceTier,
} from '@/core/domain/duplicate-detection';
import {
  computeImpactStats,
  recomputeCanonicalMetrics,
  recomputeMetricsFromRows,
} from '@/core/domain/metrics';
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
  AuthPort,
  IssueRepository,
  ModerationRepository,
  ReportRepository,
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

const SAFE_SEED_ASSET_RE = /^\/seed-evidence\/[a-zA-Z0-9_-]+\.svg$/;

function sanitizePreviewAssetPath(
  value: string | null | undefined,
): string | null {
  if (!value || !SAFE_SEED_ASSET_RE.test(value)) {
    return null;
  }
  return value;
}

interface ScoredLocalCandidate {
  preview: DuplicateCandidatePreview;
  issue: SeedCanonicalIssue;
  isBorderlineQueue: boolean;
}

interface LocalCandidateScoringResult {
  routingBand: DuplicateConfidenceTier;
  topCandidates: ScoredLocalCandidate[];
  borderlineCandidates: ScoredLocalCandidate[];
  allScored: ScoredLocalCandidate[];
  activeModelId: string;
  vectorCheckAvailable: boolean;
}

function getFirstPreviewAssetForIssue(
  store: DelhiNcrSeedBundle,
  canonicalIssueId: string,
): string | null {
  const first = store.evidenceItems
    .filter(
      (item) =>
        item.canonicalIssueId === canonicalIssueId &&
        item.publicAssetPath !== null,
    )
    .sort((a, b) => a.createdAtIso.localeCompare(b.createdAtIso))[0];
  return sanitizePreviewAssetPath(first?.publicAssetPath ?? null);
}

function scoreLocalCandidates(
  store: DelhiNcrSeedBundle,
  input: CheckDuplicatesRequest & {
    queryEmbedding: { vector: number[]; modelId: string } | null;
    now?: Date;
  },
): LocalCandidateScoringResult {
  const now = input.now ?? new Date();
  const queryEmbedding =
    input.queryEmbedding && isValidEmbeddingVector(input.queryEmbedding.vector)
      ? input.queryEmbedding
      : null;
  const activeModelId = queryEmbedding?.modelId ?? 'embedding-unavailable';
  const vectorCheckAvailable = Boolean(queryEmbedding);

  const scored: ScoredLocalCandidate[] = [];

  for (const issue of store.canonicalIssues) {
    if (!isEligibleDuplicateTarget(issue.workflowStatus, issue.updatedAtIso, now)) {
      continue;
    }

    const geoDistanceMeters = haversineDistanceMeters(
      input.lat,
      input.lng,
      issue.lat,
      issue.lng,
    );
    const effectiveRadius = effectiveSearchRadiusMeters(
      input.category,
      issue.category,
    );
    if (geoDistanceMeters > effectiveRadius) {
      continue;
    }

    const vectorMatchesModel = Boolean(
      queryEmbedding &&
        isValidEmbeddingVector(issue.embedding) &&
        issue.embeddingModel === queryEmbedding.modelId,
    );
    const vectorSimilarity = vectorMatchesModel
      ? cosineSimilarity(queryEmbedding!.vector, issue.embedding)
      : null;

    const score = computeHybridDuplicateScore({
      queryCategory: input.category,
      candidateCategory: issue.category,
      geoDistanceMeters,
      vectorSimilarity,
      vectorMatchesModel,
      updatedAtIso: issue.updatedAtIso,
      now,
    });

    const routing = routeDuplicateMatch({
      combinedScore: score.combinedScore,
      categoryMatch: score.categoryMatch,
      geoDistanceMeters,
      queryCategory: input.category,
      candidateWorkflowStatus: issue.workflowStatus,
      vectorMatchesModel,
    });

    const factors = buildDuplicateFactorChips({
      categoryMatch: score.categoryMatch,
      geoDistanceMeters,
      vectorSimilarity: score.vectorScore,
      vectorExcluded: score.vectorExcluded,
      workflowStatus: issue.workflowStatus,
    });

    const preview = DuplicateCandidatePreviewSchema.parse({
      canonicalIssueId: issue.id,
      publicKey: issue.publicKey,
      title: issue.title,
      category: issue.category,
      workflowStatus: issue.workflowStatus,
      open311Status: issue.open311Status,
      severity: issue.severity,
      wardZone: issue.wardZone,
      areaLabel: issue.areaLabel,
      jurisdiction: issue.jurisdiction,
      evidenceCount: issue.evidenceCount,
      confirmCount: issue.confirmCount,
      previewAssetPath: getFirstPreviewAssetForIssue(store, issue.id),
      geoDistanceMeters: Number(geoDistanceMeters.toFixed(1)),
      vectorSimilarity: score.vectorScore,
      combinedScore: score.combinedScore,
      categoryMatch: score.categoryMatch,
      confidenceTier: routing.confidenceTier,
      embeddingModel: issue.embeddingModel,
      vectorExcluded: score.vectorExcluded,
      downgradedFromAutoLink: routing.downgradedFromAutoLink,
      factors,
      updatedAtIso: issue.updatedAtIso,
    });

    scored.push({
      preview,
      issue,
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
  let topCandidates: ScoredLocalCandidate[] = [];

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
    vectorCheckAvailable,
  };
}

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

  const sortedEvidenceRows = store.evidenceItems
    .filter((ev) => ev.canonicalIssueId === issue.id)
    .sort((a, b) => a.createdAtIso.localeCompare(b.createdAtIso));

  const evidenceRowById = new Map(sortedEvidenceRows.map((ev) => [ev.id, ev]));

  const evidenceItems = sortedEvidenceRows.map((ev) => {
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

  const issueInferences = store.aiInferences.filter(
    (inf) => inf.canonicalIssueId === issue.id,
  );
  const inferenceById = new Map(issueInferences.map((inf) => [inf.id, inf]));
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

  const timelineEvents: TimelineDraft[] = store.issueTimelineEvents
    .filter(
      (event) =>
        event.canonicalIssueId === issue.id && event.visibility === 'public',
    )
    .map((event) => {
      const actor = event.actorUserId
        ? userById.get(event.actorUserId)
        : undefined;
      const payload = event.payloadJson;

      let aiProvenance: PublicAiProvenance | undefined;
      const rawInferenceId =
        payload && typeof payload.aiInferenceId === 'string'
          ? payload.aiInferenceId
          : null;
      if (rawInferenceId) {
        const matchedInference = inferenceById.get(rawInferenceId);
        if (matchedInference) {
          linkedInferenceIds.add(matchedInference.id);
          aiProvenance = toPublicAiProvenance({
            taskType: matchedInference.taskType,
            modelId: matchedInference.modelId,
            promptVersion: matchedInference.promptVersion,
            mode: matchedInference.mode,
            confidence: matchedInference.confidence,
            factorsJson: matchedInference.factorsJson,
            overrideByUserId: matchedInference.overrideByUserId,
            overrideNote: matchedInference.overrideNote,
          });
        }
      }

      const rawEvidenceId =
        payload && typeof payload.evidenceItemId === 'string'
          ? payload.evidenceItemId
          : null;
      const matchedEvidence = rawEvidenceId
        ? evidenceRowById.get(rawEvidenceId)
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
        ...(aiProvenance ? { aiProvenance } : {}),
        ...(matchedEvidence
          ? {
              mediaType: matchedEvidence.mediaType,
              publicAssetPath: matchedEvidence.publicAssetPath,
              evidenceKey: matchedEvidence.publicKey,
            }
          : {}),
      };
    });

  for (const inf of issueInferences) {
    if (linkedInferenceIds.has(inf.id)) {
      continue;
    }
    const isDuplicateMatch = inf.taskType === 'duplicate_match';
    timelineEvents.push({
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
      createdAtIso: inf.createdAtIso,
      aiProvenance: toPublicAiProvenance({
        taskType: inf.taskType,
        modelId: inf.modelId,
        promptVersion: inf.promptVersion,
        mode: inf.mode,
        confidence: inf.confidence,
        factorsJson: inf.factorsJson,
        overrideByUserId: inf.overrideByUserId,
        overrideNote: inf.overrideNote,
      }),
    });
  }

  timelineEvents.sort(compareTimelineEventsChronological);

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

    async getIssueViewerState(id, viewer): Promise<IssueViewerState> {
      const parsedId = SafeIdSchema.safeParse(id);
      if (!parsedId.success) {
        return createAnonymousViewerState();
      }
      const store = getLocalStore();
      const issue = findSeedIssue(store, parsedId.data);
      if (!issue) {
        return createAnonymousViewerState();
      }
      const profile = store.userProfiles.find(
        (row) => row.cognitoSub === viewer.userId || row.id === viewer.userId,
      );
      const isConfirmed = profile
        ? store.issueConfirmations.some(
            (row) =>
              row.userId === profile.id && row.canonicalIssueId === issue.id,
          )
        : false;
      const hasAuthoredReport = profile
        ? store.reports.some(
            (row) =>
              row.reporterId === profile.id &&
              row.canonicalIssueId === issue.id,
          )
        : false;
      const isModerator = viewer.groups.includes('moderators');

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

      const store = getLocalStore();
      const issue = findSeedIssue(store, parsedId.data);
      if (!issue) {
        return {
          ok: false,
          error: {
            code: 'NOT_FOUND',
            message: 'Canonical issue not found.',
          },
        };
      }
      if (
        issue.workflowStatus === 'merged' ||
        issue.workflowStatus === 'rejected'
      ) {
        return {
          ok: false,
          error: {
            code: 'CONFLICT',
            message:
              'Cannot confirm or follow a merged or rejected canonical issue.',
          },
        };
      }

      const nowIso = new Date().toISOString();
      let profile = store.userProfiles.find(
        (row) => row.cognitoSub === input.userId || row.id === input.userId,
      );
      if (!profile) {
        const newProfileId = UUID_RE.test(input.userId)
          ? input.userId
          : crypto.randomUUID();
        const cognitoSub = UUID_RE.test(input.userId)
          ? `local:${input.userId}`
          : input.userId;
        profile = {
          id: newProfileId,
          cognitoSub,
          displayName: input.displayName.trim() || 'Resident',
          email: `${newProfileId}@local.civiclens.invalid`,
          role: input.role,
          hideNamePublicly: false,
          isSeedPersona: false,
          createdAtIso: nowIso,
          updatedAtIso: nowIso,
        };
        store.userProfiles.push(profile);
      }

      const existingIdx = store.issueConfirmations.findIndex(
        (row) =>
          row.userId === profile.id && row.canonicalIssueId === issue.id,
      );

      let didChange = false;
      let isConfirmed = existingIdx >= 0;

      if (input.action === 'confirm') {
        if (existingIdx < 0) {
          store.issueConfirmations.push({
            id: crypto.randomUUID(),
            userId: profile.id,
            canonicalIssueId: issue.id,
            createdAtIso: nowIso,
          });
          issue.confirmCount += 1;
          didChange = true;
          isConfirmed = true;
        }
      } else if (existingIdx >= 0) {
        store.issueConfirmations.splice(existingIdx, 1);
        issue.confirmCount = Math.max(0, issue.confirmCount - 1);
        didChange = true;
        isConfirmed = false;
      }

      const evidenceRows = store.evidenceItems.filter(
        (ev) => ev.canonicalIssueId === issue.id,
      );
      const metrics = recomputeMetricsFromRows({
        severity: issue.severity,
        evidenceRows,
        confirmCount: issue.confirmCount,
      });

      if (didChange) {
        issue.confirmCount = metrics.confirmCount;
        issue.uniqueReporters = metrics.uniqueReporters;
        issue.corroborationScore = metrics.corroborationScore;
        issue.priorityIndex = metrics.priorityIndex;
        issue.version += 1;
        issue.updatedAtIso = nowIso;
        saveLocalStore(store);
      }

      const data: ConfirmIssueResponse = ConfirmIssueResponseSchema.parse({
        issueId: issue.publicKey,
        isConfirmed,
        confirmCount: issue.confirmCount,
        evidenceCount: issue.evidenceCount,
        uniqueReporters: issue.uniqueReporters,
        corroborationScore: issue.corroborationScore,
        priorityIndex: issue.priorityIndex,
        version: issue.version,
        updatedAtIso: issue.updatedAtIso,
      });

      return { ok: true, data };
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

      const store = getLocalStore();
      const issue = findSeedIssue(store, parsedId.data);
      if (!issue) {
        return {
          ok: false,
          error: {
            code: 'NOT_FOUND',
            message: 'Canonical issue not found.',
          },
        };
      }

      let profile = store.userProfiles.find(
        (row) => row.cognitoSub === input.userId || row.id === input.userId,
      );

      const isModerator = input.groups.includes('moderators');
      const isAuthor = profile
        ? store.reports.some(
            (row) =>
              row.reporterId === profile!.id &&
              row.canonicalIssueId === issue.id,
          )
        : false;
      const isConfirmer = profile
        ? store.issueConfirmations.some(
            (row) =>
              row.userId === profile!.id && row.canonicalIssueId === issue.id,
          )
        : false;

      if (!isModerator && !isAuthor && !isConfirmer) {
        return {
          ok: false,
          error: {
            code: 'FORBIDDEN',
            message:
              'Only report authors, confirmers, or moderators can reopen a resolved issue.',
          },
        };
      }

      if (issue.workflowStatus !== 'resolved') {
        return {
          ok: false,
          error: {
            code: 'CONFLICT',
            message: 'Only resolved issues can be reopened.',
          },
        };
      }

      if (issue.version !== input.expectedVersion) {
        return {
          ok: false,
          error: {
            code: 'CONFLICT',
            message:
              'Issue version changed concurrently. Refresh and try again.',
          },
        };
      }

      const nowIso = new Date().toISOString();
      if (!profile) {
        const newProfileId = UUID_RE.test(input.userId)
          ? input.userId
          : crypto.randomUUID();
        const cognitoSub = UUID_RE.test(input.userId)
          ? `local:${input.userId}`
          : input.userId;
        profile = {
          id: newProfileId,
          cognitoSub,
          displayName: input.displayName.trim() || 'Resident',
          email: `${newProfileId}@local.civiclens.invalid`,
          role: input.role,
          hideNamePublicly: false,
          isSeedPersona: false,
          createdAtIso: nowIso,
          updatedAtIso: nowIso,
        };
        store.userProfiles.push(profile);
      }

      let attachedEvidenceId: string | null = null;
      if (photoKey) {
        const evUuid = crypto.randomUUID();
        const evPublicKey = `ev-reopen-${evUuid.slice(0, 8)}`;
        store.evidenceItems.push({
          id: evUuid,
          publicKey: evPublicKey,
          reportId: `reopen-${evUuid.slice(0, 8)}`,
          canonicalIssueId: issue.id,
          reporterId: profile.id,
          mediaType: 'photo',
          language: 'en',
          originalText: trimmedNote,
          normalizedTextEn: trimmedNote,
          s3Key: photoKey,
          publicAssetPath: null,
          transcriptText: null,
          embedding: [],
          embeddingModel: 'embedding-unavailable',
          hideNamePublicly: profile.hideNamePublicly,
          isOriginalEvidence: false,
          createdAtIso: nowIso,
        });
        attachedEvidenceId = evPublicKey;
        const rawEvidenceUuid = evUuid;

        const evidenceRows = store.evidenceItems.filter(
          (ev) => ev.canonicalIssueId === issue.id,
        );
        const metrics = recomputeMetricsFromRows({
          severity: issue.severity,
          evidenceRows,
          confirmCount: issue.confirmCount,
        });

        issue.workflowStatus = 'reopened';
        issue.open311Status = 'open';
        issue.resolutionNote = null;
        issue.evidenceCount = metrics.evidenceCount;
        issue.confirmCount = metrics.confirmCount;
        issue.uniqueReporters = metrics.uniqueReporters;
        issue.corroborationScore = metrics.corroborationScore;
        issue.priorityIndex = metrics.priorityIndex;
        issue.version += 1;
        issue.updatedAtIso = nowIso;

        const timelineEventId = crypto.randomUUID();
        store.issueTimelineEvents.push({
          id: timelineEventId,
          canonicalIssueId: issue.id,
          eventType: 'issue_reopened',
          visibility: 'public',
          actorUserId: profile.id,
          actorLabel: profile.displayName,
          hideActorName: profile.hideNamePublicly,
          summary:
            'Resident reported the issue is not resolved and reopened it for review.',
          originalText: trimmedNote,
          normalizedTextEn: null,
          language: 'en',
          payloadJson: { evidenceItemId: rawEvidenceUuid },
          statusFrom: 'resolved',
          statusTo: 'reopened',
          statusNotes: trimmedNote,
          createdAtIso: nowIso,
        });

        saveLocalStore(store);

        const data: ReopenIssueResponse = ReopenIssueResponseSchema.parse({
          issueId: issue.publicKey,
          workflowStatus: 'reopened',
          open311Status: 'open',
          version: issue.version,
          evidenceCount: issue.evidenceCount,
          confirmCount: issue.confirmCount,
          uniqueReporters: issue.uniqueReporters,
          corroborationScore: issue.corroborationScore,
          priorityIndex: issue.priorityIndex,
          attachedEvidenceId,
          timelineEventId,
          updatedAtIso: issue.updatedAtIso,
        });
        return { ok: true, data };
      }

      const evidenceRows = store.evidenceItems.filter(
        (ev) => ev.canonicalIssueId === issue.id,
      );
      const metrics = recomputeMetricsFromRows({
        severity: issue.severity,
        evidenceRows,
        confirmCount: issue.confirmCount,
      });

      issue.workflowStatus = 'reopened';
      issue.open311Status = 'open';
      issue.resolutionNote = null;
      issue.evidenceCount = metrics.evidenceCount;
      issue.confirmCount = metrics.confirmCount;
      issue.uniqueReporters = metrics.uniqueReporters;
      issue.corroborationScore = metrics.corroborationScore;
      issue.priorityIndex = metrics.priorityIndex;
      issue.version += 1;
      issue.updatedAtIso = nowIso;

      const timelineEventId = crypto.randomUUID();
      store.issueTimelineEvents.push({
        id: timelineEventId,
        canonicalIssueId: issue.id,
        eventType: 'issue_reopened',
        visibility: 'public',
        actorUserId: profile.id,
        actorLabel: profile.displayName,
        hideActorName: profile.hideNamePublicly,
        summary:
          'Resident reported the issue is not resolved and reopened it for review.',
        originalText: trimmedNote,
        normalizedTextEn: null,
        language: 'en',
        payloadJson: {},
        statusFrom: 'resolved',
        statusTo: 'reopened',
        statusNotes: trimmedNote,
        createdAtIso: nowIso,
      });

      saveLocalStore(store);

      const data: ReopenIssueResponse = ReopenIssueResponseSchema.parse({
        issueId: issue.publicKey,
        workflowStatus: 'reopened',
        open311Status: 'open',
        version: issue.version,
        evidenceCount: issue.evidenceCount,
        confirmCount: issue.confirmCount,
        uniqueReporters: issue.uniqueReporters,
        corroborationScore: issue.corroborationScore,
        priorityIndex: issue.priorityIndex,
        attachedEvidenceId: null,
        timelineEventId,
        updatedAtIso: issue.updatedAtIso,
      });
      return { ok: true, data };
    },
  };
}

export function createLocalReportRepository(): ReportRepository {
  return {
    async submitDraft(input) {
      const normalizedSummary =
        input.description.trim().length >= 10
          ? input.description.trim().slice(0, 800)
          : `${input.description.trim() || 'Civic issue report'} submitted via draft.`;
      const normalizedTitle =
        input.description.trim().length >= 4
          ? input.description.trim().slice(0, 160)
          : 'Civic issue report';
      const result = await this.submitReport!({
        normalizedTitleEn: normalizedTitle,
        normalizedSummaryEn: normalizedSummary,
        category: input.category ?? 'pothole',
        severity: 3,
        suggestedAgency: 'NDMC',
        originalLanguage: input.language,
        originalText: input.description,
        lat: 28.6139,
        lng: 77.209,
        hideNamePublicly: input.hideNamePublicly,
        humanEditedFields: [],
        reporterUserId: 'demo-resident-draft',
        reporterDisplayName: 'Resident',
        reporterRole: 'residents',
      });
      if (!result.ok) {
        return result;
      }
      return { ok: true, data: { reportId: result.data.reportId } };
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
    async findDuplicateCandidates(input) {
      const store = getLocalStore();
      const scored = scoreLocalCandidates(store, {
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
      const store = getLocalStore();
      const now = inputNow ?? new Date();
      const nowIso = now.toISOString();

      let profile = store.userProfiles.find(
        (row) => row.cognitoSub === reporterUserId || row.id === reporterUserId,
      );
      if (!profile) {
        const newProfileId = UUID_RE.test(reporterUserId)
          ? reporterUserId
          : crypto.randomUUID();
        const cognitoSub = UUID_RE.test(reporterUserId)
          ? `local:${reporterUserId}`
          : reporterUserId;
        profile = {
          id: newProfileId,
          cognitoSub,
          displayName: reporterDisplayName.trim() || 'Resident',
          email: `${newProfileId}@local.civiclens.invalid`,
          role: reporterRole,
          hideNamePublicly: data.hideNamePublicly,
          isSeedPersona: false,
          createdAtIso: nowIso,
          updatedAtIso: nowIso,
        };
        store.userProfiles.push(profile);
      }

      const docEmbedding =
        inputDocumentEmbedding &&
        isValidEmbeddingVector(inputDocumentEmbedding.vector)
          ? inputDocumentEmbedding
          : {
              vector: createSemanticEmbedding(
                formatEmbeddingInputText(
                  data.normalizedTitleEn,
                  data.normalizedSummaryEn,
                ),
                data.category,
              ),
              modelId: SEED_EMBEDDING_MODEL,
            };

      const queryEmbedding =
        inputQueryEmbedding !== undefined ? inputQueryEmbedding : docEmbedding;
      const effectiveAiMode: 'live_aws' | 'demo_fallback' =
        inputAiMode ?? data.provenance?.mode ?? 'demo_fallback';

      const duplicateDecision = data.duplicateDecision ?? 'auto_check';
      const hasAiMetadata = Boolean(data.provenance || data.extraction);
      const location = inferWardAndJurisdiction(
        data.lat,
        data.lng,
        data.suggestedAgency,
      );
      const rawText =
        data.originalText || data.editedTranscript || data.normalizedSummaryEn;
      const mediaType = data.photoKey
        ? 'photo'
        : data.audioKey
          ? 'audio'
          : 'text';

      const persistIntakeInference = (
        reportId: string,
        canonicalIssueId: string,
      ): string | null => {
        if (!hasAiMetadata) {
          return null;
        }
        const inferenceId = crypto.randomUUID();
        store.aiInferences.push({
          id: inferenceId,
          reportId,
          canonicalIssueId,
          taskType: 'report_intake_extract',
          modelId: data.provenance?.modelId ?? 'local-seeded-classifier-v1',
          promptVersion: data.provenance?.promptVersion ?? PROMPT_VERSION,
          mode: data.provenance?.mode ?? 'demo_fallback',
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
          createdAtIso: nowIso,
        });
        return inferenceId;
      };

      // Score candidates when needed (auto_check / separate_new / attach_existing telemetry)
      const scored = scoreLocalCandidates(store, {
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
            ok: false,
            error: {
              code: 'VALIDATION_ERROR',
              message:
                'targetCanonicalIssueId is required when duplicateDecision is attach_existing.',
            },
          };
        }

        const target = store.canonicalIssues.find((i) => i.id === targetId);
        if (!target) {
          return {
            ok: false,
            error: {
              code: 'NOT_FOUND',
              message: 'Target canonical issue not found.',
            },
          };
        }
        if (
          target.workflowStatus === 'merged' ||
          target.workflowStatus === 'rejected'
        ) {
          return {
            ok: false,
            error: {
              code: 'CONFLICT',
              message:
                'Cannot attach evidence to a merged or rejected canonical issue.',
            },
          };
        }

        const reportId = crypto.randomUUID();
        const evidenceItemId = crypto.randomUUID();
        const duplicateCandidateId = crypto.randomUUID();

        store.reports.push({
          id: reportId,
          reporterId: profile.id,
          canonicalIssueId: target.id,
          rawText,
          normalizedTitleEn: data.normalizedTitleEn,
          normalizedSummaryEn: data.normalizedSummaryEn,
          language: data.originalLanguage,
          category: data.category,
          severity: data.severity,
          lat: data.lat,
          lng: data.lng,
          hideNamePublicly: data.hideNamePublicly,
          status: 'reported',
          internalNote: null,
          createdAtIso: nowIso,
        });

        store.evidenceItems.push({
          id: evidenceItemId,
          publicKey: `usr-ev-${evidenceItemId.slice(0, 8)}`,
          reportId,
          canonicalIssueId: target.id,
          reporterId: profile.id,
          mediaType,
          language: data.originalLanguage,
          originalText:
            data.originalText || data.editedTranscript || data.normalizedTitleEn,
          normalizedTextEn: data.normalizedSummaryEn,
          s3Key: data.photoKey ?? data.audioKey ?? null,
          publicAssetPath: null,
          transcriptText: data.editedTranscript ?? null,
          embedding: docEmbedding.vector,
          embeddingModel: docEmbedding.modelId,
          hideNamePublicly: data.hideNamePublicly,
          isOriginalEvidence: false,
          createdAtIso: nowIso,
        });

        const alreadyConfirmed = store.issueConfirmations.some(
          (c) => c.userId === profile!.id && c.canonicalIssueId === target.id,
        );
        const didAddConfirmation = !alreadyConfirmed;
        if (didAddConfirmation) {
          store.issueConfirmations.push({
            id: crypto.randomUUID(),
            userId: profile.id,
            canonicalIssueId: target.id,
            createdAtIso: nowIso,
          });
        }

        const targetEvidenceRows = store.evidenceItems.filter(
          (e) => e.canonicalIssueId === target.id,
        );
        const metrics = recomputeMetricsFromRows({
          severity: target.severity,
          evidenceRows: targetEvidenceRows,
          confirmCount: target.confirmCount + (didAddConfirmation ? 1 : 0),
        });
        target.evidenceCount = metrics.evidenceCount;
        target.confirmCount = metrics.confirmCount;
        target.uniqueReporters = metrics.uniqueReporters;
        target.corroborationScore = metrics.corroborationScore;
        target.priorityIndex = metrics.priorityIndex;
        target.version += 1;
        target.updatedAtIso = nowIso;

        const matchedPreview = scored.allScored.find(
          (s) => s.issue.id === target.id,
        )?.preview;
        const fallbackDistance = haversineDistanceMeters(
          data.lat,
          data.lng,
          target.lat,
          target.lng,
        );
        const fallbackVectorMatches = Boolean(
          queryEmbedding &&
            isValidEmbeddingVector(queryEmbedding.vector) &&
            isValidEmbeddingVector(target.embedding) &&
            target.embeddingModel === queryEmbedding.modelId,
        );
        const fallbackScore =
          matchedPreview ??
          (() => {
            const rawVectorSim = fallbackVectorMatches
              ? cosineSimilarity(queryEmbedding!.vector, target.embedding)
              : null;
            const computed = computeHybridDuplicateScore({
              queryCategory: data.category,
              candidateCategory: target.category,
              geoDistanceMeters: fallbackDistance,
              vectorSimilarity: rawVectorSim,
              vectorMatchesModel: fallbackVectorMatches,
              updatedAtIso: target.updatedAtIso,
              now,
            });
            return {
              geoDistanceMeters: Number(fallbackDistance.toFixed(1)),
              vectorSimilarity: computed.vectorScore,
              categoryMatch: computed.categoryMatch,
              combinedScore: computed.combinedScore,
              confidenceTier: 'confirm_prompt' as const,
              vectorExcluded: computed.vectorExcluded,
              factors: buildDuplicateFactorChips({
                categoryMatch: computed.categoryMatch,
                geoDistanceMeters: fallbackDistance,
                vectorSimilarity: computed.vectorScore,
                vectorExcluded: computed.vectorExcluded,
                workflowStatus: target.workflowStatus,
              }),
            };
          })();

        store.duplicateCandidates.push({
          id: duplicateCandidateId,
          sourceReportId: reportId,
          sourceIssueId: null,
          candidateIssueId: target.id,
          geoDistanceMeters: fallbackScore.geoDistanceMeters,
          vectorSimilarity: fallbackScore.vectorSimilarity ?? 0,
          categoryMatch: fallbackScore.categoryMatch,
          combinedScore: fallbackScore.combinedScore,
          confidenceTier: fallbackScore.confidenceTier,
          embeddingModel: scored.activeModelId,
          residentDecision: 'confirmed_attached',
          moderatorDecision: 'pending',
          rationaleJson: {
            didAddConfirmation,
            vectorExcluded: fallbackScore.vectorExcluded,
            factors: fallbackScore.factors,
            scorerVersion: DUPLICATE_SCORER_VERSION,
          },
          createdAtIso: nowIso,
          resolvedAtIso: nowIso,
        });

        const intakeInferenceId = persistIntakeInference(reportId, target.id);

        store.issueTimelineEvents.push({
          id: crypto.randomUUID(),
          canonicalIssueId: target.id,
          eventType: 'evidence_added',
          visibility: 'public',
          actorUserId: profile.id,
          actorLabel: profile.displayName,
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
          createdAtIso: nowIso,
        });

        saveLocalStore(store);

        const result = SubmitReportResultSchema.parse({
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
          createdAtIso: nowIso,
          wasAutoLinked: false,
          attachedToExisting: true,
          linkedCanonicalIssueId: target.id,
          linkedCanonicalPublicKey: target.publicKey,
          duplicateConfidenceTier: fallbackScore.confidenceTier,
          duplicateMatchScore: fallbackScore.combinedScore,
          didAddConfirmation,
          canonicalVersion: target.version,
          duplicateCandidateId,
        });

        return { ok: true, data: result };
      }

      // Branch B: High-confidence auto_link on auto_check
      if (
        duplicateDecision === 'auto_check' &&
        scored.routingBand === 'auto_link' &&
        scored.topCandidates.length > 0
      ) {
        const top = scored.topCandidates[0];
        const target = top.issue;
        const previousVersion = target.version;
        const reportId = crypto.randomUUID();
        const evidenceItemId = crypto.randomUUID();
        const duplicateCandidateId = crypto.randomUUID();
        const duplicateMatchInferenceId = crypto.randomUUID();

        store.reports.push({
          id: reportId,
          reporterId: profile.id,
          canonicalIssueId: target.id,
          rawText,
          normalizedTitleEn: data.normalizedTitleEn,
          normalizedSummaryEn: data.normalizedSummaryEn,
          language: data.originalLanguage,
          category: data.category,
          severity: data.severity,
          lat: data.lat,
          lng: data.lng,
          hideNamePublicly: data.hideNamePublicly,
          status: 'reported',
          internalNote: null,
          createdAtIso: nowIso,
        });

        store.evidenceItems.push({
          id: evidenceItemId,
          publicKey: `usr-ev-${evidenceItemId.slice(0, 8)}`,
          reportId,
          canonicalIssueId: target.id,
          reporterId: profile.id,
          mediaType,
          language: data.originalLanguage,
          originalText:
            data.originalText || data.editedTranscript || data.normalizedTitleEn,
          normalizedTextEn: data.normalizedSummaryEn,
          s3Key: data.photoKey ?? data.audioKey ?? null,
          publicAssetPath: null,
          transcriptText: data.editedTranscript ?? null,
          embedding: docEmbedding.vector,
          embeddingModel: docEmbedding.modelId,
          hideNamePublicly: data.hideNamePublicly,
          isOriginalEvidence: false,
          createdAtIso: nowIso,
        });

        // D-05: auto-link attaches evidence (+1) without inflating confirmCount.
        const targetEvidenceRows = store.evidenceItems.filter(
          (e) => e.canonicalIssueId === target.id,
        );
        const metrics = recomputeMetricsFromRows({
          severity: target.severity,
          evidenceRows: targetEvidenceRows,
          confirmCount: target.confirmCount,
        });
        target.evidenceCount = metrics.evidenceCount;
        target.confirmCount = metrics.confirmCount;
        target.uniqueReporters = metrics.uniqueReporters;
        target.corroborationScore = metrics.corroborationScore;
        target.priorityIndex = metrics.priorityIndex;
        target.version += 1;
        target.updatedAtIso = nowIso;

        store.duplicateCandidates.push({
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
          createdAtIso: nowIso,
          resolvedAtIso: null,
        });

        const intakeInferenceId = persistIntakeInference(reportId, target.id);

        store.aiInferences.push({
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
          createdAtIso: nowIso,
        });

        store.issueTimelineEvents.push({
          id: crypto.randomUUID(),
          canonicalIssueId: target.id,
          eventType: 'ai_auto_linked',
          visibility: 'public',
          actorUserId: profile.id,
          actorLabel: profile.displayName,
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
          createdAtIso: nowIso,
        });

        saveLocalStore(store);

        const result = SubmitReportResultSchema.parse({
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
          createdAtIso: nowIso,
          wasAutoLinked: true,
          attachedToExisting: false,
          linkedCanonicalIssueId: target.id,
          linkedCanonicalPublicKey: target.publicKey,
          duplicateConfidenceTier: 'auto_link',
          duplicateMatchScore: top.preview.combinedScore,
          didAddConfirmation: false,
          canonicalVersion: target.version,
          duplicateCandidateId,
        });

        return { ok: true, data: result };
      }

      // Branch C: Create a new canonical issue (new_issue, separate_new, or confirm_prompt without explicit attach)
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

      store.canonicalIssues.push({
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
        lat: data.lat,
        lng: data.lng,
        embedding: docEmbedding.vector,
        embeddingModel: docEmbedding.modelId,
        evidenceCount: initialMetrics.evidenceCount,
        confirmCount: initialMetrics.confirmCount,
        uniqueReporters: initialMetrics.uniqueReporters,
        corroborationScore: initialMetrics.corroborationScore,
        priorityIndex: initialMetrics.priorityIndex,
        isCanonicalHighlight: false,
        mergedIntoIssueId: null,
        resolutionNote: null,
        version: 1,
        createdAtIso: nowIso,
        updatedAtIso: nowIso,
      });

      store.reports.push({
        id: reportId,
        reporterId: profile.id,
        canonicalIssueId,
        rawText,
        normalizedTitleEn: data.normalizedTitleEn,
        normalizedSummaryEn: data.normalizedSummaryEn,
        language: data.originalLanguage,
        category: data.category,
        severity: data.severity,
        lat: data.lat,
        lng: data.lng,
        hideNamePublicly: data.hideNamePublicly,
        status: 'reported',
        internalNote: null,
        createdAtIso: nowIso,
      });

      store.evidenceItems.push({
        id: evidenceItemId,
        publicKey: `usr-ev-${evidenceItemId.slice(0, 8)}`,
        reportId,
        canonicalIssueId,
        reporterId: profile.id,
        mediaType,
        language: data.originalLanguage,
        originalText:
          data.originalText || data.editedTranscript || data.normalizedTitleEn,
        normalizedTextEn: data.normalizedSummaryEn,
        s3Key: data.photoKey ?? data.audioKey ?? null,
        publicAssetPath: null,
        transcriptText: data.editedTranscript ?? null,
        embedding: docEmbedding.vector,
        embeddingModel: docEmbedding.modelId,
        hideNamePublicly: data.hideNamePublicly,
        isOriginalEvidence: true,
        createdAtIso: nowIso,
      });

      const intakeInferenceId = persistIntakeInference(
        reportId,
        canonicalIssueId,
      );

      // Persist rejected_separate feedback when resident explicitly submits separately (D-08)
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
            (s) => s.issue.id === candidateId,
          );
          const candidateIssue =
            matched?.issue ??
            store.canonicalIssues.find((i) => i.id === candidateId);
          if (!candidateIssue) {
            continue;
          }
          recordedCandidateIds.add(candidateId);

          const dist =
            matched?.preview.geoDistanceMeters ??
            Number(
              haversineDistanceMeters(
                data.lat,
                data.lng,
                candidateIssue.lat,
                candidateIssue.lng,
              ).toFixed(1),
            );
          const vecMatches = Boolean(
            queryEmbedding &&
              isValidEmbeddingVector(queryEmbedding.vector) &&
              isValidEmbeddingVector(candidateIssue.embedding) &&
              candidateIssue.embeddingModel === queryEmbedding.modelId,
          );
          const computed = matched
            ? null
            : computeHybridDuplicateScore({
                queryCategory: data.category,
                candidateCategory: candidateIssue.category,
                geoDistanceMeters: dist,
                vectorSimilarity: vecMatches
                  ? cosineSimilarity(
                      queryEmbedding!.vector,
                      candidateIssue.embedding,
                    )
                  : null,
                vectorMatchesModel: vecMatches,
                updatedAtIso: candidateIssue.updatedAtIso,
                now,
              });

          store.duplicateCandidates.push({
            id: crypto.randomUUID(),
            sourceReportId: reportId,
            sourceIssueId: canonicalIssueId,
            candidateIssueId: candidateIssue.id,
            geoDistanceMeters: dist,
            vectorSimilarity:
              matched?.preview.vectorSimilarity ?? computed?.vectorScore ?? 0,
            categoryMatch:
              matched?.preview.categoryMatch ??
              computed?.categoryMatch ??
              data.category === candidateIssue.category,
            combinedScore:
              matched?.preview.combinedScore ?? computed?.combinedScore ?? 0,
            confidenceTier: matched?.preview.confidenceTier ?? 'confirm_prompt',
            embeddingModel: scored.activeModelId,
            residentDecision: 'rejected_separate',
            moderatorDecision: 'pending',
            rationaleJson: {
              vectorExcluded:
                matched?.preview.vectorExcluded ??
                computed?.vectorExcluded ??
                true,
              factors: matched?.preview.factors ?? [],
              scorerVersion: DUPLICATE_SCORER_VERSION,
            },
            createdAtIso: nowIso,
            resolvedAtIso: null,
          });
        }
      }

      // Persist borderline pairs (0.45 <= score < 0.60) for Phase 9 Moderator review (D-03)
      for (const borderline of scored.borderlineCandidates.slice(0, 5)) {
        if (recordedCandidateIds.has(borderline.issue.id)) {
          continue;
        }
        recordedCandidateIds.add(borderline.issue.id);
        store.duplicateCandidates.push({
          id: crypto.randomUUID(),
          sourceReportId: reportId,
          sourceIssueId: canonicalIssueId,
          candidateIssueId: borderline.issue.id,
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
          createdAtIso: nowIso,
          resolvedAtIso: null,
        });
      }

      store.issueTimelineEvents.push({
        id: crypto.randomUUID(),
        canonicalIssueId,
        eventType: 'report_submitted',
        visibility: 'public',
        actorUserId: profile.id,
        actorLabel: profile.displayName,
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
        createdAtIso: nowIso,
      });

      saveLocalStore(store);

      const result = SubmitReportResultSchema.parse({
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
        createdAtIso: nowIso,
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
      });

      return { ok: true, data: result };
    },
    async unlinkAutoLinkedReport(input) {
      const store = getLocalStore();
      const nowIso = new Date().toISOString();

      const report = store.reports.find((r) => r.id === input.reportId);
      if (!report) {
        return {
          ok: false,
          error: {
            code: 'NOT_FOUND',
            message: 'Report not found.',
          },
        };
      }

      const actorProfile = store.userProfiles.find(
        (u) => u.cognitoSub === input.actorUserId || u.id === input.actorUserId,
      );
      if (!actorProfile || report.reporterId !== actorProfile.id) {
        return {
          ok: false,
          error: {
            code: 'FORBIDDEN',
            message: 'Only the report author can unlink an auto-linked report.',
          },
        };
      }

      const dupCandidate = store.duplicateCandidates.find(
        (dc) =>
          dc.sourceReportId === report.id &&
          dc.confidenceTier === 'auto_link' &&
          dc.residentDecision === 'auto_linked',
      );
      if (!dupCandidate) {
        return {
          ok: false,
          error: {
            code: 'CONFLICT',
            message:
              'Report is not actively auto-linked or has already been unlinked.',
          },
        };
      }

      const sourceIssue = store.canonicalIssues.find(
        (i) => i.id === report.canonicalIssueId,
      );
      if (!sourceIssue) {
        return {
          ok: false,
          error: {
            code: 'NOT_FOUND',
            message: 'Linked canonical issue not found.',
          },
        };
      }

      if (
        input.expectedVersion !== undefined &&
        sourceIssue.version !== input.expectedVersion
      ) {
        return {
          ok: false,
          error: {
            code: 'CONFLICT',
            message:
              'Canonical issue version changed concurrently. Refresh and try again.',
          },
        };
      }

      const evidenceItem = store.evidenceItems.find(
        (ev) => ev.reportId === report.id,
      );
      if (!evidenceItem) {
        return {
          ok: false,
          error: {
            code: 'NOT_FOUND',
            message: 'Evidence item for this report not found.',
          },
        };
      }

      const newCanonicalIssueId = crypto.randomUUID();
      const newCanonicalPublicKey = `usr-rpt-${report.id.slice(0, 8)}`;
      const location = inferWardAndJurisdiction(report.lat, report.lng);
      const newIssueEmbedding =
        input.documentEmbedding &&
        isValidEmbeddingVector(input.documentEmbedding.vector)
          ? input.documentEmbedding
          : isValidEmbeddingVector(evidenceItem.embedding)
            ? {
                vector: evidenceItem.embedding,
                modelId: evidenceItem.embeddingModel,
              }
            : {
                vector: createSemanticEmbedding(
                  formatEmbeddingInputText(
                    report.normalizedTitleEn,
                    report.normalizedSummaryEn,
                  ),
                  report.category,
                ),
                modelId: SEED_EMBEDDING_MODEL,
              };

      const newIssueMetrics = recomputeCanonicalMetrics({
        severity: report.severity,
        evidenceCount: 1,
        uniqueReporters: 1,
        confirmCount: 0,
      });

      store.canonicalIssues.push({
        id: newCanonicalIssueId,
        publicKey: newCanonicalPublicKey,
        title: report.normalizedTitleEn,
        summaryEn: report.normalizedSummaryEn,
        language: report.language,
        category: report.category,
        open311Status: 'open',
        workflowStatus: 'reported',
        severity: report.severity,
        wardZone: location.wardZone,
        areaLabel: location.areaLabel,
        jurisdiction: location.jurisdiction,
        lat: report.lat,
        lng: report.lng,
        embedding: newIssueEmbedding.vector,
        embeddingModel: newIssueEmbedding.modelId,
        evidenceCount: newIssueMetrics.evidenceCount,
        confirmCount: newIssueMetrics.confirmCount,
        uniqueReporters: newIssueMetrics.uniqueReporters,
        corroborationScore: newIssueMetrics.corroborationScore,
        priorityIndex: newIssueMetrics.priorityIndex,
        isCanonicalHighlight: false,
        mergedIntoIssueId: null,
        resolutionNote: null,
        version: 1,
        createdAtIso: nowIso,
        updatedAtIso: nowIso,
      });

      // Move ONLY this report's evidence & report link (non-destructive!)
      evidenceItem.canonicalIssueId = newCanonicalIssueId;
      evidenceItem.isOriginalEvidence = true;
      report.canonicalIssueId = newCanonicalIssueId;

      // Reverse confirmation strictly if this auto-link originally created it
      let didReverseConfirmation = false;
      if (dupCandidate.rationaleJson.didAddConfirmation === true) {
        const confirmIdx = store.issueConfirmations.findIndex(
          (c) =>
            c.userId === actorProfile.id &&
            c.canonicalIssueId === sourceIssue.id,
        );
        if (confirmIdx >= 0) {
          store.issueConfirmations.splice(confirmIdx, 1);
          sourceIssue.confirmCount = Math.max(0, sourceIssue.confirmCount - 1);
          didReverseConfirmation = true;
        }
      }

      const remainingSourceEvidence = store.evidenceItems.filter(
        (ev) => ev.canonicalIssueId === sourceIssue.id,
      );
      const sourceMetrics = recomputeMetricsFromRows({
        severity: sourceIssue.severity,
        evidenceRows: remainingSourceEvidence,
        confirmCount: sourceIssue.confirmCount,
      });
      sourceIssue.evidenceCount = sourceMetrics.evidenceCount;
      sourceIssue.confirmCount = sourceMetrics.confirmCount;
      sourceIssue.uniqueReporters = sourceMetrics.uniqueReporters;
      sourceIssue.corroborationScore = sourceMetrics.corroborationScore;
      sourceIssue.priorityIndex = sourceMetrics.priorityIndex;
      sourceIssue.version += 1;
      sourceIssue.updatedAtIso = nowIso;

      dupCandidate.residentDecision = 'undone_separate';
      dupCandidate.sourceIssueId = newCanonicalIssueId;
      dupCandidate.resolvedAtIso = nowIso;

      store.issueTimelineEvents.push({
        id: crypto.randomUUID(),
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
        createdAtIso: nowIso,
      });

      store.issueTimelineEvents.push({
        id: crypto.randomUUID(),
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
        createdAtIso: nowIso,
      });

      saveLocalStore(store);

      const result = UnlinkReportResultSchema.parse({
        reportId: report.id,
        previousCanonicalIssueId: sourceIssue.id,
        previousCanonicalPublicKey: sourceIssue.publicKey,
        newCanonicalIssueId,
        newCanonicalPublicKey,
        evidenceItemId: evidenceItem.id,
        didReverseConfirmation,
        previousCanonicalVersion: sourceIssue.version,
        createdAtIso: nowIso,
      });

      return { ok: true, data: result };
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
