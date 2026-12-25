import { z } from 'zod';
import {
  IssueCategorySchema,
  JurisdictionSchema,
  type IssueCategory,
} from './types';

// ---------------------------------------------------------------------------
// Constants (D-01, D-02, D-03, D-04, D-09, D-10, D-11)
// Zero @/, server-only, or node:* imports (safe for amplify/tsconfig.json).
// ---------------------------------------------------------------------------

export const EMBEDDING_DIMENSIONS = 1024;
export const SEED_EMBEDDING_MODEL = 'local-seeded-v1';
export const DUPLICATE_SCORER_VERSION = 'hybrid-v1.0.0';

export const HIGH_CONFIDENCE_THRESHOLD = 0.88;
export const MEDIUM_CONFIDENCE_THRESHOLD = 0.6;
export const BORDERLINE_FLOOR_SCORE = 0.45;

export const RESOLVED_SEARCH_WINDOW_DAYS = 7;
export const TEMPORAL_FULL_SCORE_DAYS = 14;
export const TEMPORAL_ZERO_SCORE_DAYS = 30;

export const MAX_DUPLICATE_PROMPT_CANDIDATES = 3;
export const MAX_SEARCH_RADIUS_METERS = 120;
export const MAX_EMBEDDING_INPUT_CHARS = 1500;

export const CATEGORY_RADII: Record<
  IssueCategory,
  { searchMeters: number; tightMeters: number }
> = {
  pothole: { searchMeters: 80, tightMeters: 40 },
  streetlight: { searchMeters: 60, tightMeters: 30 },
  water_leakage: { searchMeters: 100, tightMeters: 50 },
  drainage: { searchMeters: 120, tightMeters: 60 },
  garbage: { searchMeters: 100, tightMeters: 50 },
};

export const DUPLICATE_WEIGHTS = {
  geo: 0.3,
  vector: 0.45,
  category: 0.15,
  temporal: 0.1,
} as const;

export const NON_VECTOR_WEIGHT_SUM = 0.55;
export const NO_VECTOR_MAX_SCORE = 0.85;

const EARTH_RADIUS_METERS = 6_371_000;
const MS_PER_DAY = 86_400_000;

const TOPIC_INDEX_MAP: Record<IssueCategory, number> = {
  pothole: 0,
  garbage: 1,
  water_leakage: 2,
  streetlight: 3,
  drainage: 4,
};

const TOPIC_ANCHOR_WEIGHT = 0.35;
const FEATURE_HASH_WEIGHT = 0.85;
const UNIGRAM_FEATURE_WEIGHT = 0.85;
const BIGRAM_FEATURE_WEIGHT = 0.45;
const TOPIC_BLOCK_SIZE = 128;

const DELHI_NCR_LAT_MIN = 28.4;
const DELHI_NCR_LAT_MAX = 28.9;
const DELHI_NCR_LNG_MIN = 76.8;
const DELHI_NCR_LNG_MAX = 77.6;

// ---------------------------------------------------------------------------
// Spatial & Vector Helpers
// ---------------------------------------------------------------------------

function clamp01(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(1, value));
}

function toRadians(degrees: number): number {
  return (degrees * Math.PI) / 180;
}

/**
 * Wider-of-two category search radius for cross-category lookup (D-01).
 */
export function effectiveSearchRadiusMeters(
  a: IssueCategory,
  b: IssueCategory,
): number {
  return Math.max(
    CATEGORY_RADII[a].searchMeters,
    CATEGORY_RADII[b].searchMeters,
  );
}

export function haversineDistanceMeters(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number,
): number {
  const dLat = toRadians(lat2 - lat1);
  const dLng = toRadians(lng2 - lng1);
  const phi1 = toRadians(lat1);
  const phi2 = toRadians(lat2);

  const sinDLat = Math.sin(dLat / 2);
  const sinDLng = Math.sin(dLng / 2);
  const h =
    sinDLat * sinDLat +
    Math.cos(phi1) * Math.cos(phi2) * sinDLng * sinDLng;
  const clampedH = Math.max(0, Math.min(1, h));
  return 2 * EARTH_RADIUS_METERS * Math.asin(Math.sqrt(clampedH));
}

export function isValidEmbeddingVector(value: unknown): value is number[] {
  return (
    Array.isArray(value) &&
    value.length === EMBEDDING_DIMENSIONS &&
    value.every((entry) => typeof entry === 'number' && Number.isFinite(entry))
  );
}

