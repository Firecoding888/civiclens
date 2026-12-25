import 'server-only';

import { createBedrockAiPipelinePort } from '@/core/adapters/bedrock';
import {
  createLocalAuthPort,
  createLocalIssueRepository,
  createLocalModerationRepository,
  createLocalReportRepository,
} from '@/core/adapters/local';
import { createLocalAiPipelinePort } from '@/core/adapters/local/ai-pipeline';
import { createLocalStoragePort } from '@/core/adapters/local/upload-store';
import {
  createPostgresIssueRepository,
  createPostgresModerationRepository,
  createPostgresProfileOps,
  createPostgresReportRepository,
} from '@/core/adapters/postgres';
import { createS3StoragePort } from '@/core/adapters/s3';
import type { AuthPort, CivicPorts } from '@/core/ports';
import { createCognitoAuthPort } from '@/lib/auth/cognito-server';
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
 * AUTH_MODE=cognito binds directly to the dynamic Amplify Gen 2 server runner;
 * STORAGE_MODE=s3 binds directly to AWS S3 presigned/streaming storage;
 * AI_MODE=bedrock binds directly to Bedrock/Transcribe/Lambda pipeline.
 * Never silently falls back to local mocks when live AWS adapters are requested.
 */
export function getPorts(): CivicPorts {
  const env = parseAppEnv();
  const modes = computeAdapterModes(env);

  const nextKey = JSON.stringify(modes);
  if (cachedPorts && cachedKey === nextKey) {
    return cachedPorts;
  }

  const issues =
    modes.dataSource === 'aws'
      ? createPostgresIssueRepository()
      : createLocalIssueRepository();

  const storage =
    modes.storageMode === 's3'
      ? createS3StoragePort()
      : createLocalStoragePort();

  const ai =
    modes.aiMode === 'bedrock'
      ? createBedrockAiPipelinePort(storage)
      : createLocalAiPipelinePort(storage);

  const localAuth = createLocalAuthPort();
  const profileOps =
    modes.dataSource === 'aws'
      ? createPostgresProfileOps()
      : {
          getUserProfile: localAuth.getUserProfile,
          updateHideNamePublicly: localAuth.updateHideNamePublicly,
        };

  const auth: AuthPort =
    modes.authMode === 'cognito'
      ? createCognitoAuthPort(profileOps)
      : {
          getCurrentSession: localAuth.getCurrentSession,
          ...profileOps,
        };

  const reports =
    modes.dataSource === 'aws'
      ? createPostgresReportRepository()
      : createLocalReportRepository();

  const moderation =
    modes.dataSource === 'aws'
      ? createPostgresModerationRepository()
      : createLocalModerationRepository();

  cachedPorts = {
    modes,
    issues,
    reports,
    moderation,
    ai,
    storage,
    auth,
  };
  cachedKey = nextKey;

  return cachedPorts;
}
