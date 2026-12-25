---
phase: 07-duplicate-detection
plan: 02
subsystem: ai-adapters
tags: [bedrock, cohere-embed-multilingual-v3, titan-embed-text-v2, invoke-model, embeddings, ports-and-adapters, vitest]

requires:
  - phase: 02-aws-backend-provisioning
    provides: Bedrock InvokeModel IAM policy covering cohere.embed-multilingual-v3 and amazon.titan-embed-text-v2:0
  - phase: 07-duplicate-detection
    provides: Pure createSemanticEmbedding, SEED_EMBEDDING_MODEL, CheckDuplicatesRequest/Response, UnlinkReportResult, and buildEmbeddingPayload inputType (07-01)
provides:
  - Extended AiPipelinePort.generateEmbedding signature with inputType ('search_document' | 'search_query'), optional category, and mode ('live_aws' | 'demo_fallback')
  - Extended ReportRepository optional contracts (findDuplicateCandidates?, unlinkAutoLinkedReport?, and embedding-aware submitReport?)
  - Pure testable generateBedrockEmbeddingWithClient() and wired createBedrockAiPipelinePort().generateEmbedding using InvokeModelCommand (Cohere v3 primary, Titan v2 fallback, exact modelId attribution, zero mock fallback)
  - Local semantic createLocalAiPipelinePort().generateEmbedding returning deterministic 1024-dim unit-norm vectors tagged local-seeded-v1
  - Injected-client offline unit tests in tests/ai/embeddings.test.ts (15/15 passing)
affects: [07-03, 07-04, 08-accountability-timeline, 09-moderation-triage]

tech-stack:
  added: []
  patterns:
    - "InvokeModelCommand-only embedding adapter with sanitized error codes and single Cohere v3 -> Titan v2 fallback"
    - "Strict actual modelId attribution on fallback so embedding_model equality guard never mixes vector spaces"
    - "Zero silent fallback from AI_MODE=bedrock failures to local-seeded-v1 mock vectors"

key-files:
  created:
    - tests/ai/embeddings.test.ts
  modified:
    - src/core/ports/index.ts
    - src/core/adapters/bedrock/index.ts
    - src/core/adapters/local/ai-pipeline.ts

key-decisions:
  - "Keep MAX_EMBEDDING_INPUT_CHARS = 1500 local inside src/core/adapters/bedrock/index.ts so the live Bedrock adapter has zero import coupling to local-seeded-v1 or createSemanticEmbedding."
  - "Only fall back from Cohere v3 to Titan v2 on AccessDeniedException, ResourceNotFoundException, or ValidationException (and never retry if primaryModelId is already Titan v2); all other errors return UNAVAILABLE directly."

patterns-established:
  - "Embedding callers pass explicit inputType ('search_document' for indexing, 'search_query' for matching) through AiPipelinePort.generateEmbedding."
  - "Server-side unit tests using Uint8Array/TextEncoder declare `// @vitest-environment node` at line 1 to match the repo convention and avoid jsdom cross-realm Uint8Array checks."

requirements-completed:
  - DEDUP-01

duration: 3min
completed: 2026-12-25
---

# Phase 7 Plan 02: Embedding Ports, Bedrock InvokeModelCommand Adapter & Local Parity Summary

**Extended hexagonal `AiPipelinePort` / `ReportRepository` contracts and implemented `generateEmbedding` for live Bedrock (`cohere.embed-multilingual-v3` primary + `amazon.titan-embed-text-v2:0` fallback strictly via `InvokeModelCommand`, returning the actual succeeded `modelId` with zero mock fallback) and local semantic parity (`local-seeded-v1`), verified offline with 15 injected-client unit tests.**

## Performance

- **Duration:** ~3 min
- **Started:** 2026-12-25T09:13:39Z
- **Completed:** 2026-12-25T09:16:15Z
- **Tasks:** 3
- **Files modified:** 4 (1 created, 3 modified)

## Accomplishments
- Extended `src/core/ports/index.ts` with `inputType?: 'search_document' | 'search_query'`, `category?: IssueCategory`, and `mode: 'live_aws' | 'demo_fallback'` on `AiPipelinePort.generateEmbedding`, plus optional `findDuplicateCandidates?`, `unlinkAutoLinkedReport?`, and embedding-aware `submitReport?` fields on `ReportRepository`.
- Implemented and exported `generateBedrockEmbeddingWithClient()` in `src/core/adapters/bedrock/index.ts` using `InvokeModelCommand` strictly (never `ConverseCommand`), `buildEmbeddingPayload` / `extractEmbeddingVector` / `sanitizeErrorCode`, `1500`-char clipping, single Cohere v3 → Titan v2 fallback on `AccessDeniedException` / `ResourceNotFoundException` / `ValidationException`, exact succeeded `modelId` return, and zero references to `local-seeded-v1` or `createSemanticEmbedding`.
- Replaced the Phase 7 stub in `src/core/adapters/local/ai-pipeline.ts` with deterministic `1024`-dim unit-norm vectors tagged `SEED_EMBEDDING_MODEL` (`local-seeded-v1`) in `demo_fallback` mode.
- Added `tests/ai/embeddings.test.ts` (15 tests, 0 network calls) verifying `search_query` vs `search_document`, `1500`-char clipping, all 3 Titan v2 fallback error codes with actual `modelId` attribution, non-infinite retry guard when primary is Titan v2, dual failure sanitization, non-fallback errors, wrong-dimension (`512`) and non-finite vector rejection, empty body / empty text validation, and local embedding determinism.
- Left `amplify/backend.ts` and `amplify/functions/ai-pipeline/resource.ts` completely untouched (zero diffs).

