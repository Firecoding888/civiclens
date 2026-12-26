// @vitest-environment node
import { describe, expect, it } from 'vitest';

import {
  computeResidentImpact,
  computeResidentKpis,
  createEmptyResidentDashboardDTO,
  filterAndSortResidentIssues,
  ResidentDashboardDTOSchema,
  type ResidentIssueRow,
} from '@/core/domain/resident-dashboard';

const sampleRows: ResidentIssueRow[] = [
  {
    id: 'dl-rd-001',
    title: 'Deep road pothole near Rajiv Chowk Metro Gate 4',
    language: 'en',
    category: 'pothole',
    status: 'in_progress',
    severity: 4,
    wardZone: 'Connaught Place',
    areaLabel: 'Connaught Place',
    jurisdiction: 'NDMC',
    evidenceCount: 3,
    confirmCount: 8,
    myReportCount: 2,
    relation: 'reported',
    updatedAtIso: '2026-12-24T12:00:00.000Z',
  },
  {
    id: 'dl-gb-002',
    title: 'कचरे का ढेर लाजपत नगर मार्केट',
    language: 'hi',
    category: 'garbage',
    status: 'reported',
    severity: 3,
    wardZone: 'Lajpat Nagar',
    areaLabel: 'Lajpat Nagar II',
    jurisdiction: 'MCD',
    evidenceCount: 5,
    confirmCount: 4,
    myReportCount: 1,
    relation: 'reported',
    updatedAtIso: '2026-12-23T09:30:00.000Z',
  },
  {
    id: 'up-dr-005',
    title: 'Blocked storm drain Sector 62',
    language: 'en',
    category: 'drainage',
    status: 'resolved',
    severity: 5,
    wardZone: 'Noida Sector 62',
    areaLabel: 'Sector 62',
    jurisdiction: 'Noida Authority',
    evidenceCount: 2,
    confirmCount: 6,
    myReportCount: 0,
    relation: 'confirmed',
    updatedAtIso: '2026-12-24T15:00:00.000Z',
  },
];

describe('src/core/domain/resident-dashboard', () => {
  it('enforces .strict() DTO schemas and rejects extra PII fields', () => {
    const valid = createEmptyResidentDashboardDTO(
      'Aarav Mehta',
      '2026-12-24T13:15:00.000Z',
    );
    expect(ResidentDashboardDTOSchema.safeParse(valid).success).toBe(true);

    expect(
      ResidentDashboardDTOSchema.safeParse({
        ...valid,
        email: 'leak@example.com',
      }).success,
    ).toBe(false);

    expect(
      ResidentDashboardDTOSchema.safeParse({
        ...valid,
        cognitoSub: 'local:resident-demo',
      }).success,
    ).toBe(false);

    expect(
      ResidentDashboardDTOSchema.safeParse({
        ...valid,
        myReports: [{ ...sampleRows[0], internalNote: 'secret' }],
      }).success,
    ).toBe(false);
  });

  it('computes KPIs with deduplicated issue union across myReports and followedIssues', () => {
    const myReports = [sampleRows[0], sampleRows[1]];
    const followedIssues = [
      { ...sampleRows[0], relation: 'confirmed' as const },
      sampleRows[2],
    ];

    const kpis = computeResidentKpis({
      totalSubmittedReports: 5,
      myReports,
      followedIssues,
    });

    expect(kpis).toEqual({
      submitted: 5,
      linkedConfirmed: 2,
      inProgress: 1,
      resolved: 1,
    });
  });

  it('computes impact metrics and handles zero-report division cleanly', () => {
    const zeroImpact = computeResidentImpact({
      myReports: [],
      followedIssues: [],
    });
    expect(zeroImpact).toEqual({
      canonicalIssuesLinked: 0,
      totalClusterEvidence: 0,
      duplicateReportsConsolidated: 0,
      clusterNoiseReductionPercent: 0,
      confirmationsAdded: 0,
    });

    const impact = computeResidentImpact({
      myReports: [sampleRows[0], sampleRows[1]],
      followedIssues: [sampleRows[2]],
    });
    // totalClusterEvidence = 3 + 5 = 8, canonicalIssuesLinked = 2, dupes = 6 -> 75%
    expect(impact).toEqual({
      canonicalIssuesLinked: 2,
      totalClusterEvidence: 8,
      duplicateReportsConsolidated: 6,
      clusterNoiseReductionPercent: 75,
      confirmationsAdded: 1,
    });

    // Adding extra confirmed-only issues must not alter clusterNoiseReductionPercent
    const impactWithMoreFollowed = computeResidentImpact({
      myReports: [sampleRows[0], sampleRows[1]],
      followedIssues: [
        sampleRows[2],
        {
          ...sampleRows[2],
          id: 'dl-extra-999',
          evidenceCount: 10,
          relation: 'confirmed',
        },
      ],
    });
    expect(impactWithMoreFollowed.canonicalIssuesLinked).toBe(2);
    expect(impactWithMoreFollowed.totalClusterEvidence).toBe(8);
    expect(impactWithMoreFollowed.clusterNoiseReductionPercent).toBe(75);
    expect(impactWithMoreFollowed.confirmationsAdded).toBe(2);
  });

  it('filters by query, category, status, jurisdiction and sorts deterministically across all 5 sort keys', () => {
    expect(
      filterAndSortResidentIssues(sampleRows, { query: '  RAJIV ' }).map(
        (r) => r.id,
      ),
    ).toEqual(['dl-rd-001']);

    expect(
      filterAndSortResidentIssues(sampleRows, { query: 'up-dr-005' }).map(
        (r) => r.id,
      ),
    ).toEqual(['up-dr-005']);

    expect(
      filterAndSortResidentIssues(sampleRows, { query: 'noida authority' }).map(
        (r) => r.id,
      ),
    ).toEqual(['up-dr-005']);

    expect(
      filterAndSortResidentIssues(sampleRows, { category: 'garbage' }).map(
        (r) => r.id,
      ),
    ).toEqual(['dl-gb-002']);

    expect(
      filterAndSortResidentIssues(sampleRows, { status: 'resolved' }).map(
        (r) => r.id,
      ),
    ).toEqual(['up-dr-005']);

    expect(
      filterAndSortResidentIssues(sampleRows, { jurisdiction: 'NDMC' }).map(
        (r) => r.id,
      ),
    ).toEqual(['dl-rd-001']);

    expect(
      filterAndSortResidentIssues(sampleRows, { sortBy: 'updated_desc' }).map(
        (r) => r.id,
      ),
    ).toEqual(['up-dr-005', 'dl-rd-001', 'dl-gb-002']);

    expect(
      filterAndSortResidentIssues(sampleRows, { sortBy: 'updated_asc' }).map(
        (r) => r.id,
      ),
    ).toEqual(['dl-gb-002', 'dl-rd-001', 'up-dr-005']);

    expect(
      filterAndSortResidentIssues(sampleRows, { sortBy: 'severity_desc' }).map(
        (r) => r.id,
      ),
    ).toEqual(['up-dr-005', 'dl-rd-001', 'dl-gb-002']);

    expect(
      filterAndSortResidentIssues(sampleRows, { sortBy: 'evidence_desc' }).map(
        (r) => r.id,
      ),
    ).toEqual(['dl-gb-002', 'dl-rd-001', 'up-dr-005']);

    expect(
      filterAndSortResidentIssues(sampleRows, { sortBy: 'status_asc' }).map(
        (r) => r.id,
      ),
    ).toEqual(['dl-gb-002', 'dl-rd-001', 'up-dr-005']);
  });
});
