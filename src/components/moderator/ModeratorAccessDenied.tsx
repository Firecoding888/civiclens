'use client';

import { LayoutDashboardIcon, MapIcon, ShieldAlertIcon } from 'lucide-react';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { useI18n } from '@/lib/i18n/I18nProvider';
import { cn } from '@/lib/utils';

export function ModeratorAccessDenied() {
  const { locale, t } = useI18n();
  const isHi = locale === 'hi';

  return (
    <div className="mx-auto flex w-full max-w-xl items-center justify-center py-8 sm:py-16">
      <section
        role="alert"
        aria-labelledby="moderator-access-denied-heading"
        className="civic-card flex w-full min-w-0 max-w-full flex-col items-center rounded-2xl border border-border bg-card p-6 text-center sm:p-8"
      >
        <div className="mb-4 inline-flex size-14 items-center justify-center rounded-full border border-[var(--civic-orange-border)] bg-[var(--civic-orange-surface)] text-[var(--civic-orange)]">
          <ShieldAlertIcon aria-hidden="true" className="size-7" />
        </div>

        <span className="inline-flex min-h-7 items-center rounded-full border border-[var(--civic-orange-border)] bg-[var(--civic-orange-surface)] px-3 py-1 text-[14px] leading-[1.5] font-semibold tabular-nums text-[var(--civic-orange)]">
          {t.moderator.accessDeniedBadge}
        </span>

        <h2
          id="moderator-access-denied-heading"
          lang={isHi ? 'hi' : undefined}
          className={cn(
            'mt-4 font-display text-[24px] leading-[1.5] font-semibold text-foreground break-words [overflow-wrap:anywhere]',
          )}
        >
          {t.moderator.accessDeniedTitle}
        </h2>

        <p
          lang={isHi ? 'hi' : undefined}
          className="mt-3 max-w-md text-[16px] leading-[1.6] font-normal text-muted-foreground break-words [overflow-wrap:anywhere]"
        >
          {t.moderator.accessDeniedBody}
        </p>

        <div className="mt-6 flex w-full flex-col gap-3 sm:w-auto sm:flex-row">
          <Button
            asChild
            className="min-h-12 w-full rounded-xl bg-primary px-6 text-[14px] leading-[1.5] font-semibold text-primary-foreground hover:bg-primary-hover sm:w-auto"
          >
            <Link href="/dashboard">
              <LayoutDashboardIcon aria-hidden="true" className="size-4" />
              <span>{t.moderator.backToDashboardCta}</span>
            </Link>
          </Button>

          <Button
            asChild
            variant="outline"
            className="min-h-12 w-full rounded-xl border-border bg-card px-6 text-[14px] leading-[1.5] font-semibold text-foreground hover:bg-muted sm:w-auto"
          >
            <Link href="/map">
              <MapIcon aria-hidden="true" className="size-4" />
              <span>{t.moderator.openMapCta}</span>
            </Link>
          </Button>
        </div>
      </section>
    </div>
  );
}
