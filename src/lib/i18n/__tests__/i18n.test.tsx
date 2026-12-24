import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { BrandMark } from '@/components/layout/BrandMark';
import { LanguageToggle } from '@/components/layout/LanguageToggle';
import { I18nProvider } from '@/lib/i18n/I18nProvider';
import { buildLocaleCookieString, formatWesternNumber, parseLocale } from '@/lib/i18n/config';
import { dictionaries } from '@/lib/i18n/dictionaries';

const mockRefresh = vi.fn();

vi.mock('next/navigation', () => ({
  useRouter: () => ({
    refresh: mockRefresh,
  }),
}));

function collectLeafEntries(obj: unknown, prefix = ''): Map<string, unknown> {
  const entries = new Map<string, unknown>();
  if (obj !== null && typeof obj === 'object' && !Array.isArray(obj)) {
    for (const [key, value] of Object.entries(obj as Record<string, unknown>)) {
      const path = prefix ? `${prefix}.${key}` : key;
      if (value !== null && typeof value === 'object' && !Array.isArray(value)) {
        for (const [nestedKey, nestedValue] of collectLeafEntries(value, path)) {
          entries.set(nestedKey, nestedValue);
        }
      } else {
        entries.set(path, value);
      }
    }
  }
  return entries;
}

describe('i18n config and dictionaries', () => {
  beforeEach(() => {
    mockRefresh.mockClear();
    document.documentElement.lang = 'en';
    document.cookie = 'civiclens-lang=; Path=/; Max-Age=0';
  });

  it('strictly allowlists parseLocale and defaults invalid or missing values to en', () => {
    expect(parseLocale('hi')).toBe('hi');
    expect(parseLocale('en')).toBe('en');
    expect(parseLocale(undefined)).toBe('en');
    expect(parseLocale(null)).toBe('en');
    expect(parseLocale('')).toBe('en');
    expect(parseLocale('HI')).toBe('en');
    expect(parseLocale('fr')).toBe('en');
    expect(parseLocale('hi; Path=/; Secure')).toBe('en');
  });

  it('builds locale cookies with SameSite=Lax and gates Secure on HTTPS', () => {
    expect(buildLocaleCookieString('hi', false)).toBe(
      'civiclens-lang=hi; Path=/; Max-Age=31536000; SameSite=Lax',
    );
    expect(buildLocaleCookieString('hi', true)).toBe(
      'civiclens-lang=hi; Path=/; Max-Age=31536000; SameSite=Lax; Secure',
    );
  });

  it('maintains 100% recursive key parity and non-empty strings across en and hi', () => {
    const enLeaves = collectLeafEntries(dictionaries.en);
    const hiLeaves = collectLeafEntries(dictionaries.hi);

    expect([...enLeaves.keys()].sort()).toEqual([...hiLeaves.keys()].sort());

    for (const [key, value] of enLeaves) {
      expect(typeof value, `en.${key} should be string`).toBe('string');
      expect((value as string).trim().length, `en.${key} should be non-empty`).toBeGreaterThan(0);
    }

    for (const [key, value] of hiLeaves) {
      expect(typeof value, `hi.${key} should be string`).toBe('string');
      expect((value as string).trim().length, `hi.${key} should be non-empty`).toBeGreaterThan(0);
    }
  });

  it('always formats numbers using Western digits (0-9)', () => {
    expect(formatWesternNumber(1234)).toBe('1,234');
    expect(formatWesternNumber(0)).toBe('0');
    expect(formatWesternNumber(68)).toBe('68');
    expect(formatWesternNumber(1234)).not.toMatch(/[०-९]/);
  });
});

describe('LanguageToggle and BrandMark', () => {
  beforeEach(() => {
    mockRefresh.mockClear();
    document.documentElement.lang = 'en';
    document.cookie = 'civiclens-lang=; Path=/; Max-Age=0';
  });

  it('switches EN -> हिं, updates aria-pressed, html[lang], cookie, router.refresh, and keeps CivicLens Latin wordmark', () => {
    render(
      <I18nProvider initialLocale="en">
        <BrandMark />
        <LanguageToggle />
      </I18nProvider>,
    );

    const group = screen.getByRole('group', { name: 'Interface language' });
    expect(group).toBeInTheDocument();

    const enButton = screen.getByRole('button', { name: 'EN' });
    const hiButton = screen.getByRole('button', { name: 'हिं' });

    expect(enButton).toHaveAttribute('aria-pressed', 'true');
    expect(hiButton).toHaveAttribute('aria-pressed', 'false');
    expect(screen.getByText('CivicLens')).toBeInTheDocument();

    fireEvent.click(hiButton);

    expect(enButton).toHaveAttribute('aria-pressed', 'false');
    expect(hiButton).toHaveAttribute('aria-pressed', 'true');
    expect(document.documentElement.lang).toBe('hi');
    expect(document.cookie).toContain('civiclens-lang=hi');
    expect(mockRefresh).toHaveBeenCalledTimes(1);
    expect(screen.getByText('CivicLens')).toBeInTheDocument();
  });
});
