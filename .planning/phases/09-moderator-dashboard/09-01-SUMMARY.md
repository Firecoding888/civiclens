---
phase: 09-moderator-dashboard
plan: 01
subsystem: moderation
tags: [moderation, domain, bedrock, drizzle, postgres, zod, closing-photo, vitest]

requires:
  - phase: 08-evidence-timeline
    provides: "PublicAiProvenance, timeline bucket classification, confirm/reopen optimistic-locking idioms, and unlinked synthesis pattern"
  - phase: 07-duplicate-detection
    provides: "recomputeMetricsFromRows(), duplicate_candidates, and non-destructive Evidence Graph patterns"
  - phase: 06-ai-reporting-assistant
    provides: "ai-pipeline-core.ts ConverseCommand strict-tool + XML-escaping helpers and scoped storage key validators"
provides:
  - "Pure moderation domain contracts (src/core/domain/moderation.ts) with zero @/, server-only, next/, or @aws-sdk/* imports"
  - "Legacy-safe IssueMergeSnapshotSchema and normalizeMergeSnapshot() preserving dl-cp-002's 5 confirmations on unmerge"
  - "Extended ModerationRepository (9 methods) and AiPipelinePort.verifyClosingPhoto in src/core/ports/index.ts"
  - "Advisory closing-photo verification across ai-pipeline-core.ts, Bedrock adapter (ConverseCommand strict tool), and deterministic local SHA-256/magic-byte heuristic"
  - "closing_photo_check unlinked timeline synthesis guard in both local and Postgres issue repositories"
  - "Full transactional local & Postgres ModerationRepository parity with deterministic UUID lock ordering, guarded Drizzle inArray clauses, and zero evidence deletion"
  - "DATA_SOURCE=aws factory binding for createPostgresModerationRepository() in src/core/adapters/index.ts"
affects: [09-02, 09-03, 09-04, phase-10]

tech-stack:
  added: []
  patterns:
    - "Pure relative-import domain modules (B-01) so amplify/tsconfig.json compiles cleanly without Next path aliases"
    - "Deterministic UUID sort-order optimistic locking (CAS version bump) across two-issue merges in PostgreSQL"
    - "Guarded Drizzle inArray(...) clauses (if (ids.length > 0)) for legacy 5-key snapshot compatibility"
    - "Non-destructive AI overrides writing ONLY overrideByUserId + overrideNote on classify_issue / report_intake_extract"
    - "Advisory closing-photo checks stored with taskType='closing_photo_check' and excluded from unlinked ai_classified timeline synthesis"

key-files:
  created:
    - src/core/domain/moderation.ts
    - src/core/domain/__tests__/moderation.test.ts
    - src/core/adapters/local/__tests__/moderation.test.ts
    - tests/ai/closing-photo.test.ts
  modified:
    - src/core/domain/issue-timeline.ts
    - src/core/ports/index.ts
    - src/lib/aws/ai-pipeline-core.ts
    - src/core/adapters/bedrock/index.ts
    - src/core/adapters/local/ai-pipeline.ts
    - src/core/adapters/local/index.ts
    - src/core/adapters/postgres/index.ts
    - src/core/adapters/index.ts

key-decisions:
  - "Kept src/core/domain/moderation.ts strictly limited to relative imports (./types, ./report-intake) and duplicated the small PublicAiProvenance/PublicAssetPath Zod shapes inline so amplify/tsconfig.json remains green (B-01)."
  - "Kept src/lib/aws/ai-pipeline-core.ts free of node: imports by computing SHA-256 recycle equality in bedrock/index.ts and local/ai-pipeline.ts and passing isExactDuplicate into verifyClosingPhotoWithClients."
  - "selectOverrideTargetInference returns null if only excluded taskTypes (closing_photo_check, duplicate_match) exist so AI overrides never mutate closing-photo or duplicate-match records."
  - "Zero edits to amplify/backend.ts or amplify/functions/ai-pipeline/resource.ts (reused Phase 2 IAM permissions)."

