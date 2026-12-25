---
phase: 07-duplicate-detection
plan: 01
subsystem: domain
tags: [duplicate-detection, embeddings, hybrid-scoring, zod, metrics, delhi-ncr-seed, vitest]

requires:
  - phase: 03-authentication-and-database
    provides: Canonical issue, evidence, duplicate_candidates, and embedding_model schema contracts
  - phase: 06-ai-reporting-assistant
    provides: Report intake Zod v4 schemas, local-seeded-classifier-v1 provenance, and report submit seam
provides:
  - Pure relative-import duplicate detection domain (`src/core/domain/duplicate-detection.ts`) with category-tuned radii (`D-01`), hybrid weighted scoring (`D-02`), borderline `0.45` floor (`D-03`), safe 3-band routing (`D-04`, `D-06`), `embedding_model` renormalization guard (`D-10`), `local-seeded-v1` semantic embeddings (`D-11`), and strict Zod v4 duplicate DTOs
  - Shared pure canonical metric rollup helpers `recomputeCanonicalMetrics()` and `recomputeMetricsFromRows()` (`src/core/domain/metrics.ts`, `D-12`) with relative `./types` import
  - Extended `PortErrorCode` union (`'FORBIDDEN'`, `'CONFLICT'`) in `src/core/domain/types.ts`
  - Extended `SubmitReportRequestSchema` (`.superRefine` requiring `targetCanonicalIssueId` when `duplicateDecision === 'attach_existing'`) and `SubmitReportResultSchema` (nullable `aiInferenceId` + duplicate fields) in `src/core/domain/report-intake.ts`
  - Backward-compatible `inputType` parameter on `buildEmbeddingPayload()` in `src/lib/aws/health-probe-core.ts` (`D-09`)
  - Aligned `src/core/seed/delhi-ncr.ts` using `recomputeCanonicalMetrics()` and semantic `local-seeded-v1` embeddings
  - Unit tests (`src/core/domain/__tests__/duplicate-detection.test.ts`) and labeled EN/HI/Hinglish Delhi NCR evaluation fixture (`tests/ai/duplicate-eval.test.ts`)
affects: [07-02, 07-03, 07-04, 08-accountability-timeline, 09-moderation-triage]

tech-stack:
  added: []
  patterns:
    - "Pure relative-import domain modules (zero `@/`, `server-only`, or `node:*`) for `amplify/tsconfig.json` compatibility"
    - "Blended EN/HI/Hinglish canonicalized feature hashing (`0.85`) + moderate topic anchor (`0.35`) unit-norm 1024-dim embeddings (`local-seeded-v1`)"
    - "Non-vector weight renormalization `(0.30*geo + 0.15*cat + 0.10*temp)/0.55` clamped `<= 0.85` when embedding model mismatches"
    - "`z.input<typeof SubmitReportRequestSchema>` so Zod `.default('auto_check')` preserves backward-compatible optionality for direct TS callers"

key-files:
  created:
    - src/core/domain/duplicate-detection.ts
    - src/core/domain/__tests__/duplicate-detection.test.ts
    - tests/ai/duplicate-eval.test.ts
  modified:
    - src/core/domain/types.ts
    - src/core/domain/metrics.ts
    - src/core/domain/report-intake.ts
    - src/core/seed/delhi-ncr.ts
    - src/lib/aws/health-probe-core.ts

key-decisions:
  - "L2-normalize feature-hash vector and topic-anchor vector separately before blending `0.85 * featureUnit + 0.35 * topicUnit` so unrelated same-category issues drop to cosine ~0.14 instead of the old topic-only ~0.93 false auto-link trap."
  - "Export `SubmitReportRequest` via `z.input<typeof SubmitReportRequestSchema>` so runtime parsing still defaults `duplicateDecision` to `'auto_check'` while existing TS callers remain type-compatible without premature changes in 07-01."
  - "Update `med-hinglish-rohini-42m` eval fixture case to `58m` (`med-hinglish-rohini-58m`) because `42m` sits inside `water_leakage`'s `50m` tight radius and genuinely scored `0.8921` (`auto_link`), whereas `58m` validates `confirm_prompt` downgrade outside the tight radius."

patterns-established:
  - "All duplicate DTOs use Zod v4 `.strict()` with zero PII fields and `/seed-evidence/*.svg`-only preview asset regex."
  - "Canonical metrics always accept explicit `confirmCount` rather than `COUNT(*)` over `issue_confirmations` to prevent seed drift."

requirements-completed:
  - DEDUP-01
  - DEDUP-02
  - DEDUP-04

duration: 3min
completed: 2026-12-25
---

# Phase 7 Plan 01: Domain Math, Metrics Helper, Seed Alignment & Eval Fixture Summary

