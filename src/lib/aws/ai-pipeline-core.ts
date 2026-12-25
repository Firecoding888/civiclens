import type {
  ConverseCommandInput,
  ConverseCommandOutput,
  ImageFormat,
} from '@aws-sdk/client-bedrock-runtime';
import type {
  GetObjectCommandOutput,
  PutObjectCommandInput,
} from '@aws-sdk/client-s3';
import type {
  GetTranscriptionJobCommandOutput,
  StartTranscriptionJobCommandInput,
} from '@aws-sdk/client-transcribe';
import type { DocumentType } from '@smithy/types';

import {
  CLOSING_PHOTO_PROMPT_VERSION,
  CLOSING_PHOTO_TOOL_NAME,
  ClosingPhotoAssessmentSchema,
  buildClosingPhotoPrompt,
  buildClosingPhotoToolJsonSchema,
  type ClosingPhotoAssessment,
  type ClosingPhotoFlag,
  type ClosingPhotoProvenance,
} from '../../core/domain/moderation';
import {
  AiExtractionSchema,
  buildBedrockToolJsonSchema,
  buildReportExtractionPrompt,
  buildScopedJobKey,
  DELHI_NCR_LAT_MAX,
  DELHI_NCR_LAT_MIN,
  DELHI_NCR_LNG_MAX,
  DELHI_NCR_LNG_MIN,
  detectMediaMimeFromBytes,
  PHOTO_MAX_BYTES,
  PROMPT_VERSION,
  ReportJobRecordSchema,
  sanitizeOwnerEntityId,
  transcribeMediaFormatForKey,
  validateScopedStorageKey,
  verifyMediaMagicBytes,
  type AiExtraction,
  type AiProvenance,
  type PhotoMimeType,
  type ReportJobRecord,
  type VoiceLanguageHint,
} from '../../core/domain/report-intake';
import type { IssueCategory } from '../../core/domain/types';
import {
  assertTranscribeOptionsSafe,
  sanitizeErrorCode,
} from './health-probe-core';

export const TRANSCRIBE_MODEL_ID = 'amazon-transcribe-batch';
export const TRANSCRIBE_OUTPUT_MAX_BYTES = 2 * 1024 * 1024;
export const EXTRACT_TOOL_NAME = 'extract_civic_report';

export class PipelineError extends Error {
  constructor(code: string, message: string) {
    super(message);
    this.name = code;
  }
}

export interface AiPipelineJobEvent {
  jobId: string;
  ownerUserId: string;
  stage: 'transcribe' | 'classify';
  audioKey?: string;
  photoKey?: string;
  photoFileName?: string;
  languageHint?: VoiceLanguageHint;
  descriptionText?: string;
  editedTranscript?: string;
  lat?: number;
  lng?: number;
  createdAtIso?: string;
}

export interface AiPipelineConfig {
  bucket: string;
  bedrockRegion: string;
  visionModelId: string;
  strictTools?: boolean;
  maxPollAttempts?: number;
  pollIntervalMs?: number;
}

export interface AiPipelineClients {
  s3GetObject: (input: {
    Bucket: string;
    Key: string;
  }) => Promise<{
    Body?: GetObjectCommandOutput['Body'] | Uint8Array;
    ContentLength?: number;
    ContentType?: string;
  }>;
  s3PutObject: (input: PutObjectCommandInput) => Promise<unknown>;
  transcribeStart: (input: StartTranscriptionJobCommandInput) => Promise<unknown>;
  transcribeGet: (input: {
    TranscriptionJobName: string;
  }) => Promise<Pick<GetTranscriptionJobCommandOutput, 'TranscriptionJob'>>;
  bedrockConverse: (
    input: ConverseCommandInput,
  ) => Promise<Pick<ConverseCommandOutput, 'output'>>;
  sleep?: (ms: number) => Promise<void>;
}

const IMAGE_FORMAT_MAP: Record<PhotoMimeType, ImageFormat> = {
  'image/jpeg': 'jpeg',
  'image/png': 'png',
  'image/webp': 'webp',
};

