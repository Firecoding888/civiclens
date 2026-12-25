// @vitest-environment node
import { InvokeModelCommand } from '@aws-sdk/client-bedrock-runtime';
import { describe, expect, it, vi } from 'vitest';

import {
  generateBedrockEmbeddingWithClient,
  TITAN_EMBED_FALLBACK_MODEL_ID,
} from '@/core/adapters/bedrock';
import { createLocalAiPipelinePort } from '@/core/adapters/local/ai-pipeline';
import {
  cosineSimilarity,
  EMBEDDING_DIMENSIONS,
  MAX_EMBEDDING_INPUT_CHARS,
  SEED_EMBEDDING_MODEL,
} from '@/core/domain/duplicate-detection';

const COHERE_MODEL_ID = 'cohere.embed-multilingual-v3';

function makeUnitVector(seed = 1): number[] {
  const vec = new Array<number>(EMBEDDING_DIMENSIONS).fill(0);
  vec[seed % EMBEDDING_DIMENSIONS] = 0.6;
  vec[(seed + 7) % EMBEDDING_DIMENSIONS] = 0.8;
  return vec;
}

function encodeJson(payload: unknown): Uint8Array {
  return new TextEncoder().encode(JSON.stringify(payload));
}

function decodeCommandBody(command: InvokeModelCommand): Record<string, unknown> {
  const raw = command.input.body;
  if (!(raw instanceof Uint8Array)) {
    throw new Error('Expected Uint8Array InvokeModelCommand body');
  }
  return JSON.parse(new TextDecoder().decode(raw)) as Record<string, unknown>;
}

function namedError(name: string, message: string): Error {
  const err = new Error(message);
  err.name = name;
  return err;
}

