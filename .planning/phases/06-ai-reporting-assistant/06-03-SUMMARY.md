---
phase: 06-ai-reporting-assistant
plan: 03
subsystem: api
tags: [nextjs-route-handlers, authz-guard, idor, magic-bytes, presign, local-upload, vitest]

# Dependency graph
requires:
  - phase: 06-ai-reporting-assistant
    provides: Pure report-intake Zod v4 contracts, magic-byte sniffing, kind-isolated key scoping, optional port extensions (06-01)
  - phase: 06-ai-reporting-assistant
    provides: Dual-mode S3/Bedrock/local/Postgres adapters and shared ai-pipeline-core (06-02)
provides:
  - Authenticated POST /api/reports/uploads/presign route (S3 presigned PUT or local upload URL)
  - Local-mode-only PUT/GET /api/reports/uploads/local/[...key] route with streaming byte cap, magic-byte verification, and nosniff headers
  - Authenticated GET /api/reports/jobs/[jobId] polling endpoint with IDOR guard
  - Authenticated POST /api/reports/transcribe async starter
  - Authenticated POST /api/reports/analyze async starter
  - Authenticated POST /api/reports/submit persistence endpoint with jobId ownership verification and AI_MODE provenance clamping
  - Integration test suite covering 401/403 IDOR, 400 traversal/job-key rejection, 413 oversize, 415 spoofed magic bytes, nosniff, and full local workflow
affects:
  - 06-04 (/report 3-step guided wizard UI consumes all 6 routes)
  - 07 (duplicate-detection seam at /api/reports/submit)

