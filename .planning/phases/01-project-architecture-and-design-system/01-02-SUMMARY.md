---
phase: 01-project-architecture-and-design-system
plan: 02
subsystem: api
tags: [hexagonal-ports-adapters, zod-v4, server-only, env-guard, vitest, delhi-ncr-fixture]

requires:
  - phase: 01-project-architecture-and-design-system
    provides: "Next.js 16.5.3 + TypeScript 5.9.3 strict config, Zod 4.6.7, server-only, and Vitest 5.1.2 harness with server-only alias (01-01)"
provides:
  - "Fail-closed runtime env parser (parseAppEnv, computeAdapterModes, EnvSchema) guarded with server-only"
  - "Strict Zod v4 domain schemas (IssueCategorySchema, IssueStatusSchema, JurisdictionSchema, LanguageCodeSchema, SafeIdSchema, ReportSnippetSchema, SampleIssueSchema, ImpactStatsSchema) and PortResult union"
  - "Pure duplicate noise-reduction KPI calculator (computeImpactStats)"
  - "6 hexagonal port interfaces (IssueRepository, ReportRepository, ModerationRepository, AiPipelinePort, StoragePort, AuthPort) and CivicPorts bundle"
  - "Deterministic Phase 1 Delhi NCR sample fixture (6 canonical issues, 21 evidence reports, 71% noise reduction) including verbatim Rajiv Chowk 3->1 EN/HI/Hinglish convergence cluster"
  - "Local fallback port implementations and memoized server-only adapter factory (getPorts, getActiveAdapterModes, resetAdapterCache)"
  - "Passing unit test suites for FND-04 impact metrics and FND-06 adapter/env/Zod contracts"
affects:
  - 01-03
  - 01-04
  - 02-aws-infrastructure
  - 03-auth-and-data

tech-stack:
  added: []
  patterns:
    - "Hexagonal Ports & Adapters seam with lazy fail-closed env validation inside getPorts()"
    - "import 'server-only' line-1 guards on src/lib/env.ts and src/core/adapters/index.ts"
    - "Strict Zod v4 DTO validation (z.object(...).strict()) and SafeIdSchema regex at repository boundaries"
    - "Explicit NOT_IMPLEMENTED PortResult stubs with ownerPhase metadata instead of silent fallbacks"

key-files:
  created:
    - src/lib/env.ts
    - src/core/domain/types.ts
    - src/core/domain/metrics.ts
    - src/core/ports/index.ts
    - src/core/adapters/local/fixture.ts
    - src/core/adapters/local/index.ts
    - src/core/adapters/index.ts
    - src/core/domain/__tests__/metrics.test.ts
    - src/core/__tests__/adapters.test.ts
  modified: []

key-decisions:
  - "Kept type-only import of AdapterModes in src/core/ports/index.ts so port contracts never pull server-only runtime guards into consumers."
  - "Distributed evidenceCount across the 6 Delhi NCR sample issues as [3, 5, 4, 2, 4, 3] = 21 total evidence reports (15 duplicates consolidated, 71% noise reduction across 6 active wards), keeping Rajiv Chowk ('dl-rd-001') at exact 3->1 convergence."
  - "Refused silent fallback to local mocks whenever DATA_SOURCE=aws, AI_MODE=bedrock, STORAGE_MODE=s3, or AUTH_MODE=cognito is requested before Phases 2-3 live adapters ship."

patterns-established:
  - "All adapter reads validate outbound DTOs with SampleIssueSchema.parse / ImpactStatsSchema.parse and validate caller IDs with SafeIdSchema.safeParse."
  - "Adapter factory caches CivicPorts keyed by JSON.stringify(modes) and exposes resetAdapterCache() for deterministic test isolation."

requirements-completed:
  - FND-04
  - FND-06

duration: 2min
completed: 2026-12-24
---

# Phase 01 Plan 02: Hexagonal Ports, Env Guard & Local Fixtures Summary

**Zod-validated 6-port hexagonal seam with fail-closed `server-only` env guard, pure `computeImpactStats` KPI calculator, verbatim Rajiv Chowk `3 → 1` Delhi NCR fixture, and 14 passing Vitest unit tests**

## Performance

- **Duration:** ~2 min
- **Started:** 2026-12-24T08:06:15Z
- **Completed:** 2026-12-24T08:07:23Z
- **Tasks:** 2
- **Files modified:** 9

