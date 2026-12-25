---
phase: 08-evidence-timeline
plan: 01
subsystem: domain, api, database, testing
tags: [zod-v4, public-dto, ai-provenance, confirmations, reopen, optimistic-locking, drizzle, local-adapter]

requires:
  - phase: 03-authentication-and-database
    provides: "PII-stripped PublicIssueDTO, visibility='public' timeline filtering, issue_confirmations UNIQUE index, user_profiles"
  - phase: 06-ai-reporting-assistant
    provides: "validateScopedStorageKey, sanitizeOwnerEntityId, extractOwnerFromStorageKey, ai_inferences array factorsJson"
  - phase: 07-duplicate-detection
    provides: "recomputeMetricsFromRows(), delta-safe confirmCount, ai_auto_linked timeline events"
provides:
  - "Pure Zod v4 issue-timeline domain module (PublicAiProvenanceSchema, classifyTimelineBucket, isReopenedTimelineEvent, IssueViewerStateSchema, ConfirmIssue/ReopenIssue schemas, equal-timestamp tie-break sorting)"
  - "Backwards-compatible PublicIssueDTOSchema (version default 1) and PublicTimelineEventDTOSchema (optional aiProvenance, mediaType, publicAssetPath, evidenceKey)"
  - "IssueRepository optional port methods: getIssueViewerState, toggleIssueConfirmation, reopenResolvedIssue"
  - "Full local and Postgres adapter parity for ai_inferences joining/synthesis, delta-safe idempotent confirmations, and optimistic-locked RBAC reopen transitions"
affects: [08-02, 08-03, 08-04, 09-moderation]

tech-stack:
  added: []
  patterns:
    - "Non-PII PublicAiProvenanceSchema (.strict()) normalizing both seeded object factorsJson and Phase 6/7 string-array factorsJson while computing isHumanOverridden server-side without exposing overrideByUserId"
    - "Equal-timestamp timeline tie-break ordering report_submitted/evidence_added before synthetic ai_classified/ai_auto_linked nodes"
    - "Delta-safe confirmCount (+1 / -1 floor 0) preserving seeded counts without mutating evidenceCount"
    - "Transactional conditional UPDATE optimistic lock (workflow_status='resolved' AND version=expectedVersion) with user_profiles upsert for brand-new Cognito moderators"

key-files:
  created:
    - src/core/domain/issue-timeline.ts
    - src/core/domain/__tests__/issue-timeline.test.ts
    - src/core/adapters/local/__tests__/issue-timeline.test.ts
  modified:
    - src/core/domain/public-dto.ts
    - src/core/ports/index.ts
    - src/core/adapters/local/index.ts
    - src/core/adapters/postgres/index.ts
    - src/core/domain/__tests__/public-dto.test.ts

key-decisions:
  - "Synthesize unlinked seeded ai_inferences rows as public ai_classified (or ai_auto_linked for duplicate_match) timeline nodes ordered after equal-timestamp resident submission events."
  - "Upsert user_profiles inside both Postgres toggleIssueConfirmation and reopenResolvedIssue transactions so brand-new Cognito actors never violate FK constraints."
  - "Store reopen proof photoKey strictly in evidence_items.s3Key with publicAssetPath: null to keep private owner-scoped keys out of public DTOs."

patterns-established:
  - "SafeIdSchema slug lookup (publicKey OR UUID) across all Phase 8 IssueRepository methods."
  - "Optional IssueRepository methods preserve backwards compatibility with existing unit test mocks."

requirements-completed:
  - TIME-01
  - TIME-02
  - TIME-03
  - TIME-04

duration: ~5min
completed: 2026-12-25
---

# Phase 8 Plan 01: Evidence Timeline Domain & Adapter Parity Summary

**Strict non-PII `PublicAiProvenanceSchema`, timeline bucket/reopen domain contracts, optional `IssueRepository` mutations, and full local + Postgres parity for provenance hydration, delta-safe confirmations, and optimistic-locked issue reopening**

## Performance

- **Duration:** ~5 min
- **Started:** 2026-12-25T10:02:29Z
- **Completed:** 2026-12-25T10:06:10Z
- **Tasks:** 3
- **Files modified:** 8