## Task Commits

Each task was committed atomically:

1. **Task 1: Extend ports with embedding inputType, duplicate lookup, and unlink contracts** - `89e7fbc` (feat)
2. **Task 2: Implement Bedrock InvokeModelCommand embeddings with Titan v2 fallback and local parity** - `d2d643a` (feat)
3. **Task 3: Add injected-client tests for Cohere v3, Titan v2 fallback, and local embeddings** - `441ea47` (test)

## Files Created/Modified
- `src/core/ports/index.ts` - Extended `AiPipelinePort.generateEmbedding` and `ReportRepository` (`submitReport?`, `findDuplicateCandidates?`, `unlinkAutoLinkedReport?`).
- `src/core/adapters/bedrock/index.ts` - Added `TITAN_EMBED_FALLBACK_MODEL_ID`, `generateBedrockEmbeddingWithClient()`, and wired `createBedrockAiPipelinePort().generateEmbedding`.
- `src/core/adapters/local/ai-pipeline.ts` - Wired `createSemanticEmbedding()` returning `1024`-dim unit vectors tagged `local-seeded-v1` (`demo_fallback`).
- `tests/ai/embeddings.test.ts` - Added 15 offline unit tests covering Cohere v3, Titan v2 fallback, validation guards, error sanitization, and local embedding parity.

## Decisions Made
- Defined `MAX_EMBEDDING_INPUT_CHARS = 1500` locally in `src/core/adapters/bedrock/index.ts` to keep the live Bedrock adapter completely free of imports from `duplicate-detection.ts` (which houses `local-seeded-v1` and `createSemanticEmbedding`).

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] Missing `// @vitest-environment node` pragma in `tests/ai/embeddings.test.ts`**
- **Found during:** Task 3 (`npx vitest run tests/ai/embeddings.test.ts`)
- **Issue:** Running under the default `jsdom` environment caused `instanceof Uint8Array` checks on Node's `TextEncoder().encode()` output to return `false` across VM realms, failing 8/15 tests with `EmptyEmbeddingResponse`.
- **Fix:** Added `// @vitest-environment node` at line 1 of `tests/ai/embeddings.test.ts`, matching every other server-side test file in the repository (`tests/ai/duplicate-eval.test.ts`, `tests/infra/health-probe.test.ts`, etc.).
- **Files modified:** `tests/ai/embeddings.test.ts`
- **Verification:** `npx vitest run tests/ai/embeddings.test.ts` passed 15/15 tests in 83ms.
- **Committed in:** `441ea47`

---

**Total deviations:** 1 auto-fixed (1 Rule 1 bug)
**Impact on plan:** Aligned test runtime environment with repository convention; zero changes to production code or scope.

## Issues Encountered
None.

## User Setup Required
None - no external service configuration required.

## Verification Results
- `npm run typecheck` — passed (0 errors)
- `npm run typecheck:amplify` — passed (0 errors)
- `npm run lint` — passed (0 errors, 0 warnings)
- `npx vitest run tests/ai/embeddings.test.ts` — passed (**1/1 test file, 15/15 tests**)
- `npm test` — passed (**40/40 test files, 238/238 tests**)
- `git diff amplify/backend.ts amplify/functions/ai-pipeline/resource.ts` — empty (0 changes)

## Next Phase Readiness
- Ready for Plan `07-03` (local and Postgres `findDuplicateCandidates`, duplicate-aware `submitReport`, `unlinkAutoLinkedReport`, and authenticated API routes).

## Self-Check: PASSED
- `src/core/ports/index.ts` — updated, exposes `inputType`, `findDuplicateCandidates?`, `unlinkAutoLinkedReport?`, embedding-aware `submitReport?`
- `src/core/adapters/bedrock/index.ts` — uses `InvokeModelCommand`, never calls `ConverseCommand` inside `generateBedrockEmbeddingWithClient`, zero references to `local-seeded-v1` or `createSemanticEmbedding`, returns actual `modelId`
- `src/core/adapters/local/ai-pipeline.ts` — returns `1024`-dim unit vectors tagged `local-seeded-v1` with `mode: 'demo_fallback'`
- `tests/ai/embeddings.test.ts` — 15/15 passed
- `amplify/backend.ts` and `amplify/functions/ai-pipeline/resource.ts` — zero diffs
- Commits `89e7fbc`, `d2d643a`, `441ea47` verified on `main`
- Full verification (`typecheck`, `typecheck:amplify`, `lint`, `npm test`) passed (40/40 files, 238/238 tests)

---
*Phase: 07-duplicate-detection*
*Completed: 2026-12-25*
