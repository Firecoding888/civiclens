import { describe, expect, it } from 'vitest';

import { getValidatedPhase1Issues } from '@/core/adapters/local/fixture';
import { computeImpactStats } from '@/core/domain/metrics';

describe('computeImpactStats', () => {
  it('computes exact duplicate noise-reduction KPIs for the Phase 1 Delhi NCR fixture', () => {
    const issues = getValidatedPhase1Issues();
    const stats = computeImpactStats(issues);

    expect(stats).toEqual({
      canonicalIssues: 6,
      totalEvidenceReports: 21,
      duplicatesConsolidated: 15,
      noiseReductionPercent: 71,
      activeWards: 6,
    });
  });

  it('guards against division by zero on empty input', () => {
    expect(computeImpactStats([])).toEqual({
      canonicalIssues: 0,
      totalEvidenceReports: 0,
      duplicatesConsolidated: 0,
      noiseReductionPercent: 0,
      activeWards: 0,
    });
  });

  it('reports 0 duplicates consolidated and 0% noise reduction for single-report issues', () => {
    expect(
      computeImpactStats([
        { evidenceCount: 1, wardZone: 'Connaught Place' },
        { evidenceCount: 1, wardZone: 'Lajpat Nagar' },
        { evidenceCount: 1, wardZone: 'Dwarka Sector 10' },
      ]),
    ).toEqual({
      canonicalIssues: 3,
      totalEvidenceReports: 3,
      duplicatesConsolidated: 0,
      noiseReductionPercent: 0,
      activeWards: 3,
    });
  });

  it('deduplicates identical wardZone strings when counting activeWards', () => {
    expect(
      computeImpactStats([
        { evidenceCount: 4, wardZone: 'Connaught Place' },
        { evidenceCount: 2, wardZone: 'Connaught Place' },
        { evidenceCount: 2, wardZone: 'Rohini Sector 7' },
      ]),
    ).toEqual({
      canonicalIssues: 3,
      totalEvidenceReports: 8,
      duplicatesConsolidated: 5,
      noiseReductionPercent: 63,
      activeWards: 2,
    });
  });
});
