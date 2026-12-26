import { describe, expect, it } from 'vitest';
import { buildResidentClusterSeries } from '@/components/dashboard/impact-series';
import {
  computeResidentImpact,
  type ResidentIssueRow,
} from '@/core/domain/resident-dashboard';

function makeRow(overrides: Partial<ResidentIssueRow>): ResidentIssueRow {
  return {
    id: 'iss_1',
    title: 'Sample issue',
    language: 'en',
    category: 'pothole',
    status: 'reported',
    severity: 3,
    wardZone: 'Ward 1',
    areaLabel: 'Connaught Place',
    jurisdiction: 'NDMC',
    evidenceCount: 1,
    confirmCount: 0,
    myReportCount: 1,
    relation: 'reported',
    updatedAtIso: '2026-12-24T10:00:00.000Z',
    ...overrides,
  };
}

describe('buildResidentClusterSeries (strict data provenance)', () => {
  it('returns an empty array for residents with zero submitted reports', () => {
    expect(buildResidentClusterSeries([])).toEqual([]);
  });

  it('maintains exact mathematical parity with computeResidentImpact', () => {
    const myReports: ResidentIssueRow[] = [
      makeRow({ id: 'a', category: 'pothole', evidenceCount: 4, confirmCount: 9 }),
      makeRow({ id: 'b', category: 'pothole', evidenceCount: 2, confirmCount: 3 }),
      makeRow({ id: 'c', category: 'drainage', evidenceCount: 5, confirmCount: 1 }),
    ];

    const series = buildResidentClusterSeries(myReports);
    const impact = computeResidentImpact({ myReports, followedIssues: [] });

    const sumCanonical = series.reduce((acc, d) => acc + d.canonicalIssues, 0);
    const sumDuplicates = series.reduce(
      (acc, d) => acc + d.consolidatedDuplicates,
      0,
    );
    const sumEvidence = series.reduce((acc, d) => acc + d.clusterEvidence, 0);

    expect(sumCanonical).toBe(impact.canonicalIssuesLinked);
    expect(sumDuplicates).toBe(impact.duplicateReportsConsolidated);
    expect(sumEvidence).toBe(impact.totalClusterEvidence);

    // Distinct confirmations never pollute evidence or duplicate totals.
    expect(series[0].category).toBe('pothole');
    expect(series[0].clusterEvidence).toBe(6);
    expect(series[0].canonicalIssues).toBe(2);
    expect(series[0].consolidatedDuplicates).toBe(4);
    expect(series[0].confirmations).toBe(12);
    expect(series[1].category).toBe('drainage');
    expect(series[1].clusterEvidence).toBe(5);
  });
});
