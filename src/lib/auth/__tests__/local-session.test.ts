// @vitest-environment node
import { afterEach, describe, expect, it, vi } from 'vitest';

import {
  buildSessionCookieOptions,
  LOCAL_SESSION_COOKIE,
  LOCAL_SESSION_TTL_SECONDS,
  shouldSetSecureCookie,
  signLocalSessionToken,
  verifyLocalSessionToken,
} from '@/lib/auth/local-session';

const TEST_SECRET = 'unit-test-hmac-session-secret-at-least-32-chars!!';

const SAMPLE_PAYLOAD = {
  userId: '11111111-2222-3333-4444-555555555555',
  displayName: 'Aarav Mehta',
  role: 'residents' as const,
  groups: ['residents' as const],
  isDemoPersona: true,
};

describe('src/lib/auth/local-session.ts', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('signs and verifies an HMAC-SHA256 local session token round-trip', () => {
    const now = 1_760_000_000;
    const token = signLocalSessionToken(SAMPLE_PAYLOAD, now, TEST_SECRET);
    const verified = verifyLocalSessionToken(token, now + 60, TEST_SECRET);

    expect(verified).toEqual({
      ...SAMPLE_PAYLOAD,
      iat: now,
      exp: now + LOCAL_SESSION_TTL_SECONDS,
    });
  });

  it('rejects tampered payload bytes, tampered signatures, wrong secrets, and malformed tokens', () => {
    const now = 1_760_000_000;
    const token = signLocalSessionToken(SAMPLE_PAYLOAD, now, TEST_SECRET);
    const [payloadB64, sigB64] = token.split('.');

    // Tamper payload (elevate role)
    const elevatedJson = JSON.stringify({
      ...SAMPLE_PAYLOAD,
      role: 'moderators',
      groups: ['moderators'],
      iat: now,
      exp: now + LOCAL_SESSION_TTL_SECONDS,
    });
    const elevatedB64 = Buffer.from(elevatedJson, 'utf8').toString('base64url');
    expect(
      verifyLocalSessionToken(`${elevatedB64}.${sigB64}`, now, TEST_SECRET),
    ).toBeNull();

    // Tamper signature byte
    const flippedSig =
      sigB64[0] === 'A' ? `B${sigB64.slice(1)}` : `A${sigB64.slice(1)}`;
    expect(
      verifyLocalSessionToken(`${payloadB64}.${flippedSig}`, now, TEST_SECRET),
    ).toBeNull();

    // Wrong secret
    expect(
      verifyLocalSessionToken(
        token,
        now,
        'different-secret-that-is-also-at-least-32-chars!!',
      ),
    ).toBeNull();

    // Malformed strings
    for (const bad of [
      undefined,
      null,
      '',
      'not-a-token',
      'a.b.c',
      '.sig',
      'payload.',
    ]) {
      expect(verifyLocalSessionToken(bad, now, TEST_SECRET)).toBeNull();
    }
  });

  it('rejects expired and future-skewed tokens', () => {
    const now = 1_760_000_000;
    const token = signLocalSessionToken(SAMPLE_PAYLOAD, now, TEST_SECRET);

    // Expired exactly at exp
    expect(
      verifyLocalSessionToken(
        token,
        now + LOCAL_SESSION_TTL_SECONDS,
        TEST_SECRET,
      ),
    ).toBeNull();

    // Issued more than 5 minutes in the future
    expect(verifyLocalSessionToken(token, now - 301, TEST_SECRET)).toBeNull();
  });

  it('gates cookie Secure flag on HTTPS, x-forwarded-proto, or production non-localhost', () => {
    vi.stubEnv('NODE_ENV', 'development');
    expect(
      shouldSetSecureCookie(new Request('http://localhost:3000/api/auth/persona')),
    ).toBe(false);
    expect(
      shouldSetSecureCookie(
        new Request('https://localhost:3000/api/auth/persona'),
      ),
    ).toBe(true);
    expect(
      shouldSetSecureCookie(
        new Request('http://localhost:3000/api/auth/persona', {
          headers: { 'x-forwarded-proto': 'https, http' },
        }),
      ),
    ).toBe(true);

    vi.stubEnv('NODE_ENV', 'production');
    expect(
      shouldSetSecureCookie(new Request('http://localhost:3000/api/auth/persona')),
    ).toBe(false);
    expect(
      shouldSetSecureCookie(new Request('http://127.0.0.1:3000/api/auth/persona')),
    ).toBe(false);
    expect(
      shouldSetSecureCookie(
        new Request('http://app.civiclens.in/api/auth/persona'),
      ),
    ).toBe(true);

    const opts = buildSessionCookieOptions(
      new Request('https://app.civiclens.in/api/auth/persona'),
    );
    expect(opts).toEqual({
      httpOnly: true,
      sameSite: 'lax',
      path: '/',
      maxAge: LOCAL_SESSION_TTL_SECONDS,
      secure: true,
    });
    expect(LOCAL_SESSION_COOKIE).toBe('civiclens-session');
  });

  it('fails closed in production when SESSION_SECRET is missing or < 32 chars', () => {
    vi.stubEnv('NODE_ENV', 'production');
    vi.stubEnv('SESSION_SECRET', '');
    expect(() => signLocalSessionToken(SAMPLE_PAYLOAD)).toThrow(/SESSION_SECRET/);

    vi.stubEnv('SESSION_SECRET', 'short-secret');
    expect(() => signLocalSessionToken(SAMPLE_PAYLOAD)).toThrow(/SESSION_SECRET/);

    vi.stubEnv('SESSION_SECRET', TEST_SECRET);
    const token = signLocalSessionToken(SAMPLE_PAYLOAD);
    expect(verifyLocalSessionToken(token)?.userId).toBe(SAMPLE_PAYLOAD.userId);
  });
});