patterns-established:
  - "Legacy merge snapshot normalization: normalizeMergeSnapshot defaults confirmCountDelta=0, previousSourceOpen311Status=syncOpen311Status(previousSourceStatus), and empty ID arrays."
  - "closingPhotoInferenceId validation: verify inference row belongs to the target canonicalIssueId and has taskType='closing_photo_check' before linking on issue_resolved.payloadJson.aiInferenceId."

requirements-completed: [MOD-01, MOD-02, MOD-03, MOD-04]

duration: 7min
completed: 2026-12-25
---

# Phase 9 Plan 01: Moderation Domain, AI Closing-Photo Checks & Transactional Repositories Summary

**Pure moderation domain contracts, advisory Bedrock/local closing-photo verification, closing_photo_check synthesis guard, and full transactional local + PostgreSQL ModerationRepository parity with zero evidence deletion.**

## Performance

- **Duration:** ~7 min
- **Completed:** 2026-12-25
- **Tasks:** 4/4
- **Files modified:** 12 (4 created, 8 modified)

## Accomplishments
- Authored pure `src/core/domain/moderation.ts` with Zod v4 `.strict()` request/response schemas, legacy-safe `IssueMergeSnapshotSchema` + `normalizeMergeSnapshot()`, `syncOpen311Status()`, workflow transition guards, XML-escaped closing-photo prompt builder, `$schema`-stripped Bedrock tool JSON schema builder, and `selectOverrideTargetInference()`.
- Extended `src/core/domain/issue-timeline.ts` (explicitly documenting/classifying all Phase 9 accountability & AI event types) and `src/core/ports/index.ts` (9-method `ModerationRepository` + `AiPipelinePort.verifyClosingPhoto`).
- Implemented advisory closing-photo verification in `src/lib/aws/ai-pipeline-core.ts` (`buildConverseClosingPhotoInput`, `parseConverseClosingPhotoResponse`, `verifyClosingPhotoWithClients`), `src/core/adapters/bedrock/index.ts` (calling `parseAppEnv()` explicitly + SHA-256 recycle check), and `src/core/adapters/local/ai-pipeline.ts` (`evaluateClosingPhotoLocalHeuristic` checking SHA-256 equality, magic bytes, tiny byte threshold, and filename cues).
- Added `closing_photo_check` skip guard to unlinked timeline synthesis in both `src/core/adapters/local/index.ts` and `src/core/adapters/postgres/index.ts`.
- Implemented full transactional parity across `createLocalModerationRepository()` and `createPostgresModerationRepository()` (deterministic UUID sort-order CAS locking on merge, guarded `inArray` calls, `closingPhotoInferenceId` ownership/taskType validation, `resolutionNote` vs `statusNotes` separation, non-destructive `overrideIssueAi`, and zero deletes on `reports`/`evidence_items`/`canonical_issues`/`ai_inferences`), and wired `DATA_SOURCE=aws` in `src/core/adapters/index.ts`.
- Added 3 Vitest suites covering domain invariants, isolated local transactional round-trips (including seeded `dl-cp-004-merged → dl-cp-002` unmerge keeping 5 confirmations), and Bedrock/local closing-photo checks.

## Task Commits

1. **Task 1: Pure moderation domain, timeline buckets & ports** - `4e51566` (feat)
2. **Task 2: Closing-photo verification in AI core, Bedrock & local heuristic** - `5a88985` (feat)
3. **Task 3: Local & Postgres ModerationRepository parity & synthesis guard** - `2bf144e` (feat)
4. **Task 4: Moderation domain, local repository & closing-photo unit tests** - `7861b87` (test)

