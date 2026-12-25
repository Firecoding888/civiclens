---
phase: 05-civic-intelligence-map
plan: 03
subsystem: ui
tags: [maplibre-gl, react-map-gl, next-dynamic, geojson-clustering, heatmap, lenis, vitest, turbopack]

# Dependency graph
requires:
  - phase: 05-civic-intelligence-map
    provides: Pure jurisdiction/locality/map-analytics modules and GET /api/public/map (05-01), plus EN/HI dictionary and interactive map UI islands (05-02)
provides:
  - Dynamic client-only MapLibre GL JS v6 canvas (`CivicMapCanvas.tsx`) with native GeoJSON clustering, separate unclustered heatmap source, WebGL2 guard, worker URL setup, tile-error banner, and defensive `map.remove()` cleanup
  - Full-viewport client workspace orchestrator (`MapWorkspaceClient.tsx`) owning `next/dynamic(..., { ssr: false })`, filter/preview/drawer/heatmap state, `flyTo` coordination, list/map toggle, and floating `LocalDemoPill`
  - Public Server Component `/map` route (`src/app/map/page.tsx`) rendering `PublicHeader` + full-viewport `MapWorkspaceClient` without a tall footer
  - jsdom test suite (`MapWorkspaceClient.test.tsx`) covering the full 21-issue Delhi NCR dataset, preview card SLA hints, filters/reset, fallback list, Analyst Drawer KPI/heatmap/hotspot flyTo, and EN/HI switching
affects: [civic-intelligence-map, public-routes, phase-06-reporting, phase-08-timeline]

# Tech tracking
tech-stack:
  added: []
  patterns: [maplibre-v6-esm-worker-url, dual-geojson-source-cluster-heatmap, client-only-dynamic-ssr-false, sync-external-store-webgl2-guard, data-lenis-prevent-map-isolation]

key-files:
  created:
    - src/components/map/CivicMapCanvas.tsx
    - src/components/map/MapWorkspaceClient.tsx
    - src/components/map/__tests__/MapWorkspaceClient.test.tsx
  modified:
    - src/app/map/page.tsx

key-decisions:
  - "Relied on native Lenis 1.3.32 `data-lenis-prevent` on the map wrapper container instead of calling `lenis?.stop()`/`lenis?.start()` on pointer enter/leave, avoiding premature scroll unlock while `AnalystDrawer` or mobile Filters `Sheet` is open."
  - "Configured MapLibre v6 worker URL via `new URL('maplibre-gl/dist/maplibre-gl-worker.mjs', import.meta.url).toString()`; verified Turbopack emitted `.next/static/media/maplibre-gl-worker.1fdwbtk4rs8lc.mjs` and served it HTTP 200 (`application/javascript; charset=UTF-8`), so no static `public/vendor/` copy was needed."
  - "Used two separate GeoJSON `<Source>` elements: `issues-heatmap-source` (unclustered, rendered first beneath pins) and `issues-clustered-source` (clustered with `clusterProperties` for `maxSeverity`, `highSeverityCount`, and `totalEvidence`)."
  - "Used `useSyncExternalStore` for client-side WebGL2 detection to avoid SSR hydration mismatches and React 19 `set-state-in-effect` warnings."

patterns-established:
  - "OpenFreeMap `positron` cluster count symbol layers specify `text-font: ['Noto Sans Bold', 'Noto Sans Regular']` matching the verified live style JSON font stack."
  - "Programmatic `flyTo` / `easeTo` calls check `prefers-reduced-motion` and set `duration: 0` when active."

requirements-completed:
  - MAP-01
  - MAP-02
  - MAP-03
  - MAP-05

# Metrics
duration: 4min
completed: 2026-12-25
---

# Phase 05 Plan 03: MapLibre v6 Canvas, Full-Viewport `/map` Workspace & Full Verification Gate Summary

