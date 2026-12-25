'use client';

import {
  CheckCircle2Icon,
  LayersIcon,
  MapPinIcon,
  PlusIcon,
  SplitIcon,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import type { DuplicateCandidatePreview } from '@/core/domain/duplicate-detection';
import type { Dictionary } from '@/lib/i18n/dictionaries';
import { useI18n } from '@/lib/i18n/I18nProvider';
import { cn } from '@/lib/utils';

export interface DuplicateCandidatesCardProps {
  routingBand: 'auto_link' | 'confirm_prompt';
  candidates: readonly DuplicateCandidatePreview[];
  selectedSeparate: boolean;
  isSubmitting: boolean;
  onConfirmAttach: (canonicalIssueId: string) => void;
  onSubmitSeparate: () => void;
}

const DEVANAGARI_REGEX = /[\u0900-\u097F]/;
const SAFE_SEED_PREVIEW_REGEX = /^\/seed-evidence\/[a-zA-Z0-9_-]+\.svg$/;

function formatFactorChip(rawFactor: string, t: Dictionary): string {
  if (rawFactor === 'same_category') {
    return t.reportWizard.dupFactorSameCategory;
  }
  if (rawFactor === 'geo_category_fallback') {
    return t.reportWizard.dupFactorGeoFallback;
  }
  if (rawFactor === 'recently_resolved') {
    return t.statuses.resolved;
  }

  const distanceColonMatch = /^distance:(\d+)$/.exec(rawFactor);
  if (distanceColonMatch) {
    return t.reportWizard.dupDistanceTemplate.replace(
      '{meters}',
      distanceColonMatch[1],
    );
  }

  const distanceMeterMatch = /^(\d+)\s*m$/i.exec(rawFactor);
  if (distanceMeterMatch) {
    return t.reportWizard.dupDistanceTemplate.replace(
      '{meters}',
      distanceMeterMatch[1],
    );
  }

  const textColonMatch = /^text_match:(\d+)$/.exec(rawFactor);
  if (textColonMatch) {
    return t.reportWizard.dupFactorTextMatchTemplate.replace(
      '{percent}',
      textColonMatch[1],
    );
  }

  const textPercentMatch = /^(\d+)%\s*text match$/i.exec(rawFactor);
  if (textPercentMatch) {
    return t.reportWizard.dupFactorTextMatchTemplate.replace(
      '{percent}',
      textPercentMatch[1],
    );
  }

  return rawFactor;
}

function getSafePreviewSrc(path: string | null): string | null {
  if (!path) {
    return null;
  }
  return SAFE_SEED_PREVIEW_REGEX.test(path) ? path : null;
}

export function DuplicateCandidatesCard({
  routingBand,
  candidates,
  selectedSeparate,
  isSubmitting,
  onConfirmAttach,
  onSubmitSeparate,
}: DuplicateCandidatesCardProps) {
  const { locale, t } = useI18n();
  const isAutoLink = routingBand === 'auto_link';
  const displayedCandidates = isAutoLink ? candidates.slice(0, 1) : candidates;

  return (
    <Card
      className={cn(
        'min-w-0 max-w-full border shadow-[var(--shadow-card)]',
        isAutoLink
          ? 'border-mint-border bg-mint'
          : 'border-[var(--civic-orange-border)] bg-[var(--civic-orange-surface)]',
      )}
    >
      <CardHeader className="space-y-2 px-6 pt-2">
        <div className="flex min-w-0 items-start gap-3">
          <div
            className={cn(
              'flex size-10 shrink-0 items-center justify-center rounded-full border bg-card',
              isAutoLink
                ? 'border-mint-border text-mint-ink'
                : 'border-[var(--civic-orange-border)] text-[var(--civic-orange)]',
            )}
          >
            {isAutoLink ? (
              <CheckCircle2Icon aria-hidden="true" className="size-5" />
            ) : (
              <LayersIcon aria-hidden="true" className="size-5" />
            )}
          </div>
          <div className="min-w-0 space-y-1">
            <CardTitle
              lang={locale === 'hi' ? 'hi' : undefined}
              className="font-display text-[24px] leading-[1.5] font-semibold text-foreground break-words [overflow-wrap:anywhere]"
            >
              {isAutoLink
                ? t.reportWizard.dupAutoLinkNoticeTitle
                : t.reportWizard.dupPromptHeading}
            </CardTitle>
            <p
              lang={locale === 'hi' ? 'hi' : undefined}
              className="text-[16px] leading-[1.6] font-normal text-foreground/85 break-words [overflow-wrap:anywhere]"
            >
              {isAutoLink
                ? t.reportWizard.dupAutoLinkNoticeBody
                : t.reportWizard.dupPromptSubheading}
            </p>
          </div>
        </div>
      </CardHeader>

      <CardContent className="space-y-4 px-6 pb-2">
        <div
          data-lenis-prevent
          className="grid min-w-0 max-w-full grid-cols-[repeat(auto-fit,minmax(min(100%,260px),1fr))] gap-4"
        >
          {displayedCandidates.map((candidate) => {
            const safePreviewSrc = getSafePreviewSrc(candidate.previewAssetPath);
            const statusKey =
              candidate.workflowStatus === 'merged' ||
              candidate.workflowStatus === 'rejected'
                ? 'reported'
                : candidate.workflowStatus;
            const titleHasDevanagari = DEVANAGARI_REGEX.test(candidate.title);
            const distanceMeters = Math.round(
              Math.max(0, candidate.geoDistanceMeters),
            );
            const matchPercent = Math.round(candidate.combinedScore * 100);

            return (
              <article
                key={candidate.canonicalIssueId}
                className={cn(
                  'flex min-w-0 max-w-full flex-col justify-between gap-4 rounded-2xl border bg-card p-4 transition-opacity',
                  isAutoLink
                    ? 'border-mint-border'
                    : 'border-[var(--civic-orange-border)]',
                  selectedSeparate && 'opacity-75',
                )}
              >
                <div className="min-w-0 space-y-3">
                  <div className="flex min-w-0 items-start gap-3">
                    {safePreviewSrc ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={safePreviewSrc}
                        alt={candidate.title}
                        className="size-16 shrink-0 rounded-xl border border-border bg-muted/30 object-cover"
                      />
                    ) : (
                      <div className="flex size-16 shrink-0 items-center justify-center rounded-xl border border-mint-border bg-mint text-mint-ink">
                        <MapPinIcon aria-hidden="true" className="size-6" />
                      </div>
                    )}

                    <div className="min-w-0 flex-1 space-y-1">
                      <h3
                        lang={titleHasDevanagari ? 'hi' : undefined}
                        className="text-[16px] leading-[1.5] font-semibold text-foreground break-words [overflow-wrap:anywhere]"
                      >
                        {candidate.title}
                      </h3>
                      <p className="text-[14px] leading-[1.5] font-normal text-muted-foreground tabular-nums break-words [overflow-wrap:anywhere]">
                        {candidate.publicKey} ·{' '}
                        {t.reportWizard.dupDistanceTemplate.replace(
                          '{meters}',
                          String(distanceMeters),
                        )}{' '}
                        ·{' '}
                        {t.reportWizard.dupMatchScoreTemplate.replace(
                          '{percent}',
                          String(matchPercent),
                        )}
                      </p>
                    </div>
                  </div>

                  <div className="flex min-w-0 flex-wrap gap-2">
                    <Badge className="min-h-7 rounded-full border border-border bg-muted px-3 py-1 text-[14px] leading-[1.5] font-semibold text-foreground">
                      {t.categories[candidate.category]}
                    </Badge>
                    <Badge
                      className={cn(
                        'min-h-7 rounded-full border px-3 py-1 text-[14px] leading-[1.5] font-semibold',
                        statusKey === 'resolved'
                          ? 'border-mint-border bg-mint text-mint-ink'
                          : statusKey === 'reopened'
                            ? 'border-[var(--civic-orange-border)] bg-[var(--civic-orange-surface)] text-[var(--civic-orange)]'
                            : statusKey === 'needs_review'
                              ? 'border-[var(--status-review-bg)] bg-[var(--status-review-bg)] text-[var(--status-review-ink)]'
                              : 'border-border bg-card text-foreground',
                      )}
                    >
                      {t.statuses[statusKey]}
                    </Badge>
                  </div>

                  {candidate.factors.length > 0 && (
                    <div className="flex min-w-0 flex-wrap gap-1.5">
                      {candidate.factors.map((factor, idx) => (
                        <span
                          key={`${candidate.canonicalIssueId}-factor-${idx}`}
                          className="inline-flex min-h-7 items-center rounded-full border border-mint-border bg-mint px-2.5 py-0.5 text-[14px] leading-[1.5] font-normal text-mint-ink tabular-nums break-words [overflow-wrap:anywhere]"
                        >
                          {formatFactorChip(factor, t)}
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                {!isAutoLink && (
                  <Button
                    type="button"
                    disabled={isSubmitting}
                    onClick={() => onConfirmAttach(candidate.canonicalIssueId)}
                    className="min-h-12 w-full rounded-xl bg-primary px-4 text-[14px] leading-[1.5] font-semibold text-primary-foreground hover:bg-primary-hover"
                  >
                    <PlusIcon aria-hidden="true" className="size-4 shrink-0" />
                    <span className="min-w-0 break-words [overflow-wrap:anywhere]">
                      {t.reportWizard.dupConfirmAttachCta}
                    </span>
                  </Button>
                )}
              </article>
            );
          })}
        </div>

        <div className="flex min-w-0 flex-wrap items-center justify-between gap-3 pt-1">
          <Button
            type="button"
            variant="outline"
            disabled={isSubmitting}
            aria-pressed={selectedSeparate}
            onClick={onSubmitSeparate}
            className={cn(
              'min-h-12 rounded-xl bg-card px-5 text-[14px] leading-[1.5] font-semibold text-foreground',
              selectedSeparate && 'border-primary ring-2 ring-primary/20',
            )}
          >
            <SplitIcon aria-hidden="true" className="size-4 shrink-0" />
            <span className="min-w-0 break-words [overflow-wrap:anywhere]">
              {t.reportWizard.dupSubmitSeparateCta}
            </span>
          </Button>

          {selectedSeparate && (
            <span
              role="status"
              lang={locale === 'hi' ? 'hi' : undefined}
              className="inline-flex min-h-8 items-center rounded-full border border-mint-border bg-card px-3 py-1 text-[14px] leading-[1.5] font-semibold text-mint-ink break-words [overflow-wrap:anywhere]"
            >
              {t.reportWizard.submitCta}
            </span>
          )}
        </div>
      </CardContent>
    </Card>
  );
}