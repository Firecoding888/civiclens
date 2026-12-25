import 'server-only';

import { createHash } from 'node:crypto';

import {
  createSemanticEmbedding,
  SEED_EMBEDDING_MODEL,
} from '@/core/domain/duplicate-detection';
import {
  CLOSING_PHOTO_PROMPT_VERSION,
  CLOSING_PHOTO_TINY_BYTES_THRESHOLD,
  ClosingPhotoAssessmentSchema,
  LOCAL_CLOSING_PHOTO_MODEL_ID,
  type ClosingPhotoAssessment,
  type ClosingPhotoFlag,
  type ClosingPhotoProvenance,
} from '@/core/domain/moderation';
import {
  detectMediaMimeFromBytes,
  inferWardAndJurisdiction,
  LOCAL_CLASSIFIER_MODEL_ID,
  LOCAL_TRANSCRIBE_MODEL_ID,
  PROMPT_VERSION,
  type AiExtraction,
  type AiProvenance,
  type ReportJobRecord,
  type VoiceLanguageHint,
} from '@/core/domain/report-intake';
import type { IssueCategory, LanguageCode } from '@/core/domain/types';
import type { AiPipelinePort, StoragePort } from '@/core/ports';

const DEVANAGARI_REGEX = /[\u0900-\u097F]/;

const HINGLISH_MARKERS = [
  'gaddha',
  'gaddhe',
  'sadak',
  'kachra',
  'paani',
  'pani',
  'bijli',
  'naali',
  'nali',
  'jalbharav',
  'ke',
  'paas',
  'bahut',
  'hai',
  'nahi',
  'ho',
  'raha',
  'gaya',
  'bhar',
  'kharab',
  'band',
];

interface CategoryRule {
  category: IssueCategory;
  subcategory: string;
  titlePrefix: string;
  keywords: string[];
  preferredAgency?: 'PWD' | 'MCD' | 'DJB';
}

const CATEGORY_RULES: CategoryRule[] = [
  {
    category: 'water_leakage',
    subcategory: 'pipe_burst_leak',
    titlePrefix: 'Water pipeline leakage',
    keywords: ['water', 'leak', 'pipeline', 'pipe', 'tap', 'पानी', 'रिसाव', 'पाइप', 'paani', 'pani'],
    preferredAgency: 'DJB',
  },
  {
    category: 'drainage',
    subcategory: 'blocked_drain',
    titlePrefix: 'Blocked storm drain and waterlogging',
    keywords: ['drain', 'sewer', 'waterlog', 'flood', 'overflow', 'नाली', 'जलभराव', 'सीवर', 'naali', 'nali', 'jalbharav'],
    preferredAgency: 'PWD',
  },
  {
    category: 'garbage',
    subcategory: 'uncollected_waste',
    titlePrefix: 'Uncollected garbage dump',
    keywords: ['garbage', 'waste', 'trash', 'dump', 'litter', 'कचरा', 'कूड़ा', 'गंदगी', 'kachra', 'kooda'],
    preferredAgency: 'MCD',
  },
  {
    category: 'streetlight',
    subcategory: 'non_functional_pole',
    titlePrefix: 'Damaged or dark streetlight',
    keywords: ['streetlight', 'street light', 'lamp', 'dark', 'bulb', 'light', 'लाइट', 'अंधेरा', 'बत्ती', 'bijli'],
    preferredAgency: 'MCD',
  },
  {
    category: 'pothole',
    subcategory: 'road_surface_cavity',
    titlePrefix: 'Deep road pothole',
    keywords: ['pothole', 'road', 'crater', 'broken road', 'asphalt', 'गड्ढा', 'गड्ढे', 'सड़क', 'gaddha', 'gaddhe', 'sadak'],
    preferredAgency: 'PWD',
  },
];

const URGENCY_KEYWORDS = [
  'deep',
  'dangerous',
  'urgent',
  'critical',
  'accident',
  'hazard',
  'overflow',
  'severe',
  'major',
  'dark',
  'बड़ा',
  'खतरनाक',
  'तुरंत',
  'गंभीर',
  'बंद',
  'bada',
  'bahut',
  'khatarnak',
  'gambhir',
];

