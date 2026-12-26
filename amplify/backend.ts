import { defineBackend } from '@aws-amplify/backend';
import * as cdk from 'aws-cdk-lib';
import * as iam from 'aws-cdk-lib/aws-iam';
import * as s3 from 'aws-cdk-lib/aws-s3';
import { auth } from './auth/resource';
import { AuroraServerlessConstruct, parseAuroraMinAcu, type AuroraStage } from './custom/aurora';
import { aiPipeline } from './functions/ai-pipeline/resource';
import { healthProbe } from './functions/health-probe/resource';
import { storage } from './storage/resource';

const DEFAULT_AWS_REGION = 'ap-south-1';
const DEFAULT_VISION_MODEL_ID = 'amazon.nova-lite-v1:0';
const DEFAULT_EMBED_MODEL_ID = 'cohere.embed-multilingual-v3';
const FALLBACK_EMBED_MODEL_ID = 'amazon.titan-embed-text-v2:0';

function resolveDeployStage(raw?: string): AuroraStage {
  const normalized = (raw ?? 'dev').trim().toLowerCase();
  if (normalized === 'prod' || normalized === 'sandbox' || normalized === 'dev') {
    return normalized;
  }
  throw new Error(
    `Invalid CIVIC_DEPLOY_STAGE "${raw}": expected one of "dev", "sandbox", or "prod".`,
  );
}

function resolveCorsOrigins(stage: AuroraStage, raw?: string): string[] {
  const origins = (raw ?? '')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);

  if (stage === 'prod') {
    if (origins.length === 0) {
      throw new Error(
        'ALLOWED_CORS_ORIGINS must be explicitly configured when CIVIC_DEPLOY_STAGE=prod.',
      );
    }
    if (origins.includes('*')) {
      throw new Error(
        'Wildcard "*" CORS origin is forbidden when CIVIC_DEPLOY_STAGE=prod.',
      );
    }
    return origins;
  }

  return origins.length > 0 ? origins : ['http://localhost:3000'];
}

const stage = resolveDeployStage(process.env.CIVIC_DEPLOY_STAGE);
const awsRegion = process.env.AWS_REGION?.trim() || DEFAULT_AWS_REGION;
const bedrockRegion = process.env.BEDROCK_REGION?.trim() || awsRegion;
const bedrockVisionModelId =
  process.env.BEDROCK_VISION_MODEL_ID?.trim() || DEFAULT_VISION_MODEL_ID;
const bedrockEmbedModelId =
  process.env.BEDROCK_EMBED_MODEL_ID?.trim() || DEFAULT_EMBED_MODEL_ID;
const enableAurora =
  process.env.ENABLE_AURORA?.trim().toLowerCase() === 'true';
const minAcu = parseAuroraMinAcu(process.env.AURORA_MIN_ACU);
const corsOrigins = resolveCorsOrigins(stage, process.env.ALLOWED_CORS_ORIGINS);

/**
 * Unified CivicLens Amplify Gen 2 backend definition (INFRA-01, INFRA-03, D-03, D-04).
 *
 * Cost safety: Aurora Serverless v2 + VPC + Secrets Manager are gated behind
 * `ENABLE_AURORA=true` (default false) so zero-cost Neon PostgreSQL deployments
 * never accidentally provision Aurora resources or ongoing Secrets Manager fees.
 */
const backend = defineBackend({
  auth,
  storage,
  aiPipeline,
  healthProbe,
});

// Parameterized S3 CORS escape hatch for direct browser presigned PUT uploads.
// Overrides `cfnBucket.corsConfiguration` directly (instead of appending via
// `addCorsRule`) because AmplifyStorage installs a default wildcard
// `allowedOrigins: ['*']` rule that would otherwise persist in production.
const bucket = backend.storage.resources.bucket;
backend.storage.resources.cfnResources.cfnBucket.corsConfiguration = {
  corsRules: [
    {
      allowedMethods: [s3.HttpMethods.GET, s3.HttpMethods.PUT, s3.HttpMethods.HEAD],
      allowedOrigins: corsOrigins,
      allowedHeaders: ['Content-Type', 'x-amz-*'],
      exposedHeaders: [
        'ETag',
        'x-amz-server-side-encryption',
        'x-amz-request-id',
        'x-amz-id-2',
      ],
      maxAge: 3000,
    },
  ],
};

const aiPipelineLambda = backend.aiPipeline.resources.lambda;
const healthProbeLambda = backend.healthProbe.resources.lambda;