**Pure relative-import duplicate detection domain (`CATEGORY_RADII`, hybrid `0.30/0.45/0.15/0.10` scoring with `0.45` borderline floor and `D-10` non-vector renormalization cap), shared `recomputeCanonicalMetrics()` rollup helper, EN/HI/Hinglish semantic `local-seeded-v1` embeddings eliminating the old topic-only false auto-link trap, aligned Delhi NCR seed, and 12-case evaluation fixture passing with `falseAutoLinks === 0`.**

## Performance

- **Duration:** ~3 min
- **Started:** 2026-12-25T09:10:03Z
- **Completed:** 2026-12-25T09:13:02Z
- **Tasks:** 3
- **Files modified:** 8 (3 created, 5 modified)

## Accomplishments
- Created `src/core/domain/duplicate-detection.ts` with zero `@/`, `server-only`, or `node:*` imports covering `D-01`–`D-04`, `D-06`, `D-10`, `D-11`, Haversine distance, clamped cosine similarity, temporal decay, strict Zod v4 duplicate DTOs, and EN/HI/Hinglish canonicalized feature-hashing embeddings (`local-seeded-v1`).
- Extended `src/core/domain/types.ts` with `'FORBIDDEN' | 'CONFLICT'`, updated `src/core/domain/metrics.ts` to use relative `./types` and export `recomputeCanonicalMetrics()` + `recomputeMetricsFromRows()` (`D-12`), extended `src/core/domain/report-intake.ts` with duplicate request/result fields and `.superRefine`, and added backward-compatible `inputType` support to `buildEmbeddingPayload()` in `src/lib/aws/health-probe-core.ts` (`D-09`).
- Aligned `src/core/seed/delhi-ncr.ts` to reuse `recomputeCanonicalMetrics()` and `createSemanticEmbedding()` while preserving all 22 canonical issues, 54 evidence items, 6 hubs, verbatim EN/HI/Hinglish snippets, merged cluster, borderline pair, reopened story, and internal timeline event.
- Verified calibration via `src/core/domain/__tests__/duplicate-detection.test.ts` (13 tests) and `tests/ai/duplicate-eval.test.ts` (12 labeled EN/HI/Hinglish Delhi NCR pairs: `trueAutoLinks === 3`, `falseAutoLinks === 0`, unrelated same-category `20m` pothole reduced from old `0.8935` false auto-link to cosine `0.139` / score `0.5752`).

## Task Commits

Each task was committed atomically:

1. **Task 1: Extend domain error codes, shared recomputeCanonicalMetrics, and pure duplicate-detection module** - `4d03232` (feat)
2. **Task 2: Align Delhi NCR deterministic seed with semantic embeddings and shared metrics helper** - `dee32b3` (feat)
3. **Task 3: Add unit tests and labeled EN/HI/Hinglish Delhi NCR duplicate evaluation fixture** - `7266f98` (test)

## Files Created/Modified
- `src/core/domain/types.ts` - Added `'FORBIDDEN'` and `'CONFLICT'` to `PortErrorCode`.
- `src/core/domain/metrics.ts` - Switched import to `./types`; added `recomputeCanonicalMetrics()` and `recomputeMetricsFromRows()`.
- `src/core/domain/duplicate-detection.ts` - Created pure relative-import duplicate detection math, radii, hybrid scorer, 3-band router, `createSemanticEmbedding`, and strict Zod v4 DTOs.
- `src/core/domain/report-intake.ts` - Added `duplicateDecision`, `targetCanonicalIssueId`, `rejectedCandidateIds` with `.superRefine`, nullable `aiInferenceId`, and duplicate result fields; exported `SubmitReportRequest` via `z.input`.
- `src/lib/aws/health-probe-core.ts` - Added optional `inputType: 'search_document' | 'search_query' = 'search_query'` parameter to `buildEmbeddingPayload()`.
- `src/core/seed/delhi-ncr.ts` - Replaced private `computeScores()` and topic-only embeddings with `recomputeCanonicalMetrics()` and `createSemanticEmbedding()`.
- `src/core/domain/__tests__/duplicate-detection.test.ts` - Added 13 unit tests covering radii, distance, cosine, temporal decay, `D-10` renormalization, `D-04` gates, metrics parity, `buildEmbeddingPayload`, and Zod `.strict()` validation.
- `tests/ai/duplicate-eval.test.ts` - Added 12-case labeled EN/HI/Hinglish Delhi NCR evaluation fixture.

