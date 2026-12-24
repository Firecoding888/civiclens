import { pathToFileURL } from 'node:url';
import {
  ExecuteStatementCommand,
  RDSDataClient,
} from '@aws-sdk/client-rds-data';

export const MIN_PGVECTOR_VERSION = '0.8.0';

export const REQUIRED_EXTENSIONS = ['pgcrypto', 'postgis', 'vector'] as const;

export const EXTENSION_SQL_STATEMENTS = [
  'CREATE EXTENSION IF NOT EXISTS pgcrypto;',
  'CREATE EXTENSION IF NOT EXISTS postgis;',
  'CREATE EXTENSION IF NOT EXISTS vector;',
] as const;

export const EXTENSION_CHECK_SQL =
  "SELECT name, default_version, installed_version FROM pg_available_extensions WHERE name IN ('pgcrypto', 'postgis', 'vector') ORDER BY name;";

export interface RdsFieldValue {
  stringValue?: string;
  isNull?: boolean;
}

export interface ExtensionRow {
  name: string;
  defaultVersion: string | null;
  installedVersion: string | null;
}

export interface ExtensionEvaluation {
  ok: boolean;
  errors: string[];
  extensions: ExtensionRow[];
}

function parseSemverTuple(raw: string | null | undefined): [number, number, number] | null {
  if (typeof raw !== 'string') {
    return null;
  }
  const trimmed = raw.trim();
  const match = /^(\d+)\.(\d+)(?:\.(\d+))?(?:[-+._A-Za-z0-9]*)?$/.exec(trimmed);
  if (!match) {
    return null;
  }
  const major = Number(match[1]);
  const minor = Number(match[2]);
  const patch = match[3] !== undefined ? Number(match[3]) : 0;
  if (!Number.isInteger(major) || !Number.isInteger(minor) || !Number.isInteger(patch)) {
    return null;
  }
  return [major, minor, patch];
}

export function isVersionAtLeast(
  actual: string | null | undefined,
  minimum: string,
): boolean {
  const actualTuple = parseSemverTuple(actual);
  const minimumTuple = parseSemverTuple(minimum);
  if (!actualTuple || !minimumTuple) {
    return false;
  }
  for (let i = 0; i < 3; i += 1) {
    if (actualTuple[i] > minimumTuple[i]) {
      return true;
    }
    if (actualTuple[i] < minimumTuple[i]) {
      return false;
    }
  }
  return true;
}

function readNullableString(field?: RdsFieldValue): string | null {
  if (!field || field.isNull || typeof field.stringValue !== 'string') {
    return null;
  }
  const trimmed = field.stringValue.trim();
  return trimmed.length > 0 ? trimmed : null;
}

export function parseExtensionRows(records: RdsFieldValue[][]): ExtensionRow[] {
  return records
    .map((record) => ({
      name: readNullableString(record[0]) ?? '',
      defaultVersion: readNullableString(record[1]),
      installedVersion: readNullableString(record[2]),
    }))
    .filter((row) => row.name.length > 0);
}

export function evaluateExtensions(rows: ExtensionRow[]): ExtensionEvaluation {
  const byName = new Map(rows.map((row) => [row.name, row]));
  const errors: string[] = [];

  for (const required of REQUIRED_EXTENSIONS) {
    const row = byName.get(required);
    if (!row) {
      errors.push(`Missing extension in pg_available_extensions: ${required}`);
      continue;
    }
    if (!row.installedVersion) {
      errors.push(`Extension not installed: ${required}`);
      continue;
    }
    if (required === 'vector' && !isVersionAtLeast(row.installedVersion, MIN_PGVECTOR_VERSION)) {
      errors.push(
        `Extension vector version ${row.installedVersion} is below required minimum ${MIN_PGVECTOR_VERSION}`,
      );
    }
  }

  return {
    ok: errors.length === 0,
    errors,
    extensions: rows,
  };
}

async function main(): Promise<void> {
  const region = process.env.AWS_REGION?.trim() || 'ap-south-1';
  const resourceArn = process.env.AURORA_CLUSTER_ARN?.trim();
  const secretArn = process.env.AURORA_SECRET_ARN?.trim();
  const database = process.env.AURORA_DATABASE_NAME?.trim() || 'civiclens';

  if (!resourceArn || !secretArn) {
    console.error(
      'Missing required Aurora Data API configuration: set AURORA_CLUSTER_ARN and AURORA_SECRET_ARN before running verify:db-extensions.',
    );
    process.exitCode = 1;
    return;
  }

  const client = new RDSDataClient({ region });

  for (const sql of EXTENSION_SQL_STATEMENTS) {
    await client.send(
      new ExecuteStatementCommand({
        resourceArn,
        secretArn,
        database,
        sql,
      }),
    );
  }

  const response = await client.send(
    new ExecuteStatementCommand({
      resourceArn,
      secretArn,
      database,
      sql: EXTENSION_CHECK_SQL,
    }),
  );

  const rows = parseExtensionRows((response.records ?? []) as RdsFieldValue[][]);
  const evaluation = evaluateExtensions(rows);

  console.log('Extension Verification Summary:');
  for (const row of evaluation.extensions) {
    const status = row.installedVersion ? 'INSTALLED' : 'MISSING';
    console.log(
      `  - ${row.name}: ${status} (installed=${row.installedVersion ?? 'none'}, default=${row.defaultVersion ?? 'none'})`,
    );
  }

  if (!evaluation.ok) {
    for (const err of evaluation.errors) {
      console.error(`FAIL: ${err}`);
    }
    process.exitCode = 1;
    return;
  }

  console.log(`PASS: All required extensions verified (pgvector >= ${MIN_PGVECTOR_VERSION}).`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((error: unknown) => {
    const name =
      error && typeof error === 'object' && 'name' in error && typeof error.name === 'string'
        ? error.name
        : 'UnknownError';
    console.error(`FAIL: DB extension verification failed (${name}).`);
    process.exitCode = 1;
  });
}
