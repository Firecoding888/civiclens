import { NextResponse } from 'next/server';

import { getActiveAdapterModes, getPorts } from '@/core/adapters';
import { saveLocalUpload } from '@/core/adapters/local/upload-store';
import {
  AUDIO_MAX_BYTES,
  detectMediaMimeFromBytes,
  extensionForMime,
  extractOwnerFromStorageKey,
  normalizeMediaMime,
  PHOTO_MAX_BYTES,
  sanitizeOwnerEntityId,
  validateScopedStorageKey,
  verifyMediaMagicBytes,
} from '@/core/domain/report-intake';
import {
  assertOwnerOrRole,
  AuthzError,
  requireSession,
} from '@/lib/auth/authz-guard';

const NO_STORE_HEADERS = { 'Cache-Control': 'no-store' } as const;
const UNSAFE_SEGMENT_RE = /\.\.|\\|\0|%2e|%5c|%25/i;

function resolveStorageKeyFromParams(
  segments: string[] | undefined,
): { storageKey: string; kind: 'photo' | 'audio' } | null {
  if (!segments || segments.length === 0) {
    return null;
  }

  for (const seg of segments) {
    if (!seg || UNSAFE_SEGMENT_RE.test(seg)) {
      return null;
    }
  }

  let candidate: string;
  if (segments.length === 1 && /%2f/i.test(segments[0])) {
    try {
      candidate = decodeURIComponent(segments[0]);
    } catch {
      return null;
    }
  } else {
    if (segments.some((seg) => /%2f/i.test(seg))) {
      return null;
    }
    candidate = segments.join('/');
  }

  if (UNSAFE_SEGMENT_RE.test(candidate)) {
    return null;
  }

  if (validateScopedStorageKey(candidate, 'photo')) {
    return { storageKey: candidate, kind: 'photo' };
  }
  if (validateScopedStorageKey(candidate, 'audio')) {
    return { storageKey: candidate, kind: 'audio' };
  }
  return null;
}

function keyMatchesDetectedMime(
  storageKey: string,
  kind: 'photo' | 'audio',
  detectedMime: string,
): boolean {
  if (kind === 'photo' && !detectedMime.startsWith('image/')) {
    return false;
  }
  if (kind === 'audio' && !detectedMime.startsWith('audio/')) {
    return false;
  }
  const lastDot = storageKey.lastIndexOf('.');
  if (lastDot < 0) {
    return false;
  }
  const ext = storageKey.slice(lastDot + 1).toLowerCase();
  const expectedExt = extensionForMime(detectedMime);
  if (!expectedExt) {
    return false;
  }
  if (ext === expectedExt) return true;
  if (ext === 'jpeg' && expectedExt === 'jpg') return true;
  if (ext === 'm4a' && expectedExt === 'mp4') return true;
  return false;
}

async function readBodyWithCap(
  request: Request,
  maxBytes: number,
): Promise<{ ok: true; bytes: Uint8Array } | { ok: false; status: 400 | 413 }> {
  const contentLengthHeader = request.headers.get('content-length');
  if (contentLengthHeader) {
    const parsedLength = Number(contentLengthHeader);
    if (!Number.isFinite(parsedLength) || parsedLength < 0) {
      return { ok: false, status: 400 };
    }
    if (parsedLength > maxBytes) {
      return { ok: false, status: 413 };
    }
  }

  if (!request.body) {
    return { ok: false, status: 400 };
  }

  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let totalBytes = 0;

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (!value) continue;
      totalBytes += value.byteLength;
      if (totalBytes > maxBytes) {
        await reader.cancel();
        return { ok: false, status: 413 };
      }
      chunks.push(value);
    }
  } catch {
    return { ok: false, status: 400 };
  }

  if (totalBytes === 0) {
    return { ok: false, status: 400 };
  }

  const merged = new Uint8Array(totalBytes);
  let offset = 0;
  for (const chunk of chunks) {
    merged.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return { ok: true, bytes: merged };
}

