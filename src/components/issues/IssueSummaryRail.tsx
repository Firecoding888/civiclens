'use client';

import Link from 'next/link';
import {
  Building2Icon,
  ClockIcon,
  MapPinIcon,
} from 'lucide-react';

import { ConfirmFollowButton } from '@/components/issues/ConfirmFollowButton';
import { ResolutionProofCard } from '@/components/issues/ResolutionProofCard';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import type {
  ConfirmIssueResponse,
  IssueViewerState,
} from '@/core/domain/issue-timeline';
import {
  formatSlaWindow,
  getJurisdictionRoutingHint,
} from '@/core/domain/jurisdictions';
import type { PublicIssueDTO, WorkflowStatus } from '@/core/domain/public-dto';
import { formatIstDateTime, hasDevanagari } from '@/lib/format-ist';
import { useI18n } from '@/lib/i18n/I18nProvider';

export interface ResolvedProofMeta {
  resolvedAtIso: string | null;
  resolvedActorLabel: string | null;
  proofAssetPath: string | null;
  hasPrivatePhotoAttached: boolean;
}

export interface IssueSummaryRailProps {
  issue: PublicIssueDTO;
  viewerState: IssueViewerState;
  resolvedMeta: ResolvedProofMeta;
  onConfirmSuccess: (res: ConfirmIssueResponse) => void;
  onOpenReopen: () => void;
}

function getWorkflowBadgeClass(status: WorkflowStatus): string {
  switch (status) {
    case 'resolved':
      return 'border-[var(--mint-border)] bg-[var(--mint)] text-[var(--mint-ink)]';
    case 'in_progress':
      return 'border-[var(--status-progress-ink)]/20 bg-[var(--status-progress-bg)] text-[var(--status-progress-ink)]';
    case 'needs_review':
      return 'border-[var(--status-review-ink)]/25 bg-[var(--status-review-bg)] text-[var(--status-review-ink)]';
    case 'reopened':
      return 'border-[var(--civic-orange-border)] bg-[var(--civic-orange-surface)] text-[var(--civic-orange)]';
    default:
      return 'border-border bg-[var(--status-neutral-bg)] text-[var(--status-neutral-ink)]';
  }
}

