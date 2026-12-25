---
phase: 12
slug: editorial-assets-landing-and-sign-in
milestone: v1.1
status: approved
verified_at: 2026-12-25
visual_svg_review: approved (seed-evidence-contact-sheet.md)
live_browser_screenshots: human_needed (Chromium unavailable locally; tracked under Phase 15 POL-VER-03)
requirements:
  - POL-ASSET-01
  - POL-LAND-01
  - POL-LAND-02
  - POL-AUTH-01
---

# Phase 12 Verification — Editorial Assets, Landing (`/`) & Sign-In (`/sign-in`)

## Summary
- **Result:** All automated gates passed (`55/55` test files, `338/338` tests, `typecheck`, `typecheck:amplify`, `lint`, `next build`).
- **Scope guard:** Zero changes to `amplify/`, `src/app/api/`, `src/core/ports/`, `src/core/adapters/`, `src/core/domain/`, or `SmoothScrollProvider.tsx`.
- **Visual verification note:** Live Chromium pixel verification is scheduled explicitly in Phase 15 (`POL-VER-03`, with `human_needed` fallback if Chromium is unavailable).

## Requirement Verification

| Requirement | Status | Evidence |
|---|---|---|
| **POL-ASSET-01** | PASS | Upgraded all 5 `public/seed-evidence/{pothole,drainage,garbage,streetlight,water-leak}-preview.svg` assets to cohesive full-bleed `480×300` editorial architectural vectors using exact CivicLens palette hex equivalents, centered focal geometry, `<title>`, and `aria-label`. Removed nested wireframe frames, baked-in `12px` pills, and `"Local Preview"` footer text. Zero scripts or external URLs. |
| **POL-LAND-01** | PASS | Added pure-CSS `.civic-hero-backdrop` in `src/app/globals.css` and `hero.eyebrow` (`EN`/`हिं`) in `src/lib/i18n/dictionaries.ts`. Applied the **single approved v1.1 typography exception** (`text-[36px] lg:text-[42px] leading-[1.2]`) strictly to the `/` hero `<h1>` in `LandingSections.tsx`. Aligned step and sample issue cards with `h-full` / `mt-auto`, quieter neutral metadata chips, and `motion-safe:` CSS hover transitions. |
| **POL-LAND-02** | PASS | Added continuous vertical convergence rail + active node indicator connecting the 3 incoming multilingual snippets to the canonical mint card in `HeroConvergencePreview.tsx`. Fixed the `ImpactKpiBand.tsx` `EN ↔ हिं` count-up reset bug by moving `formatNumber` into a ref and guarding completed snapshots with `animatedStatsKeyRef`; reused `CALLOUT_BANNER_STYLES.error`. Verified via 3 new tests in `src/components/landing/__tests__/landing-polish.test.tsx`. |
| **POL-AUTH-01** | PASS | Added `.civic-hero-backdrop` continuity on `src/app/sign-in/page.tsx`. Elevated auth card vs mint gradient demo personas panel in `SignInClient.tsx`, visually dimmed disabled Cognito forms in local mode so evaluators immediately see the active persona cards, and added `motion-safe:` CSS hover transitions preserving all auth handlers, labels, and `data-testid` attributes. |

## Automated Checks Executed

| Check | Result |
|---|---|
| 5 SVG validation (`<title>`, `aria-label`, no `"Local Preview"`, no `<script>`, no external URLs) | **PASS** (5/5 OK: `2447B–3380B`) |
| `grep -rn "text-\[4[0-4]px\]" src/` | **1 production match** (`LandingSections.tsx:127`) |
| `git diff --name-only amplify/ src/app/api/ src/core/ports/ src/core/adapters/ src/core/domain/` | **empty** |
| `npm run typecheck` | **PASS** (0 errors) |
| `npm run typecheck:amplify` | **PASS** (0 errors) |
| `npm run lint` | **PASS** (0 errors, 0 warnings) |
| `npm test` | **PASS** (`55/55` files, `338/338` tests) |
| `npm run build` | **PASS** (Next.js 16.5.3 Turbopack, 19/19 dynamic routes) |

## Next Gate
Awaiting explicit user review and approval before starting **Phase 13: Authenticated Workspaces (`/dashboard` & `/moderator`)**.