function detectLanguage(text: string): LanguageCode {
  if (DEVANAGARI_REGEX.test(text)) {
    return 'hi';
  }
  const lower = text.toLowerCase();
  const tokens = new Set(lower.split(/[^a-z0-9]+/).filter(Boolean));
  let hits = 0;
  for (const marker of HINGLISH_MARKERS) {
    if (tokens.has(marker)) {
      hits += 1;
    }
  }
  return hits >= 1 ? 'hinglish' : 'en';
}

function detectCategory(text: string): { category: IssueCategory; rule: CategoryRule; matchedKeywords: string[] } {
  const lower = text.toLowerCase();
  let bestRule = CATEGORY_RULES[CATEGORY_RULES.length - 1]; // default pothole
  let bestMatches: string[] = [];

  for (const rule of CATEGORY_RULES) {
    const matches = rule.keywords.filter((kw) => lower.includes(kw));
    if (matches.length > bestMatches.length) {
      bestMatches = matches;
      bestRule = rule;
    }
  }

  return { category: bestRule.category, rule: bestRule, matchedKeywords: bestMatches };
}

function detectFilenameCategoryHint(fileName?: string): IssueCategory | 'mismatch_flag' | null {
  if (!fileName) return null;
  const lower = fileName.toLowerCase();
  if (lower.includes('mismatch')) {
    return 'mismatch_flag';
  }
  for (const rule of CATEGORY_RULES) {
    if (rule.keywords.some((kw) => /^[a-z ]+$/.test(kw) && lower.includes(kw.replaceAll(' ', '')))) {
      return rule.category;
    }
  }
  return null;
}

function detectSeverity(text: string): number {
  const lower = text.toLowerCase();
  let score = 2;
  let urgencyHits = 0;
  for (const kw of URGENCY_KEYWORDS) {
    if (lower.includes(kw)) {
      urgencyHits += 1;
    }
  }
  if (urgencyHits >= 3) score = 5;
  else if (urgencyHits === 2) score = 4;
  else if (urgencyHits === 1) score = 3;
  return score;
}

