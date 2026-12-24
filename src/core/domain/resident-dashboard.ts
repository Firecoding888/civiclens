import { z } from 'zod';

import {
  IssueCategorySchema,
  IssueStatusSchema,
  JurisdictionSchema,
  LanguageCodeSchema,
  SafeIdSchema,
  type IssueCategory,
  type IssueStatus,
  type Jurisdiction,
} from '@/core/domain/types';

export const ResidentIssueRelationSchema = z.enum(['reported', 'confirmed']);

export const ResidentKpiSummarySchema = z
  .object({
    submitted: z.number().int().min(0),
    linkedConfirmed: z.number().int().min(0),
    inProgress: z.number().int().min(0),
    resolved: z.number().int().min(0),
  })
  .strict();

export const ResidentImpactSummarySchema = z
  .object({
    canonicalIssuesLinked: z.number().int().min(0),
    totalClusterEvidence: z.number().int().min(0),
    duplicateReportsConsolidated: z.number().int().min(0),
    clusterNoiseReductionPercent: z.number().int().min(0).max(100),
    confirmationsAdded: z.number().int().min(0),
  })
  .strict();

export const ResidentIssueRowSchema = z
  .object({
    id: SafeIdSchema,
    title: z.string().min(1),
    language: LanguageCodeSchema,
    category: IssueCategorySchema,
    status: IssueStatusSchema,
    severity: z.number().int().min(1).max(5),
    wardZone: z.string().min(1),
    areaLabel: z.string().min(1),
    jurisdiction: JurisdictionSchema,
    evidenceCount: z.number().int().min(0),
    confirmCount: z.number().int().min(0),
    myReportCount: z.number().int().min(0),
    relation: ResidentIssueRelationSchema,
    updatedAtIso: z.string().datetime(),
  })
  .strict();

export const ResidentActivityItemSchema = z
  .object({
    id: z.string().min(1),
    issueId: SafeIdSchema,
    issueTitle: z.string().min(1),
    issueLanguage: LanguageCodeSchema,
    eventType: z.string().min(1),
    actorLabel: z.string().min(1),
    summary: z.string().min(1),
    statusTo: z.string().nullable(),
    createdAtIso: z.string().datetime(),
  })
  .strict();

export const ResidentDashboardDTOSchema = z
  .object({
    userDisplayName: z.string().nullable(),
    kpis: ResidentKpiSummarySchema,
    impact: ResidentImpactSummarySchema,
    myReports: z.array(ResidentIssueRowSchema),
    followedIssues: z.array(ResidentIssueRowSchema),
    recentActivity: z.array(ResidentActivityItemSchema),
    generatedAtIso: z.string().datetime(),
  })
  .strict();

export type ResidentIssueRelation = z.infer<typeof ResidentIssueRelationSchema>;
export type ResidentKpiSummary = z.infer<typeof ResidentKpiSummarySchema>;
export type ResidentImpactSummary = z.infer<typeof ResidentImpactSummarySchema>;
export type ResidentIssueRow = z.infer<typeof ResidentIssueRowSchema>;
export type ResidentActivityItem = z.infer<typeof ResidentActivityItemSchema>;
export type ResidentDashboardDTO = z.infer<typeof ResidentDashboardDTOSchema>;

export type ResidentIssueSortKey =
  | 'updated_desc'
  | 'updated_asc'
  | 'severity_desc'
  | 'evidence_desc'
  | 'status_asc';

export interface ResidentIssueFilters {
  query?: string;
  category?: 'all' | IssueCategory;
  status?: 'all' | IssueStatus;
  jurisdiction?: 'all' | Jurisdiction;
  sortBy?: ResidentIssueSortKey;
}

const STATUS_SORT_ORDER: Record<IssueStatus, number> = {
  reopened: 0,
  needs_review: 1,
  reported: 2,
  in_progress: 3,
  resolved: 4,
};

