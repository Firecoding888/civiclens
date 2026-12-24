// @vitest-environment node
import { describe, expect, it } from 'vitest';

import {
  formatIstDate,
  formatIstDateTime,
  hasDevanagari,
} from '@/lib/format-ist';

describe('src/lib/format-ist', () => {
  it('formats UTC ISO timestamp deterministically in IST with Western numerals', () => {
    const formatted = formatIstDateTime('2026-12-24T13:15:00.000Z');
    expect(formatted).toBe('24 Dec 2026, 06:45 pm IST');
    expect(formatted).toMatch(/[0-9]/);
    expect(formatted).not.toMatch(/[\u0966-\u096F\u00A0\u202F]/);
    expect(formatted.endsWith(' IST')).toBe(true);
  });

  it('rolls UTC evening timestamps forward into the next IST calendar date', () => {
    expect(formatIstDate('2026-12-24T20:00:00.000Z')).toBe('25 Dec 2026');
    expect(formatIstDateTime('2026-12-24T20:00:00.000Z')).toBe(
      '25 Dec 2026, 01:30 am IST',
    );
  });

  it('returns em dash for invalid or empty timestamps without throwing', () => {
    expect(formatIstDateTime('not-a-date')).toBe('—');
    expect(formatIstDateTime('')).toBe('—');
    expect(formatIstDate('invalid')).toBe('—');
    expect(formatIstDate('')).toBe('—');
  });

  it('detects Devanagari script accurately for Hindi/Hinglish matra styling', () => {
    expect(
      hasDevanagari('राजीव चौक गेट 4 के बाहर सड़क पर बहुत बड़ा गड्ढा है।'),
    ).toBe(true);
    expect(hasDevanagari('Mixed title गड्ढा near Gate 4')).toBe(true);
    expect(hasDevanagari('Deep road pothole near Rajiv Chowk Gate 4')).toBe(
      false,
    );
    expect(hasDevanagari('Gate 4 Rajiv Chowk ke paas deep gaddha')).toBe(false);
    expect(hasDevanagari('')).toBe(false);
  });
});