function deterministicExtraction(input: {
  descriptionText: string;
  editedTranscript?: string;
  photoFileName?: string;
  hasPhoto: boolean;
  lat: number;
  lng: number;
}): { extraction: AiExtraction; provenance: AiProvenance } {
  const combinedText = [input.descriptionText, input.editedTranscript]
    .filter((s): s is string => Boolean(s && s.trim().length > 0))
    .join(' ')
    .trim();

  const effectiveText = combinedText || 'Reported civic issue requiring field verification.';
  const originalLanguage = detectLanguage(effectiveText);
  const { category, rule, matchedKeywords } = detectCategory(effectiveText);
  const severity = detectSeverity(effectiveText);
  const location = inferWardAndJurisdiction(input.lat, input.lng);

  // Use location's agency, or domain-appropriate Delhi agency where relevant.
  const suggestedAgency =
    category === 'water_leakage' &&
    (location.jurisdiction === 'MCD' || location.jurisdiction === 'PWD')
      ? 'DJB'
      : location.jurisdiction;

  const photoHint = detectFilenameCategoryHint(input.photoFileName);
  const hasTextModality = combinedText.length > 0;
  const hasPhotoModality = input.hasPhoto || Boolean(input.photoFileName);

  let visionTextConsistency: AiExtraction['visionTextConsistency'] = 'single_modality';
  let visionTextConsistencyHint = '';

  if (hasPhotoModality && hasTextModality) {
    if (
      photoHint === 'mismatch_flag' ||
      (photoHint !== null && photoHint !== category)
    ) {
      visionTextConsistency = 'mismatch';
      visionTextConsistencyHint =
        photoHint === 'mismatch_flag'
          ? 'The attached photo appears to show a different civic issue than your description. Please confirm or edit the category before submitting.'
          : `The photo filename suggests "${photoHint.replace('_', ' ')}" while the text describes "${category.replace('_', ' ')}". Please verify the selected category.`;
    } else {
      visionTextConsistency = 'consistent';
    }
  }

  const severityLabel =
    severity >= 4 ? 'high-priority' : severity === 3 ? 'moderate' : 'routine';
  const normalizedTitleEn = `${rule.titlePrefix} near ${location.areaLabel}`.slice(
    0,
    160,
  );
  const normalizedSummaryEn = `Resident reported a ${severityLabel} ${category.replace('_', ' ')} issue in ${location.areaLabel} (${location.wardZone}). Recommended for ${suggestedAgency} inspection. Original signal normalized from ${originalLanguage.toUpperCase()} input.`.slice(
    0,
    800,
  );

  const factors = [
    matchedKeywords.length > 0
      ? `keyword_match:${matchedKeywords.slice(0, 3).join(',')}`
      : 'default_civic_category',
    `language_detected:${originalLanguage}`,
    `locality_hint:${location.areaLabel}`,
    ...(hasPhotoModality ? ['photo_attached'] : []),
    ...(input.editedTranscript ? ['voice_transcript_included'] : []),
    ...(visionTextConsistency === 'mismatch' ? ['vision_text_mismatch_flag'] : []),
  ];

  const confidence = Math.min(
    0.96,
    Math.round((0.72 + Math.min(0.16, matchedKeywords.length * 0.06) + (hasPhotoModality ? 0.06 : 0)) * 100) /
      100,
  );

  const extraction: AiExtraction = {
    normalizedTitleEn,
    normalizedSummaryEn,
    category,
    severity,
    suggestedAgency,
    originalLanguage,
    subcategory: rule.subcategory,
    urgencyRationale:
      severity >= 4
        ? 'Contains urgency or safety-hazard terms indicating elevated commuter or public-health risk.'
        : 'Standard civic infrastructure report suitable for scheduled ward triage.',
    landmarkHints: [location.areaLabel, location.wardZone],
    actionability: combinedText.length >= 6 || hasPhotoModality ? 'actionable' : 'needs_clarification',
    visionTextConsistency,
    visionTextConsistencyHint,
    confidence,
    factors,
  };

  const provenance: AiProvenance = {
    modelId: LOCAL_CLASSIFIER_MODEL_ID,
    promptVersion: PROMPT_VERSION,
    mode: 'demo_fallback',
    confidence,
    factors,
    humanEditedFields: [],
  };

  return { extraction, provenance };
}

function deterministicTranscript(languageHint: VoiceLanguageHint): {
  transcript: string;
  detectedLanguage: string;
  confidence: number;
} {
  if (languageHint === 'hi-IN') {
    return {
      transcript:
        'यहाँ सड़क पर बहुत बड़ा गड्ढा है और बारिश का पानी भर जाने से गाड़ियाँ फिसल रही हैं। कृपया तुरंत ठीक कराएं।',
      detectedLanguage: 'hi-IN',
      confidence: 0.91,
    };
  }
  if (languageHint === 'en-IN') {
    return {
      transcript:
        'There is a deep pothole near the metro gate exit causing heavy traffic slowdown and two-wheeler skids.',
      detectedLanguage: 'en-IN',
      confidence: 0.93,
    };
  }
  return {
    transcript:
      'Metro gate ke paas road pe bahut bada gaddha hai aur paani bhar gaya hai, urgent repair chahiye.',
    detectedLanguage: 'hi-IN',
    confidence: 0.89,
  };
}

export interface LocalClosingPhotoInput {
  title: string;
  summaryEn: string;
  category: IssueCategory;
  areaLabel: string;
  closingPhotoBytes: Uint8Array;
  closingPhotoMimeType?: 'image/jpeg' | 'image/png' | 'image/webp';
  closingPhotoFileName?: string;
  existingEvidenceImages?: Array<{
    bytes: Uint8Array;
    mimeType?: 'image/jpeg' | 'image/png' | 'image/webp';
  }>;
}

/**
 * Deterministic advisory closing-photo verification heuristic for AI_MODE=mock.
 * Checks SHA-256 recycle equality, image magic bytes, minimum byte size, and
 * filename cue flags without ever mutating storage or auto-rejecting closure.
 */
