/**
 * Phase 2 health-probe Lambda handler stub.
 *
 * Self-contained inside `amplify/` for clean esbuild bundling (no `src/` imports).
 * Returns sanitized boolean presence metadata for expected non-secret runtime
 * bindings — never returns ARNs, bucket names, secrets, or presigned URLs.
 */

const CHECKED_ENV_KEYS = [
  'EVIDENCE_BUCKET_NAME',
  'BEDROCK_REGION',
  'BEDROCK_VISION_MODEL_ID',
  'BEDROCK_EMBED_MODEL_ID',
  'AURORA_CLUSTER_ARN',
  'AURORA_SECRET_ARN',
  'AURORA_DATABASE_NAME',
] as const;

type CheckedEnvKey = (typeof CHECKED_ENV_KEYS)[number];

export interface HealthProbeStubResponse {
  statusCode: number;
  body: string;
}

export async function handler(): Promise<HealthProbeStubResponse> {
  const configuredBindings = {} as Record<CheckedEnvKey, boolean>;
  for (const key of CHECKED_ENV_KEYS) {
    configuredBindings[key] = Boolean(process.env[key]?.trim());
  }

  const allBindingsPresent = Object.values(configuredBindings).every(Boolean);

  return {
    statusCode: allBindingsPresent ? 200 : 503,
    body: JSON.stringify({
      ok: allBindingsPresent,
      service: 'health-probe',
      mode: 'stub',
      bindingsConfigured: configuredBindings,
      awsRegionSet: Boolean(process.env.AWS_REGION?.trim()),
    }),
  };
}
