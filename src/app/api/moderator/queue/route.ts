import { NextResponse } from 'next/server';

import { getPorts } from '@/core/adapters';
import { ModeratorQueueDTOSchema } from '@/core/domain/moderation';
import { AuthzError, requireRole } from '@/lib/auth/authz-guard';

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

function safeErrorMessage(code: string, message?: string): string {
  if (
    code === 'VALIDATION_ERROR' ||
    code === 'FORBIDDEN' ||
    code === 'NOT_FOUND' ||
    code === 'CONFLICT'
  ) {
    return message && message.length > 0 ? message : 'Request could not be completed.';
  }
  return 'Moderation queue is temporarily unavailable.';
}

export async function GET(): Promise<NextResponse> {
  try {
    await requireRole(['moderators']);
  } catch (error) {
    if (error instanceof AuthzError) {
      return NextResponse.json(
        { error: error.code, message: error.message },
        { status: error.status, headers: NO_STORE_HEADERS },
      );
    }
    return NextResponse.json(
      { error: 'UNAUTHENTICATED', message: 'Authentication required.' },
      { status: 401, headers: NO_STORE_HEADERS },
    );
  }

  try {
    const result = await getPorts().moderation.listTriageQueue();
    if (!result.ok) {
      return NextResponse.json(
        {
          error: result.error.code,
          message: safeErrorMessage(result.error.code, result.error.message),
        },
        {
          status: statusForErrorCode(result.error.code),
          headers: NO_STORE_HEADERS,
        },
      );
    }

    const validated = ModeratorQueueDTOSchema.safeParse(result.data);
    if (!validated.success) {
      return NextResponse.json(
        {
          error: 'UNAVAILABLE',
          message: 'Moderation queue response failed validation.',
        },
        { status: 500, headers: NO_STORE_HEADERS },
      );
    }

    return NextResponse.json(validated.data, {
      status: 200,
      headers: NO_STORE_HEADERS,
    });
  } catch {
    return NextResponse.json(
      {
        error: 'UNAVAILABLE',
        message: 'Moderation queue is temporarily unavailable.',
      },
      { status: 500, headers: NO_STORE_HEADERS },
    );
  }
}
