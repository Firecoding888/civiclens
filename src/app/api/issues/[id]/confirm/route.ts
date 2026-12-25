import { NextResponse } from 'next/server';

import { getPorts } from '@/core/adapters';
import { ConfirmIssueRequestSchema } from '@/core/domain/issue-timeline';
import { SafeIdSchema } from '@/core/domain/types';
import { AuthzError, requireSession } from '@/lib/auth/authz-guard';

const NO_STORE_HEADERS = { 'Cache-Control': 'private, no-store' } as const;

function statusForErrorCode(code: string): number {
  switch (code) {
    case 'VALIDATION_ERROR':
      return 400;
    case 'FORBIDDEN':
      return 403;
    case 'NOT_FOUND':
      return 404;
    case 'CONFLICT':
      return 409;
    default:
      return 500;
  }
}

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
): Promise<NextResponse> {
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

  const { id } = await context.params;
  const parsedId = SafeIdSchema.safeParse(id);
  if (!parsedId.success) {
    return NextResponse.json(
      { error: 'VALIDATION_ERROR' },
      { status: 400, headers: NO_STORE_HEADERS },
    );
  }

  let body: unknown = {};
  const rawText = await request.text();
  if (rawText.trim().length > 0) {
    try {
      body = JSON.parse(rawText);
    } catch {
      return NextResponse.json(
        { error: 'INVALID_JSON' },
        { status: 400, headers: NO_STORE_HEADERS },
      );
    }
  }

  const parsed = ConfirmIssueRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'VALIDATION_ERROR' },
      { status: 400, headers: NO_STORE_HEADERS },
    );
  }

  const ports = getPorts();
  if (!ports.issues.toggleIssueConfirmation) {
    return NextResponse.json(
      { error: 'UNAVAILABLE' },
      { status: 500, headers: NO_STORE_HEADERS },
    );
  }

  try {
    const result = await ports.issues.toggleIssueConfirmation({
      id: parsedId.data,
      action: parsed.data.action,
      userId: session.userId,
      displayName: session.displayName,
      role: session.role,
    });

    if (!result.ok) {
      return NextResponse.json(
        { error: result.error.code },
        {
          status: statusForErrorCode(result.error.code),
          headers: NO_STORE_HEADERS,
        },
      );
    }

    return NextResponse.json(result.data, {
      status: 200,
      headers: NO_STORE_HEADERS,
    });
  } catch {
    return NextResponse.json(
      { error: 'UNAVAILABLE' },
      { status: 500, headers: NO_STORE_HEADERS },
    );
  }
}
