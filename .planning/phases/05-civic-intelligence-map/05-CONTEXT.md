# Phase 5: Civic Intelligence Map - Context

**Gathered:** 2026-12-25
**Status:** Ready for planning

<domain>
## Phase Boundary

Deliver the public read-only interactive MapLibre GL JS Civic Intelligence Map (`/map`) for Delhi NCR (`MAP-01`–`MAP-05`):
- Full-viewport workspace (`h-[calc(100vh-4rem)]`) under `PublicHeader` (no authentication required) with OpenFreeMap `positron` tiles (env-overridable via `NEXT_PUBLIC_MAP_STYLE_URL`, ready for optional S3 `.pmtiles`), `dynamic(..., { ssr: false })` client wrapper, `map.remove()` cleanup, and `data-lenis-prevent` on the map canvas.
- Native GeoJSON clustering (`cluster: true`, `clusterProperties` severity/category rollups), zoom-to-expand cluster clicks (`getClusterExpansionZoom()`), and curated Delhi NCR neighborhood/ward fly-to search (zero external geocoding API fees).
- Multi-dimension filters (Category, Severity, Status, Jurisdiction) + `"Reset Filters"` + live matching issue count; clicking an issue pin opens a sleek preview card with local SVG preview, `evidenceCount` vs `confirmCount`, advisory **Jurisdiction Routing Hint + target SLA window** (`MCD`, `PWD`, `DJB`, `NDMC`, `DDA`, `Noida Authority`, `GMDA`), and link to `/issues/[id]`.
- Integrated **Civic Analyst Analytics Drawer** (toggleable slide-over drawer with `data-lenis-prevent`): severity-weighted **heatmap toggle**, **live Duplicate Consolidation / Noise-Reduction KPI**, **SLA aging buckets** (`<24h`, `1–3d`, `3–7d`, `>7d`), **category & agency breakdowns** (`recharts`), and **Top Hotspot Clusters** (click-to-`flyTo`).
- Strictly PII-stripped public data (`GET /api/public/map` + repository query returning GeoJSON features with coordinates `lat`/`lng` and zero PII or merged shadow clutter).

*Out of scope for Phase 5:* Separate third authenticated Civic Analyst dashboard, AI reporting submission/pin-drop form (Phase 6), live embedding duplicate engine (Phase 7), full `/issues/[id]` Timeline UI (Phase 8), Moderator dashboard (Phase 9).

</domain>

<decisions>
## Implementation Decisions