export function cosineSimilarity(a: unknown, b: unknown): number {
  if (!isValidEmbeddingVector(a) || !isValidEmbeddingVector(b)) {
    return 0;
  }

  let dot = 0;
  let normASq = 0;
  let normBSq = 0;

  for (let i = 0; i < EMBEDDING_DIMENSIONS; i += 1) {
    const va = a[i];
    const vb = b[i];
    dot += va * vb;
    normASq += va * va;
    normBSq += vb * vb;
  }

  if (normASq === 0 || normBSq === 0) {
    return 0;
  }

  return clamp01(dot / Math.sqrt(normASq * normBSq));
}

// ---------------------------------------------------------------------------
// Text Normalization & Deterministic Semantic Embeddings (D-09, D-11)
// ---------------------------------------------------------------------------

export function formatEmbeddingInputText(
  normalizedTitleEn: string,
  normalizedSummaryEn: string,
): string {
  const title = normalizedTitleEn.trim();
  const summary = normalizedSummaryEn.trim();

  let combined: string;
  if (!title) {
    combined = summary;
  } else if (!summary) {
    combined = title;
  } else if (title.endsWith('.')) {
    combined = `${title} ${summary}`;
  } else {
    combined = `${title}. ${summary}`;
  }

  return combined.slice(0, MAX_EMBEDDING_INPUT_CHARS).trim();
}

const CIVIC_SYNONYM_MAP: Record<string, string> = {
  // Pothole
  gaddha: 'pothole',
  gaddhe: 'pothole',
  गड्ढा: 'pothole',
  गड्ढे: 'pothole',
  crater: 'pothole',
  pothole: 'pothole',
  potholes: 'pothole',
  // Road
  sadak: 'road',
  सड़क: 'road',
  road: 'road',
  roads: 'road',
  street: 'road',
  carriageway: 'road',
  // Water
  paani: 'water',
  pani: 'water',
  पानी: 'water',
  water: 'water',
  // Leak
  risav: 'leak',
  रिसाव: 'leak',
  leak: 'leak',
  leakage: 'leak',
  leaking: 'leak',
  pipeline: 'leak',
  pipe: 'leak',
  पाइप: 'leak',
  // Garbage
  kachra: 'garbage',
  kooda: 'garbage',
  कचरा: 'garbage',
  कूड़ा: 'garbage',
  गंदगी: 'garbage',
  garbage: 'garbage',
  waste: 'garbage',
  trash: 'garbage',
  dump: 'garbage',
  litter: 'garbage',
  // Streetlight
  batti: 'streetlight',
  लाइट: 'streetlight',
  अंधेरा: 'streetlight',
  bijli: 'streetlight',
  lamp: 'streetlight',
  bulb: 'streetlight',
  streetlight: 'streetlight',
  streetlights: 'streetlight',
  dark: 'streetlight',
  // Drain
  naali: 'drain',
  nali: 'drain',
  नाली: 'drain',
  सीवर: 'drain',
  sewer: 'drain',
  drain: 'drain',
  drainage: 'drain',
  blocked: 'drain',
  // Waterlogging
  jalbharav: 'waterlog',
  जलभराव: 'waterlog',
  waterlog: 'waterlog',
  waterlogged: 'waterlog',
  waterlogging: 'waterlog',
  flood: 'waterlog',
  overflow: 'waterlog',
  // Delhi NCR localities & landmarks
  rajiv: 'rajiv',
  राजीव: 'rajiv',
  chowk: 'chowk',
  चौक: 'chowk',
  gate: 'gate',
  गेट: 'gate',
  lajpat: 'lajpat',
  लाजपत: 'lajpat',
  nagar: 'nagar',
  नगर: 'nagar',
  rohini: 'rohini',
  रोहिणी: 'rohini',
  dwarka: 'dwarka',
  द्वारका: 'dwarka',
  noida: 'noida',
  नोएडा: 'noida',
  gurugram: 'gurugram',
  गुरुग्राम: 'gurugram',
  connaught: 'connaught',
  कनॉट: 'connaught',
  sector: 'sector',
  सेक्टर: 'sector',
  market: 'market',
  मार्केट: 'market',
  metro: 'metro',
  मेट्रो: 'metro',
  // Size / depth adjectives
  bada: 'deep',
  बड़ा: 'deep',
  deep: 'deep',
  large: 'deep',
};

