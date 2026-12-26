// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { AwsProbeReport } from '@/lib/aws/health-probe-core';

const runAwsLiveProbesFromEnvMock = vi.fn<() => Promise<AwsProbeReport>>();
const resolveServerSecretMock = vi.fn<
  (input: { directValue?: string; paramName?: string; region: string }) => Promise<string | undefined>
>();

vi.mock('@/lib/aws/health-probe', () => ({
  runAwsLiveProbesFromEnv: () => runAwsLiveProbesFromEnvMock(),
}));

vi.mock('@/lib/aws/ssm-secrets', () => ({
  resolveServerSecret: (input: { directValue?: string; paramName?: string; region: string }) =>
    resolveServerSecretMock(input),
}));

import { GET } from '@/app/api/health/route';

const PASSING_REPORT: AwsProbeReport = {
  ok: true,
  checks: {
    s3: { ok: true, latencyMs: 12 },
    transcribe: { ok: true, latencyMs: 18 },
    bedrockConverse: { ok: true, latencyMs: 220 },
    bedrockEmbedding: { ok: true, latencyMs: 140, dimensions: 1024 },
    auroraDataApi: { ok: true, latencyMs: 45 },
  },
};

const FAILING_REPORT: AwsProbeReport = {
  ok: false,
  checks: {
    ...PASSING_REPORT.checks,
    auroraDataApi: { ok: false, latencyMs: 30, errorCode: 'AccessDeniedException' },
  },
};

