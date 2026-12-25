import { createHash } from 'node:crypto';
import { NextResponse } from 'next/server';

import { getPorts } from '@/core/adapters';
import {
  ClosingPhotoCheckResponseSchema,
  VerifyClosingPhotoRequestSchema,
} from '@/core/domain/moderation';
import {
  PHOTO_MAX_BYTES,
  detectMediaMimeFromBytes,
  extractOwnerFromStorageKey,
  sanitizeOwnerEntityId,
  validateScopedStorageKey,
} from '@/core/domain/report-intake';
import { SafeIdSchema } from '@/core/domain/types';
import { AuthzError, requireRole } from '@/lib/auth/authz-guard';

const NO_STORE_HEADERS = { 'Cache-Control': 'private, no-store' } as const;
const MAX_EXISTING_EVIDENCE_IMAGES = 3;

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
  return 'Closing photo verification is temporarily unavailable.';
}

function toImageMimeType(
  bytes: Uint8Array,
): 'image/jpeg' | 'image/png' | 'image/webp' | undefined {
  const detected = detectMediaMimeFromBytes(bytes);
  if (
    detected === 'image/jpeg' ||
    detected === 'image/png' ||
    detected === 'image/webp'
  ) {
    return detected;
  }
  return undefined;
}

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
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

  const { id } = await context.params;
  const parsedId = SafeIdSchema.safeParse(id);
  if (!parsedId.success) {
    return NextResponse.json(
      { error: 'VALIDATION_ERROR', message: 'Invalid issue identifier.' },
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

  const parsed = VerifyClosingPhotoRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: 'VALIDATION_ERROR',
        message:
          parsed.error.issues[0]?.message ??
          'Invalid closing photo check request.',
      },
      { status: 400, headers: NO_STORE_HEADERS },
    );
  }

  const { photoKey, fileName } = parsed.data;
  if (!validateScopedStorageKey(photoKey, 'photo')) {
    return NextResponse.json(
      { error: 'VALIDATION_ERROR', message: 'Invalid closing photo key.' },
      { status: 400, headers: NO_STORE_HEADERS },
    );
  }

  let ownerEntityId: string;
  try {
    ownerEntityId = sanitizeOwnerEntityId(session.userId);
  } catch {
    return NextResponse.json(
      { error: 'FORBIDDEN', message: 'Insufficient permissions.' },
      { status: 403, headers: NO_STORE_HEADERS },
    );
  }

  if (extractOwnerFromStorageKey(photoKey) !== ownerEntityId) {
    return NextResponse.json(
      { error: 'FORBIDDEN', message: 'You do not own this closing photo.' },
      { status: 403, headers: NO_STORE_HEADERS },
    );
  }

  const ports = getPorts();
  if (!ports.storage.getObjectBytes || !ports.ai.verifyClosingPhoto) {
    return NextResponse.json(
      {
        error: 'UNAVAILABLE',
        message: 'Closing photo verification is temporarily unavailable.',
      },
      { status: 500, headers: NO_STORE_HEADERS },
    );
  }

  const getObjectBytes = ports.storage.getObjectBytes.bind(ports.storage);
  const verifyClosingPhoto = ports.ai.verifyClosingPhoto.bind(ports.ai);

  try {
    const ctxResult = await ports.moderation.getIssueEvidencePhotoContext({
      issueId: parsedId.data,
    });
    if (!ctxResult.ok) {
      return NextResponse.json(
        {
          error: ctxResult.error.code,
          message: safeErrorMessage(
            ctxResult.error.code,
            ctxResult.error.message,
          ),
        },
        {
          status: statusForErrorCode(ctxResult.error.code),
          headers: NO_STORE_HEADERS,
        },
      );
    }

    const closingBytesResult = await getObjectBytes(photoKey, PHOTO_MAX_BYTES);
    if (!closingBytesResult.ok) {
      return NextResponse.json(
        {
          error: closingBytesResult.error.code,
          message: safeErrorMessage(
            closingBytesResult.error.code,
            closingBytesResult.error.message,
          ),
        },
        {
          status: statusForErrorCode(closingBytesResult.error.code),
          headers: NO_STORE_HEADERS,
        },
      );
    }

    const closingPhotoBytes = closingBytesResult.data.bytes;
    const closingPhotoMimeType = toImageMimeType(closingPhotoBytes);
    const photoSha256 = createHash('sha256')
      .update(closingPhotoBytes)
      .digest('hex');

    const existingEvidenceImages: Array<{
      bytes: Uint8Array;
      mimeType?: 'image/jpeg' | 'image/png' | 'image/webp';
    }> = [];

    for (const key of ctxResult.data.evidenceS3Keys) {
      if (existingEvidenceImages.length >= MAX_EXISTING_EVIDENCE_IMAGES) {
        break;
      }
      if (!validateScopedStorageKey(key, 'photo')) {
        continue;
      }
      try {
        const existingResult = await getObjectBytes(key, PHOTO_MAX_BYTES);
        if (!existingResult.ok) {
          continue;
        }
        const existingMime = toImageMimeType(existingResult.data.bytes);
        if (!existingMime) {
          continue;
        }
        existingEvidenceImages.push({
          bytes: existingResult.data.bytes,
          mimeType: existingMime,
        });
      } catch {
        // Seeded issues may not have raw bytes stored locally/S3.
        continue;
      }
    }

    const aiResult = await verifyClosingPhoto({
      title: ctxResult.data.title,
      summaryEn: ctxResult.data.summaryEn,
      category: ctxResult.data.category,
      areaLabel: ctxResult.data.areaLabel,
      closingPhotoBytes,
      closingPhotoMimeType,
      closingPhotoFileName: fileName,
      existingEvidenceImages,
    });

    if (!aiResult.ok) {
      return NextResponse.json(
        {
          error: aiResult.error.code,
          message: safeErrorMessage(
            aiResult.error.code,
            aiResult.error.message,
          ),
        },
        {
          status: statusForErrorCode(aiResult.error.code),
          headers: NO_STORE_HEADERS,
        },
      );
    }

    const persisted = await ports.moderation.recordClosingPhotoCheck({
      issueId: ctxResult.data.issueId,
      assessment: aiResult.data.assessment,
      provenance: aiResult.data.provenance,
      photoSha256,
    });

    if (!persisted.ok) {
      return NextResponse.json(
        {
          error: persisted.error.code,
          message: safeErrorMessage(
            persisted.error.code,
            persisted.error.message,
          ),
        },
        {
          status: statusForErrorCode(persisted.error.code),
          headers: NO_STORE_HEADERS,
        },
      );
    }

    const responsePayload = ClosingPhotoCheckResponseSchema.safeParse({
      inferenceId: persisted.data.inferenceId,
      issueId: ctxResult.data.publicKey,
      assessment: aiResult.data.assessment.assessment,
      flags: aiResult.data.assessment.flags,
      rationale: aiResult.data.assessment.rationale,
      confidence: aiResult.data.assessment.confidence,
      provenance: aiResult.data.provenance,
      checkedAtIso: persisted.data.createdAtIso,
    });

    if (!responsePayload.success) {
      return NextResponse.json(
        {
          error: 'UNAVAILABLE',
          message: 'Closing photo verification response failed validation.',
        },
        { status: 500, headers: NO_STORE_HEADERS },
      );
    }

    return NextResponse.json(responsePayload.data, {
      status: 200,
      headers: NO_STORE_HEADERS,
    });
  } catch {
    return NextResponse.json(
      {
        error: 'UNAVAILABLE',
        message: 'Closing photo verification is temporarily unavailable.',
      },
      { status: 500, headers: NO_STORE_HEADERS },
    );
  }
}
