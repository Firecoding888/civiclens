import { NextResponse } from 'next/server';

import { getServerSessionSummary } from '@/lib/auth/session';

const NO_STORE_HEADERS = { 'Cache-Control': 'no-store' } as const;

export async function GET(): Promise<NextResponse> {
  const summary = await getServerSessionSummary();
  return NextResponse.json(summary, {
    status: 200,
    headers: NO_STORE_HEADERS,
  });
}
