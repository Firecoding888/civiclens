import '@testing-library/jest-dom/vitest';
import { randomUUID } from 'node:crypto';
import { rmSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { vi } from 'vitest';

// Isolate the local JSON DB snapshot per Vitest worker so parallel test runs
// never race on or mutate `.local-data/civiclens-db.json`.
if (!process.env.CIVICLENS_LOCAL_STORE_PATH) {
  const workerId =
    process.env.VITEST_POOL_ID ?? process.env.VITEST_WORKER_ID ?? '0';
  const workerStoreDir = path.join(
    os.tmpdir(),
    `civiclens-vitest-${process.pid}-${workerId}-${randomUUID()}`,
  );
  process.env.CIVICLENS_LOCAL_STORE_PATH = path.join(
    workerStoreDir,
    'civiclens-db.json',
  );

  process.once('exit', () => {
    try {
      rmSync(workerStoreDir, { recursive: true, force: true });
    } catch {
      // Best-effort temp cleanup on worker exit.
    }
  });
}

// Stub matchMedia for jsdom (Lenis / SmoothScrollProvider reduced-motion tests)
if (typeof window !== 'undefined' && !window.matchMedia) {
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    value: vi.fn().mockImplementation((query: string) => ({
      matches: false,
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    })),
  });
}

// Stub ResizeObserver for Radix UI / Lenis components in jsdom
if (typeof globalThis.ResizeObserver === 'undefined') {
  globalThis.ResizeObserver = class ResizeObserver {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
}
