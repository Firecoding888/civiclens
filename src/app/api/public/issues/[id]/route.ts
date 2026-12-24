import { NextResponse } from 'next/server';

import { getPorts } from '@/core/adapters';
import { SafeIdSchema } from '@/core/domain/types';

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> },
): Promise<NextResponse> {
  const { id } = await context.params;
  const parsedId = SafeIdSchema.safeParse(id);
  if (!parsedId.success) {
    return NextResponse.json(
      { error: 'Invalid issue identifier.' },
      { status: 400, headers: { 'Cache-Control': 'no-store' } },
    );
  }

  try {
    const url = new URL(request.url);
    const locale = url.searchParams.get('lang') === 'hi' ? 'hi' : 'en';
    const issue = await getPorts().issues.getPublicIssueById(parsedId.data, {
      locale,
    });

    if (!issue) {
      return NextResponse.json(
        { error: 'Issue not found.' },
        { status: 404, headers: { 'Cache-Control': 'no-store' } },
      );
    }

    return NextResponse.json(issue, {
      headers: { 'Cache-Control': 'no-store' },
    });
  } catch {
    return NextResponse.json(
      { error: 'Unable to load issue details.' },
      { status: 500, headers: { 'Cache-Control': 'no-store' } },
    );
  }
}
