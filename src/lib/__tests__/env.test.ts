// @vitest-environment node
import { describe, expect, it } from 'vitest';
import {
  parseAllowedCorsOrigins,
  parseAppEnv,
  resolveBedrockRegion,
} from '@/lib/env';

describe('src/lib/env.ts', () => {
  it('defaults to Phase 1 local/mock adapter modes and ap-south-1 AWS defaults on empty env', () => {
    const env = parseAppEnv({});

    expect(env.NODE_ENV).toBe('development');
    expect(env.DATA_SOURCE).toBe('local');
    expect(env.AI_MODE).toBe('mock');
    expect(env.STORAGE_MODE).toBe('local');
    expect(env.AUTH_MODE).toBe('local');
    expect(env.ALLOW_DEMO_FALLBACK).toBe(false);
    expect(env.AWS_REGION).toBe('ap-south-1');
    expect(env.BEDROCK_REGION).toBeUndefined();
    expect(env.BEDROCK_VISION_MODEL_ID).toBe('amazon.nova-lite-v1:0');
    expect(env.BEDROCK_EMBED_MODEL_ID).toBe('cohere.embed-multilingual-v3');
    expect(env.AURORA_MIN_ACU).toBe(0);
    expect(env.AURORA_DATABASE_NAME).toBe('civiclens');
    expect(env.AURORA_CLUSTER_ARN).toBeUndefined();
    expect(env.AURORA_SECRET_ARN).toBeUndefined();
    expect(env.EVIDENCE_BUCKET_NAME).toBeUndefined();
    expect(env.ALLOWED_CORS_ORIGINS).toBeUndefined();
    expect(env.HEALTH_PROBE_TOKEN).toBeUndefined();
  });

  it('fails closed in production when any adapter is local/mock without ALLOW_DEMO_FALLBACK=true', () => {
    expect(() =>
      parseAppEnv({
        NODE_ENV: 'production',
        DATA_SOURCE: 'local',
        AI_MODE: 'bedrock',
        STORAGE_MODE: 's3',
        AUTH_MODE: 'cognito',
      }),
    ).toThrow(/Fail-closed guard/);

    expect(() =>
      parseAppEnv({
        NODE_ENV: 'production',
        DATA_SOURCE: 'aws',
        AI_MODE: 'mock',
        STORAGE_MODE: 's3',
        AUTH_MODE: 'cognito',
        ALLOW_DEMO_FALLBACK: 'false',
      }),
    ).toThrow(/Fail-closed guard/);
  });

  it('allows production when ALLOW_DEMO_FALLBACK=true (with SESSION_SECRET for local auth) or when all adapter modes are live AWS', () => {
    const fallbackEnv = parseAppEnv({
      NODE_ENV: 'production',
      ALLOW_DEMO_FALLBACK: 'true',
      SESSION_SECRET: 'test-only-production-session-secret-32chars',
    });
    expect(fallbackEnv.ALLOW_DEMO_FALLBACK).toBe(true);

    expect(() =>
      parseAppEnv({
        NODE_ENV: 'production',
        AUTH_MODE: 'local',
        ALLOW_DEMO_FALLBACK: 'true',
      }),
    ).toThrow(/SESSION_SECRET/);

    expect(() =>
      parseAppEnv({
        NODE_ENV: 'production',
        AUTH_MODE: 'local',
        ALLOW_DEMO_FALLBACK: 'true',
        SESSION_SECRET: 'too-short-secret',
      }),
    ).toThrow(/SESSION_SECRET/);

    const liveEnv = parseAppEnv({
      NODE_ENV: 'production',
      DATA_SOURCE: 'aws',
      AI_MODE: 'bedrock',
      STORAGE_MODE: 's3',
      AUTH_MODE: 'cognito',
    });
    expect(liveEnv.DATA_SOURCE).toBe('aws');
    expect(liveEnv.AI_MODE).toBe('bedrock');
    expect(liveEnv.STORAGE_MODE).toBe('s3');
    expect(liveEnv.AUTH_MODE).toBe('cognito');
  });

  it('resolves BEDROCK_REGION with fallback to AWS_REGION and normalizes empty strings', () => {
    const fallback = parseAppEnv({ AWS_REGION: 'ap-south-1', BEDROCK_REGION: '   ' });
    expect(fallback.BEDROCK_REGION).toBeUndefined();
    expect(resolveBedrockRegion(fallback)).toBe('ap-south-1');

    const override = parseAppEnv({ AWS_REGION: 'ap-south-1', BEDROCK_REGION: ' us-east-1 ' });
    expect(override.BEDROCK_REGION).toBe('us-east-1');
    expect(resolveBedrockRegion(override)).toBe('us-east-1');
  });

  it('validates AURORA_MIN_ACU half-step bounds strictly', () => {
    expect(parseAppEnv({}).AURORA_MIN_ACU).toBe(0);
    expect(parseAppEnv({ AURORA_MIN_ACU: '' }).AURORA_MIN_ACU).toBe(0);
    expect(parseAppEnv({ AURORA_MIN_ACU: '0' }).AURORA_MIN_ACU).toBe(0);
    expect(parseAppEnv({ AURORA_MIN_ACU: '0.5' }).AURORA_MIN_ACU).toBe(0.5);
    expect(parseAppEnv({ AURORA_MIN_ACU: '1' }).AURORA_MIN_ACU).toBe(1);
    expect(parseAppEnv({ AURORA_MIN_ACU: '2.5' }).AURORA_MIN_ACU).toBe(2.5);
    expect(parseAppEnv({ AURORA_MIN_ACU: '128' }).AURORA_MIN_ACU).toBe(128);

    for (const invalid of ['-1', '0.3', '0.25', '128.5', 'abc', '1e2']) {
      expect(() => parseAppEnv({ AURORA_MIN_ACU: invalid })).toThrow(/AURORA_MIN_ACU/);
    }
  });

  it('parses ALLOWED_CORS_ORIGINS CSV cleanly and defaults to localhost:3000', () => {
    expect(parseAllowedCorsOrigins()).toEqual(['http://localhost:3000']);
    expect(parseAllowedCorsOrigins('')).toEqual(['http://localhost:3000']);
    expect(parseAllowedCorsOrigins(' ,  , ')).toEqual(['http://localhost:3000']);
    expect(
      parseAllowedCorsOrigins(' https://app.civiclens.in , http://localhost:3000 , '),
    ).toEqual(['https://app.civiclens.in', 'http://localhost:3000']);
  });

  it('treats empty or whitespace-only HEALTH_PROBE_TOKEN as undefined while preserving non-empty tokens', () => {
    expect(parseAppEnv({ HEALTH_PROBE_TOKEN: '' }).HEALTH_PROBE_TOKEN).toBeUndefined();
    expect(parseAppEnv({ HEALTH_PROBE_TOKEN: '   \t\n ' }).HEALTH_PROBE_TOKEN).toBeUndefined();
    expect(parseAppEnv({ HEALTH_PROBE_TOKEN: 'secret-probe-token' }).HEALTH_PROBE_TOKEN).toBe(
      'secret-probe-token',
    );
  });
});
