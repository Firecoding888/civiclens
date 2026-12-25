---
phase: 10-testing-and-deployment
plan: 01
subsystem: testing
tags: [vitest, contract-parity, zod, moderation, error-handling, pii-stripping]

# Dependency graph
requires:
  - phase: 09-moderator-dashboard
    provides: MergeIssueDialog, SplitIssueDialog, UnmergeDialog, ModerationRepository, and ModeratorDashboardClient tests
provides:
  - Consistent payload.message -> payload.error -> errorFallback handling in MergeIssueDialog with regression test (D-07)
  - Offline local-vs-mocked-postgres adapter contract parity test suite covering Open311 mapping, strict PublicIssueDTO PII stripping, PortErrorCode parity, merge/unmerge/split reversibility, and 3-band duplicate routing (D-06)
affects: [phase-10-verification, testing, moderation-security]

# Tech tracking
tech-stack:
  added: []
  patterns:
    - Offline Drizzle DB stubbing via vi.mock('@/db') with chainable thenable query queues and zero live DB/AWS env vars
    - Isolated per-suite local JSON store via mkdtempSync + CIVICLENS_LOCAL_STORE_PATH + saveLocalStore

key-files:
  created:
    - tests/parity/adapter-contract-parity.test.ts
  modified:
    - src/components/moderator/MergeIssueDialog.tsx
    - src/components/moderator/__tests__/ModeratorDashboardClient.test.tsx

key-decisions:
  - "Preserved strict parallel-isolation scope (only MergeIssueDialog.tsx, ModeratorDashboardClient.test.tsx, tests/parity/adapter-contract-parity.test.ts, and 10-01-SUMMARY.md touched); did not modify local/postgres adapter source files."
  - "Tested genuine adapter-level FORBIDDEN parity on IssueRepository.reopenResolvedIssue (non-author/non-confirmer/non-moderator and foreign photoKey) and ReportRepository.unlinkAutoLinkedReport (non-author), and documented that ModerationRepository relies on /api/moderator/** route-layer RBAC rather than adapter-level actorRole checks."

patterns-established:
  - "All three moderation mutation dialogs (MergeIssueDialog, SplitIssueDialog, UnmergeDialog) prefer non-empty trimmed payload.message over payload.error for non-409 responses."
  - "Contract parity suites run offline under // @vitest-environment node with DATABASE_URL and AURORA_* cleared."

requirements-completed:
  - TEST-01
  - TEST-02

# Metrics
duration: 4min
completed: 2026-12-25
---

# Phase 10 Plan 01: Moderation Dialog Parity & Offline Adapter Contract Suite Summary

**Aligned MergeIssueDialog non-409 error parsing with Split/Unmerge dialogs (`payload.message` before `payload.error`) plus regression test, and shipped an offline local-vs-mocked-postgres contract parity suite passing 15/15 targeted tests with zero TypeScript or ESLint errors.**

## Performance

- **Duration:** ~4 min
- **Started:** 2026-12-25T14:40:32Z
- **Completed:** 2026-12-25T14:44:20Z
- **Tasks:** 2
- **Files modified:** 3 (2 modified, 1 created)

