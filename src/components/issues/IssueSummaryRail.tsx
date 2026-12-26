'use client';

import Link from 'next/link';
import { useMemo, useState } from 'react';
import {
  Building2Icon,
  CameraIcon,
  ClockIcon,
  MapPinIcon,
} from 'lucide-react';

import { ConfirmFollowButton } from '@/components/issues/ConfirmFollowButton';
import {
  isSafePublicAssetPath,
  ResolutionProofCard,
} from '@/components/issues/ResolutionProofCard';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import type {
  ConfirmIssueResponse,
  IssueViewerState,
} from '@/core/domain/issue-timeline';
import {
  formatSlaWindow,
  getJurisdictionRoutingHint,
} from '@/core/domain/jurisdictions';
import type { PublicIssueDTO, WorkflowStatus } from '@/core/domain/public-dto';
import { WORKFLOW_STATUS_BADGE_STYLES } from '@/lib/civic-styles';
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

export function IssueSummaryRail({
  issue,
  viewerState,
  resolvedMeta,
  onConfirmSuccess,
  onOpenReopen,
}: IssueSummaryRailProps) {
  const { locale, t, formatNumber } = useI18n();
  const [previewPhoto, setPreviewPhoto] = useState<{
    src: string;
    alt: string;
  } | null>(null);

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

  const publicPhotos = useMemo(() => {
    const seen = new Set<string>();
    const list: Array<{ id: string; src: string; alt: string }> = [];
    for (const item of issue.evidenceItems) {
      if (isSafePublicAssetPath(item.publicAssetPath) && !seen.has(item.publicAssetPath)) {
        seen.add(item.publicAssetPath);
        list.push({
          id: item.id,
          src: item.publicAssetPath,
          alt: item.normalizedTextEn ?? item.originalText ?? issue.title,
        });
      }
    }
    return list;
  }, [issue.evidenceItems, issue.title]);

  const displayedThumbs = publicPhotos.slice(0, 3);
  const overflowCount = Math.max(0, publicPhotos.length - 3);

  return (
    <aside className="min-w-0 max-w-full space-y-5 lg:sticky lg:top-20">
      {/* 1. Evidence (N) Thumbnail Strip Gallery Card */}
      <section
        data-testid="issue-evidence-gallery"
        aria-labelledby="evidence-gallery-heading"
        className="rounded-2xl border border-border bg-card p-5 shadow-[var(--shadow-card)] space-y-3.5"
      >
        <div className="flex items-center justify-between gap-2">
          <h2
            id="evidence-gallery-heading"
            lang={locale === 'hi' ? 'hi' : undefined}
            className="font-display text-[18px] leading-[1.35] font-semibold text-foreground"
          >
            {t.issueTimeline.evidenceGalleryHeadingTemplate.replace(
              '{count}',
              formatNumber(issue.evidenceCount),
            )}
          </h2>
          <CameraIcon aria-hidden="true" className="size-4 text-muted-foreground" />
        </div>

        {displayedThumbs.length > 0 ? (
          <div className="grid grid-cols-3 gap-2">
            {displayedThumbs.map((photo, idx) => {
              const showOverflow = idx === 2 && overflowCount > 0;
              return (
                <button
                  key={photo.id}
                  type="button"
                  onClick={() =>
                    setPreviewPhoto({ src: photo.src, alt: photo.alt })
                  }
                  aria-label={`${t.issueTimeline.photoPreviewTitle}: ${photo.alt}`}
                  className="group relative aspect-[16/10] w-full overflow-hidden rounded-xl border border-border bg-muted/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={photo.src}
                    alt={photo.alt}
                    className="h-full w-full object-cover transition-transform duration-200 motion-safe:group-hover:scale-105"
                  />
                  {showOverflow && (
                    <span className="absolute inset-0 flex items-center justify-center bg-foreground/60 text-[16px] leading-none font-semibold text-card tabular-nums backdrop-blur-[2px]">
                      +{formatNumber(overflowCount)}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        ) : (
          <p className="rounded-xl border border-dashed border-border bg-muted/25 px-3.5 py-3 text-[14px] leading-[1.5] text-muted-foreground">
            {t.issueTimeline.noPublicPhotosNote}
          </p>
        )}
      </section>

      {/* 2. Issue Details Key-Value Card + Distinct Metric Tiles + Actions */}
      <div
        data-testid="issue-details-card"
        className="min-w-0 max-w-full space-y-5 rounded-2xl border border-border bg-card p-5 shadow-[var(--shadow-card)] sm:p-6"
      >
        <div className="min-w-0 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2
              lang={locale === 'hi' ? 'hi' : undefined}
              className="font-display text-[18px] leading-[1.35] font-semibold text-foreground"
            >
              {t.issueTimeline.issueDetailsHeading}
            </h2>
            <Badge
              lang={locale === 'hi' ? 'hi' : undefined}
              className="min-h-6 rounded-full border border-border bg-muted/60 px-2.5 py-0.5 text-[14px] leading-[1.4] font-semibold text-foreground"
            >
              {issue.open311Status === 'open'
                ? t.issueTimeline.open311Open
                : t.issueTimeline.open311Closed}
            </Badge>
          </div>

          <div className="flex min-w-0 flex-wrap items-center gap-2">
            <Badge
              lang={locale === 'hi' ? 'hi' : undefined}
              className={`min-h-7 max-w-full rounded-full border px-3 py-1 text-[14px] leading-[1.4] font-semibold whitespace-normal break-words [overflow-wrap:anywhere] ${WORKFLOW_STATUS_BADGE_STYLES[issue.workflowStatus]}`}
            >
              {workflowLabelMap[issue.workflowStatus]}
            </Badge>
            <Badge
              lang={locale === 'hi' ? 'hi' : undefined}
              className="min-h-7 max-w-full rounded-full border border-border bg-card px-3 py-1 text-[14px] leading-[1.4] font-semibold text-foreground whitespace-normal break-words [overflow-wrap:anywhere]"
            >
              {categoryLabel}
            </Badge>
            <Badge
              lang={locale === 'hi' ? 'hi' : undefined}
              className={`min-h-7 max-w-full rounded-full border px-3 py-1 text-[14px] leading-[1.4] font-semibold tabular-nums whitespace-normal break-words [overflow-wrap:anywhere] ${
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
        </div>

        {/* Distinct 2x2 KPI tile grid (preserving exact test DOM contract) */}
        <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,130px),1fr))] gap-2.5 tabular-nums">
          <div className="min-w-0 rounded-xl border border-[var(--mint-border)] bg-[var(--mint)] p-3">
            <p
              lang={locale === 'hi' ? 'hi' : undefined}
              className="text-[14px] leading-[1.4] font-semibold text-[var(--mint-ink)] break-words [overflow-wrap:anywhere]"
            >
              {t.issueTimeline.evidenceCountLabel}
            </p>
            <p className="mt-0.5 font-display text-[24px] leading-[1.2] font-semibold text-foreground tabular-nums">
              {issue.evidenceCount}
            </p>
          </div>

          <div className="min-w-0 rounded-xl border border-border bg-background/60 p-3">
            <p
              lang={locale === 'hi' ? 'hi' : undefined}
              className="text-[14px] leading-[1.4] font-semibold text-muted-foreground break-words [overflow-wrap:anywhere]"
            >
              {t.issueTimeline.confirmCountLabel}
            </p>
            <p className="mt-0.5 font-display text-[24px] leading-[1.2] font-semibold text-foreground tabular-nums">
              {issue.confirmCount}
            </p>
          </div>

          <div className="min-w-0 rounded-xl border border-border bg-muted/40 p-3">
            <p
              lang={locale === 'hi' ? 'hi' : undefined}
              className="text-[14px] leading-[1.4] font-semibold text-muted-foreground break-words [overflow-wrap:anywhere]"
            >
              {t.issueTimeline.uniqueReportersLabel}
            </p>
            <p className="mt-0.5 font-display text-[24px] leading-[1.2] font-semibold text-foreground tabular-nums">
              {issue.uniqueReporters}
            </p>
          </div>

          <div className="min-w-0 rounded-xl border border-border bg-muted/40 p-3">
            <p
              lang={locale === 'hi' ? 'hi' : undefined}
              className="text-[14px] leading-[1.4] font-semibold text-muted-foreground break-words [overflow-wrap:anywhere]"
            >
              {t.issueTimeline.priorityIndexLabel}
            </p>
            <p className="mt-0.5 font-display text-[24px] leading-[1.2] font-semibold text-foreground tabular-nums">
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

        {/* Hairline Key-Value Routing Summary */}
        <dl className="divide-y divide-border/70 border-t border-border/80 text-[14px] leading-[1.5]">
          <div className="flex items-start justify-between gap-3 py-2.5">
            <dt className="inline-flex shrink-0 items-center gap-1.5 font-semibold text-muted-foreground">
              <MapPinIcon aria-hidden="true" className="size-4 text-foreground/75" />
              <span>{locale === 'hi' ? 'स्थान' : 'Location'}</span>
            </dt>
            <dd
              lang={
                hasDevanagari(`${issue.areaLabel} ${issue.wardZone}`)
                  ? 'hi'
                  : undefined
              }
              className="min-w-0 text-right font-semibold text-foreground break-words [overflow-wrap:anywhere]"
            >
              {issue.areaLabel} · {issue.wardZone}
            </dd>
          </div>

          <div className="space-y-1 py-2.5">
            <div className="flex items-start justify-between gap-3">
              <dt className="inline-flex shrink-0 items-center gap-1.5 font-semibold text-muted-foreground">
                <Building2Icon aria-hidden="true" className="size-4 text-foreground/75" />
                <span lang={locale === 'hi' ? 'hi' : undefined}>
                  {t.issueTimeline.advisoryRoutingLabel}
                </span>
              </dt>
              <dd className="min-w-0 text-right font-semibold text-foreground">
                {routingHint.code} — {agencyName}
              </dd>
            </div>
            <p
              lang={locale === 'hi' ? 'hi' : undefined}
              className="text-right text-[14px] leading-[1.45] font-normal text-muted-foreground break-words [overflow-wrap:anywhere]"
            >
              {agencyScope}
            </p>
          </div>

          <div className="flex items-center justify-between gap-3 py-2.5">
            <dt className="inline-flex shrink-0 items-center gap-1.5 font-semibold text-muted-foreground">
              <ClockIcon aria-hidden="true" className="size-4 text-[var(--status-progress-ink)]" />
              <span>{locale === 'hi' ? 'SLA लक्ष्य' : 'SLA'}</span>
            </dt>
            <dd className="font-semibold tabular-nums text-[var(--status-progress-ink)]">
              {t.issueTimeline.targetSlaTemplate.replace('{window}', slaLabel)}
            </dd>
          </div>

          <div className="flex items-center justify-between gap-3 py-2.5">
            <dt className="font-semibold text-muted-foreground">
              {t.issueTimeline.updatedIstLabel}
            </dt>
            <dd className="text-right font-normal tabular-nums text-muted-foreground">
              {formatIstDateTime(issue.updatedAtIso)}
            </dd>
          </div>
        </dl>

        <Button
          asChild
          variant="outline"
          className="min-h-11 w-full rounded-xl border-border bg-card px-4 text-[14px] leading-[1.5] font-semibold text-foreground hover:bg-muted whitespace-normal break-words [overflow-wrap:anywhere]"
        >
          <Link
            href={`/map?focus=${encodeURIComponent(issue.id)}`}
            lang={locale === 'hi' ? 'hi' : undefined}
          >
            <MapPinIcon aria-hidden="true" className="size-4 shrink-0" />
            <span>{t.issueTimeline.viewOnMapCta}</span>
          </Link>
        </Button>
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

      {/* Floating Photo Preview Dialog (uses shared rounded floating Dialog) */}
      <Dialog
        open={previewPhoto !== null}
        onOpenChange={(open) => {
          if (!open) setPreviewPhoto(null);
        }}
      >
        <DialogContent className="sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle className="font-display text-[20px] font-semibold text-foreground">
              {t.issueTimeline.photoPreviewTitle}
            </DialogTitle>
            <DialogDescription className="text-[14px] text-muted-foreground break-words">
              {previewPhoto?.alt}
            </DialogDescription>
          </DialogHeader>
          {previewPhoto && (
            <div className="aspect-[16/10] w-full overflow-hidden rounded-xl border border-border bg-muted/30">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={previewPhoto.src}
                alt={previewPhoto.alt}
                className="h-full w-full object-contain"
              />
            </div>
          )}
        </DialogContent>
      </Dialog>
    </aside>
  );
}
