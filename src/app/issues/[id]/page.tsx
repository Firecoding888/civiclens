import { MapPinIcon } from 'lucide-react';
import { PublicFooter } from '@/components/layout/PublicFooter';
import { PublicHeader } from '@/components/layout/PublicHeader';
import { PhasePreviewCard } from '@/components/preview/PhasePreviewCard';
import { getActiveAdapterModes, getPorts } from '@/core/adapters';
import {
  SafeIdSchema,
  type IssueStatus,
  type LanguageCode,
  type SampleIssue,
} from '@/core/domain/types';
import { formatWesternNumber } from '@/lib/i18n/config';
import { dictionaries } from '@/lib/i18n/dictionaries';
import { getServerLocale } from '@/lib/i18n/server';
import { cn } from '@/lib/utils';

const STATUS_BADGE_STYLES: Record<IssueStatus, string> = {
  resolved: 'border-[var(--mint-border)] bg-[var(--mint)] text-[var(--mint-ink)]',
  in_progress: 'border-primary/20 bg-[var(--status-progress-bg)] text-[var(--status-progress-ink)]',
  needs_review: 'border-amber-200 bg-[var(--status-review-bg)] text-[var(--status-review-ink)]',
  reopened:
    'border-[var(--civic-orange-border)] bg-[var(--civic-orange-surface)] text-[var(--civic-orange)]',
  reported: 'border-border bg-[var(--status-neutral-bg)] text-[var(--status-neutral-ink)]',
};

const LANGUAGE_BADGE_LABELS: Record<LanguageCode, string> = {
  en: 'EN',
  hi: 'हिं · HI',
  hinglish: 'Hinglish',
};

export default async function IssueDetailPreviewPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const { isDemoMode } = getActiveAdapterModes();
  const locale = await getServerLocale();
  const t = dictionaries[locale];

  const parsedId = SafeIdSchema.safeParse(id);
  let issue: SampleIssue | null = null;

  if (parsedId.success) {
    const ports = getPorts();
    issue = await ports.issues.getIssueById(parsedId.data);
  }

  return (
    <div className="flex min-h-screen flex-col overflow-x-clip">
      <PublicHeader />
      <main className="flex-1 px-4 md:px-6 lg:px-8">
        <PhasePreviewCard routeKey="issueDetail">
          {issue ? (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center rounded-full border border-border bg-[var(--status-neutral-bg)] px-3 py-1 text-[14px] leading-[1.5] font-semibold text-[var(--status-neutral-ink)]">
                  {t.categories[issue.category]}
                </span>
                <span
                  className={cn(
                    'inline-flex items-center rounded-full border px-3 py-1 text-[14px] leading-[1.5] font-semibold',
                    STATUS_BADGE_STYLES[issue.status],
                  )}
                >
                  {t.statuses[issue.status]}
                </span>
                <span className="inline-flex items-center rounded-full border border-border bg-muted px-3 py-1 text-[14px] leading-[1.5] font-semibold text-foreground">
                  {issue.jurisdiction}
                </span>
              </div>

              <div className="space-y-2">
                <h2
                  lang={issue.language === 'hi' ? 'hi' : undefined}
                  className={cn(
                    'font-display text-[24px] font-semibold text-foreground',
                    issue.language === 'hi' ? 'leading-[1.5]' : 'leading-[1.3]',
                  )}
                >
                  {issue.title}
                </h2>
                <p className="inline-flex items-center gap-1.5 text-[14px] leading-[1.5] font-semibold text-muted-foreground">
                  <MapPinIcon aria-hidden="true" className="size-4 shrink-0 text-[var(--mint-ink)]" />
                  <span>
                    {issue.areaLabel} · {issue.wardZone}
                  </span>
                </p>
              </div>

              <div className="grid grid-cols-2 gap-4 rounded-xl border border-[var(--mint-border)] bg-[var(--mint)] p-4">
                <div>
                  <p className="text-[14px] leading-[1.5] font-semibold text-muted-foreground">
                    {t.samples.evidenceLabel}
                  </p>
                  <p className="tabular-nums text-[24px] leading-[1.3] font-semibold text-foreground">
                    {formatWesternNumber(issue.evidenceCount)}
                  </p>
                </div>
                <div>
                  <p className="text-[14px] leading-[1.5] font-semibold text-muted-foreground">
                    {t.samples.confirmLabel}
                  </p>
                  <p className="tabular-nums text-[24px] leading-[1.3] font-semibold text-[var(--mint-ink)]">
                    {formatWesternNumber(issue.confirmCount)}
                  </p>
                </div>
              </div>

              {issue.snippets && issue.snippets.length > 0 && (
                <div className="space-y-3">
                  <p className="text-[14px] leading-[1.5] font-semibold text-muted-foreground">
                    {t.hero.incomingLabel}
                  </p>
                  {issue.snippets.map((snippet) => (
                    <div
                      key={snippet.id}
                      className="rounded-xl border border-border bg-background p-4"
                    >
                      <div className="mb-1.5 flex items-center justify-between gap-2">
                        <span className="inline-flex items-center rounded-full border border-border bg-card px-2.5 py-0.5 text-[14px] leading-[1.5] font-semibold text-foreground">
                          {LANGUAGE_BADGE_LABELS[snippet.language]}
                        </span>
                        <span className="tabular-nums text-[14px] leading-[1.5] text-muted-foreground">
                          {snippet.authorLabel} · {snippet.submittedAgoLabel}
                        </span>
                      </div>
                      <p
                        lang={snippet.language === 'hi' ? 'hi' : undefined}
                        className="text-[16px] leading-[1.5] text-foreground"
                      >
                        {snippet.text}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ) : (
            <div className="rounded-xl border border-border bg-background p-4">
              <p className="text-[14px] leading-[1.5] font-semibold text-foreground">
                {t.samples.emptyHeading}
              </p>
              <p className="mt-1 text-[16px] leading-[1.6] text-muted-foreground">
                {t.samples.emptyBody}
              </p>
            </div>
          )}
        </PhasePreviewCard>
      </main>
      <PublicFooter isDemoMode={isDemoMode} />
    </div>
  );
}