const PHOTO_MIME_ALLOWED = new Set<string>([
  'image/jpeg',
  'image/png',
  'image/webp',
]);

export function buildTranscribeOutputKey(jobId: string): string {
  if (!/^[a-zA-Z0-9_-]{1,64}$/.test(jobId)) {
    throw new PipelineError('InvalidJobId', 'Invalid transcription job ID.');
  }
  return `transcribe/output/${jobId}.json`;
}

export function buildTranscriptionJobName(jobId: string): string {
  if (!/^[a-zA-Z0-9_-]{1,64}$/.test(jobId)) {
    throw new PipelineError('InvalidJobId', 'Invalid transcription job ID.');
  }
  return `civiclens-${jobId}`;
}

/**
 * Builds an AWS Transcribe Batch StartTranscriptionJob input.
 * Strictly honors D-09 and AWS Transcribe API rules:
 * - When languageHint === 'auto': sets IdentifyMultipleLanguages: true and
 *   LanguageOptions: ['hi-IN', 'en-IN'], and OMITS LanguageCode, ContentRedaction,
 *   and ModelSettings.
 * - When languageHint is 'hi-IN' or 'en-IN': sets LanguageCode and OMITS
 *   IdentifyMultipleLanguages and LanguageOptions.
 */
export function buildStartTranscriptionJobInput(input: {
  jobId: string;
  bucket: string;
  audioKey: string;
  languageHint: VoiceLanguageHint;
}): StartTranscriptionJobCommandInput {
  if (!input.bucket || input.bucket.trim().length === 0) {
    throw new PipelineError('BucketNotConfigured', 'Evidence bucket is not configured.');
  }
  if (!validateScopedStorageKey(input.audioKey, 'audio')) {
    throw new PipelineError('InvalidAudioKey', 'Invalid scoped audio storage key.');
  }
  const mediaFormat = transcribeMediaFormatForKey(input.audioKey);
  if (!mediaFormat) {
    throw new PipelineError('UnsupportedAudioFormat', 'Unsupported audio container format.');
  }

  const base: StartTranscriptionJobCommandInput = {
    TranscriptionJobName: buildTranscriptionJobName(input.jobId),
    Media: {
      MediaFileUri: `s3://${input.bucket}/${input.audioKey}`,
    },
    MediaFormat: mediaFormat,
    OutputBucketName: input.bucket,
    OutputKey: buildTranscribeOutputKey(input.jobId),
  };

  if (input.languageHint === 'auto') {
    assertTranscribeOptionsSafe({ identifyMultipleLanguages: true });
    return {
      ...base,
      IdentifyMultipleLanguages: true,
      LanguageOptions: ['hi-IN', 'en-IN'],
    };
  }

  return {
    ...base,
    LanguageCode: input.languageHint,
  };
}

/**
 * Parses raw Amazon Transcribe JSON output fetched directly from S3 OutputKey.
 * Never fetches TranscriptFileUri over HTTP.
 */
