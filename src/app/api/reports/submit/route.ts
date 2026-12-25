import { NextResponse } from 'next/server';

import { getActiveAdapterModes, getPorts } from '@/core/adapters';
import { formatEmbeddingInputText } from '@/core/domain/duplicate-detection';
import {
  extractOwnerFromStorageKey,
  sanitizeOwnerEntityId,
  SubmitReportRequestSchema,
  validateScopedStorageKey,
  type AiExecutionMode,
  type AiExtraction,
  type AiProvenance,
} from '@/core/domain/report-intake';
import { AuthzError, requireSession } from '@/lib/auth/authz-guard';

const NO_STORE_HEADERS = { 'Cache-Control': 'private, no-store' } as const;

function statusForSubmitError(code: string): number {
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

  const parsed = SubmitReportRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'VALIDATION_ERROR' },
      { status: 400, headers: NO_STORE_HEADERS },
    );
  }

  const data = parsed.data;
  if (data.photoKey) {
    if (!validateScopedStorageKey(data.photoKey, 'photo')) {
      return NextResponse.json(
        { error: 'INVALID_STORAGE_KEY' },
        { status: 400, headers: NO_STORE_HEADERS },
      );
    }
    const photoOwner = extractOwnerFromStorageKey(data.photoKey);
    if (!photoOwner || photoOwner !== ownerEntityId) {
      return NextResponse.json(
        { error: 'FORBIDDEN' },
        { status: 403, headers: NO_STORE_HEADERS },
      );
    }
  }

  if (data.audioKey) {
    if (!validateScopedStorageKey(data.audioKey, 'audio')) {
      return NextResponse.json(
        { error: 'INVALID_STORAGE_KEY' },
        { status: 400, headers: NO_STORE_HEADERS },
      );
    }
    const audioOwner = extractOwnerFromStorageKey(data.audioKey);
    if (!audioOwner || audioOwner !== ownerEntityId) {
      return NextResponse.json(
        { error: 'FORBIDDEN' },
        { status: 403, headers: NO_STORE_HEADERS },
      );
    }
  }

  const modes = getActiveAdapterModes();
  const ports = getPorts();
  const clampedMode: AiExecutionMode =
    modes.aiMode === 'bedrock' ? 'live_aws' : 'demo_fallback';

  let effectiveExtraction: AiExtraction | undefined = data.extraction;
  let effectiveProvenance: AiProvenance | undefined = data.provenance;

  if (data.jobId) {
    if (!ports.storage.getJobRecord) {
      return NextResponse.json(
        { error: 'UNAVAILABLE' },
        { status: 500, headers: NO_STORE_HEADERS },
      );
    }

    try {
      const isS3 = modes.storageMode === 's3';
      // In local mode, omit owner hint so cross-user jobId returns 403 instead of 404.
      const jobRes = await ports.storage.getJobRecord(
        data.jobId,
        isS3 ? ownerEntityId : undefined,
      );
      if (!jobRes.ok) {
        return NextResponse.json(
          { error: 'UNAVAILABLE' },
          { status: 500, headers: NO_STORE_HEADERS },
        );
      }
      if (!jobRes.data) {
        return NextResponse.json(
          { error: 'JOB_NOT_FOUND' },
          { status: 404, headers: NO_STORE_HEADERS },
        );
      }
      const job = jobRes.data;
      if (job.ownerUserId !== session.userId && job.ownerUserId !== ownerEntityId) {
        return NextResponse.json(
          { error: 'FORBIDDEN' },
          { status: 403, headers: NO_STORE_HEADERS },
        );
      }

      if (job.extraction) {
        effectiveExtraction = job.extraction;
      }
      if (job.provenance) {
        effectiveProvenance = job.provenance;
      }
    } catch {
      return NextResponse.json(
        { error: 'UNAVAILABLE' },
        { status: 500, headers: NO_STORE_HEADERS },
      );
    }
  }

  // Clamp provenance.mode to active AI_MODE so clients cannot spoof live_aws in mock mode.
  if (effectiveProvenance) {
    effectiveProvenance = {
      ...effectiveProvenance,
      mode: clampedMode,
      humanEditedFields: data.humanEditedFields,
    };
  }

  if (!ports.reports.submitReport) {
    return NextResponse.json(
      { error: 'UNAVAILABLE' },
      { status: 500, headers: NO_STORE_HEADERS },
    );
  }

  // Fail-open embeddings: search_document for persistence, search_query for live Bedrock matching.
  const embeddingInput = formatEmbeddingInputText(
    data.normalizedTitleEn,
    data.normalizedSummaryEn,
  );
  let documentEmbedding: { vector: number[]; modelId: string } | null = null;
  let queryEmbedding: { vector: number[]; modelId: string } | null = null;

  try {
    const docRes = await ports.ai.generateEmbedding({
      text: embeddingInput,
      inputType: 'search_document',
      category: data.category,
    });
    if (docRes.ok) {
      documentEmbedding = {
        vector: docRes.data.vector,
        modelId: docRes.data.modelId,
      };
    }
  } catch {
    documentEmbedding = null;
  }

  if (
    modes.aiMode === 'bedrock' &&
    (data.duplicateDecision ?? 'auto_check') === 'auto_check'
  ) {
    try {
      const queryRes = await ports.ai.generateEmbedding({
        text: embeddingInput,
        inputType: 'search_query',
        category: data.category,
      });
      if (queryRes.ok) {
        queryEmbedding = {
          vector: queryRes.data.vector,
          modelId: queryRes.data.modelId,
        };
      }
    } catch {
      queryEmbedding = null;
    }
  } else {
    queryEmbedding = documentEmbedding;
  }

  try {
    const result = await ports.reports.submitReport({
      ...data,
      extraction: effectiveExtraction,
      provenance: effectiveProvenance,
      reporterUserId: session.userId,
      reporterDisplayName: session.displayName,
      reporterRole: session.role,
      queryEmbedding,
      documentEmbedding,
      aiMode: clampedMode,
    });

    if (!result.ok) {
      return NextResponse.json(
        { error: result.error.code },
        {
          status: statusForSubmitError(result.error.code),
          headers: NO_STORE_HEADERS,
        },
      );
    }

    return NextResponse.json(result.data, {
      status: 201,
      headers: NO_STORE_HEADERS,
    });
  } catch {
    return NextResponse.json(
      { error: 'UNAVAILABLE' },
      { status: 500, headers: NO_STORE_HEADERS },
    );
  }
}
