import {
  BedrockRuntimeClient,
  ConverseCommand,
} from '@aws-sdk/client-bedrock-runtime';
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
import { z } from 'zod';

import {
  DELHI_NCR_LAT_MAX,
  DELHI_NCR_LAT_MIN,
  DELHI_NCR_LNG_MAX,
  DELHI_NCR_LNG_MIN,
  VoiceLanguageHintSchema,
} from '../../../src/core/domain/report-intake';
import { SafeIdSchema } from '../../../src/core/domain/types';
import {
  runAiPipelineJob,
  type AiPipelineJobEvent,
} from '../../../src/lib/aws/ai-pipeline-core';
import { sanitizeErrorCode } from '../../../src/lib/aws/health-probe-core';

const PipelineEventSchema = z
  .object({
    jobId: SafeIdSchema,
    ownerUserId: z.string().regex(/^[a-zA-Z0-9_-]{1,128}$/),
    stage: z.enum(['transcribe', 'classify']),
    audioKey: z.string().min(1).max(512).optional(),
    photoKey: z.string().min(1).max(512).optional(),
    photoFileName: z.string().max(255).optional(),
    languageHint: VoiceLanguageHintSchema.optional(),
    descriptionText: z.string().max(2000).optional(),
    editedTranscript: z.string().max(4000).optional(),
    lat: z.number().min(DELHI_NCR_LAT_MIN).max(DELHI_NCR_LAT_MAX).optional(),
    lng: z.number().min(DELHI_NCR_LNG_MIN).max(DELHI_NCR_LNG_MAX).optional(),
    createdAtIso: z.string().datetime().optional(),
  })
  .strict();

export interface AiPipelineHandlerResponse {
  statusCode: number;
  body: string;
}

/**
 * Async AWS Lambda handler for CivicLens AI pipeline (civiclens-ai-pipeline).
 * Uses least-privilege IAM provisioned in amplify/backend.ts (Phase 2 patch 2e245c0):
 * - s3:GetObject / s3:PutObject (NO s3:HeadObject)
 * - transcribe:StartTranscriptionJob / GetTranscriptionJob
 * - bedrock:InvokeModel (NO bedrock:Converse change needed)
 *
 * IMPORTANT AWS Transcribe API constraint:
 * Do NOT combine `IdentifyMultipleLanguages: true` with `ContentRedaction`
 * or `ModelSettings.LanguageModelName` in StartTranscriptionJob requests.
 * AWS Transcribe rejects custom language models with multi-language ID and
 * skips PII redaction for `hi-IN` / `en-IN` — CivicLens handles PII stripping
 * in its own DTO/redaction layer instead.
 */
export async function handler(
  rawEvent: unknown,
): Promise<AiPipelineHandlerResponse> {
  const parsed = PipelineEventSchema.safeParse(rawEvent);
  if (!parsed.success) {
    return {
      statusCode: 400,
      body: JSON.stringify({
        ok: false,
        errorCode: 'InvalidPipelineEvent',
      }),
    };
  }

  const bucket = process.env.EVIDENCE_BUCKET_NAME?.trim();
  const awsRegion = process.env.AWS_REGION?.trim() || 'ap-south-1';
  const bedrockRegion = process.env.BEDROCK_REGION?.trim() || awsRegion;
  const visionModelId =
    process.env.BEDROCK_VISION_MODEL_ID?.trim() || 'amazon.nova-lite-v1:0';
  const strictTools = process.env.BEDROCK_STRICT_TOOLS?.trim() !== 'false';

  if (!bucket) {
    return {
      statusCode: 500,
      body: JSON.stringify({
        ok: false,
        errorCode: 'BucketNotConfigured',
      }),
    };
  }

  try {
    const s3 = new S3Client({ region: awsRegion });
    const transcribe = new TranscribeClient({ region: awsRegion });
    const bedrock = new BedrockRuntimeClient({ region: bedrockRegion });

    const event: AiPipelineJobEvent = parsed.data;
    const result = await runAiPipelineJob(
      event,
      {
        bucket,
        bedrockRegion,
        visionModelId,
        strictTools,
      },
      {
        s3GetObject: (input) => s3.send(new GetObjectCommand(input)),
        s3PutObject: (input) => s3.send(new PutObjectCommand(input)),
        transcribeStart: (input) =>
          transcribe.send(new StartTranscriptionJobCommand(input)),
        transcribeGet: (input) =>
          transcribe.send(new GetTranscriptionJobCommand(input)),
        bedrockConverse: (input) => bedrock.send(new ConverseCommand(input)),
      },
    );

    return {
      statusCode: result.status === 'failed' ? 500 : 200,
      body: JSON.stringify({
        ok: result.status !== 'failed',
        jobId: result.jobId,
        status: result.status,
        ...(result.errorCode ? { errorCode: result.errorCode } : {}),
      }),
    };
  } catch (error) {
    const errorCode = sanitizeErrorCode(error);
    return {
      statusCode: 500,
      body: JSON.stringify({
        ok: false,
        errorCode,
      }),
    };
  }
}
