// @vitest-environment node
import { describe, expect, it } from 'vitest';

import {
  BORDERLINE_FLOOR_SCORE,
  buildDuplicateFactorChips,
  CATEGORY_RADII,
  CheckDuplicatesRequestSchema,
  computeHybridDuplicateScore,
  computeTemporalScore,
  cosineSimilarity,
  createSemanticEmbedding,
  DuplicateCandidatePreviewSchema,
  effectiveSearchRadiusMeters,
  EMBEDDING_DIMENSIONS,
  formatEmbeddingInputText,
  haversineDistanceMeters,
  HIGH_CONFIDENCE_THRESHOLD,
  isEligibleDuplicateTarget,
  isValidEmbeddingVector,
  MEDIUM_CONFIDENCE_THRESHOLD,
  NO_VECTOR_MAX_SCORE,
  routeDuplicateMatch,
  SEED_EMBEDDING_MODEL,
  UnlinkReportRequestSchema,
} from '@/core/domain/duplicate-detection';
import {
  recomputeCanonicalMetrics,
  recomputeMetricsFromRows,
} from '@/core/domain/metrics';
import { SubmitReportRequestSchema } from '@/core/domain/report-intake';
import { buildEmbeddingPayload } from '@/lib/aws/health-probe-core';

const FIXED_NOW = new Date('2026-12-25T10:00:00.000Z');
const TWO_DAYS_AGO = '2026-12-23T10:00:00.000Z';
const TEN_DAYS_AGO = '2026-12-15T10:00:00.000Z';
const TWENTY_TWO_DAYS_AGO = '2026-12-03T10:00:00.000Z';
const FORTY_DAYS_AGO = '2026-11-15T10:00:00.000Z';

