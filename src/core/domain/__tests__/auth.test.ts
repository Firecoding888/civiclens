// @vitest-environment node
import { describe, expect, it } from 'vitest';

import {
  getPrimaryRole,
  getRoleHomePath,
  LOCAL_DEMO_PERSONAS,
  PublicSessionUserSchema,
  ROLE_DEFAULT_ROUTES,
  sanitizeNextPath,
} from '@/core/domain/auth';

describe('src/core/domain/auth.ts', () => {
  it('maps each role to its D-02 smart default home path with safe priority ordering', () => {
    expect(ROLE_DEFAULT_ROUTES).toEqual({
      residents: '/dashboard',
      moderators: '/moderator',
      analysts: '/map',
    });

    expect(getRoleHomePath('residents')).toBe('/dashboard');
    expect(getRoleHomePath('moderators')).toBe('/moderator');
    expect(getRoleHomePath('analysts')).toBe('/map');

    expect(getPrimaryRole([])).toBe('residents');
    expect(getPrimaryRole(['unknown_group'])).toBe('residents');
    expect(getPrimaryRole(['residents', 'analysts'])).toBe('analysts');
    expect(getPrimaryRole(['residents', 'analysts', 'moderators'])).toBe(
      'moderators',
    );
    expect(getRoleHomePath(['residents', 'analysts'])).toBe('/map');
    expect(getRoleHomePath(['residents', 'moderators'])).toBe('/moderator');
  });

  it('defines all three local demo personas referencing seeded IDs', () => {
    expect(LOCAL_DEMO_PERSONAS.map((p) => p.key)).toEqual([
      'resident',
      'moderator',
      'analyst',
    ]);
    expect(LOCAL_DEMO_PERSONAS.map((p) => p.defaultRedirect)).toEqual([
      '/dashboard',
      '/moderator',
      '/map',
    ]);

    const parsed = PublicSessionUserSchema.safeParse({
      userId: LOCAL_DEMO_PERSONAS[0].userId,
      displayName: LOCAL_DEMO_PERSONAS[0].displayName,
      role: 'residents',
      groups: ['residents'],
      hideNamePublicly: false,
      mode: 'local',
      isDemoPersona: true,
    });
    expect(parsed.success).toBe(true);

    // Public session pill summary must stay strict and reject email/private fields
    const withEmail = PublicSessionUserSchema.safeParse({
      userId: LOCAL_DEMO_PERSONAS[0].userId,
      displayName: LOCAL_DEMO_PERSONAS[0].displayName,
      role: 'residents',
      groups: ['residents'],
      hideNamePublicly: false,
      mode: 'local',
      isDemoPersona: true,
      email: 'resident@civiclens.local',
    });
    expect(withEmail.success).toBe(false);
  });

  it('allows valid internal paths in sanitizeNextPath and blocks open redirects', () => {
    expect(sanitizeNextPath('/dashboard', '/fallback')).toBe('/dashboard');
    expect(
      sanitizeNextPath('/issues/dl-rd-001?tab=timeline', '/fallback'),
    ).toBe('/issues/dl-rd-001?tab=timeline');
    expect(sanitizeNextPath('  /map?ward=cp  ', '/fallback')).toBe(
      '/map?ward=cp',
    );

    const maliciousInputs: Array<string | null | undefined> = [
      undefined,
      null,
      '',
      '   ',
      'dashboard',
      '//evil.com',
      '///evil.com',
      'https://evil.com/dashboard',
      'http://evil.com',
      'javascript:alert(1)',
      '/\\evil.com',
      '/dashboard\\evil',
      '/%2f%2fevil.com',
      '/%2Fevil.com',
      '/%5cevil.com',
      '/dashboard%0d%0aSet-Cookie:a=b',
      '/dashboard%0a',
      '/dashboard\r\nHeader:x',
      '/dashboard\u0000',
      '/dashboard\u007f',
    ];

    for (const input of maliciousInputs) {
      expect(sanitizeNextPath(input, '/fallback')).toBe('/fallback');
    }
  });
});
