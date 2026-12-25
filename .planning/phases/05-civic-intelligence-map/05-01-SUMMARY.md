---
phase: 05-civic-intelligence-map
plan: 01
subsystem: domain-api
tags: [maplibre-gl, react-map-gl, recharts, geojson, drizzle-orm, vitest, zod]

# Dependency graph
requires:
  - phase: 03-authentication-and-database
    provides: Canonical issue schema, PII-stripped DTO conventions, local/postgres adapters, and 22-issue Delhi NCR seed
provides:
  - Pinned maplibre-gl@6.23.1, react-map-gl@8.1.3, and recharts@3.11.3 dependencies with NEXT_PUBLIC_MAP_STYLE_URL documented
  - Pure domain modules for jurisdictions (JURISDICTION_SLA_MAP), Delhi NCR localities (12-entry gazetteer), and map DTO/analytics/style URL safety
  - IssueRepository.listPublicMapIssues() implemented across both local and postgres adapters
  - Read-only GET /api/public/map endpoint returning strictly PII-stripped GeoJSON FeatureCollection with analytics and Cache-Control: no-store
affects: [05-02, 05-03, civic-intelligence-map, analytics-drawer]

# Tech tracking
tech-stack:
  added: [maplibre-gl@6.23.1, react-map-gl@8.1.3, recharts@3.11.3]
  patterns: [strict-zod-geojson-dto, safe-style-url-allowlist, createdAt-sla-aging-buckets, plain-substring-gazetteer-search]

key-files:
  created:
    - src/core/domain/jurisdictions.ts
    - src/core/domain/delhi-ncr-localities.ts
    - src/core/domain/map-analytics.ts
    - src/app/api/public/map/route.ts
    - src/core/domain/__tests__/map-analytics.test.ts
    - src/app/api/public/__tests__/public-map.test.ts
  modified:
    - package.json
    - package-lock.json
    - .env.example
    - src/core/ports/index.ts
    - src/core/adapters/local/index.ts
    - src/core/adapters/postgres/index.ts

key-decisions:
  - "Installed exact pins maplibre-gl@6.23.1, react-map-gl@8.1.3, and recharts@3.11.3 (preserving typescript@^5.9.3, @types/node@^22.20.8, eslint@^9.39.5; @types/geojson@7946.0.16 resolved transitively)."
  - "Computed SLA aging buckets (<24h, 1-3d, 3-7d, >7d) strictly from createdAtIso across open issues relative to an injectable referenceIso so analytics stay meaningful and tests remain deterministic."
  - "Excluded workflowStatus === 'merged' shadow records from GeoJSON features[] while counting them in mergedClusterCount and ImpactStats (61% noise reduction across 21 active issues)."

patterns-established:
  - "isSafeMapStyleUrl() allowlist permits only https:, pmtiles://https://, local http://localhost|127.0.0.1, or single-slash relative paths without .. or \\."
  - "searchLocalities() uses plain case-insensitive substring matching (no dynamic RegExp construction)."
  - "All public map responses pass PublicMapPayloadSchema.parse() with strict schemas and Cache-Control: no-store."

requirements-completed:
  - MAP-02
  - MAP-04
  - MAP-05

# Metrics
duration: 3min
completed: 2026-12-25
---

# Phase 05 Plan 01: Map Data Layer, Pure Domain Analytics & Public Map API Summary

**Installed pinned MapLibre/Recharts packages and shipped pure jurisdiction/locality/analytics domain modules, local+postgres `listPublicMapIssues()` repository implementations, and strictly PII-stripped `GET /api/public/map` returning 21 active Delhi NCR GeoJSON features.**

## Performance

- **Duration:** 3 min
- **Started:** 2026-12-25T04:06:56Z
- **Completed:** 2026-12-25T04:09:33Z
- **Tasks:** 4
- **Files modified:** 12

## Accomplishments
- Installed exact dependencies `maplibre-gl@6.23.1`, `react-map-gl@8.1.3`, and `recharts@3.11.3` (with transitive `@types/geojson@7946.0.16`) while leaving pinned dev tooling untouched, and documented `NEXT_PUBLIC_MAP_STYLE_URL` in `.env.example`.
- Created pure domain modules: `jurisdictions.ts` (all 7 Delhi NCR agencies with advisory routing hints and EN/HI SLA formatting), `delhi-ncr-localities.ts` (12 curated Delhi NCR localities with safe substring search), and `map-analytics.ts` (strict Zod GeoJSON DTO schemas, safe style URL validator, multi-dimension filtering, `createdAtIso`-based SLA aging buckets, breakdowns, and hotspot centroid scoring).
- Extended `IssueRepository` with `listPublicMapIssues()` across both `local` and `postgres` adapters (excluding merged shadow records from `features[]`, resolving earliest non-null `publicAssetPath`, and validating via `PublicMapPayloadSchema.parse()`), and exposed read-only `GET /api/public/map` with `Cache-Control: no-store`.
- Verified the domain contract and API route with 11 passing Vitest tests, clean TypeScript checks (`typecheck` and `typecheck:amplify`), and clean ESLint checks on all touched files.

