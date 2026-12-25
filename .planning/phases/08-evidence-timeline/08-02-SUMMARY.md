---
phase: 08-evidence-timeline
plan: 02
subsystem: api, auth, testing
tags: [nextjs-route-handlers, zod-v4, rbac, optimistic-locking, cache-control, vitest, pii-protection]

requires:
  - phase: 08-evidence-timeline
    plan: 01
    provides: "ConfirmIssueRequestSchema, ReopenIssueRequestSchema, SafeIdSchema slug support, IssueRepository.toggleIssueConfirmation & reopenResolvedIssue"
  - phase: 06-ai-reporting-assistant
    provides: "validateScopedStorageKey, extractOwnerFromStorageKey, sanitizeOwnerEntityId"
  - phase: 03-authentication-and-database
    provides: "requireSession(), AuthzError, PII-stripped GET /api/public/issues/[id]"
provides:
  - "POST /api/issues/[id]/confirm — authenticated idempotent +1 Confirm / Follow & Unfollow endpoint"
  - "POST /api/issues/[id]/reopen — authenticated resolved -> reopened transition with optional owner-scoped EXIF-stripped photoKey"
  - "Route integration test suite covering 401/400/403/404/409/200, Cache-Control: private, no-store, owner validation, idempotency, and private s3Key handling"
  - "Strengthened public API regression test forbidding overrideByUserId and viewerState while verifying safe aiProvenance on dl-rd-001"
affects: [08-03, 08-04, 09-moderation]

tech-stack:
  added: []
  patterns:
    - "Consistent Cache-Control: private, no-store on all authenticated mutation success and error responses"
    - "SafeIdSchema slug validation (not UUID-only) paired with requireSession() and explicit PortErrorCode -> HTTP status mapping"
    - "Pre-adapter photoKey kind isolation ('photo') and ownerEntityId matching returning 400/403 before adapter mutation"

key-files:
  created:
    - src/app/api/issues/[id]/confirm/route.ts
    - src/app/api/issues/[id]/reopen/route.ts
    - src/app/api/issues/__tests__/issue-action-routes.test.ts
  modified:
    - src/app/api/public/__tests__/public-issues.test.ts

key-decisions:
  - "Reject empty or malformed JSON bodies with 400 INVALID_JSON on /reopen while defaulting empty body to {} on /confirm for ergonomic idempotent confirm requests."
  - "Validate optional photoKey format (400) and owner match (403) inside POST /api/issues/[id]/reopen before invoking the repository port."

patterns-established:
  - "Issue action route pattern: requireSession() -> SafeIdSchema -> strict Zod body parse -> ownership/security checks -> IssueRepository optional method guard -> private, no-store JSON response."

requirements-completed:
  - TIME-03
  - TIME-04

duration: ~2min
completed: 2026-12-25
---

# Phase 8 Plan 02: Confirm & Reopen API Routes Summary

**Authenticated `POST /api/issues/[id]/confirm` and `POST /api/issues/[id]/reopen` route handlers with ASVS L1 RBAC, `photoKey` owner isolation, optimistic locking, `Cache-Control: private, no-store`, and PII-free public API provenance checks**

## Performance

- **Duration:** ~2 min
- **Started:** 2026-12-25T10:06:38Z
- **Completed:** 2026-12-25T10:08:20Z
- **Tasks:** 2
- **Files modified:** 4

## Accomplishments
- Implemented `src/app/api/issues/[id]/confirm/route.ts` with mandatory `requireSession()` (`401`), `SafeIdSchema` slug validation (`400`), optional JSON body defaulting to `{}` (`action: 'confirm'`), `400 INVALID_JSON` on malformed JSON, `PortErrorCode` HTTP mapping (`400`/`403`/`404`/`409`/`500`), and `Cache-Control: private, no-store` on every success and error response.
- Implemented `src/app/api/issues/[id]/reopen/route.ts` with `requireSession()` (`401`), `SafeIdSchema` validation (`400`), required non-empty JSON body validated by `ReopenIssueRequestSchema` (`400`), pre-adapter `validateScopedStorageKey(photoKey, 'photo')` (`400`) + `extractOwnerFromStorageKey(photoKey) === sanitizeOwnerEntityId(session.userId)` (`403`), `PortErrorCode` mapping including `403` RBAC and `409` status/version conflicts, and `Cache-Control: private, no-store` on every response.
- Created `src/app/api/issues/__tests__/issue-action-routes.test.ts` (9 tests) mocking `@/lib/auth/session` against `buildDelhiNcrSeed().userProfiles` and asserting `401`/`400`/`403`/`404`/`409`/`200`, `Cache-Control: private, no-store`, delta-safe idempotent confirmation counts (`8 -> 9 -> 9 -> 8` and `8 -> 7 -> 8` with `evidenceCount: 3` unchanged), note-only reopen (`dl-sl-004`), duplicate reopen rejection (`409`), owner-scoped photo reopen (`dl-ln-004`, `evidenceCount: 3`), and zero `s3Key` leakage in `GET /api/public/issues/dl-ln-004`.
- Updated `src/app/api/public/__tests__/public-issues.test.ts` adding `overrideByUserId` and `viewerState` to `FORBIDDEN_KEYS` and asserting non-PII `aiProvenance` fields on `dl-rd-001`.

## Task Commits

Each task was committed atomically:

1. **Task 1: Implement POST /api/issues/[id]/confirm and POST /api/issues/[id]/reopen** - `44083aa` (`feat(08-02): add authenticated confirm and reopen issue API routes`)
2. **Task 2: Add route integration tests and verify public API non-PII provenance** - `f683a5f` (`test(08-02): add confirm/reopen route tests and public provenance PII checks`)

## Files Created/Modified
- `src/app/api/issues/[id]/confirm/route.ts` — Created authenticated confirm/unconfirm route handler.
- `src/app/api/issues/[id]/reopen/route.ts` — Created authenticated resolved-to-reopened route handler with `photoKey` kind and owner enforcement.
- `src/app/api/issues/__tests__/issue-action-routes.test.ts` — Created route integration test suite (9 tests).
- `src/app/api/public/__tests__/public-issues.test.ts` — Extended `FORBIDDEN_KEYS` (`overrideByUserId`, `viewerState`) and asserted `dl-rd-001` `aiProvenance` shape.

## Decisions Made
None - followed plan as specified.

## Deviations from Plan
None - plan executed exactly as written.

## Verification Results
- `npx vitest run src/app/api/issues/__tests__/issue-action-routes.test.ts src/app/api/public/__tests__/public-issues.test.ts` — 2 test files passed (2), 12 tests passed (12)
- `npm run typecheck && npm run lint` — passed (exit 0)

## Issues Encountered
None.

## User Setup Required
None - no external service configuration required.

## Next Phase Readiness
`POST /api/issues/[id]/confirm` and `POST /api/issues/[id]/reopen` are verified and ready for Wave 2 UI integration (`08-03`) and Wave 3 `/issues/[id]` page assembly (`08-04`).

## Self-Check: PASSED

---
*Phase: 08-evidence-timeline*
*Completed: 2026-12-25*
