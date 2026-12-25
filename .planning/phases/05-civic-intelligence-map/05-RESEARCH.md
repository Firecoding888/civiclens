# Phase 5: Civic Intelligence Map — Research

**Researched:** 2026-12-25
**Domain:** Interactive MapLibre GL JS v6 + `react-map-gl` v8 + Recharts v3 Public Civic Intelligence Map (`/map`), Delhi NCR Clustering, Advisory Jurisdiction Routing Hints, and Analyst Drawer (`MAP-01`–`MAP-05`)
**Confidence:** HIGH (live npm metadata, live OpenFreeMap curl probe, live `tsx` seed dataset analysis, and direct source inspection of `src/core/`, `src/db/schema.ts`, `src/components/`, and `src/app/`)

---

## User Constraints

*(Copied verbatim from `.planning/phases/05-civic-intelligence-map/05-CONTEXT.md`)*

### Locked Decisions (`D-01`–`D-11`)

- **D-01:** Use **`maplibre-gl@6.23.1`** (ESM-only namespace import `import * as maplibregl from 'maplibre-gl'`) + **`react-map-gl@8.1.3`** (`from 'react-map-gl/maplibre'`) loaded strictly via `next/dynamic(..., { ssr: false })` with `'maplibre-gl/dist/maplibre-gl.css'` imported inside the map client component and explicit `map.remove()` cleanup on unmount.
- **D-02:** Default basemap style is **OpenFreeMap `positron`** (`https://tiles.openfreemap.org/styles/positron`), parameterized by optional non-secret `NEXT_PUBLIC_MAP_STYLE_URL` (supporting future S3 `.pmtiles` self-hosting without code changes).
- **D-03:** Full-height public workspace (`h-[calc(100vh-4rem)]` beneath `PublicHeader`, no tall scrolling footer pushing controls off-screen), wrapping the map canvas in `data-lenis-prevent` (and pausing Lenis cleanly on map container hover/wheel) so map wheel zoom works natively without moving the page. Render a subtle floating `LocalDemoPill` chip in the corner when in local/mock mode.
- **D-04:** Use MapLibre's **native GeoJSON clustering** (`cluster: true`, `clusterMaxZoom: 14`, `clusterRadius: 50`) with `clusterProperties` computing `maxSeverity`, `highSeverityCount`, and `totalEvidence`, plus click-to-expand via `getClusterExpansionZoom()`.
- **D-05:** Provide an instant **Delhi NCR locality/ward fly-to search** backed by a deterministic curated gazetteer module (`src/core/domain/delhi-ncr-localities.ts` covering Connaught Place / Rajiv Chowk, Lajpat Nagar, Rohini, Dwarka, Sector 62 Noida, Gurugram, Karol Bagh, Saket, Hauz Khas, Mayur Vihar, India Gate, Vasant Kunj) — zero external geocoder dependency or billing keys. Respect `prefers-reduced-motion` (`duration: 0` on `flyTo` / `easeTo` when reduced motion matches).
- **D-06:** Floating top filter strip supports **Category**, **Severity** (`All`, `3+ Moderate+`, `4+ High+`, `5 Critical`), **Status**, and **Jurisdiction** filters + live count pill + `"Reset Filters"`. On mobile (`< 768px`), collapse filters into a compact `Filters` drawer/popover button (`min-h-12` hit target) so the map canvas stays usable.
- **D-07:** Clicking an unclustered issue pin opens a sleek **floating issue preview card** (bottom-right/side on desktop, bottom card on mobile) showing local SVG evidence preview, title (`lang="hi"` matra-safe), category/status/severity pills, `evidenceCount` vs `confirmCount`, updated IST timestamp, **advisory Jurisdiction Routing Hint badge + target SLA window**, and `View Evidence Timeline` → `/issues/[encodeURIComponent(id)]`.
- **D-08:** Define a single authoritative `JURISDICTION_SLA_MAP` (`src/core/domain/jurisdictions.ts`) covering all 7 Delhi NCR agencies (`NDMC`, `MCD`, `PWD`, `DJB`, `DDA`, `Noida Authority`, `GMDA`) with target SLA hours, EN/HI display names, and advisory scope labels (explicitly tagged as advisory routing hints — no live municipal ERP write-back).
- **D-09:** Toggleable **Analytics Drawer** (right-side overlay/sheet with `data-lenis-prevent`, accessible to both Civic Analysts and public visitors) containing:
  1. **Severity-weighted heatmap layer toggle** (`type="heatmap"`, toggled cleanly via GeoJSON source layer).
  2. **Live Duplicate Consolidation / Noise-Reduction KPI** (quiet mint `#EAF7F2` card).
  3. **SLA Aging Buckets** (`<24h`, `1–3d`, `3–7d`, `>7d`) chart via `recharts@3.11.3` (computed across open issues relative to reference/current time).
  4. **Category & Agency Breakdown** charts via `recharts@3.11.3`.
  5. **Top Hotspot Clusters** list sorted by severity + evidence weight with **click-to-`flyTo`** directly on the map.
- **D-10:** Add `listPublicMapIssues()` to `IssueRepository` (both `local` & `postgres` adapters) and expose `GET /api/public/map` returning strictly PII-stripped GeoJSON `FeatureCollection` + analytics summary (`exclude` merged shadow issues from active pins while counting them in noise reduction!).
- **D-11:** Add full `EN | हिं` bilingual copy for map chrome, filters, locality search placeholder, routing hint labels, SLA buckets, heatmap toggle, Analytics Drawer, and empty/error states while preserving authentic EN/HI/Hinglish titles (`lang="hi"`) and Western numerals (`0–9`).