export function extractTranscribeOutput(rawJson: unknown): {
  transcript: string;
  detectedLanguage: string;
  confidence: number;
} {
  if (!rawJson || typeof rawJson !== 'object') {
    throw new PipelineError('EmptyTranscript', 'Transcribe output JSON is invalid.');
  }

  const record = rawJson as {
    LanguageCode?: unknown;
    results?: {
      transcripts?: Array<{ transcript?: unknown }>;
      language_identification?: Array<{ code?: unknown; score?: unknown }>;
      items?: Array<{
        alternatives?: Array<{ confidence?: unknown }>;
      }>;
    };
  };

  const transcriptRaw = record.results?.transcripts?.[0]?.transcript;
  const transcript = typeof transcriptRaw === 'string' ? transcriptRaw.trim() : '';
  if (transcript.length === 0) {
    throw new PipelineError('EmptyTranscript', 'Transcribe returned an empty transcript.');
  }

  const topLang = record.results?.language_identification?.[0];
  let detectedLanguage = 'unknown';
  if (typeof topLang?.code === 'string' && topLang.code.trim().length > 0) {
    detectedLanguage = topLang.code.trim();
  } else if (typeof record.LanguageCode === 'string' && record.LanguageCode.trim().length > 0) {
    detectedLanguage = record.LanguageCode.trim();
  }

  let confidence: number | null = null;
  if (topLang?.score !== undefined && topLang?.score !== null) {
    const score = Number(topLang.score);
    if (Number.isFinite(score)) {
      confidence = Math.min(1, Math.max(0, score));
    }
  }

  if (confidence === null && Array.isArray(record.results?.items)) {
    const scores: number[] = [];
    for (const item of record.results.items) {
      const rawConf = item?.alternatives?.[0]?.confidence;
      if (rawConf === undefined || rawConf === null) continue;
      const parsed = Number(rawConf);
      if (Number.isFinite(parsed) && parsed >= 0 && parsed <= 1) {
        scores.push(parsed);
      }
    }
    if (scores.length > 0) {
      const avg = scores.reduce((sum, v) => sum + v, 0) / scores.length;
      confidence = Math.round(avg * 1000) / 1000;
    }
  }

  return {
    transcript,
    detectedLanguage,
    confidence: confidence ?? 0.85,
  };
}

/**
 * Builds a Bedrock ConverseCommand input for multimodal structured extraction.
 * Wraps untrusted user inputs in escaped XML tags, attaches raw photo bytes,
 * strips `$schema` from the JSON tool schema, and enforces forced toolChoice.
 */
export function buildConverseExtractInput(input: {
  modelId: string;
  descriptionText: string;
  editedTranscript?: string;
  photoBytes?: Uint8Array;
  photoMimeType?: PhotoMimeType;
  lat: number;
  lng: number;
  strictTools?: boolean;
}): ConverseCommandInput {
  const hasPhoto = Boolean(input.photoBytes && input.photoMimeType);
  const prompt = buildReportExtractionPrompt({
    descriptionText: input.descriptionText,
    editedTranscript: input.editedTranscript,
    lat: input.lat,
    lng: input.lng,
    hasPhoto,
  });

  const userContent: NonNullable<
    NonNullable<ConverseCommandInput['messages']>[number]['content']
  > = [];

  if (input.photoBytes && input.photoMimeType) {
    userContent.push({
      image: {
        format: IMAGE_FORMAT_MAP[input.photoMimeType],
        source: {
          bytes: input.photoBytes,
        },
      },
    });
  }

  userContent.push({
    text: prompt.user,
  });

  const jsonSchema = buildBedrockToolJsonSchema() as DocumentType;

  return {
    modelId: input.modelId,
    system: [{ text: prompt.system }],
    messages: [
      {
        role: 'user',
        content: userContent,
      },
    ],
    toolConfig: {
      tools: [
        {
          toolSpec: {
            name: EXTRACT_TOOL_NAME,
            description:
              'Extract structured, normalized English civic issue report fields from resident photo, text, and voice evidence.',
            inputSchema: {
              json: jsonSchema,
            },
            strict: input.strictTools !== false,
          },
        },
      ],
      toolChoice: {
        tool: {
          name: EXTRACT_TOOL_NAME,
        },
      },
    },
    inferenceConfig: {
      maxTokens: 1024,
      temperature: 0,
    },
  };
}

/**
 * Extracts and strictly validates the `extract_civic_report` toolUse payload
 * from a Bedrock Converse response. Never swallows schema errors.
 */
