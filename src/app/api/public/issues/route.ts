import { NextResponse } from 'next/server';

import { getPorts } from '@/core/adapters';

export async function GET(request: Request): Promise<NextResponse> {
  try {
    const url = new URL(request.url);
    const rawLimit = url.searchParams.get('limit');
    const parsedLimit = rawLimit === null ? 25 : Number(rawLimit);
    const limit = Number.isFinite(parsedLimit)
      ? Math.max(1, Math.min(50, Math.floor(parsedLimit)))
      : 25;
    const includeMerged = url.searchParams.get('includeMerged') === 'true';
    const locale = url.searchParams.get('lang') === 'hi' ? 'hi' : 'en';

    const ports = getPorts();
    const [issues, stats] = await Promise.all([
      ports.issues.listPublicIssues({ limit, includeMerged, locale }),
      ports.issues.getImpactStats(),
    ]);

    return NextResponse.json(
      { issues, stats },
      { headers: { 'Cache-Control': 'no-store' } },
    );
  } catch {
    return NextResponse.json(
      { error: 'Unable to load public issues.' },
      { status: 500, headers: { 'Cache-Control': 'no-store' } },
    );
  }
}
