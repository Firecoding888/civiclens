---
phase: 05-civic-intelligence-map
plan: 02
subsystem: ui
tags: [i18n, map-ui, recharts, radix-sheet, accessibility, devanagari, tailwind]

# Dependency graph
requires:
  - phase: 05-civic-intelligence-map
    provides: Pure jurisdiction/locality/map-analytics modules and strict GeoJSON DTO contracts (05-01)
  - phase: 01-project-architecture-and-design-system
    provides: OKLCH tokens, 4-size/2-weight typography scale, Radix primitives, ModalScrollLockProvider, and EN/HI dictionary pattern
provides:
  - Symmetric bilingual EN/HI dictionary section (`Dictionary['map']`) covering map chrome, filters, locality search, advisory routing hints, SLA buckets, heatmap toggle, Analytics Drawer, hotspots, and fallback states
  - `MapFilterBar` floating desktop filter strip with instant Delhi NCR locality fly-to search, 4 Radix Selects, live count pill, Reset Filters, Analytics toggle, and mobile Filters Sheet with `min-h-12` hit targets
  - `MapFallbackList` graceful accessible card list view for non-WebGL2 and tile-error states preserving advisory routing hints and encoded `/issues/[id]` links
  - `IssuePreviewCard` floating selected-issue preview card with local SVG `<img>` fallback, matra-safe `lang="hi"` guard, `evidenceCount` vs `confirmCount`, IST timestamp, advisory `JURISDICTION_SLA_MAP` routing hint + SLA window, and `min-h-12` mobile close button
  - `AnalystDrawer` right-side Radix Sheet with heatmap `role="switch"` toggle, quiet mint noise-reduction KPI card, 90ms post-open Recharts settle guard, 3 Recharts BarCharts (SLA aging, category, agency) with `fontSize: 14` ticks, and click-to-flyTo Top Hotspot Clusters
affects: [05-03, civic-intelligence-map, analytics-drawer]

# Tech tracking
tech-stack:
  added: []
  patterns: [post-open-recharts-settle-guard, sync-external-store-reduced-motion, matra-safe-lang-hi-guard, advisory-routing-hint-badge, mobile-sheet-48px-hit-targets]

key-files:
  created:
    - src/components/map/MapFilterBar.tsx
    - src/components/map/MapFallbackList.tsx
    - src/components/map/IssuePreviewCard.tsx
    - src/components/map/AnalystDrawer.tsx
  modified:
    - src/lib/i18n/dictionaries.ts

key-decisions:
  - "Applied all 3 plan-checker tightening tips: min-h-12 min-w-12 md:min-h-9 md:min-w-9 close target on IssuePreviewCard, fontSize: 14 Recharts axis ticks across all 3 BarCharts, and h-[200px] w-full min-w-0 + ResponsiveContainer(minWidth=0) + 90ms post-open settle guard in AnalystDrawer."
  - "Used React 19 useSyncExternalStore for prefers-reduced-motion and timeout-based mount/reset scheduling in AnalystDrawer to satisfy react-hooks/set-state-in-effect with zero ESLint warnings."
  - "Rendered status/category/severity pills with explicit text-sm (14px), font-semibold (600), and leading-[1.5] to stay strictly within 01-UI-SPEC.md typography scale and protect Devanagari matras."

patterns-established:
  - "Map client components attach data-lenis-prevent on every scrollable container (locality listbox, SelectContent, SheetContent, drawer body, fallback list, preview card)."
  - "Every /issues/[id] link wraps properties.id in encodeURIComponent() and renders all titles/ward names as React JSX text nodes (zero dangerouslySetInnerHTML)."

requirements-completed:
  - MAP-01
  - MAP-02
  - MAP-03
  - MAP-04
  - MAP-05

# Metrics
duration: 2min
completed: 2026-12-25
---

# Phase 05 Plan 02: Bilingual Map Dictionary & Interactive Map UI Components Summary

**Shipped symmetric EN/HI `map` dictionary copy and four accessible UI components (`MapFilterBar`, `MapFallbackList`, `IssuePreviewCard`, `AnalystDrawer`) with Devanagari matra guards, `min-h-12` mobile touch targets, `data-lenis-prevent` scroll isolation, and Recharts v3 Radix Sheet settle safety.**

## Performance

- **Duration:** 2 min
- **Started:** 2026-12-25T04:10:05Z
- **Completed:** 2026-12-25T04:12:25Z
- **Tasks:** 3
- **Files modified:** 5