### Claude's Discretion

- Exact cluster bubble sizing/color stops harmonized with CivicLens tokens (`#1D4ED8` blue default, `#C2410C` orange high severity, `#B91C1C` critical) and clean fallback state if WebGL2 fails in headless/restricted browsers (graceful card listing matching issues with link to timelines!).
- Exact Recharts `ResponsiveContainer` heights & minimalist styling (`#1D4ED8`, `#115E48`, `#C2410C`, `#0F1E3A`).
- Exact `map.remove()` ref cleanup and error boundary handling for tile network failures (still show pins/list if basemap tiles temporarily fail!).

### Deferred Ideas

- S3-hosted self-contained Delhi NCR `.pmtiles` archive (wire `NEXT_PUBLIC_MAP_STYLE_URL` env hook now; optional archive upload deferred to Phase 10/post-hackathon).
- Separate third authenticated Analyst dashboard (explicitly out of scope for v1).
- CSV/GeoJSON export from Analytics Drawer (deferred to v2 `EXP-01`).

---

## Project Constraints (from GEMINI.md)

- **Stack:** Next.js `16.5.3` (App Router), React `19.3.1`, TypeScript `^5.9.3` (pinned `<6.1.0`), Tailwind CSS v4 (`@theme inline`), shadcn/ui (`--base radix`), GSAP (`@gsap/react`), Lenis (`1.3.32`), MapLibre GL JS + `react-map-gl`.
- **Architecture:** Strictly isolate UI from DB/AWS SDK calls via Ports & Adapters (`src/core/ports/`, `src/core/adapters/local/`, `src/core/adapters/postgres/`). Local demo mode must work identically with zero AWS credentials or Docker.
- **Design System (`01-UI-SPEC.md`):** Light-only 60/30/10 palette (`#F8FAFC`, `#FFFFFF`, `#0F1E3A`, `#475569`, `#E2E8F0`, `#EAF7F2`/`#115E48`, `#1D4ED8`, `#FFF7ED`/`#C2410C`, `#B91C1C`). Exactly 4 type sizes (`14/16/24/36`) and 2 weights (`400`/`600`). `tabular-nums` + Western numerals (`0–9`) in both `EN` and `हिं`. `lang="hi"` / `leading-[1.5]` for Devanagari matra safety. `min-h-12` (`48px`) hit targets on mobile controls.
- **Scroll & Motion:** `overflow-x: clip` (never `overflow: hidden`) on sticky ancestors; `data-lenis-prevent` on map canvas and scrollable overlays/drawers (`SheetContent` already has `data-lenis-prevent` at [sheet.tsx](file:///Users/akarsh/Desktop/Project_2/src/components/ui/sheet.tsx#L63)); `useModalScrollLock` when drawers open; respect `prefers-reduced-motion` (`duration: 0` on `flyTo`/`easeTo`).
- **Next.js 16 rule (`AGENTS.md`):** Read relevant `node_modules/next/dist/docs/` before writing code if unsure about App Router/Turbopack behavior. Never call `next/dynamic(..., { ssr: false })` directly inside a Server Component.

---

## Architectural Responsibility Map

| Layer | Files | Responsibility |
|-------|-------|----------------|
| **Pure Domain** (zero React/Node/AWS) | `src/core/domain/jurisdictions.ts` | Authoritative `JURISDICTION_SLA_MAP` (7 agencies, SLA hours, EN/HI names, advisory scope labels) + helper `getJurisdictionRoutingHint(j)`. |
| | `src/core/domain/delhi-ncr-localities.ts` | Deterministic curated gazetteer (12 Delhi NCR localities/wards with `lat`, `lng`, `zoom`, EN/HI labels, aliases) + `searchLocalities(query)`. |
| | `src/core/domain/map-dto.ts` | Zod schemas for `MapIssueProperties`, `MapFeature`, `PublicMapFeatureCollection`, `MapAnalyticsSummary`, `PublicMapPayload`, and `isSafeMapStyleUrl()`. |
| | `src/core/domain/map-analytics.ts` | Pure filter engine (`filterMapFeatures`), `computeSlaAgingBuckets`, `computeCategoryBreakdown`, `computeAgencyBreakdown`, `computeHotspotClusters`, `computeMapAnalytics`, `toGeoJsonFeatureCollection`. |
| **Ports & Adapters** | `src/core/ports/index.ts` | Extend `IssueRepository` with `listPublicMapIssues(options?)`. |
| | `src/core/adapters/local/index.ts` | Implement `listPublicMapIssues()` from `getLocalStore()` — excludes `workflowStatus === 'merged'` from GeoJSON features while reporting merged count & `noiseReductionPercent`. |
| | `src/core/adapters/postgres/index.ts` | Implement `listPublicMapIssues()` via Drizzle query on `canonicalIssues` + earliest `publicAssetPath` from `evidenceItems`, zero PII columns selected. |
| **API Route** | `src/app/api/public/map/route.ts` | Public read-only `GET /api/public/map` (`Cache-Control: no-store`), parses optional `lang=en|hi`, returns strictly validated `PublicMapPayload`. |
| **Server Component Page** | `src/app/map/page.tsx` | Fetches initial `PublicMapPayload` + `getActiveAdapterModes().isDemoMode` server-side; renders `PublicHeader` (`h-16`) + `MapWorkspaceClient` (`h-[calc(100vh-4rem)]`). NO `ssr: false` dynamic import here! |
| **Client Map Islands** | `src/components/map/MapWorkspaceClient.tsx` | `'use client'` orchestrator owning filter state, selected issue, analytics drawer state, heatmap toggle, locality search `flyTo` ref, `useLenis()` wheel/hover pause, and **`dynamic(() => import('./CivicMapCanvas'), { ssr: false })`**. |
| | `src/components/map/CivicMapCanvas.tsx` | `'use client'` MapLibre v6 + `react-map-gl/maplibre` canvas, `setWorkerUrl`, WebGL2 detection, GeoJSON source with `cluster` + `clusterProperties`, `heatmap` layer, cluster click `getClusterExpansionZoom()`, pin click handler, tile-error banner, explicit `map.remove()` cleanup. |
| | `src/components/map/MapFallbackList.tsx` | Graceful non-WebGL2 / restricted-browser card list preserving filters, routing hints, analytics drawer, and `/issues/[id]` links. |
| | `src/components/map/MapFilterBar.tsx` | Floating desktop filter strip (Category, Severity, Status, Jurisdiction, Locality Fly-To, Count, Reset) + mobile `< 768px` compact `Filters` Sheet (`min-h-12`). |
| | `src/components/map/IssuePreviewCard.tsx` | Floating preview card with local SVG `<img>`, matra-safe `lang="hi"` title, badges, `evidenceCount` vs `confirmCount`, IST timestamp, advisory `JurisdictionRoutingHint` + SLA window, and `/issues/[encodeURIComponent(id)]` CTA. |
| | `src/components/map/AnalyticsDrawer.tsx` | Right-side Radix `Sheet` (`data-lenis-prevent`, `useModalScrollLock`) with heatmap toggle, mint Noise-Reduction KPI card, Recharts SLA aging / category / agency charts, and clickable Top Hotspot Clusters (`flyTo`). |
| **i18n** | `src/lib/i18n/dictionaries.ts` | Add `map` section in both `en` and `hi` dictionaries (chrome, filters, localities, agencies, SLA buckets, heatmap, drawer, empty/error/fallback copy). |

---

## Standard Stack & Live Package Verification

*(Read-only `npm view` checks executed 2026-12-25; NO packages installed.)*

| Package | Context/Plan Target | Live npm Latest | Installed in `package.json`? | Peer Dependencies & Compatibility | Lifecycle Scripts (`postinstall`/`install`) |
|---------|--------------------|-----------------|------------------------------|-----------------------------------|--------------------------------------------|
| `maplibre-gl` | `6.23.1` | `6.23.1` ✅ | Not yet | No peerDeps; bundles `@types/geojson@^7946.0.16` as direct dep! Engines: `node >=16.14.0`, `npm >=8.1.0`. | None (`postinstall`/`install` absent) |
| `react-map-gl` | `8.1.3` (`D-01`) | **`8.2.0`** ⚠️ *(see note)* | Not yet | `react >=16.3.0`, `react-dom >=16.3.0`, `maplibre-gl >=1.13.0`, `mapbox-gl >=1.13.0` (optional in practice via `/maplibre` subpath). Deps: `@vis.gl/react-maplibre`, `@vis.gl/react-mapbox`. | None |
| `recharts` | `3.11.3` | `3.11.3` ✅ | Not yet | `react ^16.8 \|\| ^17 \|\| ^18 \|\| ^19`, `react-dom ^16..19`, `react-is ^16..19`, `@types/react *`. Engines: `node >=18`. | None (`postinstall`/`install` absent) |
| `@types/geojson` | *(optional)* | `7946.0.16` | Not yet | Zero deps; **already installed transitively via `maplibre-gl@6.23.1`**. | None |

**Version note (discrepancy reported honestly):** `05-CONTEXT.md` `D-01` and `STACK.md` specify `react-map-gl@8.1.3`. Live npm latest is `8.2.0` (identical peerDependency ranges, wraps `@vis.gl/react-maplibre@8.2.0`). Install **`maplibre-gl@6.23.1 react-map-gl@8.1.3 recharts@3.11.3`** to honor locked `D-01` strictly (note: `8.1.3` and `8.2.0` both expose `./maplibre` with ESM + CJS + `.d.ts`). Adding `@types/geojson@7946.0.16` explicitly is unnecessary under npm hoisting because `maplibre-gl@6.23.1` lists `"@types/geojson": "^7946.0.16"` in `dependencies`, though adding it to `devDependencies` is harmless if strict TS/lint ever flags a transitive type import.

**Verified existing workspace versions (`package.json`):** `next@^16.5.3`, `react@^19.3.1`, `react-dom@^19.3.1`, `typescript@^5.9.3`, `zod@^4.6.7`, `lenis@^1.3.32`, `radix-ui@^1.9.1`, `lucide-react@^1.96.0`, `vitest@^5.1.2`.

**Exact install command for Wave 1 of Phase 5:**
```bash
npm install maplibre-gl@6.23.1 react-map-gl@8.1.3 recharts@3.11.3
```

---

## Package Legitimacy Audit

- `maplibre-gl@6.23.1` — Verified live on npm; official MapLibre project (`./dist/maplibre-gl.mjs`, `./dist/maplibre-gl.d.ts`, `./dist/*` exports); **no `postinstall`/`install` scripts**; no native binary addons in `dependencies`.
- `react-map-gl@8.1.3` (and `8.2.0`) — Verified live on npm; official vis.gl wrapper delegating `./maplibre` strictly to `@vis.gl/react-maplibre`; **no `scripts` field** (zero lifecycle hooks).
- `recharts@3.11.3` — Verified live on npm; official Recharts v3 with React 19 peer range; **no `postinstall`/`install` scripts** (only `prepare: "husky || true"` which npm skips for consumers).
- *Note:* An external slopcheck CLI is not available in this workspace environment; legitimacy verified via read-only `npm view` metadata and official package dependency graphs.

---

## Technical Deep Dive

### 1. MapLibre GL JS v6 + `react-map-gl` v8 + Next.js 16 (Turbopack)

1. **Subpath & ESM-only imports (verified via `npm view` exports):**
   - `maplibre-gl@6.23.1` exports **only** `"import": "./dist/maplibre-gl.mjs"` (NO CommonJS/UMD, NO default export). Always use:
     ```ts
     import * as maplibregl from 'maplibre-gl';
     import 'maplibre-gl/dist/maplibre-gl.css';
     import Map, {
       Layer,
       NavigationControl,
       ScaleControl,
       Source,
       type LayerProps,
       type MapLayerMouseEvent,
       type MapRef,
     } from 'react-map-gl/maplibre';
     ```
   - Pass **`mapLib={maplibregl}`** explicitly on `<Map>` (even though `react-map-gl/maplibre` can auto-import, passing `mapLib={maplibregl}` guarantees a single ESM module instance shared with `setWorkerUrl` and `maplibregl.GeoJSONSource`!).

2. **CRITICAL — MapLibre v6 Web Worker Configuration (`setWorkerUrl`):**
   - MapLibre GL JS v6 ships a **separated worker file** (`maplibre-gl/dist/maplibre-gl-worker.mjs`). Under bundlers like Next.js **Turbopack** / Webpack, `import.meta.url` inside the library can fail to resolve the worker path at runtime, producing a blank map or worker error.
   - Configure once client-side before `<Map>` mounts:
     ```ts
     if (typeof window !== 'undefined') {
       maplibregl.setWorkerUrl(
         new URL('maplibre-gl/dist/maplibre-gl-worker.mjs', import.meta.url).toString(),
       );
     }
     ```
   - **Verification mandate:** During Phase 5 execution, **smoke-test in `next dev` (Turbopack) AND `next build`** — if Turbopack rejects `new URL('maplibre-gl/dist/maplibre-gl-worker.mjs', import.meta.url)`, fallback cleanly to copying `maplibre-gl-worker.mjs` into `public/vendor/maplibre-gl-worker.mjs` via a build check or static script and calling `maplibregl.setWorkerUrl('/vendor/maplibre-gl-worker.mjs')`. Check console for zero worker 404 / MIME errors!

3. **CRITICAL — `next/dynamic(..., { ssr: false })` placement in Next.js 16:**
   - Calling `dynamic(..., { ssr: false })` directly inside Server Component `src/app/map/page.tsx` **fails the Next.js 16 build**.
   - Place it inside `'use client'` `src/components/map/MapWorkspaceClient.tsx`:
     ```tsx
     const CivicMapCanvas = dynamic(() => import('./CivicMapCanvas'), {
       ssr: false,
       loading: () => <MapCanvasSkeleton />,
     });
     ```

4. **Native GeoJSON Clustering (`D-04`) + `getClusterExpansionZoom()` Promise Signature:**
   - In MapLibre GL JS **v5 and v6**, `GeoJSONSource.getClusterExpansionZoom(clusterId)` returns **`Promise<number>`** (NOT a Node-style callback!). Always `await` or `.then()` it:
     ```ts
     const source = mapRef.current?.getMap().getSource(SOURCE_ID) as
       | maplibregl.GeoJSONSource
       | undefined;
     if (!source || typeof clusterId !== 'number') return;
     const zoom = await source.getClusterExpansionZoom(clusterId);
     mapRef.current?.getMap().easeTo({
       center: coords,
       zoom: Math.min(zoom, 17),
       duration: prefersReducedMotion ? 0 : 450,
     });
     ```
   - Exact `clusterProperties` expression syntax for `<Source>`:
     ```ts
     cluster={true}
     clusterMaxZoom={14}
     clusterRadius={50}
     clusterProperties={{
       maxSeverity: ['max', ['get', 'severity']],
       highSeverityCount: ['+', ['case', ['>=', ['get', 'severity'], 4], 1, 0]],
       totalEvidence: ['+', ['get', 'evidenceCount']],
     }}
     ```
   - Cluster bubble colors harmonized with CivicLens tokens:
     - Default (`maxSeverity < 4`): `#1D4ED8` (Primary Blue)
     - High severity (`maxSeverity === 4`): `#C2410C` (Civic Orange)
     - Critical (`maxSeverity >= 5`): `#B91C1C` (Destructive/Critical Red)
   - Note: `cluster_id` and `point_count` are auto-generated by MapLibre on cluster features. Always guard `onClick` with `features?.[0]?.properties?.cluster === true`.

5. **Severity-Weighted Heatmap Layer (`D-09`):**
   - **Important:** Do NOT run the `heatmap` layer on the **clustered** GeoJSON source! Clustered sources replace individual points with cluster centroids, distorting heatmap density. Use a **second unclustered `<Source id="issues-heatmap-source" type="geojson" data={featureCollection}>`** mounted only when `showHeatmap === true` (or toggled via `layout={{ visibility: showHeatmap ? 'visible' : 'none' }}`).
   - Exact MapLibre v6 heatmap paint spec:
     ```ts
     const heatmapLayer: LayerProps = {
       id: 'issues-heatmap',
       type: 'heatmap',
       source: 'issues-heatmap-source',
       paint: {
         'heatmap-weight': [
           'interpolate',
           ['linear'],
           ['+', ['get', 'severity'], ['*', 0.35, ['get', 'evidenceCount']]],
           1, 0.2,
           4, 0.65,
           7, 1,
         ],
         'heatmap-intensity': ['interpolate', ['linear'], ['zoom'], 9, 0.8, 15, 2.2],
         'heatmap-color': [
           'interpolate',
           ['linear'],
           ['heatmap-density'],
           0, 'rgba(29, 78, 216, 0)',
           0.2, 'rgba(29, 78, 216, 0.28)',
           0.45, 'rgba(17, 94, 72, 0.45)',
           0.7, 'rgba(194, 65, 12, 0.68)',
           1, 'rgba(185, 28, 28, 0.85)',
         ],
         'heatmap-radius': ['interpolate', ['linear'], ['zoom'], 9, 24, 15, 48],
         'heatmap-opacity': 0.72,
       },
     };
     ```

6. **WebGL2 Detection, Tile Error Handling & Cleanup:**
   - MapLibre v6 **dropped WebGL1 completely**. Detect before mounting `<Map>`:
     ```ts
     export function isWebGL2Supported(): boolean {
       if (typeof document === 'undefined') return false;
       try {
         const canvas = document.createElement('canvas');
         return Boolean(canvas.getContext('webgl2'));
       } catch {
         return false;
       }
     }
     ```
   - If unsupported, render `MapFallbackList` cleanly (no crash, no blank screen!).
   - On `onError` from `<Map>`, set a non-blocking `tileError` warning pill and keep pins / fallback list accessible.
   - Explicit teardown on unmount (prevents React 19 Strict Mode `Too many active WebGL contexts` leaks):
     ```ts
     useEffect(() => {
       return () => {
         const instance = mapRef.current?.getMap();
         if (instance) {
           try {
             instance.remove();
           } catch {
             // react-map-gl may have already detached the map during unmount
           }
         }
         mapRef.current = null;
       };
     }, []);
     ```
     *Note:* `react-map-gl` calls `map.remove()` on unmount itself, and MapLibre v6 cleans up popups inside `map.remove()`. Wrapping our defensive cleanup in `try/catch` (checking `!instance._removed` or catching double-remove) guarantees zero leak and zero runtime error under React 19 Strict Mode!

7. **Lenis Scroll Isolation (`D-03`, `FND-03`):**
   - Attach `data-lenis-prevent` on the outer map canvas container AND pause Lenis cleanly on pointer enter / resume on pointer leave (plus cleanup on unmount via `useLenis()`). Never read `window.matchMedia` during SSR render — read inside `useEffect` or click handlers before calling `flyTo`/`easeTo` (`duration: prefersReduced ? 0 : 750`).
   - Also keep `PublicHeader` height `h-16` (`4rem`, confirmed at [PublicHeader.tsx](file:///Users/akarsh/Desktop/Project_2/src/components/layout/PublicHeader.tsx#L35)) and root map wrapper `h-[calc(100vh-4rem)] min-h-[520px] w-full overflow-x-clip`.

---

### 2. OpenFreeMap `positron` Basemap & AWS Location Service Trade-off

- **Live reachability check (2026-12-25):**
  `curl -fsS --max-time 8 -I "https://tiles.openfreemap.org/styles/positron"` returned **`HTTP/2 200`**, `content-type: application/json`, `access-control-allow-origin: *`, `cache-control: max-age=86400, public`, served via Cloudflare (`cf-ray: ...-DEL`).
- **Env configuration (`D-02`):** Read `process.env.NEXT_PUBLIC_MAP_STYLE_URL` with fallback to `'https://tiles.openfreemap.org/styles/positron'`, validated through `isSafeMapStyleUrl()` (see Security Domain below). Note: document `NEXT_PUBLIC_MAP_STYLE_URL` in `.env.example` (never store secrets there!).
- **Hackathon rubric trade-off (AWS Location Service vs OpenFreeMap):** OpenFreeMap `positron` requires zero billing key, zero IAM setup, and matches CivicLens's minimalist light palette. Self-hosted S3 `.pmtiles` (`NEXT_PUBLIC_MAP_STYLE_URL`) is wired via env hook for zero-third-party-outage resilience if needed in Phase 10. Amazon Location Service Maps v2 is an optional alternative for maximum AWS-service footprint, but introduces API-key/IAM signing overhead and usage billing beyond the free tier—OpenFreeMap remains the locked choice (`D-02`).

---

### 3. Recharts `3.11.3` with React 19 Inside Radix `Sheet`

- **Exact imports:**
  ```ts
  import {
    Bar,
    BarChart,
    Cell,
    ResponsiveContainer,
    Tooltip,
    XAxis,
    YAxis,
  } from 'recharts';
  ```
- **Avoid `-1` width/height console warning inside Radix `Sheet` animations:**
  Recharts v3's `ResponsiveContainer` uses `ResizeObserver` and emits `The width(-1) and height(-1) of chart should be greater than 0` when measured during the first animating frame of a Radix `Sheet`!
  **Fix (use both):**
  1. Give the direct parent an explicit height (`className="h-[200px] w-full min-w-0"`), AND pass `minWidth={0}` on `<ResponsiveContainer width="100%" height={200} minWidth={0}>`.
  2. Delay chart render until `open` has settled (~80ms `setTimeout` inside `useEffect`, reset on close, with a subtle `Skeleton` placeholder matching `h-[200px]`).
- **Palette:** `#1D4ED8` (Primary Blue — category bars), `#115E48` (Mint Ink — resolved / SLA `<24h`), `#C2410C` (Civic Orange — aging `3–7d` / `>7d` or high severity), `#0F1E3A` (Deep Navy — axis labels / tooltip titles). Set `isAnimationActive={!prefersReducedMotion}` on `<Bar>`!
- **Hit targets & accessibility:** Give every Recharts container an accessible `aria-label` wrapper and pair with tabular-nums numeric summaries so screen readers don't rely solely on SVG bars.

---

### 4. Live Delhi NCR Seed Dataset Audit (Verified via `npx tsx`)

From [delhi-ncr.ts](file:///Users/akarsh/Desktop/Project_2/src/core/seed/delhi-ncr.ts) (`buildDelhiNcrSeed()`):

| Metric | Exact Value |
|--------|-------------|
| Total canonical issues | **22** (`21` active + **`1` merged**: `dl-cp-004-merged` → `dl-cp-002`) |
| Total evidence items (active) | **54** (`dl-cp-004-merged` has `0` direct evidence; items preserved on `dl-cp-002`) |
| Total resident confirmations (active) | **123** |
| Noise reduction (`computeImpactStats`) | `duplicatesConsolidated = 33`, **`61%`** |
| Latitude bounds (21 active) | **`28.4908`** (Gurugram `hr-gg-003`) to **`28.7141`** (Rohini `dl-rh-003`) |
| Longitude bounds (21 active) | **`77.0548`** (Dwarka `dl-dw-003`) to **`77.3672`** (Noida Sec 62 `up-no-002`) |
| Midpoint center | **`[77.2110, 28.6025]`** (`[lng, lat]`) |
| Recommended initial `bounds` | **`[[77.02, 28.46], [77.40, 28.74]]`** (with `fitBoundsOptions: { padding: 56 }`) — fits all 6 wards with clean margin for the floating filter bar! |
| By Ward (6) | Connaught Place `3`, Lajpat Nagar `4`, Rohini Sector 7 `4`, Dwarka Sector 10 `3`, Sector 62 Noida `4`, Gurugram DLF Phase 3 `3` |
| By Jurisdiction (**all 7!**) | `MCD` `5`, `Noida Authority` `4`, `NDMC` `3`, `GMDA` `3`, `DJB` `2`, `PWD` `2`, `DDA` `2` |
| By Category (all 5) | `pothole` `7`, `streetlight` `4`, `garbage` `4`, `drainage` `3`, `water_leakage` `3` |
| By Workflow Status | `in_progress` `7`, `reported` `7`, `needs_review` `3`, `resolved` `3`, `reopened` `1` (`+1` `merged` excluded from pins!) |
| By Open311 Status | `open` `18`, `closed` `3` |
| By Severity | `sev:2` `4`, `sev:3` `11`, `sev:4` `5`, `sev:5` `1` (`hr-rd-006` reopened!) |
| `createdAtIso` range | `2026-12-17T20:00:00.000Z` → `2026-12-23T09:00:00.000Z` |
| `updatedAtIso` range | `2026-12-22T19:45:00.000Z` → `2026-12-24T06:45:00.000Z` |
| Seed `generatedAtIso` | `2026-12-24T06:45:00.000Z` |
| Local SVG preview assets | **Verified present for all 21 active issues** in `public/seed-evidence/`: `pothole-preview.svg`, `garbage-preview.svg`, `water-leak-preview.svg`, `streetlight-preview.svg`, `drainage-preview.svg`. |

**CRITICAL SLA Aging Finding (`D-09`):**
- Existing `PublicIssueDTO` ([public-dto.ts](file:///Users/akarsh/Desktop/Project_2/src/core/domain/public-dto.ts)) exposes **`updatedAtIso`**, **NOT `createdAtIso`**.
- Against seed `generatedAtIso` (`2026-12-24T06:45Z`), aging by `updatedAtIso` puts **all 18 open issues in `<24h`**, making the SLA chart flat and misleading!
- Aging by **`createdAtIso`** gives meaningful distribution (`<24h: 1, 1–3d: 15, 3–7d: 2` vs `seedGen`, or `1–3d: 11, 3–7d: 7` vs `2026-12-25T04:00Z`).
- **Recommendation:** Since `canonicalIssues.createdAt` already exists in [schema.ts](file:///Users/akarsh/Desktop/Project_2/src/db/schema.ts#L111) and `SeedCanonicalIssue.createdAtIso` already exists in `delhi-ncr.ts` (zero DB migration needed!), include **`createdAtIso`** and **`previewAssetPath`** directly in the dedicated `MapIssueProperties` DTO returned by `listPublicMapIssues()` (keep `PublicIssueDTO` untouched for zero Phase 3 regression!). Use `referenceIso = new Date().toISOString()` in live runtime and pass an injectable `referenceIso` parameter to `computeSlaAgingBuckets(features, referenceIso)` so Vitest tests are 100% deterministic.

---

## Proposed Module Contracts

### `src/core/domain/jurisdictions.ts` (`D-08`, `MAP-04`)
Authoritative `JURISDICTION_SLA_MAP: Record<Jurisdiction, JurisdictionMeta>`:
- `NDMC` — New Delhi Municipal Council / नई दिल्ली नगरपालिका परिषद — SLA `24h` (roads/lighting/sanitation in Lutyens' Delhi)
- `MCD` — Municipal Corporation of Delhi / दिल्ली नगर निगम — SLA `48h` (sanitation, local roads, streetlights, gullies)
- `PWD` — Public Works Department / लोक निर्माण विभाग — SLA `48h` (arterial roads, flyovers, major drainage)
- `DJB` — Delhi Jal Board / दिल्ली जल बोर्ड — SLA `24h` (water supply pipelines, sewer leaks)
- `DDA` — Delhi Development Authority / दिल्ली विकास प्राधिकरण — SLA `72h` (DDA parks, sector infrastructure, flats)
- `Noida Authority` — Noida Authority / नोएडा प्राधिकरण — SLA `48h` (Noida sectors roads, water, sanitation)
- `GMDA` — Gurugram Metropolitan Development Authority / गुरुग्राम महानगर विकास प्राधिकरण — SLA `48h` (Gurugram master roads, water, drainage)

Every card & drawer badge explicitly labels routing as **Advisory Routing Hint** / **सलाहकार रूटिंग संकेत** (zero claim of live ERP write-back).

### `src/core/domain/delhi-ncr-localities.ts` (`D-05`, `MAP-02`)
12 curated localities (with `id`, `nameEn`, `nameHi`, `lat`, `lng`, `zoom`, `aliases[]`):
1. Connaught Place / Rajiv Chowk (`28.6328, 77.2195`, zoom `14.5`)
2. Lajpat Nagar (`28.5677, 77.2433`, zoom `14.2`)
3. Rohini (`28.7079, 77.1157`, zoom `14`)
4. Dwarka (`28.5812, 77.0574`, zoom `14`)
5. Sector 62 Noida (`28.6279, 77.3649`, zoom `14`)
6. Gurugram (`28.4944, 77.0947`, zoom `13.8`) — DLF Phase 3 / Cyber City
7. Karol Bagh (`28.6519, 77.1909`, zoom `14.2`)
8. Saket (`28.5245, 77.2066`, zoom `14`)
9. Hauz Khas (`28.5494, 77.2001`, zoom `14.2`)
10. Mayur Vihar (`28.6095, 77.2945`, zoom `14`)
11. India Gate (`28.6129, 77.2295`, zoom `14`)
12. Vasant Kunj (`28.5293, 77.1526`, zoom `13.8`)

### `GET /api/public/map` & `listPublicMapIssues()` (`D-10`)
- Response shape (`PublicMapPayloadSchema` in `src/core/domain/map-dto.ts`):
  - `type: 'FeatureCollection'` (GeoJSON, `features[]` with `geometry: { type: 'Point', coordinates: [lng, lat] }` — note **GeoJSON order is `[lng, lat]`**, NOT `[lat, lng]`!)
  - `properties` per feature (strict `.strict()` Zod schema — zero PII): `id`, `title`, `language`, `category`, `open311Status`, `workflowStatus`, `severity`, `wardZone`, `areaLabel`, `jurisdiction`, `evidenceCount`, `confirmCount`, `previewAssetPath` (`PublicAssetPathSchema`), `createdAtIso`, `updatedAtIso`.
  - `stats`: `ImpactStats` (`canonicalIssues`, `totalEvidenceReports`, `duplicatesConsolidated`, `noiseReductionPercent`, `activeWards`).
  - `mergedClusterCount`: integer count of `workflowStatus === 'merged'` shadow records excluded from active pins (used to show transparency in the Noise-Reduction KPI card).
  - `generatedAtIso`: ISO string used as the consistent SLA aging reference timestamp.
- **Postgres adapter parity:** Query `canonicalIssues` where `ne(workflowStatus, 'merged')` for features + a lightweight `count()` query where `eq(workflowStatus, 'merged')` for `mergedClusterCount`, plus earliest non-null `publicAssetPath` from `evidenceItems` grouped by `canonicalIssueId` (fallback to category SVG path `/seed-evidence/<cat>-preview.svg`? Better: return `null` when no photo asset exists and let UI fall back cleanly to a category icon/SVG in `IssuePreviewCard`).

---

## Common Pitfalls & Exact Mitigations

| Pitfall | Risk | Exact Mitigation |
|---------|------|------------------|
| `maplibre-gl` v6 worker 404 under Turbopack | Blank map / runtime error | Call `maplibregl.setWorkerUrl(new URL('maplibre-gl/dist/maplibre-gl-worker.mjs', import.meta.url).toString())` client-side; verify in both `next dev` and `next build` (fallback to `public/vendor/maplibre-gl-worker.mjs` if Turbopack rejects the URL). |
| Default import `import maplibregl from 'maplibre-gl'` | Build error (v6 is ESM-only) | Use `import * as maplibregl from 'maplibre-gl'` + `import Map from 'react-map-gl/maplibre'`. |
| `next/dynamic(..., { ssr: false })` in `src/app/map/page.tsx` | Next.js 16 build error | Put `dynamic(..., { ssr: false })` inside `'use client'` `MapWorkspaceClient.tsx`. |
| Treating `getClusterExpansionZoom()` as callback | Cluster click silently breaks | `await source.getClusterExpansionZoom(clusterId)` (`Promise<number>` in v5/v6). |
| Feeding heatmap layer from clustered source | Heatmap collapses to cluster dots | Use a separate unclustered `<Source id="issues-heatmap-source" type="geojson">` for the heatmap layer. |
| GeoJSON `[lat, lng]` swapped | Pins render in the Indian Ocean / Antarctica | Always `[lng, lat]` (`[77.2195, 28.6328]`). Add explicit unit test asserting Delhi NCR bounds! |
| Recharts `width(-1) height(-1)` warning in Radix `Sheet` | Noisy console + unrendered chart | Parent `h-[200px] w-full min-w-0` + `<ResponsiveContainer minWidth={0} height={200}>` + mount chart after ~80ms settle effect. |
| Lenis capturing map wheel zoom | Scrolling page instead of zooming map | `data-lenis-prevent` on map wrapper + pause Lenis on pointer enter / resume on leave. |
| `updatedAtIso` used for SLA aging | All 18 open seed issues stuck in `<24h` | Include `createdAtIso` in `MapIssueProperties` (already in DB & seed). |

---

## Validation Architecture

### Test Map (`MAP-01`–`MAP-05`)

| Req ID | Test File | Env | What It Verifies |
|--------|-----------|-----|------------------|
| `MAP-01` | `src/core/domain/__tests__/map-dto.test.ts` + `src/components/map/__tests__/civic-map-fallback.test.tsx` | `node` / `jsdom` | `isSafeMapStyleUrl()` allowlist, default OpenFreeMap style fallback, WebGL2 unsupported fallback renders `MapFallbackList` with working `/issues/[id]` links (no crash). |
| `MAP-02` | `src/core/domain/__tests__/delhi-ncr-localities.test.ts` | `node` | Curated 12 Delhi NCR localities search (EN/HI/aliases), valid NCR coordinate bounds, GeoJSON `[lng, lat]` coordinate order check across all 21 active features. |
| `MAP-03` | `src/core/domain/__tests__/map-analytics.test.ts` + `src/components/map/__tests__/map-workspace.test.tsx` | `node` / `jsdom` | Multi-dimension filter (`category`, `minSeverity`, `status`, `jurisdiction`), reset filters, live matching count, `IssuePreviewCard` shows `evidenceCount` vs `confirmCount`, `encodeURIComponent(id)` link. |
| `MAP-04` | `src/core/domain/__tests__/jurisdictions.test.ts` | `node` | All 7 agencies (`NDMC`, `MCD`, `PWD`, `DJB`, `DDA`, `Noida Authority`, `GMDA`) mapped with SLA hours > 0, EN/HI labels, and advisory hint copy. |
| `MAP-05` | `src/core/domain/__tests__/map-analytics.test.ts` + `src/app/api/public/__tests__/public-map.test.ts` | `node` | SLA aging buckets (`<24h`, `1–3d`, `3–7d`, `>7d`) deterministic against fixed `referenceIso`, category/agency breakdowns, hotspot ranking, `GET /api/public/map` excludes merged issue from `features[]`, reports `mergedClusterCount: 1` & `61%` noise reduction, zero PII keys. |
| i18n parity | `src/lib/i18n/__tests__/i18n.test.ts` *(existing — extends automatically!)* | `node` | Both `en.map` and `hi.map` keys match symmetrically. |

### Verification Commands
- Unit & component tests: `npm test` (`vitest run`)
- Typecheck: `npm run typecheck` (`tsc --noEmit`)
- Lint: `npm run lint` (`eslint`)
- Production build (verifies Turbopack / MapLibre v6 bundling + `ssr: false` boundary): `npm run build`
- Manual browser smoke check (recommended after execution): open `/map` in Chromium with DevTools console clean (zero worker errors, zero `-1` Recharts warnings, tiles load, cluster click zooms, heatmap toggles, Analytics Drawer charts render, mobile `390px` filter drawer works, `EN | हिं` switches cleanly).

---

## Security Domain (ASVS L1)

| Surface | Threat | Required Mitigation |
|---------|--------|---------------------|
| `GET /api/public/map` | Accidental PII / internal data leak (V3/V8) | Strict Zod allowlist `MapIssuePropertiesSchema.strict()` — never return `email`, `phone`, `userId`, `reporterId`, `cognitoSub`, `s3Key`, `internalNote`, or `actorUserId`. Exclude `workflowStatus === 'merged'` from `features[]`. Set `Cache-Control: no-store`. |
| `NEXT_PUBLIC_MAP_STYLE_URL` | Malicious/untrusted style URL (`javascript:`, `data:`, plain HTTP injection) | Validate with `isSafeMapStyleUrl()`: allow only `https:` URLs (or `http://localhost` / `http://127.0.0.1` in dev), same-origin relative paths starting with `/` (not `//`, no `..`, no `\`), or `pmtiles://https://...`. Otherwise fall back strictly to OpenFreeMap `positron` default. |
| `/issues/[encodeURIComponent(id)]` link & asset `<img>` | Path traversal / XSS | Validate `id` with `SafeIdSchema` (`/^[a-zA-Z0-9_-]{1,64}$/`) and wrap with `encodeURIComponent(id)`. Validate `previewAssetPath` with existing `PublicAssetPathSchema`. Never use `dangerouslySetInnerHTML` for titles, tooltips, or MapLibre popup HTML (use React JSX cards only!). |
| Locality search input | ReDoS / DOM injection | Plain case-insensitive substring matching (`toLowerCase().includes()`) — zero dynamic `RegExp` construction from user input. |
| Public route abuse | Accidental auth bypass | `/map` and `GET /api/public/map` are strictly **read-only** public endpoints (no writes, no mutations, no secrets). |