export function IssueSummaryRail({
  issue,
  viewerState,
  resolvedMeta,
  onConfirmSuccess,
  onOpenReopen,
}: IssueSummaryRailProps) {
  const { locale, t } = useI18n();
  const routingHint = getJurisdictionRoutingHint(issue.jurisdiction);
  const slaLabel = formatSlaWindow(routingHint.targetSlaHours, locale);

  const workflowLabelMap: Record<WorkflowStatus, string> = {
    reported: t.statuses.reported,
    in_progress: t.statuses.in_progress,
    needs_review: t.statuses.needs_review,
    reopened: t.statuses.reopened,
    resolved: t.statuses.resolved,
    merged: t.issueTimeline.statusMerged,
    rejected: t.issueTimeline.statusRejected,
  };

  const categoryLabel = t.categories[issue.category];
  const agencyName = locale === 'hi' ? routingHint.nameHi : routingHint.nameEn;
  const agencyScope =
    locale === 'hi' ? routingHint.scopeHi : routingHint.scopeEn;
  const isMerged = issue.workflowStatus === 'merged';

  return (
    <aside className="min-w-0 max-w-full space-y-5 lg:sticky lg:top-20">
      <div className="civic-card min-w-0 max-w-full space-y-5 p-6">
        {/* Identity & status badges */}
        <div className="min-w-0 space-y-3">
          <div className="flex min-w-0 flex-wrap items-center gap-2">
            <Badge className="min-h-7 max-w-full rounded-full border border-border bg-muted px-3 py-1 text-[14px] leading-[1.5] font-semibold text-foreground tabular-nums whitespace-normal break-words [overflow-wrap:anywhere]">
              {issue.id}
            </Badge>
            <Badge
              lang={locale === 'hi' ? 'hi' : undefined}
              className="min-h-7 max-w-full rounded-full border border-border bg-card px-3 py-1 text-[14px] leading-[1.5] font-semibold text-foreground whitespace-normal break-words [overflow-wrap:anywhere]"
            >
              {issue.open311Status === 'open'
                ? t.issueTimeline.open311Open
                : t.issueTimeline.open311Closed}
            </Badge>
          </div>

          <div className="flex min-w-0 flex-wrap items-center gap-2">
            <Badge
              lang={locale === 'hi' ? 'hi' : undefined}
              className={`min-h-7 max-w-full rounded-full border px-3 py-1 text-[14px] leading-[1.5] font-semibold whitespace-normal break-words [overflow-wrap:anywhere] ${getWorkflowBadgeClass(issue.workflowStatus)}`}
            >
              {workflowLabelMap[issue.workflowStatus]}
            </Badge>
            <Badge
              lang={locale === 'hi' ? 'hi' : undefined}
              className="min-h-7 max-w-full rounded-full border border-border bg-card px-3 py-1 text-[14px] leading-[1.5] font-semibold text-foreground whitespace-normal break-words [overflow-wrap:anywhere]"
            >
              {categoryLabel}
            </Badge>
            <Badge
              lang={locale === 'hi' ? 'hi' : undefined}
              className={`min-h-7 max-w-full rounded-full border px-3 py-1 text-[14px] leading-[1.5] font-semibold tabular-nums whitespace-normal break-words [overflow-wrap:anywhere] ${
                issue.severity >= 4
                  ? 'border-[var(--civic-orange-border)] bg-[var(--civic-orange-surface)] text-[var(--civic-orange)]'
                  : 'border-border bg-muted text-foreground'
              }`}
            >
              {t.issueTimeline.severityTemplate.replace(
                '{severity}',
                String(issue.severity),
              )}
            </Badge>
          </div>

          <p
            lang={
              hasDevanagari(`${issue.areaLabel} ${issue.wardZone}`)
                ? 'hi'
                : undefined
            }
            className="flex min-w-0 items-start gap-2 text-[14px] leading-[1.5] font-normal text-muted-foreground break-words [overflow-wrap:anywhere]"
          >
            <MapPinIcon
              aria-hidden="true"
              className="mt-0.5 size-4 shrink-0 text-foreground"
            />
            <span>
              {issue.areaLabel} · {issue.wardZone}
            </span>
          </p>
        </div>

        {/* Distinct 2x2 KPI tile grid */}
        <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,130px),1fr))] gap-3 tabular-nums">
          <div className="min-w-0 rounded-xl border border-[var(--mint-border)] bg-[var(--mint)] p-3.5">
            <p
              lang={locale === 'hi' ? 'hi' : undefined}
              className="text-[14px] leading-[1.5] font-semibold text-[var(--mint-ink)] break-words [overflow-wrap:anywhere]"
            >
              {t.issueTimeline.evidenceCountLabel}
            </p>
            <p className="mt-1 font-display text-[24px] leading-[1.3] font-semibold text-foreground tabular-nums">
              {issue.evidenceCount}
            </p>
          </div>

          <div className="min-w-0 rounded-xl border border-border bg-card p-3.5">
            <p
              lang={locale === 'hi' ? 'hi' : undefined}
              className="text-[14px] leading-[1.5] font-semibold text-muted-foreground break-words [overflow-wrap:anywhere]"
            >
              {t.issueTimeline.confirmCountLabel}
            </p>
            <p className="mt-1 font-display text-[24px] leading-[1.3] font-semibold text-foreground tabular-nums">
              {issue.confirmCount}
            </p>
          </div>

          <div className="min-w-0 rounded-xl border border-border bg-muted/60 p-3.5">
            <p
              lang={locale === 'hi' ? 'hi' : undefined}
              className="text-[14px] leading-[1.5] font-semibold text-muted-foreground break-words [overflow-wrap:anywhere]"
            >
              {t.issueTimeline.uniqueReportersLabel}
            </p>
            <p className="mt-1 font-display text-[24px] leading-[1.3] font-semibold text-foreground tabular-nums">
              {issue.uniqueReporters}
            </p>
          </div>

          <div className="min-w-0 rounded-xl border border-border bg-muted/60 p-3.5">
            <p
              lang={locale === 'hi' ? 'hi' : undefined}
              className="text-[14px] leading-[1.5] font-semibold text-muted-foreground break-words [overflow-wrap:anywhere]"
            >
              {t.issueTimeline.priorityIndexLabel}
            </p>
            <p className="mt-1 font-display text-[24px] leading-[1.3] font-semibold text-foreground tabular-nums">
              {Number.isInteger(issue.priorityIndex)
                ? issue.priorityIndex
                : issue.priorityIndex.toFixed(1)}
            </p>
          </div>
        </div>

        {/* Confirm / Follow CTA */}
        <ConfirmFollowButton
          issueId={issue.id}
          isAuthenticated={viewerState.isAuthenticated}
          isConfirmed={viewerState.isConfirmed}
          isDisabledMerged={isMerged}
          onConfirmSuccess={onConfirmSuccess}
        />

        {/* Advisory jurisdiction routing hint */}
        <div className="min-w-0 space-y-2 rounded-xl border border-border bg-muted/40 p-4">
          <div className="flex min-w-0 items-center gap-2 text-foreground">
            <Building2Icon aria-hidden="true" className="size-4 shrink-0" />
            <p
              lang={locale === 'hi' ? 'hi' : undefined}
              className="text-[14px] leading-[1.5] font-semibold break-words [overflow-wrap:anywhere]"
            >
              {t.issueTimeline.advisoryRoutingLabel}
            </p>
          </div>
          <p
            lang={locale === 'hi' ? 'hi' : undefined}
            className="text-[16px] leading-[1.5] font-semibold text-foreground break-words [overflow-wrap:anywhere]"
          >
            {routingHint.code} — {agencyName}
          </p>
          <p
            lang={locale === 'hi' ? 'hi' : undefined}
            className="text-[14px] leading-[1.5] font-normal text-muted-foreground break-words [overflow-wrap:anywhere]"
          >
            {agencyScope}
          </p>
          <p
            lang={locale === 'hi' ? 'hi' : undefined}
            className="inline-flex min-w-0 items-center gap-1.5 text-[14px] leading-[1.5] font-semibold text-[var(--status-progress-ink)] tabular-nums"
          >
            <ClockIcon aria-hidden="true" className="size-4 shrink-0" />
            <span>
              {t.issueTimeline.targetSlaTemplate.replace('{window}', slaLabel)}
            </span>
          </p>
        </div>

        {/* View on Map & Updated IST */}
        <div className="min-w-0 space-y-3 border-t border-border pt-4">
          <Button
            asChild
            variant="outline"
            className="min-h-12 w-full rounded-xl border-border bg-card px-4 text-[14px] leading-[1.5] font-semibold text-foreground hover:bg-muted whitespace-normal break-words [overflow-wrap:anywhere]"
          >
            <Link
              href={`/map?focus=${encodeURIComponent(issue.id)}`}
              lang={locale === 'hi' ? 'hi' : undefined}
            >
              <MapPinIcon aria-hidden="true" className="size-4 shrink-0" />
              <span>{t.issueTimeline.viewOnMapCta}</span>
            </Link>
          </Button>
          <p className="text-[14px] leading-[1.5] font-normal text-muted-foreground tabular-nums break-words [overflow-wrap:anywhere]">
            <span lang={locale === 'hi' ? 'hi' : undefined}>
              {t.issueTimeline.updatedIstLabel}:{' '}
            </span>
            <span>{formatIstDateTime(issue.updatedAtIso)}</span>
          </p>
        </div>
      </div>

      {issue.workflowStatus === 'resolved' ? (
        <ResolutionProofCard
          resolutionNote={issue.resolutionNote}
          resolvedAtIso={resolvedMeta.resolvedAtIso}
          resolvedActorLabel={resolvedMeta.resolvedActorLabel}
          proofAssetPath={resolvedMeta.proofAssetPath}
          hasPrivatePhotoAttached={resolvedMeta.hasPrivatePhotoAttached}
          viewerState={viewerState}
          issueId={issue.id}
          onOpenReopen={onOpenReopen}
        />
      ) : null}
    </aside>
  );
}