## Accomplishments
- Updated `src/components/moderator/MergeIssueDialog.tsx` so non-409 `!response.ok` responses display trimmed non-empty `payload.message` before falling back to `payload.error` and finally `t.moderator.mergeDialog.errorFallback`, matching `SplitIssueDialog.tsx` and `UnmergeDialog.tsx` (`D-07`).
- Added a regression test in `src/components/moderator/__tests__/ModeratorDashboardClient.test.tsx` asserting HTTP `422` `{ error: 'CONFLICT_OR_ERROR_CODE', message: 'Human readable merge error detail.' }` renders the human-readable message and not the raw error code.
- Created `tests/parity/adapter-contract-parity.test.ts` (`D-06`) executing completely offline with `vi.mock('@/db', ...)` and isolated `CIVICLENS_LOCAL_STORE_PATH`, verifying:
  - Open311 `open`/`closed` mapping (`syncOpen311Status`) and locked transitions out of `merged` (`canTransitionWorkflowStatus`, `ALLOWED_STAGE_TRANSITIONS.merged`).
  - Strict `PublicIssueDTOSchema` parsing and PII stripping (`email`, `cognitoSub`, `reporterId`, `@example.com`, and `visibility: 'internal'` timeline events excluded) across both `local` and mocked `postgres` in EN & HI (`'Verified Resident'` / `'सत्यापित निवासी'`).
  - Identical `PortErrorCode` parity (`VALIDATION_ERROR`, `NOT_FOUND`, `CONFLICT`, `FORBIDDEN`) across `ReportRepository.submitReport`, `ModerationRepository` (`mergeIssues`, `unmergeIssues`, `splitIssue`, `performIssueAction`), `IssueRepository.reopenResolvedIssue`, and `ReportRepository.unlinkAutoLinkedReport`.
  - Transactional `mergeIssues` → `unmergeIssues` restoration parity (exact `evidenceCount`, workflow status, and Open311 status) and `splitIssue` evidence conservation on the isolated `local` store, plus deterministic 3-band duplicate routing (`auto_link`, `confirm_prompt`, `new_issue`).

## Task Commits

Each task was committed atomically:

1. **Task 1: Align MergeIssueDialog non-409 error parsing with Split/Unmerge dialogs and add regression test (D-07)** - `8b5b080` (fix)
2. **Task 2: Author offline local-vs-mocked-postgres adapter contract parity suite (D-06, TEST-01, TEST-02)** - `6e1f789` (test)

## Files Created/Modified
- `src/components/moderator/MergeIssueDialog.tsx` — Prefer trimmed `payload.message` over `payload.error` for non-409 failures before falling back to localized `errorFallback`.
- `src/components/moderator/__tests__/ModeratorDashboardClient.test.tsx` — Added `MergeIssueDialog` non-409 `payload.message` regression test (8/8 tests passing).
- `tests/parity/adapter-contract-parity.test.ts` — Created offline local-vs-mocked-postgres contract parity suite (7/7 tests passing).

## Decisions Made
- Respected strict parallel-isolation boundaries (sibling Plan `10-02` runs concurrently): did not modify `src/core/adapters/local/index.ts` or `src/core/adapters/postgres/index.ts`.
- Used exact domain enum literals (`auto_link`, `confirm_prompt`, `new_issue`) from `src/core/domain/duplicate-detection.ts` rather than approximate prose strings (`prompt`/`create_new`).
- Used `saveLocalStore(store)` in the isolated temp store to flip `hideNamePublicly: true` and insert an `internal` timeline event so both `local` and mocked `postgres` exercise identical masking and internal-visibility filtering.

## Deviations from Plan

### Findings & Scope Deviations (Honest Reporting — No Adapter Files Touched)

1. **`ModerationRepository` lacks adapter-level `actorRole !== 'moderators'` → `FORBIDDEN` guards (Threat `T-10-01b`):**
   - **Found during:** Task 2 (`tests/parity/adapter-contract-parity.test.ts`)
   - **Actual codebase state:** Neither `src/core/adapters/local/index.ts` nor `src/core/adapters/postgres/index.ts` checks `input.actorRole !== 'moderators'` inside `mergeIssues`, `unmergeIssues`, `splitIssue`, `dismissDuplicateCandidate`, `performIssueAction`, or `overrideIssueAi`. Authorization is currently enforced in the API route handlers (`/api/moderator/**`, which verify session group membership and pass `actorRole: 'moderators'`).
   - **Action taken:** Left both adapter files untouched per parallel-isolation rules (no fake passes!). Verified genuine adapter-level `FORBIDDEN` parity on `IssueRepository.reopenResolvedIssue` (non-author/non-confirmer/non-moderator `'analysts'` and foreign `photoKey`) and `ReportRepository.unlinkAutoLinkedReport` (non-author). Recommend a small follow-up hardening commit if adapter-level defense-in-depth `actorRole` checks are desired on `ModerationRepository`.

