---
phase: 01-project-architecture-and-design-system
plan: 04
subsystem: ui
tags: [landing-page, gsap, scrolltrigger, design-system, radix-ui, lenis, preview-routes, smoke-tests]

requires:
  - phase: 01-02
    provides: "Hexagonal getPorts(), getActiveAdapterModes(), SafeIdSchema, deterministic Delhi NCR 6-issue fixture, and computeImpactStats()"
  - phase: 01-03
    provides: "Cookie-backed EN/हिं i18n, RootLayout with Google fonts, SmoothScrollProvider, ModalScrollLockProvider, PublicHeader/PublicFooter, and DashboardShell"
provides:
  - "Public 5-section showcase landing page (/) wired server-side to getPorts() and getActiveAdapterModes()"
  - "Interactive 3->1 EN/HI/Hinglish Rajiv Chowk HeroConvergencePreview card with reduced-motion-safe pulse"
  - "Mint-tinted ImpactKpiBand with SSR-safe Western tabular-nums and useGSAP() ScrollTrigger count-up"
  - "LandingSections client wrapper with hero, 3-step Evidence-to-Accountability strip, and sample Delhi NCR issue preview cards"
  - "Reusable PhasePreviewCard and 6 HTTP-200 preview routes (/map, /dashboard, /report, /issues/[id], /moderator, /sign-in)"
  - "SafeIdSchema-validated dynamic /issues/[id] route preventing untrusted param echoing"
  - "Interactive /design-system verification sandbox (OKLCH swatches, 4-size/2-weight scale, Devanagari matra check strip, Radix primitives, ref-counted modal lock test, and 22-row 320px data-lenis-prevent table)"
affects:
  - phase-03-auth
  - phase-04-dashboard
  - phase-05-map
  - phase-06-reporting
  - phase-08-issue-detail
  - phase-09-moderation

tech-stack:
  added: []
  patterns:
    - "SSR-first KPI numbers hydrated with useGSAP() ScrollTrigger count-up bypassed under prefers-reduced-motion"
    - "SafeIdSchema.safeParse() guard before dynamic route repository lookup with non-echoing generic empty state"
    - "Fail-safe landing page try/catch rendering localized error copy and Retry Impact Stats button without leaking internals"
    - "Outer data-lenis-prevent scroll region overriding Table's internal overflow-x-auto wrapper so sticky thead sticks cleanly"

key-files:
  created:
    - src/components/landing/HeroConvergencePreview.tsx
    - src/components/landing/ImpactKpiBand.tsx
    - src/components/landing/LandingSections.tsx
    - src/components/preview/PhasePreviewCard.tsx
    - src/components/design-system/DesignSystemSandbox.tsx
    - src/app/page.tsx
    - src/app/map/page.tsx
    - src/app/dashboard/page.tsx
    - src/app/report/page.tsx
    - src/app/issues/[id]/page.tsx
    - src/app/moderator/page.tsx
    - src/app/sign-in/page.tsx
    - src/app/design-system/page.tsx
  modified: []

key-decisions:
  - "Passed ALLOW_DEMO_FALLBACK=true to next start during production-mode smoke checks instead of weakening the fail-closed src/lib/env.ts guard."
  - "Rendered authentic EN/HI/Hinglish snippets verbatim with explicit lang='hi' and leading-[1.5] on Devanagari text while keeping canonical chrome/headings localized."
  - "Used [&_[data-slot=table-container]]:overflow-visible on the 320px data-lenis-prevent wrapper in DesignSystemSandbox so the sticky TableHeader locks directly to the bounded vertical scroll container."

patterns-established:
  - "All upcoming phase routes render PhasePreviewCard with zero 404s; authenticated routes (/dashboard, /report, /moderator) wrap content in DashboardShell."
  - "Every dynamic route parameter passes strict Zod validation before touching getPorts()."

requirements-completed:
  - FND-01
  - FND-03
  - FND-04
  - FND-05

duration: 3min
completed: 2026-12-24
---

# Phase 01 Plan 04: Showcase Landing Page, Preview Routes & Design System Sandbox Summary

