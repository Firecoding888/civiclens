import 'server-only';

import {
  GetObjectCommand,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';

import {
  AUDIO_MAX_BYTES,
  buildScopedJobKey,
  buildScopedStorageKey,
  extensionForMime,
  normalizeMediaMime,
  PHOTO_MAX_BYTES,
  ReportJobRecordSchema,
  validateScopedStorageKey,
  type ReportJobRecord,
} from '@/core/domain/report-intake';
import type { PortResult } from '@/core/domain/types';
import type { StoragePort } from '@/core/ports';
import { readStreamWithLimit } from '@/lib/aws/ai-pipeline-core';
import { sanitizeErrorCode } from '@/lib/aws/health-probe-core';
import { parseAppEnv } from '@/lib/env';

const PRESIGN_EXPIRES_SECONDS = 300;
const JOB_JSON_MAX_BYTES = 256 * 1024;
const PUBLIC_ASSET_KEY_REGEX = /^evidence\/public\/[a-zA-Z0-9_./-]{1,256}$/;

function isNotFoundError(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false;
  const record = error as {
    name?: unknown;
    $metadata?: { httpStatusCode?: unknown };
  };
  return (
    record.name === 'NoSuchKey' ||
    record.name === 'NotFound' ||
    record.$metadata?.httpStatusCode === 404
  );
}

function resolveBucketAndClient():
  | { ok: true; bucket: string; client: S3Client }
  | { ok: false; error: { code: 'UNAVAILABLE'; message: string } } {
  const env = parseAppEnv();
  if (!env.EVIDENCE_BUCKET_NAME) {
    return {
      ok: false,
      error: {
        code: 'UNAVAILABLE',
        message: 'S3 storage is unavailable: EVIDENCE_BUCKET_NAME is not configured.',
      },
    };
  }
  return {
    ok: true,
    bucket: env.EVIDENCE_BUCKET_NAME,
    client: new S3Client({ region: env.AWS_REGION }),
  };
}

function inferMediaKind(contentType: string, explicitKind?: 'photo' | 'audio'): 'photo' | 'audio' | null {
  if (explicitKind) return explicitKind;
  const normalized = normalizeMediaMime(contentType);
  if (normalized.startsWith('image/')) return 'photo';
  if (normalized.startsWith('audio/')) return 'audio';
  return null;
}

/**
 * Live AWS S3 StoragePort implementation (STORAGE_MODE=s3).
 * Uses only PutObjectCommand / GetObjectCommand (NO HeadObjectCommand).
 * Never logs presigned URLs and never falls back to local storage on error.
 */
export function createS3StoragePort(): StoragePort {
  return {
    async createPresignedUpload(input) {
      const ctx = resolveBucketAndClient();
      if (!ctx.ok) return ctx;

      const kind = inferMediaKind(input.contentType, input.kind);
      if (!kind) {
        return {
          ok: false,
          error: {
            code: 'VALIDATION_ERROR',
            message: 'Unsupported media content type.',
          },
        };
      }

      const ext = extensionForMime(input.contentType);
      if (!ext) {
        return {
          ok: false,
          error: {
            code: 'VALIDATION_ERROR',
            message: 'Unsupported media file extension.',
          },
        };
      }

      const maxBytes = kind === 'photo' ? PHOTO_MAX_BYTES : AUDIO_MAX_BYTES;
      if (input.sizeBytes !== undefined && (input.sizeBytes <= 0 || input.sizeBytes > maxBytes)) {
        return {
          ok: false,
          error: {
            code: 'VALIDATION_ERROR',
            message: `File size exceeds maximum allowed limit (${maxBytes} bytes).`,
          },
        };
      }

      const normalizedContentType = normalizeMediaMime(input.contentType);
      let storageKey: string;
      try {
        storageKey = buildScopedStorageKey({
          kind,
          ownerEntityId: input.entityId,
          fileId: crypto.randomUUID(),
          ext,
        });
      } catch {
        return {
          ok: false,
          error: {
            code: 'VALIDATION_ERROR',
            message: 'Invalid upload scope or media extension.',
          },
        };
      }

      try {
        const uploadUrl = await getSignedUrl(
          ctx.client,
          new PutObjectCommand({
            Bucket: ctx.bucket,
            Key: storageKey,
            ContentType: normalizedContentType,
          }),
          { expiresIn: PRESIGN_EXPIRES_SECONDS },
        );
        return {
          ok: true,
          data: {
            uploadUrl,
            storageKey,
            mode: 's3',
            expiresIn: PRESIGN_EXPIRES_SECONDS,
          },
        };
      } catch (error) {
        return {
          ok: false,
          error: {
            code: 'UNAVAILABLE',
            message: `Failed to sign upload URL (${sanitizeErrorCode(error)}).`,
          },
        };
      }
    },

    async getPublicReadUrl(storageKey) {
      const ctx = resolveBucketAndClient();
      if (!ctx.ok) return ctx;

      const isPublicKey =
        PUBLIC_ASSET_KEY_REGEX.test(storageKey) && !storageKey.includes('..');
      if (!isPublicKey && !validateScopedStorageKey(storageKey)) {
        return {
          ok: false,
          error: {
            code: 'VALIDATION_ERROR',
            message: 'Invalid storage key.',
          },
        };
      }

      try {
        const url = await getSignedUrl(
          ctx.client,
          new GetObjectCommand({
            Bucket: ctx.bucket,
            Key: storageKey,
          }),
          { expiresIn: PRESIGN_EXPIRES_SECONDS },
        );
        return { ok: true, data: { url } };
      } catch (error) {
        return {
          ok: false,
          error: {
            code: 'UNAVAILABLE',
            message: `Failed to sign read URL (${sanitizeErrorCode(error)}).`,
          },
        };
      }
    },

    async getObjectBytes(
      storageKey: string,
      maxBytes: number,
    ): Promise<PortResult<{ bytes: Uint8Array; contentType: string | null }>> {
      const ctx = resolveBucketAndClient();
      if (!ctx.ok) return ctx;

      if (!validateScopedStorageKey(storageKey)) {
        return {
          ok: false,
          error: {
            code: 'VALIDATION_ERROR',
            message: 'Invalid scoped storage key.',
          },
        };
      }

      try {
        const response = await ctx.client.send(
          new GetObjectCommand({
            Bucket: ctx.bucket,
            Key: storageKey,
          }),
        );
        if (
          typeof response.ContentLength === 'number' &&
          response.ContentLength > maxBytes
        ) {
          return {
            ok: false,
            error: {
              code: 'VALIDATION_ERROR',
              message: `Stored object exceeds maximum allowed size (${maxBytes} bytes).`,
            },
          };
        }
        const bytes = await readStreamWithLimit(response.Body, maxBytes);
        return {
          ok: true,
          data: {
            bytes,
            contentType: response.ContentType ?? null,
          },
        };
      } catch (error) {
        if (isNotFoundError(error)) {
          return {
            ok: false,
            error: {
              code: 'NOT_FOUND',
              message: 'Stored object not found.',
            },
          };
        }
        return {
          ok: false,
          error: {
            code: 'UNAVAILABLE',
            message: `Failed to read stored object (${sanitizeErrorCode(error)}).`,
          },
        };
      }
    },

    async putJobRecord(job: ReportJobRecord) {
      const ctx = resolveBucketAndClient();
      if (!ctx.ok) return ctx;

      const parsed = ReportJobRecordSchema.safeParse(job);
      if (!parsed.success) {
        return {
          ok: false,
          error: {
            code: 'VALIDATION_ERROR',
            message: 'Invalid job record payload.',
          },
        };
      }

      const key = buildScopedJobKey({
        ownerEntityId: parsed.data.ownerUserId,
        jobId: parsed.data.jobId,
      });

      try {
        await ctx.client.send(
          new PutObjectCommand({
            Bucket: ctx.bucket,
            Key: key,
            ContentType: 'application/json',
            Body: JSON.stringify(parsed.data),
          }),
        );
        return { ok: true, data: { jobId: parsed.data.jobId } };
      } catch (error) {
        return {
          ok: false,
          error: {
            code: 'UNAVAILABLE',
            message: `Failed to persist AI job state (${sanitizeErrorCode(error)}).`,
          },
        };
      }
    },

    async getJobRecord(jobId: string, ownerUserIdHint?: string) {
      const ctx = resolveBucketAndClient();
      if (!ctx.ok) return ctx;

      if (!ownerUserIdHint) {
        return { ok: true, data: null };
      }

      let key: string;
      try {
        key = buildScopedJobKey({ ownerEntityId: ownerUserIdHint, jobId });
      } catch {
        return {
          ok: false,
          error: {
            code: 'VALIDATION_ERROR',
            message: 'Invalid job identifier or owner scope.',
          },
        };
      }

      try {
        const response = await ctx.client.send(
          new GetObjectCommand({
            Bucket: ctx.bucket,
            Key: key,
          }),
        );
        const bytes = await readStreamWithLimit(response.Body, JOB_JSON_MAX_BYTES);
        const parsedJson: unknown = JSON.parse(new TextDecoder().decode(bytes));
        const validated = ReportJobRecordSchema.safeParse(parsedJson);
        if (!validated.success) {
          return {
            ok: false,
            error: {
              code: 'UNAVAILABLE',
              message: 'Persisted AI job record failed validation.',
            },
          };
        }
        return { ok: true, data: validated.data };
      } catch (error) {
        if (isNotFoundError(error)) {
          return { ok: true, data: null };
        }
        return {
          ok: false,
          error: {
            code: 'UNAVAILABLE',
            message: `Failed to read AI job state (${sanitizeErrorCode(error)}).`,
          },
        };
      }
    },
  };
}
