import type { ResidentIssueRow } from '@/core/domain/resident-dashboard';
import type { IssueCategory } from '@/core/domain/types';

export interface ResidentClusterCategoryDatum {
  category: IssueCategory;
  /** Number of canonical issues linked to this resident's submitted reports. */
  canonicalIssues: number;
  /** Additional duplicate/corroborating reports consolidated into those clusters. */
  consolidatedDuplicates: number;
  /** Total evidence reports inside those linked canonical clusters (canonical + duplicates). */
  clusterEvidence: number;
  /** Resident "+1 Confirm / Follow" count kept strictly distinct from evidence. */
  confirmations: number;
}

/**
 * Builds an honest category-level breakdown strictly from `myReports` so totals
 * maintain exact mathematical parity with `ResidentDashboardDTO.impact`.
 *
 * Never extrapolates platform-wide Delhi NCR counts or invents historical months.
 */
export function buildResidentClusterSeries(
  myReports: readonly ResidentIssueRow[],
): ResidentClusterCategoryDatum[] {
  const buckets = new Map<IssueCategory, ResidentClusterCategoryDatum>();

  for (const row of myReports) {
    const existing = buckets.get(row.category);
    const duplicatesForRow = Math.max(0, row.evidenceCount - 1);

    if (existing) {
      existing.canonicalIssues += 1;
      existing.consolidatedDuplicates += duplicatesForRow;
      existing.clusterEvidence += row.evidenceCount;
      existing.confirmations += row.confirmCount;
    } else {
      buckets.set(row.category, {
        category: row.category,
        canonicalIssues: 1,
        consolidatedDuplicates: duplicatesForRow,
        clusterEvidence: row.evidenceCount,
        confirmations: row.confirmCount,
      });
    }
  }

  return Array.from(buckets.values()).sort(
    (a, b) => b.clusterEvidence - a.clusterEvidence || b.canonicalIssues - a.canonicalIssues,
  );
}
