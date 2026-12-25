import {
  BedrockRuntimeClient,
  ConverseCommand,
  InvokeModelCommand,
} from '@aws-sdk/client-bedrock-runtime';
import {
  ExecuteStatementCommand,
  RDSDataClient,
} from '@aws-sdk/client-rds-data';
import { PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import {
  ListTranscriptionJobsCommand,
  TranscribeClient,
} from '@aws-sdk/client-transcribe';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';

export const EXPECTED_EMBEDDING_DIMENSIONS = 1024;

export interface ProbeCheckResult {
  ok: boolean;
  latencyMs: number;
  skipped?: boolean;
  dimensions?: number;
  errorCode?: string;
}

export interface AwsProbeReport {
  ok: boolean;
  checks: {
    s3: ProbeCheckResult;
    transcribe: ProbeCheckResult;
    bedrockConverse: ProbeCheckResult;
    bedrockEmbedding: ProbeCheckResult;
    auroraDataApi: ProbeCheckResult;
  };
}

export interface AwsProbeConfig {
  region: string;
  bedrockRegion: string;
  visionModelId: string;
  embedModelId: string;
  evidenceBucketName?: string;
  auroraClusterArn?: string;
  auroraSecretArn?: string;
  auroraDatabaseName: string;
}

export interface AwsProbeClients {
  s3Presign?: (input: {
    region: string;
    bucket: string;
    key: string;
    contentType: string;
    expiresIn: number;
  }) => Promise<string>;
  transcribeList?: (input: {
    region: string;
    maxResults: number;
  }) => Promise<unknown>;
  bedrockConverse?: (input: {
    region: string;
    modelId: string;
    messages: Array<{ role: 'user'; content: Array<{ text: string }> }>;
    inferenceConfig: { maxTokens: number; temperature: number };
  }) => Promise<{ output?: { message?: { content?: Array<{ text?: string }> } } }>;
  bedrockInvoke?: (input: {
    region: string;
    modelId: string;
    contentType: string;
    accept: string;
    body: string;
  }) => Promise<{ body?: Uint8Array }>;
  rdsExecute?: (input: {
    region: string;
    resourceArn: string;
    secretArn: string;
    database: string;
    sql: string;
  }) => Promise<unknown>;
}

class ProbeError extends Error {
  constructor(code: string, message: string) {
    super(message);
    this.name = code;
  }
}

/**
 * Guardrail enforcing AWS Transcribe hard API limits:
 * - IdentifyMultipleLanguages cannot be combined with Custom Language Models (LanguageModelName).
 * - Batch PII ContentRedaction does not cover hi-IN or en-IN, so combining it with
 *   IdentifyMultipleLanguages is disallowed (CivicLens handles PII redaction in its own DTO layer).
 */
export function assertTranscribeOptionsSafe(options: {
  identifyMultipleLanguages?: boolean;
  contentRedaction?: boolean;
  languageModelName?: string;
}): void {
  if (!options.identifyMultipleLanguages) {
    return;
  }
  if (options.contentRedaction) {
    throw new ProbeError(
      'UnsafeTranscribeOptions',
      'IdentifyMultipleLanguages cannot be combined with ContentRedaction (hi-IN/en-IN PII redaction is unsupported by AWS Transcribe).',
    );
  }
  if (options.languageModelName && options.languageModelName.trim().length > 0) {
    throw new ProbeError(
      'UnsafeTranscribeOptions',
      'IdentifyMultipleLanguages cannot be combined with a custom LanguageModelName in AWS Transcribe.',
    );
  }
}

export function buildEmbeddingPayload(
  modelId: string,
  text: string,
  inputType: 'search_document' | 'search_query' = 'search_query',
): { body: Record<string, unknown>; family: 'cohere' | 'titan' } {
  if (modelId.startsWith('cohere.')) {
    return {
      family: 'cohere',
      body: {
        texts: [text],
        input_type: inputType,
        truncate: 'END',
      },
    };
  }

  if (modelId.startsWith('amazon.titan-embed-text-v2')) {
    return {
      family: 'titan',
      body: {
        inputText: text,
        dimensions: EXPECTED_EMBEDDING_DIMENSIONS,
        normalize: true,
      },
    };
  }

  throw new ProbeError(
    'UnsupportedEmbeddingModel',
    `Unsupported embedding model family: ${modelId}`,
  );
}

export function extractEmbeddingVector(
  family: 'cohere' | 'titan',
  rawJson: unknown,
): number[] {
  let candidate: unknown;

  if (rawJson && typeof rawJson === 'object') {
    if (family === 'cohere') {
      const embeddings = (rawJson as { embeddings?: unknown }).embeddings;
      if (Array.isArray(embeddings)) {
        candidate = embeddings[0];
      }
    } else {
      candidate = (rawJson as { embedding?: unknown }).embedding;
    }
  }

  if (
    !Array.isArray(candidate) ||
    candidate.length !== EXPECTED_EMBEDDING_DIMENSIONS ||
    !candidate.every((value) => typeof value === 'number' && Number.isFinite(value))
  ) {
    throw new ProbeError(
      'InvalidEmbeddingVector',
      `Expected ${EXPECTED_EMBEDDING_DIMENSIONS} finite numeric embedding dimensions.`,
    );
  }

  return candidate;
}

const SAFE_ERROR_CODE_PATTERN = /^[A-Za-z0-9_.-]{1,64}$/;

export function sanitizeErrorCode(error: unknown): string {
  if (error && typeof error === 'object') {
    const record = error as {
      name?: unknown;
      $metadata?: { httpStatusCode?: unknown };
    };
    if (
      typeof record.name === 'string' &&
      record.name !== 'Error' &&
      SAFE_ERROR_CODE_PATTERN.test(record.name)
    ) {
      return record.name;
    }
    const status = record.$metadata?.httpStatusCode;
    if (typeof status === 'number' && Number.isInteger(status) && status >= 100 && status <= 599) {
      return `Http${status}`;
    }
  }
  return 'UnknownError';
}

function elapsedMs(startedAt: number): number {
  return Math.max(0, Math.round((performance.now() - startedAt) * 100) / 100);
}

async function runCheck(
  fn: () => Promise<Omit<ProbeCheckResult, 'ok' | 'latencyMs'>>,
): Promise<ProbeCheckResult> {
  const startedAt = performance.now();
  try {
    const extra = await fn();
    return {
      ok: true,
      latencyMs: elapsedMs(startedAt),
      ...extra,
    };
  } catch (error) {
    return {
      ok: false,
      latencyMs: elapsedMs(startedAt),
      errorCode: sanitizeErrorCode(error),
    };
  }
}

export async function runAwsLiveProbes(
  config: AwsProbeConfig,
  clients?: AwsProbeClients,
): Promise<AwsProbeReport> {
  const s3Presign =
    clients?.s3Presign ??
    (async ({ region, bucket, key, contentType, expiresIn }) => {
      const s3 = new S3Client({ region });
      return getSignedUrl(
        s3,
        new PutObjectCommand({ Bucket: bucket, Key: key, ContentType: contentType }),
        { expiresIn },
      );
    });

  const transcribeList =
    clients?.transcribeList ??
    (async ({ region, maxResults }) => {
      const transcribe = new TranscribeClient({ region });
      return transcribe.send(new ListTranscriptionJobsCommand({ MaxResults: maxResults }));
    });

  const bedrockConverse =
    clients?.bedrockConverse ??
    (async ({ region, modelId, messages, inferenceConfig }) => {
      const bedrock = new BedrockRuntimeClient({ region });
      return bedrock.send(
        new ConverseCommand({
          modelId,
          messages,
          inferenceConfig,
        }),
      );
    });

  const bedrockInvoke =
    clients?.bedrockInvoke ??
    (async ({ region, modelId, contentType, accept, body }) => {
      const bedrock = new BedrockRuntimeClient({ region });
      return bedrock.send(
        new InvokeModelCommand({
          modelId,
          contentType,
          accept,
          body: new TextEncoder().encode(body),
        }),
      );
    });

  const rdsExecute =
    clients?.rdsExecute ??
    (async ({ region, resourceArn, secretArn, database, sql }) => {
      const rds = new RDSDataClient({ region });
      return rds.send(
        new ExecuteStatementCommand({
          resourceArn,
          secretArn,
          database,
          sql,
        }),
      );
    });

  const s3Promise: Promise<ProbeCheckResult> = !config.evidenceBucketName
    ? Promise.resolve({
        ok: false,
        latencyMs: 0,
        skipped: true,
        errorCode: 'BucketNotConfigured',
      })
    : runCheck(async () => {
        const signedUrl = await s3Presign({
          region: config.region,
          bucket: config.evidenceBucketName as string,
          key: `evidence/raw/health-probe/${Date.now()}.txt`,
          contentType: 'text/plain',
          expiresIn: 60,
        });
        if (typeof signedUrl !== 'string' || !signedUrl.startsWith('https://')) {
          throw new ProbeError('InvalidPresignedUrl', 'Presigned URL must start with https://');
        }
        // Never return or log the signed URL query string.
        return {};
      });

  const transcribePromise: Promise<ProbeCheckResult> = runCheck(async () => {
    // Enforce the Transcribe multi-language compatibility guardrail even on probe setup.
    assertTranscribeOptionsSafe({ identifyMultipleLanguages: true });
    await transcribeList({ region: config.region, maxResults: 1 });
    return {};
  });

  const bedrockConversePromise: Promise<ProbeCheckResult> = runCheck(async () => {
    const response = await bedrockConverse({
      region: config.bedrockRegion,
      modelId: config.visionModelId,
      messages: [{ role: 'user', content: [{ text: 'ping' }] }],
      inferenceConfig: { maxTokens: 16, temperature: 0 },
    });
    const reply = response.output?.message?.content?.[0]?.text;
    if (typeof reply !== 'string' || reply.trim().length === 0) {
      throw new ProbeError('EmptyConverseResponse', 'Bedrock Converse returned empty text.');
    }
    return {};
  });

  const bedrockEmbeddingPromise: Promise<ProbeCheckResult> = runCheck(async () => {
    const { body, family } = buildEmbeddingPayload(
      config.embedModelId,
      'civiclens health check',
    );
    const response = await bedrockInvoke({
      region: config.bedrockRegion,
      modelId: config.embedModelId,
      contentType: 'application/json',
      accept: 'application/json',
      body: JSON.stringify(body),
    });
    if (!(response.body instanceof Uint8Array)) {
      throw new ProbeError('EmptyEmbeddingResponse', 'Bedrock InvokeModel returned no body.');
    }
    const decoded = new TextDecoder().decode(response.body);
    const parsed: unknown = JSON.parse(decoded);
    const vector = extractEmbeddingVector(family, parsed);
    return { dimensions: vector.length };
  });

  const auroraPromise: Promise<ProbeCheckResult> =
    !config.auroraClusterArn || !config.auroraSecretArn
      ? Promise.resolve({
          ok: false,
          latencyMs: 0,
          skipped: true,
          errorCode: 'AuroraNotConfigured',
        })
      : runCheck(async () => {
          await rdsExecute({
            region: config.region,
            resourceArn: config.auroraClusterArn as string,
            secretArn: config.auroraSecretArn as string,
            database: config.auroraDatabaseName,
            sql: 'SELECT 1',
          });
          return {};
        });

  const [s3, transcribe, bedrockConverseResult, bedrockEmbedding, auroraDataApi] =
    await Promise.all([
      s3Promise,
      transcribePromise,
      bedrockConversePromise,
      bedrockEmbeddingPromise,
      auroraPromise,
    ]);

  const ok =
    s3.ok &&
    transcribe.ok &&
    bedrockConverseResult.ok &&
    bedrockEmbedding.ok &&
    auroraDataApi.ok;

  return {
    ok,
    checks: {
      s3,
      transcribe,
      bedrockConverse: bedrockConverseResult,
      bedrockEmbedding,
      auroraDataApi,
    },
  };
}
