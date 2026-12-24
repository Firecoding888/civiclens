// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const { getServerSessionMock, getServerSessionSummaryMock } = vi.hoisted(() => ({
  getServerSessionMock: vi.fn(),
  getServerSessionSummaryMock: vi.fn(),
}));

vi.mock('@/lib/auth/session', () => ({
  getServerSession: () => getServerSessionMock(),
  getServerSessionSummary: () => getServerSessionSummaryMock(),
}));

import { POST as personaPOST } from '@/app/api/auth/persona/route';
import { PATCH as profilePATCH } from '@/app/api/auth/profile/route';
import { GET as sessionGET } from '@/app/api/auth/session/route';
import { POST as signOutPOST } from '@/app/api/auth/sign-out/route';
import { resetAdapterCache } from '@/core/adapters';
import { resetLocalStore } from '@/core/adapters/local/store';
import { DEMO_PERSONA_IDS } from '@/core/seed/delhi-ncr';
import { LOCAL_SESSION_COOKIE } from '@/lib/auth/local-session';

describe('src/app/api/auth/* routes', () => {
  beforeEach(() => {
    resetAdapterCache();
    resetLocalStore();
    getServerSessionMock.mockReset();
    getServerSessionSummaryMock.mockReset();
    vi.stubEnv('NODE_ENV', 'test');
    vi.stubEnv('DATA_SOURCE', 'local');
    vi.stubEnv('AI_MODE', 'mock');
    vi.stubEnv('STORAGE_MODE', 'local');
    vi.stubEnv('AUTH_MODE', 'local');
    vi.stubEnv('ALLOW_DEMO_FALLBACK', 'true');
  });

  afterEach(() => {
    resetAdapterCache();
    resetLocalStore();
    vi.unstubAllEnvs();
  });

  it('POST /api/auth/persona sets HttpOnly cookie, returns role-smart redirect, and blocks open redirects', async () => {
    const res = await personaPOST(
      new Request('http://localhost:3000/api/auth/persona', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          persona: 'moderator',
          next: 'https://evil.com/phish',
        }),
      }),
    );

    expect(res.status).toBe(200);
    expect(res.headers.get('cache-control')).toBe('no-store');
    const setCookie = res.headers.get('set-cookie') ?? '';
    expect(setCookie).toContain(`${LOCAL_SESSION_COOKIE}=`);
    expect(setCookie.toLowerCase()).toContain('httponly');
    expect(setCookie.toLowerCase()).toContain('samesite=lax');

    const body = (await res.json()) as {
      user: { userId: string; role: string; isDemoPersona: boolean };
      redirectTo: string;
    };
    expect(body.user.userId).toBe(DEMO_PERSONA_IDS.moderator.id);
    expect(body.user.role).toBe('moderators');
    expect(body.user.isDemoPersona).toBe(true);
    expect(body.redirectTo).toBe('/moderator');
  });

  it('POST /api/auth/persona returns 404 when AUTH_MODE=cognito', async () => {
    vi.stubEnv('AUTH_MODE', 'cognito');

    const res = await personaPOST(
      new Request('http://localhost:3000/api/auth/persona', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ persona: 'resident' }),
      }),
    );

    expect(res.status).toBe(404);
    expect(res.headers.get('set-cookie')).toBeNull();
  });

  it('POST /api/auth/sign-out clears the local session cookie with maxAge=0', async () => {
    const res = await signOutPOST(
      new Request('http://localhost:3000/api/auth/sign-out', { method: 'POST' }),
    );
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true });
    const setCookie = res.headers.get('set-cookie') ?? '';
    expect(setCookie).toContain(`${LOCAL_SESSION_COOKIE}=;`);
    expect(setCookie).toContain('Max-Age=0');
  });

  it('GET /api/auth/session returns no-store summary from session resolver', async () => {
    getServerSessionSummaryMock.mockResolvedValueOnce({
      user: null,
      authMode: 'local',
    });
    const res = await sessionGET();
    expect(res.status).toBe(200);
    expect(res.headers.get('cache-control')).toBe('no-store');
    expect(await res.json()).toEqual({ user: null, authMode: 'local' });
  });

  it('PATCH /api/auth/profile enforces 401 unauthenticated and persists hideNamePublicly when signed in', async () => {
    getServerSessionMock.mockResolvedValueOnce(null);
    const unauthRes = await profilePATCH(
      new Request('http://localhost:3000/api/auth/profile', {
        method: 'PATCH',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ hideNamePublicly: true }),
      }),
    );
    expect(unauthRes.status).toBe(401);
    expect(await unauthRes.json()).toEqual({ error: 'UNAUTHENTICATED' });

    getServerSessionMock.mockResolvedValueOnce({
      userId: DEMO_PERSONA_IDS.resident.id,
      displayName: DEMO_PERSONA_IDS.resident.displayName,
      role: 'residents',
      groups: ['residents'],
      hideNamePublicly: false,
      mode: 'local',
      isDemoPersona: true,
    });
    const okRes = await profilePATCH(
      new Request('http://localhost:3000/api/auth/profile', {
        method: 'PATCH',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ hideNamePublicly: true }),
      }),
    );
    expect(okRes.status).toBe(200);
    expect(await okRes.json()).toEqual({ ok: true, hideNamePublicly: true });
  });
});