export function parseConverseExtractResponse(
  response: Pick<ConverseCommandOutput, 'output'>,
): AiExtraction {
  const content = response.output?.message?.content;
  if (!Array.isArray(content)) {
    throw new PipelineError(
      'MissingToolUseOutput',
      'Bedrock Converse response contained no message content.',
    );
  }

  const toolBlock = content.find(
    (block) => block.toolUse?.name === EXTRACT_TOOL_NAME,
  );
  const rawInput = toolBlock?.toolUse?.input;
  if (!toolBlock || rawInput === undefined || rawInput === null) {
    throw new PipelineError(
      'MissingToolUseOutput',
      `Bedrock Converse response omitted required ${EXTRACT_TOOL_NAME} tool output.`,
    );
  }

  const parsed = AiExtractionSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new PipelineError(
      'InvalidExtractionSchema',
      'Bedrock tool output failed strict AiExtractionSchema validation.',
    );
  }

  return parsed.data;
}

/**
 * Builds a Bedrock ConverseCommand input for advisory closing-photo verification.
 * Wraps untrusted issue context in escaped XML tags, attaches the closing photo
 * (and optional original evidence photo), strips `$schema`, and forces strict tool use.
 */
export function buildConverseClosingPhotoInput(input: {
  modelId: string;
  title: string;
  summaryEn: string;
  category: IssueCategory;
  areaLabel: string;
  closingPhotoBytes: Uint8Array;
  closingPhotoMimeType: PhotoMimeType;
  originalPhotoBytes?: Uint8Array;
  originalPhotoMimeType?: PhotoMimeType;
  strictTools?: boolean;
}): ConverseCommandInput {
  const hasOriginalEvidencePhoto = Boolean(
    input.originalPhotoBytes && input.originalPhotoMimeType,
  );
  const prompt = buildClosingPhotoPrompt({
    title: input.title,
    summaryEn: input.summaryEn,
    category: input.category,
    areaLabel: input.areaLabel,
    hasOriginalEvidencePhoto,
  });

  const userContent: NonNullable<
    NonNullable<ConverseCommandInput['messages']>[number]['content']
  > = [];

  if (input.originalPhotoBytes && input.originalPhotoMimeType) {
    userContent.push({ text: 'Original reported evidence photo:' });
    userContent.push({
      image: {
        format: IMAGE_FORMAT_MAP[input.originalPhotoMimeType],
        source: {
          bytes: input.originalPhotoBytes,
        },
      },
    });
  }

  userContent.push({ text: 'Closing proof photo to verify:' });
  userContent.push({
    image: {
      format: IMAGE_FORMAT_MAP[input.closingPhotoMimeType],
      source: {
        bytes: input.closingPhotoBytes,
      },
    },
  });

  userContent.push({ text: prompt.user });

  const jsonSchema = buildClosingPhotoToolJsonSchema() as DocumentType;

  return {
    modelId: input.modelId,
    system: [{ text: prompt.system }],
    messages: [
      {
        role: 'user',
        content: userContent,
      },
    ],
    toolConfig: {
      tools: [
        {
          toolSpec: {
            name: CLOSING_PHOTO_TOOL_NAME,
            description:
              'Provide an advisory consistency assessment comparing a resolution closing photo against the civic issue context and optional original photo.',
            inputSchema: {
              json: jsonSchema,
            },
            strict: input.strictTools !== false,
          },
        },
      ],
      toolChoice: {
        tool: {
          name: CLOSING_PHOTO_TOOL_NAME,
        },
      },
    },
    inferenceConfig: {
      maxTokens: 512,
      temperature: 0,
    },
  };
}

/**
 * Extracts and strictly validates the `verify_closing_photo` toolUse payload
 * from a Bedrock Converse response.
 */
export function parseConverseClosingPhotoResponse(
  response: Pick<ConverseCommandOutput, 'output'>,
): ClosingPhotoAssessment {
  const content = response.output?.message?.content;
  if (!Array.isArray(content)) {
    throw new PipelineError(
      'MissingToolUseOutput',
      'Bedrock Converse response contained no message content.',
    );
  }

  const toolBlock = content.find(
    (block) => block.toolUse?.name === CLOSING_PHOTO_TOOL_NAME,
  );
  const rawInput = toolBlock?.toolUse?.input;
  if (!toolBlock || rawInput === undefined || rawInput === null) {
    throw new PipelineError(
      'MissingToolUseOutput',
      `Bedrock Converse response omitted required ${CLOSING_PHOTO_TOOL_NAME} tool output.`,
    );
  }

  const parsed = ClosingPhotoAssessmentSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new PipelineError(
      'InvalidClosingPhotoSchema',
      'Bedrock tool output failed strict ClosingPhotoAssessmentSchema validation.',
    );
  }

  return parsed.data;
}

