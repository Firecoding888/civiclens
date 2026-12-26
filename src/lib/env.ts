import 'server-only';

import { z } from 'zod';

const optionalTrimmedString = z
  .string()
  .optional()
  .transform((value) => {
    const trimmed = value?.trim();
    return trimmed && trimmed.length > 0 ? trimmed : undefined;
  });

const auroraMinAcuSchema = z
  .string()
  .optional()
  .transform((value, ctx): number => {
    const trimmed = value?.trim();
    if (!trimmed) {
      return 0;
    }
    if (!/^-?\d+(\.\d+)?$/.test(trimmed)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'AURORA_MIN_ACU must be 0 or a number between 0.5 and 128 in 0.5 increments',
      });
      return z.NEVER;
    }
    const parsed = Number(trimmed);
    const isValid =
      Number.isFinite(parsed) &&
      (parsed === 0 || (parsed >= 0.5 && parsed <= 128 && Number.isInteger(parsed * 2)));
    if (!isValid) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'AURORA_MIN_ACU must be 0 or a number between 0.5 and 128 in 0.5 increments',
      });
      return z.NEVER;
    }
    return parsed;
  });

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

  // Optional Phase 2 AWS configuration (D-02, D-03, INFRA-02)
  AWS_REGION: z.string().trim().min(1).default('ap-south-1'),
  BEDROCK_REGION: optionalTrimmedString,
  BEDROCK_VISION_MODEL_ID: z.string().trim().min(1).default('amazon.nova-lite-v1:0'),
  BEDROCK_EMBED_MODEL_ID: z.string().trim().min(1).default('cohere.embed-multilingual-v3'),
  BEDROCK_STRICT_TOOLS: z
    .enum(['true', 'false'])
    .optional()
    .transform((value) => value !== 'false'),
  AI_PIPELINE_FUNCTION_NAME: optionalTrimmedString,
  AURORA_MIN_ACU: auroraMinAcuSchema,
  AURORA_CLUSTER_ARN: optionalTrimmedString,
  AURORA_SECRET_ARN: optionalTrimmedString,
  AURORA_DATABASE_NAME: z.string().trim().min(1).default('civiclens'),
  EVIDENCE_BUCKET_NAME: optionalTrimmedString,
  ALLOWED_CORS_ORIGINS: optionalTrimmedString,
  DATABASE_URL_PARAM_NAME: optionalTrimmedString,
  HEALTH_PROBE_PARAM_NAME: optionalTrimmedString,
  HEALTH_PROBE_TOKEN: z
    .string()
    .optional()
    .transform((value) => {
      if (value === undefined || value.trim().length === 0) {
        return undefined;
      }
      return value;
    }),
  SESSION_SECRET: optionalTrimmedString,
});

export type AppEnv = z.infer<typeof EnvSchema>;

export function resolveBedrockRegion(
  env: Pick<AppEnv, 'AWS_REGION' | 'BEDROCK_REGION'>,
): string {
  return env.BEDROCK_REGION ?? env.AWS_REGION;
}

export function parseAllowedCorsOrigins(raw?: string): string[] {
  if (!raw) {
    return ['http://localhost:3000'];
  }
  const origins = raw
    .split(',')
    .map((origin) => origin.trim())
    .filter((origin) => origin.length > 0);
  return origins.length > 0 ? origins : ['http://localhost:3000'];
}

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

  if (
    env.NODE_ENV === 'production' &&
    env.AUTH_MODE === 'local' &&
    (!env.SESSION_SECRET || env.SESSION_SECRET.length < 32)
  ) {
    throw new Error(
      'Fail-closed guard: AUTH_MODE=local in production requires SESSION_SECRET (>= 32 characters), even when ALLOW_DEMO_FALLBACK=true.',
    );
  }

  return env;
}
