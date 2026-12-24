'use client';

import { useI18n } from '@/lib/i18n/I18nProvider';
import type { Locale } from '@/lib/i18n/config';
import { cn } from '@/lib/utils';

const LOCALE_OPTIONS: ReadonlyArray<{ code: Locale; label: string; langAttr: string }> = [
  { code: 'en', label: 'EN', langAttr: 'en' },
  { code: 'hi', label: 'हिं', langAttr: 'hi' },
];

export interface LanguageToggleProps {
  className?: string;
}

export function LanguageToggle({ className }: LanguageToggleProps) {
  const { locale, setLocale, t } = useI18n();

  return (
    <div
      role="group"
      aria-label={t.nav.languageGroupLabel}
      className={cn(
        'inline-flex shrink-0 items-center gap-0.5 rounded-xl border border-border bg-background p-1',
        className,
      )}
    >
      {LOCALE_OPTIONS.map((option) => {
        const isActive = locale === option.code;
        return (
          <button
            key={option.code}
            type="button"
            lang={option.langAttr}
            aria-pressed={isActive}
            onClick={() => setLocale(option.code)}
            className={cn(
              'inline-flex min-h-12 md:min-h-9 min-w-[44px] items-center justify-center rounded-full px-3 text-[14px] leading-[1.5] font-semibold transition-colors outline-none select-none',
              'focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2',
              isActive
                ? 'bg-primary text-primary-foreground'
                : 'bg-transparent text-muted-foreground hover:text-foreground',
            )}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}
