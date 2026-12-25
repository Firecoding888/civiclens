'use client';

import { useState } from 'react';
import {
  CameraIcon,
  FileTextIcon,
  GitMergeIcon,
  MicIcon,
  RotateCcwIcon,
  ShieldCheckIcon,
  SparklesIcon,
} from 'lucide-react';

import { isSafePublicAssetPath } from '@/components/issues/ResolutionProofCard';
import { AiProvenancePopover } from '@/components/report/AiProvenancePopover';
import { Badge } from '@/components/ui/badge';
import {
  classifyTimelineBucket,
  isReopenedTimelineEvent,
} from '@/core/domain/issue-timeline';
import type {
  PublicEvidenceDTO,
  PublicTimelineEventDTO,
} from '@/core/domain/public-dto';
import { formatIstDateTime, hasDevanagari } from '@/lib/format-ist';
import { useI18n } from '@/lib/i18n/I18nProvider';

export interface TimelineEventCardProps {
  event: PublicTimelineEventDTO;
  evidence?: PublicEvidenceDTO;
  defaultLocale: 'en' | 'hi';
}

function getLanguageBadgeLabel(lang: 'en' | 'hi' | 'hinglish'): string {
  if (lang === 'hi') return 'हिं · HI';
  if (lang === 'hinglish') return 'Hinglish';
  return 'EN';
}

function formatReadableStatus(value: string): string {
  return value
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (char) => char.toUpperCase());
}

