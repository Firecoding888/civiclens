// @vitest-environment node
import { describe, expect, it } from 'vitest';
import {
  EXTENSION_CHECK_SQL,
  EXTENSION_SQL_STATEMENTS,
  MIN_PGVECTOR_VERSION,
  evaluateExtensions,
  isVersionAtLeast,
  parseExtensionRows,
} from '../../scripts/verify-db-extensions';

describe('scripts/verify-db-extensions', () => {
  it('uses idempotent CREATE EXTENSION IF NOT EXISTS statements for all required extensions', () => {
    expect(MIN_PGVECTOR_VERSION).toBe('0.8.0');
    expect(EXTENSION_SQL_STATEMENTS).toEqual([
      'CREATE EXTENSION IF NOT EXISTS pgcrypto;',
      'CREATE EXTENSION IF NOT EXISTS postgis;',
      'CREATE EXTENSION IF NOT EXISTS vector;',
    ]);
    expect(EXTENSION_CHECK_SQL).toContain('pg_available_extensions');
  });

  it('compares semver versions strictly in isVersionAtLeast', () => {
    expect(isVersionAtLeast('0.8.0', '0.8.0')).toBe(true);
    expect(isVersionAtLeast('0.8.2', '0.8.0')).toBe(true);
    expect(isVersionAtLeast('0.10.0', '0.8.0')).toBe(true);
    expect(isVersionAtLeast('1.0.0', '0.8.0')).toBe(true);

    expect(isVersionAtLeast('0.7.4', '0.8.0')).toBe(false);
    expect(isVersionAtLeast('0.7.99', '0.8.0')).toBe(false);
    expect(isVersionAtLeast(null, '0.8.0')).toBe(false);
    expect(isVersionAtLeast(undefined, '0.8.0')).toBe(false);
    expect(isVersionAtLeast('invalid', '0.8.0')).toBe(false);
  });

  it('parses RDS Data API extension rows and passes when all 3 installed and vector >= 0.8.0', () => {
    const rows = parseExtensionRows([
      [{ stringValue: 'pgcrypto' }, { stringValue: '1.3' }, { stringValue: '1.3' }],
      [{ stringValue: 'postgis' }, { stringValue: '3.4.3' }, { stringValue: '3.4.3' }],
      [{ stringValue: 'vector' }, { stringValue: '0.8.0' }, { stringValue: '0.8.0' }],
    ]);

    const result = evaluateExtensions(rows);
    expect(result.ok).toBe(true);
    expect(result.errors).toEqual([]);
  });

  it('fails when postgis is missing, vector is uninstalled, or vector < 0.8.0', () => {
    const missingPostgis = evaluateExtensions(
      parseExtensionRows([
        [{ stringValue: 'pgcrypto' }, { stringValue: '1.3' }, { stringValue: '1.3' }],
        [{ stringValue: 'vector' }, { stringValue: '0.8.0' }, { stringValue: '0.8.0' }],
      ]),
    );
    expect(missingPostgis.ok).toBe(false);
    expect(missingPostgis.errors.join(' ')).toContain('postgis');

    const uninstalledVector = evaluateExtensions(
      parseExtensionRows([
        [{ stringValue: 'pgcrypto' }, { stringValue: '1.3' }, { stringValue: '1.3' }],
        [{ stringValue: 'postgis' }, { stringValue: '3.4.3' }, { stringValue: '3.4.3' }],
        [{ stringValue: 'vector' }, { stringValue: '0.8.0' }, { isNull: true }],
      ]),
    );
    expect(uninstalledVector.ok).toBe(false);
    expect(uninstalledVector.errors.join(' ')).toContain('not installed');

    const oldVector = evaluateExtensions(
      parseExtensionRows([
        [{ stringValue: 'pgcrypto' }, { stringValue: '1.3' }, { stringValue: '1.3' }],
        [{ stringValue: 'postgis' }, { stringValue: '3.4.3' }, { stringValue: '3.4.3' }],
        [{ stringValue: 'vector' }, { stringValue: '0.7.4' }, { stringValue: '0.7.4' }],
      ]),
    );
    expect(oldVector.ok).toBe(false);
    expect(oldVector.errors.join(' ')).toContain('0.7.4');
  });
});
