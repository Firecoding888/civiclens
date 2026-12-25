---
phase: 06-ai-reporting-assistant
plan: 02
subsystem: ai-pipeline-adapters
tags: [aws-bedrock, aws-transcribe, aws-lambda, s3, drizzle-postgres, local-adapter, zod-v4]

# Dependency graph
requires:
  - phase: 02-aws-infrastructure
    provides: Least-privilege Amplify Gen 2 IAM policies (s3:GetObject, bedrock:InvokeModel), Aurora Data API, health-probe-core helpers
  - phase: 06-ai-reporting-assistant
    provides: Pure Zod v4 .strict() report-intake contracts, magic-byte sniffing, kind-isolated key scoping, XML sanitizer, optional port extensions (06-01)
provides:
  - Pure/DI-friendly Transcribe Batch + Bedrock ConverseCommand + S3 job orchestration core (src/lib/aws/ai-pipeline-core.ts)
  - Wired civiclens-ai-pipeline Lambda handler using real AWS SDK v3 clients (amplify/functions/ai-pipeline/handler.ts)
  - Live S3 StoragePort with presigned PUT, byte-capped streaming GetObject (NO HeadObject), and scoped job JSON store (src/core/adapters/s3/index.ts)
  - Live Bedrock AiPipelinePort with optional async Lambda InvocationType: Event dispatch (src/core/adapters/bedrock/index.ts)
  - Local atomic upload/job store under .local-data/uploads/ and .local-data/jobs/ (src/core/adapters/local/upload-store.ts)
  - Deterministic EN/HI/Hinglish local AI adapter with mismatch flag (src/core/adapters/local/ai-pipeline.ts)
  - Transactional Postgres and local submitReport persistence with AI provenance and humanEditedFields tracking