# Tech tracking
tech-stack:
  added: []
  patterns:
    - Authoritative requireSession() + Cache-Control: no-store across all /api/reports/* handlers
    - Kind-isolated validateScopedStorageKey(key, 'photo' | 'audio') enforcement rejecting jobs/*.json on media routes
    - Streaming byte-cap body reader returning 413 before buffering oversized payloads
    - Local-vs-S3 job lookup hint handling so cross-user jobId lookups return 403 in local mode and remain owner-scoped in S3 mode
    - Server-side provenance preference from persisted job record + AI_MODE clamping preventing live_aws spoofing in mock mode

key-files:
  created:
    - src/app/api/reports/uploads/presign/route.ts
    - src/app/api/reports/uploads/local/[...key]/route.ts
    - src/app/api/reports/jobs/[jobId]/route.ts
    - src/app/api/reports/transcribe/route.ts
    - src/app/api/reports/analyze/route.ts
    - src/app/api/reports/submit/route.ts
    - src/app/api/reports/__tests__/report-routes.test.ts
  modified: []

key-decisions:
  - "Returned 403 FORBIDDEN on cross-user jobId in GET /jobs/[jobId] and POST /submit by omitting ownerUserIdHint when STORAGE_MODE=local (while passing ownerEntityId in S3 mode where keys are owner-prefixed)."
  - "Clamped provenance.mode to active AI_MODE ('bedrock' -> 'live_aws', 'mock' -> 'demo_fallback') and preferred server-persisted job extraction/provenance in POST /api/reports/submit."
  - "Served GET /api/reports/uploads/local/[...key] using magic-byte-detected Content-Type wrapped in new Uint8Array(obj.data.bytes) with X-Content-Type-Options: nosniff and Cache-Control: private, no-store."
  - "Guarded all optional port methods (getObjectBytes, getJobRecord, dispatchTranscribeJob, dispatchAnalyzeJob, submitReport) and returned structured 500 UNAVAILABLE instead of non-null assertions."
  - "Added streaming byte-cap enforcement in local PUT so oversized uploads fail with 413 even without Content-Length."

patterns-established:
  - "Every /api/reports/* route enforces requireSession(), sanitizeOwnerEntityId(session.userId), explicit kind-scoped key validation, sanitized error codes, and Cache-Control: no-store."

requirements-completed: [AI-02, AI-03, AI-04, AI-05]

# Metrics
duration: 2min
completed: 2026-12-25
---

# Phase 6: AI Reporting Assistant — Plan 03 Summary

**Six authenticated `/api/reports/*` route handlers implementing dual-mode presign/local uploads, magic-byte sniffing, async transcribe/analyze starters, IDOR-guarded job polling, and provenance-clamped report submission.**

## Performance

- **Duration:** ~2 min
- **Started:** 2026-12-25T06:56:03Z
- **Completed:** 2026-12-25T06:58:24Z
- **Tasks:** 2
- **Files modified:** 7 (7 created, 0 modified)

## Accomplishments
- Created `POST /api/reports/uploads/presign`, `PUT/GET /api/reports/uploads/local/[...key]`, and `GET /api/reports/jobs/[jobId]` with strict `requireSession()`, owner IDOR checks (moderators permitted read-only `GET` on local uploads via `assertOwnerOrRole`), streaming `413` size caps, magic-byte `415` enforcement, `404` when `STORAGE_MODE=s3`, and `X-Content-Type-Options: nosniff` + `Cache-Control: private, no-store` on `GET`.
- Created `POST /api/reports/transcribe`, `POST /api/reports/analyze`, and `POST /api/reports/submit` enforcing explicit `'photo'`/`'audio'` kind isolation, owner verification on media keys and `jobId`, optional port method guards, server-preferred job extraction/provenance, and `AI_MODE` clamping on `provenance.mode`.
- Added `src/app/api/reports/__tests__/report-routes.test.ts` (4 integration tests) verifying `401` + `no-store` across all 6 routes, `403` cross-user IDOR (plus moderator `GET`), `400` traversal/`jobs/*.json` rejection/invalid coords, `413` oversize, `415` spoofed magic bytes, `404` in S3 mode, and the full local `presign -> PUT -> transcribe -> analyze (mismatch) -> submit` workflow with provenance clamping and `resetLocalStore()`/artifact cleanup in `afterEach`.

## Task Commits

1. **Task 1: Build authenticated upload presign, local upload, and job polling API routes** - `b1433ee` (feat)
2. **Task 2: Build transcribe, analyze, and submit API routes + comprehensive Vitest route integration tests** - `780e6b0` (feat)

## Files Created/Modified
- `src/app/api/reports/uploads/presign/route.ts` - Authenticated POST presign route deriving owner solely from `session.userId` with `413` cap check
- `src/app/api/reports/uploads/local/[...key]/route.ts` - Local-mode-only PUT/GET handler with encoded/traversal key guards, streaming byte cap, magic-byte sniffing, `nosniff`, and `new Uint8Array` `BodyInit`
- `src/app/api/reports/jobs/[jobId]/route.ts` - Authenticated GET job status polling endpoint with IDOR guard and schema-sanitized response
- `src/app/api/reports/transcribe/route.ts` - Authenticated POST async voice transcription starter validating `'audio'` kind and owner
- `src/app/api/reports/analyze/route.ts` - Authenticated POST async extraction starter requiring modality input and validating `'photo'`/`'audio'` kinds and owner
- `src/app/api/reports/submit/route.ts` - Authenticated POST report submission enforcing `jobId` ownership, preferring server job extraction/provenance, and clamping `provenance.mode` to active `AI_MODE`
- `src/app/api/reports/__tests__/report-routes.test.ts` - 4 Vitest integration tests covering auth, IDOR, validation, magic bytes, S3 gating, and full local end-to-end flow

## Verification Output
- `npx vitest run src/app/api/reports/__tests__/report-routes.test.ts` → `1 passed (1), 4 passed (4)`
- `npm run typecheck` (`tsc --noEmit`) → exit 0, zero errors
- `npm run typecheck:amplify` (`tsc --noEmit -p amplify/tsconfig.json`) → exit 0, zero errors
- `npm run lint` (`eslint`) → exit 0, zero errors
- `npm test` (`vitest run`) → `35 passed (35), 187 passed (187)`

## Decisions Made
- Omitted `ownerUserIdHint` when calling `storage.getJobRecord` in local mode so cross-user lookups accurately return `403 FORBIDDEN` instead of `404`, while passing `ownerEntityId` in S3 mode where keys are prefixed by owner.
- Clamped `provenance.mode` to active `AI_MODE` even when no `jobId` is supplied, and preferred server-persisted `job.extraction`/`job.provenance` when `jobId` is present.
- Returned magic-byte-verified `Content-Type` wrapped in `new Uint8Array(obj.data.bytes)` on local `GET` to satisfy TypeScript 5.9 `BodyInit` and prevent MIME spoofing.

## Deviations from Plan

None - plan executed exactly as written, incorporating all 5 checker warnings cleanly.

## Issues Encountered

None.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness
- Ready for Phase 6 Plan 04 (`/report` 3-step guided AI reporting wizard UI).
- No blockers.

## Self-Check: PASSED

- All 7 target files exist and match plan specifications.
- Both atomic task commits (`b1433ee`, `780e6b0`) succeeded on `main`.
- `typecheck`, `typecheck:amplify`, `lint`, and full `vitest` suite (35 files, 187 tests) passed.

---
*Phase: 06-ai-reporting-assistant*
*Completed: 2026-12-25*
