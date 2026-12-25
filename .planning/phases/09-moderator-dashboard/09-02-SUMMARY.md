---
phase: 09-moderator-dashboard
plan: 02
subsystem: api
tags: [moderator, rbac, api-routes, nextjs, zod, closing-photo, vitest]

requires:
  - phase: 09-moderator-dashboard
    plan: 01
    provides: "Pure moderation domain schemas, 9-method ModerationRepository, AiPipelinePort.verifyClosingPhoto, and local/postgres transactional parity"
  - phase: 08-evidence-timeline
    provides: "NO_STORE_HEADERS, SafeIdSchema, and scoped storage-key ownership verification idioms"
provides:
  - "8 role-gated /api/moderator/* Next.js Route Handlers enforcing requireRole(['moderators']) and Cache-Control: private, no-store"
  - "Optional port guards (W-04) in verify-closing-photo/route.ts returning 500 UNAVAILABLE if getObjectBytes or verifyClosingPhoto is missing"
  - "Cross-owner private photo probing defense (403) on both action and verify-closing-photo endpoints"
  - "Strict Zod v4 response validation (ClosingPhotoCheckResponseSchema, ModeratorQueueDTOSchema, etc.) guaranteeing zero s3Key, overrideByUserId, mergedByUserId, reversedByUserId, or email leaks"
  - "Comprehensive Vitest route integration suite covering all 8 handlers across signed-out, residents, analysts, and moderators"
affects: [09-03, 09-04, phase-10]

tech-stack:
  added: []
  patterns:
    - "Every /api/moderator/* handler invokes requireRole(['moderators']) before body parsing or repository calls"
    - "Every response (success and error) carries Cache-Control: private, no-store and sanitized { error, message } errors"
    - "Closing-photo ownership enforced via validateScopedStorageKey(key, 'photo') + extractOwnerFromStorageKey(key) === sanitizeOwnerEntityId(session.userId)"
    - "Closing-photo byte reads bounded by PHOTO_MAX_BYTES with graceful skip of up to 3 unreadable existing evidence S3 keys"

key-files:
  created:
    - src/app/api/moderator/queue/route.ts
    - src/app/api/moderator/merges/route.ts
    - src/app/api/moderator/merges/[mergeId]/unmerge/route.ts
    - src/app/api/moderator/duplicates/[candidateId]/dismiss/route.ts
    - src/app/api/moderator/issues/[id]/action/route.ts
    - src/app/api/moderator/issues/[id]/override/route.ts
    - src/app/api/moderator/issues/[id]/split/route.ts
    - src/app/api/moderator/issues/[id]/verify-closing-photo/route.ts
    - src/app/api/moderator/__tests__/moderator-routes.test.ts
  modified: []

key-decisions:
  - "Kept each route.ts self-contained with only HTTP method exports (GET/POST), mirroring src/app/api/issues/[id]/reopen/route.ts."
  - "Validated all outgoing route payloads through their strict Zod v4 response schemas so internal IDs, S3 keys, emails, and actor UUIDs cannot leak."
  - "Passed ctx.publicKey as ClosingPhotoCheckResponseSchema.issueId while passing internal ctx.issueId to recordClosingPhotoCheck()."
  - "Sanitized 500/UNAVAILABLE and caught-exception error messages to generic strings so raw DB errors or stack traces never reach the client."

patterns-established:
  - "Optional port method guards on getObjectBytes and verifyClosingPhoto returning 500 UNAVAILABLE with private, no-store."
  - "Mocking storage.getObjectBytes via vi.spyOn(getPorts().storage, 'getObjectBytes') in route tests to avoid polluting .local-data/uploads."

requirements-completed: [MOD-01, MOD-02, MOD-03, MOD-04]

duration: 5min
completed: 2026-12-25
---

# Phase 9 Plan 02: Role-Gated Moderator API Routes & Integration Tests Summary

**Implemented all 8 role-gated `/api/moderator/*` Next.js Route Handlers with `requireRole(['moderators'])`, `Cache-Control: private, no-store`, strict Zod v4 validation, photo ownership enforcement, optional port guards, and a 9-test Vitest route integration suite.**

## Performance

- **Duration:** ~5 min
- **Completed:** 2026-12-25
- **Tasks:** 3/3
- **Files created:** 9 (0 modified outside `src/app/api/moderator/**`)