export function evaluateClosingPhotoLocalHeuristic(
  input: LocalClosingPhotoInput,
): {
  assessment: ClosingPhotoAssessment;
  provenance: ClosingPhotoProvenance;
} {
  const flags: ClosingPhotoFlag[] = [];
  const factors: string[] = ['sha256_checked'];

  const addFlag = (flag: ClosingPhotoFlag) => {
    if (!flags.includes(flag)) {
      flags.push(flag);
    }
  };

  const closingSha = createHash('sha256')
    .update(input.closingPhotoBytes)
    .digest('hex');

  for (const existing of input.existingEvidenceImages ?? []) {
    const existingSha = createHash('sha256')
      .update(existing.bytes)
      .digest('hex');
    if (existingSha === closingSha) {
      addFlag('recycled_or_duplicate');
      factors.push('sha256_exact_duplicate');
      break;
    }
  }

  const detectedMime = detectMediaMimeFromBytes(input.closingPhotoBytes);
  const validPhotoMime =
    detectedMime === 'image/jpeg' ||
    detectedMime === 'image/png' ||
    detectedMime === 'image/webp';

  if (!validPhotoMime) {
    addFlag('blank_or_dark');
    addFlag('low_clarity');
    factors.push('magic_bytes_invalid');
  } else {
    factors.push('magic_bytes_verified');
  }

  if (input.closingPhotoBytes.byteLength < CLOSING_PHOTO_TINY_BYTES_THRESHOLD) {
    addFlag('blank_or_dark');
    addFlag('low_clarity');
    factors.push('tiny_byte_size');
  } else {
    factors.push('size_threshold_ok');
  }

  const lowerFileName = (input.closingPhotoFileName ?? '').toLowerCase();
  if (lowerFileName) {
    if (lowerFileName.includes('blank') || lowerFileName.includes('dark')) {
      addFlag('blank_or_dark');
      factors.push('filename_cue:blank_or_dark');
    }
    if (lowerFileName.includes('tiny') || lowerFileName.includes('blur')) {
      addFlag('low_clarity');
      factors.push('filename_cue:low_clarity');
    }
    if (lowerFileName.includes('mismatch')) {
      addFlag('category_mismatch');
      factors.push('filename_cue:category_mismatch');
    }
    if (lowerFileName.includes('location')) {
      addFlag('location_mismatch');
      factors.push('filename_cue:location_mismatch');
    }
    if (
      lowerFileName.includes('duplicate') ||
      lowerFileName.includes('recycled')
    ) {
      addFlag('recycled_or_duplicate');
      factors.push('filename_cue:recycled_or_duplicate');
    }
  }

  const hasWarning = flags.length > 0;
  const confidence = hasWarning ? 0.78 : 0.84;
  const rationale = hasWarning
    ? `Advisory warning: detected ${flags.join(', ').replaceAll('_', ' ')} in the attached closing photo for ${input.areaLabel}. Human moderator review is recommended before closing.`
    : `Closing photo passed local integrity checks (valid image header, sufficient size, unique SHA-256) for ${input.category.replace('_', ' ')} issue in ${input.areaLabel}.`;

  const cappedFactors = factors.slice(0, 8);
  const assessment = ClosingPhotoAssessmentSchema.parse({
    assessment: hasWarning ? 'warning' : 'consistent',
    flags,
    rationale: rationale.slice(0, 500),
    confidence,
    factors: cappedFactors,
  });

  const provenance: ClosingPhotoProvenance = {
    modelId: LOCAL_CLOSING_PHOTO_MODEL_ID,
    promptVersion: CLOSING_PHOTO_PROMPT_VERSION,
    mode: 'demo_fallback',
    confidence,
    factors: cappedFactors,
    isHumanOverridden: false,
    overrideNote: null,
  };

  return { assessment, provenance };
}

/**
 * Deterministic local EN/HI/Hinglish mock AiPipelinePort (AI_MODE=mock).
 * Produces reproducible extractions, severity scores, mismatch flags (D-11),
 * and bilingual transcripts persisted via the supplied StoragePort.
 */