describe('GET /api/health', () => {
  const originalEnv = { ...process.env };

  beforeEach(() => {
    runAwsLiveProbesFromEnvMock.mockReset();
    resolveServerSecretMock.mockReset();
    resolveServerSecretMock.mockImplementation(async ({ directValue }) => directValue?.trim() || undefined);
    delete process.env.HEALTH_PROBE_TOKEN;
    delete process.env.HEALTH_PROBE_PARAM_NAME;
    delete process.env.AURORA_CLUSTER_ARN;
    delete process.env.AURORA_SECRET_ARN;
    delete process.env.EVIDENCE_BUCKET_NAME;
    process.env.AWS_REGION = 'ap-south-1';
    process.env.DATA_SOURCE = 'local';
    process.env.AI_MODE = 'mock';
    process.env.STORAGE_MODE = 'local';
    process.env.AUTH_MODE = 'local';
    process.env.ALLOW_DEMO_FALLBACK = 'true';
  });

  afterEach(() => {
    process.env = { ...originalEnv };
  });

  it('returns HTTP 200 with exact 6-key public payload and no secrets/ARNs/bucket/region leaks', async () => {
    process.env.AURORA_CLUSTER_ARN = 'arn:aws:rds:ap-south-1:123456789012:cluster:secret-cluster';
    process.env.EVIDENCE_BUCKET_NAME = 'civiclens-private-evidence-bucket';
    process.env.HEALTH_PROBE_TOKEN = 'super-secret-health-token';

    const response = await GET(new Request('http://localhost:3000/api/health'));
    expect(response.status).toBe(200);
    expect(response.headers.get('cache-control')).toBe('no-store');

    const body = (await response.json()) as Record<string, unknown>;
    expect(Object.keys(body).sort()).toEqual([
      'aiMode',
      'authMode',
      'dataSource',
      'isDemoMode',
      'status',
      'storageMode',
    ]);
    expect(body).toEqual({
      status: 'ok',
      dataSource: 'local',
      aiMode: 'mock',
      storageMode: 'local',
      authMode: 'local',
      isDemoMode: true,
    });

    const serialized = JSON.stringify(body);
    expect(serialized).not.toContain('arn:aws');
    expect(serialized).not.toContain('civiclens-private-evidence-bucket');
    expect(serialized).not.toContain('super-secret-health-token');
    expect(serialized).not.toContain('ap-south-1');
    expect(runAwsLiveProbesFromEnvMock).not.toHaveBeenCalled();
  });

  it('fails closed with HTTP 503 on ?probe=live when HEALTH_PROBE_TOKEN is unset or whitespace', async () => {
    process.env.HEALTH_PROBE_TOKEN = '   ';

    const response = await GET(
      new Request('http://localhost:3000/api/health?probe=live', {
        headers: { 'x-health-token': '   ' },
      }),
    );

    expect(response.status).toBe(503);
    expect(response.headers.get('cache-control')).toBe('no-store');
    expect(await response.json()).toEqual({
      status: 'error',
      errorCode: 'ProbeTokenUnconfigured',
    });
    expect(runAwsLiveProbesFromEnvMock).not.toHaveBeenCalled();
  });

  it('returns HTTP 401 on ?probe=live when x-health-token is missing, wrong same-length, or different-length', async () => {
    process.env.HEALTH_PROBE_TOKEN = 'expected-token-123';

    for (const headerValue of [undefined, '', 'expected-token-124', 'short', 'much-longer-token-value-99999']) {
      const headers = new Headers();
      if (headerValue !== undefined) {
        headers.set('x-health-token', headerValue);
      }
      const response = await GET(
        new Request('http://localhost:3000/api/health?probe=live', { headers }),
      );
      expect(response.status).toBe(401);
      expect(response.headers.get('cache-control')).toBe('no-store');
      expect(await response.json()).toEqual({
        status: 'error',
        errorCode: 'Unauthorized',
      });
    }

    expect(runAwsLiveProbesFromEnvMock).not.toHaveBeenCalled();
  });

  it('executes live probe when x-health-token matches and returns 200 on pass or 503 on degraded', async () => {
    process.env.HEALTH_PROBE_TOKEN = 'expected-token-123';
    runAwsLiveProbesFromEnvMock.mockResolvedValueOnce(PASSING_REPORT);

    const okResponse = await GET(
      new Request('http://localhost:3000/api/health?probe=live', {
        headers: { 'x-health-token': 'expected-token-123' },
      }),
    );
    expect(okResponse.status).toBe(200);
    expect(okResponse.headers.get('cache-control')).toBe('no-store');
    const okBody = (await okResponse.json()) as Record<string, unknown>;
    expect(okBody.status).toBe('ok');
    expect(okBody.probe).toEqual(PASSING_REPORT);
    expect(JSON.stringify(okBody)).not.toContain('expected-token-123');

    runAwsLiveProbesFromEnvMock.mockResolvedValueOnce(FAILING_REPORT);
    const failResponse = await GET(
      new Request('http://localhost:3000/api/health?probe=live', {
        headers: { 'x-health-token': 'expected-token-123' },
      }),
    );
    expect(failResponse.status).toBe(503);
    const failBody = (await failResponse.json()) as Record<string, unknown>;
    expect(failBody.status).toBe('degraded');
    expect(failBody.probe).toEqual(FAILING_REPORT);
  });

  it('resolves HEALTH_PROBE_PARAM_NAME from SSM and returns 200 on matching token', async () => {
    process.env.HEALTH_PROBE_PARAM_NAME = '/civiclens/prod/health-probe-token';
    resolveServerSecretMock.mockResolvedValueOnce('ssm-secret-token-xyz');
    runAwsLiveProbesFromEnvMock.mockResolvedValueOnce(PASSING_REPORT);

    const response = await GET(
      new Request('http://localhost:3000/api/health?probe=live', {
        headers: { 'x-health-token': 'ssm-secret-token-xyz' },
      }),
    );

    expect(response.status).toBe(200);
    expect(resolveServerSecretMock).toHaveBeenCalledWith({
      directValue: undefined,
      paramName: '/civiclens/prod/health-probe-token',
      region: 'ap-south-1',
    });
    const body = (await response.json()) as Record<string, unknown>;
    expect(body.status).toBe('ok');
    expect(JSON.stringify(body)).not.toContain('ssm-secret-token-xyz');
  });

  it('returns HTTP 401 when HEALTH_PROBE_PARAM_NAME resolves a token that does not match header', async () => {
    process.env.HEALTH_PROBE_PARAM_NAME = '/civiclens/prod/health-probe-token';
    resolveServerSecretMock.mockResolvedValueOnce('ssm-secret-token-xyz');

    const response = await GET(
      new Request('http://localhost:3000/api/health?probe=live', {
        headers: { 'x-health-token': 'wrong-token' },
      }),
    );

    expect(response.status).toBe(401);
    expect(response.headers.get('cache-control')).toBe('no-store');
    expect(await response.json()).toEqual({
      status: 'error',
      errorCode: 'Unauthorized',
    });
    expect(runAwsLiveProbesFromEnvMock).not.toHaveBeenCalled();
  });

  it('returns HTTP 503 ProbeTokenUnavailable when SSM retrieval fails without leaking details', async () => {
    process.env.HEALTH_PROBE_PARAM_NAME = '/civiclens/prod/health-probe-token';
    resolveServerSecretMock.mockRejectedValueOnce(new Error('Failed to read SSM parameter (AccessDeniedException).'));

    const response = await GET(
      new Request('http://localhost:3000/api/health?probe=live', {
        headers: { 'x-health-token': 'any-token' },
      }),
    );

    expect(response.status).toBe(503);
    expect(response.headers.get('cache-control')).toBe('no-store');
    expect(await response.json()).toEqual({
      status: 'error',
      errorCode: 'ProbeTokenUnavailable',
    });
    expect(runAwsLiveProbesFromEnvMock).not.toHaveBeenCalled();
  });
});
