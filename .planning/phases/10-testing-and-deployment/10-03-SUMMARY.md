---
phase: 10-testing-and-deployment
plan: 03
subsystem: testing
tags: [playwright, e2e, rbac, i18n, lenis, reduced-motion]

# Dependency graph
requires:
  - phase: 10-01
    provides: Moderation dialog error parity and offline adapter contract parity suite
  - phase: 10-02
    provides: Zero-warning production next build and hardened Amplify Hosting config
provides:
  - Pinned @playwright/test@1.66.1 devDependency and test:e2e npm script (D-01)
  - Isolated playwright.config.ts using ephemeral SESSION_SECRET and os.tmpdir() CIVICLENS_LOCAL_STORE_PATH (D-02)
  - Four modular Playwright E2E smoke specs discovering 7 tests across landing/EN-HI, /map + Analyst Drawer + data-lenis-prevent, Resident flow, Moderator RBAC/triage, and prefers-reduced-motion (TEST-02)
affects: [10-verification, ci-e2e]

# Tech tracking
tech-stack:
  added: ["@playwright/test@1.66.1"]
  patterns:
    - "Ephemeral randomBytes(32) SESSION_SECRET and isolated os.tmpdir() store in playwright.config.ts"
    - "Accessible role/label/data-testid Playwright locators with zero waitForTimeout sleeps"

key-files:
  created:
    - playwright.config.ts
    - e2e/public-map-and-scroll.spec.ts
    - e2e/resident-flow.spec.ts
    - e2e/moderator-flow.spec.ts
    - e2e/reduced-motion.spec.ts
  modified:
    - package.json
    - package-lock.json

key-decisions:
  - "Installed @playwright/test@1.66.1 with --save-exact without running playwright install chromium so offline/slow environments stay unblocked."
  - "Verified both /issues/dl-sl-004 (resolved resident-authored issue exposing the Reopen button) and /issues/hr-rd-006 (already reopened highlight badge) in e2e/resident-flow.spec.ts."
  - "Inherited explicit NODE_ENV matching webServer mode (production for next start, development for next dev) so the fail-closed SESSION_SECRET (>=32 chars) guard is exercised cleanly without Next.js warnings."

patterns-established:
  - "Sequential workers: 1 and fullyParallel: false for E2E specs sharing the isolated local JSON snapshot store."
  - "e2e/ stays excluded from vitest.config.ts so Vitest never attempts to run Playwright specs."

requirements-completed:
  - TEST-02

# Metrics
duration: 3min
completed: 2026-12-25
---

# Phase 10 Plan 03: Playwright E2E Smoke Suite Summary

**Installed `@playwright/test@1.66.1` (`--save-exact`), configured an isolated `playwright.config.ts` with ephemeral `SESSION_SECRET` and temp local store, and authored 4 modular `e2e/*.spec.ts` files (7 tests discovered) passing strict TypeScript, ESLint, and Playwright `--list` checks.**

## Performance

- **Duration:** ~3 min
- **Started:** 2026-12-25T14:44:39Z
- **Completed:** 2026-12-25T14:47:10Z
- **Tasks:** 2
- **Files modified:** 7 (2 modified, 5 created)

