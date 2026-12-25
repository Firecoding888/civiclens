import type { CSSProperties } from 'react';
import type { UserRole } from '@/core/domain/auth';
import type { SlaAgingBucketKey } from '@/core/domain/map-analytics';
import type { WorkflowStatus } from '@/core/domain/moderation';
import type { IssueStatus } from '@/core/domain/types';

/**
 * Shared CivicLens semantic styling tokens backed by CSS custom properties
 * declared in `src/app/globals.css`. Avoid raw hex literals in components.
 */
export const ISSUE_STATUS_BADGE_STYLES: Record<IssueStatus, string> = {
  resolved:
    'border-[var(--mint-border)] bg-[var(--mint)] text-[var(--mint-ink)]',
  in_progress:
    'border-[var(--status-progress-border)] bg-[var(--status-progress-bg)] text-[var(--status-progress-ink)]',
  needs_review:
    'border-[var(--status-review-border)] bg-[var(--status-review-bg)] text-[var(--status-review-ink)]',
  reopened:
    'border-[var(--civic-orange-border)] bg-[var(--civic-orange-surface)] text-[var(--civic-orange)]',
  reported:
    'border-border bg-[var(--status-neutral-bg)] text-[var(--status-neutral-ink)]',
};

export const WORKFLOW_STATUS_BADGE_STYLES: Record<WorkflowStatus, string> = {
  ...ISSUE_STATUS_BADGE_STYLES,
  merged:
    'border-border bg-[var(--status-neutral-bg)] text-[var(--status-neutral-ink)]',
  rejected:
    'border-[var(--status-error-border)] bg-[var(--status-error-bg)] text-destructive',
};

export const ROLE_BADGE_STYLES: Record<UserRole, string> = {
  residents:
    'border-[var(--mint-border)] bg-[var(--mint)] text-[var(--mint-ink)]',
  moderators:
    'border-[var(--status-progress-border)] bg-[var(--status-progress-bg)] text-[var(--status-progress-ink)]',
  analysts:
    'border-[var(--civic-orange-border)] bg-[var(--civic-orange-surface)] text-[var(--civic-orange)]',
};

export const CALLOUT_BANNER_STYLES = {
  error:
    'border-[var(--status-error-border)] bg-[var(--status-error-bg)] text-destructive',
  warning:
    'border-[var(--civic-orange-border)] bg-[var(--civic-orange-surface)] text-[var(--civic-orange)]',
  info:
    'border-[var(--status-progress-border)] bg-[var(--status-progress-bg)] text-[var(--status-progress-ink)]',
  mint:
    'border-[var(--mint-border)] bg-[var(--mint)] text-[var(--mint-ink)]',
} as const;

export function getSeverityBadgeClass(severity: number): string {
  if (severity >= 5) {
    return 'border-[var(--status-error-border)] bg-[var(--status-error-bg)] text-destructive';
  }
  if (severity === 4) {
    return 'border-[var(--civic-orange-border)] bg-[var(--civic-orange-surface)] text-[var(--civic-orange)]';
  }
  return 'border-border bg-muted text-muted-foreground';
}

export const CIVIC_CHART_COLORS = {
  ink: 'var(--foreground)',
  mutedInk: 'var(--muted-foreground)',
  grid: 'var(--border)',
  cursor: 'var(--muted)',
  primary: 'var(--primary)',
  mintInk: 'var(--mint-ink)',
  orange: 'var(--civic-orange)',
  destructive: 'var(--destructive)',
  surface: 'var(--card)',
} as const;

export const CIVIC_SLA_BUCKET_COLORS: Record<SlaAgingBucketKey, string> = {
  lt24h: CIVIC_CHART_COLORS.mintInk,
  d1_3: CIVIC_CHART_COLORS.primary,
  d3_7: CIVIC_CHART_COLORS.orange,
  gt7d: CIVIC_CHART_COLORS.destructive,
};

export const CIVIC_CHART_TOOLTIP_STYLE: CSSProperties = {
  backgroundColor: CIVIC_CHART_COLORS.surface,
  border: `1px solid ${CIVIC_CHART_COLORS.grid}`,
  borderRadius: '12px',
  fontSize: '14px',
  color: CIVIC_CHART_COLORS.ink,
  boxShadow: 'var(--shadow-card-hover)',
};
