// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const createdPools: Array<{
  options: { connectionString?: string; max?: number; idleTimeoutMillis?: number };
  end: ReturnType<typeof vi.fn>;
  on: ReturnType<typeof vi.fn>;
  errorHandlers: Array<(err: unknown) => void>;
}> = [];

const resolveServerSecretMock = vi.fn<
  (input: { directValue?: string; paramName?: string; region: string }) => Promise<string | undefined>
>();

vi.mock('pg', () => ({
  Pool: class MockPool {
    options: { connectionString?: string; max?: number; idleTimeoutMillis?: number };
    end = vi.fn(() => Promise.resolve());
    errorHandlers: Array<(err: unknown) => void> = [];
    on = vi.fn((event: string, handler: (err: unknown) => void) => {
      if (event === 'error') {
        this.errorHandlers.push(handler);
      }
      return this;
    });

    constructor(options: { connectionString?: string; max?: number; idleTimeoutMillis?: number }) {
      this.options = options;
      createdPools.push(this);
    }
  },
}));

vi.mock('drizzle-orm/node-postgres', () => ({
  drizzle: ({ client }: { client: unknown }) => ({ __mockClient: client }),
}));

vi.mock('@/lib/aws/ssm-secrets', () => ({
  resolveServerSecret: (input: { directValue?: string; paramName?: string; region: string }) =>
    resolveServerSecretMock(input),
}));

import { createDb, createDbAsync, POOL_DRAIN_DELAY_MS } from '@/db';

describe('src/db/index.ts PostgreSQL pool lifecycle', () => {
  const originalEnv = { ...process.env };
  const g = globalThis as unknown as {
    __civicPgPool?: unknown;
    __civicPgConnectionString?: string;
    __civicDrainingPools?: Map<unknown, ReturnType<typeof setTimeout>>;
  };

  beforeEach(() => {
    vi.useFakeTimers();
    createdPools.length = 0;
    resolveServerSecretMock.mockReset();
    delete g.__civicPgPool;
    delete g.__civicPgConnectionString;
    if (g.__civicDrainingPools) {
      for (const timer of g.__civicDrainingPools.values()) {
        clearTimeout(timer);
      }
      g.__civicDrainingPools.clear();
    }
    delete process.env.AURORA_CLUSTER_ARN;
    delete process.env.AURORA_SECRET_ARN;
    delete process.env.DATABASE_URL;
    delete process.env.DATABASE_URL_PARAM_NAME;
    process.env.AWS_REGION = 'ap-south-1';
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
    process.env = { ...originalEnv };
  });

  it('reuses the existing pool when DATABASE_URL is unchanged', () => {
    process.env.DATABASE_URL = 'postgresql://user:pass@host-a/db?sslmode=require';
    createDb();
    createDb();

    expect(createdPools).toHaveLength(1);
    expect(createdPools[0]?.end).not.toHaveBeenCalled();
  });

  it('gracefully drains replaced pools after POOL_DRAIN_DELAY_MS on secret rotation', async () => {
    process.env.DATABASE_URL_PARAM_NAME = '/civiclens/prod/database-url';
    resolveServerSecretMock
      .mockResolvedValueOnce('postgresql://user:pass-v1@host-pooler/db?sslmode=require')
      .mockResolvedValueOnce('postgresql://user:pass-v2@host-pooler/db?sslmode=require');

    await createDbAsync();
    expect(createdPools).toHaveLength(1);
    const oldPool = createdPools[0]!;

    // Simulate rotated secret after SSM cache expiry
    await createDbAsync();
    expect(createdPools).toHaveLength(2);
    const newPool = createdPools[1]!;

    // Old pool MUST stay open for in-flight requests during the grace window
    expect(oldPool.end).not.toHaveBeenCalled();
    expect(newPool.end).not.toHaveBeenCalled();

    // Just before grace expiry, still draining
    vi.advanceTimersByTime(POOL_DRAIN_DELAY_MS - 1);
    expect(oldPool.end).not.toHaveBeenCalled();

    // At grace expiry, old pool drains cleanly and new pool stays active
    vi.advanceTimersByTime(1);
    expect(oldPool.end).toHaveBeenCalledTimes(1);
    expect(newPool.end).not.toHaveBeenCalled();
  });

  it('attaches a sanitized pool error handler that never logs credentials or raw messages', () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    process.env.DATABASE_URL = 'postgresql://admin:super-secret-password@host/db';

    createDb();
    const pool = createdPools[0]!;
    expect(pool.errorHandlers).toHaveLength(1);

    const err = new Error('connection terminated postgresql://admin:super-secret-password@host/db');
    err.name = 'ConnectionError';
    pool.errorHandlers[0]!(err);

    expect(warnSpy).toHaveBeenCalledTimes(1);
    const logged = String(warnSpy.mock.calls[0]?.[0] ?? '');
    expect(logged).toContain('ConnectionError');
    expect(logged).not.toContain('super-secret-password');
    expect(logged).not.toContain('postgresql://');
  });
});