let auroraOutputsEnv: Record<string, string> = {};
if (enableAurora) {
  // Custom pure-CDK Aurora PostgreSQL Serverless v2 + RDS Data API stack (D-04).
  const auroraStack = backend.createStack('CivicLensAurora');
  const aurora = new AuroraServerlessConstruct(auroraStack, 'AuroraDatabase', {
    stage,
    minAcu,
    maxAcu: 2,
  });

  new cdk.CfnOutput(auroraStack, 'AuroraClusterArn', {
    value: aurora.cluster.clusterArn,
    description: 'RDS Data API resourceArn for CivicLens Aurora PostgreSQL Serverless v2',
  });

  if (aurora.secret) {
    new cdk.CfnOutput(auroraStack, 'AuroraSecretArn', {
      value: aurora.secret.secretArn,
      description: 'Secrets Manager ARN for Aurora master credentials',
    });
  }

  new cdk.CfnOutput(auroraStack, 'AuroraDatabaseName', {
    value: aurora.databaseName,
    description: 'Default CivicLens PostgreSQL database name',
  });

  // Scoped RDS Data API + Secrets Manager access for both Lambdas (zero manual wildcard policies).
  aurora.grantDataApiAccess(aiPipelineLambda);
  aurora.grantDataApiAccess(healthProbeLambda);

  auroraOutputsEnv = {
    AURORA_CLUSTER_ARN: aurora.cluster.clusterArn,
    AURORA_DATABASE_NAME: aurora.databaseName,
    ...(aurora.secret ? { AURORA_SECRET_ARN: aurora.secret.secretArn } : {}),
  };
}

// Non-secret runtime identifiers only — secrets remain in Secrets Manager / SSM Parameter Store.
const sharedRuntimeEnv: Record<string, string> = {
  EVIDENCE_BUCKET_NAME: bucket.bucketName,
  BEDROCK_REGION: bedrockRegion,
  BEDROCK_VISION_MODEL_ID: bedrockVisionModelId,
  BEDROCK_EMBED_MODEL_ID: bedrockEmbedModelId,
  ...auroraOutputsEnv,
};

for (const [key, value] of Object.entries(sharedRuntimeEnv)) {
  backend.aiPipeline.addEnvironment(key, value);
  backend.healthProbe.addEnvironment(key, value);
}

// Scoped Bedrock model & cross-region inference profile ARNs.
// Wildcard region on foundation-model ARNs ensures cross-region inference profile
// routing succeeds cleanly when BEDROCK_REGION differs from the routed target region.
const accountId = cdk.Stack.of(aiPipelineLambda).account;
const bedrockModelArns = [
  `arn:aws:bedrock:*::foundation-model/${DEFAULT_VISION_MODEL_ID}`,
  `arn:aws:bedrock:*::foundation-model/${DEFAULT_EMBED_MODEL_ID}`,
  `arn:aws:bedrock:*::foundation-model/${FALLBACK_EMBED_MODEL_ID}`,
  `arn:aws:bedrock:${bedrockRegion}:${accountId}:inference-profile/*`,
];

if (
  bedrockVisionModelId !== DEFAULT_VISION_MODEL_ID &&
  !bedrockVisionModelId.startsWith('arn:')
) {
  bedrockModelArns.push(`arn:aws:bedrock:*::foundation-model/${bedrockVisionModelId}`);
}
if (
  bedrockEmbedModelId !== DEFAULT_EMBED_MODEL_ID &&
  bedrockEmbedModelId !== FALLBACK_EMBED_MODEL_ID &&
  !bedrockEmbedModelId.startsWith('arn:')
) {
  bedrockModelArns.push(`arn:aws:bedrock:*::foundation-model/${bedrockEmbedModelId}`);
}

const bedrockInvokeStatement = new iam.PolicyStatement({
  actions: ['bedrock:InvokeModel'],
  resources: bedrockModelArns,
});

// Least-privilege IAM policies for ai-pipeline Lambda.
aiPipelineLambda.role?.addToPrincipalPolicy(
  new iam.PolicyStatement({
    actions: ['s3:GetObject', 's3:PutObject'],
    resources: [
      `${bucket.bucketArn}/evidence/raw/*`,
      `${bucket.bucketArn}/audio/uploads/*`,
      `${bucket.bucketArn}/transcribe/output/*`,
    ],
  }),
);
aiPipelineLambda.role?.addToPrincipalPolicy(
  new iam.PolicyStatement({
    actions: ['s3:PutObject'],
    resources: [`${bucket.bucketArn}/evidence/public/*`],
  }),
);
aiPipelineLambda.role?.addToPrincipalPolicy(
  new iam.PolicyStatement({
    actions: [
      'transcribe:StartTranscriptionJob',
      'transcribe:GetTranscriptionJob',
      'transcribe:ListTranscriptionJobs',
    ],
    resources: ['*'],
  }),
);
aiPipelineLambda.role?.addToPrincipalPolicy(bedrockInvokeStatement);

// Least-privilege IAM policies for health-probe Lambda.
// Note: S3 evaluates HeadObject under s3:GetObject (no standalone s3:HeadObject IAM action).
healthProbeLambda.role?.addToPrincipalPolicy(
  new iam.PolicyStatement({
    actions: ['s3:PutObject', 's3:GetObject'],
    resources: [`${bucket.bucketArn}/evidence/raw/health-probe/*`],
  }),
);
healthProbeLambda.role?.addToPrincipalPolicy(
  new iam.PolicyStatement({
    actions: ['transcribe:ListTranscriptionJobs'],
    resources: ['*'],
  }),
);
healthProbeLambda.role?.addToPrincipalPolicy(bedrockInvokeStatement);

export default backend;
