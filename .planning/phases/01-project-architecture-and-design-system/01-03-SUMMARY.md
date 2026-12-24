---
phase: 01-project-architecture-and-design-system
plan: 03
subsystem: ui
tags: [i18n, lenis, gsap, scrolltrigger, next-font, radix-sheet, layout-shell, vitest]

requires:
  - phase: 01-01
    provides: "Next.js 16.5.3 workspace, Tailwind v4 light-only OKLCH tokens, 16 shadcn@4.24.1 Radix primitives with data-lenis-prevent, and Wave 0 Vitest harness"
provides:
  - "Cookie-backed EN / हिं i18n layer (src/lib/i18n/*) with strict allowlist parsing, HTTPS-gated Secure cookie, Western numeral formatting, and 100% key-parity typed dictionaries"
  - "Async RSC RootLayout (src/app/layout.tsx) loading Fraunces, Plus Jakarta Sans, and Noto Sans Devanagari (400/600) with zero-flash SSR locale via cookies()"
  - "Single-RAF SmoothScrollProvider using lenis/react with hoisted LENIS_OPTIONS, ScrollTriggerSync via useLenis(), gsap.ticker loop, Strict Mode cleanup, and prefers-reduced-motion native fallback"
  - "Ref-counted integer ModalScrollLockProvider and useModalScrollLock(isOpen) hook with safe unmount cleanup"
  - "BrandMark, compact LanguageToggle (EN | हिं), prop-driven LocalDemoPill, sticky PublicHeader/PublicFooter, and reusable DashboardShell (240px sidebar + 64px header)"
  - "3 passing Wave 2 Vitest unit test suites (10 tests)"
affects:
  - 01-04
  - phase-03-auth
  - phase-04-dashboard
  - phase-05-map
  - phase-06-reporting
  - phase-08-issue-detail
  - phase-09-moderation

tech-stack:
  added: []
  patterns:
    - "Hoisted module-scope LENIS_OPTIONS with autoRaf: false driven exclusively by gsap.ticker.add and lagSmoothing(0)"
    - "Child ScrollTriggerSync subscribing via useLenis() so ScrollTrigger.update never misses async Lenis init"
    - "Ref-counted integer modal scroll lock with lenis instance transition guard and Math.max(0, count - 1) clamping"
    - "Cookie-backed SSR locale via async cookies() with strict allowlist and HTTPS-gated ; Secure attribute"
    - "Prop-driven isDemoMode on layout shells to stay strictly compilation-disjoint from server-only adapters"
    - "overflow-x-clip on sticky ancestors and explicit min-h-12 (48px) touch targets on mobile interactive controls"

key-files:
  created:
    - src/lib/i18n/config.ts
    - src/lib/i18n/server.ts
    - src/lib/i18n/dictionaries.ts
    - src/lib/i18n/I18nProvider.tsx
    - src/app/layout.tsx
    - src/components/providers/SmoothScrollProvider.tsx
    - src/components/providers/ModalScrollLockProvider.tsx
    - src/components/providers/Providers.tsx
    - src/components/layout/BrandMark.tsx
    - src/components/layout/LanguageToggle.tsx
    - src/components/layout/LocalDemoPill.tsx
    - src/components/layout/PublicHeader.tsx
    - src/components/layout/PublicFooter.tsx
    - src/components/layout/DashboardShell.tsx
    - src/lib/i18n/__tests__/i18n.test.tsx
    - src/components/providers/__tests__/SmoothScrollProvider.test.tsx
    - src/components/providers/__tests__/ModalScrollLockProvider.test.tsx
  modified: []

key-decisions:
  - "Guarded ModalScrollLockProvider's lenis sync effect by comparing previousLenis !== lenis so child mount effects running before parent effects never trigger a duplicate lenis.stop()."
  - "Used showCloseButton={false} with explicit 48px min-h-12/min-w-12 SheetClose buttons carrying localized aria-label={t.nav.closeMenu} in PublicHeader and DashboardShell mobile drawers."
  - "Zero imports from src/core/* or src/lib/env.ts across src/components/layout/* and src/app/layout.tsx to preserve strict Wave 2 parallel disjointness."

patterns-established:
  - "All authenticated Phase 4-9 views reuse DashboardShell with isDemoMode, activePath, and pageTitle props."
  - "All interactive touch-viewport controls use min-h-12 (48px) and collapse cleanly below md/lg while keeping EN | हिं visible in the 64px sticky header."

