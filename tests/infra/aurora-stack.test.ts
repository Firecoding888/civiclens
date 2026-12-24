// @vitest-environment node
import * as cdk from 'aws-cdk-lib';
import { Match, Template } from 'aws-cdk-lib/assertions';
import * as lambda from 'aws-cdk-lib/aws-lambda';
import { describe, expect, it } from 'vitest';
import { createAuroraStack, parseAuroraMinAcu } from '../../amplify/custom/aurora';

function synthesize(stage: 'dev' | 'sandbox' | 'prod', minAcu: number, maxAcu = 2) {
  const app = new cdk.App();
  const safeMin = String(minAcu).replace('.', 'p');
  const result = createAuroraStack(app, `TestAurora-${stage}-${safeMin}`, {
    env: { account: '111111111111', region: 'ap-south-1' },
    stage,
    minAcu,
    maxAcu,
  });
  return { ...result, template: Template.fromStack(result.stack) };
}

describe('AuroraServerlessConstruct (INFRA-03)', () => {
  it('configures dev minAcu=0 with auto-pause, Data API, encryption, zero NAT gateways, and DESTROY policy', () => {
    const { template } = synthesize('dev', 0, 2);

    template.hasResourceProperties('AWS::RDS::DBCluster', {
      Engine: 'aurora-postgresql',
      EnableHttpEndpoint: true,
      StorageEncrypted: true,
      DeletionProtection: false,
      ServerlessV2ScalingConfiguration: {
        MinCapacity: 0,
        MaxCapacity: 2,
        SecondsUntilAutoPause: 300,
      },
    });

    template.hasResource('AWS::RDS::DBCluster', {
      DeletionPolicy: 'Delete',
      UpdateReplacePolicy: 'Delete',
    });

    template.resourceCountIs('AWS::EC2::NatGateway', 0);
    template.resourceCountIs('AWS::SecretsManager::Secret', 1);
  });

  it('omits SecondsUntilAutoPause when minAcu=0.5 for live demos (D-02)', () => {
    const { template } = synthesize('dev', 0.5, 2);

    template.hasResourceProperties('AWS::RDS::DBCluster', {
      Engine: 'aurora-postgresql',
      EnableHttpEndpoint: true,
      ServerlessV2ScalingConfiguration: {
        MinCapacity: 0.5,
        MaxCapacity: 2,
        SecondsUntilAutoPause: Match.absent(),
      },
    });
  });

  it('enforces DeletionProtection and Snapshot DeletionPolicy in prod (D-05)', () => {
    const { template } = synthesize('prod', 0.5, 2);

    template.hasResourceProperties('AWS::RDS::DBCluster', {
      DeletionProtection: true,
      StorageEncrypted: true,
      EnableHttpEndpoint: true,
    });

    template.hasResource('AWS::RDS::DBCluster', {
      DeletionPolicy: 'Snapshot',
      UpdateReplacePolicy: 'Snapshot',
    });
  });

  it('grants scoped rds-data:ExecuteStatement and secretsmanager:GetSecretValue via grantDataApiAccess', () => {
    const app = new cdk.App();
    const { stack, aurora } = createAuroraStack(app, 'TestAurora-iam', {
      env: { account: '111111111111', region: 'ap-south-1' },
      stage: 'dev',
      minAcu: 0.5,
      maxAcu: 2,
    });
    const probeFn = new lambda.Function(stack, 'TestProbeFn', {
      runtime: lambda.Runtime.NODEJS_22_X,
      handler: 'index.handler',
      code: lambda.Code.fromInline('exports.handler = async () => ({ statusCode: 200 });'),
    });

    aurora.grantDataApiAccess(probeFn);

    const template = Template.fromStack(stack);
    const policies = template.findResources('AWS::IAM::Policy');
    const statements = Object.values(policies).flatMap((resource) => {
      const doc = (resource as { Properties?: { PolicyDocument?: { Statement?: unknown[] } } })
        .Properties?.PolicyDocument?.Statement;
      return Array.isArray(doc) ? doc : [];
    }) as Array<{ Action?: string | string[]; Resource?: unknown; Effect?: string }>;

    const executeStmt = statements.find((stmt) => {
      const actions = Array.isArray(stmt.Action) ? stmt.Action : stmt.Action ? [stmt.Action] : [];
      return stmt.Effect === 'Allow' && actions.includes('rds-data:ExecuteStatement');
    });
    expect(executeStmt).toBeDefined();
    expect(executeStmt?.Resource).not.toBe('*');

    const secretStmt = statements.find((stmt) => {
      const actions = Array.isArray(stmt.Action) ? stmt.Action : stmt.Action ? [stmt.Action] : [];
      return stmt.Effect === 'Allow' && actions.includes('secretsmanager:GetSecretValue');
    });
    expect(secretStmt).toBeDefined();
    expect(secretStmt?.Resource).not.toBe('*');
  });

  it('validates AURORA_MIN_ACU via parseAuroraMinAcu', () => {
    expect(parseAuroraMinAcu(undefined)).toBe(0);
    expect(parseAuroraMinAcu('')).toBe(0);
    expect(parseAuroraMinAcu('0')).toBe(0);
    expect(parseAuroraMinAcu('0.5')).toBe(0.5);
    expect(parseAuroraMinAcu('1')).toBe(1);
    expect(parseAuroraMinAcu('2.5')).toBe(2.5);

    expect(() => parseAuroraMinAcu('-1')).toThrow(/Invalid AURORA_MIN_ACU/);
    expect(() => parseAuroraMinAcu('0.3')).toThrow(/Invalid AURORA_MIN_ACU/);
    expect(() => parseAuroraMinAcu('abc')).toThrow(/Invalid AURORA_MIN_ACU/);
    expect(() => parseAuroraMinAcu('256')).toThrow(/Invalid AURORA_MIN_ACU/);
  });
});