export function TimelineEventCard({
  event,
  evidence,
  defaultLocale,
}: TimelineEventCardProps) {
  const { locale, t } = useI18n();
  const [textView, setTextView] = useState<'original' | 'en'>(() =>
    defaultLocale === 'hi' ? 'original' : 'en',
  );

  const isReopened = isReopenedTimelineEvent(event);
  const bucket = classifyTimelineBucket(event.eventType);
  const mediaType = evidence?.mediaType ?? event.mediaType ?? null;
  const rawAssetPath = evidence?.publicAssetPath ?? event.publicAssetPath ?? null;
  const safeAssetPath = isSafePublicAssetPath(rawAssetPath)
    ? rawAssetPath
    : null;
  const hasPrivatePhoto = mediaType === 'photo' && safeAssetPath === null;

  const originalText = event.originalText ?? evidence?.originalText ?? null;
  const normalizedTextEn =
    event.normalizedTextEn ?? evidence?.normalizedTextEn ?? null;
  const lang = event.language ?? evidence?.language ?? null;
  const transcriptText = evidence?.transcriptText ?? null;

  const hasMultilingualDiff = Boolean(
    originalText &&
      normalizedTextEn &&
      originalText.trim() !== normalizedTextEn.trim(),
  );

  const bucketLabel =
    bucket === 'evidence'
      ? t.issueTimeline.filterEvidence
      : bucket === 'ai'
        ? t.issueTimeline.aiDecisionLabel
        : t.issueTimeline.filterAccountability;

  const renderIcon = () => {
    const iconClass = 'size-4 shrink-0';
    if (isReopened) {
      return <RotateCcwIcon aria-hidden="true" className={iconClass} />;
    }
    if (bucket === 'ai') {
      return <SparklesIcon aria-hidden="true" className={iconClass} />;
    }
    if (bucket === 'evidence') {
      if (mediaType === 'photo') {
        return <CameraIcon aria-hidden="true" className={iconClass} />;
      }
      if (mediaType === 'audio') {
        return <MicIcon aria-hidden="true" className={iconClass} />;
      }
      return <FileTextIcon aria-hidden="true" className={iconClass} />;
    }
    if (event.eventType.includes('merge')) {
      return <GitMergeIcon aria-hidden="true" className={iconClass} />;
    }
    return <ShieldCheckIcon aria-hidden="true" className={iconClass} />;
  };

  const iconContainerClass = isReopened
    ? 'border-[var(--civic-orange-border)] bg-[var(--civic-orange-surface)] text-[var(--civic-orange)]'
    : bucket === 'ai'
      ? 'border-[var(--status-progress-ink)]/20 bg-[var(--status-progress-bg)] text-[var(--status-progress-ink)]'
      : bucket === 'evidence'
        ? 'border-[var(--mint-border)] bg-[var(--mint)] text-[var(--mint-ink)]'
        : 'border-border bg-muted text-foreground';

  const originalIsDevanagari = Boolean(
    originalText && (lang === 'hi' || hasDevanagari(originalText)),
  );
  const summaryIsDevanagari = hasDevanagari(event.summary);
  const actorIsDevanagari = hasDevanagari(event.actorLabel);
  const statusNotesIsDevanagari = Boolean(
    event.statusNotes && hasDevanagari(event.statusNotes),
  );
  const transcriptIsDevanagari = Boolean(
    transcriptText && (lang === 'hi' || hasDevanagari(transcriptText)),
  );

  return (
    <article
      className={`relative min-w-0 max-w-full rounded-2xl border p-5 transition-shadow ${
        isReopened
          ? 'border-[var(--civic-orange-border)] bg-[var(--civic-orange-surface)] shadow-[var(--shadow-card)]'
          : 'border-border bg-card shadow-[var(--shadow-card)]'
      }`}
    >
      {/* Header row */}
      <div className="flex min-w-0 flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 items-start gap-3">
          <span
            className={`mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-full border ${iconContainerClass}`}
          >
            {renderIcon()}
          </span>
          <div className="min-w-0 space-y-1">
            <div className="flex min-w-0 flex-wrap items-center gap-2">
              <span
                lang={actorIsDevanagari ? 'hi' : undefined}
                className="text-[14px] leading-[1.5] font-semibold text-foreground break-words [overflow-wrap:anywhere]"
              >
                {event.actorLabel}
              </span>
              <Badge
                lang={locale === 'hi' ? 'hi' : undefined}
                className={`min-h-6 max-w-full rounded-full border px-2.5 py-0.5 text-[14px] leading-[1.5] font-semibold whitespace-normal break-words [overflow-wrap:anywhere] ${
                  isReopened
                    ? 'border-[var(--civic-orange-border)] bg-card text-[var(--civic-orange)]'
                    : 'border-border bg-muted text-muted-foreground'
                }`}
              >
                {isReopened
                  ? t.issueTimeline.reopenedHighlightBadge
                  : bucketLabel}
              </Badge>
              {lang ? (
                <Badge
                  lang={lang === 'hi' ? 'hi' : undefined}
                  className="min-h-6 max-w-full rounded-full border border-border bg-card px-2.5 py-0.5 text-[14px] leading-[1.5] font-semibold text-foreground whitespace-normal"
                >
                  {getLanguageBadgeLabel(lang)}
                </Badge>
              ) : null}
            </div>
            <time
              dateTime={event.createdAtIso}
              className="block text-[14px] leading-[1.5] font-normal text-muted-foreground tabular-nums"
            >
              {formatIstDateTime(event.createdAtIso)}
            </time>
          </div>
        </div>

        {event.statusFrom && event.statusTo ? (
          <Badge
            className={`min-h-7 max-w-full rounded-full border px-3 py-1 text-[14px] leading-[1.5] font-semibold whitespace-normal break-words [overflow-wrap:anywhere] ${
              isReopened
                ? 'border-[var(--civic-orange-border)] bg-card text-[var(--civic-orange)]'
                : event.statusTo === 'resolved'
                  ? 'border-[var(--mint-border)] bg-[var(--mint)] text-[var(--mint-ink)]'
                  : 'border-border bg-muted text-foreground'
            }`}
          >
            {t.issueTimeline.statusTransitionTemplate
              .replace('{from}', formatReadableStatus(event.statusFrom))
              .replace('{to}', formatReadableStatus(event.statusTo))}
          </Badge>
        ) : null}
      </div>

      {/* Summary text */}
      <p
        lang={summaryIsDevanagari ? 'hi' : undefined}
        className="mt-3 text-[16px] leading-[1.5] font-normal text-foreground break-words [overflow-wrap:anywhere]"
      >
        {event.summary}
      </p>

      {/* Status notes */}
      {event.statusNotes ? (
        <div
          className={`mt-3 min-w-0 rounded-xl border p-3.5 ${
            isReopened
              ? 'border-[var(--civic-orange-border)] bg-card'
              : 'border-border bg-muted/40'
          }`}
        >
          <p
            lang={statusNotesIsDevanagari ? 'hi' : undefined}
            className="text-[14px] leading-[1.5] font-normal text-foreground break-words [overflow-wrap:anywhere]"
          >
            {event.statusNotes}
          </p>
        </div>
      ) : null}

      {/* Multilingual toggle (mobile) & side-by-side comparison (md+) */}
      {hasMultilingualDiff && originalText && normalizedTextEn ? (
        <div className="mt-4 min-w-0 space-y-3">
          {/* Compact mobile pill toggle */}
          <div className="md:hidden">
            <div
              role="group"
              aria-label={t.issueTimeline.sideBySideHint}
              className="grid grid-cols-2 gap-1 rounded-xl border border-border bg-muted p-1"
            >
              <button
                type="button"
                aria-pressed={textView === 'original'}
                lang={locale === 'hi' ? 'hi' : undefined}
                onClick={() => setTextView('original')}
                className={`min-h-12 rounded-lg px-3 py-2 text-[14px] leading-[1.5] font-semibold transition-colors focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none ${
                  textView === 'original'
                    ? 'bg-card text-foreground shadow-[var(--shadow-card)]'
                    : 'text-muted-foreground'
                }`}
              >
                {t.issueTimeline.originalToggleLabel}
              </button>
              <button
                type="button"
                aria-pressed={textView === 'en'}
                lang={locale === 'hi' ? 'hi' : undefined}
                onClick={() => setTextView('en')}
                className={`min-h-12 rounded-lg px-3 py-2 text-[14px] leading-[1.5] font-semibold transition-colors focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none ${
                  textView === 'en'
                    ? 'bg-card text-foreground shadow-[var(--shadow-card)]'
                    : 'text-muted-foreground'
                }`}
              >
                {t.issueTimeline.normalizedToggleLabel}
              </button>
            </div>
            <div className="mt-2 rounded-xl border border-border bg-muted/40 p-3.5">
              {textView === 'original' ? (
                <p
                  lang={originalIsDevanagari ? 'hi' : undefined}
                  className="text-[16px] leading-[1.5] font-normal text-foreground break-words [overflow-wrap:anywhere]"
                >
                  {originalText}
                </p>
              ) : (
                <p className="text-[16px] leading-[1.5] font-normal text-foreground break-words [overflow-wrap:anywhere]">
                  {normalizedTextEn}
                </p>
              )}
            </div>
          </div>

          {/* Side-by-side comparison on wide viewports */}
          <div className="hidden md:grid md:grid-cols-2 md:gap-3">
            <div className="min-w-0 space-y-1 rounded-xl border border-border bg-muted/40 p-3.5">
              <p
                lang={locale === 'hi' ? 'hi' : undefined}
                className="text-[14px] leading-[1.5] font-semibold text-muted-foreground"
              >
                {t.issueTimeline.originalToggleLabel}
              </p>
              <p
                lang={originalIsDevanagari ? 'hi' : undefined}
                className="text-[16px] leading-[1.5] font-normal text-foreground break-words [overflow-wrap:anywhere]"
              >
                {originalText}
              </p>
            </div>
            <div className="min-w-0 space-y-1 rounded-xl border border-[var(--mint-border)] bg-[var(--mint)]/60 p-3.5">
              <p
                lang={locale === 'hi' ? 'hi' : undefined}
                className="text-[14px] leading-[1.5] font-semibold text-[var(--mint-ink)]"
              >
                {t.issueTimeline.normalizedToggleLabel}
              </p>
              <p className="text-[16px] leading-[1.5] font-normal text-foreground break-words [overflow-wrap:anywhere]">
                {normalizedTextEn}
              </p>
            </div>
          </div>
        </div>
      ) : null}

      {/* Voice transcript */}
      {transcriptText ? (
        <div className="mt-3 min-w-0 space-y-1 rounded-xl border border-border bg-muted/30 p-3.5">
          <p
            lang={locale === 'hi' ? 'hi' : undefined}
            className="flex items-center gap-1.5 text-[14px] leading-[1.5] font-semibold text-muted-foreground"
          >
            <MicIcon aria-hidden="true" className="size-4 shrink-0" />
            <span>{t.issueTimeline.audioTranscriptLabel}</span>
          </p>
          <p
            lang={transcriptIsDevanagari ? 'hi' : undefined}
            className="text-[14px] leading-[1.5] font-normal text-foreground break-words [overflow-wrap:anywhere]"
          >
            {transcriptText}
          </p>
        </div>
      ) : null}

      {/* Media block */}
      {safeAssetPath ? (
        <div className="mt-4 min-w-0 overflow-hidden rounded-xl border border-border bg-muted/30">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={safeAssetPath}
            alt={event.summary}
            className={`max-h-72 w-full ${
              safeAssetPath.toLowerCase().endsWith('.svg')
                ? 'aspect-[16/10] object-contain'
                : 'object-cover'
            }`}
          />
        </div>
      ) : hasPrivatePhoto ? (
        <div className="mt-4">
          <Badge
            lang={locale === 'hi' ? 'hi' : undefined}
            className="min-h-7 max-w-full rounded-full border border-border bg-muted px-3 py-1 text-[14px] leading-[1.5] font-semibold text-foreground whitespace-normal break-words [overflow-wrap:anywhere]"
          >
            <CameraIcon aria-hidden="true" className="size-4 shrink-0" />
            <span>{t.issueTimeline.photoAttachedBadge}</span>
          </Badge>
        </div>
      ) : null}

      {/* AI Provenance popover */}
      {event.aiProvenance ? (
        <div className="mt-4 border-t border-border pt-3.5">
          <AiProvenancePopover
            provenance={{
              modelId: event.aiProvenance.modelId,
              promptVersion: event.aiProvenance.promptVersion,
              mode: event.aiProvenance.mode,
              confidence: event.aiProvenance.confidence,
              factors: event.aiProvenance.factors,
            }}
            showHumanEdits={false}
            overrideInfo={{
              isHumanOverridden: event.aiProvenance.isHumanOverridden,
              overrideNote: event.aiProvenance.overrideNote,
            }}
          />
        </div>
      ) : null}
    </article>
  );
}
