// @vitest-environment node
import { NextRequest } from 'next/server';
import { describe, expect, it } from 'vitest';

import { config, proxy } from '@/proxy';

describe('src/proxy.ts', () => {
  it('scopes matcher strictly to protected workspaces and does NOT export runtime', () => {
    expect(config.matcher).toEqual([
      '/dashboard/:path*',
      '/report/:path*',
      '/moderator/:path*',
    ]);
    expect('runtime' in config).toBe(false);

    // Public discovery and API routes are intentionally excluded
    const excluded = ['/', '/map', '/issues/dl-rd-001', '/sign-in', '/design-system', '/api/health', '/api/public/issues'];
    for (const route of excluded) {
      expect(config.matcher.some((pattern) => route.startsWith(pattern.replace('/:path*', '')))).toBe(false);
    }
  });

  it('redirects unauthenticated requests on protected routes to /sign-in?next=...', () => {
    for (const path of ['/dashboard', '/report?cat=pothole', '/moderator']) {
      const req = new NextRequest(`http://localhost:3000${path}`);
      const res = proxy(req);
      expect(res.status).toBe(307);
      const location = new URL(res.headers.get('location')!);
      expect(location.pathname).toBe('/sign-in');
      expect(location.searchParams.get('next')).toBe(path);
    }
  });

  it('allows requests carrying a non-empty local session cookie to proceed', () => {
    const req = new NextRequest('http://localhost:3000/dashboard', {
      headers: { cookie: 'civiclens-session=signed-payload.sig' },
    });
    const res = proxy(req);
    expect(res.headers.get('location')).toBeNull();
    expect(res.headers.get('x-middleware-next')).toBe('1');
  });

  it('allows requests carrying a Cognito idToken cookie including dotted email usernames', () => {
    const req = new NextRequest('http://localhost:3000/moderator', {
      headers: {
        cookie:
          'CognitoIdentityServiceProvider.abc123client.aarav.mehta@example.com.idToken=eyJhbGc.payload.sig',
      },
    });
    const res = proxy(req);
    expect(res.headers.get('location')).toBeNull();
    expect(res.headers.get('x-middleware-next')).toBe('1');
  });

  it('still redirects when session cookie value is empty', () => {
    const req = new NextRequest('http://localhost:3000/dashboard', {
      headers: { cookie: 'civiclens-session=' },
    });
    const res = proxy(req);
    expect(res.status).toBe(307);
    expect(res.headers.get('location')).toContain('/sign-in?next=%2Fdashboard');
  });
});
