---
phase: 5
slug: civic-intelligence-map
status: draft
nyquist_compliant: true
wave_0_complete: false
created: 2026-12-25
---

# Phase 5 — Validation Strategy

> Per-phase validation contract for feedback sampling during execution.

---

## Test Infrastructure

| Property | Value |
|----------|-------|
| **Framework** | Vitest `5.1.2` + jsdom / `// @vitest-environment node` + `@testing-library/react@16.3.3` |
| **Config file** | `vitest.config.ts` (existing) |
| **Quick run command** | `npx vitest run <test-file>` |
| **Full suite command** | `npm run typecheck && npm run typecheck:amplify && npm run lint && npm test && npm run build` |
| **Estimated runtime** | ~25–35 seconds |

---

## Per-Task Verification Map

| Req ID | Behavior | Test Type | Automated Command | File Exists | Status |
|--------|----------|-----------|-------------------|-------------|--------|
| MAP-01 | Safe `NEXT_PUBLIC_MAP_STYLE_URL` validation, `ssr: false` client wrapper, `map.remove()` cleanup, WebGL2 fallback list | unit (node + jsdom) | `npx vitest run src/core/domain/__tests__/map-analytics.test.ts src/components/map/__tests__/MapWorkspaceClient.test.tsx` | ❌ Wave 0 | ⬜ pending |
| MAP-02 | GeoJSON `FeatureCollection` contract (`21` active, `0` merged), Delhi NCR locality gazetteer search & matching | unit (node + jsdom) | `npx vitest run src/core/domain/__tests__/map-analytics.test.ts src/app/api/public/__tests__/public-map.test.ts` | ❌ Wave 0 | ⬜ pending |
| MAP-03 | Category, severity, status, jurisdiction filtering + Reset + preview card linking to `/issues/[encodeURIComponent(id)]` | unit (jsdom) | `npx vitest run src/components/map/__tests__/MapWorkspaceClient.test.tsx` | ❌ Wave 0 | ⬜ pending |
| MAP-04 | Authoritative `JURISDICTION_SLA_MAP` covers all 7 Delhi NCR agencies with SLA hours & advisory labels | unit (node) | `npx vitest run src/core/domain/__tests__/map-analytics.test.ts` | ❌ Wave 0 | ⬜ pending |
| MAP-05 | SLA aging buckets (`<24h`, `1–3d`, `3–7d`, `>7d`) from `createdAtIso`, category/agency breakdowns, Top Hotspot Clusters, Noise-Reduction KPI (`61%`), Analytics Drawer toggle | unit (node + jsdom) | `npx vitest run src/core/domain/__tests__/map-analytics.test.ts src/components/map/__tests__/MapWorkspaceClient.test.tsx` | ❌ Wave 0 | ⬜ pending |
| DATA-03 | `GET /api/public/map` returns strictly PII-stripped GeoJSON + analytics (`Cache-Control: no-store`, zero PII keys, excludes merged shadows) | unit (node) | `npx vitest run src/app/api/public/__tests__/public-map.test.ts` | ❌ Wave 0 | ⬜ pending |

---

## Manual-Only Verifications

| Behavior | Requirement | Why Manual | Test Instructions |
|----------|-------------|------------|-------------------|
| Live WebGL2 OpenFreeMap `positron` rendering, cluster click expansion, wheel zoom isolation (`data-lenis-prevent`), heatmap toggle | MAP-01, MAP-02, MAP-05 | WebGL2 tile rendering requires a live GPU/browser | Visit `/map`, confirm Delhi NCR tiles + clusters render, wheel-zoom without scrolling page, click a cluster to zoom in, click Rajiv Chowk pin, open Analytics Drawer and toggle heatmap + click a hotspot |
| Recharts bar charts inside animated Analytics Drawer (`Sheet`) + `EN \| हिं` Hindi toggle + mobile `375px` layout | MAP-05, MAP-03 | Real browser layout measurement & glyph rendering | Toggle `EN \| हिं`, resize to `375px`, verify zero console warnings and zero horizontal overflow |

---

## Validation Sign-Off

- [x] All tasks have `<automated>` verify or Wave 0 dependencies
- [x] Sampling continuity: no 3 consecutive tasks without automated verify
- [x] No watch-mode flags
- [x] Feedback latency < 35s
- [x] `nyquist_compliant: true` set in frontmatter

**Approval:** approved 2026-12-25
