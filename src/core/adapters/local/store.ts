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
  buildDelhiNcrSeed,
  type DelhiNcrSeedBundle,
} from '@/core/seed/delhi-ncr';

export const LOCAL_STORE_PATH = path.join(
  process.cwd(),
  '.local-data',
  'civiclens-db.json',
);

/**
 * Resolves the active local snapshot path dynamically so Vitest workers and
 * scripts can isolate state via `CIVICLENS_LOCAL_STORE_PATH` without mutating
 * the default `.local-data/civiclens-db.json`.
 */
export function resolveLocalStorePath(): string {
  const override = process.env.CIVICLENS_LOCAL_STORE_PATH?.trim();
  return override ? path.resolve(override) : LOCAL_STORE_PATH;
}

let writeCounter = 0;

function isValidStoreBundle(value: unknown): value is DelhiNcrSeedBundle {
  if (!value || typeof value !== 'object') {
    return false;
  }
  const candidate = value as Partial<DelhiNcrSeedBundle>;
  return (
    candidate.version === 1 &&
    typeof candidate.embeddingModel === 'string' &&
    Array.isArray(candidate.userProfiles) &&
    Array.isArray(candidate.canonicalIssues) &&
    Array.isArray(candidate.reports) &&
    Array.isArray(candidate.evidenceItems) &&
    Array.isArray(candidate.duplicateCandidates) &&
    Array.isArray(candidate.issueTimelineEvents) &&
    Array.isArray(candidate.issueMerges) &&
    Array.isArray(candidate.aiInferences) &&
    Array.isArray(candidate.issueConfirmations)
  );
}

/**
 * Atomically writes the local snapshot bundle via a sibling temp file + rename
 * to prevent corrupted partial JSON reads/writes.
 */
export function saveLocalStore(
  data: DelhiNcrSeedBundle,
  filePath: string = resolveLocalStorePath(),
): void {
  const dir = path.dirname(filePath);
  mkdirSync(dir, { recursive: true });
  writeCounter += 1;
  const tmpPath = `${filePath}.${process.pid}.${Date.now()}.${writeCounter}.tmp`;
  try {
    writeFileSync(tmpPath, `${JSON.stringify(data, null, 2)}\n`, 'utf8');
    renameSync(tmpPath, filePath);
  } catch (error) {
    if (existsSync(tmpPath)) {
      rmSync(tmpPath, { force: true });
    }
    throw error;
  }
}

/**
 * Reads the local snapshot store, lazily hydrating and persisting the shared
 * deterministic Delhi NCR seed when absent or invalid.
 */
export function getLocalStore(
  filePath: string = resolveLocalStorePath(),
): DelhiNcrSeedBundle {
  if (existsSync(filePath)) {
    try {
      const raw = readFileSync(filePath, 'utf8');
      const parsed: unknown = JSON.parse(raw);
      if (isValidStoreBundle(parsed)) {
        return parsed;
      }
    } catch {
      // Fall through to deterministic re-hydration if local snapshot is corrupt
    }
  }

  const fresh = buildDelhiNcrSeed();
  saveLocalStore(fresh, filePath);
  return fresh;
}

/**
 * Resets the local snapshot store to a clean deterministic Delhi NCR seed.
 */
export function resetLocalStore(
  filePath: string = resolveLocalStorePath(),
): DelhiNcrSeedBundle {
  const fresh = buildDelhiNcrSeed();
  saveLocalStore(fresh, filePath);
  return fresh;
}
