---
phase: 04-resident-dashboard
plan: 02
subsystem: ui
tags: [resident-dashboard, nextjs-rsc, radix-ui, tailwind, gsap, i18n, vitest, rtl]

requires:
  - phase: 01-project-architecture-and-design-system
    provides: DashboardShell layout, 01-UI-SPEC.md tokens, Radix UI primitives, EN/HI i18n provider, and Lenis/GSAP motion setup
  - phase: 03-authentication-and-database
    provides: Authoritative getServerSession(), demo personas (resident-demo Aarav Mehta), and Delhi NCR seed dataset
  - phase: 04-resident-dashboard
    plan: 01
    provides: ResidentDashboardDTO contract, formatIstDateTime/hasDevanagari helpers, filterAndSortResidentIssues, getPorts().issues.getResidentDashboardData(), and GET /api/resident/dashboard
provides:
  - Bilingual EN/HI dashboard dictionary keys (src/lib/i18n/dictionaries.ts)
  - Optional DashboardShell showHeaderCta prop and strict 24px pageTitle scale (src/components/layout/DashboardShell.tsx)
  - Interactive ResidentDashboardClient with welcome row, 4 KPI cards, quiet mint civic impact strip, searchable/filterable/sortable tabbed tables, activity feed, GSAP entrance, and EN/HI parity
  - Authoritative authenticated /dashboard RSC with redirect guard, loading.tsx skeleton, and bilingual error.tsx retry boundary
  - RTL test suite covering RES-01 through RES-04 and locked decisions D-01 through D-08
affects: [phase-05-civic-map, phase-06-ai-reporting, phase-08-evidence-timeline]

tech-stack:
  added: []
  patterns:
    - "Direct <table> inside a single max-h-[420px] overflow-y-auto overflow-x-auto data-lenis-prevent scroll container for working sticky <thead> without nested overflow wrappers"
    - "Radix TabsTrigger styled with data-[state=active] and SelectTrigger/TabsList height overrides for 48px mobile touch targets"
    - "GSAP useGSAP() entrance guarded by prefers-reduced-motion and safe matchMedia check"
    - "encodeURIComponent() on all /issues/[id] links and localized actorLabel mapping ('Verified Resident' -> t.auth.verifiedResident)"

key-files:
  created:
    - src/components/dashboard/ResidentDashboardClient.tsx
    - src/app/dashboard/loading.tsx
    - src/app/dashboard/error.tsx
    - src/components/dashboard/__tests__/ResidentDashboardClient.test.tsx
  modified:
    - src/lib/i18n/dictionaries.ts
    - src/components/layout/DashboardShell.tsx
    - src/app/dashboard/page.tsx

key-decisions:
  - "Rendered <table data-slot='table'> directly inside the single max-h-[420px] overflow-y-auto overflow-x-auto data-lenis-prevent wrapper (skipping shadcn <Table>'s outer overflow-x-auto div) so sticky <thead> works reliably across both scroll axes."
  - "Normalized DashboardShell pageTitle to text-[24px] across viewports to stay strictly on 01-UI-SPEC.md's 4-size scale (14/16/24/36px) and added showHeaderCta?: boolean (default true) so /dashboard displays one prominent primary Report Issue CTA."
  - "Used encodeURIComponent() on all /issues/${encodeURIComponent(id)} links, localized 'Verified Resident' in recentActivity via t.auth.verifiedResident, and tagged all Devanagari content with lang='hi' and leading-[1.5]."

patterns-established:
  - "Authenticated dashboard routes enforce getServerSession() inside the RSC and redirect('/sign-in?next=%2F<route>') when unauthenticated."
  - "Error boundaries never expose error.message or error.stack; render generic bilingual fallback copy with reset()."

requirements-completed:
  - RES-01
  - RES-02
  - RES-03
  - RES-04

duration: 4min
completed: 2026-12-24
---

# Phase 04-02: Resident Dashboard UI, States & Verification Summary

