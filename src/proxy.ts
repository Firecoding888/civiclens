import { NextResponse, type NextRequest } from 'next/server';

/**
 * Next.js 16 UX-ONLY redirect proxy (Node.js runtime — do NOT export `runtime`).
 *
 * Security note (D-04):
 * Checking cookie presence here only improves navigation UX by sending
 * unauthenticated visitors to `/sign-in?next=...`. It is NEVER trusted for
 * authorization. Every protected Server Component, Server Action, and write/
 * private API route MUST enforce authoritative session + group RBAC via
 * `AuthzGuard` (`src/lib/auth/authz-guard.ts`).
 */

const LOCAL_SESSION_COOKIE = 'civiclens-session';
const COGNITO_ID_TOKEN_COOKIE_RE =
  /^CognitoIdentityServiceProvider\.[^.]+\..+\.idToken$/;

export const config = {
  matcher: ['/dashboard/:path*', '/report/:path*', '/moderator/:path*'],
};

function hasSessionCookie(request: NextRequest): boolean {
  const localToken = request.cookies.get(LOCAL_SESSION_COOKIE)?.value;
  if (localToken && localToken.trim().length > 0) {
    return true;
  }

  for (const cookie of request.cookies.getAll()) {
    if (
      COGNITO_ID_TOKEN_COOKIE_RE.test(cookie.name) &&
      cookie.value.trim().length > 0
    ) {
      return true;
    }
  }

  return false;
}

export function proxy(request: NextRequest): NextResponse {
  if (hasSessionCookie(request)) {
    return NextResponse.next();
  }

  const nextTarget = `${request.nextUrl.pathname}${request.nextUrl.search}`;
  const signInUrl = new URL('/sign-in', request.url);
  signInUrl.searchParams.set('next', nextTarget);

  return NextResponse.redirect(signInUrl);
}
