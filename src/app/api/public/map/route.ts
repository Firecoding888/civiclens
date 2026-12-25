import { NextResponse } from 'next/server';

import { getPorts } from '@/core/adapters';

export async function GET(): Promise<NextResponse> {
  try {
    const ports = getPorts();
    const payload = await ports.issues.listPublicMapIssues();

    return NextResponse.json(payload, {
      headers: { 'Cache-Control': 'no-store' },
    });
  } catch {
    return NextResponse.json(
      { error: 'Unable to load public map data.' },
      { status: 500, headers: { 'Cache-Control': 'no-store' } },
    );
  }
}
