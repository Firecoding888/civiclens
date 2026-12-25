---
status: partial
phase: 05-civic-intelligence-map
source: [05-VERIFICATION.md]
started: 2026-12-25T04:20:00Z
updated: 2026-12-25T04:20:00Z
---

## Current Test

[awaiting live WebGL2 browser check]

## Tests

### 1. Live WebGL2 OpenFreeMap `positron` basemap & cluster readability (`MAP-01`, `MAP-02`)
expected: Open `/map`, confirm crisp Delhi NCR basemap tiles, cluster bubbles (`Noto Sans Bold`), and clean fallback behavior if tiles fail.
result: [pending]

### 2. Wheel-zoom isolation & drawer scroll lock (`MAP-01`, `MAP-05`)
expected: Wheel-zoom on `/map` zooms the map without scrolling the page (`data-lenis-prevent`), and opening/closing `AnalystDrawer` or mobile Filters `Sheet` cleanly locks and restores scrolling.
result: [pending]

### 3. Cluster expansion, locality fly-to, pin preview & reduced motion (`MAP-02`, `MAP-03`, `MAP-04`)
expected: Click a cluster to zoom in, search `"Connaught"` on desktop & click to fly to Rajiv Chowk, click the pin (`dl-rd-001`) to view `NDMC` advisory SLA (`24h`), `3` evidence vs `8` confirms, and click `View Evidence Timeline`. Confirm `prefers-reduced-motion: reduce` makes `flyTo` instant.
result: [pending]

### 4. Analyst Drawer Recharts, heatmap toggle & mobile `375px` (`MAP-05`)
expected: Open `Analytics`, confirm zero Recharts `width(-1)` console warnings, toggle the severity heatmap layer, click a hotspot cluster to `flyTo`, toggle `EN | हिं` (unclipped Hindi matras), and verify `375px` layout has zero horizontal overflow.
result: [pending]

## Summary

total: 4
passed: 0
issues: 0
pending: 4
skipped: 0
blocked: 0

## Gaps