export function computeResidentKpis(input: {
  totalSubmittedReports: number;
  myReports: readonly ResidentIssueRow[];
  followedIssues: readonly ResidentIssueRow[];
}): ResidentKpiSummary {
  const uniqueIssues = new Map<string, ResidentIssueRow>();
  for (const row of input.myReports) {
    uniqueIssues.set(row.id, row);
  }
  for (const row of input.followedIssues) {
    if (!uniqueIssues.has(row.id)) {
      uniqueIssues.set(row.id, row);
    }
  }

  let inProgress = 0;
  let resolved = 0;
  for (const row of uniqueIssues.values()) {
    if (row.status === 'in_progress') {
      inProgress += 1;
    } else if (row.status === 'resolved') {
      resolved += 1;
    }
  }

  return ResidentKpiSummarySchema.parse({
    submitted: Math.max(0, Math.floor(input.totalSubmittedReports)),
    linkedConfirmed: input.followedIssues.length,
    inProgress,
    resolved,
  });
}

export function computeResidentImpact(input: {
  myReports: readonly ResidentIssueRow[];
  followedIssues: readonly ResidentIssueRow[];
}): ResidentImpactSummary {
  const canonicalIssuesLinked = input.myReports.length;
  const totalClusterEvidence = input.myReports.reduce(
    (sum, row) => sum + Math.max(0, row.evidenceCount),
    0,
  );
  const duplicateReportsConsolidated = Math.max(
    0,
    totalClusterEvidence - canonicalIssuesLinked,
  );
  const clusterNoiseReductionPercent =
    totalClusterEvidence > 0
      ? Math.round((duplicateReportsConsolidated / totalClusterEvidence) * 100)
      : 0;

  return ResidentImpactSummarySchema.parse({
    canonicalIssuesLinked,
    totalClusterEvidence,
    duplicateReportsConsolidated,
    clusterNoiseReductionPercent,
    confirmationsAdded: input.followedIssues.length,
  });
}

export function createEmptyResidentDashboardDTO(
  userDisplayName: string | null = null,
  generatedAtIso: string = new Date().toISOString(),
): ResidentDashboardDTO {
  return ResidentDashboardDTOSchema.parse({
    userDisplayName,
    kpis: {
      submitted: 0,
      linkedConfirmed: 0,
      inProgress: 0,
      resolved: 0,
    },
    impact: {
      canonicalIssuesLinked: 0,
      totalClusterEvidence: 0,
      duplicateReportsConsolidated: 0,
      clusterNoiseReductionPercent: 0,
      confirmationsAdded: 0,
    },
    myReports: [],
    followedIssues: [],
    recentActivity: [],
    generatedAtIso,
  });
}

export function filterAndSortResidentIssues(
  rows: readonly ResidentIssueRow[],
  filters: ResidentIssueFilters,
): ResidentIssueRow[] {
  const normalizedQuery = filters.query?.trim().toLowerCase() ?? '';
  const category = filters.category ?? 'all';
  const status = filters.status ?? 'all';
  const jurisdiction = filters.jurisdiction ?? 'all';
  const sortBy = filters.sortBy ?? 'updated_desc';

  const filtered = rows.filter((row) => {
    if (category !== 'all' && row.category !== category) {
      return false;
    }
    if (status !== 'all' && row.status !== status) {
      return false;
    }
    if (jurisdiction !== 'all' && row.jurisdiction !== jurisdiction) {
      return false;
    }
    if (normalizedQuery.length > 0) {
      const haystacks = [
        row.title,
        row.areaLabel,
        row.wardZone,
        row.id,
        row.jurisdiction,
      ];
      const matched = haystacks.some((value) =>
        value.toLowerCase().includes(normalizedQuery),
      );
      if (!matched) {
        return false;
      }
    }
    return true;
  });

  return [...filtered].sort((a, b) => {
    let diff = 0;
    switch (sortBy) {
      case 'updated_asc':
        diff =
          new Date(a.updatedAtIso).getTime() -
          new Date(b.updatedAtIso).getTime();
        break;
      case 'severity_desc':
        diff = b.severity - a.severity;
        break;
      case 'evidence_desc':
        diff = b.evidenceCount - a.evidenceCount;
        break;
      case 'status_asc':
        diff = STATUS_SORT_ORDER[a.status] - STATUS_SORT_ORDER[b.status];
        break;
      case 'updated_desc':
      default:
        diff =
          new Date(b.updatedAtIso).getTime() -
          new Date(a.updatedAtIso).getTime();
        break;
    }

    if (diff !== 0) {
      return diff;
    }
    return a.id.localeCompare(b.id);
  });
}
