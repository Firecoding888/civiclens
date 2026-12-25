---
phase: 10-testing-and-deployment
plan: 02
subsystem: infra
tags: [nextjs-16, turbopack, amplify-hosting, env-allowlist, secret-hygiene]

# Dependency graph
requires:
  - phase: 02-aws-amplify-infrastructure
    provides: Baseline amplify.yml build spec, .env.example, and amplify-yml.test.ts
  - phase: 06-ai-reporting-assistant
    provides: Local upload-store.ts runtime storage adapter and AI_PIPELINE_FUNCTION_NAME config
  - phase: 07-duplicate-detection
    provides: BEDROCK_STRICT_TOOLS non-secret runtime flag
provides:
  - Zero Turbopack dynamic fs tracing warnings in production next build
  - Expanded 19-key non-secret amplify.yml allowlist matching .env.example and infra tests
  - Explicit SESSION_SECRET exclusion guard in tests/infra/amplify-yml.test.ts
affects: [10-04-deployment-runbook, amplify-hosting-ssr]

# Tech tracking
tech-stack:
  added: []
  patterns:
    - "/*turbopackIgnore: true*/ annotations on runtime-only dynamic node:fs calls to keep Amplify SSR bundles lean"
    - "Explicit allowlist of 19 non-secret runtime/build keys in amplify.yml verified by Vitest contract assertions"

key-files:
  created: []
  modified:
    - src/core/adapters/local/upload-store.ts
    - src/lib/auth/cognito-server.ts
    - amplify.yml
    - .env.example
    - tests/infra/amplify-yml.test.ts

key-decisions:
  - "Kept src/core/adapters/local/store.ts and upload-store.ts metaPath calls untouched because next build emitted 0 warnings once the 6 flagged calls were annotated."
  - "Did not modify amplify/backend.ts or amplify/functions/** and executed zero live aws/ampx commands."

patterns-established:
  - "Always annotate runtime-only dynamic fs paths with /*turbopackIgnore: true*/ before the first argument."
  - "Keep amplify.yml, .env.example, and tests/infra/amplify-yml.test.ts strictly synchronized on non-secret keys and forbidden secret names."

requirements-completed:
  - DEP-01

# Metrics
duration: 2min
completed: 2026-12-25
---

# Phase 10 Plan 02: Amplify Hosting SSR Hardening Summary

**Eliminated all 6 Turbopack dynamic `fs` trace warnings via `/*turbopackIgnore: true*/` and expanded the `amplify.yml` non-secret runtime allowlist to 19 keys with aligned `.env.example` documentation and `SESSION_SECRET` exclusion tests.**

## Performance

- **Duration:** ~2 min
- **Started:** 2026-12-25T14:40:32Z
- **Completed:** 2026-12-25T14:42:10Z
- **Tasks:** 2
- **Files modified:** 5

## Accomplishments

- Annotated the exact 6 dynamic `node:fs` calls (`existsSync`/`readFileSync`) in `src/core/adapters/local/upload-store.ts` (4 calls) and `src/lib/auth/cognito-server.ts` (2 calls) with `/*turbopackIgnore: true*/`, bringing production `next build` dynamic `fs` trace warnings to **0**.
- Expanded `amplify.yml` (keeping Node 24 + deterministic `npm ci --cache .npm --prefer-offline`) with the 6 missing non-secret runtime/build keys: `AI_PIPELINE_FUNCTION_NAME`, `BEDROCK_STRICT_TOOLS`, `NEXT_PUBLIC_MAP_STYLE_URL`, `NEXT_PUBLIC_COGNITO_USER_POOL_ID`, `NEXT_PUBLIC_COGNITO_CLIENT_ID`, and `NEXT_PUBLIC_COGNITO_REGION` (19 total non-secret keys).
- Aligned `.env.example` with commented entries for all 5 newly documented non-secret keys alongside `# NEXT_PUBLIC_MAP_STYLE_URL=...`, reinforcing that secrets never belong in `NEXT_PUBLIC_*` or `amplify.yml`.
- Updated `tests/infra/amplify-yml.test.ts` to assert all 19 allowlisted keys and reject `SESSION_SECRET` in both `activeLines` and full `content` alongside existing secret exclusions.

