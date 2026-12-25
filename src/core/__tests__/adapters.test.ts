import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  getActiveAdapterModes,
  getPorts,
  resetAdapterCache,
} from '@/core/adapters';
import { resetLocalStore } from '@/core/adapters/local/store';
import { SafeIdSchema, SampleIssueSchema } from '@/core/domain/types';
import { computeAdapterModes, parseAppEnv } from '@/lib/env';

describe('parseAppEnv & fail-closed guard', () => {
  it('defaults to local/mock modes with isDemoMode=true', () => {
    const env = parseAppEnv({});
    expect(env).toMatchObject({
      NODE_ENV: 'development',
      DATA_SOURCE: 'local',
      AI_MODE: 'mock',
      STORAGE_MODE: 'local',
      AUTH_MODE: 'local',
      ALLOW_DEMO_FALLBACK: false,
    });
    expect(computeAdapterModes(env)).toEqual({
      dataSource: 'local',
      aiMode: 'mock',
      storageMode: 'local',
      authMode: 'local',
      isDemoMode: true,
    });
  });

  it('fails closed when NODE_ENV=production and DATA_SOURCE=local without ALLOW_DEMO_FALLBACK', () => {
    expect(() =>
      parseAppEnv({
        NODE_ENV: 'production',
        DATA_SOURCE: 'local',
      }),
    ).toThrow(/ALLOW_DEMO_FALLBACK=true/);
  });

  it('fails closed when NODE_ENV=production, ALLOW_DEMO_FALLBACK=false, and AI_MODE=mock', () => {
    expect(() =>
      parseAppEnv({
        NODE_ENV: 'production',
        DATA_SOURCE: 'aws',
        AI_MODE: 'mock',
        STORAGE_MODE: 's3',
        AUTH_MODE: 'cognito',
        ALLOW_DEMO_FALLBACK: 'false',
      }),
    ).toThrow(/AI_MODE=mock/);
  });

  it('allows NODE_ENV=production fallback when ALLOW_DEMO_FALLBACK=true with SESSION_SECRET', () => {
    const env = parseAppEnv({
      NODE_ENV: 'production',
      DATA_SOURCE: 'local',
      AI_MODE: 'mock',
      STORAGE_MODE: 'local',
      AUTH_MODE: 'local',
      ALLOW_DEMO_FALLBACK: 'true',
      SESSION_SECRET: 'test-only-production-session-secret-32chars',
    });
    expect(env.ALLOW_DEMO_FALLBACK).toBe(true);
    expect(computeAdapterModes(env).isDemoMode).toBe(true);
  });

  it('parses all-AWS production flags cleanly with isDemoMode=false', () => {
    const env = parseAppEnv({
      NODE_ENV: 'production',
      DATA_SOURCE: 'aws',
      AI_MODE: 'bedrock',
      STORAGE_MODE: 's3',
      AUTH_MODE: 'cognito',
    });
    expect(computeAdapterModes(env)).toEqual({
      dataSource: 'aws',
      aiMode: 'bedrock',
      storageMode: 's3',
      authMode: 'cognito',
      isDemoMode: false,
    });
  });
});

describe('Zod domain schemas', () => {
  it('validates SafeIdSchema strictly against traversal and markup', () => {
    expect(SafeIdSchema.safeParse('dl-rd-001').success).toBe(true);
    expect(SafeIdSchema.safeParse('../etc/passwd').success).toBe(false);
    expect(SafeIdSchema.safeParse('<script>').success).toBe(false);
    expect(SafeIdSchema.safeParse('').success).toBe(false);
  });

  it('rejects malformed SampleIssue DTOs', () => {
    const validBase = {
      id: 'dl-rd-001',
      title: 'Deep pothole',
      language: 'en',
      category: 'pothole',
      status: 'in_progress',
      severity: 4,
      wardZone: 'Connaught Place',
      areaLabel: 'Connaught Place',
      jurisdiction: 'NDMC',
      evidenceCount: 3,
      confirmCount: 8,
      updatedAtIso: '2026-12-24T06:45:00.000Z',
    };

    expect(SampleIssueSchema.safeParse(validBase).success).toBe(true);
    expect(
      SampleIssueSchema.safeParse({ ...validBase, title: '' }).success,
    ).toBe(false);
    expect(
      SampleIssueSchema.safeParse({ ...validBase, severity: 6 }).success,
    ).toBe(false);
    expect(
      SampleIssueSchema.safeParse({ ...validBase, evidenceCount: 0 }).success,
    ).toBe(false);
    expect(
      SampleIssueSchema.safeParse({ ...validBase, unexpectedField: true })
        .success,
    ).toBe(false);
  });
});