/**
 * Dependency-injected advisory closing-photo verification helper using Bedrock
 * ConverseCommand. Merges `recycled_or_duplicate` when the caller detected an
 * exact SHA-256 match against existing issue evidence bytes.
 */
export async function verifyClosingPhotoWithClients(
  input: {
    title: string;
    summaryEn: string;
    category: IssueCategory;
    areaLabel: string;
    closingPhotoBytes: Uint8Array;
    closingPhotoMimeType: PhotoMimeType;
    originalPhotoBytes?: Uint8Array;
    originalPhotoMimeType?: PhotoMimeType;
    isExactDuplicate?: boolean;
  },
  config: {
    visionModelId: string;
    strictTools?: boolean;
  },
  clients: {
    bedrockConverse: (
      cmd: ConverseCommandInput,
    ) => Promise<Pick<ConverseCommandOutput, 'output'>>;
  },
): Promise<{
  assessment: ClosingPhotoAssessment;
  provenance: ClosingPhotoProvenance;
}> {
  const converseInput = buildConverseClosingPhotoInput({
    modelId: config.visionModelId,
    title: input.title,
    summaryEn: input.summaryEn,
    category: input.category,
    areaLabel: input.areaLabel,
    closingPhotoBytes: input.closingPhotoBytes,
    closingPhotoMimeType: input.closingPhotoMimeType,
    originalPhotoBytes: input.originalPhotoBytes,
    originalPhotoMimeType: input.originalPhotoMimeType,
    strictTools: config.strictTools,
  });

  const response = await clients.bedrockConverse(converseInput);
  let assessment = parseConverseClosingPhotoResponse(response);

  if (input.isExactDuplicate) {
    const flagsSet = new Set<ClosingPhotoFlag>(assessment.flags);
    flagsSet.add('recycled_or_duplicate');
    const factorsSet = new Set<string>(assessment.factors);
    factorsSet.add('sha256_exact_duplicate');
    const factors = Array.from(factorsSet).slice(0, 8);
    assessment = ClosingPhotoAssessmentSchema.parse({
      ...assessment,
      assessment: 'warning',
      flags: Array.from(flagsSet),
      factors,
      rationale: assessment.rationale.toLowerCase().includes('duplicate')
        ? assessment.rationale
        : `Exact SHA-256 match with existing issue evidence detected. ${assessment.rationale}`.slice(
            0,
            500,
          ),
    });
  }

  const provenance: ClosingPhotoProvenance = {
    modelId: config.visionModelId,
    promptVersion: CLOSING_PHOTO_PROMPT_VERSION,
    mode: 'live_aws',
    confidence: assessment.confidence,
    factors: assessment.factors,
    isHumanOverridden: false,
    overrideNote: null,
  };

  return { assessment, provenance };
}

/**
 * Safely reads a byte payload from Uint8Array, Web ReadableStream, Node
 * Readable/AsyncIterable, or AWS SDK SdkStreamMixin while enforcing a hard
 * maximum byte cap without trusting Content-Length.
 */
