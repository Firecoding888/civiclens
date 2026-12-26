// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { GetParameterCommand } from '@aws-sdk/client-ssm';

import {
  clearSsmSecretCache,
  getSsmParameter,
  resolveServerSecret,
  type SsmClientLike,
} from '@/lib/aws/ssm-secrets';

describe('src/lib/aws/ssm-secrets.ts', () => {
  beforeEach(() => {
    clearSsmSecretCache();
  });

  it('prefers direct env values (trimmed) without calling SSM', async () => {
    const send = vi.fn<SsmClientLike['send']>();
    const result = await resolveServerSecret({
      directValue: '  postgres://local:test@127.0.0.1:5432/civiclens  ',
      paramName: '/civiclens/prod/DATABASE_URL',
      region: 'ap-south-1',
      client: { send },
    });

    expect(result).toBe('postgres://local:test@127.0.0.1:5432/civiclens');
    expect(send).not.toHaveBeenCalled();
  });

  it('rejects empty SSM parameter names', async () => {
    const send = vi.fn<SsmClientLike['send']>();
    await expect(
      getSsmParameter('   ', {
        region: 'ap-south-1',
        client: { send },
      }),
    ).rejects.toMatchObject({
      name: 'InvalidSsmParameterName',
      message: 'SSM parameter name is empty.',
    });
    expect(send).not.toHaveBeenCalled();
  });

  it('returns undefined when neither direct value nor parameter name is configured', async () => {
    const send = vi.fn<SsmClientLike['send']>();
    const result = await resolveServerSecret({
      directValue: '   ',
      paramName: undefined,
      region: 'ap-south-1',
      client: { send },
    });

    expect(result).toBeUndefined();
    expect(send).not.toHaveBeenCalled();
  });

  it('fetches decrypted SecureString parameters, caches within TTL, and refreshes after expiry', async () => {
    const send = vi
      .fn<SsmClientLike['send']>()
      .mockResolvedValueOnce({ Parameter: { Value: 'secret-v1' } })
      .mockResolvedValueOnce({ Parameter: { Value: 'secret-v2' } });

    const v1 = await getSsmParameter('/civiclens/prod/HEALTH_PROBE', {
      region: 'ap-south-1',
      ttlMs: 1000,
      nowMs: 10_000,
      client: { send },
    });
    expect(v1).toBe('secret-v1');
    const cmd = send.mock.calls[0]?.[0] as GetParameterCommand;
    expect(cmd.input).toEqual({
      Name: '/civiclens/prod/HEALTH_PROBE',
      WithDecryption: true,
    });

    // Cached hit
    const v1Cached = await getSsmParameter('/civiclens/prod/HEALTH_PROBE', {
      region: 'ap-south-1',
      ttlMs: 1000,
      nowMs: 10_500,
      client: { send },
    });
    expect(v1Cached).toBe('secret-v1');
    expect(send).toHaveBeenCalledTimes(1);

    // Expired -> refetch
    const v2 = await getSsmParameter('/civiclens/prod/HEALTH_PROBE', {
      region: 'ap-south-1',
      ttlMs: 1000,
      nowMs: 11_001,
      client: { send },
    });
    expect(v2).toBe('secret-v2');
    expect(send).toHaveBeenCalledTimes(2);
  });

  it('deduplicates concurrent fetches for the same parameter', async () => {
    let resolveFetch: ((value: { Parameter: { Value: string } }) => void) | undefined;
    const send = vi.fn<SsmClientLike['send']>(
      () =>
        new Promise((resolve) => {
          resolveFetch = resolve;
        }),
    );

    const p1 = getSsmParameter('/civiclens/prod/DB_URL', {
      region: 'ap-south-1',
      client: { send },
    });
    const p2 = getSsmParameter('/civiclens/prod/DB_URL', {
      region: 'ap-south-1',
      client: { send },
    });

    expect(send).toHaveBeenCalledTimes(1);
    resolveFetch?.({ Parameter: { Value: 'postgres://deduped' } });
    expect(await Promise.all([p1, p2])).toEqual([
      'postgres://deduped',
      'postgres://deduped',
    ]);
  });

  it('fails closed with sanitized error codes and never leaks secret text', async () => {
    const err = new Error('sensitive internal detail postgres://super-secret');
    err.name = 'AccessDeniedException';
    const send = vi.fn<SsmClientLike['send']>().mockRejectedValueOnce(err);

    await expect(
      getSsmParameter('/civiclens/prod/DB_URL', {
        region: 'ap-south-1',
        client: { send },
      }),
    ).rejects.toThrow('Failed to read SSM parameter (AccessDeniedException).');
  });

  it('rejects empty SSM parameter values', async () => {
    const send = vi
      .fn<SsmClientLike['send']>()
      .mockResolvedValueOnce({ Parameter: { Value: '   ' } });

    await expect(
      getSsmParameter('/civiclens/prod/EMPTY', {
        region: 'ap-south-1',
        client: { send },
      }),
    ).rejects.toThrow(/EmptySsmParameterValue/);
  });
});
