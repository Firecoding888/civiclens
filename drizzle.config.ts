import { defineConfig } from 'drizzle-kit';

const useDataApi = Boolean(
  process.env.AURORA_CLUSTER_ARN && process.env.AURORA_SECRET_ARN,
);

export default defineConfig(
  useDataApi
    ? {
        dialect: 'postgresql',
        schema: './src/db/schema.ts',
        out: './drizzle',
        driver: 'aws-data-api',
        dbCredentials: {
          database: process.env.AURORA_DATABASE_NAME ?? 'civiclens',
          resourceArn: process.env.AURORA_CLUSTER_ARN!,
          secretArn: process.env.AURORA_SECRET_ARN!,
        },
      }
    : {
        dialect: 'postgresql',
        schema: './src/db/schema.ts',
        out: './drizzle',
        dbCredentials: {
          url:
            process.env.DATABASE_URL ??
            'postgresql://postgres:postgres@127.0.0.1:5432/civiclens',
        },
      },
);
