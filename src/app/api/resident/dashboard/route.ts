import { NextResponse } from 'next/server';

import { getPorts } from '@/core/adapters';
import { AuthzError, requireSession } from '@/lib/auth/authz-guard';

const NO_STORE_HEADERS = { 'Cache-Control': 'no-store' } as const;

export async function GET(): Promise<NextResponse> {
  let session;
  try {
    session = await requireSession();
  } catch (error) {
    if (error instanceof AuthzError) {
      return NextResponse.json(
        { error: error.code },
        { status: error.status, headers: NO_STORE_HEADERS },
      );
    }
    return NextResponse.json(
      { error: 'UNAUTHENTICATED' },
      { status: 401, headers: NO_STORE_HEADERS },
    );
  }

  try {
    const dashboard = await getPorts().issues.getResidentDashboardData(
      session.userId,
    );
    return NextResponse.json(dashboard, {
      status: 200,
      headers: NO_STORE_HEADERS,
    });
  } catch {
    return NextResponse.json(
      { error: 'Unable to load resident dashboard.' },
      { status: 500, headers: NO_STORE_HEADERS },
    );
  }
}
