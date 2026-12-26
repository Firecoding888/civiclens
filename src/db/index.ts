import 'server-only';

import { RDSDataClient } from '@aws-sdk/client-rds-data';
import { drizzle as drizzleDataApi } from 'drizzle-orm/aws-data-api/pg';
import { drizzle as drizzleNodePg } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';

import { sanitizeErrorCode } from '@/lib/aws/health-probe-core';
import { resolveServerSecret } from '@/lib/aws/ssm-secrets';
import { parseAppEnv } from '@/lib/env';

import * as schema from './schema';

/**
 * Grace period before calling `end()` on a pool replaced due to rotated
 * `DATABASE_URL` credentials. Matches Amplify Hosting SSR max request timeout
 * (30s) so in-flight requests using the previous pool can finish cleanly.
 */
export const POOL_DRAIN_DELAY_MS = 30_000;

const globalForDb = globalThis as unknown as {
  __civicPgPool?: Pool;
  __civicPgConnectionString?: string;
  __civicDrainingPools?: Map<Pool, ReturnType<typeof setTimeout>>;
  __civicRdsDataClient?: RDSDataClient;
};

function getDrainingPools(): Map<Pool, ReturnType<typeof setTimeout>> {
  if (!globalForDb.__civicDrainingPools) {
    globalForDb.__civicDrainingPools = new Map();
  }
  return globalForDb.__civicDrainingPools;
}

function attachPoolErrorHandler(pool: Pool): void {
  pool.on('error', (error: unknown) => {
    // Log strictly a sanitized error code — never log connection strings,
    // credentials, secrets, or raw pg error messages.
    console.warn(`[db/pg] Idle pool client error (${sanitizeErrorCode(error)}).`);
  });
}

function schedulePoolDrain(oldPool: Pool, delayMs = POOL_DRAIN_DELAY_MS): void {
  const draining = getDrainingPools();
  if (draining.has(oldPool)) {
    return;
  }

  const timer = setTimeout(() => {
    draining.delete(oldPool);
    void oldPool.end().catch(() => {
      // Suppress shutdown errors on already-closed or disconnected pools.
    });
  }, delayMs);

  // Never keep serverless / test processes alive solely for a draining pool.
  if (typeof timer === 'object' && typeof timer.unref === 'function') {
    timer.unref();
  }
  draining.set(oldPool, timer);
}

function getOrCreatePgPool(connectionString: string, isProduction: boolean): Pool {
  const existingPool = globalForDb.__civicPgPool;
  if (existingPool && globalForDb.__civicPgConnectionString === connectionString) {
    return existingPool;
  }

  // Gracefully drain the previous pool after a delay so concurrent in-flight
  // requests already referencing it do not fail with "Cannot use a pool after calling end".
  if (existingPool) {
    schedulePoolDrain(existingPool);
  }

  const pool = new Pool({
    connectionString,
    max: isProduction ? 2 : 5,
    idleTimeoutMillis: 10_000,
  });
  attachPoolErrorHandler(pool);
  globalForDb.__civicPgPool = pool;
  globalForDb.__civicPgConnectionString = connectionString;
  return pool;
}

/**
 * Lazily constructs a Drizzle PostgreSQL client supporting both Aurora Serverless v2
 * (RDS Data API over HTTPS/IAM) and standard TCP PostgreSQL (Neon / Supabase / local Docker).
 * Never instantiates network clients at module import time.
 */
export function createDb() {
  const env = parseAppEnv();

  if (env.AURORA_CLUSTER_ARN && env.AURORA_SECRET_ARN) {
    const rdsClient =
      globalForDb.__civicRdsDataClient ?? new RDSDataClient({ region: env.AWS_REGION });
    globalForDb.__civicRdsDataClient = rdsClient;

    return drizzleDataApi({
      client: rdsClient,
      database: env.AURORA_DATABASE_NAME,
      secretArn: env.AURORA_SECRET_ARN,
      resourceArn: env.AURORA_CLUSTER_ARN,
      schema,
    });
  }

  const connectionString = process.env.DATABASE_URL?.trim();
  if (!connectionString) {
    throw new Error(
      'PostgreSQL configuration missing: set AURORA_CLUSTER_ARN + AURORA_SECRET_ARN, DATABASE_URL, or DATABASE_URL_PARAM_NAME (via createDbAsync).',
    );
  }

  const pool = getOrCreatePgPool(connectionString, env.NODE_ENV === 'production');
  return drizzleNodePg({ client: pool, schema });
}

/**
 * Async variant of createDb() that resolves DATABASE_URL from AWS SSM Parameter
 * Store (SecureString) when DATABASE_URL_PARAM_NAME is configured (Amplify SSR).
 */
export async function createDbAsync() {
  const env = parseAppEnv();

  if (env.AURORA_CLUSTER_ARN && env.AURORA_SECRET_ARN) {
    return createDb();
  }

  const connectionString = await resolveServerSecret({
    directValue: process.env.DATABASE_URL,
    paramName: env.DATABASE_URL_PARAM_NAME,
    region: env.AWS_REGION,
  });

  if (!connectionString) {
    throw new Error(
      'PostgreSQL configuration missing: set AURORA_CLUSTER_ARN + AURORA_SECRET_ARN, DATABASE_URL, or DATABASE_URL_PARAM_NAME.',
    );
  }

  const pool = getOrCreatePgPool(connectionString, env.NODE_ENV === 'production');
  return drizzleNodePg({ client: pool, schema });
}

export type CivicDb = ReturnType<typeof createDb>;
