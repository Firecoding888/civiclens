import 'server-only';

import {
  createLocalAiPipelinePort,
  createLocalAuthPort,
  createLocalIssueRepository,
  createLocalModerationRepository,
  createLocalReportRepository,
  createLocalStoragePort,
} from '@/core/adapters/local';
import type { CivicPorts } from '@/core/ports';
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
 * Evaluates env lazily so local builds stay ergonomic while production fails closed.
 * Never silently falls back to local mocks when live AWS adapters are requested.
 */
export function getPorts(): CivicPorts {
  const env = parseAppEnv();
  const modes = computeAdapterModes(env);

  const requestedAwsPorts: string[] = [];
  if (modes.dataSource === 'aws') requestedAwsPorts.push('DATA_SOURCE=aws');
  if (modes.aiMode === 'bedrock') requestedAwsPorts.push('AI_MODE=bedrock');
  if (modes.storageMode === 's3') requestedAwsPorts.push('STORAGE_MODE=s3');
  if (modes.authMode === 'cognito') requestedAwsPorts.push('AUTH_MODE=cognito');

  if (requestedAwsPorts.length > 0) {
    throw new Error(
      `Live AWS adapters requested (${requestedAwsPorts.join(', ')}) are not yet bound in Phase 1. They ship in Phases 2–3 (INFRA-01..04, AUTH-01, DATA-01). Refusing to silently fall back to local mock adapters.`,
    );
  }

  const nextKey = JSON.stringify(modes);
  if (cachedPorts && cachedKey === nextKey) {
    return cachedPorts;
  }

  cachedPorts = {
    modes,
    issues: createLocalIssueRepository(),
    reports: createLocalReportRepository(),
    moderation: createLocalModerationRepository(),
    ai: createLocalAiPipelinePort(),
    storage: createLocalStoragePort(),
    auth: createLocalAuthPort(),
  };
  cachedKey = nextKey;

  return cachedPorts;
}
