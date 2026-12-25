import 'server-only';

import { createHash } from 'node:crypto';

import {
  BedrockRuntimeClient,
  ConverseCommand,
  InvokeModelCommand,
} from '@aws-sdk/client-bedrock-runtime';
import { InvokeCommand, LambdaClient } from '@aws-sdk/client-lambda';
import {
  GetObjectCommand,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import {
  GetTranscriptionJobCommand,
  StartTranscriptionJobCommand,
  TranscribeClient,
} from '@aws-sdk/client-transcribe';

import {
  CLOSING_PHOTO_PROMPT_VERSION,
  type ClosingPhotoAssessment,
  type ClosingPhotoProvenance,
} from '@/core/domain/moderation';
import {
  detectMediaMimeFromBytes,
  PROMPT_VERSION,
  type AiProvenance,
  type PhotoMimeType,
  type ReportJobRecord,
} from '@/core/domain/report-intake';
import type { PortResult } from '@/core/domain/types';
import type { AiPipelinePort, StoragePort } from '@/core/ports';
import {
  buildConverseExtractInput,
  parseConverseExtractResponse,
  runAiPipelineJob,
  verifyClosingPhotoWithClients,
  type AiPipelineJobEvent,
} from '@/lib/aws/ai-pipeline-core';
import {
  buildEmbeddingPayload,
  extractEmbeddingVector,
  sanitizeErrorCode,
} from '@/lib/aws/health-probe-core';
import { parseAppEnv, resolveBedrockRegion } from '@/lib/env';

export const TITAN_EMBED_FALLBACK_MODEL_ID = 'amazon.titan-embed-text-v2:0';

const EMBEDDING_FALLBACK_ERROR_CODES = new Set([
  'AccessDeniedException',
  'ResourceNotFoundException',
  'ValidationException',
]);

const MAX_EMBEDDING_INPUT_CHARS = 1500;

async function invokeSingleEmbeddingModel(
  modelId: string,
  clippedText: string,
  inputType: 'search_document' | 'search_query',
  send: (command: InvokeModelCommand) => Promise<{ body?: Uint8Array }>,
): Promise<number[]> {
  const { body, family } = buildEmbeddingPayload(modelId, clippedText, inputType);
  const response = await send(
    new InvokeModelCommand({
      modelId,
      contentType: 'application/json',
      accept: 'application/json',
      body: new TextEncoder().encode(JSON.stringify(body)),
    }),
  );

  if (!(response.body instanceof Uint8Array)) {
    const emptyError = new Error('Bedrock InvokeModel returned an empty body.');
    emptyError.name = 'EmptyEmbeddingResponse';
    throw emptyError;
  }

  const decoded = new TextDecoder().decode(response.body);
  const parsed: unknown = JSON.parse(decoded);
  return extractEmbeddingVector(family, parsed);
}

/**
 * Pure testable Bedrock embedding helper (D-09, D-10).
 * Uses InvokeModelCommand strictly (never ConverseCommand) with
 * Cohere Embed Multilingual v3 primary and Titan Text Embeddings v2 fallback.
 * Always returns the actual succeeded modelId and never falls back to mock vectors.
 */
export async function generateBedrockEmbeddingWithClient(input: {
  text: string;
  inputType?: 'search_document' | 'search_query';
  primaryModelId: string;
  send: (command: InvokeModelCommand) => Promise<{ body?: Uint8Array }>;
}): Promise<
  PortResult<{
    vector: number[];
    modelId: string;
    mode: 'live_aws' | 'demo_fallback';
  }>
> {
  const clippedText = input.text.trim().slice(0, MAX_EMBEDDING_INPUT_CHARS).trim();
  if (!clippedText) {
    return {
      ok: false,
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Embedding text cannot be empty.',
      },
    };
  }

  const inputType = input.inputType ?? 'search_query';

  try {
    const vector = await invokeSingleEmbeddingModel(
      input.primaryModelId,
      clippedText,
      inputType,
      input.send,
    );
    return {
      ok: true,
      data: {
        vector,
        modelId: input.primaryModelId,
        mode: 'live_aws',
      },
    };
  } catch (primaryError) {
    const primaryCode = sanitizeErrorCode(primaryError);

    if (
      EMBEDDING_FALLBACK_ERROR_CODES.has(primaryCode) &&
      input.primaryModelId !== TITAN_EMBED_FALLBACK_MODEL_ID
    ) {
      try {
        const vector = await invokeSingleEmbeddingModel(
          TITAN_EMBED_FALLBACK_MODEL_ID,
          clippedText,
          inputType,
          input.send,
        );
        return {
          ok: true,
          data: {
            vector,
            modelId: TITAN_EMBED_FALLBACK_MODEL_ID,
            mode: 'live_aws',
          },
        };
      } catch (fallbackError) {
        return {
          ok: false,
          error: {
            code: 'UNAVAILABLE',
            message: `Bedrock embedding failed (${sanitizeErrorCode(fallbackError)}).`,
          },
        };
      }
    }

    return {
      ok: false,
      error: {
        code: 'UNAVAILABLE',
        message: `Bedrock embedding failed (${primaryCode}).`,
      },
    };
  }
}

