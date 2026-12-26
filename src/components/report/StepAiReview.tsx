'use client';

import {
  AlertTriangleIcon,
  ArrowLeftIcon,
  ArrowRightIcon,
  RefreshCwIcon,
  SparklesIcon,
} from 'lucide-react';
import { AiProvenancePopover } from '@/components/report/AiProvenancePopover';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import type {
  AiExtraction,
  AiProvenance,
  EditableExtractionField,
  TranscribeResult,
} from '@/core/domain/report-intake';
import {
  IssueCategorySchema,
  JurisdictionSchema,
  LanguageCodeSchema,
  type IssueCategory,
  type Jurisdiction,
  type LanguageCode,
} from '@/core/domain/types';
import {
  CALLOUT_BANNER_STYLES,
} from '@/lib/civic-styles';
import { useI18n } from '@/lib/i18n/I18nProvider';
import { cn } from '@/lib/utils';

export interface EditableReportFields {
  normalizedTitleEn: string;
  normalizedSummaryEn: string;
  category: IssueCategory;
  severity: number;
  suggestedAgency: Jurisdiction;
  originalLanguage: LanguageCode;
}

export interface StepAiReviewProps {
  hasVoiceAudio: boolean;
  transcribeResult: TranscribeResult | null;
  editedTranscript: string;
  onEditedTranscriptChange: (value: string) => void;
  extraction: AiExtraction | null;
  provenance: AiProvenance | null;
  fields: EditableReportFields;
  onFieldChange: <K extends EditableExtractionField>(
    field: K,
    value: EditableReportFields[K],
  ) => void;
  humanEditedFields: readonly EditableExtractionField[];
  isBusy: boolean;
  statusMessage: string | null;
  errorMessage: string | null;
  onAnalyzeWithTranscript: () => void;
  onBack: () => void;
  onNext: () => void;
}

const CATEGORIES = IssueCategorySchema.options;
const JURISDICTIONS = JurisdictionSchema.options;
const LANGUAGES = LanguageCodeSchema.options;

const LANGUAGE_LABELS: Record<LanguageCode, string> = {
  en: 'English',
  hi: 'Hindi (हिन्दी)',
  hinglish: 'Hinglish',
};

