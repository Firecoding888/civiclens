---
phase: 07-duplicate-detection
plan: 03
subsystem: api-and-repositories
tags: [duplicate-detection, postgis, pgvector, rds-data-api, drizzle, next-api-routes, idor, optimistic-locking, vitest]

requires:
  - phase: 07-duplicate-detection
    provides: Pure hybrid scorer, radii, 3-band router, Zod v4 DTOs, and recomputeCanonicalMetrics helper (07-01)
  - phase: 07-duplicate-detection
    provides: Extended AiPipelinePort.generateEmbedding, ReportRepository contracts, Bedrock Cohere v3/Titan v2 adapter, and local-seeded-v1 parity (07-02)
provides:
  - Local `findDuplicateCandidates`, 3-band `submitReport` branching (`auto_check` -> `auto_link`/`new_issue`, `attach_existing`, `separate_new` + borderline queueing), delta-safe idempotent `issue_confirmations`, and reversible `unlinkAutoLinkedReport` in `src/core/adapters/local/index.ts`
  - PostgreSQL GiST spatial CTE (`ST_DWithin` + `ST_SetSRID(ST_MakePoint(lng, lat), 4326)::geography`) + explicit `::vector` cosine duplicate search, Data API defensive numeric/timestamp parsing, transactional 3-band `submitReport` with `onConflictDoNothing` delta-safe confirmations, and optimistic-locked `unlinkAutoLinkedReport` in `src/core/adapters/postgres/index.ts`
  - Authenticated `POST /api/reports/duplicates/check`, updated `POST /api/reports/submit`, and reversible `POST /api/reports/[reportId]/unlink` API routes with `requireSession()` (`401`), IDOR `403`, `404`/`409` guards, Zod v4 `.strict()`, zero-PII candidate previews, and `Cache-Control: private, no-store`
  - Local adapter integration suite (`src/core/adapters/local/__tests__/duplicate-detection.test.ts`), API security route suite (`src/app/api/reports/__tests__/duplicate-routes.test.ts`), and updated `report-submit.test.ts` (`SEED_EMBEDDING_MODEL`) + `report-routes.test.ts` (`private, no-store`)
affects: [07-04, 08-accountability-timeline, 09-moderation-triage]

tech-stack:
  added: []
  patterns:
    - "Dual-driver RDS Data API + node-postgres vector safety: validate 1024-dim finite floats, serialize with `JSON.stringify`, and cast `::vector` (never raw JS arrays or Drizzle `cosineDistance()`)"
    - "Delta-safe `confirmCount` rollups: gate `+1` on `onConflictDoNothing().returning()` (Postgres) / existence check (local) and gate `-1` on undo strictly on `rationaleJson.didAddConfirmation === true`"
    - "Always coalesce `vectorSimilarity: candidate.vectorSimilarity ?? 0` on every `duplicate_candidates` insert (`NOT NULL` column) while recording `vectorExcluded` in `rationaleJson`"
    - "Optimistic locking via conditional `WHERE id = ... AND version = ...` update before mutating evidence on undo-unlink (`409 CONFLICT`)"

key-files:
  created:
    - src/app/api/reports/duplicates/check/route.ts
    - src/app/api/reports/[reportId]/unlink/route.ts
    - src/core/adapters/local/__tests__/duplicate-detection.test.ts
    - src/app/api/reports/__tests__/duplicate-routes.test.ts
  modified:
    - src/core/adapters/local/index.ts
    - src/core/adapters/postgres/index.ts
    - src/app/api/reports/submit/route.ts
    - src/core/adapters/local/__tests__/report-submit.test.ts
    - src/app/api/reports/__tests__/report-routes.test.ts

key-decisions:
  - "Return `canonicalIssueId: target.id` and `canonicalPublicKey: target.publicKey` matching `linkedCanonicalIssueId`/`linkedCanonicalPublicKey` on both `attach_existing` and `auto_link` branches, and return `aiInferenceId: null` on manual-only submissions (no extraction/provenance)."
  - "Keep `evidenceCount` strictly distinct from `confirmCount`: `auto_link` attaches evidence (`+1`) with `didAddConfirmation: false` and leaves `confirmCount` untouched; `attach_existing` records confirmation idempotently via `UNIQUE(user_id, canonical_issue_id)`."
  - "Updated `Cache-Control` assertions on `submitPOST` in `src/app/api/reports/__tests__/report-routes.test.ts` from `'no-store'` to `'private, no-store'` to stay aligned with the strengthened header on `src/app/api/reports/submit/route.ts`."

