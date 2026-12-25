# Phase 5: Civic Intelligence Map - Discussion Log

> **Audit trail only.** Do not use as input to planning, research, or execution agents.

**Date:** 2026-12-25
**Phase:** 5-Civic Intelligence Map
**Mode:** Recommended defaults applied directly per user's Phase 3 preference (*"if you think it's recommended just go, only ask multi select"*).

---

## Summary of Defaults Locked
- **D-01 / D-02 / D-03:** `maplibre-gl@6.23.1` + `react-map-gl@8.1.3` (`react-map-gl/maplibre`) via `dynamic(..., { ssr: false })`, `map.remove()` cleanup, OpenFreeMap `positron` (`NEXT_PUBLIC_MAP_STYLE_URL`), full-height `h-[calc(100vh-4rem)]` workspace with `data-lenis-prevent` and floating `LocalDemoPill`.
- **D-04 / D-05 / D-06:** Native GeoJSON clustering (`clusterProperties`), curated zero-key Delhi NCR fly-to gazetteer (`prefers-reduced-motion`-safe), floating filter strip (Category, Severity, Status, Jurisdiction + Reset; mobile drawer collapse).
- **D-07 / D-08:** Floating issue preview card with local SVG preview, `evidenceCount` vs `confirmCount`, IST timestamp, advisory `JURISDICTION_SLA_MAP` routing hint badge (`NDMC`, `MCD`, `PWD`, `DJB`, `DDA`, `Noida Authority`, `GMDA`), and `/issues/[id]` link.
- **D-09 / D-10 / D-11:** Integrated Analytics Drawer (heatmap toggle, live noise-reduction KPI, SLA aging buckets `<24h`/`1–3d`/`3–7d`/`>7d`, Recharts category/agency breakdowns, click-to-fly-to hotspots), PII-stripped `GET /api/public/map`, non-WebGL fallback, full `EN | हिं` parity.

## Deferred Ideas
- Self-hosted S3 `.pmtiles` archive upload (env hook ready now), CSV/GeoJSON export (v2 `EXP-01`), separate Analyst dashboard (out of scope v1).