export async function readStreamWithLimit(
  streamOrBytes: unknown,
  maxBytes: number,
): Promise<Uint8Array> {
  if (!Number.isFinite(maxBytes) || maxBytes <= 0) {
    throw new PipelineError('InvalidByteLimit', 'maxBytes must be positive.');
  }
  if (!streamOrBytes) {
    throw new PipelineError('EmptyObjectBody', 'Object body is empty.');
  }

  if (streamOrBytes instanceof Uint8Array || ArrayBuffer.isView(streamOrBytes)) {
    const view =
      streamOrBytes instanceof Uint8Array
        ? streamOrBytes
        : new Uint8Array(
            streamOrBytes.buffer,
            streamOrBytes.byteOffset,
            streamOrBytes.byteLength,
          );
    if (view.byteLength > maxBytes) {
      throw new PipelineError(
        'PayloadTooLarge',
        `Payload exceeds maximum allowed size (${maxBytes} bytes).`,
      );
    }
    return view;
  }

  const maybeWeb = streamOrBytes as {
    transformToWebStream?: () => ReadableStream<Uint8Array>;
    getReader?: () => ReadableStreamDefaultReader<Uint8Array>;
  };

  let reader: ReadableStreamDefaultReader<Uint8Array> | null = null;
  if (typeof maybeWeb.transformToWebStream === 'function') {
    reader = maybeWeb.transformToWebStream().getReader();
  } else if (typeof maybeWeb.getReader === 'function') {
    reader = maybeWeb.getReader();
  }

  const chunks: Uint8Array[] = [];
  let totalBytes = 0;

  if (reader) {
    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        if (value) {
          totalBytes += value.byteLength;
          if (totalBytes > maxBytes) {
            await reader.cancel().catch(() => {});
            throw new PipelineError(
              'PayloadTooLarge',
              `Stream exceeds maximum allowed size (${maxBytes} bytes).`,
            );
          }
          chunks.push(value);
        }
      }
    } finally {
      reader.releaseLock();
    }
  } else if (
    typeof (streamOrBytes as AsyncIterable<unknown>)[Symbol.asyncIterator] ===
    'function'
  ) {
    for await (const chunk of streamOrBytes as AsyncIterable<unknown>) {
      const buf =
        chunk instanceof Uint8Array
          ? chunk
          : ArrayBuffer.isView(chunk)
            ? new Uint8Array(chunk.buffer, chunk.byteOffset, chunk.byteLength)
            : typeof chunk === 'string'
              ? new TextEncoder().encode(chunk)
              : null;
      if (!buf) {
        throw new PipelineError(
          'UnsupportedStreamChunk',
          'Encountered non-binary stream chunk.',
        );
      }
      totalBytes += buf.byteLength;
      if (totalBytes > maxBytes) {
        throw new PipelineError(
          'PayloadTooLarge',
          `Stream exceeds maximum allowed size (${maxBytes} bytes).`,
        );
      }
      chunks.push(buf);
    }
  } else {
    throw new PipelineError('UnsupportedBodyType', 'Unsupported object body type.');
  }

  const combined = new Uint8Array(totalBytes);
  let offset = 0;
  for (const chunk of chunks) {
    combined.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return combined;
}

async function persistJobRecord(
  clients: AiPipelineClients,
  bucket: string,
  job: ReportJobRecord,
): Promise<void> {
  const validated = ReportJobRecordSchema.parse(job);
  const key = buildScopedJobKey({
    ownerEntityId: validated.ownerUserId,
    jobId: validated.jobId,
  });
  await clients.s3PutObject({
    Bucket: bucket,
    Key: key,
    ContentType: 'application/json',
    Body: JSON.stringify(validated),
  });
}

function defaultSleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function sanitizeOptionalLatLng(
  lat: number | undefined,
  lng: number | undefined,
): { lat?: number; lng?: number } {
  if (
    typeof lat === 'number' &&
    lat >= DELHI_NCR_LAT_MIN &&
    lat <= DELHI_NCR_LAT_MAX &&
    typeof lng === 'number' &&
    lng >= DELHI_NCR_LNG_MIN &&
    lng <= DELHI_NCR_LNG_MAX
  ) {
    return { lat, lng };
  }
  return {};
}

/**
 * Dependency-injected orchestrator for async Transcribe Batch and Bedrock
 * ConverseCommand jobs. Writes final status (`transcript_ready`, `ready`, or
 * `failed` with sanitized errorCode) to the owner-scoped S3 job JSON key.
 */
