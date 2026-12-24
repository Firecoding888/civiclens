import type { Open311Status, WorkflowStatus } from '@/core/domain/public-dto';
import type {
  IssueCategory,
  Jurisdiction,
  LanguageCode,
} from '@/core/domain/types';

export const SEED_EMBEDDING_MODEL = 'local-seeded-v1';
export const SEED_CLASSIFIER_MODEL = 'local-seeded-classifier-v1';
export const SEED_PROMPT_VERSION = 'v1.0.0';
export const EMBEDDING_DIMENSIONS = 1024;

export type SeedUserRole = 'residents' | 'moderators' | 'analysts';
export type SeedMediaType = 'photo' | 'audio' | 'text';
export type SeedVisibility = 'public' | 'internal';
export type SeedConfidenceTier = 'auto_link' | 'confirm_prompt' | 'new_issue';

export interface SeedUserProfile {
  id: string;
  cognitoSub: string;
  displayName: string;
  email: string;
  role: SeedUserRole;
  hideNamePublicly: boolean;
  isSeedPersona: boolean;
  createdAtIso: string;
  updatedAtIso: string;
}

export interface SeedCanonicalIssue {
  id: string;
  publicKey: string;
  title: string;
  summaryEn: string;
  language: LanguageCode;
  category: IssueCategory;
  open311Status: Open311Status;
  workflowStatus: WorkflowStatus;
  severity: number;
  wardZone: string;
  areaLabel: string;
  jurisdiction: Jurisdiction;
  lat: number;
  lng: number;
  embedding: number[];
  embeddingModel: string;
  evidenceCount: number;
  confirmCount: number;
  uniqueReporters: number;
  corroborationScore: number;
  priorityIndex: number;
  isCanonicalHighlight: boolean;
  mergedIntoIssueId: string | null;
  resolutionNote: string | null;
  version: number;
  createdAtIso: string;
  updatedAtIso: string;
}

export interface SeedReport {
  id: string;
  reporterId: string;
  canonicalIssueId: string;
  rawText: string;
  normalizedTitleEn: string;
  normalizedSummaryEn: string;
  language: LanguageCode;
  category: IssueCategory;
  severity: number;
  lat: number;
  lng: number;
  hideNamePublicly: boolean;
  status: WorkflowStatus;
  internalNote: string | null;
  createdAtIso: string;
}

export interface SeedEvidenceItem {
  id: string;
  publicKey: string;
  reportId: string;
  canonicalIssueId: string;
  reporterId: string;
  mediaType: SeedMediaType;
  language: LanguageCode;
  originalText: string;
  normalizedTextEn: string;
  s3Key: string | null;
  publicAssetPath: string | null;
  transcriptText: string | null;
  embedding: number[];
  embeddingModel: string;
  hideNamePublicly: boolean;
  isOriginalEvidence: boolean;
  createdAtIso: string;
}

export interface SeedDuplicateCandidate {
  id: string;
  sourceReportId: string | null;
  sourceIssueId: string | null;
  candidateIssueId: string;
  geoDistanceMeters: number;
  vectorSimilarity: number;
  categoryMatch: boolean;
  combinedScore: number;
  confidenceTier: SeedConfidenceTier;
  embeddingModel: string;
  residentDecision: string;
  moderatorDecision: string;
  rationaleJson: Record<string, unknown>;
  createdAtIso: string;
  resolvedAtIso: string | null;
}

export interface SeedTimelineEvent {
  id: string;
  canonicalIssueId: string;
  eventType: string;
  visibility: SeedVisibility;
  actorUserId: string | null;
  actorLabel: string;
  hideActorName: boolean;
  summary: string;
  originalText: string | null;
  normalizedTextEn: string | null;
  language: LanguageCode | null;
  payloadJson: Record<string, unknown>;
  statusFrom: string | null;
  statusTo: string | null;
  statusNotes: string | null;
  createdAtIso: string;
}

export interface SeedIssueMerge {
  id: string;
  sourceIssueId: string;
  targetIssueId: string;
  mergedByUserId: string;
  reason: string;
  snapshotJson: Record<string, unknown>;
  isReversed: boolean;
  reversedAtIso: string | null;
  reversedByUserId: string | null;
  createdAtIso: string;
}

export interface SeedAiInference {
  id: string;
  reportId: string | null;
  canonicalIssueId: string;
  taskType: string;
  modelId: string;
  promptVersion: string;
  mode: 'live_aws' | 'demo_fallback';
  confidence: number;
  factorsJson: Record<string, unknown>;
  outputJson: Record<string, unknown>;
  overrideByUserId: string | null;
  overrideNote: string | null;
  createdAtIso: string;
}

export interface SeedIssueConfirmation {
  id: string;
  userId: string;
  canonicalIssueId: string;
  createdAtIso: string;
}

export interface DelhiNcrSeedBundle {
  version: 1;
  embeddingModel: string;
  generatedAtIso: string;
  userProfiles: SeedUserProfile[];
  canonicalIssues: SeedCanonicalIssue[];
  reports: SeedReport[];
  evidenceItems: SeedEvidenceItem[];
  duplicateCandidates: SeedDuplicateCandidate[];
  issueTimelineEvents: SeedTimelineEvent[];
  issueMerges: SeedIssueMerge[];
  aiInferences: SeedAiInference[];
  issueConfirmations: SeedIssueConfirmation[];
}

