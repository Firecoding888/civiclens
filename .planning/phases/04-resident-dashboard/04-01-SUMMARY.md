---
phase: 04-resident-dashboard
plan: 01
subsystem: api
tags: [resident-dashboard, zod, drizzle, postgres, local-adapter, ist, vitest]

requires:
  - phase: 01-project-architecture-and-design-system
    provides: Hexagonal ports/adapters, Zod domain schemas, and local/aws env guards
  - phase: 03-authentication-and-database
    provides: Drizzle PostgreSQL schema, Delhi NCR seed bundle (resident-demo), requireSession() AuthzGuard, and maskAuthorName()
provides:
  - Deterministic Asia/Kolkata IST date/time formatters with Western digits (0–9) and Devanagari detector (src/lib/format-ist.ts)
  - Strict .strict() ResidentDashboardDTO Zod schemas, KPI/impact calculators, empty DTO builder, and filter/sort helpers (src/core/domain/resident-dashboard.ts)
  - IssueRepository.getResidentDashboardData(userId) port and dual local/postgres implementations with UUID guard, null canonicalIssueId filtering, visibility='public' timeline filtering, and actor masking
  - Authenticated GET /api/resident/dashboard route handler with Cache-Control: no-store
  - 3 passing Vitest suites covering format-ist, resident-dashboard domain logic, and /api/resident/dashboard route
affects: [04-02-resident-dashboard-ui, phase-08-evidence-timeline]

tech-stack:
  added: []
  patterns:
    - "formatToParts() pinned to en-IN / Asia/Kolkata / latn for SSR-client hydration-safe IST timestamps"
    - "Dual local/postgres getResidentDashboardData() with single-hop merge target resolution and strict empty-profile zeroed DTO fallback"
    - "Authoritative requireSession() guard + Cache-Control: no-store on resident read API"

key-files:
  created:
    - src/lib/format-ist.ts
    - src/core/domain/resident-dashboard.ts
    - src/app/api/resident/dashboard/route.ts
    - src/lib/__tests__/format-ist.test.ts
    - src/core/domain/__tests__/resident-dashboard.test.ts
    - src/app/api/resident/__tests__/dashboard-route.test.ts
  modified:
    - src/core/ports/index.ts
    - src/core/adapters/local/index.ts
    - src/core/adapters/postgres/index.ts

key-decisions:
  - "Built formatIstDateTime and formatIstDate from Intl.DateTimeFormat.formatToParts() with locale 'en-IN', timeZone 'Asia/Kolkata', numberingSystem 'latn', and lowercased dayPeriod to avoid narrow no-break space / AM-PM casing drift across Node and browser ICU builds."
  - "Filtered null reports.canonicalIssueId values when aggregating referenced issue IDs and myReportCountByIssue while still counting every row in totalSubmittedReports = reportRows.length; preserved kpis.submitted even when a user has only unlinked reports."
  - "Guarded activeIssueIds.length > 0 before running inArray(...) on issueTimelineEvents in PostgreSQL adapter to prevent empty IN() queries."

patterns-established:
  - "Resident dashboard read APIs return strict .strict() Zod-validated DTOs with Cache-Control: no-store across 200/401/500 responses."
  - "Missing user_profiles rows (e.g., fresh Cognito signups) return zeroed KPIs/impact and empty arrays instead of HTTP 500."

requirements-completed:
  - RES-01
  - RES-02
  - RES-04

duration: 3min
completed: 2026-12-24
---

# Phase 04-01: Resident Dashboard Data, Domain & API Contract Summary

**Strict PII-free `ResidentDashboardDTO` domain module, deterministic `Asia/Kolkata` IST formatters, dual local/PostgreSQL `getResidentDashboardData(userId)` repository implementations, and authenticated `GET /api/resident/dashboard` endpoint**

## Performance

- **Duration:** ~3 min
- **Started:** 2026-12-24T13:32:59Z
- **Completed:** 2026-12-24T13:35:00Z
- **Tasks:** 3
- **Files modified:** 9 (6 created, 3 modified)

