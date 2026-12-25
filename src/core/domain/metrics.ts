import { ImpactStatsSchema, type ImpactStats } from './types';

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

export interface CanonicalMetricRollup {
  evidenceCount: number;
  confirmCount: number;
  uniqueReporters: number;
  corroborationScore: number;
  priorityIndex: number;
}

/**
 * Pure shared canonical metric rollup formula (D-12).
 * Matches `src/core/seed/delhi-ncr.ts` scoring parity identically so local,
 * PostgreSQL, Phase 8 confirmations, and Phase 9 merges/splits never drift.
 */
export function recomputeCanonicalMetrics(input: {
  severity: number;
  evidenceCount: number;
  uniqueReporters: number;
  confirmCount: number;
}): CanonicalMetricRollup {
  const evidenceCount = Math.max(0, Math.trunc(input.evidenceCount));
  const confirmCount = Math.max(0, Math.trunc(input.confirmCount));
  const uniqueReporters = Math.max(0, Math.trunc(input.uniqueReporters));
  const severity = Math.min(5, Math.max(1, Math.trunc(input.severity)));

  const corroborationScore = Number(
    Math.min(
      1,
      uniqueReporters * 0.18 + confirmCount * 0.03 + evidenceCount * 0.05,
    ).toFixed(2),
  );
  const priorityIndex = Number(
    Math.min(100, severity * 14 + evidenceCount * 4 + confirmCount * 1.5).toFixed(
      1,
    ),
  );

  return {
    evidenceCount,
    confirmCount,
    uniqueReporters,
    corroborationScore,
    priorityIndex,
  };
}

/**
 * Convenience wrapper deriving evidenceCount and uniqueReporters directly from
 * evidence rows while accepting an explicit confirmCount (never recomputing
 * confirmCount from COUNT(*) over issue_confirmations so seeded counts never drift).
 */
export function recomputeMetricsFromRows(input: {
  severity: number;
  evidenceRows: readonly { reporterId?: string | null }[];
  confirmCount: number;
}): CanonicalMetricRollup {
  const uniqueReporters = new Set(
    input.evidenceRows
      .map((row) => row.reporterId)
      .filter((id): id is string => Boolean(id)),
  ).size;

  return recomputeCanonicalMetrics({
    severity: input.severity,
    evidenceCount: input.evidenceRows.length,
    uniqueReporters,
    confirmCount: input.confirmCount,
  });
}
