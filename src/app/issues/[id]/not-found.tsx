import { HomeIcon, MapIcon, SearchXIcon } from 'lucide-react';
import Link from 'next/link';
import { PublicFooter } from '@/components/layout/PublicFooter';
import { PublicHeader } from '@/components/layout/PublicHeader';
import { Button } from '@/components/ui/button';
import { getActiveAdapterModes } from '@/core/adapters';
import { dictionaries } from '@/lib/i18n/dictionaries';
import { getServerLocale } from '@/lib/i18n/server';
import { cn } from '@/lib/utils';

export default async function IssueNotFoundPage() {
  const locale = await getServerLocale();
  const { isDemoMode } = getActiveAdapterModes();
  const t = dictionaries[locale];

  return (
    <div className="flex min-h-screen flex-col overflow-x-clip bg-background">
      <PublicHeader />
      <main id="main-content" tabIndex={-1} className="flex flex-1 items-center justify-center px-4 py-12 md:px-6 lg:px-8 focus:outline-none">
        <div className="w-full max-w-lg rounded-2xl border border-border bg-card p-8 text-center">
          <div className="mx-auto mb-4 inline-flex size-12 items-center justify-center rounded-full border border-border bg-muted text-muted-foreground">
            <SearchXIcon aria-hidden="true" className="size-6" />
          </div>
          <h1
            lang={locale === 'hi' ? 'hi' : undefined}
            className={cn(
              'font-display text-[24px] font-semibold text-foreground',
              locale === 'hi' ? 'leading-[1.5]' : 'leading-[1.3]',
            )}
          >
            {t.issueTimeline.notFoundHeading}
          </h1>
          <p
            lang={locale === 'hi' ? 'hi' : undefined}
            className={cn(
              'mt-2 text-[16px] font-normal text-muted-foreground',
              locale === 'hi' ? 'leading-[1.5]' : 'leading-[1.6]',
            )}
          >
            {t.issueTimeline.notFoundBody}
          </p>
          <div className="mt-6 flex flex-col justify-center gap-3 sm:flex-row">
            <Button
              asChild
              className="min-h-12 rounded-xl bg-primary px-6 text-[14px] leading-[1.5] font-semibold text-primary-foreground hover:bg-[var(--primary-hover)]"
            >
              <Link href="/map" lang={locale === 'hi' ? 'hi' : undefined}>
                <MapIcon aria-hidden="true" className="size-4 shrink-0" />
                <span>{t.issueTimeline.notFoundCta}</span>
              </Link>
            </Button>
            <Button
              asChild
              variant="outline"
              className="min-h-12 rounded-xl bg-card px-6 text-[14px] leading-[1.5] font-semibold"
            >
              <Link href="/" lang={locale === 'hi' ? 'hi' : undefined}>
                <HomeIcon aria-hidden="true" className="size-4 shrink-0" />
                <span>{t.nav.returnHome}</span>
              </Link>
            </Button>
          </div>
        </div>
      </main>
      <PublicFooter isDemoMode={isDemoMode} />
    </div>
  );
}