const STOPWORDS = new Set([
  'the',
  'and',
  'for',
  'near',
  'outside',
  'with',
  'from',
  'that',
  'this',
  'has',
  'are',
  'was',
  'very',
  'into',
  'ke',
  'ka',
  'ki',
  'me',
  'ko',
  'se',
  'pe',
  'hai',
  'ho',
  'raha',
  'gaya',
  'bhar',
  'के',
  'का',
  'की',
  'में',
  'को',
  'से',
  'पर',
  'है',
  'बहुत',
  'एक',
]);

const NON_CIVIC_TOKEN_REGEX = /[^\u0900-\u097Fa-z0-9\s]+/gi;

export function canonicalizeCivicText(text: string): string[] {
  const cleaned = text
    .toLowerCase()
    .replace(NON_CIVIC_TOKEN_REGEX, ' ')
    .trim();

  if (!cleaned) {
    return [];
  }

  const rawTokens = cleaned.split(/\s+/);
  const tokens: string[] = [];

  for (const token of rawTokens) {
    if (!token || STOPWORDS.has(token)) {
      continue;
    }
    const mapped = CIVIC_SYNONYM_MAP[token] ?? token;
    if (mapped.length === 1 && !/^[0-9]$/.test(mapped)) {
      continue;
    }
    if (STOPWORDS.has(mapped)) {
      continue;
    }
    tokens.push(mapped);
  }

  return tokens;
}

function fnv1a32(input: string, seed = 2166136261): number {
  let h = seed >>> 0;
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h >>> 0;
}

function inferCategoryFromTokens(tokens: readonly string[]): IssueCategory | undefined {
  const tokenSet = new Set(tokens);
  if (tokenSet.has('pothole')) return 'pothole';
  if (tokenSet.has('garbage')) return 'garbage';
  if (tokenSet.has('leak')) return 'water_leakage';
  if (tokenSet.has('streetlight')) return 'streetlight';
  if (tokenSet.has('drain') || tokenSet.has('waterlog')) return 'drainage';
  return undefined;
}

function normalizeInPlace(vec: number[]): void {
  let sumSq = 0;
  for (let i = 0; i < vec.length; i += 1) {
    sumSq += vec[i] * vec[i];
  }
  const norm = Math.sqrt(sumSq);
  if (norm === 0) return;
  for (let i = 0; i < vec.length; i += 1) {
    vec[i] /= norm;
  }
}

/**
 * Generates a deterministic 1024-dim unit-norm embedding (`local-seeded-v1`, D-11).
 * Blends a moderate category topic anchor (~0.35) with canonicalized EN/HI/Hinglish
 * unigram+bigram FNV-1a signed projection feature hashing (~0.85) so paraphrases
 * align strongly while unrelated same-category reports stay well below auto_link.
 */
export function createSemanticEmbedding(
  text: string,
  category?: IssueCategory,
): number[] {
  const tokens = canonicalizeCivicText(text);
  const resolvedCategory = category ?? inferCategoryFromTokens(tokens);

  const featureVec = new Array<number>(EMBEDDING_DIMENSIONS).fill(0);
  const addFeature = (feature: string, weight: number): void => {
    const h1 = fnv1a32(feature, 2166136261);
    const h2 = fnv1a32(feature, 0x9e3779b9);
    const index = h1 % EMBEDDING_DIMENSIONS;
    const sign = (h2 & 1) === 0 ? 1 : -1;
    featureVec[index] += sign * weight;
  };

  for (let i = 0; i < tokens.length; i += 1) {
    addFeature(`u:${tokens[i]}`, UNIGRAM_FEATURE_WEIGHT);
    if (i + 1 < tokens.length) {
      addFeature(`b:${tokens[i]}_${tokens[i + 1]}`, BIGRAM_FEATURE_WEIGHT);
    }
  }

  // Fallback for empty text after stopword stripping
  const hasFeatures = featureVec.some((v) => v !== 0);
  if (hasFeatures) {
    normalizeInPlace(featureVec);
  }

  const combined = new Array<number>(EMBEDDING_DIMENSIONS).fill(0);
  if (hasFeatures) {
    for (let i = 0; i < EMBEDDING_DIMENSIONS; i += 1) {
      combined[i] = FEATURE_HASH_WEIGHT * featureVec[i];
    }
  }

  if (resolvedCategory !== undefined) {
    const topicIdx = TOPIC_INDEX_MAP[resolvedCategory];
    const topicOffset = ((topicIdx % 8) + 8) % 8 * TOPIC_BLOCK_SIZE;
    const perDimAnchor =
      (hasFeatures ? TOPIC_ANCHOR_WEIGHT : 1) / Math.sqrt(TOPIC_BLOCK_SIZE);
    for (let i = topicOffset; i < topicOffset + TOPIC_BLOCK_SIZE; i += 1) {
      combined[i] += perDimAnchor;
    }
  } else if (!hasFeatures) {
    // Stable neutral fallback unit vector if neither tokens nor category exist
    const fallbackIdx = fnv1a32(text || 'civiclens') % EMBEDDING_DIMENSIONS;
    combined[fallbackIdx] = 1;
  }

  normalizeInPlace(combined);
  return combined.map((v) => Number(v.toFixed(6)));
}