patterns-established:
  - "All three duplicate/submit/unlink routes return `Cache-Control: private, no-store` and map `PortErrorCode` cleanly (`VALIDATION_ERROR -> 400`, `FORBIDDEN -> 403`, `NOT_FOUND -> 404`, `CONFLICT -> 409`)."
  - "Embedding failures fail open to `null` at the route boundary so geo/category/temporal duplicate scoring (`<= 0.85` cap) continues safely without blocking resident report submission."

requirements-completed:
  - DEDUP-01
  - DEDUP-02
  - DEDUP-03
  - DEDUP-04

duration: 5min
completed: 2026-12-25
---

# Phase 7 Plan 03: Local & Postgres Duplicate Repositories + Authenticated API Routes Summary

**Full local and PostgreSQL duplicate detection parity (`ST_DWithin` GiST spatial CTE + `::vector` cosine with strict `embedding_model` guard), 3-band `submitReport` branching with delta-safe idempotent confirmations and borderline `0.45–0.59` queueing, optimistic-locked reversible `unlinkAutoLinkedReport`, and three authenticated `private, no-store` API routes verified with 42/42 passing test files (248/248 tests).**

## Performance

- **Duration:** ~5 min
- **Started:** 2026-12-25T09:16:29Z
- **Completed:** 2026-12-25T09:21:15Z
- **Tasks:** 3
- **Files modified:** 9 (4 created, 5 modified)

## Accomplishments
- Wired `scoreLocalCandidates`, `findDuplicateCandidates`, 3-band `submitReport` branching (`attach_existing`, `auto_check` → `auto_link`, `new_issue`/`separate_new` + borderline queueing + `rejected_separate` logging), delta-safe `issue_confirmations` (preserving seeded `confirmCount` on `dl-rd-001` `8 -> 9 -> 9`), shared `recomputeCanonicalMetrics` / `recomputeMetricsFromRows`, nullable `aiInferenceId`, and reversible `unlinkAutoLinkedReport` in `src/core/adapters/local/index.ts`.
- Wired full PostgreSQL parity in `src/core/adapters/postgres/index.ts` using a GiST spatial CTE (`ST_SetSRID(ST_MakePoint(lng, lat), 4326)::geography`), explicit `JSON.stringify(vec)::vector` casts (zero raw JS arrays or `cosineDistance()`), defensive Data API numeric/timestamp parsers, `onConflictDoNothing().returning()` delta-safe confirmation gating, `vectorSimilarity ?? 0` coalescing on every `duplicate_candidates` insert (`B-01`), and optimistic-lock `version` checks before mutating evidence on undo-unlink.
- Added `POST /api/reports/duplicates/check` and `POST /api/reports/[reportId]/unlink`, extended `POST /api/reports/submit` with fail-open `search_document`/`search_query` embedding generation and accurate `400`/`403`/`404`/`409` status mapping, and enforced `Cache-Control: private, no-store` across all three endpoints.
- Eliminated every `'pending-phase-7'` and `cosineDistance(` occurrence in `src/`.
- Added comprehensive integration and security tests (`duplicate-detection.test.ts` + `duplicate-routes.test.ts`) verifying zero PII, `embedding_model` guard, seed `confirmCount` preservation (`8 -> 9 -> 9`), auto-link persistence, borderline queueing, `rejected_separate`, manual `aiInferenceId: null`, `401`, `403` IDOR, `404` missing target, `409` merged target / stale version / repeat unlink, and `private, no-store` headers.

## Task Commits

Each task was committed atomically:

1. **Task 1: Wire local repository duplicate search, 3-band submit branching, idempotent confirmations, and undo-unlink** - `2f66732` (feat)
2. **Task 2: Wire Postgres GiST spatial CTE + pgvector cosine duplicate search, transactional submit, and optimistic-locked unlink** - `99bdd2b` (feat)
3. **Task 3: Create duplicate check & unlink API routes, extend submit route, and add integration/security tests** - `d10a4d5` (feat)

