// @vitest-environment node
import { describe, expect, it, vi } from 'vitest';
import {
  EXPECTED_EMBEDDING_DIMENSIONS,
  assertTranscribeOptionsSafe,
  buildEmbeddingPayload,
  extractEmbeddingVector,
  runAwsLiveProbes,
  sanitizeErrorCode,
} from '@/lib/aws/health-probe-core';

const VALID_VECTOR = Array.from({ length: EXPECTED_EMBEDDING_DIMENSIONS }, (_, i) => i / 1024);

describe('health-probe-core', () => {
  it('builds and parses Cohere Multilingual v3 embedding payloads', () => {
    const built = buildEmbeddingPayload('cohere.embed-multilingual-v3', 'hello');
    expect(built.family).toBe('cohere');
    expect(built.body).toEqual({
      texts: ['hello'],
      input_type: 'search_query',
      truncate: 'END',
    });

    const vec = extractEmbeddingVector('cohere', { embeddings: [VALID_VECTOR] });
    expect(vec).toHaveLength(1024);
  });

  it('builds and parses Titan Embed Text v2 embedding payloads', () => {
    const built = buildEmbeddingPayload('amazon.titan-embed-text-v2:0', 'hello');
    expect(built.family).toBe('titan');
    expect(built.body).toEqual({
      inputText: 'hello',
      dimensions: 1024,
      normalize: true,
    });

    const vec = extractEmbeddingVector('titan', { embedding: VALID_VECTOR });
    expect(vec).toHaveLength(1024);
  });

  it('rejects unsupported embedding models, wrong dimensions, and non-finite entries', () => {
    expect(() => buildEmbeddingPayload('meta.llama3-8b', 'hi')).toThrow(/Unsupported/);

    expect(() =>
      extractEmbeddingVector('cohere', { embeddings: [[0.1, 0.2]] }),
    ).toThrow(/1024/);

    const withNaN = [...VALID_VECTOR];
    withNaN[0] = Number.NaN;
    expect(() => extractEmbeddingVector('titan', { embedding: withNaN })).toThrow(/1024/);

    const withInf = [...VALID_VECTOR];
    withInf[5] = Number.POSITIVE_INFINITY;
    expect(() => extractEmbeddingVector('titan', { embedding: withInf })).toThrow(/1024/);
  });

  it('enforces Transcribe IdentifyMultipleLanguages guardrail', () => {
    expect(() =>
      assertTranscribeOptionsSafe({ identifyMultipleLanguages: true }),
    ).not.toThrow();
    expect(() =>
      assertTranscribeOptionsSafe({
        identifyMultipleLanguages: false,
        contentRedaction: true,
        languageModelName: 'custom-lm',
      }),
    ).not.toThrow();
    expect(() =>
      assertTranscribeOptionsSafe({
        identifyMultipleLanguages: true,
        contentRedaction: true,
      }),
    ).toThrow(/ContentRedaction/);
    expect(() =>
      assertTranscribeOptionsSafe({
        identifyMultipleLanguages: true,
        languageModelName: 'delhi-custom-lm',
      }),
    ).toThrow(/LanguageModelName/);
  });

  it('sanitizes error codes without leaking raw messages, URLs, or secrets', () => {
    expect(sanitizeErrorCode({ name: 'AccessDeniedException', message: 'secret-arn' })).toBe(
      'AccessDeniedException',
    );
    expect(sanitizeErrorCode({ name: 'Error', $metadata: { httpStatusCode: 403 } })).toBe(
      'Http403',
    );
    expect(
      sanitizeErrorCode(new Error('https://bucket.s3.amazonaws.com?X-Amz-Signature=deadbeef')),
    ).toBe('UnknownError');
    expect(sanitizeErrorCode({ name: 'invalid name with spaces/secret!' })).toBe('UnknownError');
    expect(sanitizeErrorCode('raw secret string')).toBe('UnknownError');
  });

  it('runs all 5 probes cleanly with mocked clients and never leaks signed URLs', async () => {
    const s3Presign = vi
      .fn()
      .mockResolvedValue('https://civiclens.s3.ap-south-1.amazonaws.com/test?X-Amz-Signature=secret');
    const transcribeList = vi.fn().mockResolvedValue({ TranscriptionJobSummaries: [] });
    const bedrockConverse = vi.fn().mockResolvedValue({
      output: { message: { content: [{ text: 'pong' }] } },
    });
    const bedrockInvoke = vi.fn().mockResolvedValue({
      body: new TextEncoder().encode(JSON.stringify({ embeddings: [VALID_VECTOR] })),
    });
    const rdsExecute = vi.fn().mockResolvedValue({ records: [[{ longValue: 1 }]] });

    const report = await runAwsLiveProbes(
      {
        region: 'ap-south-1',
        bedrockRegion: 'us-east-1',
        visionModelId: 'amazon.nova-lite-v1:0',
        embedModelId: 'cohere.embed-multilingual-v3',
        evidenceBucketName: 'civiclens-evidence',
        auroraClusterArn: 'arn:aws:rds:ap-south-1:111111111111:cluster:test',
        auroraSecretArn: 'arn:aws:secretsmanager:ap-south-1:111111111111:secret:test',
        auroraDatabaseName: 'civiclens',
      },
      { s3Presign, transcribeList, bedrockConverse, bedrockInvoke, rdsExecute },
    );

    expect(report.ok).toBe(true);
    expect(report.checks.s3.ok).toBe(true);
    expect(report.checks.transcribe.ok).toBe(true);
    expect(report.checks.bedrockConverse.ok).toBe(true);
    expect(report.checks.bedrockEmbedding).toMatchObject({ ok: true, dimensions: 1024 });
    expect(report.checks.auroraDataApi.ok).toBe(true);

    expect(transcribeList).toHaveBeenCalledWith({ region: 'ap-south-1', maxResults: 1 });
    expect(bedrockConverse).toHaveBeenCalledWith({
      region: 'us-east-1',
      modelId: 'amazon.nova-lite-v1:0',
      messages: [{ role: 'user', content: [{ text: 'ping' }] }],
      inferenceConfig: { maxTokens: 16, temperature: 0 },
    });
    expect(bedrockInvoke).toHaveBeenCalledWith(
      expect.objectContaining({
        region: 'us-east-1',
        modelId: 'cohere.embed-multilingual-v3',
      }),
    );
    expect(rdsExecute).toHaveBeenCalledWith(
      expect.objectContaining({
        region: 'ap-south-1',
        database: 'civiclens',
        sql: 'SELECT 1',
      }),
    );

    const serialized = JSON.stringify(report);
    expect(serialized).not.toContain('X-Amz-Signature');
    expect(serialized).not.toContain('https://');
    expect(serialized).not.toContain('arn:aws:');
  });

  it('marks s3 and aurora as skipped when unconfigured', async () => {
    const report = await runAwsLiveProbes(
      {
        region: 'ap-south-1',
        bedrockRegion: 'ap-south-1',
        visionModelId: 'amazon.nova-lite-v1:0',
        embedModelId: 'amazon.titan-embed-text-v2:0',
        auroraDatabaseName: 'civiclens',
      },
      {
        transcribeList: vi.fn().mockResolvedValue({}),
        bedrockConverse: vi.fn().mockResolvedValue({
          output: { message: { content: [{ text: 'ok' }] } },
        }),
        bedrockInvoke: vi.fn().mockResolvedValue({
          body: new TextEncoder().encode(JSON.stringify({ embedding: VALID_VECTOR })),
        }),
      },
    );

    expect(report.ok).toBe(false);
    expect(report.checks.s3).toEqual({
      ok: false,
      latencyMs: 0,
      skipped: true,
      errorCode: 'BucketNotConfigured',
    });
    expect(report.checks.auroraDataApi).toEqual({
      ok: false,
      latencyMs: 0,
      skipped: true,
      errorCode: 'AuroraNotConfigured',
    });
    expect(report.checks.bedrockEmbedding).toMatchObject({ ok: true, dimensions: 1024 });
  });
});
