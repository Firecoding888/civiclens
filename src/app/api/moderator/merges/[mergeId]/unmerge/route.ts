import { NextResponse } from 'next/server';

import { getPorts } from '@/core/adapters';
import {
  UnmergeIssuesRequestSchema,
  UnmergeIssuesResponseSchema,
} from '@/core/domain/moderation';
import { SafeIdSchema } from '@/core/domain/types';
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
  return 'Unmerge operation is temporarily unavailable.';
}

export async function POST(
  request: Request,
  context: { params: Promise<{ mergeId: string }> },
): Promise<NextResponse> {
  let session;
  try {
    session = await requireRole(['moderators']);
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

  const { mergeId } = await context.params;
  const parsedMergeId = SafeIdSchema.safeParse(mergeId);
  if (!parsedMergeId.success) {
    return NextResponse.json(
      { error: 'VALIDATION_ERROR', message: 'Invalid merge identifier.' },
      { status: 400, headers: NO_STORE_HEADERS },
    );
  }

  const rawText = await request.text();
  if (rawText.trim().length === 0) {
    return NextResponse.json(
      { error: 'VALIDATION_ERROR', message: 'Request body is required.' },
      { status: 400, headers: NO_STORE_HEADERS },
    );
  }

  let body: unknown;
  try {
    body = JSON.parse(rawText);
  } catch {
    return NextResponse.json(
      { error: 'VALIDATION_ERROR', message: 'Invalid JSON body.' },
      { status: 400, headers: NO_STORE_HEADERS },
    );
  }

  const parsed = UnmergeIssuesRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: 'VALIDATION_ERROR',
        message: parsed.error.issues[0]?.message ?? 'Invalid unmerge request.',
      },
      { status: 400, headers: NO_STORE_HEADERS },
    );
  }

  try {
    const result = await getPorts().moderation.unmergeIssues({
      mergeId: parsedMergeId.data,
      expectedTargetVersion: parsed.data.expectedTargetVersion,
      reason: parsed.data.reason,
      actorUserId: session.userId,
      actorDisplayName: session.displayName,
      actorRole: 'moderators',
    });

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

    const validated = UnmergeIssuesResponseSchema.safeParse(result.data);
    if (!validated.success) {
      return NextResponse.json(
        {
          error: 'UNAVAILABLE',
          message: 'Unmerge response failed validation.',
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
        message: 'Unmerge operation is temporarily unavailable.',
      },
      { status: 500, headers: NO_STORE_HEADERS },
    );
  }
}