**Shipped the dynamic `ssr: false` MapLibre GL JS v6 `CivicMapCanvas` with native GeoJSON clustering and a separate unclustered heatmap source, wired the full-viewport `/map` Server Component and `MapWorkspaceClient` orchestrator, and passed the full typecheck/lint/test/build + live production HTTP smoke gate.**

## Performance

- **Duration:** 4 min
- **Started:** 2026-12-25T04:13:05Z
- **Completed:** 2026-12-25T04:17:00Z
- **Tasks:** 3
- **Files modified:** 4

## Accomplishments
- Built `CivicMapCanvas.tsx` using ESM namespace `import * as maplibregl from 'maplibre-gl'`, `'maplibre-gl/dist/maplibre-gl.css'`, `react-map-gl/maplibre` with `mapLib={maplibregl}`, client-side `setWorkerUrl()`, `useSyncExternalStore`-based WebGL2 detection falling back to `MapFallbackList`, `resolveMapStyleUrl()` allowlist validation, Promise-based `await source.getClusterExpansionZoom(clusterId)`, `prefers-reduced-motion` (`duration: 0`), non-blocking tile error banner, `data-lenis-prevent` wheel isolation, and defensive `try/catch` `map.remove()` cleanup.
- Rendered **two distinct GeoJSON `<Source>` elements**: unclustered `issues-heatmap-source` feeding the severity/evidence-weighted heatmap layer underneath, and clustered `issues-clustered-source` computing `maxSeverity`, `highSeverityCount`, and `totalEvidence` via `clusterProperties` with CivicLens color stops (`#1D4ED8`, `#C2410C`, `#B91C1C`) and `Noto Sans Bold` cluster count labels matching OpenFreeMap `positron`.
- Built `MapWorkspaceClient.tsx` housing `next/dynamic(() => import('./CivicMapCanvas'), { ssr: false })` strictly inside the `'use client'` module, orchestrating filter/selection/drawer/heatmap/flyTo/list-view state, automatic preview clearing when filters hide a selected issue, and floating `LocalDemoPill` positioning clear of MapLibre bottom-left controls.
- Replaced `src/app/map/page.tsx` with a `force-dynamic` Server Component rendering `PublicHeader` + full-viewport `h-[calc(100vh-4rem)] min-h-[520px]` workspace (omitting `PublicFooter` per `D-03`).
- Added 6 jsdom component tests in `src/components/map/__tests__/MapWorkspaceClient.test.tsx` exercising the live 21-issue Delhi NCR local repository dataset.

## Task Commits

Each task was committed atomically:

1. **Task 1: Build CivicMapCanvas with MapLibre v6 ESM, worker URL setup, clustering, separate heatmap source, WebGL2 guard, and cleanup** - `70656c0` (feat)
2. **Task 2: Build MapWorkspaceClient (with dynamic ssr:false) and replace src/app/map/page.tsx** - `2ca4110` (feat)
3. **Task 3: Add MapWorkspaceClient tests and run full build/typecheck/lint/test/smoke verification gate** - `d9fbc63` (test)

## Files Created/Modified
- `src/components/map/CivicMapCanvas.tsx` - Client-only MapLibre GL JS v6 + `react-map-gl/maplibre` canvas with clustering, separate unclustered heatmap source, worker URL setup, WebGL2 guard, tile error banner, and cleanup
- `src/components/map/MapWorkspaceClient.tsx` - Client workspace orchestrator owning `next/dynamic(..., { ssr: false })`, filter/preview/drawer/heatmap/flyTo state, map/list view toggle, and floating `LocalDemoPill`
- `src/app/map/page.tsx` - Public `force-dynamic` Server Component loading `listPublicMapIssues()` and rendering `PublicHeader` + full-viewport `MapWorkspaceClient`
- `src/components/map/__tests__/MapWorkspaceClient.test.tsx` - 6 jsdom component tests verifying counts/demo pill, preview card + NDMC SLA hint + `/issues/dl-rd-001` link, category filter + reset, fallback list view, Analytics Drawer (`61%`, merged exclusion, heatmap switch, hotspot flyTo), and Hindi chrome with Western numerals

