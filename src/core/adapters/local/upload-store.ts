import 'server-only';

import {
  existsSync,
  mkdirSync,
  readFileSync,
  renameSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import path from 'node:path';

import {
  AUDIO_MAX_BYTES,
  buildScopedStorageKey,
  extensionForMime,
  normalizeMediaMime,
  PHOTO_MAX_BYTES,
  ReportJobRecordSchema,
  validateScopedStorageKey,
  type ReportJobRecord,
} from '@/core/domain/report-intake';
import { SafeIdSchema } from '@/core/domain/types';
import type { StoragePort } from '@/core/ports';

export const LOCAL_UPLOADS_DIR = path.join(
  process.cwd(),
  '.local-data',
  'uploads',
);
export const LOCAL_JOBS_DIR = path.join(process.cwd(), '.local-data', 'jobs');

const PRESIGN_EXPIRES_SECONDS = 300;
let writeCounter = 0;

function resolveContainedPath(baseDir: string, relativePath: string): string {
  const resolvedBase = path.resolve(baseDir);
  const resolvedTarget = path.resolve(resolvedBase, relativePath);
  if (
    resolvedTarget !== resolvedBase &&
    !resolvedTarget.startsWith(resolvedBase + path.sep)
  ) {
    throw new Error('Path traversal rejected');
  }
  return resolvedTarget;
}

function writeFileAtomic(filePath: string, data: Uint8Array | string): void {
  const dir = path.dirname(filePath);
  mkdirSync(dir, { recursive: true });
  writeCounter += 1;
  const tmpPath = `${filePath}.${process.pid}.${Date.now()}.${writeCounter}.tmp`;
  try {
    writeFileSync(tmpPath, data);
    renameSync(tmpPath, filePath);
  } catch (error) {
    if (existsSync(tmpPath)) {
      rmSync(tmpPath, { force: true });
    }
    throw error;
  }
}

function inferMediaKind(
  contentType: string,
  explicitKind?: 'photo' | 'audio',
): 'photo' | 'audio' | null {
  if (explicitKind) return explicitKind;
  const normalized = normalizeMediaMime(contentType);
  if (normalized.startsWith('image/')) return 'photo';
  if (normalized.startsWith('audio/')) return 'audio';
  return null;
}

/**
 * Persists an uploaded media object atomically under .local-data/uploads/
 * alongside a small JSON sidecar recording contentType.
 */
export function saveLocalUpload(
  storageKey: string,
  bytes: Uint8Array,
  contentType: string,
): void {
  if (
    !validateScopedStorageKey(storageKey, 'photo') &&
    !validateScopedStorageKey(storageKey, 'audio')
  ) {
    throw new Error('Invalid scoped upload key');
  }
  const filePath = resolveContainedPath(LOCAL_UPLOADS_DIR, storageKey);
  const metaPath = `${filePath}.meta.json`;
  writeFileAtomic(filePath, bytes);
  writeFileAtomic(
    metaPath,
    JSON.stringify({
      contentType: normalizeMediaMime(contentType),
      sizeBytes: bytes.byteLength,
      savedAtIso: new Date().toISOString(),
    }),
  );
}

/**
 * Local filesystem StoragePort storing uploads strictly under
 * `.local-data/uploads/` and job state strictly under `.local-data/jobs/`.
 * Leaves `.local-data/civiclens-db.json` untouched.
 */
export function createLocalStoragePort(): StoragePort {
  return {
    async createPresignedUpload(input) {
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
      if (
        input.sizeBytes !== undefined &&
        (input.sizeBytes <= 0 || input.sizeBytes > maxBytes)
      ) {
        return {
          ok: false,
          error: {
            code: 'VALIDATION_ERROR',
            message: `File size exceeds maximum allowed limit (${maxBytes} bytes).`,
          },
        };
      }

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

      const encodedKey = encodeURIComponent(storageKey);
      return {
        ok: true,
        data: {
          uploadUrl: `/api/reports/uploads/local/${encodedKey}`,
          storageKey,
          mode: 'local',
          expiresIn: PRESIGN_EXPIRES_SECONDS,
        },
      };
    },

    async getPublicReadUrl(storageKey) {
      if (
        !validateScopedStorageKey(storageKey, 'photo') &&
        !validateScopedStorageKey(storageKey, 'audio')
      ) {
        return {
          ok: false,
          error: {
            code: 'VALIDATION_ERROR',
            message: 'Invalid storage key.',
          },
        };
      }
      return {
        ok: true,
        data: {
          url: `/api/reports/uploads/local/${encodeURIComponent(storageKey)}`,
        },
      };
    },

    async getObjectBytes(storageKey: string, maxBytes: number) {
      if (
        !validateScopedStorageKey(storageKey, 'photo') &&
        !validateScopedStorageKey(storageKey, 'audio')
      ) {
        return {
          ok: false,
          error: {
            code: 'VALIDATION_ERROR',
            message: 'Invalid scoped storage key.',
          },
        };
      }

      let filePath: string;
      try {
        filePath = resolveContainedPath(LOCAL_UPLOADS_DIR, storageKey);
      } catch {
        return {
          ok: false,
          error: {
            code: 'VALIDATION_ERROR',
            message: 'Storage path traversal rejected.',
          },
        };
      }

      if (!existsSync(/*turbopackIgnore: true*/ filePath)) {
        return {
          ok: false,
          error: {
            code: 'NOT_FOUND',
            message: 'Local upload not found.',
          },
        };
      }

      const buf = readFileSync(/*turbopackIgnore: true*/ filePath);
      if (buf.byteLength > maxBytes) {
        return {
          ok: false,
          error: {
            code: 'VALIDATION_ERROR',
            message: `Local upload exceeds maximum allowed size (${maxBytes} bytes).`,
          },
        };
      }

      let contentType: string | null = null;
      const metaPath = `${filePath}.meta.json`;
      if (existsSync(metaPath)) {
        try {
          const meta = JSON.parse(readFileSync(metaPath, 'utf8')) as {
            contentType?: unknown;
          };
          if (typeof meta.contentType === 'string') {
            contentType = meta.contentType;
          }
        } catch {
          contentType = null;
        }
      }

      return {
        ok: true,
        data: {
          bytes: new Uint8Array(buf.buffer, buf.byteOffset, buf.byteLength),
          contentType,
        },
      };
    },

    async putJobRecord(job: ReportJobRecord) {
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
      const filePath = resolveContainedPath(
        LOCAL_JOBS_DIR,
        `${parsed.data.jobId}.json`,
      );
      writeFileAtomic(filePath, `${JSON.stringify(parsed.data, null, 2)}\n`);
      return { ok: true, data: { jobId: parsed.data.jobId } };
    },

    async getJobRecord(jobId: string, ownerUserIdHint?: string) {
      if (!SafeIdSchema.safeParse(jobId).success) {
        return {
          ok: false,
          error: {
            code: 'VALIDATION_ERROR',
            message: 'Invalid job ID.',
          },
        };
      }

      let filePath: string;
      try {
        filePath = resolveContainedPath(LOCAL_JOBS_DIR, `${jobId}.json`);
      } catch {
        return {
          ok: false,
          error: {
            code: 'VALIDATION_ERROR',
            message: 'Job path traversal rejected.',
          },
        };
      }

      if (!existsSync(/*turbopackIgnore: true*/ filePath)) {
        return { ok: true, data: null };
      }

      try {
        const raw: unknown = JSON.parse(
          readFileSync(/*turbopackIgnore: true*/ filePath, 'utf8'),
        );
        const validated = ReportJobRecordSchema.safeParse(raw);
        if (!validated.success) {
          return { ok: true, data: null };
        }
        if (ownerUserIdHint && validated.data.ownerUserId !== ownerUserIdHint) {
          return { ok: true, data: null };
        }
        return { ok: true, data: validated.data };
      } catch {
        return { ok: true, data: null };
      }
    },
  };
}
