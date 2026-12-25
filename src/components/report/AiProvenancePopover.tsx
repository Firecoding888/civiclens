'use client';

import { InfoIcon, ShieldCheckIcon, SparklesIcon } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Popover,
  PopoverContent,
  PopoverHeader,
  PopoverTitle,
  PopoverTrigger,
} from '@/components/ui/popover';
import type {
  AiProvenance,
  EditableExtractionField,
} from '@/core/domain/report-intake';
import { useI18n } from '@/lib/i18n/I18nProvider';

export interface AiProvenanceOverrideInfo {
  isHumanOverridden: boolean;
  overrideNote: string | null;
}

export interface AiProvenancePopoverProps {
  provenance: Omit<AiProvenance, 'humanEditedFields'> & {
    humanEditedFields?: readonly EditableExtractionField[];
  };
  humanEditedFields?: readonly EditableExtractionField[];
  showHumanEdits?: boolean;
  overrideInfo?: AiProvenanceOverrideInfo;
}

export function AiProvenancePopover({
  provenance,
  humanEditedFields = [],
  showHumanEdits = true,
  overrideInfo,
}: AiProvenancePopoverProps) {
  const { t } = useI18n();
  const isLiveAws = provenance.mode === 'live_aws';
  const confidencePercent = Math.round(
    Math.min(1, Math.max(0, provenance.confidence)) * 100,
  );

  const fieldLabelMap: Record<EditableExtractionField, string> = {
    normalizedTitleEn: t.reportWizard.titleEnLabel,
    normalizedSummaryEn: t.reportWizard.summaryEnLabel,
    category: t.reportLabels.category,
    severity: t.reportLabels.severity,
    suggestedAgency: t.reportWizard.agencyLabel,
    originalLanguage: t.reportWizard.originalLanguageLabel,
  };

  return (
    <div className="flex min-w-0 max-w-full flex-wrap items-center gap-2">
      <Badge
        className={
          isLiveAws
            ? 'min-h-7 max-w-full rounded-full border border-mint-border bg-mint px-3 py-1 text-[14px] leading-[1.5] font-semibold text-mint-ink whitespace-normal break-words [overflow-wrap:anywhere]'
            : 'min-h-7 max-w-full rounded-full border border-[var(--civic-orange-border)] bg-[var(--civic-orange-surface)] px-3 py-1 text-[14px] leading-[1.5] font-semibold text-[var(--civic-orange)] whitespace-normal break-words [overflow-wrap:anywhere]'
        }
      >
        {isLiveAws ? (
          <ShieldCheckIcon aria-hidden="true" className="size-4 shrink-0" />
        ) : (
          <SparklesIcon aria-hidden="true" className="size-4 shrink-0" />
        )}
        <span>
          {isLiveAws
            ? t.reportWizard.provenanceVerified
            : t.reportWizard.provenanceDemoFallback}
        </span>
        <span aria-hidden="true">·</span>
        <span className="tabular-nums">
          {t.reportWizard.confidenceTemplate.replace(
            '{percent}',
            String(confidencePercent),
          )}
        </span>
      </Badge>

      {overrideInfo?.isHumanOverridden ? (
        <Badge className="min-h-7 max-w-full rounded-full border border-status-progress-ink/20 bg-status-progress-bg px-3 py-1 text-[14px] leading-[1.5] font-semibold text-status-progress-ink whitespace-normal break-words [overflow-wrap:anywhere]">
          {t.issueTimeline.humanReviewedBadge}
        </Badge>
      ) : null}

      <Popover>
        <PopoverTrigger asChild>
          <Button
            type="button"
            variant="outline"
            className="min-h-12 shrink-0 rounded-xl border-border bg-card px-3.5 text-[14px] leading-[1.5] font-semibold text-foreground hover:bg-muted"
          >
            <InfoIcon aria-hidden="true" className="size-4" />
            <span>{t.reportWizard.whyButton}</span>
          </Button>
        </PopoverTrigger>
        <PopoverContent
          align="end"
          sideOffset={8}
          data-lenis-prevent
          className="max-h-96 w-[min(92vw,24rem)] overflow-y-auto rounded-2xl border border-border bg-card p-4 text-[14px] leading-[1.5] text-foreground shadow-[var(--shadow-card-hover)]"
        >
          <PopoverHeader className="border-b border-border pb-2.5">
            <PopoverTitle className="font-display text-[16px] leading-[1.5] font-semibold text-foreground">
              {t.reportWizard.provenanceTitle}
            </PopoverTitle>
          </PopoverHeader>

          <dl className="mt-3 space-y-2.5">
            <div className="min-w-0">
              <dt className="text-[14px] leading-[1.5] font-semibold text-muted-foreground">
                {t.reportWizard.modelIdLabel}
              </dt>
              <dd className="mt-0.5 text-[14px] leading-[1.5] font-normal text-foreground break-words [overflow-wrap:anywhere]">
                {provenance.modelId}
              </dd>
            </div>

            <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,140px),1fr))] gap-2.5">
              <div className="min-w-0">
                <dt className="text-[14px] leading-[1.5] font-semibold text-muted-foreground">
                  {t.reportWizard.promptVersionLabel}
                </dt>
                <dd className="mt-0.5 text-[14px] leading-[1.5] font-normal text-foreground tabular-nums break-words [overflow-wrap:anywhere]">
                  {provenance.promptVersion}
                </dd>
              </div>
              <div className="min-w-0">
                <dt className="text-[14px] leading-[1.5] font-semibold text-muted-foreground">
                  {t.reportWizard.modeLabel}
                </dt>
                <dd className="mt-0.5 text-[14px] leading-[1.5] font-normal text-foreground break-words [overflow-wrap:anywhere]">
                  {isLiveAws
                    ? t.reportWizard.provenanceVerified
                    : t.reportWizard.provenanceDemoFallback}
                </dd>
              </div>
            </div>

            <div className="min-w-0">
              <dt className="text-[14px] leading-[1.5] font-semibold text-muted-foreground">
                {t.reportWizard.factorsLabel}
              </dt>
              {provenance.factors.length > 0 ? (
                <ul className="mt-1 list-disc space-y-1 pl-5 text-[14px] leading-[1.5] font-normal text-foreground">
                  {provenance.factors.map((factor, idx) => (
                    <li
                      key={`${factor}-${idx}`}
                      className="break-words [overflow-wrap:anywhere]"
                    >
                      {factor}
                    </li>
                  ))}
                </ul>
              ) : (
                <dd className="mt-0.5 text-[14px] leading-[1.5] font-normal text-muted-foreground">
                  {t.reportWizard.noHumanEdits}
                </dd>
              )}
            </div>

            {overrideInfo?.isHumanOverridden ? (
              <div className="min-w-0 border-t border-border pt-2.5">
                <dt className="text-[14px] leading-[1.5] font-semibold text-muted-foreground">
                  {t.issueTimeline.overrideNoteLabel}
                </dt>
                <dd className="mt-1 space-y-1.5">
                  <Badge className="min-h-6 max-w-full rounded-full border border-status-progress-ink/20 bg-status-progress-bg px-2.5 py-0.5 text-[14px] leading-[1.5] font-semibold text-status-progress-ink whitespace-normal break-words [overflow-wrap:anywhere]">
                    {t.issueTimeline.humanReviewedBadge}
                  </Badge>
                  {overrideInfo.overrideNote ? (
                    <p className="text-[14px] leading-[1.5] font-normal text-foreground break-words [overflow-wrap:anywhere]">
                      {overrideInfo.overrideNote}
                    </p>
                  ) : null}
                </dd>
              </div>
            ) : null}

            {showHumanEdits ? (
              <div className="min-w-0 border-t border-border pt-2.5">
                <dt className="text-[14px] leading-[1.5] font-semibold text-muted-foreground">
                  {t.reportWizard.humanEditedLabel}
                </dt>
                <dd className="mt-1.5 flex flex-wrap gap-1.5">
                  {humanEditedFields.length > 0 ? (
                    humanEditedFields.map((field) => (
                      <Badge
                        key={field}
                        className="min-h-6 max-w-full rounded-full border border-border bg-muted px-2.5 py-0.5 text-[14px] leading-[1.5] font-semibold text-foreground whitespace-normal break-words [overflow-wrap:anywhere]"
                      >
                        {fieldLabelMap[field]}
                      </Badge>
                    ))
                  ) : (
                    <span className="text-[14px] leading-[1.5] font-normal text-muted-foreground">
                      {t.reportWizard.noHumanEdits}
                    </span>
                  )}
                </dd>
              </div>
            ) : null}
          </dl>
        </PopoverContent>
      </Popover>
    </div>
  );
}
