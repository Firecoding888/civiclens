import { NextResponse } from 'next/server';

import { getActiveAdapterModes, getPorts } from '@/core/adapters';
import {
  CheckDuplicatesRequestSchema,
  formatEmbeddingInputText,
} from '@/core/domain/duplicate-detection';
import { AuthzError, requireSession } from '@/lib/auth/authz-guard';

const NO_STORE_HEADERS = { 'Cache-Control': 'private, no-store' } as const;

export async function POST(request: Request): Promise<NextResponse> {
  try {
    await requireSession();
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

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: 'INVALID_JSON' },
      { status: 400, headers: NO_STORE_HEADERS },
    );
  }

  const parsed = CheckDuplicatesRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'VALIDATION_ERROR' },
      { status: 400, headers: NO_STORE_HEADERS },
    );
  }

  const data = parsed.data;
  const modes = getActiveAdapterModes();
  const ports = getPorts();
  const aiMode = modes.aiMode === 'bedrock' ? 'live_aws' : 'demo_fallback';

  if (!ports.reports.findDuplicateCandidates) {
    return NextResponse.json(
      { error: 'UNAVAILABLE' },
      { status: 500, headers: NO_STORE_HEADERS },
    );
  }

  // Fail-open embedding generation: if embedding service fails, continue with geo/category/temporal fallback (D-10).
  let queryEmbedding: { vector: number[]; modelId: string } | null = null;
  try {
    const embeddingInput = formatEmbeddingInputText(
      data.normalizedTitleEn,
      data.normalizedSummaryEn,
    );
    const embRes = await ports.ai.generateEmbedding({
      text: embeddingInput,
      inputType: 'search_query',
      category: data.category,
    });
    if (embRes.ok) {
      queryEmbedding = {
        vector: embRes.data.vector,
        modelId: embRes.data.modelId,
      };
    }
  } catch {
    queryEmbedding = null;
  }

  try {
    const result = await ports.reports.findDuplicateCandidates({
      ...data,
      queryEmbedding,
      aiMode,
    });

    if (!result.ok) {
      const status = result.error.code === 'VALIDATION_ERROR' ? 400 : 500;
      return NextResponse.json(
        { error: result.error.code },
        { status, headers: NO_STORE_HEADERS },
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
