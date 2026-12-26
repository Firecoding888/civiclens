# Screenshot Asset Checklist — CivicLens

Store verified application screenshots captured from a real Chromium/desktop/mobile browser in this directory, then replace the `Pending capture` rows in the root [`README.md`](../../../README.md#product-preview) with relative Markdown image tags.

## Recommended Capture Settings
- **Desktop viewport:** `1440 × 900` (`deviceScaleFactor: 2` optional)
- **Mobile viewport:** `390 × 844`
- **Local mode:** `npm ci && cp .env.example .env.local && npm run dev` (`http://localhost:3000`)
- **Privacy:** Seeded demo personas only (`Aarav Mehta`, `Priya Sharma`, `Rohan Verma`) — never capture real emails, tokens, or AWS account IDs.

## Required Captures

| Filename | Route | Notes |
| --- | --- | --- |
| `landing-desktop.png` | `/` | Hero, `3→1` Bezier convergence diagram, live KPI strip |
| `dashboard-desktop.png` | `/dashboard` *(Resident)* | Floating Deep Navy sidebar, KPI cards, `Your Activity — Linked Clusters` chart |
| `map-desktop.png` | `/map` | Split workbench, Liquid Glass floating toolbar, Intelligence Panel |
| `map-analyst-drawer.png` | `/map` *(Analytics open)* | Floating all-4-corners `AnalystDrawer` over blurred Deep Navy scrim |
| `report-desktop.png` | `/report` *(Authenticated)* | 2-column studio with Mint guidance rail & connected stepper |
| `moderator-desktop.png` | `/moderator` *(Moderator)* | `7/5` workbench with pinned `Duplicate Comparison` spotlight |
| `timeline-desktop.png` | `/issues/dl-rd-001` | Breadcrumb header, `8/4` timeline card & `Evidence (N)` gallery |
| `sign-in-desktop.png` | `/sign-in` | Centered segmented control, quiet info notice, horizontal persona rows |

## Optional Mobile & Hindi Captures
- `landing-mobile.png` (`390 × 844`)
- `map-mobile.png` (`390 × 844`)
- `dashboard-hi-desktop.png` (`1440 × 900`, toggle `हिं`)
