import 'server-only';

import { GetParameterCommand, SSMClient } from '@aws-sdk/client-ssm';

import { sanitizeErrorCode } from '@/lib/aws/health-probe-core';

const DEFAULT_CACHE_TTL_MS = 5 * 60 * 1000;

interface CacheEntry {
  value: string;
  expiresAtMs: number;
}

export interface SsmClientLike {
  send: (command: GetParameterCommand) => Promise<{
    Parameter?: {
      Value?: string;
    };
  }>;
}

const secretCache = new Map<string, CacheEntry>();
const inFlightFetches = new Map<string, Promise<string>>();
let cachedClientRegion: string | null = null;
let cachedClient: SSMClient | null = null;

function getDefaultSsmClient(region: string): SSMClient {
  if (cachedClient && cachedClientRegion === region) {
    return cachedClient;
  }
  cachedClient = new SSMClient({ region });
  cachedClientRegion = region;
  return cachedClient;
}

/**
 * Clears cached SSM parameter values and in-flight promises (used by tests).
 */
export function clearSsmSecretCache(): void {
  secretCache.clear();
  inFlightFetches.clear();
}

/**
 * Lazily fetches a decrypted SecureString parameter from AWS SSM Parameter Store
 * (Standard tier, $0/mo) with short TTL caching and in-flight deduplication.
 *
 * Security invariants:
 * - Never logs parameter values or returns raw secret strings in error messages.
 * - Fails closed with sanitized error codes if the parameter is missing or unreadable.
 */
export async function getSsmParameter(
  paramName: string,
  options: {
    region: string;
    ttlMs?: number;
    nowMs?: number;
    client?: SsmClientLike;
  },
): Promise<string> {
  const trimmedName = paramName.trim();
  if (!trimmedName) {
    const err = new Error('SSM parameter name is empty.');
    err.name = 'InvalidSsmParameterName';
    throw err;
  }

  const cacheKey = `${options.region}::${trimmedName}`;
  const now = options.nowMs ?? Date.now();
  const cached = secretCache.get(cacheKey);
  if (cached && cached.expiresAtMs > now) {
    return cached.value;
  }

  const existingFlight = inFlightFetches.get(cacheKey);
  if (existingFlight) {
    return existingFlight;
  }

  const client = options.client ?? getDefaultSsmClient(options.region);
  const ttlMs = options.ttlMs ?? DEFAULT_CACHE_TTL_MS;

  const fetchPromise = (async () => {
    try {
      const response = await client.send(
        new GetParameterCommand({
          Name: trimmedName,
          WithDecryption: true,
        }),
      );
      const value = response.Parameter?.Value;
      if (typeof value !== 'string' || value.trim().length === 0) {
        const err = new Error('SSM parameter returned an empty value.');
        err.name = 'EmptySsmParameterValue';
        throw err;
      }

      secretCache.set(cacheKey, {
        value,
        expiresAtMs: (options.nowMs ?? Date.now()) + ttlMs,
      });
      return value;
    } catch (error) {
      const code = sanitizeErrorCode(error);
      const sanitized = new Error(`Failed to read SSM parameter (${code}).`);
      sanitized.name = code;
      throw sanitized;
    } finally {
      inFlightFetches.delete(cacheKey);
    }
  })();

  inFlightFetches.set(cacheKey, fetchPromise);
  return fetchPromise;
}

/**
 * Resolves a server-only secret preferring an explicit runtime env variable
 * (local dev / CI / tests) and falling back to an SSM SecureString parameter
 * when only the non-secret parameter name is configured (Amplify Hosting SSR).
 */
export async function resolveServerSecret(input: {
  directValue?: string;
  paramName?: string;
  region: string;
  ttlMs?: number;
  nowMs?: number;
  client?: SsmClientLike;
}): Promise<string | undefined> {
  const trimmedDirect = input.directValue?.trim();
  if (trimmedDirect) {
    return trimmedDirect;
  }
  if (!input.paramName || input.paramName.trim().length === 0) {
    return undefined;
  }
  return getSsmParameter(input.paramName, {
    region: input.region,
    ttlMs: input.ttlMs,
    nowMs: input.nowMs,
    client: input.client,
  });
}
