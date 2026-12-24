import { NextResponse } from 'next/server';

import {
  buildSessionCookieOptions,
  LOCAL_SESSION_COOKIE,
} from '@/lib/auth/local-session';

const NO_STORE_HEADERS = { 'Cache-Control': 'no-store' } as const;

export async function POST(request: Request): Promise<NextResponse> {
  const response = NextResponse.json(
    { ok: true },
    { status: 200, headers: NO_STORE_HEADERS },
  );
  response.cookies.set(
    LOCAL_SESSION_COOKIE,
    '',
    buildSessionCookieOptions(request, 0),
  );
  return response;
}