## Accomplishments
- Implemented `src/lib/format-ist.ts` with hydration-safe `formatIstDateTime`, `formatIstDate`, and `hasDevanagari` helpers pinned to `en-IN`, `Asia/Kolkata`, and `numberingSystem: 'latn'`.
- Implemented `src/core/domain/resident-dashboard.ts` with `.strict()` Zod schemas (`ResidentKpiSummarySchema`, `ResidentImpactSummarySchema`, `ResidentIssueRowSchema`, `ResidentActivityItemSchema`, `ResidentDashboardDTOSchema`), `computeResidentKpis`, `computeResidentImpact`, `createEmptyResidentDashboardDTO`, and `filterAndSortResidentIssues`.
- Extended `IssueRepository` with `getResidentDashboardData(userId)` and implemented it in both `src/core/adapters/local/index.ts` and `src/core/adapters/postgres/index.ts` with strict `UUID_RE` guard, single-hop merge resolution, `visibility = 'public'` activity filtering, `maskAuthorName` actor masking, and zeroed empty-profile fallback.
- Added authenticated `GET /api/resident/dashboard` (`src/app/api/resident/dashboard/route.ts`) protected by `requireSession()` with `Cache-Control: no-store` on all responses (`200`, `401`, `500`).
- Verified zero PII key leakage (`email`, `cognitoSub`, `internalNote`, `s3Key`, `embedding`) and exact Delhi NCR seed counts (`submitted: 20`, `myReports: 17`, `followedIssues: 21`) for `resident-demo`.

## Task Commits

Each task was committed atomically:

1. **Task 1: Create deterministic IST formatter and Resident Dashboard Zod domain module** - `ab2d37b` (feat)
2. **Task 2: Extend IssueRepository port and implement getResidentDashboardData in local and PostgreSQL adapters** - `5abf556` (feat)
3. **Task 3: Add authenticated GET /api/resident/dashboard route handler and unit/integration tests** - `e91c141` (feat)

## Files Created/Modified
- `src/lib/format-ist.ts` - Deterministic IST (`Asia/Kolkata`) date/time formatting with Western digits and Devanagari script detection
- `src/core/domain/resident-dashboard.ts` - Strict Zod DTO schemas, KPI/impact calculators, empty DTO builder, and filter/sort helpers
- `src/core/ports/index.ts` - Added `getResidentDashboardData(userId: string)` to `IssueRepository`
- `src/core/adapters/local/index.ts` - Local JSON store implementation of `getResidentDashboardData`
- `src/core/adapters/postgres/index.ts` - PostgreSQL Drizzle implementation of `getResidentDashboardData` with UUID guard, batched merge-target fetch, null `canonicalIssueId` filtering, and `activeIssueIds.length > 0` guard
- `src/app/api/resident/dashboard/route.ts` - Authenticated `GET /api/resident/dashboard` route handler with `Cache-Control: no-store`
- `src/lib/__tests__/format-ist.test.ts` - Unit tests for IST formatting, UTC-midnight rollover, invalid input handling, and Devanagari detection
- `src/core/domain/__tests__/resident-dashboard.test.ts` - Unit tests for strict schema rejection of PII, KPI/impact math, and all 5 filter/sort modes
- `src/app/api/resident/__tests__/dashboard-route.test.ts` - Route & adapter tests covering 401 authz, 200 `resident-demo` seeded DTO, fresh user zeroed DTO, moderator access, and `cognitoSub` === UUID resolution

## Verification Output
- `npm run typecheck` (`tsc --noEmit`): passed (exit 0)
- `npx eslint <all 9 plan files>`: passed (exit 0, 0 errors, 0 warnings)
- `npx vitest run src/core/__tests__/adapters.test.ts src/core/domain/__tests__/resident-dashboard.test.ts`: 2 test files passed, 14/14 tests passed
- `npx vitest run src/app/api/resident/__tests__/dashboard-route.test.ts src/lib/__tests__/format-ist.test.ts src/core/domain/__tests__/resident-dashboard.test.ts`: 3 test files passed, 13/13 tests passed

## Decisions Made
None beyond those documented in frontmatter `key-decisions` — followed plan contract and plan-checker execution tip accurately.

## Deviations from Plan

None - plan executed as written. Defensive handling for `null` `reports.canonicalIssueId` values (counting all rows in `totalSubmittedReports` while filtering nulls from `referencedIssueIds`/`myReportCountByIssue`) and the `activeIssueIds.length > 0` guard before `inArray(...)` were applied per plan-checker guidance.

## Issues Encountered

None.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness
- Phase 04-02 (Resident Dashboard UI) can now consume `getPorts().issues.getResidentDashboardData(session.userId)`, `GET /api/resident/dashboard`, `filterAndSortResidentIssues`, `formatIstDateTime`, `formatIstDate`, `hasDevanagari`, and `ResidentDashboardDTO` types directly.
- `STATE.md` and `ROADMAP.md` were intentionally left untouched for orchestrator update.

## Self-Check: PASSED
- All 6 created files and 3 modified files exist and pass `tsc --noEmit`, `eslint`, and Vitest.
- All 3 task commits (`ab2d37b`, `5abf556`, `e91c141`) are clean atomic commits with only plan files staged.
- No unrelated files (`.agent/`, `AGENTS.md`, `.local-data/`, `.DS_Store`, `node_modules/`, `STATE.md`, `ROADMAP.md`) were staged or modified.

---
*Phase: 04-resident-dashboard*
*Completed: 2026-12-24*
