---
phase: 05-civic-intelligence-map
status: human_needed
score: 5/5
verified_at: 2026-12-25T04:20:00Z
requirements:
  - MAP-01
  - MAP-02
  - MAP-03
  - MAP-04
  - MAP-05
decisions:
  - D-01
  - D-02
  - D-03
  - D-04
  - D-05
  - D-06
  - D-07
  - D-08
  - D-09
  - D-10
  - D-11
human_verification:
  - Live WebGL2 OpenFreeMap `positron` basemap rendering, cluster bubble readability (`Noto Sans Bold` glyph stack), and tile-error fallback behavior
  - Map wheel-zoom isolation via `data-lenis-prevent` (confirm page scroll stays locked while zooming the map and unlocks cleanly after closing `AnalystDrawer` / mobile Filters `Sheet`)
  - Interactive cluster click-to-expand (`getClusterExpansionZoom()`), Rajiv Chowk (`dl-rd-001`) pin preview, and `flyTo` motion (including `prefers-reduced-motion: reduce` instant jump)
  - Recharts v3 `BarChart` rendering inside animated `AnalystDrawer` (`Sheet`) with zero console `width(-1)/height(-1)` warnings, severity heatmap toggle overlay, and hotspot click-to-`flyTo`
  - `EN | हिं` Hindi toggle Devanagari matra clipping check and `375px` mobile layout overflow / hit-target check
---

# Phase 5: Civic Intelligence Map — Verification Report

**Status:** `human_needed`  
**Score:** `5/5` requirements verified (`GAP-01` fixed and regression-tested; live WebGL2/browser checks remain pending)  
**Verified at:** `2026-12-25T04:20:00Z`

## Executive Summary

Phase 5 delivers a well-structured, strictly PII-stripped Civic Intelligence Map stack (`jurisdictions.ts`, `delhi-ncr-localities.ts`, `map-analytics.ts`, `local`/`postgres` repository adapters, `GET /api/public/map`, `CivicMapCanvas.tsx`, `MapWorkspaceClient.tsx`, `IssuePreviewCard.tsx`, `MapFallbackList.tsx`, `AnalystDrawer.tsx`, and full-viewport `/map`). All automated checks (`typecheck`, `typecheck:amplify`, `lint`, `31/31` test files / `154/154` tests) and live production HTTP smoke tests passed.

### Post-Verification Fix (Resolved 2026-12-25)

