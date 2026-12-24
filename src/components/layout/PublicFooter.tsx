'use client';

import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { useI18n } from '@/lib/i18n/I18nProvider';
import { BrandMark } from './BrandMark';
import { LocalDemoPill } from './LocalDemoPill';

export interface PublicFooterProps {
  isDemoMode: boolean;
}

export function PublicFooter({ isDemoMode }: PublicFooterProps) {
  const { t } = useI18n();

  return (
    <footer className="border-t border-border bg-card">
      <div className="mx-auto max-w-7xl px-4 py-12 md:px-6 lg:px-8 lg:py-16">
        <div className="flex flex-col gap-8 lg:flex-row lg:items-center lg:justify-between">
          <div className="max-w-md space-y-3">
            <Link
              href="/"
              className="inline-flex items-center rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
            >
              <BrandMark />
            </Link>
            <p className="text-[16px] leading-[1.6] text-muted-foreground">{t.footer.tagline}</p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <Button
              asChild
              className="min-h-12 rounded-xl bg-primary px-6 text-[14px] leading-[1.5] font-semibold text-primary-foreground hover:bg-primary-hover"
            >
              <Link href="/map">{t.footer.primaryCta}</Link>
            </Button>
            <Button
              asChild
              variant="outline"
              className="min-h-12 rounded-xl px-6 text-[14px] leading-[1.5] font-semibold"
            >
              <Link href="/design-system">{t.footer.secondaryCta}</Link>
            </Button>
          </div>
        </div>

        <div className="mt-10 flex flex-col gap-4 border-t border-border pt-6 md:flex-row md:items-center md:justify-between">
          <div className="flex flex-wrap items-center gap-6">
            <Link
              href="/map"
              className="text-[14px] leading-[1.5] font-semibold text-muted-foreground transition-colors hover:text-foreground"
            >
              {t.nav.map}
            </Link>
            <Link
              href="/dashboard"
              className="text-[14px] leading-[1.5] font-semibold text-muted-foreground transition-colors hover:text-foreground"
            >
              {t.nav.dashboard}
            </Link>
            <Link
              href="/design-system"
              className="text-[14px] leading-[1.5] font-semibold text-muted-foreground transition-colors hover:text-foreground"
            >
              {t.nav.designSystem}
            </Link>
          </div>

          <div className="flex flex-wrap items-center gap-4">
            <LocalDemoPill isDemoMode={isDemoMode} />
            <p className="text-[14px] leading-[1.5] text-muted-foreground">{t.footer.copyright}</p>
          </div>
        </div>
      </div>
    </footer>
  );
}
