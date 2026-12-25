---
phase: 08-evidence-timeline
plan: 04
subsystem: ui, routing, testing
tags: [nextjs-rsc, force-dynamic, map-deep-link, vitest, rtl, bilingual-en-hi, devanagari, a11y, verification]

requires:
  - phase: 08-evidence-timeline
    plan: 01
    provides: "getPublicIssueById(), getIssueViewerState(), SafeIdSchema slug lookup, timeline bucket & reopen helpers"
  - phase: 08-evidence-timeline
    plan: 02
    provides: "POST /api/issues/[id]/confirm and POST /api/issues/[id]/reopen route handlers"
  - phase: 08-evidence-timeline
    plan: 03
    provides: "IssueTimelineClient and 6 modular src/components/issues/* components + EN/HI issueTimeline dictionary"
provides:
  - "Live force-dynamic /issues/[id] RSC route using getPublicIssueById() and server-side viewerState"
  - "Accessible /issues/[id] loading skeleton, bilingual error boundary, and async server not-found page"
  - "SafeIdSchema-validated /map?focus=[id] deep-linking into MapWorkspaceClient"
  - "Comprehensive IssueTimelineClient.test.tsx covering all 3 signature Delhi NCR demo stories plus dl-sl-004, privacy, and Hindi locale"
  - "Green full-repository verification gate (static grep, typecheck, typecheck:amplify, lint, test, build)"
affects: [09-moderation, 10-polish-and-demo]

tech-stack:
  added: []
  patterns:
    - "Server-side viewerState computation inside force-dynamic RSC without polluting GET /api/public/issues/[id]"
    - "Async Server Component not-found.tsx reading getServerLocale() + dictionaries[locale]"
    - "SafeIdSchema-validated URL query focus deep-link (?focus=) passed optionally to MapWorkspaceClient"

key-files:
  created:
    - src/app/issues/[id]/loading.tsx
    - src/app/issues/[id]/error.tsx
    - src/app/issues/[id]/not-found.tsx
    - src/components/issues/__tests__/IssueTimelineClient.test.tsx
  modified:
    - src/app/issues/[id]/page.tsx
    - src/app/map/page.tsx
    - src/components/map/MapWorkspaceClient.tsx

key-decisions:
  - "Wrapped IssueTimelineClient inside a max-w-[1440px] container without redundant outer horizontal padding so 360px mobile viewports preserve comfortable card width."
  - "Used fireEvent from @testing-library/react with explicit afterEach(cleanup) and dictionaries.en assertions in IssueTimelineClient.test.tsx because @testing-library/user-event is not installed in the repo."
  - "Reworded the explanatory comment in src/app/issues/[id]/page.tsx so the literal static grep gate returns zero matches across src/components/issues/ and src/app/issues/."

patterns-established:
  - "Dynamic civic issue routes always call getPublicIssueById() (never getIssueById()) so merged shadow issues render their mint redirect banner cleanly."
  - "Public/auth boundary keeps GET /api/public/issues/[id] PII-free while hydrating per-request viewerState solely from the force-dynamic RSC."

requirements-completed:
  - TIME-01
  - TIME-02
  - TIME-03
  - TIME-04

duration: ~4min
completed: 2026-12-25
---

# Phase 8 Plan 04: Live `/issues/[id]` Route, `/map?focus=`, Tests & Verification Summary

**Live `force-dynamic` `/issues/[id]` RSC route with loading/error/not-found states, `SafeIdSchema`-validated `/map?focus=` deep-linking, 8-test `IssueTimelineClient` suite, and green full-repository build gate**

## Performance

- **Duration:** ~4 min
- **Started:** 2026-12-25T10:10:21Z
- **Completed:** 2026-12-25T10:14:20Z
- **Tasks:** 3
- **Files modified:** 7

## Accomplishments
- Replaced the `/issues/[id]` preview page with a live `export const dynamic = 'force-dynamic'` RSC that validates `params.id` with `SafeIdSchema`, calls `ports.issues.getPublicIssueById(parsedId.data, { locale })` (so `dl-cp-004-merged` loads cleanly with its mint redirect banner), and computes `viewerState` strictly server-side via `getServerSession()` + `ports.issues.getIssueViewerState()` (keeping `GET /api/public/issues/[id]` PII-free).
- Added matching route boundary files under `src/app/issues/[id]/`: `loading.tsx` (split-layout skeleton with `role="status"` / `aria-busy="true"`), `error.tsx` (bilingual `'use client'` alert boundary with `reset()` retry), and `not-found.tsx` (async Server Component using `getServerLocale()` + `dictionaries[locale]`).
- Added minimal `SafeIdSchema`-validated `?focus=` deep-linking support in `src/app/map/page.tsx` and backwards-compatible `focusIssueId?: string | null` prop initialization in `src/components/map/MapWorkspaceClient.tsx` (`MapWorkspaceClient.test.tsx` 8/8 passed with zero regressions).
- Wrote `src/components/issues/__tests__/IssueTimelineClient.test.tsx` (8 tests) covering `dl-rd-001` (distinct KPIs, NDMC advisory routing, live bucket counts, oldest/newest sort, HI/EN toggle + `md:grid-cols-2`, Devanagari `lang="hi"` + `leading-[1.5]`, PII-free `"Why?"` popover, signed-out sign-in link, authenticated confirm/unfollow), `dl-cp-004-merged` (mint redirect banner to `/issues/dl-cp-002` + disabled confirm), `hr-rd-006` (orange reopened highlight), `dl-sl-004` (resolution proof card + proof photo + reopen validation + `expectedVersion: 1` transition), private photo privacy (`"Photo evidence attached"` badge without `<img>` or `s3Key`), and Hindi locale Western numerals `0–9`.
- Passed the full repository static, typecheck, lint, test, and production Next.js build gate cleanly.

