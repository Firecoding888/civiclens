// @vitest-environment node

import fs from 'node:fs';
import path from 'node:path';

import { getTableConfig } from 'drizzle-orm/pg-core';
import { describe, expect, it } from 'vitest';

import { geographyPoint4326 } from '../custom-types';
import {
  aiInferences,
  canonicalIssues,
  duplicateCandidates,
  evidenceItems,
  issueConfirmations,
  issueMerges,
  issueTimelineEvents,
  reports,
  userProfiles,
} from '../schema';

const ROOT_DIR = path.resolve(__dirname, '../../..');

function encodeEwkbPoint(lng: number, lat: number, options?: { srid?: number; littleEndian?: boolean }): string {
  const littleEndian = options?.littleEndian ?? true;
  const hasSrid = options?.srid !== undefined;
  const buf = Buffer.alloc(hasSrid ? 25 : 21);
  buf.writeUInt8(littleEndian ? 1 : 0, 0);
  const geomType = 1 | (hasSrid ? 0x20000000 : 0);
  if (littleEndian) {
    buf.writeUInt32LE(geomType, 1);
  } else {
    buf.writeUInt32BE(geomType, 1);
  }
  let offset = 5;
  if (hasSrid) {
    if (littleEndian) {
      buf.writeUInt32LE(options!.srid!, offset);
    } else {
      buf.writeUInt32BE(options!.srid!, offset);
    }
    offset += 4;
  }
  if (littleEndian) {
    buf.writeDoubleLE(lng, offset);
    buf.writeDoubleLE(lat, offset + 8);
  } else {
    buf.writeDoubleBE(lng, offset);
    buf.writeDoubleBE(lat, offset + 8);
  }
  return buf.toString('hex').toUpperCase();
}

describe('geographyPoint4326 custom type', () => {
  const canonicalConfig = getTableConfig(canonicalIssues);
  const locationCol = canonicalConfig.columns.find((col) => col.name === 'location');

  it('emits geography(Point,4326) SQL type (never planar geometry)', () => {
    expect(locationCol).toBeDefined();
    expect(locationCol!.getSQLType()).toBe('geography(Point,4326)');
  });

  it('serializes valid WGS84 coordinates to EWKT', () => {
    expect(locationCol!.mapToDriverValue({ lng: 77.2195, lat: 28.6328 })).toBe(
      'SRID=4326;POINT(77.2195 28.6328)',
    );
  });

  it('rejects non-finite and out-of-range WGS84 coordinates', () => {
    expect(() => locationCol!.mapToDriverValue({ lng: Number.NaN, lat: 28.6 })).toThrow();
    expect(() =>
      locationCol!.mapToDriverValue({ lng: Number.POSITIVE_INFINITY, lat: 28.6 }),
    ).toThrow();
    expect(() => locationCol!.mapToDriverValue({ lng: 181, lat: 28.6 })).toThrow();
    expect(() => locationCol!.mapToDriverValue({ lng: 77.2, lat: -91 })).toThrow();
  });

  it('parses EWKT with and without SRID', () => {
    expect(locationCol!.mapFromDriverValue('SRID=4326;POINT(77.2195 28.6328)')).toEqual({
      lng: 77.2195,
      lat: 28.6328,
    });
    expect(locationCol!.mapFromDriverValue('POINT(77.1025 28.7041)')).toEqual({
      lng: 77.1025,
      lat: 28.7041,
    });
  });

  it('parses PostGIS EWKB hex with SRID flag 0x20000000', () => {
    const ewkbLe = encodeEwkbPoint(77.2195, 28.6328, { srid: 4326, littleEndian: true });
    const parsedLe = locationCol!.mapFromDriverValue(ewkbLe) as { lng: number; lat: number };
    expect(parsedLe.lng).toBeCloseTo(77.2195, 6);
    expect(parsedLe.lat).toBeCloseTo(28.6328, 6);

    const ewkbBe = encodeEwkbPoint(77.391, 28.5355, { srid: 4326, littleEndian: false });
    const parsedBe = locationCol!.mapFromDriverValue(ewkbBe) as { lng: number; lat: number };
    expect(parsedBe.lng).toBeCloseTo(77.391, 6);
    expect(parsedBe.lat).toBeCloseTo(28.5355, 6);
  });

  it('throws on malformed or non-point geography strings', () => {
    expect(() => locationCol!.mapFromDriverValue('not-a-point')).toThrow();
    expect(() => locationCol!.mapFromDriverValue('LINESTRING(0 0, 1 1)')).toThrow();
    expect(() => locationCol!.mapFromDriverValue('DEADBEEF')).toThrow();
    expect(geographyPoint4326).toBeTypeOf('function');
  });
});

