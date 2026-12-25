// @vitest-environment node
import { existsSync, mkdtempSync, readdirSync, rmSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import {
  getLocalStore,
  LOCAL_STORE_PATH,
  resetLocalStore,
  resolveLocalStorePath,
  saveLocalStore,
} from '@/core/adapters/local/store';

describe('local JSON snapshot store', () => {
  let tempDir: string;
  let storePath: string;

  beforeEach(() => {
    tempDir = mkdtempSync(path.join(os.tmpdir(), 'civiclens-store-'));
    storePath = path.join(tempDir, 'civiclens-db.json');
  });

  afterEach(() => {
    rmSync(tempDir, { recursive: true, force: true });
  });

  it('lazily auto-hydrates the deterministic Delhi NCR seed when missing', () => {
    expect(existsSync(storePath)).toBe(false);

    const store = getLocalStore(storePath);
    expect(existsSync(storePath)).toBe(true);
    expect(store.canonicalIssues).toHaveLength(22);
    expect(store.evidenceItems).toHaveLength(54);
    expect(readdirSync(tempDir).filter((f) => f.endsWith('.tmp'))).toHaveLength(
      0,
    );
  });

  it('persists mutations across reads and leaves zero leftover temp files', () => {
    const store = getLocalStore(storePath);
    const target = store.userProfiles[0]!;
    expect(target.hideNamePublicly).toBe(false);

    target.hideNamePublicly = true;
    saveLocalStore(store, storePath);

    const reloaded = getLocalStore(storePath);
    expect(reloaded.userProfiles[0]?.hideNamePublicly).toBe(true);
    expect(readdirSync(tempDir).filter((f) => f.endsWith('.tmp'))).toHaveLength(
      0,
    );
  });

  it('restores clean seed defaults on resetLocalStore()', () => {
    const store = getLocalStore(storePath);
    store.userProfiles[0]!.hideNamePublicly = true;
    saveLocalStore(store, storePath);

    const reset = resetLocalStore(storePath);
    expect(reset.userProfiles[0]?.hideNamePublicly).toBe(false);
    expect(reset.canonicalIssues).toHaveLength(22);
    expect(reset.evidenceItems).toHaveLength(54);
    expect(getLocalStore(storePath).userProfiles[0]?.hideNamePublicly).toBe(
      false,
    );
  });

  it('uses CIVICLENS_LOCAL_STORE_PATH override instead of shared default path', () => {
    const previous = process.env.CIVICLENS_LOCAL_STORE_PATH;
    const isolatedPath = path.join(tempDir, 'isolated-worker-db.json');
    process.env.CIVICLENS_LOCAL_STORE_PATH = isolatedPath;
    try {
      expect(resolveLocalStorePath()).toBe(isolatedPath);
      expect(resolveLocalStorePath()).not.toBe(LOCAL_STORE_PATH);

      const store = getLocalStore();
      store.userProfiles[0]!.hideNamePublicly = true;
      saveLocalStore(store);

      expect(existsSync(isolatedPath)).toBe(true);
      expect(getLocalStore().userProfiles[0]?.hideNamePublicly).toBe(true);

      const reset = resetLocalStore();
      expect(reset.userProfiles[0]?.hideNamePublicly).toBe(false);
    } finally {
      if (previous === undefined) {
        delete process.env.CIVICLENS_LOCAL_STORE_PATH;
      } else {
        process.env.CIVICLENS_LOCAL_STORE_PATH = previous;
      }
    }
  });
});