## Task Commits

Each task was committed atomically:

1. **Task 1: Install pinned maplibre-gl, react-map-gl, and recharts packages and document NEXT_PUBLIC_MAP_STYLE_URL** - `daa2bdb` (chore)
2. **Task 2: Create pure domain modules for jurisdictions, Delhi NCR localities, and map analytics/DTO schemas** - `6fe9440` (feat)
3. **Task 3: Extend IssueRepository with listPublicMapIssues() in local and postgres adapters and add GET /api/public/map** - `a51660f` (feat)
4. **Task 4: Write unit and API route tests covering jurisdictions, localities, style URL safety, SLA analytics, and GET /api/public/map** - `a7f1ad0` (test)

## Files Created/Modified
- `package.json`, `package-lock.json` - Added exact pins for `maplibre-gl@6.23.1`, `react-map-gl@8.1.3`, and `recharts@3.11.3`
- `.env.example` - Documented optional non-secret `NEXT_PUBLIC_MAP_STYLE_URL` defaulting to OpenFreeMap `positron`
- `src/core/domain/jurisdictions.ts` - Authoritative `JURISDICTION_SLA_MAP` for all 7 Delhi NCR agencies (`NDMC`, `MCD`, `PWD`, `DJB`, `DDA`, `Noida Authority`, `GMDA`), `getJurisdictionRoutingHint()`, and `formatSlaWindow()`
- `src/core/domain/delhi-ncr-localities.ts` - Curated 12-locality Delhi NCR gazetteer and literal substring `searchLocalities()`
- `src/core/domain/map-analytics.ts` - Strict Zod GeoJSON & analytics schemas, `isSafeMapStyleUrl()`, `resolveMapStyleUrl()`, `filterMapFeatures()`, `computeSlaAgingBuckets()`, `computeCategoryBreakdown()`, `computeAgencyBreakdown()`, `computeHotspotClusters()`, and `computeMapAnalytics()`
- `src/core/ports/index.ts` - Added `listPublicMapIssues(): Promise<PublicMapPayload>` to `IssueRepository`
- `src/core/adapters/local/index.ts` - Implemented `listPublicMapIssues()` over local store
- `src/core/adapters/postgres/index.ts` - Implemented `listPublicMapIssues()` with Drizzle parallel queries and earliest non-null `publicAssetPath` mapping
- `src/app/api/public/map/route.ts` - Read-only `GET /api/public/map` handler with `Cache-Control: no-store`
- `src/core/domain/__tests__/map-analytics.test.ts` - 10 unit tests covering jurisdictions, localities, safe style URLs, filtering, SLA aging, breakdowns, and hotspots
- `src/app/api/public/__tests__/public-map.test.ts` - Route test verifying 21 active features, 0 merged features, `mergedClusterCount: 1`, 61% noise reduction, `[lng, lat]` Delhi NCR bounds, and zero PII keys

## Verification Output
- Package pin check: `pins ok; @types/geojson: 7946.0.16`
- `npm run typecheck && npm run typecheck:amplify`: exit 0
- `npx vitest run src/core/domain/__tests__/map-analytics.test.ts src/app/api/public/__tests__/public-map.test.ts`: **2 test files passed, 11/11 tests passed**
- `npx eslint <all 9 touched TS files>`: exit 0 (zero errors/warnings)

## Decisions Made
None beyond plan specification — followed `05-01-PLAN.md` and `05-CONTEXT.md` decisions (`D-01`, `D-02`, `D-05`, `D-08`, `D-10`) strictly.

## Deviations from Plan
None - plan executed exactly as written.

## Issues Encountered
None. (`npm install` reported existing workspace `install-scripts` allowlist warnings for pre-existing dependencies; no conflicts or errors occurred.)

## User Setup Required
None - no external service configuration required. Optional `NEXT_PUBLIC_MAP_STYLE_URL` is documented in `.env.example` and defaults cleanly to OpenFreeMap `positron`.

## Next Phase Readiness
- Data layer, pure domain contracts, repository adapters, and `GET /api/public/map` are locked and verified.
- Ready for Phase 5 Plan 02 (`MapWorkspaceClient`, `CivicMapCanvas`, `MapFilterBar`, `IssuePreviewCard`, `AnalyticsDrawer`, `MapFallbackList`, and `/map` page).

## Self-Check: PASSED
- All 6 created files and 6 modified files exist and are committed in atomic commits `daa2bdb`, `6fe9440`, `a51660f`, and `a7f1ad0`.
- `STATE.md` and `ROADMAP.md` were not modified by this executor.
- `typecheck`, `typecheck:amplify`, `eslint`, and targeted `vitest` suite all passed with exit code 0.

---
*Phase: 05-civic-intelligence-map*
*Completed: 2026-12-25*