affects:
  - 06-03 (authenticated /api/reports/* route handlers)
  - 06-04 (/report 3-step guided wizard UI)
  - 07 (duplicate-detection engine embedding seam 'pending-phase-7')
  - 09 (moderation override seam via ai_inferences.overrideByUserId: null)

# Tech tracking
tech-stack:
  added:
    - "@aws-sdk/client-lambda@3.1197.0"
  patterns:
    - Relative-import-only AWS pipeline core shared between Next.js SSR adapters and Amplify Lambda handler
    - Transcribe Batch auto multi-language ID reading S3 OutputKey JSON directly (never fetch(TranscriptFileUri))
    - Bedrock ConverseCommand forced toolChoice with strict toolSpec and stripped $schema
    - Cross-realm ArrayBuffer.isView() guard in readStreamWithLimit for Node/jsdom Uint8Array compatibility
    - Atomic temp-file + rename writes with path.resolve containment in local upload/job stores
    - Dual-mode fail-closed adapter binding with zero silent mock fallback

key-files:
  created:
    - src/lib/aws/ai-pipeline-core.ts
    - src/core/adapters/s3/index.ts
    - src/core/adapters/bedrock/index.ts
    - src/core/adapters/local/upload-store.ts
    - src/core/adapters/local/ai-pipeline.ts
    - tests/ai/ai-pipeline-core.test.ts
    - src/core/adapters/local/__tests__/report-submit.test.ts
  modified:
    - package.json
    - package-lock.json
    - src/lib/env.ts
    - amplify/functions/ai-pipeline/handler.ts
    - src/core/adapters/local/index.ts
    - src/core/adapters/postgres/index.ts
    - src/core/adapters/index.ts
    - src/core/__tests__/adapters.test.ts

key-decisions:
  - "Pinned @aws-sdk/client-lambda@3.1197.0 directly in dependencies with --save-exact to match existing AWS SDK v3 versions."
  - "Preserved Phase 2 patch 2e245c0 IAM policies verbatim: amplify/functions/ai-pipeline/resource.ts and amplify/backend.ts remain untouched (no s3:HeadObject, no bedrock:Converse)."
  - "Preserved AI_MODE: 'mock' | 'bedrock' in src/lib/env.ts and added optional AI_PIPELINE_FUNCTION_NAME and BEDROCK_STRICT_TOOLS (defaulting to true)."
  - "Widened AiPipelineClients.s3GetObject return Body type to include Uint8Array and used ArrayBuffer.isView() in readStreamWithLimit for cross-realm jsdom/Node compatibility."
  - "Kept local upload/job files strictly under gitignored .local-data/uploads/ and .local-data/jobs/ without altering .local-data/civiclens-db.json schema."
  - "Reset local store in afterEach in adapters.test.ts and report-submit.test.ts so getImpactStats() remains deterministic (21 / 54 / 33 / 61% / 6)."

patterns-established:
  - "ai-pipeline-core.ts serves as the single pure orchestration layer for Transcribe Batch, Bedrock ConverseCommand, byte-capped S3 reads, and sanitized failure job persistence."
  - "Both local and Postgres submitReport persist identical Evidence Graph rows (embeddingModel: 'pending-phase-7') and ai_inferences provenance (factorsJson.humanEditedFields, overrideByUserId: null)."

requirements-completed: [AI-02, AI-03, AI-04, AI-05]

# Metrics
duration: 4min
completed: 2026-12-25
---

# Phase 6: AI Reporting Assistant — Plan 02 Summary

**Shared Transcribe Batch + Bedrock `ConverseCommand` pipeline core, wired `civiclens-ai-pipeline` Lambda handler, dual-mode S3/Bedrock and local upload/AI adapters, and transactional local/Postgres `submitReport` persistence.**

## Performance

- **Duration:** ~4 min
- **Started:** 2026-12-25T06:51:14Z
- **Completed:** 2026-12-25T06:55:25Z
- **Tasks:** 3
- **Files modified:** 15 (7 created, 8 modified)

## Accomplishments
- Installed exact `@aws-sdk/client-lambda@3.1197.0` and updated `src/lib/env.ts` with optional `AI_PIPELINE_FUNCTION_NAME` and `BEDROCK_STRICT_TOOLS` while keeping `AI_MODE: 'mock' | 'bedrock'`.
- Built pure, relative-import-only `src/lib/aws/ai-pipeline-core.ts` enforcing D-09 Transcribe Batch constraints (`IdentifyMultipleLanguages: true` + `LanguageOptions: ['hi-IN', 'en-IN']` only in `auto` mode, reading S3 `OutputKey`), D-13 Bedrock `ConverseCommand` XML escaping + forced strict tool calling + Zod validation, byte-capped `readStreamWithLimit`, magic-byte verification prior to Bedrock invocation, and sanitized failure job records.
- Wired `amplify/functions/ai-pipeline/handler.ts` to `runAiPipelineJob` using real AWS SDK v3 clients while keeping `amplify/functions/ai-pipeline/resource.ts` and `amplify/backend.ts` IAM untouched (preserving Phase 2 patch `2e245c0`).
- Implemented `src/core/adapters/s3/index.ts`, `src/core/adapters/bedrock/index.ts`, `src/core/adapters/local/upload-store.ts`, and `src/core/adapters/local/ai-pipeline.ts` (EN/HI/Hinglish deterministic extraction + D-11 mismatch detection), and bound `AI_MODE=bedrock`, `STORAGE_MODE=s3`, and `DATA_SOURCE=aws` report repository cleanly in `src/core/adapters/index.ts` with zero silent mock fallback.
- Implemented `submitReport` identically in `createLocalReportRepository()` and transactional `createPostgresReportRepository()` (`location: { lng, lat }`, `embeddingModel: 'pending-phase-7'`, `ai_inferences.factorsJson.humanEditedFields`, `overrideByUserId: null`, public `report_submitted` timeline event).

## Task Commits

1. **Task 1: Add @aws-sdk/client-lambda, build shared ai-pipeline-core.ts, wire Lambda handler, and add unit tests** - `6a2666f` (feat)
2. **Task 2: Implement dual-mode S3, Bedrock, and local upload/AI adapters and bind AI_MODE=bedrock / STORAGE_MODE=s3** - `cc49a2e` (feat)
3. **Task 3: Implement submitReport in local & Postgres repositories, update adapters.test.ts, and add report-submit.test.ts** - `5387ca1` (feat)

## Files Created/Modified
- `package.json`, `package-lock.json` - Added `"@aws-sdk/client-lambda": "3.1197.0"` exact dependency
- `src/lib/env.ts` - Added `AI_PIPELINE_FUNCTION_NAME` and `BEDROCK_STRICT_TOOLS` (preserved `AI_MODE: 'mock' | 'bedrock'`)
- `src/lib/aws/ai-pipeline-core.ts` - Pure DI-friendly Transcribe Batch + Bedrock ConverseCommand + S3 job orchestrator (zero `server-only`/`@/`/`next/` imports)
- `amplify/functions/ai-pipeline/handler.ts` - Real AWS SDK Lambda handler wired to `runAiPipelineJob` with Transcribe API constraint docstring preserved
- `src/core/adapters/s3/index.ts` - Live S3 `StoragePort` (`PutObjectCommand`/`GetObjectCommand` only, no `HeadObjectCommand`)
- `src/core/adapters/bedrock/index.ts` - Live Bedrock/Transcribe/Lambda `AiPipelinePort` with optional async `InvocationType: 'Event'`
- `src/core/adapters/local/upload-store.ts` - Atomic local filesystem upload/job store under `.local-data/uploads/` and `.local-data/jobs/` with traversal defense
- `src/core/adapters/local/ai-pipeline.ts` - Deterministic EN/HI/Hinglish mock AI pipeline with D-11 vision/text mismatch trigger
- `src/core/adapters/local/index.ts` - Implemented `submitReport`, delegated `submitDraft`, re-exported local AI/storage ports
- `src/core/adapters/postgres/index.ts` - Added transactional `createPostgresReportRepository()` using `{ lng, lat }` `geographyPoint4326` order
- `src/core/adapters/index.ts` - Bound `AI_MODE=bedrock`, `STORAGE_MODE=s3`, and `DATA_SOURCE=aws` report repository without placeholder throws or mock fallbacks
- `tests/ai/ai-pipeline-core.test.ts` - 12 unit tests covering Transcribe builder, output parsing, Converse tool config/XML escaping, byte caps, magic-byte gating, and sanitized error handling
- `src/core/adapters/local/__tests__/report-submit.test.ts` - 2 unit tests covering Evidence Graph + `ai_inferences` persistence, anonymity masking, and D-11 mismatch detection
- `src/core/__tests__/adapters.test.ts` - Updated live AWS binding assertions, `submitDraft` success assertion, and added `resetLocalStore()` in `afterEach`

## Verification Output
- `npm run typecheck` (`tsc --noEmit`) → exit 0, zero errors
- `npm run typecheck:amplify` (`tsc --noEmit -p amplify/tsconfig.json`) → exit 0, zero errors
- `npm run lint` (`eslint`) → exit 0, zero errors
- `npm test` (`vitest run`) → `34 passed (34), 183 passed (183)`
- `ai-pipeline-core.ts` forbidden import check (`server-only`, `@/`, `next/`) → `CLEAN`
- `HeadObjectCommand` usage check in `src/core/adapters/s3/index.ts` & `src/lib/aws/ai-pipeline-core.ts` → comments only (zero imports/calls)

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] Cross-realm `Uint8Array` handling in `readStreamWithLimit`**
- **Found during:** Task 1 (`tests/ai/ai-pipeline-core.test.ts`)
- **Issue:** jsdom's `TextEncoder().encode()` returns a `Uint8Array` from a different realm than `globalThis.Uint8Array`, causing `instanceof Uint8Array` to evaluate `false`.
- **Fix:** Added `ArrayBuffer.isView()` handling in `readStreamWithLimit` (and widened `AiPipelineClients.s3GetObject` return `Body` type to include `Uint8Array`).
- **Files modified:** `src/lib/aws/ai-pipeline-core.ts`
- **Verification:** `tests/ai/ai-pipeline-core.test.ts` (12/12) and `npm run typecheck` pass.
- **Committed in:** `6a2666f`, `cc49a2e`

**2. [Rule 1 - Bug] Preserved existing Transcribe API constraint docstring in `handler.ts`**
- **Found during:** Full `npm test` run (`tests/infra/amplify-config.test.ts:64`)
- **Issue:** Rewriting `amplify/functions/ai-pipeline/handler.ts` dropped the Phase 2 docstring documenting `IdentifyMultipleLanguages` / `ContentRedaction` / `LanguageModelName`, causing `amplify-config.test.ts` to fail.
- **Fix:** Restored the Transcribe constraint JSDoc comment in `amplify/functions/ai-pipeline/handler.ts`.
- **Files modified:** `amplify/functions/ai-pipeline/handler.ts`
- **Verification:** Full `npm test` passes (`34/34` files, `183/183` tests).
- **Committed in:** `5387ca1`

**Total deviations:** 2 auto-fixed (2 Rule 1 bugs)
**Impact on plan:** Both fixes necessary for runtime/test correctness. Zero scope creep.

## Issues Encountered

None beyond the two auto-fixed issues above.

## User Setup Required

None - no external service configuration required for local mode. Live AWS mode uses existing Amplify Gen 2 / Aurora / Bedrock / S3 env vars plus optional `AI_PIPELINE_FUNCTION_NAME` and `BEDROCK_STRICT_TOOLS`.

## Next Phase Readiness
- Ready for Phase 6 Plan 03 (authenticated `/api/reports/*` route handlers for presign, local upload, transcribe, analyze, job polling, and submit).
- No blockers.

## Self-Check: PASSED

- All 15 target files exist and match plan specifications.
- `amplify/functions/ai-pipeline/resource.ts` and `amplify/backend.ts` remain untouched.
- All 3 atomic task commits (`6a2666f`, `cc49a2e`, `5387ca1`) succeeded on `main`.
- `typecheck`, `typecheck:amplify`, `lint`, and full `vitest` suite (34 files, 183 tests) passed.

---
*Phase: 06-ai-reporting-assistant*
*Completed: 2026-12-25*