## Eval Calibration Metrics
| Case | Eligible | Distance | Cosine | Combined | Tier | Borderline | Downgraded |
|------|----------|----------|--------|----------|------|------------|------------|
| `tp-en-rajiv-12m` | `true` | `12.0 m` | `0.900` | `0.9377` | `auto_link` | `false` | `false` |
| `tp-hi-rajiv-16m` | `true` | `16.0 m` | `0.854` | `0.9077` | `auto_link` | `false` | `false` |
| `tp-hi-lajpat-14m` | `true` | `14.0 m` | `1.000` | `0.9843` | `auto_link` | `false` | `false` |
| `med-en-rajiv-48m` | `true` | `48.0 m` | `0.844` | `0.7904` | `confirm_prompt` | `false` | `false` |
| `med-hinglish-rohini-58m` | `true` | `58.0 m` | `0.942` | — | `confirm_prompt` | `false` | `true` |
| `seed-rohini-dl-rh-004-vs-dl-wl-003` | `true` | `59.1 m` | `0.169` | `0.4899` | `new_issue` | `true` | `false` |
| `resolved-downgrade-dl-sl-004` | `true` | `8.0 m` | `1.000` | `0.9854` | `confirm_prompt` | `false` | `true` |
| `borderline-pothole-68m` | `true` | `68.0 m` | `0.626` | `0.5967` | `new_issue` | `true` | `false` |
| `hn-same-cat-unrelated-20m` | `true` | `20.0 m` | `0.139` | `0.5752` | `new_issue` | `true` | `false` |
| `hn-diff-cat-10m` | `true` | `10.0 m` | `0.151` | `0.4585` | `new_issue` | `true` | `false` |
| `hn-same-cat-300m-excluded` | excluded | `300.0 m` | — | — | `new_issue` | `false` | `false` |
| `hn-merged-excluded` | `false` | — | — | — | `new_issue` | `false` | `false` |

## Verification Results
- `npm run typecheck` — passed (0 errors)
- `npm run typecheck:amplify` — passed (0 errors)
- `npm run lint` — passed (0 errors, 0 warnings)
- `npm test` — passed (**39/39 test files, 223/223 tests**)

## Decisions Made
None beyond those documented in `key-decisions`.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] Zod v4 `.default()` output type broke direct `SubmitReportRequest` callers**
- **Found during:** Task 1 (`npm run typecheck`)
- **Issue:** Adding `duplicateDecision: DuplicateDecisionSchema.default('auto_check')` made `z.infer<typeof SubmitReportRequestSchema>` require `duplicateDecision` in `src/core/adapters/local/index.ts` and `src/core/adapters/local/__tests__/report-submit.test.ts`.
- **Fix:** Switched `export type SubmitReportRequest = z.input<typeof SubmitReportRequestSchema>;` so runtime `.parse()` still defaults to `'auto_check'` while existing TS callers remain type-compatible.
- **Files modified:** `src/core/domain/report-intake.ts`
- **Verification:** `npm run typecheck && npm run typecheck:amplify` passed with 0 errors.
- **Committed in:** `4d03232`

**2. [Rule 1 - Bug] Eval case `med-hinglish-rohini-42m` sat inside `water_leakage` tight radius (`50m`)**
- **Found during:** Task 3 (`tests/ai/duplicate-eval.test.ts`)
- **Issue:** A near-identical Hinglish water leak report at `42m` scored `0.8921` and passed the `water_leakage` `50m` tight radius gate, triggering an expected `auto_link` while the fixture had labeled it `medium_prompt`.
- **Fix:** Moved that fixture case to `58m` (`med-hinglish-rohini-58m`, outside `50m` tight radius) to test true `confirm_prompt` routing without weakening any assertion.
- **Files modified:** `tests/ai/duplicate-eval.test.ts`
- **Verification:** `npm test` passed all 39 files / 223 tests with `falseAutoLinks === 0` and `trueAutoLinks === 3`.
- **Committed in:** `7266f98`

---

**Total deviations:** 2 auto-fixed (2 Rule 1 bugs)
**Impact on plan:** Both fixes ensured type compatibility and accurate eval fixture labeling with zero scope creep.

## Issues Encountered
None.

## User Setup Required
None - no external service configuration required.

## Next Phase Readiness
- Ready for Plan `07-02` (Ports & Bedrock/Local embedding adapters) and `07-03` (local/Postgres repositories + API routes).
- Note for `07-03`: Update `src/core/adapters/local/__tests__/report-submit.test.ts:78` from `'pending-phase-7'` to `SEED_EMBEDDING_MODEL` when wiring live duplicate checks into `submitReport`.

## Self-Check: PASSED
- `src/core/domain/duplicate-detection.ts` — exists, zero `@/`, `server-only`, or `node:` imports
- `src/core/domain/metrics.ts` — exists, imports `./types`, exports `recomputeCanonicalMetrics` and `recomputeMetricsFromRows`
- `src/core/seed/delhi-ncr.ts` — zero `server-only`, uses `recomputeCanonicalMetrics` and `createSemanticEmbedding`
- `src/core/domain/__tests__/duplicate-detection.test.ts` — exists, 13/13 passed
- `tests/ai/duplicate-eval.test.ts` — exists, passed (`falseAutoLinks === 0`, `trueAutoLinks === 3`)
- Commits `4d03232`, `dee32b3`, `7266f98` verified on `main`
- Full verification (`typecheck`, `typecheck:amplify`, `lint`, `npm test`) passed (39/39 files, 223/223 tests)

---
*Phase: 07-duplicate-detection*
*Completed: 2026-12-25*