export function createLocalAiPipelinePort(
  storage?: StoragePort,
): AiPipelinePort {
  return {
    async classifyReport(input) {
      const { extraction } = deterministicExtraction({
        descriptionText: input.text,
        hasPhoto: false,
        lat: 28.6139,
        lng: 77.209,
      });
      return {
        ok: true,
        data: {
          category: extraction.category,
          severity: extraction.severity,
          normalizedTitleEn: extraction.normalizedTitleEn,
          mode: 'demo_fallback',
        },
      };
    },

    async transcribeVoice(input) {
      const result = deterministicTranscript(input.languageHint);
      return {
        ok: true,
        data: {
          transcript: result.transcript,
          detectedLanguage: result.detectedLanguage,
        },
      };
    },

    async generateEmbedding(input) {
      const trimmed = input.text.trim();
      if (!trimmed) {
        return {
          ok: false,
          error: {
            code: 'VALIDATION_ERROR',
            message: 'Embedding text cannot be empty.',
          },
        };
      }
      const vector = createSemanticEmbedding(trimmed, input.category);
      return {
        ok: true,
        data: {
          vector,
          modelId: SEED_EMBEDDING_MODEL,
          mode: 'demo_fallback',
        },
      };
    },

    async extractStructuredReport(input) {
      const result = deterministicExtraction({
        descriptionText: input.descriptionText,
        editedTranscript: input.editedTranscript,
        photoFileName: input.photoFileName,
        hasPhoto: Boolean(input.photoBytes),
        lat: input.lat,
        lng: input.lng,
      });
      return { ok: true, data: result };
    },

    async dispatchTranscribeJob(input) {
      const nowIso = new Date().toISOString();
      const result = deterministicTranscript(input.languageHint);
      const record: ReportJobRecord = {
        jobId: input.jobId,
        ownerUserId: input.ownerUserId,
        stage: 'transcribe',
        status: 'transcript_ready',
        audioKey: input.audioKey,
        languageHint: input.languageHint,
        transcribeResult: {
          transcript: result.transcript,
          detectedLanguage: result.detectedLanguage,
          confidence: result.confidence,
          mode: 'demo_fallback',
          modelId: LOCAL_TRANSCRIBE_MODEL_ID,
        },
        createdAtIso: nowIso,
        updatedAtIso: nowIso,
      };
      if (storage?.putJobRecord) {
        const saved = await storage.putJobRecord(record);
        if (!saved.ok) return saved;
      }
      return { ok: true, data: record };
    },

    async dispatchAnalyzeJob(input) {
      const nowIso = new Date().toISOString();
      const { extraction, provenance } = deterministicExtraction({
        descriptionText: input.descriptionText,
        editedTranscript: input.editedTranscript,
        photoFileName: input.photoFileName,
        hasPhoto: Boolean(input.photoKey),
        lat: input.lat,
        lng: input.lng,
      });
      const record: ReportJobRecord = {
        jobId: input.jobId,
        ownerUserId: input.ownerUserId,
        stage: 'analyze',
        status: 'ready',
        ...(input.photoKey ? { photoKey: input.photoKey } : {}),
        ...(input.audioKey ? { audioKey: input.audioKey } : {}),
        ...(input.photoFileName ? { photoFileName: input.photoFileName } : {}),
        ...(input.languageHint ? { languageHint: input.languageHint } : {}),
        descriptionText: input.descriptionText,
        ...(input.editedTranscript !== undefined
          ? { editedTranscript: input.editedTranscript }
          : {}),
        lat: input.lat,
        lng: input.lng,
        extraction,
        provenance,
        createdAtIso: nowIso,
        updatedAtIso: nowIso,
      };
      if (storage?.putJobRecord) {
        const saved = await storage.putJobRecord(record);
        if (!saved.ok) return saved;
      }
      return { ok: true, data: record };
    },

    async verifyClosingPhoto(input) {
      return {
        ok: true,
        data: evaluateClosingPhotoLocalHeuristic(input),
      };
    },
  };
}
