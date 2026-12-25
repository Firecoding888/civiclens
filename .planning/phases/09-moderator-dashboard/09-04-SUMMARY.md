---
phase: 09-moderator-dashboard
plan: 04
subsystem: ui
tags: [moderator, rsc, rbac, loading, error-boundary, rtl, vitest, nextjs]

requires:
  - phase: 09-moderator-dashboard
    plan: 02
    provides: "8 role-gated /api/moderator/* route handlers with strict Zod v4 schemas and Cache-Control: private, no-store"
  - phase: 09-moderator-dashboard
    plan: 03
    provides: "ModeratorDashboardClient, ModeratorAccessDenied, SplitIssueDialog, and IssueTriageSheet UI components"
provides:
  - "Live role-gated /moderator Server Component (src/app/moderator/page.tsx) enforcing signed-out redirect and non-moderator 403 panel with zero triage data leak"
  - "Skeleton loading boundary (src/app/moderator/loading.tsx) matching DashboardShell visual rhythm"
  - "Bilingual error boundary (src/app/moderator/error.tsx) with Retry and Back to Dashboard recovery"
  - "React Testing Library component suite (ModeratorDashboardClient.test.tsx) verifying KPIs, 5 tabs, 3 seeded stories, Split >= 1 guard, 409 toast/refetch, bilingual 403 panel, and non-blocking closing-photo warning"
affects: [phase-10]

tech-stack:
  added: []
  patterns:
    - "Role-gated RSC calling getServerSession() before any repository read; redirecting signed-out users to /sign-in?next=%2Fmoderator and rendering ModeratorAccessDenied without calling listTriageQueue() for non-moderators"
    - "DashboardShell invoked without a session prop (matching src/app/dashboard/page.tsx)"
    - "Keyed Vitest RTL setup with next/navigation mock, real Toaster + toast.warning spy, and isolated CIVICLENS_LOCAL_STORE_PATH temp store"

key-files:
  created:
    - src/app/moderator/loading.tsx
    - src/app/moderator/error.tsx
    - src/components/moderator/__tests__/ModeratorDashboardClient.test.tsx
  modified:
    - src/app/moderator/page.tsx

key-decisions:
  - "Kept DashboardShell props identical to src/app/dashboard/page.tsx (isDemoMode, activePath, pageTitle, showHeaderCta: false) with no session prop (B-02)."
  - "Rendered generic bilingual recovery copy in src/app/moderator/error.tsx without exposing raw DB/AWS errors or stack traces, linking back to /dashboard."
  - "Used real <Toaster /> wrapped around component tests plus vi.spyOn(toast, 'warning') so both the Sonner toast call and rendered toast notification are verified."

patterns-established:
  - "All 5 release gates (typecheck, typecheck:amplify, lint, test, build) exit 0 across Phases 1–9 with zero edits to amplify/."

requirements-completed: [MOD-01, MOD-02, MOD-03, MOD-04]

duration: 4min
completed: 2026-12-25
---

# Phase 9 Plan 04: Role-Gated `/moderator` RSC, Boundaries & Verification Summary

**Live role-gated `/moderator` Server Component with strict non-moderator RBAC isolation, skeleton loading and bilingual error boundaries, 6-test RTL component suite covering MOD-01 through MOD-04, and a fully green release verification gate across all 51 test files (317 tests).**

## Performance

- **Duration:** ~4 min
- **Completed:** 2026-12-25
- **Tasks:** 2/2
- **Files modified:** 4 (3 created, 1 modified)

## Accomplishments
- Replaced `src/app/moderator/page.tsx` placeholder with a `force-dynamic` Server Component that checks `getServerSession()` before any repository access, redirects signed-out visitors to `/sign-in?next=%2Fmoderator`, renders `<ModeratorAccessDenied />` inside `<DashboardShell>` for signed-in non-moderators (`residents`/`analysts`) without calling `listTriageQueue()`, and mounts `<ModeratorDashboardClient>` with live `ModeratorQueueDTO` for `moderators`.
- Added `src/app/moderator/loading.tsx` matching `DashboardShell` visual rhythm (header, 4 KPIs, tabs, filter toolbar, and bounded queue card skeletons) and `src/app/moderator/error.tsx` with bilingual `t.moderator.errorHeading`/`t.moderator.errorBody`, `Retry` (`reset()`), and `/dashboard` link.
- Added `src/components/moderator/__tests__/ModeratorDashboardClient.test.tsx` (6 tests) verifying 4 KPIs (`tabular-nums` Western digits) and 5 tabs, seeded Delhi NCR stories (`dl-rh-004` ↔ `dl-wl-003`, `hr-rd-006`, `dl-cp-004-merged → dl-cp-002`), `SplitIssueDialog` `>= 1` selected / `>= 1` remaining guard, HTTP `409 CONFLICT` bilingual toast + automatic `GET /api/moderator/queue` refetch, bilingual EN/HI `ModeratorAccessDenied` `403` panel with `/dashboard` and `/map` links, and `IssueTriageSheet` auto closing-photo check rendering the non-blocking amber warning banner + `"Why?"` provenance popover while keeping Resolve enabled.
- Verified the full release gate passes cleanly with zero regressions and zero edits to `amplify/`.