## Verification Output
- `npm run typecheck`: exit 0 (`tsc --noEmit`)
- `npm run typecheck:amplify`: exit 0 (`tsc --noEmit -p amplify/tsconfig.json`)
- `npm run lint`: exit 0 (zero errors/warnings)
- `npm test`: exit 0 (**31/31 test files passed, 154/154 tests passed**)
- `npm run build`: exit 0 (Turbopack compiled `/map`, `/api/public/map`, and emitted `.next/static/media/maplibre-gl-worker.1fdwbtk4rs8lc.mjs`)
- Live HTTP smoke check (`./node_modules/.bin/next start -p 3015` with `ALLOW_DEMO_FALLBACK=true` and 32+ char `SESSION_SECRET`):
  - `GET /map` => `200`, `hasCivicLens=true`
  - `GET /api/public/map` => `200`, `cacheControl=no-store`, `features=21`, `merged=0`, `mergedClusterCount=1`, `noiseReduction=61%`, `piiKeys=0`
  - `GET /_next/static/media/maplibre-gl-worker.1fdwbtk4rs8lc.mjs` => `200`, `contentType=application/javascript; charset=UTF-8`
  - Server cleanly terminated and port `3015` freed (`freed=true`).
- UI/security grep audit (`src/components/map/`, `src/app/map/page.tsx`): `CLEAN`

## Decisions Made
- Applied the plan-checker tightening tip directly: used `data-lenis-prevent` on the map wrapper without direct `lenis?.stop()`/`lenis?.start()` hover calls so scroll locks owned by `AnalystDrawer` or mobile Filters `Sheet` are never prematurely unlocked.
- Kept `public/vendor/maplibre-gl-worker.mjs` uncreated because Turbopack handled `new URL('maplibre-gl/dist/maplibre-gl-worker.mjs', import.meta.url)` natively and served the emitted worker chunk with `200 application/javascript; charset=UTF-8`.
- Probed OpenFreeMap `positron` style JSON and configured `text-font: ['Noto Sans Bold', 'Noto Sans Regular']` on the `cluster-count` layer to match the live glyph stack.
- Rendered compact bilingual `List view` / `सूची दृश्य` and `Map view` / `मैप दृश्य` labels inline so `src/lib/i18n/dictionaries.ts` stayed outside this plan's scope.

## Deviations from Plan
None - plan executed accurately as written with all tightening tips applied.

## Issues Encountered
- Initial test run failed on missing `next/navigation` router mock (`I18nProvider` calls `useRouter()`) and mismatched exact EN/HI strings (`WebGL2 is unavailable in this browser` / `पानी का रिसाव`). Fixed in `src/components/map/__tests__/MapWorkspaceClient.test.tsx`; all 6 tests passed cleanly on rerun.

## User Setup Required
None - no external service configuration required. Optional `NEXT_PUBLIC_MAP_STYLE_URL` defaults to OpenFreeMap `positron`.

## Next Phase Readiness
- Phase 5 (`05-civic-intelligence-map`) is complete with all 3 plans (`05-01`, `05-02`, `05-03`) implemented, tested, built, and smoke-verified.
- Ready to advance to Phase 6 (Multimodal AI Reporting Assistant & Bedrock/Transcribe integration) or Phase 5 verification/UAT.

## Self-Check: PASSED
- All 3 created files and 1 modified file exist and are committed atomically (`70656c0`, `2ca4110`, `d9fbc63`).
- `STATE.md` and `ROADMAP.md` were not modified by this executor.
- Full verification gate (`typecheck`, `typecheck:amplify`, `lint`, `test`, `build`) and live HTTP smoke checks passed with exit code 0 and port `3015` freed.

---
*Phase: 05-civic-intelligence-map*
*Completed: 2026-12-25*
