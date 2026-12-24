import 'server-only';

import {
  createLocalAiPipelinePort,
  createLocalAuthPort,
  createLocalIssueRepository,
  createLocalModerationRepository,
  createLocalReportRepository,
  createLocalStoragePort,
} from '@/core/adapters/local';
import {
  createPostgresIssueRepository,
  createPostgresProfileOps,
} from '@/core/adapters/postgres';
import type { AuthPort, CivicPorts } from '@/core/ports';
import {
  computeAdapterModes,
  parseAppEnv,
  type AdapterModes,
} from '@/lib/env';

let cachedKey: string | null = null;
let cachedPorts: CivicPorts | null = null;

export function resetAdapterCache(): void {
  cachedKey = null;
  cachedPorts = null;
}

export function getActiveAdapterModes(): AdapterModes {
  const env = parseAppEnv();
  return computeAdapterModes(env);
}

/**
 * Returns the memoized hexagonal port bundle governed by runtime env flags.
 * DATA_SOURCE=aws binds directly to the Drizzle PostgreSQL repository;
 * AI_MODE=bedrock, STORAGE_MODE=s3, and AUTH_MODE=cognito throw explicitly
 * until their respective binding plans (03-03 / Phase 6) land.
 * Never silently falls back to local mocks when live AWS adapters are requested.
 */
export function getPorts(): CivicPorts {
  const env = parseAppEnv();
  const modes = computeAdapterModes(env);

  const unboundAwsPorts: string[] = [];
  if (modes.aiMode === 'bedrock') unboundAwsPorts.push('AI_MODE=bedrock');
  if (modes.storageMode === 's3') unboundAwsPorts.push('STORAGE_MODE=s3');
  if (modes.authMode === 'cognito') unboundAwsPorts.push('AUTH_MODE=cognito');

  if (unboundAwsPorts.length > 0) {
    throw new Error(
      `Live AWS adapters requested (${unboundAwsPorts.join(', ')}) are not yet bound. They ship in Plan 03-03 (AUTH_MODE=cognito) and Phase 6 (AI_MODE=bedrock, STORAGE_MODE=s3). Refusing to silently fall back to local mock adapters.`,
    );
  }

  const nextKey = JSON.stringify(modes);
  if (cachedPorts && cachedKey === nextKey) {
    return cachedPorts;
  }

  const issues =
    modes.dataSource === 'aws'
      ? createPostgresIssueRepository()
      : createLocalIssueRepository();

  const localAuth = createLocalAuthPort();
  const auth: AuthPort =
    modes.dataSource === 'aws'
      ? {
          getCurrentSession: localAuth.getCurrentSession,
          ...createPostgresProfileOps(),
        }
      : localAuth;

  cachedPorts = {
    modes,
    issues,
    reports: createLocalReportRepository(),
    moderation: createLocalModerationRepository(),
    ai: createLocalAiPipelinePort(),
    storage: createLocalStoragePort(),
    auth,
  };
  cachedKey = nextKey;

  return cachedPorts;
}