describe('generateBedrockEmbeddingWithClient (D-09, D-10)', () => {
  it('uses InvokeModelCommand for Cohere v3 primary with search_query when matching', async () => {
    const vector = makeUnitVector(1);
    const send = vi.fn(async (command: InvokeModelCommand) => {
      expect(command).toBeInstanceOf(InvokeModelCommand);
      expect(command.input.modelId).toBe(COHERE_MODEL_ID);
      expect(command.input.contentType).toBe('application/json');
      expect(command.input.accept).toBe('application/json');
      expect(decodeCommandBody(command)).toEqual({
        texts: ['Deep pothole near Rajiv Chowk Gate 4'],
        input_type: 'search_query',
        truncate: 'END',
      });
      return { body: encodeJson({ embeddings: [vector] }) };
    });

    const result = await generateBedrockEmbeddingWithClient({
      text: '  Deep pothole near Rajiv Chowk Gate 4  ',
      inputType: 'search_query',
      primaryModelId: COHERE_MODEL_ID,
      send,
    });

    expect(send).toHaveBeenCalledTimes(1);
    expect(result).toEqual({
      ok: true,
      data: {
        vector,
        modelId: COHERE_MODEL_ID,
        mode: 'live_aws',
      },
    });
  });

  it('sends input_type search_document when indexing with Cohere v3', async () => {
    const vector = makeUnitVector(3);
    const send = vi.fn(async (command: InvokeModelCommand) => {
      expect(command).toBeInstanceOf(InvokeModelCommand);
      expect(decodeCommandBody(command)).toEqual({
        texts: ['Water pipeline leakage in Rohini Sector 7'],
        input_type: 'search_document',
        truncate: 'END',
      });
      return { body: encodeJson({ embeddings: [vector] }) };
    });

    const result = await generateBedrockEmbeddingWithClient({
      text: 'Water pipeline leakage in Rohini Sector 7',
      inputType: 'search_document',
      primaryModelId: COHERE_MODEL_ID,
      send,
    });

    expect(send).toHaveBeenCalledTimes(1);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.data.modelId).toBe(COHERE_MODEL_ID);
      expect(result.data.mode).toBe('live_aws');
      expect(result.data.vector).toEqual(vector);
    }
  });

  it('clips oversized input text to 1500 chars before sending to Bedrock', async () => {
    const longText = `pothole ${'x'.repeat(MAX_EMBEDDING_INPUT_CHARS + 500)}`;
    const send = vi.fn(async (command: InvokeModelCommand) => {
      const body = decodeCommandBody(command);
      const texts = body.texts as string[];
      expect(texts[0].length).toBe(MAX_EMBEDDING_INPUT_CHARS);
      return { body: encodeJson({ embeddings: [makeUnitVector(9)] }) };
    });

    const result = await generateBedrockEmbeddingWithClient({
      text: longText,
      primaryModelId: COHERE_MODEL_ID,
      send,
    });

    expect(result.ok).toBe(true);
  });

  it.each([
    'AccessDeniedException',
    'ResourceNotFoundException',
    'ValidationException',
  ])(
    'falls back to Titan v2 on %s and returns the actual succeeded modelId',
    async (errorCode) => {
      const titanVector = makeUnitVector(11);
      const send = vi.fn(async (command: InvokeModelCommand) => {
        if (command.input.modelId === COHERE_MODEL_ID) {
          throw namedError(
            errorCode,
            `Account 123456789012 arn:aws:bedrock:ap-south-1 denied (${errorCode})`,
          );
        }
        expect(command).toBeInstanceOf(InvokeModelCommand);
        expect(command.input.modelId).toBe(TITAN_EMBED_FALLBACK_MODEL_ID);
        expect(decodeCommandBody(command)).toEqual({
          inputText: 'Blocked storm drain near Lajpat Nagar',
          dimensions: EMBEDDING_DIMENSIONS,
          normalize: true,
        });
        return { body: encodeJson({ embedding: titanVector }) };
      });

      const result = await generateBedrockEmbeddingWithClient({
        text: 'Blocked storm drain near Lajpat Nagar',
        inputType: 'search_query',
        primaryModelId: COHERE_MODEL_ID,
        send,
      });

      expect(send).toHaveBeenCalledTimes(2);
      expect(result).toEqual({
        ok: true,
        data: {
          vector: titanVector,
          modelId: TITAN_EMBED_FALLBACK_MODEL_ID,
          mode: 'live_aws',
        },
      });
    },
  );

  it('does not retry infinitely when primary is already Titan v2', async () => {
    const send = vi.fn(async () => {
      throw namedError('AccessDeniedException', 'Titan access denied');
    });

    const result = await generateBedrockEmbeddingWithClient({
      text: 'Garbage dump outside market',
      primaryModelId: TITAN_EMBED_FALLBACK_MODEL_ID,
      send,
    });

    expect(send).toHaveBeenCalledTimes(1);
    expect(result).toEqual({
      ok: false,
      error: {
        code: 'UNAVAILABLE',
        message: 'Bedrock embedding failed (AccessDeniedException).',
      },
    });
  });

  it('returns UNAVAILABLE without leaking raw AWS messages or falling back to mock when both models fail', async () => {
    const send = vi.fn(async (command: InvokeModelCommand) => {
      if (command.input.modelId === COHERE_MODEL_ID) {
        throw namedError(
          'ResourceNotFoundException',
          'secret-arn:aws:bedrock:ap-south-1:999999999999:model/cohere',
        );
      }
      throw namedError(
        'ThrottlingException',
        'secret-arn:aws:bedrock:ap-south-1:999999999999:model/titan',
      );
    });

    const result = await generateBedrockEmbeddingWithClient({
      text: 'Dark streetlight near Dwarka Sector 10',
      primaryModelId: COHERE_MODEL_ID,
      send,
    });

    expect(send).toHaveBeenCalledTimes(2);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.code).toBe('UNAVAILABLE');
      expect(result.error.message).toBe(
        'Bedrock embedding failed (ThrottlingException).',
      );
      expect(result.error.message).not.toContain('999999999999');
      expect(result.error.message).not.toContain('arn:aws');
      expect(result.error.message).not.toContain(SEED_EMBEDDING_MODEL);
    }
  });

  it('returns UNAVAILABLE on non-fallback primary errors without retrying Titan', async () => {
    const send = vi.fn(async () => {
      throw namedError('ServiceUnavailableException', 'internal details');
    });

    const result = await generateBedrockEmbeddingWithClient({
      text: 'Pothole outside metro gate',
      primaryModelId: COHERE_MODEL_ID,
      send,
    });

    expect(send).toHaveBeenCalledTimes(1);
    expect(result).toEqual({
      ok: false,
      error: {
        code: 'UNAVAILABLE',
        message: 'Bedrock embedding failed (ServiceUnavailableException).',
      },
    });
  });

  it('rejects wrong-dimension (512) vectors with UNAVAILABLE', async () => {
    const shortVec = new Array<number>(512).fill(0.05);
    const send = vi.fn(async () => ({
      body: encodeJson({ embeddings: [shortVec] }),
    }));

    const result = await generateBedrockEmbeddingWithClient({
      text: 'Pothole on main road',
      primaryModelId: COHERE_MODEL_ID,
      send,
    });

    expect(send).toHaveBeenCalledTimes(1);
    expect(result).toEqual({
      ok: false,
      error: {
        code: 'UNAVAILABLE',
        message: 'Bedrock embedding failed (InvalidEmbeddingVector).',
      },
    });
  });

  it('rejects non-finite (NaN / Infinity) vectors with UNAVAILABLE', async () => {
    const invalidVec = makeUnitVector(1);
    invalidVec[5] = Number.NaN;
    const send = vi.fn(async () => {
      const encoded = JSON.stringify({ embeddings: [invalidVec] }).replace(
        'null',
        '"Infinity"',
      );
      return { body: new TextEncoder().encode(encoded) };
    });

    const result = await generateBedrockEmbeddingWithClient({
      text: 'Pothole on main road',
      primaryModelId: COHERE_MODEL_ID,
      send,
    });

    expect(send).toHaveBeenCalledTimes(1);
    expect(result).toEqual({
      ok: false,
      error: {
        code: 'UNAVAILABLE',
        message: 'Bedrock embedding failed (InvalidEmbeddingVector).',
      },
    });
  });

  it('rejects empty InvokeModelCommand response body with UNAVAILABLE', async () => {
    const send = vi.fn(async () => ({ body: undefined }));

    const result = await generateBedrockEmbeddingWithClient({
      text: 'Pothole on main road',
      primaryModelId: COHERE_MODEL_ID,
      send,
    });

    expect(result).toEqual({
      ok: false,
      error: {
        code: 'UNAVAILABLE',
        message: 'Bedrock embedding failed (EmptyEmbeddingResponse).',
      },
    });
  });

  it('returns VALIDATION_ERROR on empty or whitespace-only text without calling AWS', async () => {
    const send = vi.fn();

    const result = await generateBedrockEmbeddingWithClient({
      text: '   \n\t  ',
      primaryModelId: COHERE_MODEL_ID,
      send,
    });

    expect(send).not.toHaveBeenCalled();
    expect(result).toEqual({
      ok: false,
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Embedding text cannot be empty.',
      },
    });
  });
});