## Accomplishments
- Created `src/core/domain/issue-timeline.ts` with pure Zod v4 `.strict()` schemas (`PublicAiProvenanceSchema`, `IssueViewerStateSchema`, `ConfirmIssueRequest/ResponseSchema`, `ReopenIssueRequest/ResponseSchema`) and deterministic helpers (`classifyTimelineBucket`, `isReopenedTimelineEvent`, `toPublicAiProvenance`, `compareTimelineEventsChronological`, `sortTimelineEvents`, `computeTimelineBucketCounts`, `createAnonymousViewerState`).
- Extended `src/core/domain/public-dto.ts` backwards-compatibly with `version` (default `1`) and optional `aiProvenance`, `mediaType`, `publicAssetPath`, and `evidenceKey` timeline event fields while keeping `.strict()` PII enforcement.
- Added optional `getIssueViewerState`, `toggleIssueConfirmation`, and `reopenResolvedIssue` methods to `IssueRepository` in `src/core/ports/index.ts`.
- Implemented full parity in both `src/core/adapters/local/index.ts` and `src/core/adapters/postgres/index.ts`:
  - `publicKey` or UUID lookup via `SafeIdSchema`.
  - Joined `ai_inferences` (without leaking `overrideByUserId`, `reportId`, or `outputJson`), enriched linked evidence media metadata, synthesized unlinked `ai_classified`/`ai_auto_linked` nodes, and ordered equal-timestamp events with resident submissions first.
  - Delta-safe `UNIQUE(user_id, canonical_issue_id)` confirmations (`onConflictDoNothing().returning()` in Postgres; existence check in local store) leaving `evidenceCount` untouched.
  - Authoritative `author | confirmer | moderator` reopen authorization, `resolved` status check, optimistic-lock `version` conditional `UPDATE`, `user_profiles` upsert for new Cognito actors, private `s3Key` storage with `publicAssetPath: null`, public `issue_reopened` timeline append, and `recomputeMetricsFromRows()`.
- Added unit and local adapter tests verifying bucket coverage, reopen detection, provenance normalization, strict PII rejection (`overrideByUserId`), `dl-rd-001` `8 -> 9 -> 8` / `8 -> 7 -> 8`, `dl-cp-004-merged`, `hr-rd-006`, and `dl-sl-004` / `dl-ln-004` reopen RBAC and photo privacy.

## Task Commits

Each task was committed atomically:

1. **Task 1: Create issue-timeline domain module and extend public-dto.ts compatibly** - `2d4a08b` (`feat(08-01): add issue-timeline domain contracts and extend public-dto`)
2. **Task 2: Extend IssueRepository port and implement local + Postgres parity** - `52db610` (`feat(08-01): add timeline provenance, confirm, and reopen adapter parity`)
3. **Task 3: Add unit & local adapter tests and verify zero regressions** - `2788ed4` (`test(08-01): add issue-timeline domain and local adapter test suites`)

## Files Created/Modified
- `src/core/domain/issue-timeline.ts` — Created Phase 8 pure domain contracts and helpers.
- `src/core/domain/public-dto.ts` — Added `version` (default `1`) and optional `aiProvenance`/`mediaType`/`publicAssetPath`/`evidenceKey`.
- `src/core/ports/index.ts` — Added optional `getIssueViewerState`, `toggleIssueConfirmation`, and `reopenResolvedIssue` on `IssueRepository`.
- `src/core/adapters/local/index.ts` — Implemented provenance joining/synthesis, viewer state, delta-safe confirm/unconfirm, and reopen lifecycle.
- `src/core/adapters/postgres/index.ts` — Implemented Postgres parity with `aiInferences` join, `onConflictDoNothing`, conditional `UPDATE` optimistic lock, and `userProfiles` upsert on confirm and reopen.
- `src/core/domain/__tests__/issue-timeline.test.ts` — Created domain unit tests (9 tests).
- `src/core/domain/__tests__/public-dto.test.ts` — Added `version`, `aiProvenance`, and `overrideByUserId` rejection assertions (6 tests total).
- `src/core/adapters/local/__tests__/issue-timeline.test.ts` — Created local adapter parity tests (5 tests).

## Decisions Made
None - followed plan and checker warnings as specified.

## Deviations from Plan
None - plan executed exactly as written (including all 6 checker warnings: Postgres `reopenResolvedIssue` `user_profiles` upsert, strictly non-PII `PublicAiProvenanceSchema`, equal-timestamp tie-break, delta-safe `confirmCount`, private reopen `photoKey` with `publicAssetPath: null`, and `SafeIdSchema` slug lookup).

## Verification Results
- `npm run typecheck` — passed (exit 0)
- `npm run typecheck:amplify` — passed (exit 0)
- `npm run lint` — passed (exit 0)
- `npx vitest run src/core/domain/__tests__/issue-timeline.test.ts src/core/domain/__tests__/public-dto.test.ts src/core/adapters/local/__tests__/issue-timeline.test.ts src/core/adapters/local/__tests__/report-submit.test.ts` — 4 test files passed, 22 tests passed
- `npm test` — **44 test files passed (44), 268 tests passed (268)**

## Issues Encountered
None.

## User Setup Required
None - no external service configuration required.

## Next Phase Readiness
Wave 2 plans (`08-02` authenticated confirm/reopen API routes and `08-03` Evidence Timeline UI & EN/HI dictionary) can proceed immediately in parallel against these validated contracts and adapter methods.

## Self-Check: PASSED

---
*Phase: 08-evidence-timeline*
*Completed: 2026-12-25*
