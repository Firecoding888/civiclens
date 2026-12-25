// @vitest-environment node
import { describe, expect, it } from 'vitest';

import {
  computeHybridDuplicateScore,
  cosineSimilarity,
  createSemanticEmbedding,
  effectiveSearchRadiusMeters,
  formatEmbeddingInputText,
  haversineDistanceMeters,
  isEligibleDuplicateTarget,
  routeDuplicateMatch,
} from '@/core/domain/duplicate-detection';
import type { IssueCategory } from '@/core/domain/types';
import { buildDelhiNcrSeed } from '@/core/seed/delhi-ncr';

const EVAL_NOW = new Date('2026-12-25T06:45:00.000Z');

function offsetNorth(lat: number, meters: number): number {
  return lat + meters / 111_195;
}

function evaluateAgainstIssue(input: {
  queryTitleEn: string;
  querySummaryEn: string;
  queryCategory: IssueCategory;
  queryLat: number;
  queryLng: number;
  candidate: {
    title: string;
    summaryEn: string;
    category: IssueCategory;
    workflowStatus: string;
    lat: number;
    lng: number;
    updatedAtIso: string;
    embedding: number[];
  };
}) {
  const eligible = isEligibleDuplicateTarget(
    input.candidate.workflowStatus,
    input.candidate.updatedAtIso,
    EVAL_NOW,
  );
  const geoDistanceMeters = haversineDistanceMeters(
    input.queryLat,
    input.queryLng,
    input.candidate.lat,
    input.candidate.lng,
  );
  const effectiveRadius = effectiveSearchRadiusMeters(
    input.queryCategory,
    input.candidate.category,
  );

  if (!eligible || geoDistanceMeters > effectiveRadius) {
    return {
      excluded: true,
      eligible,
      geoDistanceMeters,
      cosine: 0,
      combinedScore: 0,
      confidenceTier: 'new_issue' as const,
      downgradedFromAutoLink: false,
      isBorderlineQueue: false,
    };
  }

  const queryVec = createSemanticEmbedding(
    formatEmbeddingInputText(input.queryTitleEn, input.querySummaryEn),
    input.queryCategory,
  );
  const cosine = cosineSimilarity(queryVec, input.candidate.embedding);
  const score = computeHybridDuplicateScore({
    queryCategory: input.queryCategory,
    candidateCategory: input.candidate.category,
    geoDistanceMeters,
    vectorSimilarity: cosine,
    vectorMatchesModel: true,
    updatedAtIso: input.candidate.updatedAtIso,
    now: EVAL_NOW,
  });
  const routed = routeDuplicateMatch({
    combinedScore: score.combinedScore,
    categoryMatch: score.categoryMatch,
    geoDistanceMeters,
    queryCategory: input.queryCategory,
    candidateWorkflowStatus: input.candidate.workflowStatus,
    vectorMatchesModel: true,
  });

  return {
    excluded: false,
    eligible,
    geoDistanceMeters,
    cosine,
    combinedScore: score.combinedScore,
    ...routed,
  };
}

