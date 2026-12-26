# Screenshot Asset Checklist — CivicLens

Verified application screenshots captured from Google Chrome (`159.0.8154.113`) via Playwright against an isolated local seeded production server (`http://localhost:3010`, `DATA_SOURCE=local`, `AUTH_MODE=local`, `ALLOW_DEMO_FALLBACK=true`). All assets are embedded in the root [`README.md`](../../../README.md#product-preview).

## Capture Settings Used
- **Desktop viewport:** `1440 × 900` (`deviceScaleFactor: 1`)
- **Mobile viewport:** `390 × 844` (`deviceScaleFactor: 1`)
- **Local mode:** `npm ci && cp .env.example .env.local && npm run dev` (or `next start` with an ephemeral `SESSION_SECRET` and isolated `CIVICLENS_LOCAL_STORE_PATH`)
- **Privacy:** Seeded demo personas only (`Aarav Mehta`, `Priya Sharma`, `Rohan Verma`) — zero real emails, tokens, or AWS account IDs.

## Required Captures

| Filename | Route & Persona | Viewport | Status | Notes |
| --- | --- | --- | --- | --- |
| `landing-desktop.png` | `/` *(Public)* | `1440×900` | ✅ Complete | Hero, `3→1` Bezier convergence diagram, live KPI strip |
| `dashboard-desktop.png` | `/dashboard` *(Resident: Aarav Mehta)* | `1440×900` | ✅ Complete | Floating Deep Navy sidebar, KPI cards, `Your Activity — Linked Clusters` chart |
| `map-desktop.png` | `/map` *(Analyst: Rohan Verma)* | `1440×900` | ✅ Complete | Split workbench, Liquid Glass floating toolbar, Intelligence Panel (WebGL2 basemap) |
| `map-analyst-drawer.png` | `/map` *(Analyst: Rohan Verma, drawer open)* | `1440×900` | ✅ Complete | Floating all-4-corners `AnalystDrawer` over blurred Deep Navy scrim |
| `report-desktop.png` | `/report` *(Resident: Aarav Mehta)* | `1440×900` | ✅ Complete | 2-column studio with Mint guidance rail & connected stepper |
| `moderator-desktop.png` | `/moderator` *(Moderator: Priya Sharma)* | `1440×900` | ✅ Complete | `7/5` workbench on `Duplicate Review (1)` tab (unclipped tab strip) + pinned `Duplicate Comparison` spotlight |
| `timeline-desktop.png` | `/issues/hr-gg-002` *(Resident: Aarav Mehta)* | `1440×900` | ✅ Complete | Water main overflow (`Cyberhub Slip Road · Gurugram DLF Phase 3`), breadcrumb header, `8/4` timeline card & `Evidence (2)` gallery |
| `sign-in-desktop.png` | `/sign-in` *(Unauthenticated)* | `1440×900` | ✅ Complete | Centered segmented control, quiet info notice, horizontal persona rows |

## Optional Mobile & Hindi Captures

| Filename | Route & Persona | Viewport | Status | Notes |
| --- | --- | --- | --- | --- |
| `landing-mobile.png` | `/` *(Public)* | `390×844` | ✅ Complete | Responsive hero & KPI strip, zero horizontal overflow |
| `map-mobile.png` | `/map` *(Public)* | `390×844` | ✅ Complete | Compact floating Liquid Glass search bar, cluster map & bottom summary |
| `dashboard-hi-desktop.png` | `/dashboard` *(Resident: Aarav Mehta, `हिं`)* | `1440×900` | ✅ Complete | Full Hindi Devanagari localization with Western `0–9` numerals |