describe('duplicate-detection domain math (D-01..D-04, D-10..D-12)', () => {
  it('defines exact category-tuned radii (D-01) and wider-of-two cross-category radius', () => {
    expect(CATEGORY_RADII).toEqual({
      pothole: { searchMeters: 80, tightMeters: 40 },
      streetlight: { searchMeters: 60, tightMeters: 30 },
      water_leakage: { searchMeters: 100, tightMeters: 50 },
      drainage: { searchMeters: 120, tightMeters: 60 },
      garbage: { searchMeters: 100, tightMeters: 50 },
    });

    expect(effectiveSearchRadiusMeters('pothole', 'pothole')).toBe(80);
    expect(effectiveSearchRadiusMeters('streetlight', 'drainage')).toBe(120);
    expect(effectiveSearchRadiusMeters('pothole', 'garbage')).toBe(100);
    expect(effectiveSearchRadiusMeters('water_leakage', 'streetlight')).toBe(100);
  });

  it('computes accurate Delhi NCR Haversine distances', () => {
    // Identical coordinates -> 0m
    expect(haversineDistanceMeters(28.6328, 77.2195, 28.6328, 77.2195)).toBe(0);

    // ~38m north offset at Rajiv Chowk (1 deg lat ≈ 111,195m)
    const offsetMeters = haversineDistanceMeters(
      28.6328,
      77.2195,
      28.6328 + 38 / 111_195,
      77.2195,
    );
    expect(Math.abs(offsetMeters - 38)).toBeLessThanOrEqual(2);
  });

  it('validates embeddings and computes clamped cosine similarity safely', () => {
    const unitA = new Array<number>(EMBEDDING_DIMENSIONS).fill(0);
    unitA[0] = 1;
    const unitB = new Array<number>(EMBEDDING_DIMENSIONS).fill(0);
    unitB[1] = 1;
    const unitNegA = new Array<number>(EMBEDDING_DIMENSIONS).fill(0);
    unitNegA[0] = -1;
    const zeroVec = new Array<number>(EMBEDDING_DIMENSIONS).fill(0);
    const badNaN = [...unitA];
    badNaN[42] = Number.NaN;

    expect(isValidEmbeddingVector(unitA)).toBe(true);
    expect(isValidEmbeddingVector(unitA.slice(0, 100))).toBe(false);
    expect(isValidEmbeddingVector(badNaN)).toBe(false);
    expect(isValidEmbeddingVector('not-a-vector')).toBe(false);

    expect(cosineSimilarity(unitA, unitA)).toBeCloseTo(1, 6);
    expect(cosineSimilarity(unitA, unitB)).toBe(0);
    expect(cosineSimilarity(unitA, unitNegA)).toBe(0); // clamped >= 0
    expect(cosineSimilarity(unitA, zeroVec)).toBe(0);
    expect(cosineSimilarity(unitA, badNaN)).toBe(0);
    expect(cosineSimilarity(unitA, unitA.slice(0, 128))).toBe(0);
  });

  it('formats embedding input text cleanly without double periods', () => {
    expect(formatEmbeddingInputText('Title.', 'Summary text')).toBe(
      'Title. Summary text',
    );
    expect(formatEmbeddingInputText('Title', 'Summary text')).toBe(
      'Title. Summary text',
    );
    expect(formatEmbeddingInputText('A'.repeat(1000), 'B'.repeat(1000)).length).toBeLessThanOrEqual(
      1500,
    );
  });

  it('produces deterministic 1024-dim unit-norm semantic embeddings (D-11)', () => {
    const v1 = createSemanticEmbedding(
      'Deep road pothole near Rajiv Chowk Metro Gate 4',
      'pothole',
    );
    const v2 = createSemanticEmbedding(
      'Deep road pothole near Rajiv Chowk Metro Gate 4',
      'pothole',
    );
    expect(v1).toEqual(v2);
    expect(v1).toHaveLength(EMBEDDING_DIMENSIONS);
    const norm = Math.sqrt(v1.reduce((acc, x) => acc + x * x, 0));
    expect(Math.abs(norm - 1)).toBeLessThan(1e-3);

    // Cross-lingual HI/Hinglish shares canonical civic tokens with EN
    const hiVec = createSemanticEmbedding(
      'राजीव चौक गेट 4 के बाहर सड़क पर बहुत बड़ा गड्ढा है',
      'pothole',
    );
    const unrelatedPothole = createSemanticEmbedding(
      'Small crack on Saket District Centre service lane near hospital parking',
      'pothole',
    );
    expect(cosineSimilarity(v1, hiVec)).toBeGreaterThan(
      cosineSimilarity(v1, unrelatedPothole) + 0.35,
    );
  });

  it('computes temporal decay accurately across 14–30 day window', () => {
    expect(computeTemporalScore(TWO_DAYS_AGO, FIXED_NOW)).toBe(1);
    expect(computeTemporalScore('2026-12-11T10:00:00.000Z', FIXED_NOW)).toBe(1);
    expect(computeTemporalScore(TWENTY_TWO_DAYS_AGO, FIXED_NOW)).toBeCloseTo(
      0.5,
      3,
    );
    expect(computeTemporalScore(FORTY_DAYS_AGO, FIXED_NOW)).toBe(0);
  });

  it('computes hybrid weighted score and applies D-10 renormalization guard when vector mismatches', () => {
    const normal = computeHybridDuplicateScore({
      queryCategory: 'pothole',
      candidateCategory: 'pothole',
      geoDistanceMeters: 12,
      vectorSimilarity: 0.92,
      vectorMatchesModel: true,
      updatedAtIso: TWO_DAYS_AGO,
      now: FIXED_NOW,
    });

    const expectedGeo = 1 - Math.pow(12 / 80, 1.5);
    const expectedCombined =
      0.3 * expectedGeo + 0.45 * 0.92 + 0.15 * 1 + 0.1 * 1;
    expect(normal.vectorExcluded).toBe(false);
    expect(normal.categoryMatch).toBe(true);
    expect(normal.combinedScore).toBeCloseTo(expectedCombined, 3);
    expect(normal.combinedScore).toBeGreaterThanOrEqual(HIGH_CONFIDENCE_THRESHOLD);

    // D-10: mismatched embedding model renormalizes non-vector weights / 0.55 and caps at 0.85
    const mismatched = computeHybridDuplicateScore({
      queryCategory: 'pothole',
      candidateCategory: 'pothole',
      geoDistanceMeters: 0,
      vectorSimilarity: 0.99,
      vectorMatchesModel: false,
      updatedAtIso: TWO_DAYS_AGO,
      now: FIXED_NOW,
    });
    expect(mismatched.vectorExcluded).toBe(true);
    expect(mismatched.vectorScore).toBeNull();
    expect(mismatched.combinedScore).toBe(NO_VECTOR_MAX_SCORE);
    expect(mismatched.combinedScore).toBeLessThan(HIGH_CONFIDENCE_THRESHOLD);

    // Partial non-vector score (< 0.85) is NOT clamped upward
    const mismatchedPartial = computeHybridDuplicateScore({
      queryCategory: 'pothole',
      candidateCategory: 'garbage',
      geoDistanceMeters: 50,
      vectorSimilarity: 0.95,
      vectorMatchesModel: false,
      updatedAtIso: TWO_DAYS_AGO,
      now: FIXED_NOW,
    });
    const partialGeo = 1 - Math.pow(50 / 100, 1.5);
    const expectedPartial = (0.3 * partialGeo + 0.15 * 0 + 0.1 * 1) / 0.55;
    expect(mismatchedPartial.vectorExcluded).toBe(true);
    expect(mismatchedPartial.combinedScore).toBeCloseTo(expectedPartial, 3);
  });

  it('enforces 3-band routing gates and downgrades unsafe auto_link candidates (D-03, D-04)', () => {
    // Happy path auto_link
    expect(
      routeDuplicateMatch({
        combinedScore: 0.92,
        categoryMatch: true,
        geoDistanceMeters: 20,
        queryCategory: 'pothole',
        candidateWorkflowStatus: 'in_progress',
        vectorMatchesModel: true,
      }),
    ).toEqual({
      confidenceTier: 'auto_link',
      downgradedFromAutoLink: false,
      isBorderlineQueue: false,
    });

    // Gate 1: category mismatch -> downgrade
    expect(
      routeDuplicateMatch({
        combinedScore: 0.91,
        categoryMatch: false,
        geoDistanceMeters: 10,
        queryCategory: 'pothole',
        candidateWorkflowStatus: 'reported',
        vectorMatchesModel: true,
      }),
    ).toEqual({
      confidenceTier: 'confirm_prompt',
      downgradedFromAutoLink: true,
      isBorderlineQueue: false,
    });

    // Gate 2: outside tight radius (> 40m for pothole) -> downgrade
    expect(
      routeDuplicateMatch({
        combinedScore: 0.89,
        categoryMatch: true,
        geoDistanceMeters: 45,
        queryCategory: 'pothole',
        candidateWorkflowStatus: 'reported',
        vectorMatchesModel: true,
      }),
    ).toEqual({
      confidenceTier: 'confirm_prompt',
      downgradedFromAutoLink: true,
      isBorderlineQueue: false,
    });

    // Gate 3: recently resolved -> downgrade (never auto_link)
    expect(
      routeDuplicateMatch({
        combinedScore: 0.95,
        categoryMatch: true,
        geoDistanceMeters: 8,
        queryCategory: 'pothole',
        candidateWorkflowStatus: 'resolved',
        vectorMatchesModel: true,
      }),
    ).toEqual({
      confidenceTier: 'confirm_prompt',
      downgradedFromAutoLink: true,
      isBorderlineQueue: false,
    });

    // Gate 4: vector model mismatch -> downgrade
    expect(
      routeDuplicateMatch({
        combinedScore: 0.9,
        categoryMatch: true,
        geoDistanceMeters: 5,
        queryCategory: 'pothole',
        candidateWorkflowStatus: 'reported',
        vectorMatchesModel: false,
      }),
    ).toEqual({
      confidenceTier: 'confirm_prompt',
      downgradedFromAutoLink: true,
      isBorderlineQueue: false,
    });

    // Medium band confirm_prompt
    expect(
      routeDuplicateMatch({
        combinedScore: MEDIUM_CONFIDENCE_THRESHOLD,
        categoryMatch: true,
        geoDistanceMeters: 30,
        queryCategory: 'pothole',
        candidateWorkflowStatus: 'reported',
        vectorMatchesModel: true,
      }),
    ).toEqual({
      confidenceTier: 'confirm_prompt',
      downgradedFromAutoLink: false,
      isBorderlineQueue: false,
    });

    // Low borderline queue (0.45..0.59)
    expect(
      routeDuplicateMatch({
        combinedScore: BORDERLINE_FLOOR_SCORE,
        categoryMatch: true,
        geoDistanceMeters: 70,
        queryCategory: 'pothole',
        candidateWorkflowStatus: 'reported',
        vectorMatchesModel: true,
      }),
    ).toEqual({
      confidenceTier: 'new_issue',
      downgradedFromAutoLink: false,
      isBorderlineQueue: true,
    });

    // Low below borderline floor (< 0.45)
    expect(
      routeDuplicateMatch({
        combinedScore: 0.44,
        categoryMatch: false,
        geoDistanceMeters: 75,
        queryCategory: 'pothole',
        candidateWorkflowStatus: 'reported',
        vectorMatchesModel: true,
      }),
    ).toEqual({
      confidenceTier: 'new_issue',
      downgradedFromAutoLink: false,
      isBorderlineQueue: false,
    });
  });

  it('excludes merged, rejected, and stale resolved (>= 7d) issues while keeping recent resolved (< 7d)', () => {
    expect(isEligibleDuplicateTarget('reported', FORTY_DAYS_AGO, FIXED_NOW)).toBe(true);
    expect(isEligibleDuplicateTarget('in_progress', TEN_DAYS_AGO, FIXED_NOW)).toBe(true);
    expect(isEligibleDuplicateTarget('merged', TWO_DAYS_AGO, FIXED_NOW)).toBe(false);
    expect(isEligibleDuplicateTarget('rejected', TWO_DAYS_AGO, FIXED_NOW)).toBe(false);
    expect(isEligibleDuplicateTarget('resolved', TWO_DAYS_AGO, FIXED_NOW)).toBe(true);
    expect(
      isEligibleDuplicateTarget('resolved', '2026-12-18T10:00:00.000Z', FIXED_NOW),
    ).toBe(false);
    expect(isEligibleDuplicateTarget('resolved', TEN_DAYS_AGO, FIXED_NOW)).toBe(false);
  });

  it('matches delhi-ncr.ts metric rollup parity and preserves explicit confirmCount (D-12)', () => {
    // Fresh single report: 1 ev / 1 rep / 0 conf / sev 4 -> 0.23, 60
    expect(
      recomputeCanonicalMetrics({
        severity: 4,
        evidenceCount: 1,
        uniqueReporters: 1,
        confirmCount: 0,
      }),
    ).toEqual({
      evidenceCount: 1,
      confirmCount: 0,
      uniqueReporters: 1,
      corroborationScore: 0.23,
      priorityIndex: 60,
    });

    // dl-rd-001: 3 ev / 3 rep / 8 conf / sev 4 -> 0.93, 80
    expect(
      recomputeCanonicalMetrics({
        severity: 4,
        evidenceCount: 3,
        uniqueReporters: 3,
        confirmCount: 8,
      }),
    ).toEqual({
      evidenceCount: 3,
      confirmCount: 8,
      uniqueReporters: 3,
      corroborationScore: 0.93,
      priorityIndex: 80,
    });

    // Explicit confirmCount preserved even when fewer evidence rows exist
    expect(
      recomputeMetricsFromRows({
        severity: 4,
        evidenceRows: [
          { reporterId: 'u1' },
          { reporterId: 'u2' },
          { reporterId: 'u1' },
        ],
        confirmCount: 8,
      }),
    ).toEqual({
      evidenceCount: 3,
      confirmCount: 8,
      uniqueReporters: 2,
      corroborationScore: 0.75,
      priorityIndex: 80,
    });
  });

  it('builds explainable factor chips with fallback and resolved tags', () => {
    expect(
      buildDuplicateFactorChips({
        categoryMatch: true,
        geoDistanceMeters: 18.4,
        vectorSimilarity: 0.91,
        vectorExcluded: false,
        workflowStatus: 'reported',
      }),
    ).toEqual(['same_category', '18 m', '91% text match']);

    expect(
      buildDuplicateFactorChips({
        categoryMatch: false,
        geoDistanceMeters: 31.6,
        vectorSimilarity: null,
        vectorExcluded: true,
        workflowStatus: 'resolved',
      }),
    ).toEqual(['32 m', 'geo_category_fallback', 'recently_resolved']);
  });

  it('supports optional inputType on buildEmbeddingPayload backward-compatibly (D-09)', () => {
    const defaultCohere = buildEmbeddingPayload(
      'cohere.embed-multilingual-v3',
      'pothole summary',
    );
    expect(defaultCohere.body.input_type).toBe('search_query');

    const docCohere = buildEmbeddingPayload(
      'cohere.embed-multilingual-v3',
      'pothole summary',
      'search_document',
    );
    expect(docCohere.body.input_type).toBe('search_document');

    const queryCohere = buildEmbeddingPayload(
      'cohere.embed-multilingual-v3',
      'pothole summary',
      'search_query',
    );
    expect(queryCohere.body.input_type).toBe('search_query');

    const titan = buildEmbeddingPayload(
      'amazon.titan-embed-text-v2:0',
      'pothole summary',
      'search_document',
    );
    expect(titan.family).toBe('titan');
    expect(titan.body).toEqual({
      inputText: 'pothole summary',
      dimensions: EMBEDDING_DIMENSIONS,
      normalize: true,
    });
  });

  it('rejects unknown extra keys on strict Zod v4 duplicate schemas and enforces attach_existing target', () => {
    expect(
      CheckDuplicatesRequestSchema.safeParse({
        normalizedTitleEn: 'Deep pothole near metro gate',
        normalizedSummaryEn: 'Large pothole causing traffic slowdown near metro gate 4.',
        category: 'pothole',
        lat: 28.6328,
        lng: 77.2195,
        extra: 'blocked',
      }).success,
    ).toBe(false);

    expect(
      DuplicateCandidatePreviewSchema.safeParse({
        canonicalIssueId: '11111111-1111-4111-a111-111111111111',
        publicKey: 'dl-rd-001',
        title: 'Deep road pothole',
        category: 'pothole',
        workflowStatus: 'in_progress',
        open311Status: 'open',
        severity: 4,
        wardZone: 'Connaught Place',
        areaLabel: 'Connaught Place',
        jurisdiction: 'NDMC',
        evidenceCount: 3,
        confirmCount: 8,
        previewAssetPath: '/seed-evidence/pothole-preview.svg',
        geoDistanceMeters: 18,
        vectorSimilarity: 0.9,
        combinedScore: 0.89,
        categoryMatch: true,
        confidenceTier: 'auto_link',
        embeddingModel: SEED_EMBEDDING_MODEL,
        vectorExcluded: false,
        downgradedFromAutoLink: false,
        factors: ['same_category', '18 m'],
        updatedAtIso: TWO_DAYS_AGO,
        email: 'leak@example.com',
      }).success,
    ).toBe(false);

    expect(
      UnlinkReportRequestSchema.safeParse({
        expectedVersion: 2,
        reason: 'Different gate',
        hackerField: true,
      }).success,
    ).toBe(false);

    // attach_existing requires targetCanonicalIssueId
    expect(
      SubmitReportRequestSchema.safeParse({
        normalizedTitleEn: 'Deep pothole near metro gate',
        normalizedSummaryEn: 'Large pothole causing traffic slowdown near metro gate 4.',
        category: 'pothole',
        severity: 4,
        suggestedAgency: 'NDMC',
        originalLanguage: 'en',
        originalText: 'Deep pothole near metro gate',
        lat: 28.6328,
        lng: 77.2195,
        hideNamePublicly: false,
        duplicateDecision: 'attach_existing',
      }).success,
    ).toBe(false);

    const parsedDefault = SubmitReportRequestSchema.parse({
      normalizedTitleEn: 'Deep pothole near metro gate',
      normalizedSummaryEn: 'Large pothole causing traffic slowdown near metro gate 4.',
      category: 'pothole',
      severity: 4,
      suggestedAgency: 'NDMC',
      originalLanguage: 'en',
      originalText: 'Deep pothole near metro gate',
      lat: 28.6328,
      lng: 77.2195,
      hideNamePublicly: false,
    });
    expect(parsedDefault.duplicateDecision).toBe('auto_check');
  });
});