**Complete Phase 1 walking skeleton with server-wired 5-section `/` showcase (`71%` noise reduction, `3 → 1` Rajiv Chowk convergence), 6 HTTP-200 preview routes including `SafeIdSchema`-validated `/issues/[id]`, interactive `/design-system` sandbox, and green `typecheck`/`lint`/`test`/`build` + HTTP-200 smoke checks**

## Performance

- **Duration:** ~3 min
- **Started:** 2026-12-24T08:10:22Z
- **Completed:** 2026-12-24T08:13:06Z
- **Tasks:** 2
- **Files modified:** 13

## Accomplishments
- Built the 5-section public landing page (`/`) wired server-side to `getPorts()` (`getImpactStats`, `getConvergencePreview`, `listSampleIssues(3)`) and `getActiveAdapterModes()`, with interactive `3 → 1` EN/HI/Hinglish Rajiv Chowk convergence card (`HeroConvergencePreview`), mint-tinted `ImpactKpiBand` with SSR-safe Western `tabular-nums` and `useGSAP()` ScrollTrigger count-up, 3-step accountability strip, sample Delhi NCR issue cards, localized error/empty states, and `LocalDemoPill` in the footer.
- Created reusable `PhasePreviewCard` and all 6 HTTP-200 preview routes (`/map`, `/sign-in`, `/issues/[id]` in public shell; `/dashboard`, `/report`, `/moderator` inside `DashboardShell`), with `SafeIdSchema.safeParse()` validating dynamic `/issues/[id]` params and blocking raw untrusted echoing.
- Built the interactive `/design-system` verification sandbox covering OKLCH color swatches, 4-size/2-weight type scale, exact Devanagari matra check strip (`कि की कु कू के कै को कौ प्र क्ष ज्ञ`), official Radix shadcn/ui primitives (Buttons, Input, Textarea, Select, Popover, Tooltip, Tabs, Card, Skeleton, Separator, Sonner toast), 6 semantic status pills + `LocalDemoPill`, ref-counted modal scroll lock test (`useModalScrollLock`), and 22-row bounded `320px` `data-lenis-prevent` table with sticky header.
- Verified end-to-end with `npm run typecheck`, `npm run lint`, `npm test` (5/5 files, 24/24 tests), `npm run build` (Next.js 16.5.3 Turbopack), security/design greps, and self-terminating production HTTP 200 smoke checks across all 9 routes plus traversal slug check.

## Task Commits

Each task was committed atomically:

1. **Task 1: Build the 5-section public showcase landing page (/) wired to getPorts()** - `59799dc` (`feat`)
2. **Task 2: Build preview placeholder routes, /design-system sandbox, and run full verification** - `4abadbe` (`feat`)

## Files Created/Modified
- `src/components/landing/HeroConvergencePreview.tsx` - Interactive `3 → 1` Rajiv Chowk EN/HI/Hinglish convergence card with reduced-motion-safe GSAP pulse.
- `src/components/landing/ImpactKpiBand.tsx` - Mint-tinted KPI band rendering real SSR numbers with `tabular-nums`, `useGSAP()` ScrollTrigger count-up, and retryable error state.
- `src/components/landing/LandingSections.tsx` - Client wrapper rendering split hero, KPI band, 3-step scroll reveal strip, and sample Delhi NCR issue cards with empty state.
- `src/app/page.tsx` - RSC landing page fetching live stats, convergence issue, sample issues, and `isDemoMode` from `getPorts()` inside a fail-safe `try/catch`.
- `src/components/preview/PhasePreviewCard.tsx` - Centered upcoming-phase preview card with neutral badge, summary, optional children slot, and recovery links.
- `src/components/design-system/DesignSystemSandbox.tsx` - Full Phase 1 visual, Devanagari matra, Radix primitive, modal lock, and `320px` `data-lenis-prevent` 22-row table sandbox.
- `src/app/map/page.tsx` - Phase 5 preview route inside public shell.
- `src/app/dashboard/page.tsx` - Phase 4 preview route inside `DashboardShell`.
- `src/app/report/page.tsx` - Phase 6 preview route inside `DashboardShell`.
- `src/app/issues/[id]/page.tsx` - Phase 8 preview route with `SafeIdSchema.safeParse()` validation and non-echoing generic fallback.
- `src/app/moderator/page.tsx` - Phase 9 preview route inside `DashboardShell`.
- `src/app/sign-in/page.tsx` - Phase 3 preview route inside public shell.
- `src/app/design-system/page.tsx` - Public wrapper hosting `DesignSystemSandbox`.

