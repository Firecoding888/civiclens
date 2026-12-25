'use client';

import Link from 'next/link';
import {
  CameraIcon,
  CheckCircle2Icon,
  RotateCcwIcon,
} from 'lucide-react';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import type { IssueViewerState } from '@/core/domain/issue-timeline';
import { formatIstDateTime, hasDevanagari } from '@/lib/format-ist';
import { useI18n } from '@/lib/i18n/I18nProvider';

/**
 * Mirrors PublicAssetPathSchema rules client-side so only safe local relative
 * paths are ever assigned to public <img src=...>.
 */
export function isSafePublicAssetPath(
  value: string | null | undefined,
): value is string {
  return (
    typeof value === 'string' &&
    value.length > 0 &&
    value.startsWith('/') &&
    !value.startsWith('//') &&
    !value.includes('\\') &&
    !value.includes('..') &&
    !/^https?:\/\//i.test(value)
  );
}

export interface ResolutionProofCardProps {
  resolutionNote: string | null;
  resolvedAtIso: string | null;
  resolvedActorLabel: string | null;
  proofAssetPath: string | null;
  hasPrivatePhotoAttached: boolean;
  viewerState: IssueViewerState;
  issueId: string;
  onOpenReopen: () => void;
}

export function ResolutionProofCard({
  resolutionNote,
  resolvedAtIso,
  resolvedActorLabel,
  proofAssetPath,
  hasPrivatePhotoAttached,
  viewerState,
  issueId,
  onOpenReopen,
}: ResolutionProofCardProps) {
  const { locale, t } = useI18n();
  const safeAssetPath = isSafePublicAssetPath(proofAssetPath)
    ? proofAssetPath
    : null;
  const noteHasDevanagari = resolutionNote
    ? hasDevanagari(resolutionNote)
    : false;
  const actorHasDevanagari = resolvedActorLabel
    ? hasDevanagari(resolvedActorLabel)
    : false;

  return (
    <section
      aria-labelledby="resolution-proof-heading"
      className="min-w-0 max-w-full space-y-4 rounded-2xl border border-[var(--mint-border)] bg-[var(--mint)] p-5"
    >
      <div className="flex min-w-0 items-center gap-2 text-[var(--mint-ink)]">
        <CheckCircle2Icon aria-hidden="true" className="size-5 shrink-0" />
        <h2
          id="resolution-proof-heading"
          lang={locale === 'hi' ? 'hi' : undefined}
          className="font-display text-[16px] leading-[1.5] font-semibold text-foreground break-words [overflow-wrap:anywhere]"
        >
          {t.issueTimeline.resolutionProofHeading}
        </h2>
      </div>

      {resolutionNote ? (
        <div className="min-w-0 space-y-1">
          <p
            lang={locale === 'hi' ? 'hi' : undefined}
            className="text-[14px] leading-[1.5] font-semibold text-[var(--mint-ink)]"
          >
            {t.issueTimeline.resolutionNoteLabel}
          </p>
          <p
            lang={noteHasDevanagari ? 'hi' : undefined}
            className="text-[16px] leading-[1.5] font-normal text-foreground break-words [overflow-wrap:anywhere]"
          >
            {resolutionNote}
          </p>
        </div>
      ) : null}

      {safeAssetPath ? (
        <div className="aspect-[16/10] min-w-0 w-full overflow-hidden rounded-xl border border-[var(--mint-border)] bg-card">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={safeAssetPath}
            alt={t.issueTimeline.resolutionProofHeading}
            className="h-full w-full object-cover"
          />
        </div>
      ) : hasPrivatePhotoAttached ? (
        <Badge
          lang={locale === 'hi' ? 'hi' : undefined}
          className="min-h-7 max-w-full rounded-full border border-[var(--mint-border)] bg-card px-3 py-1 text-[14px] leading-[1.5] font-semibold text-[var(--mint-ink)] whitespace-normal break-words [overflow-wrap:anywhere]"
        >
          <CameraIcon aria-hidden="true" className="size-4 shrink-0" />
          <span>{t.issueTimeline.photoAttachedBadge}</span>
        </Badge>
      ) : null}

      <dl className="grid grid-cols-1 gap-2 border-t border-[var(--mint-border)] pt-3 text-[14px] leading-[1.5]">
        {resolvedAtIso ? (
          <div className="flex min-w-0 flex-wrap items-baseline justify-between gap-2">
            <dt
              lang={locale === 'hi' ? 'hi' : undefined}
              className="font-semibold text-[var(--mint-ink)]"
            >
              {t.issueTimeline.resolvedAtLabel}
            </dt>
            <dd className="font-normal text-foreground tabular-nums break-words [overflow-wrap:anywhere]">
              {formatIstDateTime(resolvedAtIso)}
            </dd>
          </div>
        ) : null}

        {resolvedActorLabel ? (
          <div className="flex min-w-0 flex-wrap items-baseline justify-between gap-2">
            <dt
              lang={locale === 'hi' ? 'hi' : undefined}
              className="font-semibold text-[var(--mint-ink)]"
            >
              {t.issueTimeline.resolutionVerifiedRoleLabel}
            </dt>
            <dd
              lang={actorHasDevanagari ? 'hi' : undefined}
              className="font-normal text-foreground break-words [overflow-wrap:anywhere]"
            >
              {resolvedActorLabel}
            </dd>
          </div>
        ) : null}
      </dl>

      <div className="pt-1">
        {!viewerState.isAuthenticated ? (
          <Button
            asChild
            variant="outline"
            className="min-h-12 w-full rounded-xl border-[var(--civic-orange-border)] bg-card px-4 py-2.5 text-[14px] leading-[1.5] font-semibold text-[var(--civic-orange)] hover:bg-[var(--civic-orange-surface)] whitespace-normal break-words [overflow-wrap:anywhere]"
          >
            <Link
              href={`/sign-in?next=${encodeURIComponent(`/issues/${issueId}`)}`}
              lang={locale === 'hi' ? 'hi' : undefined}
            >
              <RotateCcwIcon aria-hidden="true" className="size-4 shrink-0" />
              <span>{t.issueTimeline.reopenSignInPrompt}</span>
            </Link>
          </Button>
        ) : viewerState.canReopen ? (
          <Button
            type="button"
            variant="outline"
            onClick={onOpenReopen}
            lang={locale === 'hi' ? 'hi' : undefined}
            className="min-h-12 w-full rounded-xl border-[var(--civic-orange-border)] bg-[var(--civic-orange-surface)] px-4 py-2.5 text-[14px] leading-[1.5] font-semibold text-[var(--civic-orange)] hover:bg-[color-mix(in_oklch,var(--civic-orange-surface),var(--civic-orange)_8%)] whitespace-normal break-words [overflow-wrap:anywhere]"
          >
            <RotateCcwIcon aria-hidden="true" className="size-4 shrink-0" />
            <span>{t.issueTimeline.reopenButtonCta}</span>
          </Button>
        ) : (
          <p
            lang={locale === 'hi' ? 'hi' : undefined}
            className="text-[14px] leading-[1.5] font-normal text-muted-foreground break-words [overflow-wrap:anywhere]"
          >
            {t.issueTimeline.reopenForbiddenNotice}
          </p>
        )}
      </div>
    </section>
  );
}