*(Applied recommended defaults directly per user's Phase 3 preference to move briskly; user can review/edit before planning.)*

### Map Engine, Tiles & Scroll Isolation
- **D-01:** Use **`maplibre-gl@6.23.1`** (ESM-only namespace import `import * as maplibregl from 'maplibre-gl'`) + **`react-map-gl@8.1.3`** (`from 'react-map-gl/maplibre'`) loaded strictly via `next/dynamic(..., { ssr: false })` with `'maplibre-gl/dist/maplibre-gl.css'` imported inside the map client component and explicit `map.remove()` cleanup on unmount.
- **D-02:** Default basemap style is **OpenFreeMap `positron`** (`https://tiles.openfreemap.org/styles/positron`), parameterized by optional non-secret `NEXT_PUBLIC_MAP_STYLE_URL` (supporting future S3 `.pmtiles` self-hosting without code changes).
- **D-03:** Full-height public workspace (`h-[calc(100vh-4rem)]` beneath `PublicHeader`, no tall scrolling footer pushing controls off-screen), wrapping the map canvas in `data-lenis-prevent` (and pausing Lenis cleanly on map container hover/wheel) so map wheel zoom works natively without moving the page. Render a subtle floating `LocalDemoPill` chip in the corner when in local/mock mode.

### Clustering, Locality Search & Filters
- **D-04:** Use MapLibre's **native GeoJSON clustering** (`cluster: true`, `clusterMaxZoom: 14`, `clusterRadius: 50`) with `clusterProperties` computing `maxSeverity`, `highSeverityCount`, and `totalEvidence`, plus click-to-expand via `getClusterExpansionZoom()`.
- **D-05:** Provide an instant **Delhi NCR locality/ward fly-to search** backed by a deterministic curated gazetteer module (`src/core/domain/delhi-ncr-localities.ts` covering Connaught Place / Rajiv Chowk, Lajpat Nagar, Rohini, Dwarka, Sector 62 Noida, Gurugram, Karol Bagh, Saket, Hauz Khas, Mayur Vihar, India Gate, Vasant Kunj) — zero external geocoder dependency or billing keys. Respect `prefers-reduced-motion` (`duration: 0` on `flyTo` / `easeTo` when reduced motion matches).
- **D-06:** Floating top filter strip supports **Category**, **Severity** (`All`, `3+ Moderate+`, `4+ High+`, `5 Critical`), **Status**, and **Jurisdiction** filters + live count pill + `"Reset Filters"`. On mobile (`< 768px`), collapse filters into a compact `Filters` drawer/popover button (`min-h-12` hit target) so the map canvas stays usable.

### Issue Preview Card & Jurisdiction Routing Hints
- **D-07:** Clicking an unclustered issue pin opens a sleek **floating issue preview card** (bottom-right/side on desktop, bottom card on mobile) showing local SVG evidence preview, title (`lang="hi"` matra-safe), category/status/severity pills, `evidenceCount` vs `confirmCount`, updated IST timestamp, **advisory Jurisdiction Routing Hint badge + target SLA window**, and `View Evidence Timeline` → `/issues/[encodeURIComponent(id)]`.
- **D-08:** Define a single authoritative `JURISDICTION_SLA_MAP` (`src/core/domain/jurisdictions.ts`) covering all 7 Delhi NCR agencies (`NDMC`, `MCD`, `PWD`, `DJB`, `DDA`, `Noida Authority`, `GMDA`) with target SLA hours, EN/HI display names, and advisory scope labels (explicitly tagged as advisory routing hints — no live municipal ERP write-back).

### Integrated Civic Analyst Analytics Drawer
- **D-09:** Toggleable **Analytics Drawer** (right-side overlay/sheet with `data-lenis-prevent`, accessible to both Civic Analysts and public visitors) containing:
  1. **Severity-weighted heatmap layer toggle** (`type="heatmap"`, toggled cleanly via GeoJSON source layer).
  2. **Live Duplicate Consolidation / Noise-Reduction KPI** (quiet mint `#EAF7F2` card).
  3. **SLA Aging Buckets** (`<24h`, `1–3d`, `3–7d`, `>7d`) chart via `recharts@3.11.3` (computed across open issues relative to reference/current time).
  4. **Category & Agency Breakdown** charts via `recharts@3.11.3`.
  5. **Top Hotspot Clusters** list sorted by severity + evidence weight with **click-to-`flyTo`** directly on the map.

### Public Data Contract & Bilingual UX
- **D-10:** Add `listPublicMapIssues()` to `IssueRepository` (both `local` & `postgres` adapters) and expose `GET /api/public/map` returning strictly PII-stripped GeoJSON `FeatureCollection` + analytics summary (`exclude` merged shadow issues from active pins while counting them in noise reduction!).
- **D-11:** Add full `EN | हिं` bilingual copy for map chrome, filters, locality search placeholder, routing hint labels, SLA buckets, heatmap toggle, Analytics Drawer, and empty/error states while preserving authentic EN/HI/Hinglish titles (`lang="hi"`) and Western numerals (`0–9`).

### Claude's Discretion
- Exact cluster bubble sizing/color stops harmonized with CivicLens tokens (`#1D4ED8` blue default, `#C2410C` orange high severity, `#B91C1C` critical) and clean fallback state if WebGL2 fails in headless/restricted browsers (graceful card listing matching issues with link to timelines!).
- Exact Recharts `ResponsiveContainer` heights & minimalist styling (`#1D4ED8`, `#115E48`, `#C2410C`, `#0F1E3A`).
- Exact `map.remove()` ref cleanup and error boundary handling for tile network failures (still show pins/list if basemap tiles temporarily fail!).

</decisions>

<canonical_refs>
## Canonical References

- `.planning/REQUIREMENTS.md` — `MAP-01`–`MAP-05`
- `.planning/ROADMAP.md` — Phase 5 goal, success criteria & OpenFreeMap vs `.pmtiles` research flag
- `.planning/phases/01-project-architecture-and-design-system/01-UI-SPEC.md` — Shared design tokens, typography (`400`/`600`, `14/16/24/36`), `data-lenis-prevent`, `48px` mobile hit targets
- `.planning/phases/03-authentication-and-database/03-CONTEXT.md` — PII-stripped public DTOs, 22-issue Delhi NCR seed (`lat`/`lng`, `open311_status`, `jurisdiction`)
- `.planning/research/STACK.md` — `maplibre-gl@6.23.1`, `react-map-gl@8.1.3` (`react-map-gl/maplibre`), `recharts@3.11.3`, OpenFreeMap `positron`
- `GEMINI.md` — Workspace constraints (ESM namespace import, `ssr: false`, `data-lenis-prevent`, `overflow: clip`)

</canonical_refs>

<code_context>
## Existing Code Insights

### Reusable Assets
- `src/components/layout/PublicHeader.tsx`, `src/components/layout/LocalDemoPill.tsx` — Top bar & subtle demo mode chip ready for full-viewport `/map`.
- `src/core/domain/public-dto.ts` & `src/core/seed/delhi-ncr.ts` — 22 canonical issues (21 active + 1 merged) with real Delhi NCR `lat`/`lng`, `evidenceCount`, `confirmCount`, `jurisdiction`, `category`, `severity`, `open311Status`, and `updatedAtIso`.
- `src/lib/format-ist.ts` — IST timestamp formatter + `hasDevanagari()`.
- `src/components/ui/{sheet,select,badge,button,card,input,skeleton}.tsx` — Ready Radix primitives with `data-lenis-prevent`.

### Integration Points
- Replace `src/app/map/page.tsx` preview placeholder with the live public Civic Intelligence Map.
- Add `GET /api/public/map` (`src/app/api/public/map/route.ts`).
- Extend `IssueRepository` (`src/core/ports/index.ts`) and both `local`/`postgres` adapters with `listPublicMapIssues()`.
- Add `src/components/map/` client islands (dynamic `ssr: false` map canvas, filter bar, issue preview card, Analyst Analytics Drawer with Recharts).

</code_context>

<specifics>
## Specific Ideas

- Include a clean **non-WebGL fallback list view** inside the map client component so headless CI / older GPUs / blocked tile networks never crash with a blank screen — users can still filter, inspect routing hints, open the Analytics Drawer, and click through to `/issues/[id]`.
- Keep all analyst charts and map computations in pure, easily unit-tested functions (`src/core/domain/map-analytics.ts`).

</specifics>

<deferred>
## Deferred Ideas

- S3-hosted self-contained Delhi NCR `.pmtiles` archive (wire `NEXT_PUBLIC_MAP_STYLE_URL` env hook now; optional archive upload deferred to Phase 10/post-hackathon).
- Separate third authenticated Analyst dashboard (explicitly out of scope for v1).
- CSV/GeoJSON export from Analytics Drawer (deferred to v2 `EXP-01`).

</deferred>

---

*Phase: 5-Civic Intelligence Map*
*Context gathered: 2026-12-25*