// ---------------------------------------------------------------------------
// Eligibility, Hybrid Scoring & 3-Band Routing (D-02, D-03, D-04, D-06, D-10)
// ---------------------------------------------------------------------------

export function isEligibleDuplicateTarget(
  workflowStatus: string,
  updatedAtIso: string,
  now: Date = new Date(),
): boolean {
  if (workflowStatus === 'merged' || workflowStatus === 'rejected') {
    return false;
  }
  if (workflowStatus === 'resolved') {
    const updatedAt = new Date(updatedAtIso);
    if (!Number.isFinite(updatedAt.getTime())) {
      return false;
    }
    const ageDays = (now.getTime() - updatedAt.getTime()) / MS_PER_DAY;
    return ageDays < RESOLVED_SEARCH_WINDOW_DAYS;
  }
  return true;
}

export function computeTemporalScore(
  updatedAtIso: string,
  now: Date = new Date(),
): number {
  const updatedAt = new Date(updatedAtIso);
  if (!Number.isFinite(updatedAt.getTime())) {
    return 0;
  }
  const ageDays = Math.max(0, (now.getTime() - updatedAt.getTime()) / MS_PER_DAY);
  if (ageDays <= TEMPORAL_FULL_SCORE_DAYS) {
    return 1;
  }
  if (ageDays >= TEMPORAL_ZERO_SCORE_DAYS) {
    return 0;
  }
  return Number(
    (
      1 -
      (ageDays - TEMPORAL_FULL_SCORE_DAYS) /
        (TEMPORAL_ZERO_SCORE_DAYS - TEMPORAL_FULL_SCORE_DAYS)
    ).toFixed(4),
  );
}

export interface HybridDuplicateScoreInput {
  queryCategory: IssueCategory;
  candidateCategory: IssueCategory;
  geoDistanceMeters: number;
  vectorSimilarity: number | null;
  vectorMatchesModel: boolean;
  updatedAtIso: string;
  now?: Date;
}

export interface HybridDuplicateScoreResult {
  effectiveRadiusMeters: number;
  geoScore: number;
  vectorScore: number | null;
  categoryMatch: boolean;
  categoryScore: number;
  temporalScore: number;
  combinedScore: number;
  vectorExcluded: boolean;
}