requirements-completed:
  - FND-01
  - FND-02
  - FND-03
  - FND-05

duration: 2min
completed: 2026-12-24
---

# Phase 01 Plan 03: i18n, Smooth Scroll, Modal Lock & Layout Shells Summary

**Cookie-backed EN/हिं i18n with Google font RootLayout, single-RAF Lenis+GSAP SmoothScrollProvider, ref-counted ModalScrollLockProvider, BrandMark, and sticky public/dashboard layout shells with 10/10 Vitest unit checks passing**

## Performance

- **Duration:** ~2 min
- **Started:** 2026-12-24T08:07:47Z
- **Completed:** 2026-12-24T08:09:45Z
- **Tasks:** 2
- **Files modified:** 17

## Accomplishments
- Implemented strict allowlist `EN | हिं` i18n config (`civiclens-lang` cookie, `SameSite=Lax`, HTTPS-gated `; Secure`, `en-IN` Western numerals), async RSC `getServerLocale()`, complete 100%-parity English/Hindi dictionaries matching `01-UI-SPEC.md`, client `I18nProvider`, and async `src/app/layout.tsx` loading `Fraunces`, `Plus_Jakarta_Sans`, and `Noto_Sans_Devanagari` (`400`/`600`) with `lenis/dist/lenis.css` imported before `globals.css`.
- Built single-RAF `SmoothScrollProvider` (hoisted `LENIS_OPTIONS` with `autoRaf: false`, `duration: 1.1`, `wheelMultiplier: 0.9`, `respectReducedMotion: true`, `stopInertiaOnNavigate: true`, child `<ScrollTriggerSync />` using `useLenis()`, `gsap.ticker.lagSmoothing(0)`, Strict Mode cleanup, and native fallback under `prefers-reduced-motion`).
- Built ref-counted integer `ModalScrollLockProvider` + `useModalScrollLock(isOpen)` hook (`0→1` stops, `1→0` starts, clamped at `0`, unmount cleanup) and composed `Providers` (`I18nProvider` → `SmoothScrollProvider` → `ModalScrollLockProvider` → `TooltipProvider`).
- Created `BrandMark` (minimal geometric 24×24 `#1D4ED8`/`#115E48` aperture/pin SVG + Latin `CivicLens` wordmark), `LanguageToggle` (`role="group"`, `aria-pressed`, `min-h-12 md:min-h-9`), prop-driven `LocalDemoPill`, sticky `PublicHeader` (keeping `EN | हिं` directly visible on mobile while collapsing nav + Sign In into a Radix Sheet), `PublicFooter`, and reusable `DashboardShell` (240px desktop sidebar + 64px sticky header + mobile Radix Sheet).
- Added and passed 3 Wave 2 Vitest suites (`i18n.test.tsx`, `SmoothScrollProvider.test.tsx`, `ModalScrollLockProvider.test.tsx`) covering all 10 unit assertions alongside `tsc --noEmit` and `eslint`.

## Task Commits

Each task was committed atomically:

1. **Task 1: Build cookie-backed EN/हिं i18n layer, dictionaries, and RootLayout with Google fonts** - `ff4a9ae` (`feat`)
2. **Task 2: Build SmoothScrollProvider, ModalScrollLockProvider, Providers, brand/shell components, and Wave 2 unit tests** - `05422b1` (`feat`)