**Authenticated `/dashboard` Resident Dashboard with bilingual EN/HI parity, 4 KPI cards, quiet mint civic impact strip, searchable/filterable/sortable tabbed tables with sticky `<thead>` and `data-lenis-prevent`, bounded IST activity feed, skeleton/error/empty states, and verified production-build smoke checks**

## Performance

- **Duration:** ~4 min
- **Started:** 2026-12-24T13:35:04Z
- **Completed:** 2026-12-24T13:39:00Z
- **Tasks:** 3
- **Files modified:** 7 (4 created, 3 modified)

## Accomplishments
- Added complete recursive EN/HI `dashboard` dictionary section to `src/lib/i18n/dictionaries.ts` covering headings, KPIs, impact metrics, tabs, filters, table headers, activity feed, empty states, error copy, and loading label.
- Updated `src/components/layout/DashboardShell.tsx` with `showHeaderCta?: boolean` (default `true`) so `/dashboard` avoids duplicate desktop primary CTAs, and fixed mobile `pageTitle` from `text-[20px] md:text-[24px]` to `text-[24px]`.
- Built `src/components/dashboard/ResidentDashboardClient.tsx` strictly aligned with `01-UI-SPEC.md` (4 font sizes `14/16/24/36px`, 2 weights `400/600`, `48px` mobile touch targets, `tabular-nums`, mint impact strip, orange urgency badges for severity 4–5, `data-lenis-prevent` bounded scroll containers, `formatIstDateTime`, `lang="hi"` matra protection, `encodeURIComponent` `/issues/[id]` links, and `prefers-reduced-motion`-safe GSAP entrance).
- Replaced `src/app/dashboard/page.tsx` placeholder with authoritative `getServerSession()` RSC (`force-dynamic`) fetching `getPorts().issues.getResidentDashboardData(session.userId)`.
- Added `src/app/dashboard/loading.tsx` matching the 4-band skeleton layout and `src/app/dashboard/error.tsx` bilingual retry boundary without disclosing raw error details.
- Added `src/components/dashboard/__tests__/ResidentDashboardClient.test.tsx` and verified full gate (`typecheck`, `typecheck:amplify`, `lint`, `test`, `build`) plus live HTTP smoke checks against `./node_modules/.bin/next start -p 3104`.

## Task Commits

Each task was committed atomically:

1. **Task 1: Add bilingual EN/HI dashboard dictionary keys and DashboardShell showHeaderCta toggle** - `0767aab` (feat)
2. **Task 2: Build ResidentDashboardClient, authenticated /dashboard RSC, loading skeleton, and error boundary** - `602a2e3` (feat)
3. **Task 3: Add ResidentDashboardClient RTL tests covering RES-01 to RES-04** - `2ca4642` (test)

## Files Created/Modified
- `src/lib/i18n/dictionaries.ts` - Added symmetric `en.dashboard` and `hi.dashboard` translations with Western numeral placeholders
- `src/components/layout/DashboardShell.tsx` - Added optional `showHeaderCta` prop (default `true`) and standardized `pageTitle` to `text-[24px]`
- `src/components/dashboard/ResidentDashboardClient.tsx` - Interactive 4-band Resident Dashboard UI with KPIs, mint impact strip, instant search/filter/sort/reset tabbed tables, bounded activity feed, and GSAP entrance
- `src/app/dashboard/page.tsx` - Authenticated RSC redirecting unauthenticated visitors to `/sign-in?next=%2Fdashboard`
- `src/app/dashboard/loading.tsx` - Layout-matched skeleton loading state (`role="status"`, `aria-busy="true"`)
- `src/app/dashboard/error.tsx` - Bilingual error boundary with `reset()` retry and `/` home link (no raw error disclosure)
- `src/components/dashboard/__tests__/ResidentDashboardClient.test.tsx` - RTL tests for KPIs, mint impact, IST timestamps, `data-lenis-prevent`, tabs, search/filter/sort/reset, empty states, `lang="hi"`, encoded `/issues/[id]` links, and Hindi mode

