---
phase: 03-authentication-and-database
plan: 02
subsystem: database
tags: [public-dto, zod, privacy-masking, seed, delhi-ncr, local-store, drizzle-orm, postgres, api]

requires:
  - phase: 03-authentication-and-database
    plan: 01
    provides: 9-table Drizzle Evidence Graph PostgreSQL schema (geography(Point,4326), vector(1024) HNSW), dual-driver DB factory, and ordered SQL migrations
provides:
  - Strict PII-stripped Zod public DTO schemas (PublicIssueDTOSchema, PublicEvidenceDTOSchema, PublicTimelineEventDTOSchema) with author privacy masking (Verified Resident / सत्यापित निवासी) and public timeline filtering
  - 5 local SVG civic evidence previews under public/seed-evidence/ (zero external URLs)
  - Shared CLI-safe deterministic Delhi NCR seed module (3 demo personas, 22 canonical issues, 54 evidence items, 1 merged cluster, 1 pending confirm_prompt duplicate pair, 1 reopened fake-closure lifecycle, 1024-dim local-seeded-v1 vectors)
  - Atomic JSON snapshot store (.local-data/civiclens-db.json) with lazy hydration and resetLocalStore()
  - Drizzle PostgreSQL IssueRepository and profile privacy ops wired under DATA_SOURCE=aws (SQL visibility='public' filter, UUID_RE slug guard, mergedIntoIssueId UUID→publicKey resolution)
  - Idempotent scripts/seed.ts supporting local JSON and PostgreSQL with --reset
  - Unauthenticated PII-stripped GET /api/public/issues and GET /api/public/issues/[id] endpoints
affects: [03-03, 03-04, 04-resident-dashboard, 05-map-intelligence, 06-ai-reporting, 07-deduplication, 08-accountability-timeline, 09-moderator-dashboard]

tech-stack:
  added: []
  patterns:
    - "Zod .strict() allowlist public DTOs with explicit field copying and relative-only publicAssetPath validation"
    - "Single framework-free deterministic seed bundle (no server-only) hydrating local JSON store and PostgreSQL identically"
    - "Atomic temp-file + rename persistence for .local-data/civiclens-db.json"
    - "Defense-in-depth visibility='public' timeline filtering in both local and SQL repositories"
    - "UUID_RE guard on PostgreSQL lookups so slug IDs (dl-rd-001) never throw invalid input syntax for type uuid"

key-files:
  created:
    - src/core/domain/public-dto.ts
    - public/seed-evidence/pothole-preview.svg
    - public/seed-evidence/garbage-preview.svg
    - public/seed-evidence/water-leak-preview.svg
    - public/seed-evidence/streetlight-preview.svg
    - public/seed-evidence/drainage-preview.svg
    - src/core/seed/delhi-ncr.ts
    - src/core/adapters/local/store.ts
    - src/core/adapters/postgres/index.ts
    - scripts/seed.ts
    - src/app/api/public/issues/route.ts
    - src/app/api/public/issues/[id]/route.ts
    - src/core/seed/__tests__/delhi-ncr.test.ts
    - src/core/adapters/__tests__/local-store.test.ts
    - src/core/domain/__tests__/public-dto.test.ts
    - src/app/api/public/__tests__/public-issues.test.ts
  modified:
    - src/core/ports/index.ts
    - src/core/adapters/local/index.ts
    - src/core/adapters/index.ts
    - src/core/__tests__/adapters.test.ts