## Files Created/Modified
- `src/lib/i18n/config.ts` - `LOCALE_COOKIE_NAME`, strict `parseLocale()`, HTTPS-gated `buildLocaleCookieString()`, `formatWesternNumber()`
- `src/lib/i18n/server.ts` - Async `getServerLocale()` reading Next.js 16 `cookies()`
- `src/lib/i18n/dictionaries.ts` - Strongly typed `Dictionary` with 100%-parity `en` and `hi` copy from `01-UI-SPEC.md`
- `src/lib/i18n/I18nProvider.tsx` - Client context syncing `html[lang]`, cookie persistence, and `router.refresh()`
- `src/app/layout.tsx` - Async RSC `RootLayout` loading Google fonts, `lenis/dist/lenis.css`, `Providers`, and light-only Sonner `Toaster`
- `src/components/providers/SmoothScrollProvider.tsx` - Single-RAF Lenis + GSAP `ScrollTrigger` provider with `prefers-reduced-motion` fallback
- `src/components/providers/ModalScrollLockProvider.tsx` - Ref-counted integer modal scroll lock provider and `useModalScrollLock` hook
- `src/components/providers/Providers.tsx` - Client provider root composition
- `src/components/layout/BrandMark.tsx` - Static 24×24 geometric aperture/pin SVG + Latin `CivicLens` wordmark
- `src/components/layout/LanguageToggle.tsx` - Compact segmented `EN | हिं` pill with `aria-pressed` and 48px mobile hit targets
- `src/components/layout/LocalDemoPill.tsx` - Prop-driven `Local Demo Mode` status badge
- `src/components/layout/PublicHeader.tsx` - 64px sticky header with mobile Radix Sheet collapse and always-visible `EN | हिं`
- `src/components/layout/PublicFooter.tsx` - Clean footer with CTAs, quick links, and `LocalDemoPill`
- `src/components/layout/DashboardShell.tsx` - Reusable 240px sidebar + 64px sticky header authenticated shell
- `src/lib/i18n/__tests__/i18n.test.tsx` - Unit tests for locale parsing, cookie flags, dictionary parity, Western numerals, toggle, and brand wordmark
- `src/components/providers/__tests__/SmoothScrollProvider.test.tsx` - Unit tests for hoisted `LENIS_OPTIONS`, ticker Strict Mode cleanup, and reduced motion fallback
- `src/components/providers/__tests__/ModalScrollLockProvider.test.tsx` - Unit tests for nested lock ref counting, clamping at 0, and unmount cleanup

## Verification Output
- Task 1 grep check: `Task 1 verify OK`
- `npx vitest run src/lib/i18n/__tests__/i18n.test.tsx src/components/providers/__tests__/SmoothScrollProvider.test.tsx src/components/providers/__tests__/ModalScrollLockProvider.test.tsx` — **3 passed (3), 10 passed (10)**
- `npm run typecheck` (`tsc --noEmit`) — exit 0
- `npm run lint` (`eslint`) — exit 0
- `grep -rn "dangerouslySetInnerHTML" src/` — NONE
- `grep -rn "overflow-hidden" src/components/layout/` — NONE
- `grep -rnE "@/core/|@/lib/env|src/core/|src/lib/env" src/components/layout/ src/app/layout.tsx` — NONE
- `grep -rnE "font-medium|font-bold" src/components/layout/` — NONE

## Decisions Made
None beyond those documented in the plan and deviations below.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] Prevented duplicate `lenis.stop()` on initial child lock mount in `ModalScrollLockProvider`**
- **Found during:** Task 2 (`ModalScrollLockProvider.test.tsx` execution)
- **Issue:** Because React runs child `useEffect` hooks before parent `useEffect` hooks, a child mounting with `useModalScrollLock(true)` incremented the counter and called `lenis.stop()`, and then the parent's `[lenis]` effect immediately saw `lockCountRef.current > 0` and called `lenis.stop()` a second time.
- **Fix:** Guarded the sync effect with `previousLenis !== lenis && lenis && lockCountRef.current > 0` so `stop()` is only called retroactively when `lenis` transitions to a newly initialized instance while already locked.
- **Files modified:** `src/components/providers/ModalScrollLockProvider.tsx`
- **Verification:** All 3 tests in `ModalScrollLockProvider.test.tsx` pass (`stop` called exactly once on `0→1` mount).
- **Committed in:** `05422b1`

---

**Total deviations:** 1 auto-fixed (1 bug)
**Impact on plan:** Essential correctness fix caught by Wave 2 unit tests; zero scope creep.

## Issues Encountered
- Vitest prints a non-blocking Vite deprecation notice about ESM syntax in `vitest.config.ts` (pre-existing Wave 0 config from `01-01`). Left untouched to stay within plan scope.

## User Setup Required
None - no external service configuration required.

## Next Phase Readiness
- Wave 3 Plan `01-04` (5-section `/` landing page, preview placeholder routes, `/design-system` sandbox, and full build/smoke check) is unblocked once `01-02` is also complete.

## Self-Check: PASSED
- All 17 created files verified present on disk.
- Both task commits (`ff4a9ae`, `05422b1`) verified in git history.
- `STATE.md` and `ROADMAP.md` were not modified by this plan executor.
- All 3 Wave 2 Vitest suites (10/10), `npm run typecheck`, and `npm run lint` passed with exit code 0.

---
*Phase: 01-project-architecture-and-design-system*
*Completed: 2026-12-24*