## Verification Output
- Typography & XSS audit (`grep -rnE "text-(xs|sm|base|lg|xl)|font-(medium|bold)|dangerouslySetInnerHTML"` across created/modified UI files): `CLEAN`
- `npm run typecheck`: passed (exit 0)
- `npm run typecheck:amplify`: passed (exit 0)
- `npm run lint`: passed (exit 0)
- `npm test`: 28/28 test files passed, 137/137 tests passed
- `npm run build`: passed (exit 0; `/dashboard` and `/api/resident/dashboard` compiled as dynamic SSR routes)
- Live HTTP smoke check (`next start -p 3104` with `DATA_SOURCE=local AI_MODE=mock STORAGE_MODE=local AUTH_MODE=local ALLOW_DEMO_FALLBACK=true` and 44-char `SESSION_SECRET`):
  - Unauthenticated `GET /dashboard` → `307 http://127.0.0.1:3104/sign-in?next=%2Fdashboard`
  - Unauthenticated `GET /api/resident/dashboard` → `401`
  - `POST /api/auth/persona` (`{"persona":"resident"}`) → `200`
  - Signed-in `GET /dashboard` → `200` (`Welcome back, Aarav Mehta`, `data-lenis-prevent`, `kpi-value-submitted` present)
  - Signed-in `GET /api/resident/dashboard` → `200` (`submitted: 20`, `linkedConfirmed: 21`, `inProgress: 7`, `resolved: 3`, `canonicalIssuesLinked: 17`, `totalClusterEvidence: 46`, `duplicateReportsConsolidated: 29`, `clusterNoiseReductionPercent: 63`, `myReportsCount: 17`, `followedIssuesCount: 21`, `recentActivityCount: 20`)
  - Cleanup verified: `lsof -i :3104` returned `PORT 3104 FREE`

## Decisions Made
Followed plan contract and all 5 plan-checker execution tips verbatim (direct `<table>` inside single scroll container for sticky `<thead>`, `encodeURIComponent` on `/issues/[id]` links, `DashboardShell` `pageTitle` fixed to `text-[24px]`, localized `'Verified Resident'` actor + `lang="hi"` on Devanagari text, and isolated `next start` smoke check with full cleanup).

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] Triggered Radix Tabs via `mouseDown` + `click` in RTL test**
- **Found during:** Task 3 (`ResidentDashboardClient.test.tsx`)
- **Issue:** Radix `TabsTrigger` activates on `onMouseDown` (button 0) in jsdom; bare `fireEvent.click` left `my_reports` active instead of switching to `followed`.
- **Fix:** Dispatched `fireEvent.mouseDown(followedTab, { button: 0, ctrlKey: false })` followed by `fireEvent.click(followedTab)`.
- **Files modified:** `src/components/dashboard/__tests__/ResidentDashboardClient.test.tsx`
- **Verification:** `npx vitest run src/components/dashboard/__tests__/ResidentDashboardClient.test.tsx` (3/3 passed) and full gate (28/28 files, 137/137 tests passed).
- **Committed in:** `2ca4642`

---

**Total deviations:** 1 minor test-event fix (Radix jsdom interaction)
**Impact on plan:** Zero scope creep; all plan criteria satisfied.

## Issues Encountered

None.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness
- Phase 4 (`RES-01`–`RES-04`) is complete and verified end-to-end. Ready for Phase 5 (Civic Intelligence Map & Analyst Drawer) and subsequent phases reusing `DashboardShell`, `ResidentDashboardClient` visual tokens, and `format-ist.ts`.
- `STATE.md` and `ROADMAP.md` were intentionally left untouched for orchestrator update.

## Self-Check: PASSED
- All 4 created files and 3 modified files exist and pass `typecheck`, `typecheck:amplify`, `lint`, `test` (137/137), and `build`.
- All 3 task commits (`0767aab`, `602a2e3`, `2ca4642`) are clean atomic commits with only plan files staged.
- Port 3104 confirmed free after smoke test; no unrelated files (`.agent/`, `AGENTS.md`, `.local-data/`, `.DS_Store`, `node_modules/`, `STATE.md`, `ROADMAP.md`) were staged or modified.

---
*Phase: 04-resident-dashboard*
*Completed: 2026-12-24*
