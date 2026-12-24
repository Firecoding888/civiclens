import 'server-only';

import {
  EXPECTED_EMBEDDING_DIMENSIONS,
  assertTranscribeOptionsSafe,
  buildEmbeddingPayload,
  extractEmbeddingVector,
  runAwsLiveProbes,
  sanitizeErrorCode,
  type AwsProbeClients,
  type AwsProbeConfig,
  type AwsProbeReport,
  type ProbeCheckResult,
} from '@/lib/aws/health-probe-core';
import { parseAppEnv, resolveBedrockRegion } from '@/lib/env';

export {
  EXPECTED_EMBEDDING_DIMENSIONS,
  assertTranscribeOptionsSafe,
  buildEmbeddingPayload,
  extractEmbeddingVector,
  runAwsLiveProbes,
  sanitizeErrorCode,
  type AwsProbeClients,
  type AwsProbeConfig,
  type AwsProbeReport,
  type ProbeCheckResult,
};

export async function runAwsLiveProbesFromEnv(
  clients?: AwsProbeClients,
): Promise<AwsProbeReport> {
  const env = parseAppEnv();
  return runAwsLiveProbes(
    {
      region: env.AWS_REGION,
      bedrockRegion: resolveBedrockRegion(env),
      visionModelId: env.BEDROCK_VISION_MODEL_ID,
      embedModelId: env.BEDROCK_EMBED_MODEL_ID,
      evidenceBucketName: env.EVIDENCE_BUCKET_NAME,
      auroraClusterArn: env.AURORA_CLUSTER_ARN,
      auroraSecretArn: env.AURORA_SECRET_ARN,
      auroraDatabaseName: env.AURORA_DATABASE_NAME,
    },
    clients,
  );
}