2. **`performIssueAction` validation ordering differs between `local` and `postgres`:**
   - `local/index.ts` checks issue existence (`NOT_FOUND`) before validating `reject` note length (`VALIDATION_ERROR`), whereas `postgres/index.ts` validates `reject` note length (`VALIDATION_ERROR`) before querying the issue (`NOT_FOUND`). On an existing issue row, both return `VALIDATION_ERROR`; on a missing issue row with a valid note, both return `NOT_FOUND`. Tested both matching cases in the parity suite.

3. **Minor test-fixture adjustments:**
   - `seededQueue` has no `.active` field; `ModeratorDashboardClient.test.tsx` selects two distinct eligible issues from `[...seededQueue.needsVerification, ...seededQueue.reopened, ...seededQueue.highSeverity]`.
   - `tests/parity/adapter-contract-parity.test.ts` used `pair!.id` (correct field on `ModeratorDuplicatePair`), `payloadJson: {}` (matching `SeedTimelineEvent`), and an explicit `StubDb` interface for `tsc --noEmit`.

**Total deviations:** 0 unplanned production edits; 2 genuine adapter contract findings documented transparently for follow-up.

## Verification Output

```text
npx vitest run src/components/moderator/__tests__/ModeratorDashboardClient.test.tsx tests/parity/adapter-contract-parity.test.ts
  Test Files  2 passed (2)
       Tests  15 passed (15)
         - tests/parity/adapter-contract-parity.test.ts (7 tests)
         - src/components/moderator/__tests__/ModeratorDashboardClient.test.tsx (8 tests)

npm run typecheck  -> tsc --noEmit (exit 0, 0 errors)
npm run lint       -> eslint (exit 0, 0 errors, 0 warnings)
```

## Issues Encountered
- Initial parity run caught that `getLocalStore()` returns a snapshot copy; persisting mutated test fixture state via `saveLocalStore(store)` inside the isolated `mkdtempSync` path resolved it cleanly.
- Initial `tsc --noEmit` flagged self-referential `mockStubDb`, `payloadJson: null`, and `pair!.candidateId`; fixed with an explicit `StubDb` type, `payloadJson: {}`, and `pair!.id`.

## User Setup Required
None - all checks run offline with zero AWS or PostgreSQL credentials.

## Next Phase Readiness
- Plan `10-01` deliverables are verified and committed cleanly on `main`.
- Follow-up note for verification/orchestrator: decide whether to add defense-in-depth `if (input.actorRole !== 'moderators') return FORBIDDEN` guards directly inside `ModerationRepository` adapters (and align `performIssueAction` validation order) in a small hardening commit before final milestone closeout.

## Self-Check: PASSED

- Verified `src/components/moderator/MergeIssueDialog.tsx` checks `payload.message` before `payload.error` (commit `8b5b080`).
- Verified `src/components/moderator/__tests__/ModeratorDashboardClient.test.tsx` tests `MergeIssueDialog` non-409 `payload.message` rendering (8/8 passed, commit `8b5b080`).
- Verified `tests/parity/adapter-contract-parity.test.ts` runs completely offline with `vi.mock('@/db', ...)` and isolated `CIVICLENS_LOCAL_STORE_PATH` (7/7 passed, commit `6e1f789`).
- Verified `npm run typecheck` and `npm run lint` exit 0.
- Verified parallel-isolation respected (no edits to `upload-store.ts`, `cognito-server.ts`, `amplify.yml`, `.env.example`, `tests/infra/amplify-yml.test.ts`, `STATE.md`, `ROADMAP.md`, or adapter source files).

---
*Phase: 10-testing-and-deployment*
*Completed: 2026-12-25*