describe('Evidence Graph 9-table Drizzle schema', () => {
  const tableMap = [
    ['user_profiles', userProfiles],
    ['canonical_issues', canonicalIssues],
    ['reports', reports],
    ['evidence_items', evidenceItems],
    ['duplicate_candidates', duplicateCandidates],
    ['issue_timeline_events', issueTimelineEvents],
    ['issue_merges', issueMerges],
    ['ai_inferences', aiInferences],
    ['issue_confirmations', issueConfirmations],
  ] as const;

  it('exports all 9 Evidence Graph tables with expected SQL names', () => {
    for (const [expectedName, table] of tableMap) {
      expect(getTableConfig(table).name).toBe(expectedName);
    }
  });

  it('defaults hide_name_publicly to false on user_profiles and reports', () => {
    const profileHide = getTableConfig(userProfiles).columns.find(
      (col) => col.name === 'hide_name_publicly',
    );
    const reportHide = getTableConfig(reports).columns.find(
      (col) => col.name === 'hide_name_publicly',
    );
    expect(profileHide?.default).toBe(false);
    expect(reportHide?.default).toBe(false);
  });

  it('defines UNIQUE(user_id, canonical_issue_id) on issue_confirmations', () => {
    const config = getTableConfig(issueConfirmations);
    const uniqueIdx = config.indexes.find(
      (idx) => idx.config.name === 'issue_confirmations_user_issue_uidx',
    );
    expect(uniqueIdx).toBeDefined();
    expect(uniqueIdx!.config.unique).toBe(true);
    const colNames = uniqueIdx!.config.columns.map((col) =>
      'name' in col ? col.name : undefined,
    );
    expect(colNames).toEqual(['user_id', 'canonical_issue_id']);
  });

  it('defines canonical_issues version, open311_status, workflow_status, and vector(1024)', () => {
    const config = getTableConfig(canonicalIssues);
    const colByName = new Map(config.columns.map((c) => [c.name, c]));
    expect(colByName.get('open311_status')?.default).toBe('open');
    expect(colByName.get('workflow_status')?.default).toBe('reported');
    expect(colByName.get('version')?.default).toBe(1);
    expect(colByName.get('embedding')?.getSQLType()).toBe('vector(1024)');
    expect(colByName.get('embedding_model')?.default).toBe('local-seeded-v1');
  });

  it('keeps CLI-imported schema modules free of server-only', () => {
    const customTypesSrc = fs.readFileSync(
      path.join(ROOT_DIR, 'src/db/custom-types.ts'),
      'utf8',
    );
    const schemaSrc = fs.readFileSync(path.join(ROOT_DIR, 'src/db/schema.ts'), 'utf8');
    expect(customTypesSrc).not.toMatch(/['"]server-only['"]/);
    expect(schemaSrc).not.toMatch(/['"]server-only['"]/);
  });
});

describe('Generated Drizzle SQL migrations', () => {
  const journalPath = path.join(ROOT_DIR, 'drizzle/meta/_journal.json');
  const extSqlPath = path.join(ROOT_DIR, 'drizzle/0000_extensions.sql');
  const ddlSqlPath = path.join(ROOT_DIR, 'drizzle/0001_evidence_graph.sql');

  it('orders 0000_extensions before 0001_evidence_graph in _journal.json', () => {
    const journal = JSON.parse(fs.readFileSync(journalPath, 'utf8')) as {
      entries: Array<{ idx: number; tag: string }>;
    };
    const extEntry = journal.entries.find((e) => e.tag === '0000_extensions');
    const ddlEntry = journal.entries.find((e) => e.tag === '0001_evidence_graph');
    expect(extEntry).toBeDefined();
    expect(ddlEntry).toBeDefined();
    expect(extEntry!.idx).toBeLessThan(ddlEntry!.idx);
  });

  it('bootstraps pgcrypto, postgis, and vector extensions in 0000_extensions.sql', () => {
    const sql = fs.readFileSync(extSqlPath, 'utf8');
    expect(sql).toMatch(/CREATE EXTENSION IF NOT EXISTS pgcrypto;/i);
    expect(sql).toMatch(/CREATE EXTENSION IF NOT EXISTS postgis;/i);
    expect(sql).toMatch(/CREATE EXTENSION IF NOT EXISTS vector;/i);
  });

  it('contains unquoted geography(Point,4326), GiST, vector(1024), HNSW cosine, and unique confirmation index', () => {
    const sql = fs.readFileSync(ddlSqlPath, 'utf8');
    expect(sql).toContain('geography(Point,4326)');
    expect(sql).not.toContain('"geography(Point,4326)"');
    expect(sql).toContain('USING gist');
    expect(sql).toContain('vector(1024)');
    expect(sql).toContain('USING hnsw');
    expect(sql).toContain('vector_cosine_ops');
    expect(sql).toContain('embedding_model');
    expect(sql).toContain('open311_status');
    expect(sql).toContain('workflow_status');
    expect(sql).toContain('"version"');
    expect(sql).toContain('issue_confirmations_user_issue_uidx');
    expect(sql).toMatch(/CREATE UNIQUE INDEX "issue_confirmations_user_issue_uidx"/);
  });
});