export function computeHybridDuplicateScore(
  input: HybridDuplicateScoreInput,
): HybridDuplicateScoreResult {
  const effectiveRadiusMeters = effectiveSearchRadiusMeters(
    input.queryCategory,
    input.candidateCategory,
  );
  const distance = Math.max(0, input.geoDistanceMeters);
  const geoScore =
    distance >= effectiveRadiusMeters
      ? 0
      : clamp01(1 - Math.pow(distance / effectiveRadiusMeters, 1.5));

  const categoryMatch = input.queryCategory === input.candidateCategory;
  const categoryScore = categoryMatch ? 1 : 0;
  const temporalScore = computeTemporalScore(
    input.updatedAtIso,
    input.now ?? new Date(),
  );

  const hasUsableVector =
    input.vectorMatchesModel &&
    input.vectorSimilarity !== null &&
    Number.isFinite(input.vectorSimilarity);

  if (hasUsableVector) {
    const vectorScore = clamp01(input.vectorSimilarity as number);
    const raw =
      DUPLICATE_WEIGHTS.geo * geoScore +
      DUPLICATE_WEIGHTS.vector * vectorScore +
      DUPLICATE_WEIGHTS.category * categoryScore +
      DUPLICATE_WEIGHTS.temporal * temporalScore;

    return {
      effectiveRadiusMeters,
      geoScore: Number(geoScore.toFixed(4)),
      vectorScore: Number(vectorScore.toFixed(4)),
      categoryMatch,
      categoryScore,
      temporalScore,
      combinedScore: Number(clamp01(raw).toFixed(4)),
      vectorExcluded: false,
    };
  }

  // D-10: Never mix incompatible vector spaces; renormalize non-vector weights
  // and cap below auto_link threshold.
  const nonVectorRaw =
    (DUPLICATE_WEIGHTS.geo * geoScore +
      DUPLICATE_WEIGHTS.category * categoryScore +
      DUPLICATE_WEIGHTS.temporal * temporalScore) /
    NON_VECTOR_WEIGHT_SUM;

  return {
    effectiveRadiusMeters,
    geoScore: Number(geoScore.toFixed(4)),
    vectorScore: null,
    categoryMatch,
    categoryScore,
    temporalScore,
    combinedScore: Number(
      Math.min(NO_VECTOR_MAX_SCORE, clamp01(nonVectorRaw)).toFixed(4),
    ),
    vectorExcluded: true,
  };
}

export const DuplicateConfidenceTierSchema = z.enum([
  'auto_link',
  'confirm_prompt',
  'new_issue',
]);

export const DuplicateDecisionSchema = z.enum([
  'auto_check',
  'attach_existing',
  'separate_new',
]);

export type DuplicateConfidenceTier = z.infer<
  typeof DuplicateConfidenceTierSchema
>;
export type DuplicateDecision = z.infer<typeof DuplicateDecisionSchema>;

export interface RouteDuplicateMatchInput {
  combinedScore: number;
  categoryMatch: boolean;
  geoDistanceMeters: number;
  queryCategory: IssueCategory;
  candidateWorkflowStatus: string;
  vectorMatchesModel: boolean;
}

export interface RouteDuplicateMatchResult {
  confidenceTier: DuplicateConfidenceTier;
  downgradedFromAutoLink: boolean;
  isBorderlineQueue: boolean;
}

export function routeDuplicateMatch(
  input: RouteDuplicateMatchInput,
): RouteDuplicateMatchResult {
  const tightRadius = CATEGORY_RADII[input.queryCategory].tightMeters;
  const passesAutoLinkGates =
    input.categoryMatch &&
    input.geoDistanceMeters <= tightRadius &&
    input.candidateWorkflowStatus !== 'resolved' &&
    input.vectorMatchesModel;

  if (input.combinedScore >= HIGH_CONFIDENCE_THRESHOLD) {
    if (passesAutoLinkGates) {
      return {
        confidenceTier: 'auto_link',
        downgradedFromAutoLink: false,
        isBorderlineQueue: false,
      };
    }
    return {
      confidenceTier: 'confirm_prompt',
      downgradedFromAutoLink: true,
      isBorderlineQueue: false,
    };
  }

  if (input.combinedScore >= MEDIUM_CONFIDENCE_THRESHOLD) {
    return {
      confidenceTier: 'confirm_prompt',
      downgradedFromAutoLink: false,
      isBorderlineQueue: false,
    };
  }

  return {
    confidenceTier: 'new_issue',
    downgradedFromAutoLink: false,
    isBorderlineQueue: input.combinedScore >= BORDERLINE_FLOOR_SCORE,
  };
}

export function buildDuplicateFactorChips(input: {
  categoryMatch: boolean;
  geoDistanceMeters: number;
  vectorSimilarity: number | null;
  vectorExcluded: boolean;
  workflowStatus: string;
}): string[] {
  const chips: string[] = [];
  if (input.categoryMatch) {
    chips.push('same_category');
  }
  chips.push(`${Math.round(Math.max(0, input.geoDistanceMeters))} m`);
  if (
    !input.vectorExcluded &&
    input.vectorSimilarity !== null &&
    Number.isFinite(input.vectorSimilarity)
  ) {
    chips.push(`${Math.round(clamp01(input.vectorSimilarity) * 100)}% text match`);
  } else {
    chips.push('geo_category_fallback');
  }
  if (input.workflowStatus === 'resolved') {
    chips.push('recently_resolved');
  }
  return chips;
}