export async function runAiPipelineJob(
  event: AiPipelineJobEvent,
  config: AiPipelineConfig,
  clients: AiPipelineClients,
): Promise<ReportJobRecord> {
  const ownerUserId = sanitizeOwnerEntityId(event.ownerUserId);
  if (!/^[a-zA-Z0-9_-]{1,64}$/.test(event.jobId)) {
    throw new PipelineError('InvalidJobId', 'Invalid pipeline job ID.');
  }

  const nowIso = () => new Date().toISOString();
  const createdAtIso = event.createdAtIso ?? nowIso();
  const recordStage: ReportJobRecord['stage'] =
    event.stage === 'transcribe' ? 'transcribe' : 'analyze';

  const safeCoords = sanitizeOptionalLatLng(event.lat, event.lng);
  const baseRecord: ReportJobRecord = {
    jobId: event.jobId,
    ownerUserId,
    stage: recordStage,
    status: event.stage === 'transcribe' ? 'transcribing' : 'analyzing',
    ...(event.photoKey ? { photoKey: event.photoKey } : {}),
    ...(event.audioKey ? { audioKey: event.audioKey } : {}),
    ...(event.photoFileName ? { photoFileName: event.photoFileName } : {}),
    ...(event.languageHint ? { languageHint: event.languageHint } : {}),
    ...(event.descriptionText !== undefined
      ? { descriptionText: event.descriptionText }
      : {}),
    ...(event.editedTranscript !== undefined
      ? { editedTranscript: event.editedTranscript }
      : {}),
    ...safeCoords,
    createdAtIso,
    updatedAtIso: createdAtIso,
  };

  try {
    if (event.stage === 'transcribe') {
      if (!event.audioKey || !validateScopedStorageKey(event.audioKey, 'audio')) {
        throw new PipelineError('InvalidAudioKey', 'Invalid scoped audio key.');
      }
      const languageHint: VoiceLanguageHint = event.languageHint ?? 'auto';
      const startInput = buildStartTranscriptionJobInput({
        jobId: event.jobId,
        bucket: config.bucket,
        audioKey: event.audioKey,
        languageHint,
      });
      await clients.transcribeStart(startInput);

      const jobName = buildTranscriptionJobName(event.jobId);
      const maxAttempts = config.maxPollAttempts ?? 30;
      const pollIntervalMs = config.pollIntervalMs ?? 2000;
      const sleep = clients.sleep ?? defaultSleep;

      let completed = false;
      for (let attempt = 0; attempt < maxAttempts; attempt++) {
        const statusResp = await clients.transcribeGet({
          TranscriptionJobName: jobName,
        });
        const status = statusResp.TranscriptionJob?.TranscriptionJobStatus;
        if (status === 'COMPLETED') {
          completed = true;
          break;
        }
        if (status === 'FAILED') {
          throw new PipelineError(
            'TranscribeJobFailed',
            'Amazon Transcribe batch job failed.',
          );
        }
        if (attempt < maxAttempts - 1 && pollIntervalMs > 0) {
          await sleep(pollIntervalMs);
        }
      }

      if (!completed) {
        throw new PipelineError(
          'TranscribeTimeout',
          'Amazon Transcribe batch job exceeded poll budget.',
        );
      }

      // Read directly from S3 OutputKey (never fetch TranscriptFileUri).
      const outputKey = buildTranscribeOutputKey(event.jobId);
      const s3Obj = await clients.s3GetObject({
        Bucket: config.bucket,
        Key: outputKey,
      });
      const rawBytes = await readStreamWithLimit(
        s3Obj.Body,
        TRANSCRIBE_OUTPUT_MAX_BYTES,
      );
      const parsedJson: unknown = JSON.parse(new TextDecoder().decode(rawBytes));
      const extracted = extractTranscribeOutput(parsedJson);

      const readyRecord: ReportJobRecord = {
        ...baseRecord,
        status: 'transcript_ready',
        transcribeResult: {
          transcript: extracted.transcript,
          detectedLanguage: extracted.detectedLanguage,
          confidence: extracted.confidence,
          mode: 'live_aws',
          modelId: TRANSCRIBE_MODEL_ID,
        },
        updatedAtIso: nowIso(),
      };
      await persistJobRecord(clients, config.bucket, readyRecord);
      return readyRecord;
    }

    // stage === 'classify'
    if (
      typeof event.lat !== 'number' ||
      event.lat < DELHI_NCR_LAT_MIN ||
      event.lat > DELHI_NCR_LAT_MAX ||
      typeof event.lng !== 'number' ||
      event.lng < DELHI_NCR_LNG_MIN ||
      event.lng > DELHI_NCR_LNG_MAX
    ) {
      throw new PipelineError(
        'InvalidCoordinates',
        'Report coordinates must lie within Delhi NCR bounds.',
      );
    }

    let photoBytes: Uint8Array | undefined;
    let photoMimeType: PhotoMimeType | undefined;

    if (event.photoKey) {
      if (!validateScopedStorageKey(event.photoKey, 'photo')) {
        throw new PipelineError('InvalidPhotoKey', 'Invalid scoped photo key.');
      }
      // Strictly use GetObject (no HeadObject).
      const s3Obj = await clients.s3GetObject({
        Bucket: config.bucket,
        Key: event.photoKey,
      });
      if (
        typeof s3Obj.ContentLength === 'number' &&
        s3Obj.ContentLength > PHOTO_MAX_BYTES
      ) {
        throw new PipelineError(
          'PayloadTooLarge',
          `Photo exceeds maximum allowed size (${PHOTO_MAX_BYTES} bytes).`,
        );
      }
      const bytes = await readStreamWithLimit(s3Obj.Body, PHOTO_MAX_BYTES);
      const detectedMime = detectMediaMimeFromBytes(bytes);
      if (!detectedMime || !PHOTO_MIME_ALLOWED.has(detectedMime)) {
        throw new PipelineError(
          'InvalidMediaMagicBytes',
          'Uploaded photo bytes failed image magic-byte verification.',
        );
      }
      if (
        s3Obj.ContentType &&
        PHOTO_MIME_ALLOWED.has(s3Obj.ContentType.split(';')[0]?.trim().toLowerCase() ?? '') &&
        !verifyMediaMagicBytes(bytes, s3Obj.ContentType)
      ) {
        throw new PipelineError(
          'InvalidMediaMagicBytes',
          'Uploaded photo content type does not match magic bytes.',
        );
      }
      photoBytes = bytes;
      photoMimeType = detectedMime as PhotoMimeType;
    }

    const converseInput = buildConverseExtractInput({
      modelId: config.visionModelId,
      descriptionText: event.descriptionText ?? '',
      editedTranscript: event.editedTranscript,
      photoBytes,
      photoMimeType,
      lat: event.lat,
      lng: event.lng,
      strictTools: config.strictTools,
    });

    const converseOutput = await clients.bedrockConverse(converseInput);
    const extraction = parseConverseExtractResponse(converseOutput);

    const provenance: AiProvenance = {
      modelId: config.visionModelId,
      promptVersion: PROMPT_VERSION,
      mode: 'live_aws',
      confidence: extraction.confidence,
      factors: extraction.factors,
      humanEditedFields: [],
    };

    const readyRecord: ReportJobRecord = {
      ...baseRecord,
      status: 'ready',
      extraction,
      provenance,
      updatedAtIso: nowIso(),
    };
    await persistJobRecord(clients, config.bucket, readyRecord);
    return readyRecord;
  } catch (error) {
    const errorCode = sanitizeErrorCode(error);
    const failedRecord: ReportJobRecord = {
      ...baseRecord,
      status: 'failed',
      errorCode,
      errorMessage: `AI processing failed (${errorCode}).`,
      updatedAtIso: nowIso(),
    };
    try {
      await persistJobRecord(clients, config.bucket, failedRecord);
    } catch {
      // Do not mask original sanitized error code when job persistence fails.
    }
    return failedRecord;
  }
}
