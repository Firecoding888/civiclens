---
phase: 09-moderator-dashboard
plan: 03
subsystem: ui
tags: [moderator, radix, checkbox, i18n, bilingual, devanagari, dialogs, closing-photo, tailwind]

requires:
  - phase: 09-moderator-dashboard
    plan: 01
    provides: "Moderation domain contracts (Zod v4 schemas, ALLOWED_STAGE_TRANSITIONS, ClosingPhotoCheckResponseSchema, ModeratorQueueDTOSchema)"
  - phase: 08-evidence-timeline
    provides: "AiProvenancePopover supporting overrideInfo and showHumanEdits={false}"
  - phase: 06-ai-reporting-assistant
    provides: "compressAndStripExif() and presigned PUT upload seam (/api/reports/uploads/presign)"
  - phase: 04-resident-dashboard
    provides: "DashboardShell visual hierarchy (KPI strip, tabbed bounded native-scroll tables, rounded-2xl cards)"
provides:
  - "Accessible Radix Checkbox primitive (src/components/ui/checkbox.tsx) wrapping radix-ui with zero new packages"
  - "Complete bilingual EN & HI moderator copy namespace in src/lib/i18n/dictionaries.ts with exact key parity and Western numerals"
  - "ModeratorAccessDenied (403 card with explicit lang/leading-[1.5] on 24px heading)"
  - "DuplicateReviewCard (side-by-side comparison grid with safe publicAssetPath preview, Merge/Dismiss/Inspect)"
  - "MergeIssueDialog, UnmergeDialog, SplitIssueDialog (useModalScrollLock, data-lenis-prevent, optimistic version CAS, 409 conflict hook)"
  - "IssueTriageSheet (Verify/Reject, non-destructive AI Override, Stage/Resolve with EXIF-stripped auto closing-photo check + non-blocking amber advisory warning banner + Why? provenance popover)"
  - "ModeratorDashboardClient (4 KPIs, instant filters, 5 tabbed max-h-[480px] data-lenis-prevent queues, centralized refreshQueue & bilingual 409 conflict handler)"
affects: [09-04, phase-10]

tech-stack:
  added: []
  patterns:
    - "Keyed inner form components inside Radix Dialog/Sheet containers to eliminate react-hooks/set-state-in-effect cascading renders"
    - "Non-blocking advisory AI closing-photo banner (D-11) keeping Resolve submit enabled regardless of warning flags or check errors"
    - "Centralized 409 CONFLICT callback showing bilingual sonner warning toast and immediately refetching /api/moderator/queue"
    - "next/image with unoptimized prop for strictly validated relative publicAssetPath thumbnails (zero @next/next/no-img-element warnings)"

key-files:
  created:
    - src/components/ui/checkbox.tsx
    - src/components/moderator/ModeratorAccessDenied.tsx
    - src/components/moderator/DuplicateReviewCard.tsx
    - src/components/moderator/MergeIssueDialog.tsx
    - src/components/moderator/UnmergeDialog.tsx
    - src/components/moderator/SplitIssueDialog.tsx
    - src/components/moderator/IssueTriageSheet.tsx
    - src/components/moderator/ModeratorDashboardClient.tsx
  modified:
    - src/lib/i18n/dictionaries.ts

key-decisions:
  - "Used keyed inner form components (key={issue.id + ':' + issue.version}) inside Merge/Unmerge/Split dialogs and IssueTriageSheet so form state resets cleanly on open or version refresh without calling setState inside useEffect."
  - "Switched safe relative publicAssetPath previews to next/image (unoptimized) to eliminate @next/next/no-img-element ESLint warnings while keeping private s3Key assets hidden behind a metadata pill."
  - "Passed showHumanEdits={false} to all AiProvenancePopover instances in IssueTriageSheet.tsx (classification, consistent closing-photo check, and warning closing-photo check) per W-05."
  - "Left DashboardShell wrapping to src/app/moderator/page.tsx (matching Phase 4 src/app/dashboard/page.tsx convention) so ModeratorDashboardClient renders cleanly inside DashboardShell."

patterns-established:
  - "Moderator UI strictly enforces 01-UI-SPEC.md: light-only v1, font-normal/font-semibold (400/600) only, 14/16/24/36px scale, tabular-nums Western digits, lang='hi' + leading-[1.5] Devanagari protection, min-h-12 hit targets, data-lenis-prevent on every dialog/sheet/popover/select/scroll queue."

