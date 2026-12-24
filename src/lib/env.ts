import 'server-only';

import { z } from 'zod';

export const EnvSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  DATA_SOURCE: z.enum(['local', 'aws']).default('local'),
  AI_MODE: z.enum(['mock', 'bedrock']).default('mock'),
  STORAGE_MODE: z.enum(['local', 's3']).default('local'),
  AUTH_MODE: z.enum(['local', 'cognito']).default('local'),
  ALLOW_DEMO_FALLBACK: z
    .enum(['true', 'false'])
    .optional()
    .transform((value) => value === 'true'),
});

export type AppEnv = z.infer<typeof EnvSchema>;

export interface AdapterModes {
  dataSource: AppEnv['DATA_SOURCE'];
  aiMode: AppEnv['AI_MODE'];
  storageMode: AppEnv['STORAGE_MODE'];
  authMode: AppEnv['AUTH_MODE'];
  isDemoMode: boolean;
}

export function computeAdapterModes(env: AppEnv): AdapterModes {
  const isDemoMode =
    env.DATA_SOURCE === 'local' ||
    env.AI_MODE === 'mock' ||
    env.STORAGE_MODE === 'local' ||
    env.AUTH_MODE === 'local';

  return {
    dataSource: env.DATA_SOURCE,
    aiMode: env.AI_MODE,
    storageMode: env.STORAGE_MODE,
    authMode: env.AUTH_MODE,
    isDemoMode,
  };
}

/**
 * Parses and validates runtime adapter environment variables lazily.
 * Fails closed when NODE_ENV=production and any port resolves to local/mock
 * unless ALLOW_DEMO_FALLBACK=true is explicitly enabled.
 */
export function parseAppEnv(
  raw: Record<string, string | undefined> = process.env,
): AppEnv {
  const env = EnvSchema.parse(raw);
  const modes = computeAdapterModes(env);

  if (env.NODE_ENV === 'production' && modes.isDemoMode && !env.ALLOW_DEMO_FALLBACK) {
    throw new Error(
      `Fail-closed guard: local/mock adapter modes are forbidden in production (DATA_SOURCE=${env.DATA_SOURCE}, AI_MODE=${env.AI_MODE}, STORAGE_MODE=${env.STORAGE_MODE}, AUTH_MODE=${env.AUTH_MODE}) unless ALLOW_DEMO_FALLBACK=true.`,
    );
  }

  return env;
}