key-decisions:
  - "Kept src/core/seed/delhi-ncr.ts, src/core/adapters/local/store.ts, and scripts/seed.ts free of import 'server-only' so tsx CLI seeding reuses resetLocalStore() directly with zero duplication"
  - "Used pure-JS deterministic 128-bit UUID generation and topic-banded 1024-dim unit-norm vectors (local-seeded-v1) inside src/core/seed/delhi-ncr.ts"
  - "Preserved Phase 1 dl-rd-001..hr-rd-006 ordering and verbatim Rajiv Chowk EN/HI/Hinglish snippets while moving 2 evidence items non-destructively from merged cluster dl-cp-004-merged into dl-cp-002 (21 active issues, 54 evidence items, 61% noise reduction)"
  - "Cast createDb() union to PgDatabase<PgQueryResultHKT, typeof schema> inside postgres/index.ts profile upsert so .returning({ id, hideNamePublicly }) compiles cleanly across node-postgres and aws-data-api/pg drivers without returning private email/cognitoSub columns"

patterns-established:
  - "Unauthenticated read endpoints return Cache-Control: no-store strict PublicIssueDTO payloads and resolve internal mergedIntoIssueId UUIDs to publicKey slugs"
  - "DATA_SOURCE=aws binds directly to Drizzle PostgreSQL while AI_MODE=bedrock, STORAGE_MODE=s3, and AUTH_MODE=cognito continue throwing explicitly until Plan 03-03 / Phase 6"

requirements-completed:
  - DATA-02
  - DATA-03
  - AUTH-04

duration: 4min
completed: 2026-12-24
---

# Phase 03 Plan 02: Public DTOs, Deterministic Delhi NCR Seed & Dual Repositories Summary

**Strict PII-stripped public DTO contract with EN/HI author masking, shared 22-issue / 54-evidence Delhi NCR seed with local SVG previews, atomic `.local-data` snapshot store, Drizzle PostgreSQL repository (`DATA_SOURCE=aws`), seed CLI, and `/api/public/issues` endpoints**

## Performance

- **Duration:** ~4 min
- **Started:** 2026-12-24T12:58:35Z
- **Completed:** 2026-12-24T13:02:45Z
- **Tasks:** 4
- **Files modified:** 20

## Accomplishments
- Authored `src/core/domain/public-dto.ts` with Zod `.strict()` allowlist schemas (`PublicIssueDTOSchema`, `PublicEvidenceDTOSchema`, `PublicTimelineEventDTOSchema`), relative-only `PublicAssetPathSchema`, `maskAuthorName()` (`"Verified Resident"` / `"सत्यापित निवासी"`), `filterPublicTimelineEvents()`, and `toPublicIssueDTO()`, and extended `IssueRepository` and `AuthPort` in `src/core/ports/index.ts`.
- Created 5 clean local SVG evidence previews under `public/seed-evidence/` and the single deterministic framework-free Delhi NCR seed module `src/core/seed/delhi-ncr.ts`: 3 demo personas (+2 extra authors, all defaulting `hideNamePublicly: false`), **22 canonical issues**, **54 evidence items** across 6 hubs (`Connaught Place`, `Lajpat Nagar`, `Rohini Sector 7`, `Dwarka Sector 10`, `Sector 62 Noida`, `Gurugram DLF Phase 3`), preserving `dl-rd-001`..`hr-rd-006` verbatim, 1 merged cluster (`dl-cp-004-merged` → `dl-cp-002` with `issue_merges` snapshot and paired timeline events), 1 pending `confirm_prompt` borderline duplicate pair (`dl-rh-004` / `dl-wl-003`), `hr-rd-006` reopened fake-closure lifecycle, internal triage notes, and 1024-dim unit vectors tagged `local-seeded-v1`.
- Built atomic JSON snapshot store `src/core/adapters/local/store.ts` (temp file + `renameSync`), re-implemented `src/core/adapters/local/index.ts` against it, implemented `src/core/adapters/postgres/index.ts` (SQL `visibility = 'public'` filter, `UUID_RE` guard, UUID→slug resolution, allowlisted columns), created `scripts/seed.ts` (local JSON & PostgreSQL + `--reset`), and wired `DATA_SOURCE=aws` in `src/core/adapters/index.ts`.
- Added unauthenticated `GET /api/public/issues` and `GET /api/public/issues/[id]` routes plus 4 new Vitest test suites and updated `src/core/__tests__/adapters.test.ts` (26/26 tests passing).