function buildDirectAwsClients(awsRegion: string, bedrockRegion: string) {
  const s3 = new S3Client({ region: awsRegion });
  const transcribe = new TranscribeClient({ region: awsRegion });
  const bedrock = new BedrockRuntimeClient({ region: bedrockRegion });
  return {
    s3GetObject: (input: { Bucket: string; Key: string }) =>
      s3.send(new GetObjectCommand(input)),
    s3PutObject: (input: ConstructorParameters<typeof PutObjectCommand>[0]) =>
      s3.send(new PutObjectCommand(input)),
    transcribeStart: (
      input: ConstructorParameters<typeof StartTranscriptionJobCommand>[0],
    ) => transcribe.send(new StartTranscriptionJobCommand(input)),
    transcribeGet: (input: { TranscriptionJobName: string }) =>
      transcribe.send(new GetTranscriptionJobCommand(input)),
    bedrockConverse: (
      input: ConstructorParameters<typeof ConverseCommand>[0],
    ) => bedrock.send(new ConverseCommand(input)),
  };
}

/**
 * Live AWS Bedrock / Transcribe / Lambda AiPipelinePort (AI_MODE=bedrock).
 * Dispatches asynchronously via Lambda InvocationType: 'Event' when
 * AI_PIPELINE_FUNCTION_NAME is configured, otherwise executes
 * runAiPipelineJob directly against live AWS SDK clients.
 * Never silently falls back to local mock adapters on error.
 */