export function StepAiReview({
  hasVoiceAudio,
  transcribeResult,
  editedTranscript,
  onEditedTranscriptChange,
  extraction,
  provenance,
  fields,
  onFieldChange,
  humanEditedFields,
  isBusy,
  statusMessage,
  errorMessage,
  onAnalyzeWithTranscript,
  onBack,
  onNext,
}: StepAiReviewProps) {
  const { locale, t } = useI18n();
  const showTranscriptGate = hasVoiceAudio || transcribeResult !== null;
  const isMismatch = extraction?.visionTextConsistency === 'mismatch';
  const canContinueToConfirm =
    fields.normalizedTitleEn.trim().length >= 4 &&
    fields.normalizedSummaryEn.trim().length >= 10;

  return (
    <div className="min-w-0 max-w-full space-y-6">
      {/* Editable Transcript Gate (D-08) */}
      {showTranscriptGate && (
        <Card className="min-w-0 max-w-full border border-border bg-card shadow-[var(--shadow-card)]">
          <CardHeader className="px-6">
            <div className="flex min-w-0 flex-wrap items-center justify-between gap-2">
              <CardTitle className="font-display text-[24px] leading-[1.3] font-semibold text-foreground break-words [overflow-wrap:anywhere]">
                {t.reportWizard.transcriptGateHeading}
              </CardTitle>
              {transcribeResult && (
                <Badge className="min-h-7 max-w-full rounded-full border border-mint-border bg-mint px-3 py-1 text-[14px] leading-[1.5] font-semibold text-mint-ink whitespace-normal break-words [overflow-wrap:anywhere]">
                  {t.reportWizard.detectedLanguageTemplate.replace(
                    '{language}',
                    transcribeResult.detectedLanguage,
                  )}
                </Badge>
              )}
            </div>
            <p className="text-[14px] leading-[1.5] font-normal text-muted-foreground break-words [overflow-wrap:anywhere]">
              {t.reportWizard.transcriptGateHint}
            </p>
          </CardHeader>
          <CardContent className="space-y-4 px-6">
            <div className="space-y-1.5">
              <label
                htmlFor="report-edited-transcript"
                className="sr-only"
              >
                {t.reportWizard.transcriptGateHeading}
              </label>
              <Textarea
                id="report-edited-transcript"
                value={editedTranscript}
                onChange={(e) => onEditedTranscriptChange(e.target.value)}
                rows={3}
                maxLength={4000}
                className="min-h-24 rounded-xl bg-card px-3 py-2.5 text-[16px] leading-[1.5] font-normal text-foreground"
              />
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2">
              <Button
                type="button"
                disabled={isBusy}
                onClick={onAnalyzeWithTranscript}
                className="min-h-12 rounded-xl bg-primary px-5 text-[14px] leading-[1.5] font-semibold text-primary-foreground hover:bg-primary-hover"
              >
                {extraction ? (
                  <RefreshCwIcon aria-hidden="true" className="size-4" />
                ) : (
                  <SparklesIcon aria-hidden="true" className="size-4" />
                )}
                <span>
                  {extraction
                    ? t.reportWizard.reanalyzeCta
                    : t.reportWizard.analyzeCta}
                </span>
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Non-blocking Amber Mismatch Banner (D-11) */}
      {isMismatch && (
        <div
          role="status"
          className="flex min-w-0 max-w-full items-start gap-3 rounded-2xl border border-[var(--civic-orange-border)] bg-[var(--civic-orange-surface)] p-4 text-[var(--civic-orange)]"
        >
          <AlertTriangleIcon
            aria-hidden="true"
            className="mt-0.5 size-5 shrink-0"
          />
          <div className="min-w-0 space-y-1">
            <p className="text-[16px] leading-[1.5] font-semibold break-words [overflow-wrap:anywhere]">
              {t.reportWizard.mismatchBannerTitle}
            </p>
            <p className="text-[14px] leading-[1.5] font-normal break-words [overflow-wrap:anywhere]">
              {extraction.visionTextConsistencyHint || t.reportWizard.mismatchBannerBody}
            </p>
          </div>
        </div>
      )}

      {/* Provenance Header Bar */}
      {provenance && (
        <div className="flex min-w-0 max-w-full flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-card px-5 py-3 shadow-[var(--shadow-card)]">
          <span className="text-[14px] leading-[1.5] font-semibold text-foreground break-words [overflow-wrap:anywhere]">
            {t.reportWizard.provenanceTitle}
          </span>
          <AiProvenancePopover
            provenance={provenance}
            humanEditedFields={humanEditedFields}
          />
        </div>
      )}

      {statusMessage && (
        <p
          role="status"
          aria-live="polite"
          className="rounded-xl border border-mint-border bg-mint px-4 py-3 text-[14px] leading-[1.5] font-semibold text-mint-ink break-words [overflow-wrap:anywhere]"
        >
          {statusMessage}
        </p>
      )}

      {errorMessage && (
        <div
          role="alert"
          className={cn(
            'flex min-w-0 flex-wrap items-center justify-between gap-3 rounded-xl border px-4 py-3 text-[14px] leading-[1.5]',
            CALLOUT_BANNER_STYLES.error,
          )}
        >
          <span className="min-w-0 break-words [overflow-wrap:anywhere]">
            {errorMessage}
          </span>
          <Button
            type="button"
            variant="outline"
            disabled={isBusy}
            onClick={onAnalyzeWithTranscript}
            className="min-h-12 shrink-0 rounded-xl border-[var(--status-error-border)] bg-card px-4 text-[14px] leading-[1.5] font-semibold text-destructive hover:bg-muted"
          >
            {t.reportWizard.retryCta}
          </Button>
        </div>
      )}

      <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,300px),1fr))] gap-6">
        {/* Editable Core Fields (D-10) */}
        <Card className="min-w-0 max-w-full border border-border bg-card shadow-[var(--shadow-card)]">
          <CardHeader className="px-6">
            <CardTitle className="font-display text-[24px] leading-[1.3] font-semibold text-foreground break-words [overflow-wrap:anywhere]">
              {t.reportWizard.editableFieldsHeading}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4 px-6">
            <div className="space-y-1.5">
              <label
                htmlFor="report-title-en"
                className="block text-[14px] leading-[1.5] font-semibold text-foreground"
              >
                {t.reportWizard.titleEnLabel}
              </label>
              <Input
                id="report-title-en"
                value={fields.normalizedTitleEn}
                onChange={(e) =>
                  onFieldChange('normalizedTitleEn', e.target.value)
                }
                maxLength={160}
                className="min-h-12 rounded-xl bg-card px-3 text-[16px] leading-[1.5] font-normal"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="report-summary-en"
                className="block text-[14px] leading-[1.5] font-semibold text-foreground"
              >
                {t.reportWizard.summaryEnLabel}
              </label>
              <Textarea
                id="report-summary-en"
                value={fields.normalizedSummaryEn}
                onChange={(e) =>
                  onFieldChange('normalizedSummaryEn', e.target.value)
                }
                rows={4}
                maxLength={800}
                className="min-h-28 rounded-xl bg-card px-3 py-2.5 text-[16px] leading-[1.5] font-normal"
              />
            </div>

            <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,180px),1fr))] gap-4">
              <div className="min-w-0 space-y-1.5">
                <label
                  htmlFor="report-category"
                  className="block text-[14px] leading-[1.5] font-semibold text-foreground"
                >
                  {t.reportLabels.category}
                </label>
                <Select
                  value={fields.category}
                  onValueChange={(value) =>
                    onFieldChange('category', value as IssueCategory)
                  }
                >
                  <SelectTrigger
                    id="report-category"
                    className="min-h-12 w-full rounded-xl bg-card px-3 text-[14px] leading-[1.5]"
                  >
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent data-lenis-prevent>
                    {CATEGORIES.map((cat) => (
                      <SelectItem
                        key={cat}
                        value={cat}
                        className="min-h-11 text-[14px] leading-[1.5]"
                      >
                        {t.categories[cat]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="min-w-0 space-y-1.5">
                <label
                  htmlFor="report-agency"
                  className="block text-[14px] leading-[1.5] font-semibold text-foreground"
                >
                  {t.reportWizard.agencyLabel}
                </label>
                <Select
                  value={fields.suggestedAgency}
                  onValueChange={(value) =>
                    onFieldChange('suggestedAgency', value as Jurisdiction)
                  }
                >
                  <SelectTrigger
                    id="report-agency"
                    className="min-h-12 w-full rounded-xl bg-card px-3 text-[14px] leading-[1.5]"
                  >
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent data-lenis-prevent>
                    {JURISDICTIONS.map((agency) => (
                      <SelectItem
                        key={agency}
                        value={agency}
                        className="min-h-11 text-[14px] leading-[1.5]"
                      >
                        {agency}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,180px),1fr))] gap-4">
              <div className="min-w-0 space-y-1.5">
                <span className="block text-[14px] leading-[1.5] font-semibold text-foreground">
                  {t.reportLabels.severity} (1–5)
                </span>
                <div
                  role="group"
                  aria-label={t.reportLabels.severity}
                  className="flex flex-wrap gap-2"
                >
                  {[1, 2, 3, 4, 5].map((level) => {
                    const active = fields.severity === level;
                    return (
                      <button
                        key={level}
                        type="button"
                        aria-pressed={active}
                        onClick={() => onFieldChange('severity', level)}
                        className={cn(
                          'min-h-12 min-w-12 flex-1 rounded-xl border text-[14px] leading-[1.5] font-semibold tabular-nums transition-colors',
                          'focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:outline-none',
                          active
                            ? level >= 4
                              ? 'border-[var(--civic-orange-border)] bg-[var(--civic-orange-surface)] text-[var(--civic-orange)]'
                              : 'border-primary bg-primary text-primary-foreground'
                            : 'border-border bg-card text-foreground hover:bg-muted',
                        )}
                      >
                        {level}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="min-w-0 space-y-1.5">
                <label
                  htmlFor="report-original-language"
                  className="block text-[14px] leading-[1.5] font-semibold text-foreground"
                >
                  {t.reportWizard.originalLanguageLabel}
                </label>
                <Select
                  value={fields.originalLanguage}
                  onValueChange={(value) =>
                    onFieldChange('originalLanguage', value as LanguageCode)
                  }
                >
                  <SelectTrigger
                    id="report-original-language"
                    className="min-h-12 w-full rounded-xl bg-card px-3 text-[14px] leading-[1.5]"
                  >
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent data-lenis-prevent>
                    {LANGUAGES.map((lang) => (
                      <SelectItem
                        key={lang}
                        value={lang}
                        className="min-h-11 text-[14px] leading-[1.5]"
                      >
                        {LANGUAGE_LABELS[lang]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Read-Only Advisory AI Insights (D-10) */}
        <Card className="min-w-0 max-w-full border border-border bg-muted/20 shadow-[var(--shadow-card)]">
          <CardHeader className="px-6">
            <CardTitle className="font-display text-[24px] leading-[1.3] font-semibold text-foreground break-words [overflow-wrap:anywhere]">
              {t.reportWizard.advisoryInsightsHeading}
            </CardTitle>
          </CardHeader>
          <CardContent className="px-6">
            {extraction ? (
              <dl className="space-y-4">
                <div className="min-w-0">
                  <dt className="text-[14px] leading-[1.5] font-semibold text-muted-foreground">
                    {t.reportWizard.subcategoryLabel}
                  </dt>
                  <dd className="mt-1 text-[16px] leading-[1.5] font-normal text-foreground break-words [overflow-wrap:anywhere]">
                    {extraction.subcategory}
                  </dd>
                </div>

                <div className="min-w-0">
                  <dt className="text-[14px] leading-[1.5] font-semibold text-muted-foreground">
                    {t.reportWizard.urgencyRationaleLabel}
                  </dt>
                  <dd className="mt-1 text-[16px] leading-[1.5] font-normal text-foreground break-words [overflow-wrap:anywhere]">
                    {extraction.urgencyRationale}
                  </dd>
                </div>

                <div className="min-w-0">
                  <dt className="text-[14px] leading-[1.5] font-semibold text-muted-foreground">
                    {t.reportWizard.landmarksLabel}
                  </dt>
                  <dd className="mt-1.5 flex flex-wrap gap-2">
                    {extraction.landmarkHints.length > 0 ? (
                      extraction.landmarkHints.map((hint, idx) => (
                        <Badge
                          key={`${hint}-${idx}`}
                          className="min-h-7 max-w-full rounded-full border border-border bg-card px-3 py-1 text-[14px] leading-[1.5] font-semibold text-foreground whitespace-normal break-words [overflow-wrap:anywhere]"
                        >
                          {hint}
                        </Badge>
                      ))
                    ) : (
                      <span className="text-[14px] leading-[1.5] font-normal text-muted-foreground">
                        {t.reportWizard.noHumanEdits}
                      </span>
                    )}
                  </dd>
                </div>

                <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,150px),1fr))] gap-4">
                  <div className="min-w-0">
                    <dt className="text-[14px] leading-[1.5] font-semibold text-muted-foreground">
                      {t.reportWizard.actionabilityLabel}
                    </dt>
                    <dd className="mt-1.5">
                      <Badge className="min-h-7 max-w-full rounded-full border border-mint-border bg-mint px-3 py-1 text-[14px] leading-[1.5] font-semibold text-mint-ink whitespace-normal break-words [overflow-wrap:anywhere]">
                        {t.reportWizard.actionabilityValues[extraction.actionability]}
                      </Badge>
                    </dd>
                  </div>

                  <div className="min-w-0">
                    <dt className="text-[14px] leading-[1.5] font-semibold text-muted-foreground">
                      {t.reportWizard.consistencyLabel}
                    </dt>
                    <dd className="mt-1 text-[14px] leading-[1.5] font-normal text-foreground break-words [overflow-wrap:anywhere]">
                      {extraction.visionTextConsistencyHint ||
                        (extraction.visionTextConsistency === 'consistent'
                          ? locale === 'hi'
                            ? 'फोटो और विवरण मेल खाते हैं।'
                            : 'Photo and text are consistent.'
                          : locale === 'hi'
                            ? 'एकल माध्यम इनपुट।'
                            : 'Single modality input.')}
                    </dd>
                  </div>
                </div>
              </dl>
            ) : (
              <p className="text-[14px] leading-[1.5] font-normal text-muted-foreground break-words [overflow-wrap:anywhere]">
                {locale === 'hi'
                  ? 'सलाहकार संकेत देखने के लिए AI विश्लेषण चलाएं, या बाईं ओर के फ़ील्ड मैनुअल रूप से भरकर आगे बढ़ें।'
                  : 'Run AI analysis to populate advisory insights, or complete the editable fields on the left to continue manually.'}
              </p>
            )}
          </CardContent>
        </Card>
      </div>

      <div className="flex min-w-0 flex-wrap items-center justify-between gap-3">
        <Button
          type="button"
          variant="outline"
          disabled={isBusy}
          onClick={onBack}
          className="min-h-12 rounded-xl px-5 text-[14px] leading-[1.5] font-semibold"
        >
          <ArrowLeftIcon aria-hidden="true" className="size-4" />
          <span>{t.reportWizard.back}</span>
        </Button>

        <Button
          type="button"
          disabled={isBusy || !canContinueToConfirm}
          onClick={onNext}
          className="min-h-12 rounded-xl bg-foreground px-6 text-[16px] leading-[1.5] font-semibold text-card shadow-[var(--shadow-card)] hover:bg-foreground/90"
        >
          <span>{t.reportWizard.next}</span>
          <ArrowRightIcon aria-hidden="true" className="size-4" />
        </Button>
      </div>
    </div>
  );
}
