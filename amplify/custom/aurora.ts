import * as cdk from 'aws-cdk-lib';
import * as ec2 from 'aws-cdk-lib/aws-ec2';
import * as iam from 'aws-cdk-lib/aws-iam';
import * as rds from 'aws-cdk-lib/aws-rds';
import type * as secretsmanager from 'aws-cdk-lib/aws-secretsmanager';
import { Construct } from 'constructs';

export type AuroraStage = 'dev' | 'sandbox' | 'prod';

export interface AuroraServerlessProps {
  stage: AuroraStage;
  /**
   * Minimum ACU capacity (D-02).
   * Must be `0` (auto-pause in idle dev) or `0.5..128` in `0.5` increments.
   */
  minAcu: number;
  /** Maximum ACU capacity (defaults to 2, must be >= minAcu and >= 0.5). */
  maxAcu?: number;
  /**
   * Auto-pause duration in seconds when `minAcu === 0`.
   * Valid range: 300..86400. Ignored (omitted) when `minAcu >= 0.5`.
   */
  autoPauseSeconds?: number;
  /** Logical PostgreSQL database name (defaults to 'civiclens'). */
  databaseName?: string;
}

const DEFAULT_MAX_ACU = 2;
const DEFAULT_AUTO_PAUSE_SECONDS = 300;
const DEFAULT_DATABASE_NAME = 'civiclens';
const MIN_AUTO_PAUSE_SECONDS = 300;
const MAX_AUTO_PAUSE_SECONDS = 86400;
const MAX_ALLOWED_ACU = 128;

/**
 * Validates that an ACU value is `0` or between `0.5` and `128` in `0.5` steps.
 */
export function isValidAuroraMinAcu(value: number): boolean {
  if (!Number.isFinite(value) || value < 0 || value > MAX_ALLOWED_ACU) {
    return false;
  }
  if (value === 0) {
    return true;
  }
  if (value < 0.5) {
    return false;
  }
  return Number.isInteger(value * 2);
}

/**
 * Parses `AURORA_MIN_ACU` from environment (D-02).
 * Defaults to `0` (auto-pause enabled for inexpensive dev/sandbox).
 */
export function parseAuroraMinAcu(raw?: string): number {
  if (raw === undefined || raw.trim() === '') {
    return 0;
  }
  const trimmed = raw.trim();
  const parsed = Number(trimmed);
  if (!isValidAuroraMinAcu(parsed)) {
    throw new Error(
      `Invalid AURORA_MIN_ACU "${trimmed}": must be 0 or between 0.5 and 128 in 0.5 increments.`,
    );
  }
  return parsed;
}

/**
 * Pure CDK construct provisioning Aurora PostgreSQL Serverless v2 with RDS Data API
 * inside an isolated zero-NAT-gateway VPC (INFRA-03, D-02, D-04, D-05).
 *
 * Uses zero `Vpc.fromLookup` calls so `Template.fromStack` unit assertions execute
 * cleanly offline without AWS credentials or CLI access (D-01).
 *
 * NOTE: Aurora PG 16.8 (`VER_16_8`) supports both `postgis` and `pgvector >= 0.8.0`.
 * Exact available minor version in live `ap-south-1` MUST be verified via AWS CLI
 * and `scripts/verify-db-extensions.ts` before Phase 3 migrations (D-01, D-06).
 */
export class AuroraServerlessConstruct extends Construct {
  public readonly vpc: ec2.Vpc;
  public readonly cluster: rds.DatabaseCluster;
  public readonly secret: secretsmanager.ISecret | undefined;
  public readonly databaseName: string;

