'use client';

import { useI18n } from '@/lib/i18n/I18nProvider';

export function SkipToContentLink() {
  const { locale, t } = useI18n();

  return (
    <a
      href="#main-content"
      lang={locale === 'hi' ? 'hi' : undefined}
      className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:inline-flex focus:min-h-11 focus:items-center focus:rounded-xl focus:border focus:border-border focus:bg-card focus:px-4 focus:py-2 focus:text-[14px] focus:leading-[1.5] focus:font-semibold focus:text-foreground focus:shadow-[var(--shadow-card-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
    >
      {t.nav.skipToContent}
    </a>
  );
}