export async function PUT(
  request: Request,
  context: { params: Promise<{ key: string[] }> },
): Promise<NextResponse> {
  if (getActiveAdapterModes().storageMode === 's3') {
    return NextResponse.json(
      { error: 'NOT_FOUND' },
      { status: 404, headers: NO_STORE_HEADERS },
    );
  }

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

  const { key } = await context.params;
  const resolved = resolveStorageKeyFromParams(key);
  if (!resolved) {
    return NextResponse.json(
      { error: 'INVALID_STORAGE_KEY' },
      { status: 400, headers: NO_STORE_HEADERS },
    );
  }

  const keyOwner = extractOwnerFromStorageKey(resolved.storageKey);
  if (!keyOwner || keyOwner !== ownerEntityId) {
    return NextResponse.json(
      { error: 'FORBIDDEN' },
      { status: 403, headers: NO_STORE_HEADERS },
    );
  }

  const maxBytes =
    resolved.kind === 'photo' ? PHOTO_MAX_BYTES : AUDIO_MAX_BYTES;
  const bodyResult = await readBodyWithCap(request, maxBytes);
  if (!bodyResult.ok) {
    return NextResponse.json(
      {
        error:
          bodyResult.status === 413 ? 'PAYLOAD_TOO_LARGE' : 'INVALID_BODY',
      },
      { status: bodyResult.status, headers: NO_STORE_HEADERS },
    );
  }

  const { bytes } = bodyResult;
  const detectedMime = detectMediaMimeFromBytes(bytes);
  if (
    !detectedMime ||
    !keyMatchesDetectedMime(resolved.storageKey, resolved.kind, detectedMime)
  ) {
    return NextResponse.json(
      { error: 'UNSUPPORTED_MEDIA_TYPE' },
      { status: 415, headers: NO_STORE_HEADERS },
    );
  }

  const rawContentType = request.headers.get('content-type');
  if (rawContentType) {
    const normalizedHeader = normalizeMediaMime(rawContentType);
    if (
      normalizedHeader &&
      normalizedHeader !== 'application/octet-stream' &&
      !verifyMediaMagicBytes(bytes, rawContentType)
    ) {
      return NextResponse.json(
        { error: 'UNSUPPORTED_MEDIA_TYPE' },
        { status: 415, headers: NO_STORE_HEADERS },
      );
    }
  }

  try {
    saveLocalUpload(resolved.storageKey, bytes, detectedMime);
    return NextResponse.json(
      {
        ok: true,
        storageKey: resolved.storageKey,
        sizeBytes: bytes.byteLength,
        contentType: detectedMime,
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

export async function GET(
  _request: Request,
  context: { params: Promise<{ key: string[] }> },
): Promise<NextResponse> {
  if (getActiveAdapterModes().storageMode === 's3') {
    return NextResponse.json(
      { error: 'NOT_FOUND' },
      { status: 404, headers: NO_STORE_HEADERS },
    );
  }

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

  const { key } = await context.params;
  const resolved = resolveStorageKeyFromParams(key);
  if (!resolved) {
    return NextResponse.json(
      { error: 'INVALID_STORAGE_KEY' },
      { status: 400, headers: NO_STORE_HEADERS },
    );
  }

  const keyOwner = extractOwnerFromStorageKey(resolved.storageKey);
  if (!keyOwner) {
    return NextResponse.json(
      { error: 'FORBIDDEN' },
      { status: 403, headers: NO_STORE_HEADERS },
    );
  }

  try {
    assertOwnerOrRole(keyOwner, ['moderators'], session);
  } catch (error) {
    if (error instanceof AuthzError) {
      return NextResponse.json(
        { error: error.code },
        { status: error.status, headers: NO_STORE_HEADERS },
      );
    }
    return NextResponse.json(
      { error: 'FORBIDDEN' },
      { status: 403, headers: NO_STORE_HEADERS },
    );
  }

  const storage = getPorts().storage;
  if (!storage.getObjectBytes) {
    return NextResponse.json(
      { error: 'UNAVAILABLE' },
      { status: 500, headers: NO_STORE_HEADERS },
    );
  }

  const maxBytes =
    resolved.kind === 'photo' ? PHOTO_MAX_BYTES : AUDIO_MAX_BYTES;
  try {
    const obj = await storage.getObjectBytes(resolved.storageKey, maxBytes);
    if (!obj.ok) {
      const status = obj.error.code === 'NOT_FOUND' ? 404 : 500;
      return NextResponse.json(
        { error: obj.error.code },
        { status, headers: NO_STORE_HEADERS },
      );
    }

    const detectedMime = detectMediaMimeFromBytes(obj.data.bytes);
    if (
      !detectedMime ||
      !keyMatchesDetectedMime(resolved.storageKey, resolved.kind, detectedMime)
    ) {
      return NextResponse.json(
        { error: 'UNSUPPORTED_MEDIA_TYPE' },
        { status: 415, headers: NO_STORE_HEADERS },
      );
    }

    return new NextResponse(new Uint8Array(obj.data.bytes), {
      status: 200,
      headers: {
        'Content-Type': detectedMime,
        'X-Content-Type-Options': 'nosniff',
        'Cache-Control': 'private, no-store',
      },
    });
  } catch {
    return NextResponse.json(
      { error: 'UNAVAILABLE' },
      { status: 500, headers: NO_STORE_HEADERS },
    );
  }
}