function hashSeed(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/**
 * Generates a deterministic RFC-4122 v4-formatted UUID from a stable namespace key.
 * Pure JS (zero Node/browser globals) so CLI, server, and test runners share identical IDs.
 */
function deterministicUuid(key: string): string {
  const parts = [
    hashSeed(`${key}:0`),
    hashSeed(`${key}:1`),
    hashSeed(`${key}:2`),
    hashSeed(`${key}:3`),
  ];
  const hex = parts.map((n) => n.toString(16).padStart(8, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-4${hex.slice(13, 16)}-a${hex.slice(17, 20)}-${hex.slice(20, 32)}`;
}

export const DEMO_PERSONA_IDS = {
  resident: {
    id: deterministicUuid('user:resident-demo'),
    cognitoSub: 'local:resident-demo',
    displayName: 'Aarav Mehta',
    email: 'resident@civiclens.local',
    role: 'residents' as const,
  },
  moderator: {
    id: deterministicUuid('user:moderator-demo'),
    cognitoSub: 'local:moderator-demo',
    displayName: 'Priya Sharma',
    email: 'moderator@civiclens.local',
    role: 'moderators' as const,
  },
  analyst: {
    id: deterministicUuid('user:analyst-demo'),
    cognitoSub: 'local:analyst-demo',
    displayName: 'Rohan Verma',
    email: 'analyst@civiclens.local',
    role: 'analysts' as const,
  },
} as const;

const EXTRA_AUTHOR_IDS = {
  meera: deterministicUuid('user:meera-nair'),
  kabir: deterministicUuid('user:kabir-singh'),
} as const;

const CATEGORY_PREVIEW_ASSETS: Record<IssueCategory, string> = {
  pothole: '/seed-evidence/pothole-preview.svg',
  garbage: '/seed-evidence/garbage-preview.svg',
  water_leakage: '/seed-evidence/water-leak-preview.svg',
  streetlight: '/seed-evidence/streetlight-preview.svg',
  drainage: '/seed-evidence/drainage-preview.svg',
};

const TOPIC_INDEX_MAP: Record<IssueCategory, number> = {
  pothole: 0,
  garbage: 1,
  water_leakage: 2,
  streetlight: 3,
  drainage: 4,
};

/**
 * Generates a deterministic 1024-dim unit vector anchored in a topic subspace so
 * same-category items align tightly in cosine space while distinct categories separate cleanly.
 */
export function createDeterministicEmbedding(
  seedKey: string,
  topicIndex: number,
): number[] {
  const vec = new Array<number>(EMBEDDING_DIMENSIONS).fill(0);
  const blockSize = 128;
  const topicOffset = ((topicIndex % 8) + 8) % 8 * blockSize;

  let state = hashSeed(seedKey) || 1;
  const nextRand = () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return (state / 0xffffffff) * 2 - 1;
  };

  for (let i = 0; i < EMBEDDING_DIMENSIONS; i += 1) {
    const inTopicBand = i >= topicOffset && i < topicOffset + blockSize;
    const baseSignal = inTopicBand ? 0.65 + 0.25 * nextRand() : 0.06 * nextRand();
    vec[i] = baseSignal;
  }

  let sumSq = 0;
  for (let i = 0; i < EMBEDDING_DIMENSIONS; i += 1) {
    sumSq += vec[i] * vec[i];
  }
  const norm = Math.sqrt(sumSq) || 1;
  return vec.map((v) => Number((v / norm).toFixed(6)));
}

interface RawEvidenceSpec {
  publicKey: string;
  reporterKey: keyof typeof REPORTER_KEY_MAP;
  mediaType: SeedMediaType;
  language: LanguageCode;
  originalText: string;
  normalizedTextEn: string;
  includeAsset?: boolean;
  transcriptText?: string | null;
  hideNamePublicly?: boolean;
  isOriginalEvidence?: boolean;
  internalNote?: string | null;
  createdAtIso: string;
}

interface RawIssueSpec {
  publicKey: string;
  title: string;
  summaryEn: string;
  language: LanguageCode;
  category: IssueCategory;
  open311Status: Open311Status;
  workflowStatus: WorkflowStatus;
  severity: number;
  wardZone: string;
  areaLabel: string;
  jurisdiction: Jurisdiction;
  lat: number;
  lng: number;
  confirmCount: number;
  isCanonicalHighlight?: boolean;
  mergedIntoPublicKey?: string;
  resolutionNote?: string | null;
  topicOverride?: number;
  createdAtIso: string;
  updatedAtIso: string;
  evidence: RawEvidenceSpec[];
}

const REPORTER_KEY_MAP = {
  resident: DEMO_PERSONA_IDS.resident.id,
  moderator: DEMO_PERSONA_IDS.moderator.id,
  analyst: DEMO_PERSONA_IDS.analyst.id,
  meera: EXTRA_AUTHOR_IDS.meera,
  kabir: EXTRA_AUTHOR_IDS.kabir,
} as const;

const RAW_ISSUES: readonly RawIssueSpec[] = [
  // ── 1. Connaught Place (NDMC) — 4 issues (3 active + 1 merged) ─────────────
  {
    publicKey: 'dl-rd-001',
    title: 'Deep road pothole near Rajiv Chowk Metro Gate 4',
    summaryEn:
      'Deep water-filled pothole outside Rajiv Chowk Metro Gate 4 slowing peak-hour traffic.',
    language: 'en',
    category: 'pothole',
    open311Status: 'open',
    workflowStatus: 'in_progress',
    severity: 4,
    wardZone: 'Connaught Place',
    areaLabel: 'Connaught Place',
    jurisdiction: 'NDMC',
    lat: 28.6328,
    lng: 77.2195,
    confirmCount: 8,
    isCanonicalHighlight: true,
    createdAtIso: '2026-12-23T09:00:00.000Z',
    updatedAtIso: '2026-12-24T06:45:00.000Z',
    evidence: [
      {
        publicKey: 'rep-rc-001',
        reporterKey: 'resident',
        mediaType: 'photo',
        language: 'en',
        originalText:
          'Large pothole outside Rajiv Chowk Gate 4 causing traffic slowdown.',
        normalizedTextEn:
          'Large pothole outside Rajiv Chowk Gate 4 causing traffic slowdown.',
        includeAsset: true,
        createdAtIso: '2026-12-24T04:45:00.000Z',
        internalNote: 'INTERNAL-TRIAGE-NOTE-ONLY: NDMC road crew notified.',
      },
      {
        publicKey: 'rep-rc-002',
        reporterKey: 'meera',
        mediaType: 'audio',
        language: 'hi',
        originalText: 'राजीव चौक गेट 4 के बाहर सड़क पर बहुत बड़ा गड्ढा है।',
        normalizedTextEn:
          'There is a very large pothole on the road outside Rajiv Chowk Gate 4.',
        transcriptText: 'राजीव चौक गेट 4 के बाहर सड़क पर बहुत बड़ा गड्ढा है।',
        includeAsset: false,
        createdAtIso: '2026-12-24T05:45:00.000Z',
      },
      {
        publicKey: 'rep-rc-003',
        reporterKey: 'kabir',
        mediaType: 'photo',
        language: 'hinglish',
        originalText:
          'Gate 4 Rajiv Chowk ke paas deep gaddha, rain me paani bhar gaya.',
        normalizedTextEn:
          'Deep pothole near Rajiv Chowk Gate 4 filled with water after rain.',
        includeAsset: true,
        createdAtIso: '2026-12-24T06:07:00.000Z',
      },
    ],
  },
  {
    publicKey: 'dl-cp-002',
    title: 'Cracked asphalt strip on Outer Circle near Barakhamba exit',
    summaryEn:
      'Consolidated road-surface damage along Connaught Place Outer Circle lane near Barakhamba exit.',
    language: 'en',
    category: 'pothole',
    open311Status: 'open',
    workflowStatus: 'in_progress',
    severity: 3,
    wardZone: 'Connaught Place',
    areaLabel: 'Connaught Place Outer Circle',
    jurisdiction: 'NDMC',
    lat: 28.6311,
    lng: 77.2229,
    confirmCount: 5,
    createdAtIso: '2026-12-21T10:00:00.000Z',
    updatedAtIso: '2026-12-23T17:10:00.000Z',
    evidence: [
      {
        publicKey: 'ev-cp-002a',
        reporterKey: 'resident',
        mediaType: 'photo',
        language: 'en',
        originalText:
          'Broken asphalt edge forcing two-wheelers to swerve near Barakhamba exit.',
        normalizedTextEn:
          'Broken asphalt edge forcing two-wheelers to swerve near Barakhamba exit.',
        includeAsset: true,
        createdAtIso: '2026-12-21T10:00:00.000Z',
      },
      {
        publicKey: 'ev-cp-002b',
        reporterKey: 'kabir',
        mediaType: 'text',
        language: 'hinglish',
        originalText: 'Barakhamba exit ke aage road surface bilkul ukhda hua hai.',
        normalizedTextEn:
          'The road surface ahead of Barakhamba exit is completely torn up.',
        createdAtIso: '2026-12-21T15:30:00.000Z',
      },
      {
        publicKey: 'ev-cp-004a',
        reporterKey: 'meera',
        mediaType: 'photo',
        language: 'hi',
        originalText: 'बाराखंभा मोड़ के पास डामर टूटने से रात में खतरा बढ़ गया है।',
        normalizedTextEn:
          'Broken asphalt near the Barakhamba turn increases hazard at night.',
        includeAsset: true,
        isOriginalEvidence: false,
        internalNote:
          'INTERNAL-TRIAGE-NOTE-ONLY: Re-linked non-destructively from dl-cp-004-merged.',
        createdAtIso: '2026-12-22T08:15:00.000Z',
      },
      {
        publicKey: 'ev-cp-004b',
        reporterKey: 'resident',
        mediaType: 'text',
        language: 'en',
        originalText:
          'Same damaged lane patch outside Outer Circle Block M bus stop.',
        normalizedTextEn:
          'Same damaged lane patch outside Outer Circle Block M bus stop.',
        isOriginalEvidence: false,
        createdAtIso: '2026-12-22T11:40:00.000Z',
      },
    ],
  },
  {
    publicKey: 'dl-cp-003',
    title: 'Flickering pedestrian bollard lights in Palika Bazar corridor',
    summaryEn:
      'Three walkway bollards flicker intermittently along the Palika Bazar entrance plaza.',
    language: 'en',
    category: 'streetlight',
    open311Status: 'open',
    workflowStatus: 'reported',
    severity: 2,
    wardZone: 'Connaught Place',
    areaLabel: 'Palika Bazar Plaza',
    jurisdiction: 'NDMC',
    lat: 28.6319,
    lng: 77.2181,
    confirmCount: 3,
    createdAtIso: '2026-12-22T19:00:00.000Z',
    updatedAtIso: '2026-12-23T09:15:00.000Z',
    evidence: [
      {
        publicKey: 'ev-cp-003a',
        reporterKey: 'meera',
        mediaType: 'photo',
        language: 'en',
        originalText:
          'Walkway bollard lights keep blinking off after 7 PM near Palika Gate 1.',
        normalizedTextEn:
          'Walkway bollard lights keep blinking off after 7 PM near Palika Gate 1.',
        includeAsset: true,
        createdAtIso: '2026-12-22T19:00:00.000Z',
      },
      {
        publicKey: 'ev-cp-003b',
        reporterKey: 'kabir',
        mediaType: 'text',
        language: 'hinglish',
        originalText: 'Palika entry ke lights band chalu ho rahe hain.',
        normalizedTextEn:
          'Lights near Palika entry are turning on and off repeatedly.',
        createdAtIso: '2026-12-23T09:15:00.000Z',
      },
    ],
  },
  {
    publicKey: 'dl-cp-004-merged',
    title: 'Outer Circle Block M road surface depression (merged)',
    summaryEn:
      'Duplicate report cluster merged non-destructively into dl-cp-002 after moderator verification.',
    language: 'en',
    category: 'pothole',
    open311Status: 'closed',
    workflowStatus: 'merged',
    severity: 3,
    wardZone: 'Connaught Place',
    areaLabel: 'Connaught Place Block M',
    jurisdiction: 'NDMC',
    lat: 28.6313,
    lng: 77.2226,
    confirmCount: 2,
    mergedIntoPublicKey: 'dl-cp-002',
    resolutionNote: 'Merged into canonical issue dl-cp-002; evidence preserved.',
    createdAtIso: '2026-12-22T08:15:00.000Z',
    updatedAtIso: '2026-12-23T12:00:00.000Z',
    evidence: [],
  },

  // ── 2. Lajpat Nagar (MCD) — 4 issues ───────────────────────────────────────
  {
    publicKey: 'dl-gb-002',
    title: 'लाजपत नगर मार्केट के पीछे कचरे का ढेर जमा है।',
    summaryEn:
      'Uncollected market waste piling up behind Lajpat Nagar Central Market lane.',
    language: 'hi',
    category: 'garbage',
    open311Status: 'open',
    workflowStatus: 'reported',
    severity: 3,
    wardZone: 'Lajpat Nagar',
    areaLabel: 'Lajpat Nagar II',
    jurisdiction: 'MCD',
    lat: 28.5677,
    lng: 77.2433,
    confirmCount: 11,
    createdAtIso: '2026-12-22T07:00:00.000Z',
    updatedAtIso: '2026-12-24T05:30:00.000Z',
    evidence: [
      {
        publicKey: 'ev-gb-002a',
        reporterKey: 'meera',
        mediaType: 'photo',
        language: 'hi',
        originalText: 'सेंट्रल मार्केट के पीछे सुबह से कचरे का ढेर लगा हुआ है।',
        normalizedTextEn:
          'Garbage has been piled behind Central Market since morning.',
        includeAsset: true,
        createdAtIso: '2026-12-22T07:00:00.000Z',
      },
      {
        publicKey: 'ev-gb-002b',
        reporterKey: 'resident',
        mediaType: 'text',
        language: 'en',
        originalText:
          'Overflowing open bin behind Lajpat Nagar II service road blocking carts.',
        normalizedTextEn:
          'Overflowing open bin behind Lajpat Nagar II service road blocking carts.',
        createdAtIso: '2026-12-22T14:20:00.000Z',
      },
      {
        publicKey: 'ev-gb-002c',
        reporterKey: 'kabir',
        mediaType: 'audio',
        language: 'hinglish',
        originalText: 'Yahan market ke back lane me badboo bahut zyada hai.',
        normalizedTextEn:
          'There is a strong foul smell in the market back lane here.',
        transcriptText: 'Yahan market ke back lane me badboo bahut zyada hai.',
        createdAtIso: '2026-12-23T08:05:00.000Z',
      },
      {
        publicKey: 'ev-gb-002d',
        reporterKey: 'meera',
        mediaType: 'photo',
        language: 'hi',
        originalText: 'आज भी एमसीडी की गाड़ी नहीं आई, कूड़ा सड़क पर फैल रहा है।',
        normalizedTextEn:
          'MCD pickup truck still did not arrive today; waste is spreading on the road.',
        includeAsset: true,
        createdAtIso: '2026-12-23T18:10:00.000Z',
      },
      {
        publicKey: 'ev-gb-002e',
        reporterKey: 'resident',
        mediaType: 'text',
        language: 'en',
        originalText:
          'Stray cattle scattering plastic debris into the adjoining pedestrian alley.',
        normalizedTextEn:
          'Stray cattle scattering plastic debris into the adjoining pedestrian alley.',
        createdAtIso: '2026-12-24T05:30:00.000Z',
      },
    ],
  },
  {
    publicKey: 'dl-ln-002',
    title: 'Clogged side gully near Lajpat Nagar Metro parking exit',
    summaryEn:
      'Silt buildup is blocking surface water entry into the Lajpat Nagar Metro exit gully.',
    language: 'en',
    category: 'drainage',
    open311Status: 'open',
    workflowStatus: 'in_progress',
    severity: 3,
    wardZone: 'Lajpat Nagar',
    areaLabel: 'Lajpat Nagar Metro Exit',
    jurisdiction: 'MCD',
    lat: 28.5698,
    lng: 77.2367,
    confirmCount: 4,
    createdAtIso: '2026-12-21T12:15:00.000Z',
    updatedAtIso: '2026-12-23T16:40:00.000Z',
    evidence: [
      {
        publicKey: 'ev-ln-002a',
        reporterKey: 'kabir',
        mediaType: 'photo',
        language: 'en',
        originalText: 'Gully grate completely packed with leaves and market wrappers.',
        normalizedTextEn:
          'Gully grate completely packed with leaves and market wrappers.',
        includeAsset: true,
        createdAtIso: '2026-12-21T12:15:00.000Z',
      },
      {
        publicKey: 'ev-ln-002b',
        reporterKey: 'meera',
        mediaType: 'text',
        language: 'hi',
        originalText: 'हल्की बारिश में ही मेट्रो पार्किंग के पास पानी जमा हो जाता है।',
        normalizedTextEn:
          'Even light rain causes water accumulation near the metro parking.',
        createdAtIso: '2026-12-23T16:40:00.000Z',
      },
    ],
  },
  {
    publicKey: 'dl-ln-003',
    title: 'Broken speed-breaker edge causing potholes on Amar Colony lane',
    summaryEn:
      'Disintegrating asphalt along a sharp speed-breaker near Amar Colony market.',
    language: 'en',
    category: 'pothole',
    open311Status: 'open',
    workflowStatus: 'needs_review',
    severity: 4,
    wardZone: 'Lajpat Nagar',
    areaLabel: 'Amar Colony, Lajpat Nagar IV',
    jurisdiction: 'MCD',
    lat: 28.5594,
    lng: 77.2439,
    confirmCount: 6,
    createdAtIso: '2026-12-20T16:00:00.000Z',
    updatedAtIso: '2026-12-23T14:20:00.000Z',
    evidence: [
      {
        publicKey: 'ev-ln-003a',
        reporterKey: 'resident',
        mediaType: 'photo',
        language: 'en',
        originalText:
          'Jagged pothole edge next to the speed breaker outside Block C.',
        normalizedTextEn:
          'Jagged pothole edge next to the speed breaker outside Block C.',
        includeAsset: true,
        createdAtIso: '2026-12-20T16:00:00.000Z',
      },
      {
        publicKey: 'ev-ln-003b',
        reporterKey: 'kabir',
        mediaType: 'text',
        language: 'hinglish',
        originalText: 'Auto rickshaw aksar yahan wheel phasne se jhatka lagta hai.',
        normalizedTextEn:
          'Auto rickshaws frequently jolt here when wheels catch the pit.',
        createdAtIso: '2026-12-22T09:10:00.000Z',
      },
      {
        publicKey: 'ev-ln-003c',
        reporterKey: 'meera',
        mediaType: 'text',
        language: 'en',
        originalText:
          'Patch repair washed away during morning street cleaning runoff.',
        normalizedTextEn:
          'Patch repair washed away during morning street cleaning runoff.',
        createdAtIso: '2026-12-23T14:20:00.000Z',
      },
    ],
  },
  {
    publicKey: 'dl-ln-004',
    title: 'Dark stretch streetlights restored near Lajpat Nagar III park',
    summaryEn:
      'Streetlight outage along Block B park lane resolved with LED driver replacement.',
    language: 'en',
    category: 'streetlight',
    open311Status: 'closed',
    workflowStatus: 'resolved',
    severity: 2,
    wardZone: 'Lajpat Nagar',
    areaLabel: 'Lajpat Nagar III',
    jurisdiction: 'MCD',
    lat: 28.5662,
    lng: 77.2348,
    confirmCount: 4,
    resolutionNote: 'Replaced faulty LED drivers on poles LN-14 and LN-15.',
    createdAtIso: '2026-12-18T19:30:00.000Z',
    updatedAtIso: '2026-12-22T20:15:00.000Z',
    evidence: [
      {
        publicKey: 'ev-ln-004a',
        reporterKey: 'meera',
        mediaType: 'photo',
        language: 'en',
        originalText: 'Two park-facing poles completely dark during evening walk.',
        normalizedTextEn: 'Two park-facing poles completely dark during evening walk.',
        includeAsset: true,
        createdAtIso: '2026-12-18T19:30:00.000Z',
      },
      {
        publicKey: 'ev-ln-004b',
        reporterKey: 'resident',
        mediaType: 'text',
        language: 'en',
        originalText: 'Confirmed both poles glowing brightly after maintenance visit.',
        normalizedTextEn:
          'Confirmed both poles glowing brightly after maintenance visit.',
        createdAtIso: '2026-12-22T20:15:00.000Z',
      },
    ],
  },

  // ── 3. Rohini Sector 7 (DJB / MCD) — 4 issues ──────────────────────────────
  {
    publicKey: 'dl-wl-003',
    title: 'Sector 7 metro road par DJB pipe line leak ho rahi hai',
    summaryEn:
      'Persistent DJB water supply pipeline leak wasting potable water along Rohini Sector 7 metro road.',
    language: 'hinglish',
    category: 'water_leakage',
    open311Status: 'open',
    workflowStatus: 'in_progress',
    severity: 4,
    wardZone: 'Rohini Sector 7',
    areaLabel: 'Rohini Sector 7',
    jurisdiction: 'DJB',
    lat: 28.7079,
    lng: 77.1157,
    confirmCount: 9,
    topicOverride: 2,
    createdAtIso: '2026-12-22T06:00:00.000Z',
    updatedAtIso: '2026-12-24T04:15:00.000Z',
    evidence: [
      {
        publicKey: 'ev-wl-003a',
        reporterKey: 'kabir',
        mediaType: 'photo',
        language: 'hinglish',
        originalText: 'Sector 7 metro road par DJB pipe line subah se leak ho rahi hai.',
        normalizedTextEn:
          'DJB pipeline has been leaking on Sector 7 metro road since morning.',
        includeAsset: true,
        createdAtIso: '2026-12-22T06:00:00.000Z',
      },
      {
        publicKey: 'ev-wl-003b',
        reporterKey: 'meera',
        mediaType: 'audio',
        language: 'hi',
        originalText: 'पाइप टूटने की वजह से सड़क पर काफी साफ पानी बह रहा है।',
        normalizedTextEn:
          'A large amount of clean water is flowing across the road due to a broken pipe.',
        transcriptText: 'पाइप टूटने की वजह से सड़क पर काफी साफ पानी बह रहा है।',
        createdAtIso: '2026-12-22T11:30:00.000Z',
      },
      {
        publicKey: 'ev-wl-003c',
        reporterKey: 'resident',
        mediaType: 'text',
        language: 'en',
        originalText:
          'Water pressure dropped in nearby Pocket D houses since the leak began.',
        normalizedTextEn:
          'Water pressure dropped in nearby Pocket D houses since the leak began.',
        createdAtIso: '2026-12-23T07:45:00.000Z',
      },
      {
        publicKey: 'ev-wl-003d',
        reporterKey: 'kabir',
        mediaType: 'photo',
        language: 'en',
        originalText: 'Puddle expanding toward the bus bay by late evening.',
        normalizedTextEn: 'Puddle expanding toward the bus bay by late evening.',
        includeAsset: true,
        createdAtIso: '2026-12-24T04:15:00.000Z',
      },
    ],
  },
  {
    publicKey: 'dl-rh-002',
    title: 'Uncovered dhalao spill along Rohini Sector 7 community park',
    summaryEn:
      'Open dhalao enclosure spilling dry waste onto the adjacent footpath.',
    language: 'en',
    category: 'garbage',
    open311Status: 'open',
    workflowStatus: 'reported',
    severity: 3,
    wardZone: 'Rohini Sector 7',
    areaLabel: 'Rohini Sector 7 Park Edge',
    jurisdiction: 'MCD',
    lat: 28.7095,
    lng: 77.1192,
    confirmCount: 4,
    createdAtIso: '2026-12-22T09:00:00.000Z',
    updatedAtIso: '2026-12-23T11:10:00.000Z',
    evidence: [
      {
        publicKey: 'ev-rh-002a',
        reporterKey: 'meera',
        mediaType: 'photo',
        language: 'en',
        originalText: 'Waste bags spilling across half the morning-walk footpath.',
        normalizedTextEn:
          'Waste bags spilling across half the morning-walk footpath.',
        includeAsset: true,
        createdAtIso: '2026-12-22T09:00:00.000Z',
      },
      {
        publicKey: 'ev-rh-002b',
        reporterKey: 'resident',
        mediaType: 'text',
        language: 'hi',
        originalText: 'पार्क गेट के पास सफाई नहीं होने से बच्चों को परेशानी है।',
        normalizedTextEn:
          'Lack of cleaning near the park gate is troubling children.',
        createdAtIso: '2026-12-23T11:10:00.000Z',
      },
    ],
  },
  {
    publicKey: 'dl-rh-003',
    title: 'Sunken utility trench near Rohini West bus stand',
    summaryEn:
      'Poorly compacted cable trench has settled creating a linear road rut.',
    language: 'en',
    category: 'pothole',
    open311Status: 'open',
    workflowStatus: 'reported',
    severity: 3,
    wardZone: 'Rohini Sector 7',
    areaLabel: 'Rohini West Bus Stand',
    jurisdiction: 'PWD',
    lat: 28.7141,
    lng: 77.1149,
    confirmCount: 5,
    createdAtIso: '2026-12-21T14:00:00.000Z',
    updatedAtIso: '2026-12-23T08:30:00.000Z',
    evidence: [
      {
        publicKey: 'ev-rh-003a',
        reporterKey: 'kabir',
        mediaType: 'photo',
        language: 'en',
        originalText: 'Excavation patch sank 3 inches after telecom duct work.',
        normalizedTextEn:
          'Excavation patch sank 3 inches after telecom duct work.',
        includeAsset: true,
        createdAtIso: '2026-12-21T14:00:00.000Z',
      },
      {
        publicKey: 'ev-rh-003b',
        reporterKey: 'resident',
        mediaType: 'text',
        language: 'hinglish',
        originalText: 'Bus stand turning par scooters slip ho rahe hain.',
        normalizedTextEn:
          'Scooters are slipping at the turn near the bus stand.',
        createdAtIso: '2026-12-23T08:30:00.000Z',
      },
    ],
  },
  {
    publicKey: 'dl-rh-004',
    title: 'Slow valve seepage near Rohini Pocket D feeder junction',
    summaryEn:
      'Borderline duplicate candidate near dl-wl-003 awaiting resident or moderator confirmation.',
    language: 'en',
    category: 'water_leakage',
    open311Status: 'open',
    workflowStatus: 'needs_review',
    severity: 3,
    wardZone: 'Rohini Sector 7',
    areaLabel: 'Rohini Pocket D Feeder',
    jurisdiction: 'DJB',
    lat: 28.7082,
    lng: 77.1162,
    confirmCount: 3,
    topicOverride: 2,
    createdAtIso: '2026-12-23T06:20:00.000Z',
    updatedAtIso: '2026-12-24T01:45:00.000Z',
    evidence: [
      {
        publicKey: 'ev-rh-004a',
        reporterKey: 'meera',
        mediaType: 'photo',
        language: 'hinglish',
        originalText: 'Pocket D corner valve ke paas paani seep kar raha hai.',
        normalizedTextEn: 'Water is seeping near the Pocket D corner valve.',
        includeAsset: true,
        internalNote:
          'INTERNAL-TRIAGE-NOTE-ONLY: Evaluate merge with dl-wl-003 after DJB inspection.',
        createdAtIso: '2026-12-23T06:20:00.000Z',
      },
      {
        publicKey: 'ev-rh-004b',
        reporterKey: 'resident',
        mediaType: 'text',
        language: 'en',
        originalText:
          'Unsure if this is the same main leak from metro road flowing downhill.',
        normalizedTextEn:
          'Unsure if this is the same main leak from metro road flowing downhill.',
        createdAtIso: '2026-12-24T01:45:00.000Z',
      },
    ],
  },

  // ── 4. Dwarka Sector 10 (DDA / PWD) — 3 issues ─────────────────────────────
  {
    publicKey: 'dl-sl-004',
    title: 'Non-functional LED streetlights along Dwarka Sector 10 park lane',
    summaryEn:
      'Series of LED streetlights along Dwarka Sector 10 park lane restored and verified.',
    language: 'en',
    category: 'streetlight',
    open311Status: 'closed',
    workflowStatus: 'resolved',
    severity: 2,
    wardZone: 'Dwarka Sector 10',
    areaLabel: 'Dwarka Sector 10',
    jurisdiction: 'DDA',
    lat: 28.5812,
    lng: 77.0574,
    confirmCount: 6,
    resolutionNote:
      'Replaced 4 LED luminaires and feeder timer box; verified during evening patrol.',
    createdAtIso: '2026-12-19T18:00:00.000Z',
    updatedAtIso: '2026-12-23T18:20:00.000Z',
    evidence: [
      {
        publicKey: 'ev-sl-004a',
        reporterKey: 'resident',
        mediaType: 'photo',
        language: 'en',
        originalText:
          'Four consecutive streetlights unlit along Dwarka Sector 10 park walkway.',
        normalizedTextEn:
          'Four consecutive streetlights unlit along Dwarka Sector 10 park walkway.',
        includeAsset: true,
        createdAtIso: '2026-12-19T18:00:00.000Z',
      },
      {
        publicKey: 'ev-sl-004b',
        reporterKey: 'meera',
        mediaType: 'text',
        language: 'hi',
        originalText: 'अब पार्क लेन की सभी स्ट्रीटलाइट ठीक से जल रही हैं।',
        normalizedTextEn:
          'All streetlights along the park lane are now working properly.',
        createdAtIso: '2026-12-23T18:20:00.000Z',
      },
    ],
  },
  {
    publicKey: 'dl-dw-002',
    title: 'Damaged paver blocks creating trip hazard near Sector 10 sports complex',
    summaryEn:
      'Loose interlocking pavers leaving shallow potholes at the sports complex crossing.',
    language: 'en',
    category: 'pothole',
    open311Status: 'open',
    workflowStatus: 'in_progress',
    severity: 3,
    wardZone: 'Dwarka Sector 10',
    areaLabel: 'Sector 10 Sports Complex',
    jurisdiction: 'DDA',
    lat: 28.5831,
    lng: 77.0612,
    confirmCount: 4,
    createdAtIso: '2026-12-21T07:30:00.000Z',
    updatedAtIso: '2026-12-23T13:05:00.000Z',
    evidence: [
      {
        publicKey: 'ev-dw-002a',
        reporterKey: 'kabir',
        mediaType: 'photo',
        language: 'en',
        originalText: 'Multiple interlocking blocks missing near the zebra crossing.',
        normalizedTextEn:
          'Multiple interlocking blocks missing near the zebra crossing.',
        includeAsset: true,
        createdAtIso: '2026-12-21T07:30:00.000Z',
      },
      {
        publicKey: 'ev-dw-002b',
        reporterKey: 'resident',
        mediaType: 'text',
        language: 'en',
        originalText: 'Elderly joggers have tripped twice near the north gate ramp.',
        normalizedTextEn:
          'Elderly joggers have tripped twice near the north gate ramp.',
        createdAtIso: '2026-12-23T13:05:00.000Z',
      },
    ],
  },
  {
    publicKey: 'dl-dw-003',
    title: 'Standing drain water behind Dwarka District Court service lane',
    summaryEn:
      'Slow drainage causing persistent stagnant water outside the service road curb.',
    language: 'en',
    category: 'drainage',
    open311Status: 'open',
    workflowStatus: 'reported',
    severity: 3,
    wardZone: 'Dwarka Sector 10',
    areaLabel: 'Dwarka District Court Lane',
    jurisdiction: 'PWD',
    lat: 28.5794,
    lng: 77.0548,
    confirmCount: 5,
    createdAtIso: '2026-12-22T11:20:00.000Z',
    updatedAtIso: '2026-12-23T19:00:00.000Z',
    evidence: [
      {
        publicKey: 'ev-dw-003a',
        reporterKey: 'meera',
        mediaType: 'photo',
        language: 'en',
        originalText: 'Stagnant grey water along curb attracting mosquitoes.',
        normalizedTextEn:
          'Stagnant grey water along curb attracting mosquitoes.',
        includeAsset: true,
        createdAtIso: '2026-12-22T11:20:00.000Z',
      },
      {
        publicKey: 'ev-dw-003b',
        reporterKey: 'kabir',
        mediaType: 'text',
        language: 'hinglish',
        originalText: 'Service lane ka nala block lag raha hai, paani nikal nahi raha.',
        normalizedTextEn:
          'The service lane drain seems blocked; water is not draining out.',
        createdAtIso: '2026-12-23T19:00:00.000Z',
      },
    ],
  },

  // ── 5. Sector 62 Noida (Noida Authority) — 4 issues ────────────────────────
  {
    publicKey: 'up-dr-005',
    title: 'Blocked stormwater drain overflowing near Noida Sector 62 crossing',
    summaryEn:
      'Stormwater drain overflow spilling across the main Sector 62 Noida intersection.',
    language: 'en',
    category: 'drainage',
    open311Status: 'open',
    workflowStatus: 'needs_review',
    severity: 4,
    wardZone: 'Sector 62 Noida',
    areaLabel: 'Sector 62, Noida',
    jurisdiction: 'Noida Authority',
    lat: 28.6279,
    lng: 77.3649,
    confirmCount: 7,
    createdAtIso: '2026-12-21T15:00:00.000Z',
    updatedAtIso: '2026-12-24T02:10:00.000Z',
    evidence: [
      {
        publicKey: 'ev-dr-005a',
        reporterKey: 'resident',
        mediaType: 'photo',
        language: 'en',
        originalText:
          'Overflowing stormwater drain flooding the left turn lane near Sector 62 roundabout.',
        normalizedTextEn:
          'Overflowing stormwater drain flooding the left turn lane near Sector 62 roundabout.',
        includeAsset: true,
        createdAtIso: '2026-12-21T15:00:00.000Z',
      },
      {
        publicKey: 'ev-dr-005b',
        reporterKey: 'meera',
        mediaType: 'text',
        language: 'hi',
        originalText: 'नाली जाम होने से ऑफिस जाने वालों को कीचड़ से गुजरना पड़ रहा है।',
        normalizedTextEn:
          'Due to the blocked drain, commuters are forced to wade through sludge.',
        createdAtIso: '2026-12-22T09:40:00.000Z',
      },
      {
        publicKey: 'ev-dr-005c',
        reporterKey: 'kabir',
        mediaType: 'audio',
        language: 'hinglish',
        originalText: 'Sector 62 crossing pe drain ka slab bhi toot raha hai.',
        normalizedTextEn:
          'The drain slab at Sector 62 crossing is also cracking.',
        transcriptText: 'Sector 62 crossing pe drain ka slab bhi toot raha hai.',
        createdAtIso: '2026-12-23T10:25:00.000Z',
      },
      {
        publicKey: 'ev-dr-005d',
        reporterKey: 'resident',
        mediaType: 'photo',
        language: 'en',
        originalText: 'Silt removed partially but overflow resumed overnight.',
        normalizedTextEn: 'Silt removed partially but overflow resumed overnight.',
        includeAsset: true,
        createdAtIso: '2026-12-24T02:10:00.000Z',
      },
    ],
  },
  {
    publicKey: 'up-no-002',
    title: 'Construction debris dumped beside Sector 62 metro feeder bay',
    summaryEn:
      'Concrete rubble and waste bags obstructing the feeder auto pickup lane.',
    language: 'en',
    category: 'garbage',
    open311Status: 'open',
    workflowStatus: 'in_progress',
    severity: 3,
    wardZone: 'Sector 62 Noida',
    areaLabel: 'Sector 62 Metro Feeder Bay',
    jurisdiction: 'Noida Authority',
    lat: 28.6258,
    lng: 77.3672,
    confirmCount: 4,
    createdAtIso: '2026-12-22T10:30:00.000Z',
    updatedAtIso: '2026-12-23T17:45:00.000Z',
    evidence: [
      {
        publicKey: 'ev-no-002a',
        reporterKey: 'kabir',
        mediaType: 'photo',
        language: 'en',
        originalText: 'Unmarked rubble heap taking up half the bus drop-off pocket.',
        normalizedTextEn:
          'Unmarked rubble heap taking up half the bus drop-off pocket.',
        includeAsset: true,
        createdAtIso: '2026-12-22T10:30:00.000Z',
      },
      {
        publicKey: 'ev-no-002b',
        reporterKey: 'meera',
        mediaType: 'text',
        language: 'en',
        originalText: 'Dust cloud whenever cabs pass the debris pile.',
        normalizedTextEn: 'Dust cloud whenever cabs pass the debris pile.',
        createdAtIso: '2026-12-23T17:45:00.000Z',
      },
    ],
  },
  {
    publicKey: 'up-no-003',
    title: 'Patchy road crater outside Institutional Area Gate 2',
    summaryEn:
      'Multiple small potholes merging across the outer carriageway near Gate 2.',
    language: 'en',
    category: 'pothole',
    open311Status: 'open',
    workflowStatus: 'reported',
    severity: 3,
    wardZone: 'Sector 62 Noida',
    areaLabel: 'Institutional Area, Noida 62',
    jurisdiction: 'Noida Authority',
    lat: 28.6295,
    lng: 77.3614,
    confirmCount: 5,
    createdAtIso: '2026-12-22T13:15:00.000Z',
    updatedAtIso: '2026-12-23T15:00:00.000Z',
    evidence: [
      {
        publicKey: 'ev-no-003a',
        reporterKey: 'resident',
        mediaType: 'photo',
        language: 'en',
        originalText: 'Sharp-edged crater damaging rims on the service exit.',
        normalizedTextEn:
          'Sharp-edged crater damaging rims on the service exit.',
        includeAsset: true,
        createdAtIso: '2026-12-22T13:15:00.000Z',
      },
      {
        publicKey: 'ev-no-003b',
        reporterKey: 'kabir',
        mediaType: 'text',
        language: 'hinglish',
        originalText: 'Gate 2 exit pe do chhote gaddhe milkar bada ban gaya hai.',
        normalizedTextEn:
          'Two small potholes at Gate 2 exit have merged into a large one.',
        createdAtIso: '2026-12-23T15:00:00.000Z',
      },
    ],
  },
  {
    publicKey: 'up-no-004',
    title: 'Sector 62 D-Park footpath lighting restored',
    summaryEn:
      'Cable fault along D-Park outer footpath repaired by Noida Authority electrical wing.',
    language: 'en',
    category: 'streetlight',
    open311Status: 'closed',
    workflowStatus: 'resolved',
    severity: 2,
    wardZone: 'Sector 62 Noida',
    areaLabel: 'D-Park, Sector 62',
    jurisdiction: 'Noida Authority',
    lat: 28.6237,
    lng: 77.3638,
    confirmCount: 3,
    resolutionNote: 'Underground feeder cable spliced and 3 lamps tested.',
    createdAtIso: '2026-12-17T20:00:00.000Z',
    updatedAtIso: '2026-12-22T19:45:00.000Z',
    evidence: [
      {
        publicKey: 'ev-no-004a',
        reporterKey: 'meera',
        mediaType: 'photo',
        language: 'en',
        originalText: 'Entire corner walk unlit behind D-Park.',
        normalizedTextEn: 'Entire corner walk unlit behind D-Park.',
        includeAsset: true,
        createdAtIso: '2026-12-17T20:00:00.000Z',
      },
      {
        publicKey: 'ev-no-004b',
        reporterKey: 'resident',
        mediaType: 'text',
        language: 'en',
        originalText: 'Pathway well lit again after repair crew visit.',
        normalizedTextEn: 'Pathway well lit again after repair crew visit.',
        createdAtIso: '2026-12-22T19:45:00.000Z',
      },
    ],
  },

  // ── 6. Gurugram DLF Phase 3 (GMDA) — 3 issues ──────────────────────────────
  {
    publicKey: 'hr-rd-006',
    title: 'Recurrent cratered patch resurfacing failed on DLF Phase 3 U-turn',
    summaryEn:
      'High-severity pothole patch reopened after a premature closure when the cold-mix fill crumbled within 48 hours.',
    language: 'en',
    category: 'pothole',
    open311Status: 'open',
    workflowStatus: 'reopened',
    severity: 5,
    wardZone: 'Gurugram DLF Phase 3',
    areaLabel: 'DLF Phase 3, Gurugram',
    jurisdiction: 'GMDA',
    lat: 28.4944,
    lng: 77.0947,
    confirmCount: 14,
    createdAtIso: '2026-12-18T08:00:00.000Z',
    updatedAtIso: '2026-12-23T21:05:00.000Z',
    evidence: [
      {
        publicKey: 'ev-rd-006a',
        reporterKey: 'resident',
        mediaType: 'photo',
        language: 'en',
        originalText:
          'Deep crater right in the middle of the DLF Phase 3 U-turn lane.',
        normalizedTextEn:
          'Deep crater right in the middle of the DLF Phase 3 U-turn lane.',
        includeAsset: true,
        createdAtIso: '2026-12-18T08:00:00.000Z',
      },
      {
        publicKey: 'ev-rd-006b',
        reporterKey: 'kabir',
        mediaType: 'photo',
        language: 'hinglish',
        originalText:
          'Cold mix patch 2 din me hi ukhad gaya, fake closure lag raha hai.',
        normalizedTextEn:
          'The cold-mix patch broke apart in 2 days; this looks like a premature closure.',
        includeAsset: true,
        internalNote:
          'INTERNAL-TRIAGE-NOTE-ONLY: Escalated to GMDA executive engineer for hot-mix resurface.',
        createdAtIso: '2026-12-23T19:30:00.000Z',
      },
      {
        publicKey: 'ev-rd-006c',
        reporterKey: 'meera',
        mediaType: 'audio',
        language: 'hi',
        originalText: 'फिर से वही गड्ढा खुल गया है, रात में दुर्घटना का बहुत खतरा है।',
        normalizedTextEn:
          'The same pothole has reopened; high risk of accidents at night.',
        transcriptText: 'फिर से वही गड्ढा खुल गया है, रात में दुर्घटना का बहुत खतरा है।',
        createdAtIso: '2026-12-23T21:05:00.000Z',
      },
    ],
  },
  {
    publicKey: 'hr-gg-002',
    title: 'Continuous water main overflow near Cyberhub slip road',
    summaryEn:
      'Pressurized supply leak creating slick pavement across the Cyberhub slip road.',
    language: 'en',
    category: 'water_leakage',
    open311Status: 'open',
    workflowStatus: 'in_progress',
    severity: 4,
    wardZone: 'Gurugram DLF Phase 3',
    areaLabel: 'Cyberhub Slip Road',
    jurisdiction: 'GMDA',
    lat: 28.4959,
    lng: 77.0895,
    confirmCount: 8,
    createdAtIso: '2026-12-22T07:20:00.000Z',
    updatedAtIso: '2026-12-23T20:10:00.000Z',
    evidence: [
      {
        publicKey: 'ev-gg-002a',
        reporterKey: 'kabir',
        mediaType: 'photo',
        language: 'en',
        originalText: 'Water gushing from manhole collar onto the slip road curb.',
        normalizedTextEn:
          'Water gushing from manhole collar onto the slip road curb.',
        includeAsset: true,
        createdAtIso: '2026-12-22T07:20:00.000Z',
      },
      {
        publicKey: 'ev-gg-002b',
        reporterKey: 'resident',
        mediaType: 'text',
        language: 'en',
        originalText: 'Evening traffic backing up as cars avoid flooded lane.',
        normalizedTextEn:
          'Evening traffic backing up as cars avoid flooded lane.',
        createdAtIso: '2026-12-23T20:10:00.000Z',
      },
    ],
  },
  {
    publicKey: 'hr-gg-003',
    title: 'Overflowing commercial waste pile along Moulsari Avenue',
    summaryEn:
      'Mixed commercial waste accumulating along the corner of Moulsari Avenue.',
    language: 'en',
    category: 'garbage',
    open311Status: 'open',
    workflowStatus: 'reported',
    severity: 3,
    wardZone: 'Gurugram DLF Phase 3',
    areaLabel: 'Moulsari Avenue, DLF 3',
    jurisdiction: 'GMDA',
    lat: 28.4908,
    lng: 77.0921,
    confirmCount: 5,
    createdAtIso: '2026-12-22T15:00:00.000Z',
    updatedAtIso: '2026-12-23T18:00:00.000Z',
    evidence: [
      {
        publicKey: 'ev-gg-003a',
        reporterKey: 'meera',
        mediaType: 'photo',
        language: 'en',
        originalText: 'Unsegregated garbage sacks overflowing near the metro pillar.',
        normalizedTextEn:
          'Unsegregated garbage sacks overflowing near the metro pillar.',
        includeAsset: true,
        createdAtIso: '2026-12-22T15:00:00.000Z',
      },
      {
        publicKey: 'ev-gg-003b',
        reporterKey: 'resident',
        mediaType: 'text',
        language: 'hinglish',
        originalText: 'Subah se pickup van nahi aayi, footpath block hai.',
        normalizedTextEn:
          'Pickup van has not come since morning; the footpath is blocked.',
        createdAtIso: '2026-12-23T18:00:00.000Z',
      },
    ],
  },
];

function computeScores(
  severity: number,
  evidenceCount: number,
  uniqueReporters: number,
  confirmCount: number,
): { corroborationScore: number; priorityIndex: number } {
  const corroborationScore = Number(
    Math.min(1, uniqueReporters * 0.18 + confirmCount * 0.03 + evidenceCount * 0.05).toFixed(2),
  );
  const priorityIndex = Number(
    Math.min(100, severity * 14 + evidenceCount * 4 + confirmCount * 1.5).toFixed(1),
  );
  return { corroborationScore, priorityIndex };
}

export function buildDelhiNcrSeed(): DelhiNcrSeedBundle {
  const baseCreated = '2026-12-15T08:00:00.000Z';

  const userProfiles: SeedUserProfile[] = [
    {
      ...DEMO_PERSONA_IDS.resident,
      hideNamePublicly: false,
      isSeedPersona: true,
      createdAtIso: baseCreated,
      updatedAtIso: baseCreated,
    },
    {
      ...DEMO_PERSONA_IDS.moderator,
      hideNamePublicly: false,
      isSeedPersona: true,
      createdAtIso: baseCreated,
      updatedAtIso: baseCreated,
    },
    {
      ...DEMO_PERSONA_IDS.analyst,
      hideNamePublicly: false,
      isSeedPersona: true,
      createdAtIso: baseCreated,
      updatedAtIso: baseCreated,
    },
    {
      id: EXTRA_AUTHOR_IDS.meera,
      cognitoSub: 'local:seed-meera',
      displayName: 'Meera Nair',
      email: 'meera.seed@civiclens.local',
      role: 'residents',
      hideNamePublicly: false,
      isSeedPersona: false,
      createdAtIso: baseCreated,
      updatedAtIso: baseCreated,
    },
    {
      id: EXTRA_AUTHOR_IDS.kabir,
      cognitoSub: 'local:seed-kabir',
      displayName: 'Kabir Singh',
      email: 'kabir.seed@civiclens.local',
      role: 'residents',
      hideNamePublicly: false,
      isSeedPersona: false,
      createdAtIso: baseCreated,
      updatedAtIso: baseCreated,
    },
  ];

  const issueUuidByKey = new Map<string, string>();
  for (const raw of RAW_ISSUES) {
    issueUuidByKey.set(raw.publicKey, deterministicUuid(`issue:${raw.publicKey}`));
  }

  const userById = new Map(userProfiles.map((u) => [u.id, u]));

  const canonicalIssues: SeedCanonicalIssue[] = [];
  const reports: SeedReport[] = [];
  const evidenceItems: SeedEvidenceItem[] = [];
  const issueTimelineEvents: SeedTimelineEvent[] = [];
  const aiInferences: SeedAiInference[] = [];
  const issueConfirmations: SeedIssueConfirmation[] = [];

  for (const raw of RAW_ISSUES) {
    const issueId = issueUuidByKey.get(raw.publicKey)!;
    const topicIdx = raw.topicOverride ?? TOPIC_INDEX_MAP[raw.category];
    const issueEmbedding = createDeterministicEmbedding(
      `issue:${raw.publicKey}`,
      topicIdx,
    );
    const uniqueReporterIds = new Set(
      raw.evidence.map((ev) => REPORTER_KEY_MAP[ev.reporterKey]),
    );
    const { corroborationScore, priorityIndex } = computeScores(
      raw.severity,
      raw.evidence.length,
      uniqueReporterIds.size,
      raw.confirmCount,
    );
    const mergedIntoIssueId = raw.mergedIntoPublicKey
      ? (issueUuidByKey.get(raw.mergedIntoPublicKey) ?? null)
      : null;

    canonicalIssues.push({
      id: issueId,
      publicKey: raw.publicKey,
      title: raw.title,
      summaryEn: raw.summaryEn,
      language: raw.language,
      category: raw.category,
      open311Status: raw.open311Status,
      workflowStatus: raw.workflowStatus,
      severity: raw.severity,
      wardZone: raw.wardZone,
      areaLabel: raw.areaLabel,
      jurisdiction: raw.jurisdiction,
      lat: raw.lat,
      lng: raw.lng,
      embedding: issueEmbedding,
      embeddingModel: SEED_EMBEDDING_MODEL,
      evidenceCount: raw.evidence.length,
      confirmCount: raw.confirmCount,
      uniqueReporters: uniqueReporterIds.size,
      corroborationScore,
      priorityIndex,
      isCanonicalHighlight: Boolean(raw.isCanonicalHighlight),
      mergedIntoIssueId,
      resolutionNote: raw.resolutionNote ?? null,
      version: raw.workflowStatus === 'reopened' ? 4 : raw.workflowStatus === 'merged' ? 2 : 1,
      createdAtIso: raw.createdAtIso,
      updatedAtIso: raw.updatedAtIso,
    });

    // Build reports, evidence items, AI provenance, and evidence timeline events
    for (const ev of raw.evidence) {
      const reporterId = REPORTER_KEY_MAP[ev.reporterKey];
      const reporterProfile = userById.get(reporterId)!;
      const reportId = deterministicUuid(`report:${ev.publicKey}`);
      const evidenceId = deterministicUuid(`evidence:${ev.publicKey}`);

      reports.push({
        id: reportId,
        reporterId,
        canonicalIssueId: issueId,
        rawText: ev.originalText,
        normalizedTitleEn: raw.title,
        normalizedSummaryEn: ev.normalizedTextEn,
        language: ev.language,
        category: raw.category,
        severity: raw.severity,
        lat: raw.lat,
        lng: raw.lng,
        hideNamePublicly: Boolean(ev.hideNamePublicly),
        status: raw.workflowStatus === 'merged' ? 'in_progress' : raw.workflowStatus,
        internalNote: ev.internalNote ?? null,
        createdAtIso: ev.createdAtIso,
      });

      evidenceItems.push({
        id: evidenceId,
        publicKey: ev.publicKey,
        reportId,
        canonicalIssueId: issueId,
        reporterId,
        mediaType: ev.mediaType,
        language: ev.language,
        originalText: ev.originalText,
        normalizedTextEn: ev.normalizedTextEn,
        s3Key: ev.includeAsset ? `evidence/${raw.publicKey}/${ev.publicKey}.svg` : null,
        publicAssetPath: ev.includeAsset ? CATEGORY_PREVIEW_ASSETS[raw.category] : null,
        transcriptText: ev.transcriptText ?? null,
        embedding: createDeterministicEmbedding(`evidence:${ev.publicKey}`, topicIdx),
        embeddingModel: SEED_EMBEDDING_MODEL,
        hideNamePublicly: Boolean(ev.hideNamePublicly),
        isOriginalEvidence: ev.isOriginalEvidence ?? true,
        createdAtIso: ev.createdAtIso,
      });

      issueTimelineEvents.push({
        id: deterministicUuid(`timeline:ev:${ev.publicKey}`),
        canonicalIssueId: issueId,
        eventType: 'evidence_added',
        visibility: 'public',
        actorUserId: reporterId,
        actorLabel: reporterProfile.displayName,
        hideActorName: Boolean(ev.hideNamePublicly || reporterProfile.hideNamePublicly),
        summary: `Added ${ev.mediaType} evidence (${ev.language.toUpperCase()})`,
        originalText: ev.originalText,
        normalizedTextEn: ev.normalizedTextEn,
        language: ev.language,
        payloadJson: {
          evidenceKey: ev.publicKey,
          mediaType: ev.mediaType,
        },
        statusFrom: null,
        statusTo: null,
        statusNotes: null,
        createdAtIso: ev.createdAtIso,
      });

      if (ev.internalNote) {
        issueTimelineEvents.push({
          id: deterministicUuid(`timeline:internal:${ev.publicKey}`),
          canonicalIssueId: issueId,
          eventType: 'internal_triage_note',
          visibility: 'internal',
          actorUserId: DEMO_PERSONA_IDS.moderator.id,
          actorLabel: DEMO_PERSONA_IDS.moderator.displayName,
          hideActorName: false,
          summary: ev.internalNote,
          originalText: null,
          normalizedTextEn: null,
          language: 'en',
          payloadJson: {
            internalNote: ev.internalNote,
            restrictedTo: 'moderators',
          },
          statusFrom: null,
          statusTo: null,
          statusNotes: ev.internalNote,
          createdAtIso: ev.createdAtIso,
        });
      }
    }

    aiInferences.push({
      id: deterministicUuid(`ai:${raw.publicKey}`),
      reportId: raw.evidence[0]
        ? deterministicUuid(`report:${raw.evidence[0].publicKey}`)
        : null,
      canonicalIssueId: issueId,
      taskType: 'classify_issue',
      modelId: SEED_CLASSIFIER_MODEL,
      promptVersion: SEED_PROMPT_VERSION,
      mode: 'demo_fallback',
      confidence: 0.91,
      factorsJson: {
        category: raw.category,
        jurisdiction: raw.jurisdiction,
        evidenceCount: raw.evidence.length,
      },
      outputJson: {
        category: raw.category,
        severity: raw.severity,
        normalizedTitleEn: raw.summaryEn,
      },
      overrideByUserId: null,
      overrideNote: null,
      createdAtIso: raw.createdAtIso,
    });

    // Public issue-created / status milestone events
    if (raw.publicKey === 'hr-rd-006') {
      // Mandatory reopened fake-closure story: reported → in_progress → resolved → reopened
      issueTimelineEvents.push(
        {
          id: deterministicUuid('timeline:hr-rd-006:reported'),
          canonicalIssueId: issueId,
          eventType: 'status_changed',
          visibility: 'public',
          actorUserId: DEMO_PERSONA_IDS.resident.id,
          actorLabel: DEMO_PERSONA_IDS.resident.displayName,
          hideActorName: false,
          summary: 'Issue reported on DLF Phase 3 U-turn lane.',
          originalText: null,
          normalizedTextEn: null,
          language: 'en',
          payloadJson: {},
          statusFrom: null,
          statusTo: 'reported',
          statusNotes: 'Initial resident report verified.',
          createdAtIso: '2026-12-18T08:05:00.000Z',
        },
        {
          id: deterministicUuid('timeline:hr-rd-006:in_progress'),
          canonicalIssueId: issueId,
          eventType: 'status_changed',
          visibility: 'public',
          actorUserId: DEMO_PERSONA_IDS.moderator.id,
          actorLabel: DEMO_PERSONA_IDS.moderator.displayName,
          hideActorName: false,
          summary: 'Assigned to GMDA road maintenance contractor.',
          originalText: null,
          normalizedTextEn: null,
          language: 'en',
          payloadJson: { agency: 'GMDA' },
          statusFrom: 'reported',
          statusTo: 'in_progress',
          statusNotes: 'Dispatched patch crew.',
          createdAtIso: '2026-12-19T10:00:00.000Z',
        },
        {
          id: deterministicUuid('timeline:hr-rd-006:resolved'),
          canonicalIssueId: issueId,
          eventType: 'status_changed',
          visibility: 'public',
          actorUserId: DEMO_PERSONA_IDS.moderator.id,
          actorLabel: DEMO_PERSONA_IDS.moderator.displayName,
          hideActorName: false,
          summary: 'Marked resolved after temporary cold-mix patching.',
          originalText: null,
          normalizedTextEn: null,
          language: 'en',
          payloadJson: { closureType: 'cold_mix_patch' },
          statusFrom: 'in_progress',
          statusTo: 'resolved',
          statusNotes: 'Contractor uploaded patch completion note.',
          createdAtIso: '2026-12-20T16:30:00.000Z',
        },
        {
          id: deterministicUuid('timeline:hr-rd-006:reopened'),
          canonicalIssueId: issueId,
          eventType: 'status_changed',
          visibility: 'public',
          actorUserId: DEMO_PERSONA_IDS.moderator.id,
          actorLabel: DEMO_PERSONA_IDS.moderator.displayName,
          hideActorName: false,
          summary:
            'Reopened following resident counter-evidence showing premature patch failure.',
          originalText: null,
          normalizedTextEn: null,
          language: 'en',
          payloadJson: { reopenReason: 'premature_closure' },
          statusFrom: 'resolved',
          statusTo: 'reopened',
          statusNotes: 'Patch crumbled within 48 hours; escalated for hot-mix resurfacing.',
          createdAtIso: '2026-12-23T21:10:00.000Z',
        },
      );
    } else if (raw.workflowStatus === 'resolved') {
      issueTimelineEvents.push({
        id: deterministicUuid(`timeline:${raw.publicKey}:resolved`),
        canonicalIssueId: issueId,
        eventType: 'status_changed',
        visibility: 'public',
        actorUserId: DEMO_PERSONA_IDS.moderator.id,
        actorLabel: DEMO_PERSONA_IDS.moderator.displayName,
        hideActorName: false,
        summary: raw.resolutionNote ?? 'Issue resolved and verified.',
        originalText: null,
        normalizedTextEn: null,
        language: 'en',
        payloadJson: {},
        statusFrom: 'in_progress',
        statusTo: 'resolved',
        statusNotes: raw.resolutionNote ?? null,
        createdAtIso: raw.updatedAtIso,
      });
    } else if (raw.workflowStatus === 'in_progress') {
      issueTimelineEvents.push({
        id: deterministicUuid(`timeline:${raw.publicKey}:in_progress`),
        canonicalIssueId: issueId,
        eventType: 'status_changed',
        visibility: 'public',
        actorUserId: DEMO_PERSONA_IDS.moderator.id,
        actorLabel: DEMO_PERSONA_IDS.moderator.displayName,
        hideActorName: false,
        summary: `Escalated to ${raw.jurisdiction} field team for inspection.`,
        originalText: null,
        normalizedTextEn: null,
        language: 'en',
        payloadJson: { jurisdiction: raw.jurisdiction },
        statusFrom: 'reported',
        statusTo: 'in_progress',
        statusNotes: null,
        createdAtIso: raw.updatedAtIso,
      });
    }

    // Seed non-duplicate confirmation records (unique per user + issue)
    if (raw.workflowStatus !== 'merged') {
      issueConfirmations.push({
        id: deterministicUuid(`confirm:${raw.publicKey}:resident`),
        userId: DEMO_PERSONA_IDS.resident.id,
        canonicalIssueId: issueId,
        createdAtIso: raw.updatedAtIso,
      });
      if (raw.confirmCount >= 6) {
        issueConfirmations.push({
          id: deterministicUuid(`confirm:${raw.publicKey}:meera`),
          userId: EXTRA_AUTHOR_IDS.meera,
          canonicalIssueId: issueId,
          createdAtIso: raw.updatedAtIso,
        });
      }
      if (raw.confirmCount >= 9) {
        issueConfirmations.push({
          id: deterministicUuid(`confirm:${raw.publicKey}:kabir`),
          userId: EXTRA_AUTHOR_IDS.kabir,
          canonicalIssueId: issueId,
          createdAtIso: raw.updatedAtIso,
        });
      }
    }
  }

  // Paired reversible merge record + timeline events (dl-cp-004-merged -> dl-cp-002)
  const mergedSourceId = issueUuidByKey.get('dl-cp-004-merged')!;
  const mergedTargetId = issueUuidByKey.get('dl-cp-002')!;

  const issueMerges: SeedIssueMerge[] = [
    {
      id: deterministicUuid('merge:dl-cp-004-into-dl-cp-002'),
      sourceIssueId: mergedSourceId,
      targetIssueId: mergedTargetId,
      mergedByUserId: DEMO_PERSONA_IDS.moderator.id,
      reason: 'Same Outer Circle carriageway strip verified within 40 meters.',
      snapshotJson: {
        sourcePublicKey: 'dl-cp-004-merged',
        targetPublicKey: 'dl-cp-002',
        previousSourceStatus: 'reported',
        movedEvidenceKeys: ['ev-cp-004a', 'ev-cp-004b'],
        targetEvidenceCountBefore: 2,
      },
      isReversed: false,
      reversedAtIso: null,
      reversedByUserId: null,
      createdAtIso: '2026-12-23T12:00:00.000Z',
    },
  ];

  issueTimelineEvents.push(
    {
      id: deterministicUuid('timeline:merge:out:dl-cp-004'),
      canonicalIssueId: mergedSourceId,
      eventType: 'issue_merged_out',
      visibility: 'public',
      actorUserId: DEMO_PERSONA_IDS.moderator.id,
      actorLabel: DEMO_PERSONA_IDS.moderator.displayName,
      hideActorName: false,
      summary: 'Merged into canonical issue dl-cp-002 with all evidence preserved.',
      originalText: null,
      normalizedTextEn: null,
      language: 'en',
      payloadJson: { targetPublicKey: 'dl-cp-002', movedEvidenceCount: 2 },
      statusFrom: 'reported',
      statusTo: 'merged',
      statusNotes: 'Non-destructive cluster merge.',
      createdAtIso: '2026-12-23T12:00:00.000Z',
    },
    {
      id: deterministicUuid('timeline:merge:in:dl-cp-002'),
      canonicalIssueId: mergedTargetId,
      eventType: 'issue_merged_in',
      visibility: 'public',
      actorUserId: DEMO_PERSONA_IDS.moderator.id,
      actorLabel: DEMO_PERSONA_IDS.moderator.displayName,
      hideActorName: false,
      summary:
        'Received 2 preserved evidence items merged from dl-cp-004-merged.',
      originalText: null,
      normalizedTextEn: null,
      language: 'en',
      payloadJson: { sourcePublicKey: 'dl-cp-004-merged', movedEvidenceCount: 2 },
      statusFrom: null,
      statusTo: null,
      statusNotes: 'Evidence count consolidated to 4.',
      createdAtIso: '2026-12-23T12:00:00.000Z',
    },
  );

  // Borderline pending duplicate candidate (confirm_prompt)
  const duplicateCandidates: SeedDuplicateCandidate[] = [
    {
      id: deterministicUuid('dup:dl-rh-004:dl-wl-003'),
      sourceReportId: deterministicUuid('report:ev-rh-004a'),
      sourceIssueId: issueUuidByKey.get('dl-rh-004')!,
      candidateIssueId: issueUuidByKey.get('dl-wl-003')!,
      geoDistanceMeters: 59,
      vectorSimilarity: 0.78,
      categoryMatch: true,
      combinedScore: 0.74,
      confidenceTier: 'confirm_prompt',
      embeddingModel: SEED_EMBEDDING_MODEL,
      residentDecision: 'pending',
      moderatorDecision: 'pending',
      rationaleJson: {
        geoDistanceMeters: 59,
        semanticSimilarity: 0.78,
        categoryMatch: true,
        summary: 'Same DJB water_leakage category within 60m in Rohini Sector 7.',
      },
      createdAtIso: '2026-12-23T06:25:00.000Z',
      resolvedAtIso: null,
    },
  ];

  // Chronological timeline ordering
  issueTimelineEvents.sort((a, b) => a.createdAtIso.localeCompare(b.createdAtIso));

  return {
    version: 1,
    embeddingModel: SEED_EMBEDDING_MODEL,
    generatedAtIso: '2026-12-24T06:45:00.000Z',
    userProfiles,
    canonicalIssues,
    reports,
    evidenceItems,
    duplicateCandidates,
    issueTimelineEvents,
    issueMerges,
    aiInferences,
    issueConfirmations,
  };
}