export function createBedrockAiPipelinePort(
  storage: StoragePort,
): AiPipelinePort {
  return {
    async classifyReport(input) {
      const extracted = await this.extractStructuredReport?.({
        descriptionText: input.text,
        lat: 28.6139,
        lng: 77.209,
      });
      if (!extracted) {
        return {
          ok: false,
          error: {
            code: 'UNAVAILABLE',
            message: 'Bedrock extraction is not initialized.',
          },
        };
      }
      if (!extracted.ok) {
        return extracted;
      }
      return {
        ok: true,
        data: {
          category: extracted.data.extraction.category,
          severity: extracted.data.extraction.severity,
          normalizedTitleEn: extracted.data.extraction.normalizedTitleEn,
          mode: 'live_aws',
        },
      };
    },

    async transcribeVoice(input) {
      const job = await this.dispatchTranscribeJob?.({
        jobId: crypto.randomUUID(),
        ownerUserId: 'server-direct',
        audioKey: input.storageKey,
        languageHint: input.languageHint,
      });
      if (!job) {
        return {
          ok: false,
          error: {
            code: 'UNAVAILABLE',
            message: 'Transcribe dispatch is not initialized.',
          },
        };
      }
      if (!job.ok) {
        return job;
      }
      if (job.data.status !== 'transcript_ready' || !job.data.transcribeResult) {
        return {
          ok: false,
          error: {
            code: 'UNAVAILABLE',
            message: `Transcription did not complete synchronously (${job.data.errorCode ?? job.data.status}).`,
          },
        };
      }
      return {
        ok: true,
        data: {
          transcript: job.data.transcribeResult.transcript,
          detectedLanguage: job.data.transcribeResult.detectedLanguage,
        },
      };
    },

    async generateEmbedding(input) {
      const env = parseAppEnv();
      const bedrock = new BedrockRuntimeClient({
        region: resolveBedrockRegion(env),
      });
      return generateBedrockEmbeddingWithClient({
        text: input.text,
        inputType: input.inputType,
        primaryModelId: env.BEDROCK_EMBED_MODEL_ID,
        send: (command) => bedrock.send(command),
      });
    },

    async extractStructuredReport(input) {
      const env = parseAppEnv();
      const bedrockRegion = resolveBedrockRegion(env);
      const bedrock = new BedrockRuntimeClient({ region: bedrockRegion });

      try {
        const commandInput = buildConverseExtractInput({
          modelId: env.BEDROCK_VISION_MODEL_ID,
          descriptionText: input.descriptionText,
          editedTranscript: input.editedTranscript,
          photoBytes: input.photoBytes,
          photoMimeType: input.photoMimeType,
          lat: input.lat,
          lng: input.lng,
          strictTools: env.BEDROCK_STRICT_TOOLS,
        });
        const response = await bedrock.send(new ConverseCommand(commandInput));
        const extraction = parseConverseExtractResponse(response);
        const provenance: AiProvenance = {
          modelId: env.BEDROCK_VISION_MODEL_ID,
          promptVersion: PROMPT_VERSION,
          mode: 'live_aws',
          confidence: extraction.confidence,
          factors: extraction.factors,
          humanEditedFields: [],
        };
        return {
          ok: true,
          data: { extraction, provenance },
        };
      } catch (error) {
        return {
          ok: false,
          error: {
            code: 'UNAVAILABLE',
            message: `Bedrock extraction failed (${sanitizeErrorCode(error)}).`,
          },
        };
      }
    },

    async dispatchTranscribeJob(input) {
      const env = parseAppEnv();
      if (!env.EVIDENCE_BUCKET_NAME) {
        return {
          ok: false,
          error: {
            code: 'UNAVAILABLE',
            message: 'EVIDENCE_BUCKET_NAME is required for live AWS transcription.',
          },
        };
      }

      const nowIso = new Date().toISOString();
      const initialRecord: ReportJobRecord = {
        jobId: input.jobId,
        ownerUserId: input.ownerUserId,
        stage: 'transcribe',
        status: 'transcribing',
        audioKey: input.audioKey,
        languageHint: input.languageHint,
        createdAtIso: nowIso,
        updatedAtIso: nowIso,
      };

      if (storage.putJobRecord) {
        const saved = await storage.putJobRecord(initialRecord);
        if (!saved.ok) return saved;
      }

      const event: AiPipelineJobEvent = {
        jobId: input.jobId,
        ownerUserId: input.ownerUserId,
        stage: 'transcribe',
        audioKey: input.audioKey,
        languageHint: input.languageHint,
        createdAtIso: nowIso,
      };

      if (env.AI_PIPELINE_FUNCTION_NAME) {
        try {
          const lambda = new LambdaClient({ region: env.AWS_REGION });
          await lambda.send(
            new InvokeCommand({
              FunctionName: env.AI_PIPELINE_FUNCTION_NAME,
              InvocationType: 'Event',
              Payload: new TextEncoder().encode(JSON.stringify(event)),
            }),
          );
          return { ok: true, data: initialRecord };
        } catch (error) {
          const errorCode = sanitizeErrorCode(error);
          const failedRecord: ReportJobRecord = {
            ...initialRecord,
            status: 'failed',
            errorCode,
            errorMessage: `Failed to dispatch AI pipeline Lambda (${errorCode}).`,
            updatedAtIso: new Date().toISOString(),
          };
          await storage.putJobRecord?.(failedRecord);
          return {
            ok: false,
            error: {
              code: 'UNAVAILABLE',
              message: `Failed to dispatch transcription Lambda (${errorCode}).`,
            },
          };
        }
      }

      const result = await runAiPipelineJob(
        event,
        {
          bucket: env.EVIDENCE_BUCKET_NAME,
          bedrockRegion: resolveBedrockRegion(env),
          visionModelId: env.BEDROCK_VISION_MODEL_ID,
          strictTools: env.BEDROCK_STRICT_TOOLS,
        },
        buildDirectAwsClients(env.AWS_REGION, resolveBedrockRegion(env)),
      );
      return { ok: true, data: result };
    },

    async dispatchAnalyzeJob(input) {
      const env = parseAppEnv();
      if (!env.EVIDENCE_BUCKET_NAME) {
        return {
          ok: false,
          error: {
            code: 'UNAVAILABLE',
            message: 'EVIDENCE_BUCKET_NAME is required for live AWS analysis.',
          },
        };
      }

      const nowIso = new Date().toISOString();
      const initialRecord: ReportJobRecord = {
        jobId: input.jobId,
        ownerUserId: input.ownerUserId,
        stage: 'analyze',
        status: 'analyzing',
        ...(input.photoKey ? { photoKey: input.photoKey } : {}),
        ...(input.audioKey ? { audioKey: input.audioKey } : {}),
        ...(input.photoFileName ? { photoFileName: input.photoFileName } : {}),
        ...(input.languageHint ? { languageHint: input.languageHint } : {}),
        descriptionText: input.descriptionText,
        ...(input.editedTranscript !== undefined
          ? { editedTranscript: input.editedTranscript }
          : {}),
        lat: input.lat,
        lng: input.lng,
        createdAtIso: nowIso,
        updatedAtIso: nowIso,
      };

      if (storage.putJobRecord) {
        const saved = await storage.putJobRecord(initialRecord);
        if (!saved.ok) return saved;
      }

      const event: AiPipelineJobEvent = {
        jobId: input.jobId,
        ownerUserId: input.ownerUserId,
        stage: 'classify',
        ...(input.photoKey ? { photoKey: input.photoKey } : {}),
        ...(input.audioKey ? { audioKey: input.audioKey } : {}),
        ...(input.photoFileName ? { photoFileName: input.photoFileName } : {}),
        ...(input.languageHint ? { languageHint: input.languageHint } : {}),
        descriptionText: input.descriptionText,
        ...(input.editedTranscript !== undefined
          ? { editedTranscript: input.editedTranscript }
          : {}),
        lat: input.lat,
        lng: input.lng,
        createdAtIso: nowIso,
      };

      if (env.AI_PIPELINE_FUNCTION_NAME) {
        try {
          const lambda = new LambdaClient({ region: env.AWS_REGION });
          await lambda.send(
            new InvokeCommand({
              FunctionName: env.AI_PIPELINE_FUNCTION_NAME,
              InvocationType: 'Event',
              Payload: new TextEncoder().encode(JSON.stringify(event)),
            }),
          );
          return { ok: true, data: initialRecord };
        } catch (error) {
          const errorCode = sanitizeErrorCode(error);
          const failedRecord: ReportJobRecord = {
            ...initialRecord,
            status: 'failed',
            errorCode,
            errorMessage: `Failed to dispatch AI pipeline Lambda (${errorCode}).`,
            updatedAtIso: new Date().toISOString(),
          };
          await storage.putJobRecord?.(failedRecord);
          return {
            ok: false,
            error: {
              code: 'UNAVAILABLE',
              message: `Failed to dispatch analysis Lambda (${errorCode}).`,
            },
          };
        }
      }

      const result = await runAiPipelineJob(
        event,
        {
          bucket: env.EVIDENCE_BUCKET_NAME,
          bedrockRegion: resolveBedrockRegion(env),
          visionModelId: env.BEDROCK_VISION_MODEL_ID,
          strictTools: env.BEDROCK_STRICT_TOOLS,
        },
        buildDirectAwsClients(env.AWS_REGION, resolveBedrockRegion(env)),
      );
      return { ok: true, data: result };
    },

    async verifyClosingPhoto(input) {
      const env = parseAppEnv();
      const bedrockRegion = resolveBedrockRegion(env);
      const closingMime = detectMediaMimeFromBytes(input.closingPhotoBytes);
      const isPhotoMime = (
        mime: string | null | undefined,
      ): mime is PhotoMimeType =>
        mime === 'image/jpeg' || mime === 'image/png' || mime === 'image/webp';

      const closingSha = createHash('sha256')
        .update(input.closingPhotoBytes)
        .digest('hex');

      let isExactDuplicate = false;
      let originalPhotoBytes: Uint8Array | undefined;
      let originalPhotoMimeType: PhotoMimeType | undefined;

      for (const existing of input.existingEvidenceImages ?? []) {
        const existingSha = createHash('sha256')
          .update(existing.bytes)
          .digest('hex');
        if (existingSha === closingSha) {
          isExactDuplicate = true;
        }
        if (!originalPhotoBytes) {
          const detected = detectMediaMimeFromBytes(existing.bytes);
          if (isPhotoMime(detected)) {
            originalPhotoBytes = existing.bytes;
            originalPhotoMimeType = detected;
          }
        }
      }

      if (!isPhotoMime(closingMime)) {
        const assessment: ClosingPhotoAssessment = {
          assessment: 'warning',
          flags: isExactDuplicate
            ? ['blank_or_dark', 'low_clarity', 'recycled_or_duplicate']
            : ['blank_or_dark', 'low_clarity'],
          rationale:
            'Closing photo bytes did not match a valid JPEG, PNG, or WebP image header.',
          confidence: 0.9,
          factors: ['magic_bytes_invalid'],
        };
        const provenance: ClosingPhotoProvenance = {
          modelId: env.BEDROCK_VISION_MODEL_ID,
          promptVersion: CLOSING_PHOTO_PROMPT_VERSION,
          mode: 'live_aws',
          confidence: assessment.confidence,
          factors: assessment.factors,
          isHumanOverridden: false,
          overrideNote: null,
        };
        return { ok: true, data: { assessment, provenance } };
      }

      try {
        const bedrock = new BedrockRuntimeClient({ region: bedrockRegion });
        const result = await verifyClosingPhotoWithClients(
          {
            title: input.title,
            summaryEn: input.summaryEn,
            category: input.category,
            areaLabel: input.areaLabel,
            closingPhotoBytes: input.closingPhotoBytes,
            closingPhotoMimeType: closingMime,
            originalPhotoBytes,
            originalPhotoMimeType,
            isExactDuplicate,
          },
          {
            visionModelId: env.BEDROCK_VISION_MODEL_ID,
            strictTools: env.BEDROCK_STRICT_TOOLS,
          },
          {
            bedrockConverse: (cmd) => bedrock.send(new ConverseCommand(cmd)),
          },
        );
        return { ok: true, data: result };
      } catch (error) {
        return {
          ok: false,
          error: {
            code: 'UNAVAILABLE',
            message: `Bedrock closing-photo verification failed (${sanitizeErrorCode(error)}).`,
          },
        };
      }
    },
  };
}