## Accomplishments
- Implemented `GET /api/moderator/queue`, `POST /api/moderator/merges`, `POST /api/moderator/merges/[mergeId]/unmerge`, and `POST /api/moderator/duplicates/[candidateId]/dismiss` with authoritative `requireRole(['moderators'])`, `SafeIdSchema` path checks, strict Zod v4 body/response schemas, and `400/403/404/409/500` error mapping.
- Implemented `POST /api/moderator/issues/[id]/action`, `POST /api/moderator/issues/[id]/override`, `POST /api/moderator/issues/[id]/split`, and `POST /api/moderator/issues/[id]/verify-closing-photo`.
- Hardened `action/route.ts` and `verify-closing-photo/route.ts` against cross-owner private upload probing (`validateScopedStorageKey(key, 'photo')` + `extractOwnerFromStorageKey(key) === sanitizeOwnerEntityId(session.userId)` returning `403`), and validated `closingPhotoInferenceId` format in `action/route.ts`.
- Implemented `W-04` optional port guards (`ports.storage.getObjectBytes` and `ports.ai.verifyClosingPhoto`) in `verify-closing-photo/route.ts` returning `500 UNAVAILABLE` with `Cache-Control: private, no-store`, bounded `PHOTO_MAX_BYTES` reads, graceful skip of up to 3 unreadable existing evidence S3 keys, SHA-256 hashing, `recordClosingPhotoCheck` persistence, and strict `ClosingPhotoCheckResponseSchema` output parsing.
- Added `src/app/api/moderator/__tests__/moderator-routes.test.ts` verifying `401` (signed out), `403` (`residents`/`analysts`), `Cache-Control: private, no-store` on every endpoint, `400/409` guards, cross-owner `403`, `W-04` port guards, duplicate/unique closing-photo checks, and zero private field leakage.

## Task Commits

1. **Task 1: Queue, merge, unmerge, and dismiss moderator API routes** - `d52bd38` (feat)
2. **Task 2: Issue action, override, split, and verify-closing-photo routes** - `81a88f8` (feat)
3. **Task 3: Integration test suite for all 8 moderator API routes** - `de61bd7` (test)

## Files Created/Modified
- `src/app/api/moderator/queue/route.ts` (created) — `GET` triage queue + KPIs + 5 queues
- `src/app/api/moderator/merges/route.ts` (created) — `POST` transactional merge with dual optimistic locks
- `src/app/api/moderator/merges/[mergeId]/unmerge/route.ts` (created) — `POST` transactional reversible unmerge
- `src/app/api/moderator/duplicates/[candidateId]/dismiss/route.ts` (created) — `POST` dismiss pending duplicate candidate
- `src/app/api/moderator/issues/[id]/action/route.ts` (created) — `POST` verify / reject / lifecycle transition with closing photo ownership check
- `src/app/api/moderator/issues/[id]/override/route.ts` (created) — `POST` non-destructive AI category/severity override
- `src/app/api/moderator/issues/[id]/split/route.ts` (created) — `POST` non-destructive evidence split
- `src/app/api/moderator/issues/[id]/verify-closing-photo/route.ts` (created) — `POST` advisory closing-photo verification with W-04 optional port guards and SHA-256 recycle check
- `src/app/api/moderator/__tests__/moderator-routes.test.ts` (created) — 9-test Vitest integration suite

## Verification Output
- `npx vitest run src/app/api/moderator/__tests__/moderator-routes.test.ts`: **1 passed (1), 9 passed (9)** in 7.21s
- `npm run typecheck`: **exited 0** (`tsc --noEmit`)
- `npx eslint src/app/api/moderator`: **exited 0** (0 errors, 0 warnings)
- `npm run lint` (workspace-wide): exited 1 solely due to 3 `react-hooks/set-state-in-effect` errors and 1 `@next/next/no-img-element` warning in parallel Wave 2 Plan `09-03` files under `src/components/moderator/*` (`DuplicateReviewCard.tsx`, `MergeIssueDialog.tsx`, `SplitIssueDialog.tsx`, `UnmergeDialog.tsx`); **0 errors and 0 warnings** in any `09-02` file. Left untouched for parallel isolation.

## Deviations from Plan
None - plan executed exactly as written.

## Issues Encountered
- Workspace-wide `npm run lint` flagged in-progress parallel Plan `09-03` files in `src/components/moderator/*`. Confirmed clean lint on our scope with `npx eslint src/app/api/moderator` (exit 0) without modifying any `09-03` files.

## User Setup Required
None - no external service configuration required.

## Next Phase Readiness
All 8 `/api/moderator/*` endpoints are live, verified, and ready for wiring into `/moderator` UI (`09-03` / `09-04`).

## Self-Check: PASSED
- All 3 task commits (`d52bd38`, `81a88f8`, `de61bd7`) exist on `main`.
- All 9 files exist strictly inside `src/app/api/moderator/**`.
- `typecheck`, scoped `eslint`, and all 9 route integration tests pass 100%.
- Zero edits to `checkbox.tsx`, `dictionaries.ts`, `src/components/moderator/*`, `STATE.md`, `ROADMAP.md`, or `amplify/`.