// ---------------------------------------------------------------------------
// Strict Zod v4 DTOs (Zero PII)
// ---------------------------------------------------------------------------

const Open311StatusLocalSchema = z.enum(['open', 'closed']);

const WorkflowStatusLocalSchema = z.enum([
  'reported',
  'in_progress',
  'needs_review',
  'reopened',
  'resolved',
  'merged',
  'rejected',
]);

const SeedPreviewAssetSchema = z
  .string()
  .regex(/^\/seed-evidence\/[a-zA-Z0-9_-]+\.svg$/)
  .nullable();

export const DuplicateCandidatePreviewSchema = z
  .object({
    canonicalIssueId: z.string().min(1).max(128),
    publicKey: z.string().min(1).max(64),
    title: z.string().min(1).max(200),
    category: IssueCategorySchema,
    workflowStatus: WorkflowStatusLocalSchema,
    open311Status: Open311StatusLocalSchema,
    severity: z.number().int().min(1).max(5),
    wardZone: z.string().min(1).max(120),
    areaLabel: z.string().min(1).max(120),
    jurisdiction: JurisdictionSchema,
    evidenceCount: z.number().int().min(0),
    confirmCount: z.number().int().min(0),
    previewAssetPath: SeedPreviewAssetSchema,
    geoDistanceMeters: z.number().min(0).max(100_000),
    vectorSimilarity: z.number().min(0).max(1).nullable(),
    combinedScore: z.number().min(0).max(1),
    categoryMatch: z.boolean(),
    confidenceTier: DuplicateConfidenceTierSchema,
    embeddingModel: z.string().min(1).max(160),
    vectorExcluded: z.boolean(),
    downgradedFromAutoLink: z.boolean(),
    factors: z.array(z.string().min(1).max(80)).max(8),
    updatedAtIso: z.string().datetime(),
  })
  .strict();

export const CheckDuplicatesRequestSchema = z
  .object({
    normalizedTitleEn: z.string().trim().min(4).max(160),
    normalizedSummaryEn: z.string().trim().min(10).max(800),
    category: IssueCategorySchema,
    lat: z.number().min(DELHI_NCR_LAT_MIN).max(DELHI_NCR_LAT_MAX),
    lng: z.number().min(DELHI_NCR_LNG_MIN).max(DELHI_NCR_LNG_MAX),
  })
  .strict();

export const CheckDuplicatesResponseSchema = z
  .object({
    routingBand: DuplicateConfidenceTierSchema,
    candidates: z
      .array(DuplicateCandidatePreviewSchema)
      .max(MAX_DUPLICATE_PROMPT_CANDIDATES),
    embeddingModel: z.string().min(1).max(160),
    mode: z.enum(['live_aws', 'demo_fallback']),
    vectorCheckAvailable: z.boolean(),
    borderlineCount: z.number().int().min(0),
    scorerVersion: z.string().min(1).max(40),
  })
  .strict();

export const UnlinkReportRequestSchema = z
  .object({
    expectedVersion: z.number().int().min(1).optional(),
    reason: z.string().trim().max(300).optional(),
  })
  .strict();

export const UnlinkReportResultSchema = z
  .object({
    reportId: z.string().min(1).max(128),
    previousCanonicalIssueId: z.string().min(1).max(128),
    previousCanonicalPublicKey: z.string().min(1).max(64),
    newCanonicalIssueId: z.string().min(1).max(128),
    newCanonicalPublicKey: z.string().min(1).max(64),
    evidenceItemId: z.string().min(1).max(128),
    didReverseConfirmation: z.boolean(),
    previousCanonicalVersion: z.number().int().min(1),
    createdAtIso: z.string().datetime(),
  })
  .strict();

export type DuplicateCandidatePreview = z.infer<
  typeof DuplicateCandidatePreviewSchema
>;
export type CheckDuplicatesRequest = z.infer<
  typeof CheckDuplicatesRequestSchema
>;
export type CheckDuplicatesResponse = z.infer<
  typeof CheckDuplicatesResponseSchema
>;
export type UnlinkReportRequest = z.infer<typeof UnlinkReportRequestSchema>;
export type UnlinkReportResult = z.infer<typeof UnlinkReportResultSchema>;