- **Resolved — GAP-01 (`MAP-02` / `D-05`):** Replaced the single doubly-mounted `localitySearchControl` in [MapFilterBar.tsx](file:///Users/akarsh/Desktop/Project_2/src/components/map/MapFilterBar.tsx) with `renderLocalitySearch('desktop' | 'mobile')` giving distinct refs (`desktopSearchRef`, `mobileSearchRef`) and distinct listbox IDs (`${baseListboxId}-desktop`, `${baseListboxId}-mobile`). `handleOutsidePointer` now closes only when pointerdown is outside **both** containers. Also bumped mobile search clear & Reset Filters buttons to `min-h-12` (`48px`). Added a desktop `pointerdown` → `click` regression test in [MapWorkspaceClient.test.tsx](file:///Users/akarsh/Desktop/Project_2/src/components/map/__tests__/MapWorkspaceClient.test.tsx) (`7/7` passed, `typecheck` / `lint` / `next build` all exit 0).

---

## Requirement Verification Matrix

| Req ID | Requirement Summary | Status | Evidence & Notes |
|--------|---------------------|--------|------------------|
| **MAP-01** | Interactive MapLibre GL JS map centered on Delhi NCR (`ssr: false`, `map.remove()`, OpenFreeMap `positron`, optional `.pmtiles`) | **PASS** *(human browser check pending)* | [CivicMapCanvas.tsx](file:///Users/akarsh/Desktop/Project_2/src/components/map/CivicMapCanvas.tsx) uses `import * as maplibregl from 'maplibre-gl'`, `'maplibre-gl/dist/maplibre-gl.css'`, `react-map-gl/maplibre` with `mapLib={maplibregl}`, `setWorkerUrl()`, WebGL2 guard falling back to `MapFallbackList`, `resolveMapStyleUrl()` allowlist, and `try/catch` `instance.remove()` cleanup. [MapWorkspaceClient.tsx](file:///Users/akarsh/Desktop/Project_2/src/components/map/MapWorkspaceClient.tsx) owns `next/dynamic(() => import('./CivicMapCanvas'), { ssr: false })` inside `'use client'`. Turbopack emitted `.next/static/media/maplibre-gl-worker.1fdwbtk4rs8lc.mjs` (served HTTP `200 application/javascript; charset=UTF-8`). |
| **MAP-02** | Native GeoJSON clustering (`clusterProperties`), zoom-to-expand, and Delhi NCR locality/ward fly-to search | **PASS** | Clustering, zoom-to-expand (`await source.getClusterExpansionZoom(clusterId)`), and distinct desktop/mobile locality comboboxes (`desktopSearchRef`/`mobileSearchRef`, unique `listboxId`s) all pass — desktop `pointerdown` → `click` regression test green (`MapWorkspaceClient.test.tsx`, `7/7`). |
| **MAP-03** | Category, severity, status, jurisdiction filters + preview card linking to `/issues/[id]` | **PASS** | `filterMapFeatures()` handles all 4 filters + reset cleanly; `MapWorkspaceClient` clears selection if active filters hide the selected issue. [IssuePreviewCard.tsx](file:///Users/akarsh/Desktop/Project_2/src/components/map/IssuePreviewCard.tsx) shows local SVG `<img>` preview (or category fallback), distinct `evidenceCount`/`confirmCount`, IST timestamp, `lang="hi"` matra guard, and `/issues/${encodeURIComponent(properties.id)}`. Verified by `MapWorkspaceClient.test.tsx`. |
| **MAP-04** | Advisory Delhi NCR Jurisdiction Routing Hint badge + target SLA window (all 7 agencies) | **PASS** | [jurisdictions.ts](file:///Users/akarsh/Desktop/Project_2/src/core/domain/jurisdictions.ts) defines authoritative `JURISDICTION_SLA_MAP` for `NDMC`, `MCD`, `PWD`, `DJB`, `DDA`, `Noida Authority`, `GMDA` with `isAdvisory: true`, EN/HI names/scopes, target SLA hours, and `formatSlaWindow()`. Explicitly labeled advisory (no live ERP write-back). |
| **MAP-05** | Integrated Analyst Drawer: heatmap toggle, SLA aging buckets, category/agency breakdowns, Top Hotspot Clusters (click-to-`flyTo`), Noise-Reduction KPI | **PASS** *(human browser check pending)* | [AnalystDrawer.tsx](file:///Users/akarsh/Desktop/Project_2/src/components/map/AnalystDrawer.tsx) provides Radix `Sheet` with `useModalScrollLock` + `data-lenis-prevent`, `role="switch"` heatmap toggle feeding separate unclustered `<Source id={HEATMAP_SOURCE_ID}>`, quiet mint `#EAF7F2` KPI card (`61%` noise reduction, `1` merged cluster excluded), 90ms post-open settle guard, 3 Recharts `BarChart` panels (`fontSize: 14` ticks, `h-[200px] w-full min-w-0`), and clickable hotspot clusters. Verified in `map-analytics.test.ts` and `MapWorkspaceClient.test.tsx`. |
| **DATA-03** *(cross-cutting)* | Strictly PII-stripped public map API, excluding merged shadows | **PASS** | [route.ts](file:///Users/akarsh/Desktop/Project_2/src/app/api/public/map/route.ts) returns `Cache-Control: no-store`. Live smoke verified `21` features, `0` merged in `features[]`, `mergedClusterCount: 1`, `noiseReduction: 61%`, `openCount: 18`, `closedCount: 3`, `0` PII keys, and no `INTERNAL-TRIAGE-NOTE-ONLY`. Both `local` and `postgres` (`import 'server-only'`) adapters implement `listPublicMapIssues()` and validate via `PublicMapPayloadSchema.parse()`. |

---

## Locked Decision Verification Matrix (`D-01`–`D-11`)

| Decision | Status | Evidence |
|----------|--------|----------|
| **D-01** (`maplibre-gl@6.23.1` ESM, `react-map-gl@8.1.3` `/maplibre`, `ssr: false`, CSS import, `map.remove()`) | **PASS** | Exact pins in [package.json](file:///Users/akarsh/Desktop/Project_2/package.json); ESM namespace + `mapLib={maplibregl}` + CSS + teardown in [CivicMapCanvas.tsx](file:///Users/akarsh/Desktop/Project_2/src/components/map/CivicMapCanvas.tsx); `dynamic(..., { ssr: false })` in [MapWorkspaceClient.tsx](file:///Users/akarsh/Desktop/Project_2/src/components/map/MapWorkspaceClient.tsx). |
| **D-02** (OpenFreeMap `positron` default + `NEXT_PUBLIC_MAP_STYLE_URL` allowlist) | **PASS** | `DEFAULT_MAP_STYLE_URL` & `isSafeMapStyleUrl()` in [map-analytics.ts](file:///Users/akarsh/Desktop/Project_2/src/core/domain/map-analytics.ts); documented in [.env.example](file:///Users/akarsh/Desktop/Project_2/.env.example). |
| **D-03** (Full-viewport `/map`, no tall footer, `data-lenis-prevent`, `LocalDemoPill`) | **PASS** | [page.tsx](file:///Users/akarsh/Desktop/Project_2/src/app/map/page.tsx) renders `PublicHeader` + `h-[calc(100vh-4rem)] min-h-[520px]` without `PublicFooter`; `data-lenis-prevent` on wrapper/canvas without direct `lenis.start()`/`lenis.stop()` hover race; `LocalDemoPill` rendered conditionally. |
| **D-04** (Native GeoJSON clustering + `clusterProperties` + `getClusterExpansionZoom()`) | **PASS** | Separate unclustered heatmap `<Source>` and clustered `<Source>` in [CivicMapCanvas.tsx](file:///Users/akarsh/Desktop/Project_2/src/components/map/CivicMapCanvas.tsx). |
| **D-05** (12-locality Delhi NCR gazetteer fly-to search + `prefers-reduced-motion`) | **PASS** | Resolved via distinct `desktopSearchRef`/`mobileSearchRef` and unique listbox IDs in [MapFilterBar.tsx](file:///Users/akarsh/Desktop/Project_2/src/components/map/MapFilterBar.tsx); regression-tested (`pointerdown` → `click` triggers `flyTo`). |
| **D-06** (Desktop filter strip, count pill, Reset, mobile Filters `Sheet`) | **PASS** *(minor polish note)* | Desktop strip + mobile `Sheet` (`min-h-12` primary buttons/selects) present. Minor: mobile search clear button, mobile Reset button, and `List view`/`Map view` button use `min-h-9` (36px) rather than `min-h-12` (48px). |
| **D-07** (Floating preview card, local SVG, `evidenceCount` vs `confirmCount`, IST, advisory hint, `/issues/[id]`) | **PASS** | [IssuePreviewCard.tsx](file:///Users/akarsh/Desktop/Project_2/src/components/map/IssuePreviewCard.tsx) matches all requirements; `encodeURIComponent(properties.id)` used; mobile close target is `min-h-12 min-w-12`. |
| **D-08** (Authoritative `JURISDICTION_SLA_MAP` for 7 agencies) | **PASS** | [jurisdictions.ts](file:///Users/akarsh/Desktop/Project_2/src/core/domain/jurisdictions.ts) covers all 7 agencies. |
| **D-09** (Toggleable Analytics Drawer: heatmap, mint KPI, SLA buckets, category/agency Recharts, hotspots click-to-`flyTo`) | **PASS** | [AnalystDrawer.tsx](file:///Users/akarsh/Desktop/Project_2/src/components/map/AnalystDrawer.tsx) implements all 5 sections with `data-lenis-prevent` and `createdAtIso`-based SLA aging buckets. |
| **D-10** (`listPublicMapIssues()` in local & postgres + `GET /api/public/map` excluding merged shadows) | **PASS** | Implemented in [ports/index.ts](file:///Users/akarsh/Desktop/Project_2/src/core/ports/index.ts), [local/index.ts](file:///Users/akarsh/Desktop/Project_2/src/core/adapters/local/index.ts), [postgres/index.ts](file:///Users/akarsh/Desktop/Project_2/src/core/adapters/postgres/index.ts), and [route.ts](file:///Users/akarsh/Desktop/Project_2/src/app/api/public/map/route.ts). |
| **D-11** (Full symmetric EN/HI copy, `lang="hi"`, Western numerals) | **PASS** | Symmetric `en.map` and `hi.map` in [dictionaries.ts](file:///Users/akarsh/Desktop/Project_2/src/lib/i18n/dictionaries.ts); `hasDevanagari()` guards on titles and secondary locality names; Western numerals preserved. *(Minor note: `List view` / `Map view` and `सूची दृश्य` / `मैप दृश्य` live inline in `MapWorkspaceClient.tsx` rather than `dictionaries.ts`.)* |

---

## Security & UI-SPEC Hygiene Audit

| Check | Result | Notes |
|-------|--------|-------|
| `font-medium` / `font-bold` in `src/components/map`, `src/app/map`, `src/components/ui` | **CLEAN** | Strictly `400` (`font-normal`) and `600` (`font-semibold`). |
| Typography scale (`14/16/24/36px`, no `text-xs`/`text-lg`/`text-xl`/`text-3xl`/arbitrary sizes) | **CLEAN** | All `text-[` grep hits were CSS color variables (`text-[var(--mint-ink)]`, etc.). MapLibre canvas `cluster-count` uses `'text-size': 13` (WebGL glyph, not CSS). |
| `dangerouslySetInnerHTML`, `eval(`, `new RegExp` | **CLEAN** | None found in Phase 5 domain, API, or component files. |
| Unencoded `/issues/${...}` links | **CLEAN** | All links use `/issues/${encodeURIComponent(properties.id)}`. |
| `overflow-hidden` on sticky ancestors / map workspace | **CLEAN** | Uses `overflow-x-clip`. |
| `lenis.start()` / `lenis.stop()` hover race | **CLEAN** | Uses `data-lenis-prevent` only (plus `useModalScrollLock` on Radix `Sheet`s). |
| `NEXT_PUBLIC_` secrets | **CLEAN** | Only non-secret `NEXT_PUBLIC_MAP_STYLE_URL`, validated via `isSafeMapStyleUrl()`. |
| `middleware.ts` / `.eslintrc.*` | **CLEAN** | None present. |
| `max(1.5` in `src/` | **CLEAN** | None present. |
| `import 'server-only'` in Postgres adapter | **PASS** | Line 1 of [postgres/index.ts](file:///Users/akarsh/Desktop/Project_2/src/core/adapters/postgres/index.ts). |
| Mobile `48px` (`min-h-12`) hit targets | **MINOR NOTE** | Primary controls pass (`Filters`, `Analytics`, `IssuePreviewCard` close, Sheet controls, CTA, hotspots, locality options). Minor secondary controls use `min-h-9` (36px): search clear button (`MapFilterBar.tsx:206`), mobile Reset (`MapFilterBar.tsx:456`), and `List view`/`Map view` toggle (`MapWorkspaceClient.tsx:194`). |
| Duplicate DOM `id` / shared `ref` | **CLEAN** | Resolved — distinct `desktop`/`mobile` refs and listbox IDs verified by regression test. |

---

## Independent Verification Command Outputs

### 1. Typecheck, Amplify Typecheck, ESLint & Full Vitest Suite
```text
Command: npm run typecheck && npm run typecheck:amplify && npm run lint && npm test
Exit code: 0
- tsc --noEmit: passed
- tsc --noEmit -p amplify/tsconfig.json: passed
- eslint: passed (0 errors, 0 warnings)
- vitest run: 31 passed (31) test files, 154 passed (154) tests (2.30s)
  (including map-analytics.test.ts: 10/10, public-map.test.ts: 1/1, MapWorkspaceClient.test.tsx: 6/6)
```

### 2. Built Artifacts & Live Production HTTP Smoke Test
```text
Command: next start -p 3019 (NODE_ENV=production ALLOW_DEMO_FALLBACK=true SESSION_SECRET=<32+ chars>)
{
  "mapStatus": 200,
  "hasCivicLens": true,
  "apiStatus": 200,
  "cacheControl": "no-store",
  "features": 21,
  "merged": 0,
  "mergedClusterCount": 1,
  "noiseReduction": "61%",
  "openCount": 18,
  "closedCount": 3,
  "piiKeys": 0,
  "hasInternalNoteString": false,
  "workerStatus": 200,
  "workerContentType": "application/javascript; charset=UTF-8"
}
Emitted worker: .next/static/media/maplibre-gl-worker.1fdwbtk4rs8lc.mjs (506,836 bytes)
```

---

## Gaps to Close Before Passing Phase 5

1. **Fix `GAP-01` in `src/components/map/MapFilterBar.tsx`:**
   - Extract `LocalitySearchCombobox` as a local/sub component (or render a single responsive instance positioned cleanly across desktop and mobile, or give desktop and mobile instances independent `useRef` + `useId()`), so `handleOutsidePointer` checks the active container ref and `id={listboxId}` is unique in the DOM.
   - Add a regression test in `src/components/map/__tests__/MapWorkspaceClient.test.tsx` that types `"Rajiv"` into the desktop locality search combobox, fires `pointerdown` + `click` on `"Connaught Place / Rajiv Chowk"`, and asserts `mock-civic-map` receives the expected `data-flyto` coordinates (`77.2195,28.6328,14.5`).
2. **Optional minor polish (non-blocking):**
   - Bump mobile `clearLocalitySearch`, mobile `Reset Filters`, and `MapWorkspaceClient` `List view`/`Map view` buttons from `min-h-9` to `min-h-12 md:min-h-9`.
   - Move `List view` / `Map view` (`सूची दृश्य` / `मैप दृश्य`) labels into `src/lib/i18n/dictionaries.ts`.

---

## Human Verification Checklist (Per `05-VALIDATION.md` & `01-VALIDATION.md`)

After closing `GAP-01`, verify in a live browser before signing off Phase 5:
1. Visit `/map`: confirm OpenFreeMap `positron` tiles load in WebGL2, Delhi NCR clusters render with legible counts (`Noto Sans Bold`), and wheel-zooming the map does **not** scroll the page (`data-lenis-prevent`).
2. Click a cluster bubble to verify zoom-to-expand (`getClusterExpansionZoom()`); search `"Rajiv"` and click `"Connaught Place / Rajiv Chowk"` on desktop to verify `flyTo`.
3. Click the Rajiv Chowk (`dl-rd-001`) pin to verify the preview card, local SVG image, advisory `NDMC` + `24h (1d)` SLA hint, and `/issues/dl-rd-001` link.
4. Open the **Analytics** drawer: verify zero Recharts `width(-1)/height(-1)` console warnings, toggle **Severity Heatmap** on/off, click a Top Hotspot Cluster to verify `flyTo`, and confirm page scroll unlocks cleanly after closing the drawer.
5. Toggle `EN | हिं`, inspect Devanagari matra clearance on labels/badges/drawer titles, resize to `375px` to confirm zero horizontal overflow, and verify `prefers-reduced-motion: reduce` makes `flyTo` / `easeTo` jump with `duration: 0`.
