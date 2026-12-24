'use client';

import { ArrowLeftIcon, PaletteIcon } from 'lucide-react';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { useI18n } from '@/lib/i18n/I18nProvider';

export type PreviewRouteKey =
  | 'map'
  | 'dashboard'
  | 'report'
  | 'issueDetail'
  | 'moderator'
  | 'signIn';

export interface PhasePreviewCardProps {
  routeKey: PreviewRouteKey;
  children?: React.ReactNode;
}

export function PhasePreviewCard({ routeKey, children }: PhasePreviewCardProps) {
  const { t } = useI18n();
  const copy = t.previews[routeKey];

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col items-center justify-center py-8 md:py-12">
      <section className="civic-card w-full p-6 md:p-8">
        <div className="space-y-4">
          <span className="inline-flex w-fit items-center rounded-full border border-border bg-[var(--status-neutral-bg)] px-3 py-1 text-[14px] leading-[1.5] font-semibold text-[var(--status-neutral-ink)]">
            {copy.badge}
          </span>

          <h1 className="font-display text-[24px] leading-[1.3] font-semibold text-foreground">
            {copy.title}
          </h1>

          <p className="text-[16px] leading-[1.6] text-muted-foreground">{copy.summary}</p>
        </div>

        {children && <div className="mt-6 border-t border-border pt-6">{children}</div>}

        <div className="mt-8 flex flex-wrap items-center gap-3 border-t border-border pt-6">
          <Button
            asChild
            className="min-h-12 md:min-h-11 rounded-xl bg-primary px-5 text-[14px] leading-[1.5] font-semibold text-primary-foreground hover:bg-primary-hover"
          >
            <Link href="/">
              <ArrowLeftIcon aria-hidden="true" className="mr-2 size-4" />
              <span>{t.nav.returnHome}</span>
            </Link>
          </Button>

          <Button
            asChild
            variant="outline"
            className="min-h-12 md:min-h-11 rounded-xl px-5 text-[14px] leading-[1.5] font-semibold"
          >
            <Link href="/design-system">
              <PaletteIcon aria-hidden="true" className="mr-2 size-4" />
              <span>{t.previews.openDesignSystem}</span>
            </Link>
          </Button>
        </div>
      </section>
    </div>
  );
}