## Verification Output
- `npm run typecheck` (`tsc --noEmit`): **exit 0**
- `npm run lint` (`eslint`): **exit 0**
- `npm test` (`vitest run`): **5 test files passed, 24 tests passed (0 failed)** in 416ms
- `npm run build` (`next build`): **exit 0** — all 9 routes compiled cleanly (`/` , `/_not-found`, `/dashboard`, `/design-system`, `/issues/[id]`, `/map`, `/moderator`, `/report`, `/sign-in`)
- HTTP 200 smoke checks (`ALLOW_DEMO_FALLBACK=true npx next start -p 3109`, server terminated cleanly via `trap EXIT`):
  - `/` → `200` (contains `71%` and `Local Demo Mode`)
  - `/design-system` → `200` (contains matra check strip `कि की कु कू के कै को कौ प्र क्ष ज्ञ` and row `DL-022`)
  - `/map` → `200`
  - `/dashboard` → `200`
  - `/report` → `200`
  - `/issues/dl-rd-001` → `200` (contains `Rajiv Chowk`)
  - `/issues/missing-001` → `200` (`missing-001` in `<main>`: `false`; `No sample issues available yet` in `<main>`: `true`)
  - `/issues/..%2Fbad` → `200` (`../bad` / `..%2Fbad` in `<main>`: `false`; `No sample issues available yet` in `<main>`: `true`)
  - `/moderator` → `200`
  - `/sign-in` → `200`
- Security & design greps:
  - `grep -rn "dangerouslySetInnerHTML" src/`: **NONE**
  - `grep -rnE "font-medium|font-bold" src/components/landing/ src/components/preview/ src/components/design-system/ src/app/`: **NONE**
  - `overflow-hidden` in new files: only 1 leaf swatch box (`DesignSystemSandbox.tsx:199`) with zero sticky descendants
  - `lsof -i :3109`: **CLEAN** (no orphan server)

## Decisions Made
None beyond those documented in frontmatter `key-decisions`.

## Deviations from Plan
None - plan executed exactly as written.

## Issues Encountered
- `npx next build` auto-formatted `tsconfig.json` and added `.next/dev/types/**/*.ts` to `include`; left unstaged to keep plan commits strictly scoped to `01-04` files.
- First smoke script checked `! grep -q "missing-001"` against the entire HTML document, which tripped on Next.js's own `__next_f` RSC hydration script payload carrying the route segment. Re-ran the check scoped strictly to `<main>...</main>` and verified neither `missing-001` nor `..%2Fbad`/`../bad` is echoed in rendered markup.
- Because `NODE_ENV=production` is set by `next start`, the fail-closed guard from `01-02` requires `ALLOW_DEMO_FALLBACK=true` during production-mode local demo smoke checks.

## User Setup Required
None - no external service configuration required. To run a local production-mode preview, set `ALLOW_DEMO_FALLBACK=true` as shown in `.env.example`.

## Next Phase Readiness
- Phase 1 walking skeleton is complete across all 4 plans (`01-01` through `01-04`), ready for visual/manual inspection (Devanagari matras, smooth wheel scroll, nested table/modal scroll, reduced motion) and `/gsd-verify-work`.
- Phases 2–9 can bind AWS infrastructure, Auth, Dashboards, MapLibre, AI Reporting, Deduplication, Timeline, and Moderation cleanly into the established routes, `DashboardShell`, and hexagonal `CivicPorts`.

## Self-Check: PASSED
- All 13 created files verified present on disk.
- Both task commits (`59799dc`, `4abadbe`) verified in git history.
- `STATE.md` and `ROADMAP.md` were not modified by this plan executor.
- Full verification suite (`typecheck`, `lint`, `test` 24/24, `build`, HTTP 200 smoke checks across all 9 routes, `<main>` non-echo checks, security greps, and port cleanup) passed with exit code 0.

---
*Phase: 01-project-architecture-and-design-system*
*Completed: 2026-12-24*