## Accomplishments
- Created `src/lib/env.ts` (`server-only`) with Zod v4 `EnvSchema`, `computeAdapterModes()`, and lazy fail-closed `parseAppEnv()` throwing whenever `NODE_ENV=production` resolves any port to `local`/`mock` without `ALLOW_DEMO_FALLBACK=true`.
- Authored strict Zod v4 domain schemas (`src/core/domain/types.ts`), pure `computeImpactStats()` (`src/core/domain/metrics.ts`), and all 6 hexagonal port interfaces (`IssueRepository`, `ReportRepository`, `ModerationRepository`, `AiPipelinePort`, `StoragePort`, `AuthPort`) plus `CivicPorts` in `src/core/ports/index.ts`.
- Implemented the deterministic 6-issue Delhi NCR fixture (`src/core/adapters/local/fixture.ts`) with exact verbatim Rajiv Chowk `3 → 1` EN/HI/Hinglish snippets per `01-UI-SPEC.md` (`D-11`), authentic Hindi (Lajpat Nagar) and Hinglish (Rohini Sector 7) issues, local fallback adapters (`src/core/adapters/local/index.ts`), and memoized `server-only` adapter factory (`src/core/adapters/index.ts`).
- Added comprehensive Vitest suites (`metrics.test.ts` and `adapters.test.ts`) verifying KPI accuracy, zero-issue guard, fail-closed env rules, `SafeIdSchema` / `SampleIssueSchema` rejection, cache reuse, and explicit refusal of silent mock fallback for requested AWS modes.

## Task Commits

Each task was committed atomically:

1. **Task 1: Create fail-closed env parser, Zod domain schemas, pure impact metrics, and 6 port interfaces** - `9063853` (`feat`)
2. **Task 2: Implement deterministic Delhi NCR local fallback adapters, server-only factory, and Wave 2 unit tests** - `2779dae` (`feat`)

## Files Created/Modified
- `src/lib/env.ts` - `server-only` Zod v4 `EnvSchema`, `computeAdapterModes()`, and fail-closed `parseAppEnv()`.
- `src/core/domain/types.ts` - Strict Zod schemas, inferred domain types, `SafeIdSchema`, and `PortResult<T>` discriminated union.
- `src/core/domain/metrics.ts` - Pure `computeImpactStats()` returning Zod-validated duplicate noise-reduction KPIs.
- `src/core/ports/index.ts` - All 6 hexagonal port interfaces and `CivicPorts` bundle.
- `src/core/adapters/local/fixture.ts` - 6 deterministic Delhi NCR sample issues totaling 21 evidence reports (71% noise reduction) with verbatim Rajiv Chowk `3 → 1` EN/HI/Hinglish snippets.
- `src/core/adapters/local/index.ts` - Real validated local reads for `IssueRepository`, `{ ok: true, data: null }` for Phase 1 `AuthPort`, and typed `NOT_IMPLEMENTED` stubs for Phase 2–9 write ports.
- `src/core/adapters/index.ts` - `server-only` memoized factory exposing `getPorts()`, `getActiveAdapterModes()`, and `resetAdapterCache()`.
- `src/core/domain/__tests__/metrics.test.ts` - 4 unit tests covering `computeImpactStats()` math, empty guard, single-report case, and ward deduplication (`FND-04`).
- `src/core/__tests__/adapters.test.ts` - 10 unit tests covering fail-closed env parsing, Zod schema rejection, Rajiv Chowk cluster retrieval, traversal ID rejection, and explicit live-AWS error guard (`FND-06`).

## Verification Output
- `npx vitest run src/core/domain/__tests__/metrics.test.ts src/core/__tests__/adapters.test.ts`: **2 test files passed, 14 tests passed (0 failed)** in 474ms.
- `npm run typecheck` (`tsc --noEmit`): **exit 0**.
- `npm run lint` (`eslint`): **exit 0**.
- `head -n 1 src/lib/env.ts`: `import 'server-only';`
- `head -n 1 src/core/adapters/index.ts`: `import 'server-only';`

## Decisions Made
None beyond those specified in the plan and noted in frontmatter `key-decisions`.

## Deviations from Plan
None - plan executed exactly as written.

## Issues Encountered
- Vitest emitted a benign non-failing warning about ESM syntax in `vitest.config.ts` under `configLoader: 'native'` (pre-existing Wave 0 file from `01-01`, untouched per scope boundaries).

## User Setup Required
None - no external service configuration required.

## Next Phase Readiness
- `getPorts()` and `getActiveAdapterModes()` are ready for `01-04` (public showcase RSC landing page & footer `LocalDemoPill`).
- Completely file-disjoint from Wave 2 Plan `01-03` (layout, i18n, and scroll providers).
- Phases 2–3 can swap live Aurora Data API, Bedrock, S3, and Cognito adapters behind `src/core/adapters/index.ts` without modifying React UI components.

## Self-Check: PASSED
- All 9 created files verified present on disk.
- Both task commits (`9063853`, `2779dae`) verified in git history.
- `STATE.md` and `ROADMAP.md` were not modified by this plan executor.
- Vitest (14/14), `npm run typecheck`, `npm run lint`, and `server-only` line-1 checks all passed with exit code 0.

---
*Phase: 01-project-architecture-and-design-system*
*Completed: 2026-12-24*
