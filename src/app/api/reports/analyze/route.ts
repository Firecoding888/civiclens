import { NextResponse } from 'next/server';

import { getActiveAdapterModes, getPorts } from '@/core/adapters';
import {
  AnalyzeRequestSchema,
  extractOwnerFromStorageKey,
  sanitizeOwnerEntityId,
  validateScopedStorageKey,
} from '@/core/domain/report-intake';
import { AuthzError, requireSession } from '@/lib/auth/authz-guard';

const NO_STORE_HEADERS = { 'Cache-Control': 'no-store' } as const;

export async function POST(request: Request): Promise<NextResponse> {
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

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: 'INVALID_JSON' },
      { status: 400, headers: NO_STORE_HEADERS },
    );
  }

  const parsed = AnalyzeRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'VALIDATION_ERROR' },
      { status: 400, headers: NO_STORE_HEADERS },
    );
  }

  const {
    photoKey,
    audioKey,
    photoFileName,
    descriptionText,
    editedTranscript,
    languageHint,
    lat,
    lng,
  } = parsed.data;

  const hasDescription = descriptionText.trim().length > 0;
  const hasTranscript = Boolean(editedTranscript && editedTranscript.trim().length > 0);
  if (!photoKey && !hasDescription && !hasTranscript) {
    return NextResponse.json(
      { error: 'VALIDATION_ERROR' },
      { status: 400, headers: NO_STORE_HEADERS },
    );
  }

  if (photoKey) {
    if (!validateScopedStorageKey(photoKey, 'photo')) {
      return NextResponse.json(
        { error: 'INVALID_STORAGE_KEY' },
        { status: 400, headers: NO_STORE_HEADERS },
      );
    }
    const photoOwner = extractOwnerFromStorageKey(photoKey);
    if (!photoOwner || photoOwner !== ownerEntityId) {
      return NextResponse.json(
        { error: 'FORBIDDEN' },
        { status: 403, headers: NO_STORE_HEADERS },
      );
    }
  }

  if (audioKey) {
    if (!validateScopedStorageKey(audioKey, 'audio')) {
      return NextResponse.json(
        { error: 'INVALID_STORAGE_KEY' },
        { status: 400, headers: NO_STORE_HEADERS },
      );
    }
    const audioOwner = extractOwnerFromStorageKey(audioKey);
    if (!audioOwner || audioOwner !== ownerEntityId) {
      return NextResponse.json(
        { error: 'FORBIDDEN' },
        { status: 403, headers: NO_STORE_HEADERS },
      );
    }
  }

  const ai = getPorts().ai;
  if (!ai.dispatchAnalyzeJob) {
    return NextResponse.json(
      { error: 'UNAVAILABLE' },
      { status: 500, headers: NO_STORE_HEADERS },
    );
  }

  const jobId = crypto.randomUUID();
  const activeMode =
    getActiveAdapterModes().aiMode === 'bedrock' ? 'live_aws' : 'demo_fallback';

  try {
    const result = await ai.dispatchAnalyzeJob({
      jobId,
      ownerUserId: session.userId,
      descriptionText,
      ...(editedTranscript !== undefined ? { editedTranscript } : {}),
      ...(photoKey ? { photoKey } : {}),
      ...(audioKey ? { audioKey } : {}),
      ...(photoFileName ? { photoFileName } : {}),
      ...(languageHint ? { languageHint } : {}),
      lat,
      lng,
    });
    if (!result.ok) {
      return NextResponse.json(
        { error: result.error.code },
        { status: 500, headers: NO_STORE_HEADERS },
      );
    }

    return NextResponse.json(
      {
        jobId: result.data.jobId,
        status: result.data.status,
        mode: result.data.provenance?.mode ?? activeMode,
      },
      { status: 202, headers: NO_STORE_HEADERS },
    );
  } catch {
    return NextResponse.json(
      { error: 'UNAVAILABLE' },
      { status: 500, headers: NO_STORE_HEADERS },
    );
  }
}