## Task Commits

Each task was committed atomically:

1. **Task 1: Annotate the exact 6 dynamic fs calls with /*turbopackIgnore: true*/** - `5fbea18` (`fix(10-02): add turbopackIgnore to dynamic fs calls`)
2. **Task 2: Expand amplify.yml non-secret allowlist, align .env.example, and update amplify-yml.test.ts** - `a315c7d` (`chore(10-02): expand amplify.yml non-secret allowlist and tests`)

## Files Created/Modified

- `src/core/adapters/local/upload-store.ts` - Added `/*turbopackIgnore: true*/` on the 4 flagged `existsSync`/`readFileSync` calls (`filePath` in upload read & job record read).
- `src/lib/auth/cognito-server.ts` - Added `/*turbopackIgnore: true*/` on the 2 flagged `existsSync`/`readFileSync` calls (`outputsPath` loading `amplify_outputs.json`).
- `amplify.yml` - Expanded the `.env.production` allowlist loop from 13 to 19 non-secret keys; preserved Node 24, `npm ci`, `.next` artifacts, and build caches.
- `.env.example` - Added commented entries for `AI_PIPELINE_FUNCTION_NAME`, `BEDROCK_STRICT_TOOLS`, `NEXT_PUBLIC_COGNITO_USER_POOL_ID`, `NEXT_PUBLIC_COGNITO_CLIENT_ID`, and `NEXT_PUBLIC_COGNITO_REGION` with non-secret guidance.
- `tests/infra/amplify-yml.test.ts` - Added all 6 new keys to `requiredAllowlist` and added `SESSION_SECRET` exclusion assertions on both `activeLines` and `content`.

## Verification Results

- `npx vitest run tests/infra/amplify-yml.test.ts` — **1 passed (1), 5 tests passed (5)**
- `npm run typecheck` — **exit 0** (`tsc --noEmit`)
- `npm run lint` — **exit 0** (`eslint`, 0 errors / 0 warnings)
- `npm run build` — **exit 0** (`next build` Next.js 16.5.3 Turbopack; `Compiled successfully in 429ms`, `Finished TypeScript in 2.6s`, `Generating static pages using 9 workers (19/19) in 73ms`)
- Build warning check (`grep -ciE 'warning|TP100[0-9]|dynamic.*fs|Overly broad|Dynamic filesystem access|unable to trace'`) — **`warning_count=0`**

## Decisions Made

- Left `src/core/adapters/local/store.ts` and `metaPath` in `src/core/adapters/local/upload-store.ts` untouched because `next build` completed with 0 warnings after annotating the 6 specified calls.
- Left `amplify/backend.ts` and `amplify/functions/**` completely untouched per plan scope (`D-05`).

## Deviations from Plan

None - plan executed exactly as written.

## Issues Encountered

- During the initial baseline `next build` check while sibling Wave 1 executor (`10-01`) was concurrently editing `src/components/moderator/__tests__/ModeratorDashboardClient.test.tsx`, `tsc` briefly reported an unrelated in-progress type error on line 727 of that file. Once `10-01` committed (`8b5b080`), full `npm run typecheck`, `npm run lint`, and `npm run build` all exited 0 with 0 warnings.

## User Setup Required

None - no external service configuration required in this plan. Live `ap-south-1` deployment steps are tracked separately in `docs/deployment-runbook.md` (Plan `10-04`).

## Self-Check: PASSED

- Verified commits `5fbea18` and `a315c7d` exist on `main` and touch only scoped files.
- Verified `amplify/backend.ts`, `amplify/functions/**`, `src/core/adapters/local/store.ts`, `STATE.md`, and `ROADMAP.md` were not modified.
- Verified `vitest`, `typecheck`, `lint`, and `build` all pass with 0 dynamic `fs` trace warnings.

---
*Phase: 10-testing-and-deployment*
*Completed: 2026-12-25*