## Accomplishments
- Installed `@playwright/test@1.66.1` with `--save-exact` as a `devDependency` without downloading Chromium binaries (`D-01`), and added `"test:e2e": "playwright test"` to `package.json`.
- Confirmed `vitest.config.ts` already excludes `'e2e'` (left untouched).
- Created `playwright.config.ts` booting `next start --port 3100` (or `next dev --port 3100` when `PLAYWRIGHT_USE_DEV=1`) with `DATA_SOURCE: 'local'`, `AI_MODE: 'mock'`, `STORAGE_MODE: 'local'`, `AUTH_MODE: 'local'`, `ALLOW_DEMO_FALLBACK: 'true'`, an ephemeral `SESSION_SECRET` from `node:crypto` `randomBytes(32).toString('hex')`, and an isolated `CIVICLENS_LOCAL_STORE_PATH` under `os.tmpdir()`.
- Authored 4 modular, zero-sleep, accessible-locator E2E specs covering all CivicLens journeys (`D-02`, `TEST-02`):
  - `e2e/public-map-and-scroll.spec.ts` (2 tests): Landing hero + Rajiv Chowk `dl-rd-001` (`3 linked reports → 1 canonical issue`) + EN↔HI Devanagari toggle; `/map` `[data-lenis-prevent]` guards + Civic Analyst Drawer (`Duplicate Noise Reduction`, `SLA Aging Buckets`, scrollable overflow check).
  - `e2e/resident-flow.spec.ts` (1 test): Resident persona sign-in (`persona-card-resident`) → `/dashboard` KPIs + `table-scroll-my_reports[data-lenis-prevent]` → `/report` wizard capture/review/privacy controls → `/issues/dl-rd-001` timeline filters, `Why?` provenance popover, original HI/Hinglish check, idempotent `+1 Confirm / Follow` toggle → `/issues/dl-sl-004` reopen control → `/issues/hr-rd-006` reopened highlight.
  - `e2e/moderator-flow.spec.ts` (2 tests): Resident RBAC guard verifying HTTP `403` from `/api/moderator/queue` and `403 Forbidden` / `Moderator access required` alert on `/moderator`; clean sign-out → Moderator persona sign-in (`persona-card-moderator`) → `/moderator` KPIs, all 5 queue tabs with `data-lenis-prevent`, triage sheet (`Update Stage`), `Duplicate Review` (`Merge`), and `Merged History` (`merge-record-dl-cp-004-merged` with `Unmerge`).
  - `e2e/reduced-motion.spec.ts` (2 tests): `reducedMotion: 'reduce'` context verifying `prefers-reduced-motion: reduce` match, immediate landing hero visibility (`opacity > 0`), `/map` render, and absence of `lenis-smooth` inertia lock on `<html>`.

## Task Commits

Each task was committed atomically:

1. **Task 1: Install @playwright/test@1.66.1 (--save-exact), add test:e2e script, and create isolated playwright.config.ts (D-01, D-02)** - `9950ba7` (chore)
2. **Task 2: Author modular e2e/*.spec.ts smoke tests covering all CivicLens journeys and verify discovery (D-02, TEST-02)** - `f24cca7` (test)

## Files Created/Modified
- `package.json` — Pinned `"@playwright/test": "1.66.1"` in `devDependencies` and added `"test:e2e": "playwright test"`.
- `package-lock.json` — Lockfile updated for `@playwright/test@1.66.1` (no Chromium binary downloaded).
- `playwright.config.ts` — Isolated local Next.js `webServer` configuration with ephemeral `SESSION_SECRET` and `os.tmpdir()` store path.
- `e2e/public-map-and-scroll.spec.ts` — Landing, EN/HI toggle, `/map`, Analyst Drawer, and `data-lenis-prevent` scroll specs.
- `e2e/resident-flow.spec.ts` — Resident sign-in, `/dashboard`, `/report`, `/issues/dl-rd-001`, `/issues/dl-sl-004`, and `/issues/hr-rd-006` smoke spec.
- `e2e/moderator-flow.spec.ts` — Resident HTTP `403` guard and Moderator triage tabs/triggers smoke spec.
- `e2e/reduced-motion.spec.ts` — `prefers-reduced-motion: reduce` emulation specs for `/` and `/map`.

## Decisions Made
- Checked `src/core/seed/delhi-ncr.ts` and discovered `hr-rd-006` is seeded with `workflowStatus: 'reopened'` (not `'resolved'`), while `dl-sl-004` is seeded with `workflowStatus: 'resolved'` and `reporterKey: 'resident'`. Therefore `e2e/resident-flow.spec.ts` asserts the `Not Actually Fixed — Reopen` button on `/issues/dl-sl-004` and the `Reopened` highlight badge on `/issues/hr-rd-006`.
- Set `webServer.env.NODE_ENV` to `'production'` for `next start` (and `'development'` when `PLAYWRIGHT_USE_DEV=1`) alongside the runtime-generated 32-byte hex `SESSION_SECRET`.

## Deviations from Plan

### Seed-Fixture Accuracy Adjustment

**1. Resolved vs. reopened seeded issue IDs in `e2e/resident-flow.spec.ts`**
- **Found during:** Task 2 (pre-authoring inspection of `src/core/seed/delhi-ncr.ts`)
- **Issue:** Plan text referred to `/issues/hr-rd-006` as a resolved issue exposing the reopen button, whereas in `delhi-ncr.ts` `hr-rd-006` is already `workflowStatus: 'reopened'` and `dl-sl-004` is `workflowStatus: 'resolved'` with `reporterKey: 'resident'`.
- **Fix:** Asserted `Not Actually Fixed — Reopen` on `/issues/dl-sl-004` and verified the `Reopened` status highlight on `/issues/hr-rd-006`.
- **Committed in:** `f24cca7`

## Verification Output

```text
node -e "...version & script check..."     -> exit 0
npm run typecheck                           -> tsc --noEmit (exit 0)
npm run lint                                -> eslint (exit 0, 0 errors, 0 warnings)
npx playwright test --list                  -> exit 0 (Total: 7 tests in 4 files)

Listing tests:
  [chromium] › moderator-flow.spec.ts:4:3 › Moderator persona flow and RBAC 403 guard › denies resident persona with HTTP 403 on /api/moderator/queue and /moderator UI
  [chromium] › moderator-flow.spec.ts:23:3 › Moderator persona flow and RBAC 403 guard › signs in as moderator and verifies triage tabs, merge/split/resolve, and unmerge triggers
  [chromium] › public-map-and-scroll.spec.ts:4:3 › Public landing, EN/HI toggle, map, and nested scroll guards › renders landing hero with Rajiv Chowk highlight and toggles EN ↔ HI
  [chromium] › public-map-and-scroll.spec.ts:38:3 › Public landing, EN/HI toggle, map, and nested scroll guards › opens /map with data-lenis-prevent guards and Civic Analyst Drawer
  [chromium] › reduced-motion.spec.ts:6:3 › Reduced motion accessibility emulation › renders landing hero immediately without Lenis inertia lock under prefers-reduced-motion
  [chromium] › reduced-motion.spec.ts:32:3 › Reduced motion accessibility emulation › renders /map cleanly with reduced motion enabled
  [chromium] › resident-flow.spec.ts:4:3 › Resident persona flow: dashboard, report wizard, and issue timelines › signs in, inspects /dashboard, navigates /report wizard, confirms and checks reopen
```

### Live Browser Execution Status (`human_needed`)
- Checked `~/Library/Caches/ms-playwright`: **absent locally (`NO_CHROMIUM_CACHE`)**.
- Per plan (`D-01`, `D-02`), Chromium was **not** downloaded. Live browser execution of `npm run test:e2e` is cleanly flagged as **`human_needed`** for `10-VERIFICATION.md` / CI (`npx playwright install chromium && npm run build && npm run test:e2e`).

## Issues Encountered
None.

## User Setup Required
To execute live Chromium browser tests locally or in CI:
```bash
npx playwright install chromium
npm run build
npm run test:e2e
```

## Next Phase Readiness
- Plan `10-03` deliverables are complete and committed cleanly on `main`.
- Ready for Phase 10 verification (`10-VERIFICATION.md`), recording live Chromium execution as `human_needed` until browsers are installed in CI or locally.

## Self-Check: PASSED

- Verified `package.json` pins `"@playwright/test": "1.66.1"` and defines `"test:e2e": "playwright test"`.
- Verified `vitest.config.ts` excludes `e2e`.
- Verified `playwright.config.ts` uses `randomBytes(32).toString('hex')` and `os.tmpdir()` (zero hardcoded secrets).
- Verified all 4 `e2e/*.spec.ts` files pass `npm run typecheck`, `npm run lint`, and `npx playwright test --list` (7 tests in 4 files).
- Verified zero `waitForTimeout` calls and zero edits to sibling Wave 2 files (`LICENSE`, `README.md`, `docs/*.md`), `STATE.md`, or `ROADMAP.md`.

---
*Phase: 10-testing-and-deployment*
*Completed: 2026-12-25*