## Task Commits

Each task was committed atomically:

1. **Task 1: Author strict PII-stripped public DTO contract, privacy masking, and extend port interfaces** - `c073635` (feat)
2. **Task 2: Create local SVG evidence previews and shared deterministic Delhi NCR seed (22 issues, 54 evidence items)** - `a162ef0` (feat)
3. **Task 3: Implement atomic local JSON snapshot store, Drizzle Postgres adapter, scripts/seed.ts, and wire DATA_SOURCE=aws** - `d7d6d94` (feat)
4. **Task 4: Add public PII-stripped issue API routes and Phase 3 data/DTO unit tests** - `6e45439` (feat)

## Verification Results

- **Task 1 `npm run typecheck`:** Exited 0.
- **Task 2 `npx tsx` seed invariant check:** `{ issues: 22, evidence: 54, personas: 3, merged: 1, merges: 1, border: 1, internalEvents: 4, extUrls: 0, mismatch: 0, activeWards: 6 }` — exited 0.
- **Task 3 `npm run typecheck && npm run seed:reset`:** Both exited 0; generated gitignored `.local-data/civiclens-db.json` with `canonicalIssues: 22`, `evidenceItems: 54`, `userProfiles: 5`, `duplicateCandidates: 1`, `issueMerges: 1`.
- **Task 4 Vitest + typecheck + lint:**
  - `src/core/seed/__tests__/delhi-ncr.test.ts` — 5/5 passed
  - `src/core/adapters/__tests__/local-store.test.ts` — 3/3 passed
  - `src/core/domain/__tests__/public-dto.test.ts` — 5/5 passed
  - `src/app/api/public/__tests__/public-issues.test.ts` — 3/3 passed
  - `src/core/__tests__/adapters.test.ts` — 10/10 passed
  - **Total: 5 test files, 26/26 passed** (703ms)
  - `npm run typecheck` — exited 0
  - `npm run lint` — exited 0

## Files Created/Modified
- `src/core/domain/public-dto.ts` - Strict `.strict()` public DTO schemas, `maskAuthorName()`, `filterPublicTimelineEvents()`, `mapWorkflowToSampleStatus()`, and `toPublicIssueDTO()`.
- `src/core/ports/index.ts` - Added `listPublicIssues`, `getPublicIssueById`, `getUserProfile`, and `updateHideNamePublicly` methods.
- `public/seed-evidence/{pothole,garbage,water-leak,streetlight,drainage}-preview.svg` - 5 local accessible SVG preview cards matching CivicLens palette.
- `src/core/seed/delhi-ncr.ts` - Deterministic 22-issue / 54-evidence Delhi NCR seed bundle (CLI-safe).
- `src/core/adapters/local/store.ts` - Atomic JSON snapshot store under `.local-data/civiclens-db.json`.
- `src/core/adapters/local/index.ts` - Store-backed `IssueRepository` and `AuthPort` profile privacy methods.
- `src/core/adapters/postgres/index.ts` - Drizzle PostgreSQL `IssueRepository` and `createPostgresProfileOps()`.
- `src/core/adapters/index.ts` - Wired `DATA_SOURCE=aws` while keeping unbound AWS flags throwing explicitly.
- `scripts/seed.ts` - Idempotent CLI seeder for local JSON and PostgreSQL (`--reset`, `--postgres`).
- `src/app/api/public/issues/route.ts` - Unauthenticated PII-stripped list route (`limit`, `includeMerged`, `lang`).
- `src/app/api/public/issues/[id]/route.ts` - Unauthenticated PII-stripped detail route (`SafeIdSchema`, `400`/`404`).
- `src/core/seed/__tests__/delhi-ncr.test.ts`, `src/core/adapters/__tests__/local-store.test.ts`, `src/core/domain/__tests__/public-dto.test.ts`, `src/app/api/public/__tests__/public-issues.test.ts`, `src/core/__tests__/adapters.test.ts` - Unit and route handler test suites.

