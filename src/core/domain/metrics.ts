import { ImpactStatsSchema, type ImpactStats } from '@/core/domain/types';

export function computeImpactStats(
  issues: readonly { evidenceCount: number; wardZone: string }[],
): ImpactStats {
  const canonicalIssues = issues.length;
  const totalEvidenceReports = issues.reduce(
    (sum, issue) => sum + issue.evidenceCount,
    0,
  );
  const duplicatesConsolidated = Math.max(
    0,
    totalEvidenceReports - canonicalIssues,
  );
  const noiseReductionPercent =
    totalEvidenceReports > 0
      ? Math.round((duplicatesConsolidated / totalEvidenceReports) * 100)
      : 0;
  const activeWards = new Set(issues.map((issue) => issue.wardZone)).size;

  return ImpactStatsSchema.parse({
    canonicalIssues,
    totalEvidenceReports,
    duplicatesConsolidated,
    noiseReductionPercent,
    activeWards,
  });
}
