export const LOCALE_COOKIE_NAME = 'civiclens-lang';

export const SUPPORTED_LOCALES = ['en', 'hi'] as const;

export type Locale = (typeof SUPPORTED_LOCALES)[number];

export const DEFAULT_LOCALE: Locale = 'en';

export function parseLocale(value: string | undefined | null): Locale {
  return value === 'hi' ? 'hi' : 'en';
}

export function buildLocaleCookieString(locale: Locale, isHttps: boolean): string {
  const safeLocale = parseLocale(locale);
  const secureFlag = isHttps ? '; Secure' : '';
  return `${LOCALE_COOKIE_NAME}=${safeLocale}; Path=/; Max-Age=31536000; SameSite=Lax${secureFlag}`;
}

const westernNumberFormatter = new Intl.NumberFormat('en-IN');

export function formatWesternNumber(value: number): string {
  return westernNumberFormatter.format(value);
}