## Decisions Made
- Kept `store.ts` free of `server-only` so `scripts/seed.ts` reuses `resetLocalStore()` directly without duplicating atomic file I/O logic.
- Used a monotonic write counter in the temp filename inside `saveLocalStore()` so rapid back-to-back writes within the same millisecond never collide.
- Updated `src/core/__tests__/adapters.test.ts` for the 22-issue seed metrics (`canonicalIssues: 21`, `totalEvidenceReports: 54`, `duplicatesConsolidated: 33`, `noiseReductionPercent: 61`, `activeWards: 6`) and newly bound `DATA_SOURCE=aws`.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] Added temporary minimal interface stubs in `src/core/adapters/local/index.ts` during Task 1**
- **Found during:** Task 1 (`npm run typecheck`)
- **Issue:** Extending `IssueRepository` and `AuthPort` in `src/core/ports/index.ts` broke compilation in `src/core/adapters/local/index.ts` until Task 3 implemented them.
- **Fix:** Added minimal temporary stubs in `src/core/adapters/local/index.ts` so Task 1 committed cleanly with `tsc --noEmit` exiting 0, then replaced them with the full JSON-store implementation in Task 3.
- **Files modified:** `src/core/adapters/local/index.ts`
- **Verification:** `npm run typecheck` exited 0 on Task 1 commit.
- **Committed in:** `c073635` (Task 1), replaced in `d7d6d94` (Task 3).

**2. [Rule 1 - Bug] Resolved Drizzle union `.returning(fields)` overload mismatch in `src/core/adapters/postgres/index.ts`**
- **Found during:** Task 3 (`npm run typecheck`)
- **Issue:** TypeScript rejected `.returning({ id, hideNamePublicly })` on the union type `AwsDataApiPgDatabase | NodePgDatabase` returned by `createDb()` (`TS2554: Expected 0 arguments, but got 1`).
- **Fix:** Added a narrow internal `getPgDb()` helper typed as `PgDatabase<PgQueryResultHKT, typeof schema>` inside `src/core/adapters/postgres/index.ts` so column-projected `.returning({ id, hideNamePublicly })` compiles cleanly without fetching private `email` or `cognitoSub` columns.
- **Files modified:** `src/core/adapters/postgres/index.ts`
- **Verification:** `npm run typecheck` exited 0.
- **Committed in:** `d7d6d94` (Task 3 commit).

---

**Total deviations:** 2 auto-fixed (1 blocking, 1 bug)
**Impact on plan:** Both fixes ensured every atomic commit compiled cleanly and avoided over-fetching private columns. No scope creep.

## Issues Encountered
- Non-blocking Vite config warning about ESM syntax in `vitest.config.ts` emitted by Vitest 5 (existing repo config; unchanged).

## User Setup Required
None - local JSON snapshot store works immediately with zero external setup. PostgreSQL seeding runs via `DATA_SOURCE=aws npm run seed` (or `npm run seed -- --postgres`) once live Aurora or Docker Postgres credentials are configured.

## Next Phase Readiness
- Public DTO contract, masking helpers, persistent local fallback store, Drizzle PostgreSQL repository, and shared 22-issue / 54-evidence Delhi NCR seed are ready for Plan 03-03 (Cognito + local HMAC-SHA256 sessions, `AuthzGuard`, `src/proxy.ts`, and `/api/auth/*` routes).

## Self-Check: PASSED

- All 20 created/modified files exist on disk and are committed cleanly in `c073635`, `a162ef0`, `d7d6d94`, and `6e45439`.
- `npm run typecheck`, `npm run lint`, `npm run seed:reset`, and all 5 Vitest files (26/26 tests) passed.
- `.planning/STATE.md` and `.planning/ROADMAP.md` were not modified by this plan executor.
- `.local-data/` remains gitignored and uncommitted.

---
*Phase: 03-authentication-and-database*
*Completed: 2026-12-24*
