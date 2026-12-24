import { defineFunction } from '@aws-amplify/backend';

/**
 * Phase 6 async AI & media pipeline Lambda stub (INFRA-01, D-08).
 *
 * Note: Never set the reserved Lambda `AWS_REGION` key in `environment`.
 * Runtime region is provided automatically by AWS Lambda, and cross-region
 * Bedrock inference fallback is configured via `BEDROCK_REGION` in backend.ts.
 * Phase 6 will attach full Transcribe, Bedrock Converse/InvokeModel, and
 * Aurora Data API orchestration logic here.
 */
export const aiPipeline = defineFunction({
  name: 'civiclens-ai-pipeline',
  entry: './handler.ts',
  runtime: 22,
  timeoutSeconds: 120,
  memoryMB: 512,
  environment: {
    CIVIC_PIPELINE_PHASE: 'phase-6-stub',
  },
});