requirements-completed: [MOD-01, MOD-02, MOD-03, MOD-04]

duration: 7min
completed: 2026-12-25
---

# Phase 9 Plan 03: Moderator UI Workspace, Reversible Graph Dialogs & Advisory Closing-Photo Check Summary

**Accessible Radix Checkbox primitive, matching EN/HI moderator dictionaries, and 7 modular `src/components/moderator/*` components delivering the full triage workspace, side-by-side duplicate review, reversible Merge/Unmerge/Split modals, AI override sheet, and non-blocking auto closing-photo check.**

## Performance

- **Duration:** ~7 min
- **Completed:** 2026-12-25
- **Tasks:** 3/3
- **Files modified:** 9 (8 created, 1 modified)

## Accomplishments
- Added `src/components/ui/checkbox.tsx` wrapping `radix-ui` `Checkbox.Root` / `Checkbox.Indicator` with crisp focus ring and checked states and zero new packages.
- Authored matching `en` and `hi` `moderator` namespaces in `src/lib/i18n/dictionaries.ts` covering header, `403` panel, 4 KPIs, 5 tabs, filters, duplicate review, Merge/Unmerge/Split dialogs, Verify/Reject/Override/Stage drawer, closing-photo advisory flags, merged history, empty states, and `409` conflict toast.
- Built `ModeratorAccessDenied.tsx` (`403` card with explicit `lang={locale === 'hi' ? 'hi' : undefined}` and `leading-[1.5]` on its `24px` heading), `DuplicateReviewCard.tsx`, `MergeIssueDialog.tsx` (with direction swap & `>= 10` char reason), `UnmergeDialog.tsx` (snapshot summary & `>= 10` char reason), and `SplitIssueDialog.tsx` (Radix `Checkbox` list enforcing `>= 1` selected and `>= 1` remaining).
- Built `IssueTriageSheet.tsx` with Verify/Reject, non-destructive AI Category/Severity Override, Lifecycle Stage Advancement & Resolution, EXIF-stripped proof photo upload (`compressAndStripExif` → `/api/reports/uploads/presign` → `PUT`) auto-triggering `POST /api/moderator/issues/[id]/verify-closing-photo`, non-blocking amber warning banner with flag chips + `AiProvenancePopover` (`showHumanEdits={false}`), and always-enabled Resolve button when note is valid (D-11).
- Built `ModeratorDashboardClient.tsx` mirroring Phase 4 Resident Dashboard inside `DashboardShell` with 4 KPIs, instant search/category/jurisdiction filters, 5 tabbed `max-h-[480px] overflow-y-auto` `data-lenis-prevent` queues, and centralized `refreshQueue()` + bilingual `409 CONFLICT` handler.

## Task Commits

1. **Task 1: Add Radix Checkbox primitive and bilingual EN/HI moderator dictionary** - `9a429f5` (feat)
2. **Task 2: Build ModeratorAccessDenied, DuplicateReviewCard, Merge/Unmerge/Split dialogs** - `3de907d` (feat)
3. **Task 3: Build IssueTriageSheet and ModeratorDashboardClient** - `b206eeb` (feat)

## Files Created/Modified
- `src/components/ui/checkbox.tsx` (created) — Radix Checkbox wrapper with accessible focus/checked states
- `src/lib/i18n/dictionaries.ts` (modified) — matching EN and HI `moderator` copy namespaces
- `src/components/moderator/ModeratorAccessDenied.tsx` (created) — bilingual `403` panel with `/dashboard` and `/map` links
- `src/components/moderator/DuplicateReviewCard.tsx` (created) — side-by-side duplicate comparison card with Merge/Dismiss/Inspect
- `src/components/moderator/MergeIssueDialog.tsx` (created) — confirmation modal with swap direction and optimistic locking
- `src/components/moderator/UnmergeDialog.tsx` (created) — reversible unmerge dialog displaying snapshot summary
- `src/components/moderator/SplitIssueDialog.tsx` (created) — multi-select Radix Checkbox split modal enforcing `>= 1` selected & `>= 1` remaining
- `src/components/moderator/IssueTriageSheet.tsx` (created) — triage drawer with Verify/Reject, AI Override, Stage/Resolve, and auto non-blocking closing-photo check
- `src/components/moderator/ModeratorDashboardClient.tsx` (created) — 4 KPIs, filters, 5 tabbed bounded native-scroll queues, dialogs, and `409` auto-refresh