  constructor(scope: Construct, id: string, props: AuroraServerlessProps) {
    super(scope, id);

    if (!isValidAuroraMinAcu(props.minAcu)) {
      throw new Error(
        `Invalid minAcu ${props.minAcu}: must be 0 or between 0.5 and 128 in 0.5 increments.`,
      );
    }

    const maxAcu = props.maxAcu ?? DEFAULT_MAX_ACU;
    if (!Number.isFinite(maxAcu) || maxAcu < 0.5 || maxAcu > MAX_ALLOWED_ACU || !Number.isInteger(maxAcu * 2)) {
      throw new Error(
        `Invalid maxAcu ${maxAcu}: must be between 0.5 and 128 in 0.5 increments.`,
      );
    }
    if (maxAcu < props.minAcu) {
      throw new Error(`maxAcu (${maxAcu}) must be greater than or equal to minAcu (${props.minAcu}).`);
    }

    const autoPauseSeconds = props.autoPauseSeconds ?? DEFAULT_AUTO_PAUSE_SECONDS;
    if (
      props.minAcu === 0 &&
      (!Number.isInteger(autoPauseSeconds) ||
        autoPauseSeconds < MIN_AUTO_PAUSE_SECONDS ||
        autoPauseSeconds > MAX_AUTO_PAUSE_SECONDS)
    ) {
      throw new Error(
        `Invalid autoPauseSeconds ${autoPauseSeconds}: must be an integer between ${MIN_AUTO_PAUSE_SECONDS} and ${MAX_AUTO_PAUSE_SECONDS}.`,
      );
    }

    const isProd = props.stage === 'prod';
    this.databaseName = props.databaseName ?? DEFAULT_DATABASE_NAME;

    // Isolated VPC with zero NAT Gateways ($0/mo NAT cost) because RDS Data API
    // communicates over AWS-managed HTTPS endpoints rather than VPC ENIs.
    this.vpc = new ec2.Vpc(this, 'AuroraVpc', {
      maxAzs: 2,
      natGateways: 0,
      subnetConfiguration: [
        {
          name: 'aurora-isolated',
          subnetType: ec2.SubnetType.PRIVATE_ISOLATED,
        },
      ],
    });

    // Verified Aurora PG 16.8 constant in aws-cdk-lib@2.279.0 (supports pgvector >= 0.8.0 + postgis).
    // Live ap-south-1 availability is verified in scripts/verify-db-extensions.ts (D-06).
    const engine = rds.DatabaseClusterEngine.auroraPostgres({
      version: rds.AuroraPostgresEngineVersion.VER_16_8,
    });

    this.cluster = new rds.DatabaseCluster(this, 'Cluster', {
      engine,
      defaultDatabaseName: this.databaseName,
      credentials: rds.Credentials.fromGeneratedSecret('civiclens_admin'),
      enableDataApi: true,
      storageEncrypted: true,
      vpc: this.vpc,
      vpcSubnets: {
        subnetType: ec2.SubnetType.PRIVATE_ISOLATED,
      },
      writer: rds.ClusterInstance.serverlessV2('writer'),
      serverlessV2MinCapacity: props.minAcu,
      serverlessV2MaxCapacity: maxAcu,
      // CRITICAL CDK v2 API: use `serverlessV2AutoPauseDuration` (NOT v1 `secondsUntilAutoPause`),
      // and omit entirely when minAcu >= 0.5 to prevent live-demo auto-pause hangs (D-02).
      ...(props.minAcu === 0
        ? { serverlessV2AutoPauseDuration: cdk.Duration.seconds(autoPauseSeconds) }
        : {}),
      // Environment-aware destruction protection (D-05).
      removalPolicy: isProd ? cdk.RemovalPolicy.SNAPSHOT : cdk.RemovalPolicy.DESTROY,
      deletionProtection: isProd,
    });

    this.secret = this.cluster.secret;
  }

  /**
   * Grants scoped RDS Data API actions and Secrets Manager read access to a Lambda/role.
   */
  public grantDataApiAccess(grantee: iam.IGrantable): iam.Grant {
    return this.cluster.grantDataApiAccess(grantee);
  }
}

/**
 * Helper to create a standalone CDK stack wrapping AuroraServerlessConstruct
 * (used for offline `Template.fromStack` verification and reusable deployments).
 */
export function createAuroraStack(
  scope: Construct,
  id: string,
  props: cdk.StackProps & AuroraServerlessProps,
): { stack: cdk.Stack; aurora: AuroraServerlessConstruct } {
  const { stage, minAcu, maxAcu, autoPauseSeconds, databaseName, ...stackProps } = props;
  const stack = new cdk.Stack(scope, id, stackProps);
  const aurora = new AuroraServerlessConstruct(stack, 'CivicLensAurora', {
    stage,
    minAcu,
    maxAcu,
    autoPauseSeconds,
    databaseName,
  });

  new cdk.CfnOutput(stack, 'AuroraClusterArn', {
    value: aurora.cluster.clusterArn,
    description: 'RDS Data API resourceArn for CivicLens Aurora PostgreSQL Serverless v2',
  });

  if (aurora.secret) {
    new cdk.CfnOutput(stack, 'AuroraSecretArn', {
      value: aurora.secret.secretArn,
      description: 'Secrets Manager ARN for Aurora master credentials',
    });
  }

  new cdk.CfnOutput(stack, 'AuroraDatabaseName', {
    value: aurora.databaseName,
    description: 'Default CivicLens PostgreSQL database name',
  });

  return { stack, aurora };
}