## Task Commits

Each task was committed atomically:

1. **Task 1: Replace /issues/[id] preview with live RSC + states and add /map?focus= support** - `6a700e7` (`feat(08-04): wire live /issues/[id] RSC route, states, and /map?focus=`)
2. **Task 2: Write comprehensive IssueTimelineClient component tests** - `e97ee97` (`test(08-04): add IssueTimelineClient component integration tests`)
3. **Task 3: Verification gate fixes (type narrow + static grep cleanup)** - `7aa93a1` (`fix(08-04): narrow HTMLElement type in test and clean static grep match`)

## Files Created/Modified
- `src/app/issues/[id]/page.tsx` — Live `force-dynamic` RSC calling `getPublicIssueById()` and computing server-side `viewerState`.
- `src/app/issues/[id]/loading.tsx` — Accessible split-layout skeleton loading state.
- `src/app/issues/[id]/error.tsx` — Bilingual retry error boundary.
- `src/app/issues/[id]/not-found.tsx` — Async bilingual not-found view importing `dictionaries` from `@/lib/i18n/dictionaries`.
- `src/app/map/page.tsx` — Validates `searchParams.focus` with `SafeIdSchema` and passes `focusIssueId`.
- `src/components/map/MapWorkspaceClient.tsx` — Optional `focusIssueId` prop initializing `selectedIssueId` and `flyToTarget`.
- `src/components/issues/__tests__/IssueTimelineClient.test.tsx` — 8 integration tests covering TIME-01 through TIME-04, all 3 signature stories + `dl-sl-004`, privacy, and Hindi numerals.

## Decisions Made
- Avoided double horizontal padding on mobile by placing `max-w-[1440px]` wrapper inside `<main className="w-full flex-1 overflow-x-clip">` since `IssueTimelineClient` manages its own `px-4 sm:px-6 lg:px-8` gutters.
- Used `@testing-library/react` `fireEvent` + explicit `afterEach(cleanup)` in `IssueTimelineClient.test.tsx` to match the repository's installed devDependencies without installing new packages.
- Derived `dl-sl-004` proof photo display in Test 6 by attaching `publicAssetPath: '/seed-evidence/streetlight-preview.svg'` onto the resolved status timeline event (respecting Phase 8's rule against misattributing unrelated intake photos as resolution proof).

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] Switched test helper from uninstalled `@testing-library/user-event` to `@testing-library/react` `fireEvent` + `afterEach(cleanup)`**
- **Found during:** Task 2 (`IssueTimelineClient.test.tsx`)
- **Issue:** `@testing-library/user-event` is not installed in `package.json`, and Vitest does not auto-clean RTL DOM between tests without `afterEach(cleanup)`.
- **Fix:** Replaced `userEvent` calls with `fireEvent`, added `afterEach(cleanup)`, and aligned assertions to exact `dictionaries.en` copy and `article`-scoped `Reopened` check.
- **Files modified:** `src/components/issues/__tests__/IssueTimelineClient.test.tsx`
- **Verification:** `npx vitest run src/components/issues/__tests__/IssueTimelineClient.test.tsx` passed (8/8).
- **Committed in:** `e97ee97`

**2. [Rule 1 - Bug] Narrowed `closest<HTMLElement>` in test & cleaned literal comment match for static grep gate**
- **Found during:** Task 3 (full gate run)
- **Issue:** `tsc --noEmit` flagged `Element` passed to `within()` on line 191 of `IssueTimelineClient.test.tsx`, and the comment mentioning `getIssueById()` matched the literal static grep check.
- **Fix:** Used `closest<HTMLElement>('[data-slot="popover-content"]')` and reworded the comment in `src/app/issues/[id]/page.tsx`.
- **Files modified:** `src/components/issues/__tests__/IssueTimelineClient.test.tsx`, `src/app/issues/[id]/page.tsx`
- **Verification:** Full gate exited 0 with `STATIC_CHECK=CLEAN`.
- **Committed in:** `7aa93a1`

---

**Total deviations:** 2 auto-fixed (2 Rule 1 minor test/static gate fixes)
**Impact on plan:** Zero scope creep; all fixes tightened test correctness and type safety.

## Issues Encountered
None.

## Verification Results
- Static grep (`dangerouslySetInnerHTML|font-medium|font-bold|getIssueById\(` across `src/components/issues/` and `src/app/issues/`) — **`STATIC_CHECK=CLEAN`**
- `npm run typecheck` — passed (exit 0)
- `npm run typecheck:amplify` — passed (exit 0)
- `npm run lint` — passed (exit 0)
- `npx vitest run src/components/map/__tests__/MapWorkspaceClient.test.tsx` — 1 test file passed, 8 tests passed
- `npx vitest run src/components/issues/__tests__/IssueTimelineClient.test.tsx` — 1 test file passed, 8 tests passed
- `npm test` — **46 test files passed (46), 285 tests passed (285)** (4.11s)
- `npm run build` — passed (exit 0); `/issues/[id]`, `/api/issues/[id]/confirm`, `/api/issues/[id]/reopen`, and `/map` all built cleanly (only pre-existing Turbopack dynamic `fs` trace warnings in `upload-store.ts` / `cognito-server.ts`)

## User Setup Required
None - no external service configuration required.

## Next Phase Readiness
Phase 8 (Evidence Timeline) is complete end-to-end across domain, adapters, API routes, UI components, live `/issues/[id]` route, `/map?focus=` deep links, and full verification. Ready for Phase 9 (Moderation).

## Self-Check: PASSED

---
*Phase: 08-evidence-timeline*
*Completed: 2026-12-25*