## Decisions Made
- Used keyed inner form components inside Radix dialogs/sheets so form state resets cleanly on open/version change without triggering React 19 `react-hooks/set-state-in-effect`.
- Used `next/image` (`unoptimized`) for strictly validated relative `publicAssetPath` thumbnails to achieve zero ESLint warnings.
- Passed `showHumanEdits={false}` on all `AiProvenancePopover` instances in `IssueTriageSheet.tsx` (W-05).

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Lint] Replaced `useEffect` state resets with keyed inner form components**
- **Found during:** Task 2 verification (`npm run lint`)
- **Issue:** React 19 ESLint rule `react-hooks/set-state-in-effect` flagged synchronous `setState` inside `useEffect` in `MergeIssueDialog`, `UnmergeDialog`, and `SplitIssueDialog`.
- **Fix:** Extracted keyed inner `*Form` components so React naturally initializes clean form state on open or entity/version change.
- **Files modified:** `MergeIssueDialog.tsx`, `UnmergeDialog.tsx`, `SplitIssueDialog.tsx` (and applied proactively to `IssueTriageSheet.tsx`)
- **Committed in:** `3de907d`, `b206eeb`

**2. [Rule 1 - Lint] Replaced `<img>` with `next/image` (`unoptimized`)**
- **Found during:** Task 2 verification (`npm run lint`)
- **Issue:** `@next/next/no-img-element` warning on safe relative thumbnail preview in `DuplicateReviewCard.tsx`.
- **Fix:** Used `next/image` with `width`/`height` and `unoptimized`.
- **Files modified:** `DuplicateReviewCard.tsx` (and applied proactively to `IssueTriageSheet.tsx`)
- **Committed in:** `3de907d`, `b206eeb`

**3. [Rule 1 - Type] Removed redundant `formatNumber()` around `formatBytesKb()` string output**
- **Found during:** Task 3 typecheck verification
- **Issue:** `formatBytesKb()` already returns a formatted Western-digit `string`, causing `TS2345` when passed to `formatNumber(number)`.
- **Fix:** Passed `formatBytesKb(photoSizeBytes)` directly to `fillTemplate`.
- **Files modified:** `src/components/moderator/IssueTriageSheet.tsx`
- **Committed in:** `b206eeb`

---

**Total deviations:** 3 auto-fixed (3 Rule 1 fixes)
**Impact on plan:** Zero scope creep; achieved zero TypeScript errors and zero ESLint errors/warnings.

## Verification Output
- `npm run typecheck`: exited 0
- `npm run lint`: exited 0 (0 errors, 0 warnings)
- Static invariant audit (`font-medium|font-bold|dangerouslySetInnerHTML|@aws-sdk|@/lib/env|dark:` across `src/components/moderator/` and `src/components/ui/checkbox.tsx`): CLEAN (0 matches)
- W-05 check: `showHumanEdits={false}` on all 3 `AiProvenancePopover` calls in `IssueTriageSheet.tsx`; `lang={isHi ? 'hi' : undefined}` and `leading-[1.5]` on `ModeratorAccessDenied.tsx` `24px` heading
- `409` check: handled in `IssueTriageSheet.tsx` (5 fetches), `MergeIssueDialog.tsx`, `UnmergeDialog.tsx`, `SplitIssueDialog.tsx`, and `ModeratorDashboardClient.tsx`

## Issues Encountered
None.

## User Setup Required
None - no external service configuration required.

## Next Phase Readiness
Wave 3 (`09-04`: `/moderator` RSC page wiring `DashboardShell` + `ModeratorAccessDenied` / `ModeratorDashboardClient`, `loading.tsx`, `error.tsx`, and UI/route tests) can consume all exported components cleanly.

## Self-Check: PASSED
- All 3 task commits (`9a429f5`, `3de907d`, `b206eeb`) exist on `main`.
- All 9 target files verified with `npm run typecheck && npm run lint` (0 errors, 0 warnings).
- Did not touch `src/app/api/**`, `src/app/moderator/**`, `src/components/moderator/__tests__/`, `STATE.md`, or `ROADMAP.md`.
