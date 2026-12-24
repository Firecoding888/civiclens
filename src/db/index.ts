import 'server-only';

import { RDSDataClient } from '@aws-sdk/client-rds-data';
import { drizzle as drizzleDataApi } from 'drizzle-orm/aws-data-api/pg';
import { drizzle as drizzleNodePg } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';

import { parseAppEnv } from '@/lib/env';

import * as schema from './schema';

const globalForDb = globalThis as unknown as {
  __civicPgPool?: Pool;
  __civicRdsDataClient?: RDSDataClient;
};

/**
 * Lazily constructs a Drizzle PostgreSQL client supporting both Aurora Serverless v2
 * (RDS Data API over HTTPS/IAM) and standard TCP PostgreSQL (local Docker / RDS).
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

  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error(
      'PostgreSQL configuration missing: set AURORA_CLUSTER_ARN + AURORA_SECRET_ARN or DATABASE_URL.',
    );
  }

  const pool =
    globalForDb.__civicPgPool ??
    new Pool({
      connectionString,
      max: env.NODE_ENV === 'production' ? 2 : 5,
      idleTimeoutMillis: 10_000,
    });
  globalForDb.__civicPgPool = pool;

  return drizzleNodePg({ client: pool, schema });
}

export type CivicDb = ReturnType<typeof createDb>;