describe('getPorts() adapter factory', () => {
  beforeEach(() => {
    resetAdapterCache();
    vi.stubEnv('NODE_ENV', 'test');
    vi.stubEnv('DATA_SOURCE', 'local');
    vi.stubEnv('AI_MODE', 'mock');
    vi.stubEnv('STORAGE_MODE', 'local');
    vi.stubEnv('AUTH_MODE', 'local');
  });

  afterEach(() => {
    resetAdapterCache();
    resetLocalStore();
    vi.unstubAllEnvs();
  });

  it('returns cached local port bundle in demo mode and authentic Rajiv Chowk convergence cluster', async () => {
    const portsA = getPorts();
    const portsB = getPorts();

    expect(portsA).toBe(portsB);
    expect(getActiveAdapterModes().isDemoMode).toBe(true);

    const preview = await portsA.issues.getIssueById('dl-rd-001');
    expect(preview).not.toBeNull();
    expect(preview?.title).toBe(
      'Deep road pothole near Rajiv Chowk Metro Gate 4',
    );
    expect(preview?.areaLabel).toBe('Connaught Place');
    expect(preview?.jurisdiction).toBe('NDMC');
    expect(preview?.evidenceCount).toBe(3);
    expect(preview?.snippets).toHaveLength(3);
    expect(preview?.snippets?.map((s) => s.language)).toEqual([
      'en',
      'hi',
      'hinglish',
    ]);
    expect(preview?.snippets?.[0]?.text).toBe(
      'Large pothole outside Rajiv Chowk Gate 4 causing traffic slowdown.',
    );
    expect(preview?.snippets?.[1]?.text).toBe(
      'राजीव चौक गेट 4 के बाहर सड़क पर बहुत बड़ा गड्ढा है।',
    );
    expect(preview?.snippets?.[2]?.text).toBe(
      'Gate 4 Rajiv Chowk ke paas deep gaddha, rain me paani bhar gaya.',
    );

    const convergence = await portsA.issues.getConvergencePreview();
    expect(convergence.id).toBe('dl-rd-001');

    expect(await portsA.issues.getIssueById('../bad')).toBeNull();

    const stats = await portsA.issues.getImpactStats();
    expect(stats.canonicalIssues).toBe(21);
    expect(stats.totalEvidenceReports).toBe(54);
    expect(stats.duplicatesConsolidated).toBe(33);
    expect(stats.noiseReductionPercent).toBe(61);
    expect(stats.activeWards).toBe(6);

    const sampleDefault = await portsA.issues.listSampleIssues();
    expect(sampleDefault).toHaveLength(3);

    const session = await portsA.auth.getCurrentSession();
    expect(session).toEqual({ ok: true, data: null });

    const submit = await portsA.reports.submitDraft({
      description: 'Test pothole near Connaught Place inner circle',
      language: 'en',
      hideNamePublicly: false,
    });
    expect(submit.ok).toBe(true);
    if (submit.ok) {
      expect(submit.data.reportId).toMatch(/^[0-9a-f-]{36}$/i);
    }
  });

  it('binds DATA_SOURCE=aws, AUTH_MODE=cognito, AI_MODE=bedrock, and STORAGE_MODE=s3 cleanly', () => {
    vi.stubEnv('DATA_SOURCE', 'aws');
    vi.stubEnv('AI_MODE', 'mock');
    vi.stubEnv('STORAGE_MODE', 'local');
    vi.stubEnv('AUTH_MODE', 'cognito');
    vi.stubEnv('ALLOW_DEMO_FALLBACK', 'true');

    const awsDataPorts = getPorts();
    expect(awsDataPorts.modes.dataSource).toBe('aws');
    expect(awsDataPorts.modes.authMode).toBe('cognito');
    expect(awsDataPorts.modes.isDemoMode).toBe(true);

    resetAdapterCache();
    vi.stubEnv('NODE_ENV', 'production');
    vi.stubEnv('DATA_SOURCE', 'aws');
    vi.stubEnv('AI_MODE', 'bedrock');
    vi.stubEnv('STORAGE_MODE', 's3');
    vi.stubEnv('AUTH_MODE', 'cognito');

    const prodPorts = getPorts();
    expect(prodPorts.modes.dataSource).toBe('aws');
    expect(prodPorts.modes.aiMode).toBe('bedrock');
    expect(prodPorts.modes.storageMode).toBe('s3');
    expect(prodPorts.modes.authMode).toBe('cognito');
    expect(prodPorts.modes.isDemoMode).toBe(false);
  });

  it('rebinds cleanly when adapter env modes change across calls', () => {
    const localModes = getActiveAdapterModes();
    expect(localModes.isDemoMode).toBe(true);

    vi.stubEnv('DATA_SOURCE', 'aws');
    vi.stubEnv('AUTH_MODE', 'cognito');
    vi.stubEnv('ALLOW_DEMO_FALLBACK', 'true');
    const rebound = getPorts();
    expect(rebound.modes.dataSource).toBe('aws');
    expect(rebound.modes.authMode).toBe('cognito');

    vi.stubEnv('AI_MODE', 'bedrock');
    const bedrockRebound = getPorts();
    expect(bedrockRebound.modes.aiMode).toBe('bedrock');
  });
});
