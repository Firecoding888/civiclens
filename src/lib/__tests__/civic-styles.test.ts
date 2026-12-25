import { describe, expect, it } from 'vitest';
import {
  CALLOUT_BANNER_STYLES,
  CIVIC_CHART_COLORS,
  CIVIC_CHART_TOOLTIP_STYLE,
  CIVIC_SLA_BUCKET_COLORS,
  getSeverityBadgeClass,
  ISSUE_STATUS_BADGE_STYLES,
  ROLE_BADGE_STYLES,
  WORKFLOW_STATUS_BADGE_STYLES,
} from '@/lib/civic-styles';

const HEX_COLOR_RE = /#[0-9A-Fa-f]{3,8}\b/;

describe('civic-styles semantic tokens', () => {
  it('maps every IssueStatus and WorkflowStatus to CSS-variable-backed classes without raw hexes', () => {
    const issueStatuses = [
      'reported',
      'in_progress',
      'needs_review',
      'reopened',
      'resolved',
    ] as const;
    const workflowStatuses = [...issueStatuses, 'merged', 'rejected'] as const;

    for (const status of issueStatuses) {
      expect(ISSUE_STATUS_BADGE_STYLES[status]).toBeTruthy();
      expect(ISSUE_STATUS_BADGE_STYLES[status]).not.toMatch(HEX_COLOR_RE);
    }

    for (const status of workflowStatuses) {
      expect(WORKFLOW_STATUS_BADGE_STYLES[status]).toBeTruthy();
      expect(WORKFLOW_STATUS_BADGE_STYLES[status]).not.toMatch(HEX_COLOR_RE);
    }
  });

  it('maps every UserRole and callout banner to CSS-variable-backed classes without raw hexes', () => {
    for (const role of ['residents', 'moderators', 'analysts'] as const) {
      expect(ROLE_BADGE_STYLES[role]).toBeTruthy();
      expect(ROLE_BADGE_STYLES[role]).not.toMatch(HEX_COLOR_RE);
    }

    for (const value of Object.values(CALLOUT_BANNER_STYLES)) {
      expect(value).toBeTruthy();
      expect(value).not.toMatch(HEX_COLOR_RE);
    }
  });

  it('distinguishes severity levels 1-3, 4, and 5 using token-backed styles', () => {
    const low = getSeverityBadgeClass(2);
    const high = getSeverityBadgeClass(4);
    const critical = getSeverityBadgeClass(5);

    expect(low).toContain('bg-muted');
    expect(high).toContain('civic-orange');
    expect(critical).toContain('text-destructive');
    expect(low).not.toMatch(HEX_COLOR_RE);
    expect(high).not.toMatch(HEX_COLOR_RE);
    expect(critical).not.toMatch(HEX_COLOR_RE);
  });

  it('centralizes Recharts colors and tooltip styles using CSS variables', () => {
    for (const value of Object.values(CIVIC_CHART_COLORS)) {
      expect(value).toMatch(/^var\(--/);
      expect(value).not.toMatch(HEX_COLOR_RE);
    }

    for (const bucket of ['lt24h', 'd1_3', 'd3_7', 'gt7d'] as const) {
      expect(CIVIC_SLA_BUCKET_COLORS[bucket]).toMatch(/^var\(--/);
    }

    expect(CIVIC_CHART_TOOLTIP_STYLE.borderRadius).toBe('12px');
    expect(CIVIC_CHART_TOOLTIP_STYLE.fontSize).toBe('14px');
    expect(String(CIVIC_CHART_TOOLTIP_STYLE.color)).not.toMatch(HEX_COLOR_RE);
  });
});