## Accomplishments
- Extended `src/lib/i18n/dictionaries.ts` with symmetric `en.map` and `hi.map` copy covering workspace chrome, filters, locality search, advisory jurisdiction routing hints (explicitly noting no live municipal ERP write-back), SLA aging bucket labels, heatmap toggle, Analytics Drawer, hotspots, and fallback/empty states using Western numerals (`0-9`).
- Built `MapFilterBar` with instant `searchLocalities()` combobox fly-to search (Escape + clear button + `lang="hi"` secondary names), desktop Category/Severity/Status/Jurisdiction Radix `Select` strip, live count pill (`tabular-nums`), `Reset Filters`, `Analytics` toggle, and mobile `< md` bottom `Sheet` with `min-h-12` hit targets.
- Built `MapFallbackList` as a responsive, filterable accessible card view for `webgl_unsupported` and `tile_error` states preserving advisory `JURISDICTION_SLA_MAP` routing hints, SLA windows, IST timestamps, and `encodeURIComponent()` `/issues/[id]` links.
- Built `IssuePreviewCard` with local SVG `<img>` preview (or clean category icon fallback), `min-h-12 min-w-12 md:min-h-9 md:min-w-9` mobile-safe close target, semantic OKLCH status/severity pills, distinct `evidenceCount` vs `confirmCount`, IST timestamp, advisory routing hint box, and primary timeline CTA.
- Built `AnalystDrawer` inside a right-side Radix `Sheet` (`useModalScrollLock`, `data-lenis-prevent`) featuring the severity heatmap `role="switch"` toggle, quiet mint `#EAF7F2` Noise-Reduction KPI card showing `mergedClusterCount`, 90ms post-open Recharts settle guard preventing `width(-1)/height(-1)` warnings, 3 Recharts `BarChart` panels (SLA aging, category, agency) with `fontSize: 14` ticks, and click-to-`flyTo` Top Hotspot Clusters.

## Task Commits

Each task was committed atomically:

1. **Task 1: Add full symmetric EN and HI map dictionary sections to src/lib/i18n/dictionaries.ts** - `04d8053` (feat)
2. **Task 2: Build MapFilterBar and MapFallbackList components** - `2adb010` (feat)
3. **Task 3: Build IssuePreviewCard and AnalystDrawer components** - `bbc9d73` (feat)

## Files Created/Modified
- `src/lib/i18n/dictionaries.ts` - Added symmetric `en.map` and `hi.map` dictionary sections (+215 lines)
- `src/components/map/MapFilterBar.tsx` - Floating desktop filter bar with locality fly-to combobox and mobile Filters Sheet
- `src/components/map/MapFallbackList.tsx` - Accessible card list fallback for non-WebGL2 / tile-error states
- `src/components/map/IssuePreviewCard.tsx` - Floating selected-issue preview card with advisory routing hint, SLA window, and timeline CTA
- `src/components/map/AnalystDrawer.tsx` - Right-side Civic Analyst Drawer with heatmap toggle, mint KPI card, 3 Recharts BarCharts, and clickable hotspot clusters

## Verification Output
- `npm run typecheck` (after Task 1): exit 0
- `npm run typecheck && npx eslint src/components/map/MapFilterBar.tsx src/components/map/MapFallbackList.tsx src/components/map/IssuePreviewCard.tsx src/components/map/AnalystDrawer.tsx`: exit 0 (zero errors/warnings)
- `grep -rnE "font-medium|font-bold|dangerouslySetInnerHTML|text-xs|/issues/\$\{[^e]" src/components/map/`: `CLEAN`
- `npm run lint`: exit 0 (zero errors/warnings across full repository)

## Decisions Made
- Followed all three plan-checker tightening tips (`min-h-12 min-w-12 md:min-h-9 md:min-w-9` close button on `IssuePreviewCard.tsx`, `fontSize: 14` Recharts axis ticks, and `h-[200px] w-full min-w-0` + `<ResponsiveContainer width="100%" height={200} minWidth={0}>` + 90ms post-open settle guard in `AnalystDrawer.tsx`).
- Added small symmetric helper strings in `Dictionary['map']` (`heatmapDescription`, `applyFilters`, `clearLocalitySearch`, `hotspotMetricsTemplate`, `slaBuckets`) so zero UI copy is hardcoded in English.

## Deviations from Plan
None - plan executed exactly as written.

## Issues Encountered
None.

## User Setup Required
None - no external service configuration required.

## Next Phase Readiness
- All four map UI islands and bilingual dictionary sections are complete, type-checked, and lint-clean.
- Ready for Phase 5 Plan 03 (`CivicMapCanvas` with MapLibre GL JS dynamic `ssr: false` import, native GeoJSON clustering, heatmap layer, `MapWorkspaceClient`, and `/map` page integration).

## Self-Check: PASSED
- All 4 created files and 1 modified file exist and are committed in atomic commits `04d8053`, `2adb010`, and `bbc9d73`.
- `STATE.md` and `ROADMAP.md` were not modified by this executor.
- `typecheck`, `lint`, and grep UI/security audit all passed with exit code 0.

---
*Phase: 05-civic-intelligence-map*
*Completed: 2026-12-25*