describe('createLocalAiPipelinePort().generateEmbedding (D-11)', () => {
  it('returns deterministic 1024-dim unit-norm vectors tagged local-seeded-v1 in demo_fallback mode', async () => {
    const port = createLocalAiPipelinePort();

    const first = await port.generateEmbedding({
      text: 'Deep pothole near Rajiv Chowk Gate 4',
      inputType: 'search_query',
      category: 'pothole',
    });
    const second = await port.generateEmbedding({
      text: 'Deep pothole near Rajiv Chowk Gate 4',
      inputType: 'search_document',
      category: 'pothole',
    });

    expect(first.ok).toBe(true);
    expect(second.ok).toBe(true);
    if (!first.ok || !second.ok) return;

    expect(first.data.modelId).toBe(SEED_EMBEDDING_MODEL);
    expect(first.data.mode).toBe('demo_fallback');
    expect(first.data.vector).toHaveLength(EMBEDDING_DIMENSIONS);
    expect(first.data.vector).toEqual(second.data.vector);

    const norm = Math.sqrt(
      first.data.vector.reduce((sum, entry) => sum + entry * entry, 0),
    );
    expect(norm).toBeCloseTo(1, 3);
    expect(cosineSimilarity(first.data.vector, second.data.vector)).toBeCloseTo(
      1,
      5,
    );
  });

  it('returns VALIDATION_ERROR for empty or whitespace-only text', async () => {
    const port = createLocalAiPipelinePort();
    const result = await port.generateEmbedding({ text: '   ' });
    expect(result).toEqual({
      ok: false,
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Embedding text cannot be empty.',
      },
    });
  });
});