## Files Created/Modified
- `src/core/adapters/local/index.ts` - Added `scoreLocalCandidates`, `findDuplicateCandidates`, 3-band `submitReport` branching, delta-safe `issue_confirmations`, `recomputeMetricsFromRows`, and `unlinkAutoLinkedReport`.
- `src/core/adapters/postgres/index.ts` - Added defensive Data API parsers, `serializeVectorLiteral`, `querySpatialCandidates` GiST CTE + `::vector` cosine query, `findDuplicateCandidates`, transactional 3-band `submitReport` with `onConflictDoNothing`, and optimistic-locked `unlinkAutoLinkedReport`.
- `src/app/api/reports/duplicates/check/route.ts` - Created authenticated `POST` endpoint returning top 1–3 PII-stripped duplicate candidates with fail-open embeddings and `private, no-store`.
- `src/app/api/reports/submit/route.ts` - Updated with `private, no-store`, fail-open `search_document`/`search_query` embedding generation, and `400`/`403`/`404`/`409` error code mapping.
- `src/app/api/reports/[reportId]/unlink/route.ts` - Created authenticated reversible auto-link undo endpoint with UUID validation, IDOR `403`, and optimistic-lock `409`.
- `src/core/adapters/local/__tests__/report-submit.test.ts` - Updated line 78 assertion from `'pending-phase-7'` to `SEED_EMBEDDING_MODEL`.
- `src/core/adapters/local/__tests__/duplicate-detection.test.ts` - Added 6 local adapter integration tests covering search, `D-10` mismatch guard, auto-link, delta-safe `confirmCount` (`8 -> 9 -> 9`), `rejected_separate`/borderline queueing, and reversible undo-unlink.
- `src/app/api/reports/__tests__/duplicate-routes.test.ts` - Added 4 API security route tests covering `401`, `private, no-store`, zero PII, Zod `.strict()` `400`, `404`/`409` target guards, `403` cross-user unlink, `200` author unlink, and `409` repeat unlink.
- `src/app/api/reports/__tests__/report-routes.test.ts` - Updated two `submitPOST` `cache-control` assertions from `'no-store'` to `'private, no-store'`.

## Decisions Made
None beyond those documented in `key-decisions`.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] Updated existing `submitPOST` cache-control assertions in `report-routes.test.ts`**
- **Found during:** Task 3 (updating `src/app/api/reports/submit/route.ts`)
- **Issue:** Task 3 changed `NO_STORE_HEADERS` on `POST /api/reports/submit` from `'no-store'` to `'private, no-store'`, which broke two existing assertions in `src/app/api/reports/__tests__/report-routes.test.ts` (lines 232 and 695).
- **Fix:** Updated those two assertions to `'private, no-store'`.
- **Files modified:** `src/app/api/reports/__tests__/report-routes.test.ts`
- **Verification:** `report-routes.test.ts` passed 4/4 tests and full `npm test` passed 42/42 files (248/248 tests).
- **Committed in:** `d10a4d5`

---

**Total deviations:** 1 auto-fixed (1 Rule 1 bug)
**Impact on plan:** Necessary to keep the existing route test suite green with the strengthened `private, no-store` header on `submit/route.ts`.

## Issues Encountered
None.

## User Setup Required
None - no external service configuration required.

## Verification Results
- `npm run typecheck` — passed (0 errors)
- `npm run typecheck:amplify` — passed (0 errors)
- `npm run lint` — passed (0 errors, 0 warnings)
- `grep -rn "pending-phase-7\|cosineDistance(" src/` — `CLEAN` (0 matches)
- Targeted verification (`report-submit.test.ts`, `duplicate-detection.test.ts`, `duplicate-routes.test.ts`, `report-routes.test.ts`) — passed (**4/4 files, 16/16 tests**)
- Full `npm test` — passed (**42/42 test files, 248/248 tests**)

## Next Phase Readiness
- Ready for Plan `07-04` (Step 3 inline `DuplicateCandidatesCard`, `StepConfirmSubmit.tsx`, `ReportWizardClient.tsx`, and EN/HI i18n copy).

## Self-Check: PASSED
- `src/core/adapters/local/index.ts` — exists, zero `'pending-phase-7'`, uses `recomputeCanonicalMetrics`/`recomputeMetricsFromRows`, returns `aiInferenceId: null` when manual-only
- `src/core/adapters/postgres/index.ts` — exists, zero `'pending-phase-7'`, zero `cosineDistance(`, uses `ST_SetSRID(ST_MakePoint`, `::vector`, `onConflictDoNothing`, and optimistic-lock `version` check
- `src/app/api/reports/duplicates/check/route.ts`, `src/app/api/reports/submit/route.ts`, `src/app/api/reports/[reportId]/unlink/route.ts` — all enforce `requireSession()`, Zod `.strict()`, and `Cache-Control: private, no-store`
- `src/core/adapters/local/__tests__/duplicate-detection.test.ts` (6/6 passed), `src/app/api/reports/__tests__/duplicate-routes.test.ts` (4/4 passed), `src/core/adapters/local/__tests__/report-submit.test.ts` (2/2 passed), `src/app/api/reports/__tests__/report-routes.test.ts` (4/4 passed)
- Commits `2f66732`, `99bdd2b`, `d10a4d5` verified on `main`
- Full verification (`typecheck`, `typecheck:amplify`, `lint`, `npm test`) passed (42/42 files, 248/248 tests)

---
*Phase: 07-duplicate-detection*
*Completed: 2026-12-25*