## Files Created/Modified
- `src/core/domain/moderation.ts` (created) — pure moderation domain contracts, legacy snapshot normalizer, transition validator, closing-photo prompt/schema builders, override target selector
- `src/core/domain/issue-timeline.ts` (modified) — explicit Phase 9 event classification in `classifyTimelineBucket()`
- `src/core/ports/index.ts` (modified) — extended `ModerationRepository` (9 methods) and `AiPipelinePort.verifyClosingPhoto`
- `src/lib/aws/ai-pipeline-core.ts` (modified) — `buildConverseClosingPhotoInput`, `parseConverseClosingPhotoResponse`, `verifyClosingPhotoWithClients`
- `src/core/adapters/bedrock/index.ts` (modified) — `verifyClosingPhoto` with `parseAppEnv()`, `ConverseCommand`, and SHA-256 recycle check
- `src/core/adapters/local/ai-pipeline.ts` (modified) — `evaluateClosingPhotoLocalHeuristic` and `verifyClosingPhoto`
- `src/core/adapters/local/index.ts` (modified) — `closing_photo_check` synthesis guard + full 9-method `createLocalModerationRepository()`
- `src/core/adapters/postgres/index.ts` (modified) — `closing_photo_check` synthesis guard + full transactional `createPostgresModerationRepository()`
- `src/core/adapters/index.ts` (modified) — bound `createPostgresModerationRepository()` when `DATA_SOURCE=aws`
- `src/core/domain/__tests__/moderation.test.ts` (created) — 7 unit tests
- `src/core/adapters/local/__tests__/moderation.test.ts` (created) — 6 isolated transactional tests
- `tests/ai/closing-photo.test.ts` (created) — 4 Bedrock core + local heuristic tests

## Verification Output
- `npm run typecheck`: exited 0
- `npm run typecheck:amplify`: exited 0
- `npm run lint`: exited 0
- `npm test`: **49 passed (49), 302 passed (302)** in 3.84s
- `git diff --name-only amplify/`: empty (zero Amplify IAM/resource edits)
- `src/lib/aws/ai-pipeline-core.ts` import check: zero `server-only`, `@/`, `next/`, or `node:` imports
- `src/core/adapters/postgres/index.ts` delete check: only `.delete(issueConfirmations)` guarded by `transferredConfirmUserIds.length > 0`

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] Fixed `saveLocalStore(store)` argument and local `SeedEvidenceItem` field types**
- **Found during:** Task 3 typecheck verification
- **Issue:** `saveLocalStore` requires `store` as its first parameter, and `SeedEvidenceItem` expects non-null `reportId: string` and `embedding: number[]` (matching `reopenResolvedIssue`).
- **Fix:** Updated all 7 calls to `saveLocalStore(store)` and used `reportId: \`close-${rawEvidenceUuid.slice(0, 8)}\`` and `embedding: []`.
- **Files modified:** `src/core/adapters/local/index.ts`
- **Committed in:** `2bf144e`

**2. [Rule 1 - Bug] Re-read persisted store in AI override unit test**
- **Found during:** Task 4 test execution
- **Issue:** `getLocalStore()` reads fresh JSON from disk on each invocation, so asserting on the pre-mutation `origInf` object read stale `overrideByUserId: null`.
- **Fix:** Re-read `getLocalStore()` after `overrideIssueAi()` and asserted `outputJson`/`factorsJson` unchanged and `overrideByUserId` persisted.
- **Files modified:** `src/core/adapters/local/__tests__/moderation.test.ts`
- **Committed in:** `7861b87`

---

**Total deviations:** 2 auto-fixed (2 Rule 1 bugs)
**Impact on plan:** Zero scope creep; both fixes caught immediately by `tsc` and `vitest`.

## Issues Encountered
None.

## User Setup Required
None - no external service configuration required.

## Next Phase Readiness
Wave 2 plans (`09-02` role-gated `/api/moderator/*` route handlers and `09-03` modular `/moderator` UI workspace) can execute cleanly in parallel against the locked domain contracts, ports, and dual repositories.

## Self-Check: PASSED
- All 4 task commits (`4e51566`, `5a88985`, `2bf144e`, `7861b87`) exist on `main`.
- All 12 target files verified by `typecheck`, `typecheck:amplify`, `lint`, and `vitest` (49/49 files, 302/302 tests).
- `amplify/` untouched; no `STATE.md`/`ROADMAP.md` edits made.