## Task Commits

1. **Task 1: Wire role-gated `/moderator` RSC with loading and error boundaries** - `9d3a2a1` (feat)
2. **Task 2: Add `ModeratorDashboardClient` RTL test suite** - `029ec3d` (test)

## Files Created/Modified
- `src/app/moderator/page.tsx` (modified) — role-gated `force-dynamic` Server Component mounting `ModeratorAccessDenied` or `ModeratorDashboardClient` inside `DashboardShell`
- `src/app/moderator/loading.tsx` (created) — skeleton loading boundary matching `DashboardShell` rhythm
- `src/app/moderator/error.tsx` (created) — bilingual client error boundary with Retry and Back to Dashboard actions
- `src/components/moderator/__tests__/ModeratorDashboardClient.test.tsx` (created) — 6-test RTL suite covering `MOD-01` through `MOD-04`

## Verification Output
- `npm run typecheck`: exited 0 (`tsc --noEmit`)
- `npm run typecheck:amplify`: exited 0 (`tsc --noEmit -p amplify/tsconfig.json`)
- `npm run lint`: exited 0 (`eslint`, 0 errors, 0 warnings)
- `npm test`: **51 passed (51), 317 passed (317)** in 4.14s
- `npm run build`: exited 0 (Turbopack production build; `/moderator` and all 8 `/api/moderator/*` routes rendered as dynamic `ƒ`)
- `git diff --name-only amplify/`: empty (zero Amplify IAM/resource edits)

## Decisions Made
- Followed `src/app/dashboard/page.tsx` `DashboardShell` props verbatim (`isDemoMode`, `activePath`, `pageTitle`, `showHeaderCta={false}`) with no `session` prop (B-02).
- Kept `src/app/moderator/error.tsx` sanitized to bilingual dictionary copy only, avoiding any raw DB/AWS error disclosure.
- Used real `<Toaster />` + `vi.spyOn(toast, 'warning')` in tests to assert both Sonner invocation and rendered warning UI.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Test Fixture] Fixed `next/navigation` mock, `restoreMocks` setup, and strict Zod fixture fields in test file**
- **Found during:** Task 2 verification
- **Issue:** Initial draft of `ModeratorDashboardClient.test.tsx` omitted `vi.mock('next/navigation')` required by `I18nProvider`, had `compressAndStripExif` / `URL.createObjectURL` reset by `restoreMocks: true`, omitted `confidence`/`checkedAtIso`/`isHumanOverridden`/`overrideNote` in the mock `ClosingPhotoCheckResponse`, and had minor `tsc` property mismatches (`PortError.message`, `CompressedPhotoResult`, `ModeratorEvidenceItem`).
- **Fix:** Added `next/navigation` mock, configured `compressAndStripExif` and `URL.createObjectURL` mocks in `beforeEach`, and aligned all mock fixtures strictly with domain TypeScript/Zod types.
- **Files modified:** `src/components/moderator/__tests__/ModeratorDashboardClient.test.tsx`
- **Committed in:** `029ec3d`

---

**Total deviations:** 1 auto-fixed (test fixture alignment)
**Impact on plan:** Zero scope creep; caught immediately by Vitest and `tsc --noEmit`.

## Issues Encountered
None.

## User Setup Required
None - no external service configuration required.

## Next Phase Readiness
Phase 9 (`Moderator Dashboard`, Plans `09-01` through `09-04`) is complete and green across typecheck, amplify typecheck, lint, tests, and production build. Ready for Phase 10 (adapter contract parity CI, Playwright E2E, live AWS Amplify Hosting deployment, and hackathon submission package).

## Self-Check: PASSED
- Both task commits (`9d3a2a1`, `029ec3d`) exist on `main`.
- All 4 target files verified with full release gate (`typecheck`, `typecheck:amplify`, `lint`, `test` 51/51 files & 317/317 tests, `build` exit 0).
- `amplify/` untouched; no `STATE.md`/`ROADMAP.md` edits made.