describe('EN/HI/Hinglish Delhi NCR duplicate evaluation fixture', () => {
  it('separates auto_link, confirm_prompt, borderline, and hard-negative pairs with zero false auto-links', () => {
    const seed = buildDelhiNcrSeed();
    const byKey = new Map(seed.canonicalIssues.map((i) => [i.publicKey, i]));

    const rajivPothole = byKey.get('dl-rd-001')!;
    const lajpatGarbage = byKey.get('dl-gb-002')!;
    const rohiniLeak = byKey.get('dl-wl-003')!;
    const rohiniBorderline = byKey.get('dl-rh-004')!;
    const resolvedLight = byKey.get('dl-sl-004')!;
    const mergedIssue = seed.canonicalIssues.find(
      (i) => i.workflowStatus === 'merged',
    )!;

    type EvalCase = {
      id: string;
      group: 'true_auto_link' | 'medium_prompt' | 'resolved_downgrade' | 'borderline' | 'hard_negative';
      expectedTier: 'auto_link' | 'confirm_prompt' | 'new_issue';
      expectBorderline?: boolean;
      expectExcluded?: boolean;
      expectDowngraded?: boolean;
      result: ReturnType<typeof evaluateAgainstIssue>;
    };

    const evalCases: EvalCase[] = [
      // 1. TP EN near-exact duplicate (~12m) against dl-rd-001
      {
        id: 'tp-en-rajiv-12m',
        group: 'true_auto_link',
        expectedTier: 'auto_link',
        result: evaluateAgainstIssue({
          queryTitleEn: 'Deep road pothole near Rajiv Chowk Metro Gate 4',
          querySummaryEn:
            'Large deep pothole on road near Rajiv Chowk Metro Gate 4 slowing traffic.',
          queryCategory: 'pothole',
          queryLat: offsetNorth(rajivPothole.lat, 12),
          queryLng: rajivPothole.lng,
          candidate: rajivPothole,
        }),
      },
      // 2. TP HI/Hinglish near-duplicate (~16m) against dl-rd-001
      {
        id: 'tp-hi-rajiv-16m',
        group: 'true_auto_link',
        expectedTier: 'auto_link',
        result: evaluateAgainstIssue({
          queryTitleEn: 'Deep road pothole near Rajiv Chowk Metro Gate 4',
          querySummaryEn:
            'राजीव चौक गेट 4 के बाहर सड़क पर बहुत बड़ा गड्ढा है, rain me paani bhar gaya.',
          queryCategory: 'pothole',
          queryLat: offsetNorth(rajivPothole.lat, 16),
          queryLng: rajivPothole.lng,
          candidate: rajivPothole,
        }),
      },
      // 3. TP EN near-exact duplicate (~14m) against Lajpat Nagar garbage dl-gb-002
      {
        id: 'tp-hi-lajpat-14m',
        group: 'true_auto_link',
        expectedTier: 'auto_link',
        result: evaluateAgainstIssue({
          queryTitleEn: lajpatGarbage.title,
          querySummaryEn: lajpatGarbage.summaryEn,
          queryCategory: lajpatGarbage.category,
          queryLat: offsetNorth(lajpatGarbage.lat, 14),
          queryLng: lajpatGarbage.lng,
          candidate: lajpatGarbage,
        }),
      },
      // 4. Medium duplicate: ~48m away same-category paraphrased report (outside tight 40m radius)
      {
        id: 'med-en-rajiv-48m',
        group: 'medium_prompt',
        expectedTier: 'confirm_prompt',
        result: evaluateAgainstIssue({
          queryTitleEn: 'Deep road pothole near Rajiv Chowk Metro Gate 4',
          querySummaryEn:
            'Deep crater pothole on Rajiv Chowk Gate 4 road disrupting commuters.',
          queryCategory: 'pothole',
          queryLat: offsetNorth(rajivPothole.lat, 48),
          queryLng: rajivPothole.lng,
          candidate: rajivPothole,
        }),
      },
      // 5. Medium duplicate: paraphrased Rohini water leak (~58m, outside tight 50m radius)
      {
        id: 'med-hinglish-rohini-58m',
        group: 'medium_prompt',
        expectedTier: 'confirm_prompt',
        result: evaluateAgainstIssue({
          queryTitleEn: 'DJB water pipeline leak near Rohini Sector 7 metro road',
          querySummaryEn:
            'Sector 7 metro road par DJB pipe line leak ho rahi hai wasting water.',
          queryCategory: 'water_leakage',
          queryLat: offsetNorth(rohiniLeak.lat, 58),
          queryLng: rohiniLeak.lng,
          candidate: rohiniLeak,
        }),
      },
      // 6. Seeded dl-rh-004 <-> dl-wl-003 Rohini pair (MUST NEVER auto_link)
      {
        id: 'seed-rohini-dl-rh-004-vs-dl-wl-003',
        group: 'medium_prompt',
        expectedTier: 'new_issue', // semantic overlap is moderate; distance 59m > 50m tight radius
        result: evaluateAgainstIssue({
          queryTitleEn: rohiniBorderline.title,
          querySummaryEn: rohiniBorderline.summaryEn,
          queryCategory: rohiniBorderline.category,
          queryLat: rohiniBorderline.lat,
          queryLng: rohiniBorderline.lng,
          candidate: rohiniLeak,
        }),
      },
      // 7. Recently resolved (< 7d) near-identical duplicate -> downgraded to confirm_prompt
      {
        id: 'resolved-downgrade-dl-sl-004',
        group: 'resolved_downgrade',
        expectedTier: 'confirm_prompt',
        expectDowngraded: true,
        result: evaluateAgainstIssue({
          queryTitleEn: resolvedLight.title,
          querySummaryEn: resolvedLight.summaryEn,
          queryCategory: resolvedLight.category,
          queryLat: offsetNorth(resolvedLight.lat, 8),
          queryLng: resolvedLight.lng,
          candidate: resolvedLight,
        }),
      },
      // 8. Borderline (0.45..0.59): partial same-category match near outer edge of radius
      {
        id: 'borderline-pothole-68m',
        group: 'borderline',
        expectedTier: 'new_issue',
        expectBorderline: true,
        result: evaluateAgainstIssue({
          queryTitleEn: 'Deep road pothole near Rajiv Chowk outer corner',
          querySummaryEn:
            'Road surface damage and uneven patch near Rajiv Chowk metro exit.',
          queryCategory: 'pothole',
          queryLat: offsetNorth(rajivPothole.lat, 68),
          queryLng: rajivPothole.lng,
          candidate: rajivPothole,
        }),
      },
      // 9. Hard negative (old topic-only trap!): same-category pothole 20m away, unrelated text
      {
        id: 'hn-same-cat-unrelated-20m',
        group: 'hard_negative',
        expectedTier: 'new_issue',
        result: evaluateAgainstIssue({
          queryTitleEn: 'Broken asphalt trench outside Saket hospital ambulance bay',
          querySummaryEn:
            'Fresh utility digging left gravel mounds along hospital basement ramp entrance.',
          queryCategory: 'pothole',
          queryLat: offsetNorth(rajivPothole.lat, 20),
          queryLng: rajivPothole.lng,
          candidate: rajivPothole,
        }),
      },
      // 10. Hard negative: different category 10m away (garbage beside pothole at Rajiv Chowk)
      {
        id: 'hn-diff-cat-10m',
        group: 'hard_negative',
        expectedTier: 'new_issue',
        result: evaluateAgainstIssue({
          queryTitleEn: 'Overflowing garbage sacks outside Rajiv Chowk kiosk',
          querySummaryEn:
            'Wet organic litter piling beside shopkeepers bins creating foul odor.',
          queryCategory: 'garbage',
          queryLat: offsetNorth(rajivPothole.lat, 10),
          queryLng: rajivPothole.lng,
          candidate: rajivPothole,
        }),
      },
      // 11. Hard negative: same category 300m away (excluded by spatial search radius)
      {
        id: 'hn-same-cat-300m-excluded',
        group: 'hard_negative',
        expectedTier: 'new_issue',
        expectExcluded: true,
        result: evaluateAgainstIssue({
          queryTitleEn: rajivPothole.title,
          querySummaryEn: rajivPothole.summaryEn,
          queryCategory: rajivPothole.category,
          queryLat: offsetNorth(rajivPothole.lat, 300),
          queryLng: rajivPothole.lng,
          candidate: rajivPothole,
        }),
      },
      // 12. Hard negative: merged shadow issue excluded by eligibility guard
      {
        id: 'hn-merged-excluded',
        group: 'hard_negative',
        expectedTier: 'new_issue',
        expectExcluded: true,
        result: evaluateAgainstIssue({
          queryTitleEn: mergedIssue.title,
          querySummaryEn: mergedIssue.summaryEn,
          queryCategory: mergedIssue.category,
          queryLat: mergedIssue.lat,
          queryLng: mergedIssue.lng,
          candidate: mergedIssue,
        }),
      },
    ];

    expect(evalCases.length).toBeGreaterThanOrEqual(12);

    let trueAutoLinks = 0;
    let falseAutoLinks = 0;

    for (const c of evalCases) {
      if (c.group === 'true_auto_link') {
        expect(c.result.confidenceTier, `${c.id} score=${c.result.combinedScore} cos=${c.result.cosine}`).toBe('auto_link');
        trueAutoLinks += 1;
        continue;
      }

      if (c.result.confidenceTier === 'auto_link') {
        falseAutoLinks += 1;
      }

      if (c.expectExcluded) {
        expect(c.result.excluded, c.id).toBe(true);
      }

      if (c.expectDowngraded) {
        expect(c.result.confidenceTier, `${c.id} score=${c.result.combinedScore}`).toBe('confirm_prompt');
        expect(c.result.downgradedFromAutoLink, c.id).toBe(true);
      }

      if (c.expectBorderline) {
        expect(c.result.confidenceTier, `${c.id} score=${c.result.combinedScore}`).toBe('new_issue');
        expect(c.result.combinedScore, c.id).toBeGreaterThanOrEqual(0.45);
        expect(c.result.combinedScore, c.id).toBeLessThan(0.6);
        expect(c.result.isBorderlineQueue, c.id).toBe(true);
      }

      if (c.id === 'hn-same-cat-unrelated-20m') {
        // Specifically verify the old topic-only ~0.8935 false auto-link trap is fixed
        expect(c.result.cosine, c.id).toBeLessThan(0.5);
        expect(c.result.combinedScore, c.id).toBeLessThan(0.75);
        expect(c.result.confidenceTier, c.id).not.toBe('auto_link');
      }

      if (c.id === 'hn-diff-cat-10m') {
        expect(c.result.confidenceTier, `${c.id} score=${c.result.combinedScore}`).toBe('new_issue');
      }

      if (c.id === 'seed-rohini-dl-rh-004-vs-dl-wl-003') {
        expect(c.result.confidenceTier, `${c.id} score=${c.result.combinedScore}`).not.toBe('auto_link');
        expect(c.result.combinedScore, c.id).toBeGreaterThanOrEqual(0.45);
      }
    }

    expect(falseAutoLinks).toBe(0);
    expect(trueAutoLinks).toBeGreaterThanOrEqual(2);
  });
});
