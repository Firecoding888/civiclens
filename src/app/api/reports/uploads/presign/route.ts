import { NextResponse } from 'next/server';

import { getPorts } from '@/core/adapters';
import {
  AUDIO_MAX_BYTES,
  normalizeMediaMime,
  PHOTO_MAX_BYTES,
  PresignUploadRequestSchema,
  sanitizeOwnerEntityId,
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

  // Return 413 before schema rejection when a valid positive size exceeds the kind cap.
  if (body && typeof body === 'object' && !Array.isArray(body)) {
    const raw = body as { kind?: unknown; sizeBytes?: unknown };
    if (
      (raw.kind === 'photo' || raw.kind === 'audio') &&
      typeof raw.sizeBytes === 'number' &&
      Number.isInteger(raw.sizeBytes) &&
      raw.sizeBytes > 0
    ) {
      const cap = raw.kind === 'photo' ? PHOTO_MAX_BYTES : AUDIO_MAX_BYTES;
      if (raw.sizeBytes > cap) {
        return NextResponse.json(
          { error: 'PAYLOAD_TOO_LARGE' },
          { status: 413, headers: NO_STORE_HEADERS },
        );
      }
    }
  }

  const parsed = PresignUploadRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'VALIDATION_ERROR' },
      { status: 400, headers: NO_STORE_HEADERS },
    );
  }

  const normalizedContentType = normalizeMediaMime(parsed.data.contentType);
  const maxBytes =
    parsed.data.kind === 'photo' ? PHOTO_MAX_BYTES : AUDIO_MAX_BYTES;
  if (parsed.data.sizeBytes > maxBytes) {
    return NextResponse.json(
      { error: 'PAYLOAD_TOO_LARGE' },
      { status: 413, headers: NO_STORE_HEADERS },
    );
  }

  try {
    const result = await getPorts().storage.createPresignedUpload({
      kind: parsed.data.kind,
      fileName: parsed.data.fileName,
      contentType: normalizedContentType,
      sizeBytes: parsed.data.sizeBytes,
      entityId: ownerEntityId,
    });

    if (!result.ok) {
      const status = result.error.code === 'VALIDATION_ERROR' ? 400 : 500;
      return NextResponse.json(
        { error: result.error.code },
        { status, headers: NO_STORE_HEADERS },
      );
    }

    return NextResponse.json(
      {
        uploadUrl: result.data.uploadUrl,
        storageKey: result.data.storageKey,
        expiresIn: result.data.expiresIn ?? 300,
        mode: result.data.mode ?? 'local',
      },
      { status: 200, headers: NO_STORE_HEADERS },
    );
  } catch {
    return NextResponse.json(
      { error: 'UNAVAILABLE' },
      { status: 500, headers: NO_STORE_HEADERS },
    );
  }
}
