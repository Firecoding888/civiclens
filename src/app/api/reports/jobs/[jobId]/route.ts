import { NextResponse } from 'next/server';

import { getActiveAdapterModes, getPorts } from '@/core/adapters';
import {
  ReportJobRecordSchema,
  sanitizeOwnerEntityId,
} from '@/core/domain/report-intake';
import { SafeIdSchema } from '@/core/domain/types';
import { AuthzError, requireSession } from '@/lib/auth/authz-guard';

const NO_STORE_HEADERS = { 'Cache-Control': 'no-store' } as const;

export async function GET(
  _request: Request,
  context: { params: Promise<{ jobId: string }> },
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

  let ownerEntityId: string;
  try {
    ownerEntityId = sanitizeOwnerEntityId(session.userId);
  } catch {
    return NextResponse.json(
      { error: 'FORBIDDEN' },
      { status: 403, headers: NO_STORE_HEADERS },
    );
  }

  const { jobId } = await context.params;
  const parsedJobId = SafeIdSchema.safeParse(jobId);
  if (!parsedJobId.success) {
    return NextResponse.json(
      { error: 'INVALID_JOB_ID' },
      { status: 400, headers: NO_STORE_HEADERS },
    );
  }

  const storage = getPorts().storage;
  if (!storage.getJobRecord) {
    return NextResponse.json(
      { error: 'UNAVAILABLE' },
      { status: 500, headers: NO_STORE_HEADERS },
    );
  }

  try {
    const isS3 = getActiveAdapterModes().storageMode === 's3';
    // In local mode, omit owner hint so cross-user job lookups return 403 instead of 404.
    const result = await storage.getJobRecord(
      parsedJobId.data,
      isS3 ? ownerEntityId : undefined,
    );
    if (!result.ok) {
      return NextResponse.json(
        { error: 'UNAVAILABLE' },
        { status: 500, headers: NO_STORE_HEADERS },
      );
    }

    if (!result.data) {
      return NextResponse.json(
        { error: 'NOT_FOUND' },
        { status: 404, headers: NO_STORE_HEADERS },
      );
    }

    const job = result.data;
    if (job.ownerUserId !== session.userId && job.ownerUserId !== ownerEntityId) {
      return NextResponse.json(
        { error: 'FORBIDDEN' },
        { status: 403, headers: NO_STORE_HEADERS },
      );
    }

    const sanitized = ReportJobRecordSchema.safeParse(job);
    if (!sanitized.success) {
      return NextResponse.json(
        { error: 'UNAVAILABLE' },
        { status: 500, headers: NO_STORE_HEADERS },
      );
    }

    return NextResponse.json(sanitized.data, {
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
