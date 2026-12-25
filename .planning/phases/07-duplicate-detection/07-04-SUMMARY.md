---
phase: 07-duplicate-detection
plan: 04
subsystem: ui
tags: [duplicate-detection, report-wizard, i18n, devanagari, react-testing-library, accessibility, fail-open]

requires:
  - phase: 07-duplicate-detection
    provides: Pure duplicate detection DTOs, hybrid scoring, and Zod v4 schemas (07-01)
  - phase: 07-duplicate-detection
    provides: Embedding port contracts and local/Bedrock adapters (07-02)
  - phase: 07-duplicate-detection
    provides: Authenticated POST /api/reports/duplicates/check, updated POST /api/reports/submit, and reversible POST /api/reports/[reportId]/unlink routes (07-03)
provides:
  - 19 bilingual EN/HI reportWizard duplicate review and undo microcopy keys in src/lib/i18n/dictionaries.ts (Western numerals 0-9 only)
  - Inline Step 3 mint/orange-accented DuplicateCandidatesCard component (src/components/report/DuplicateCandidatesCard.tsx) with matra-safe Devanagari rendering, local SVG-only preview guard, factor chips, and min-h-12 actions
  - Updated StepConfirmSubmit (src/components/report/StepConfirmSubmit.tsx) rendering loading/fail-open check states, DuplicateCandidatesCard, and post-submit reversible auto-link undo UI
  - Updated ReportWizardClient (src/components/report/ReportWizardClient.tsx) with W-04 short-input guard, fail-open AbortController Step 3 duplicate check fetch, attach/separate submit payloads, and handleUndoAutoLink handler
  - Extended React Testing Library suite (src/components/report/__tests__/report-wizard.test.tsx) covering confirm_prompt, separate_new, auto_link + undo, fail-open 500, and W-04 short-input guard
affects: [08-accountability-timeline, 09-moderation-triage, 10-e2e-verification]

tech-stack:
  added: []
  patterns:
    - "Fail-open Step 3 duplicate check with AbortController cleanup and W-04 short-input guard (title >= 4, summary >= 10)"
    - "Matra-safe candidate titles applying lang='hi' when Devanagari codepoints are detected plus leading-[1.5]"
    - "Strict relative SVG-only preview allowlist (/^\\/seed-evidence\\/[a-zA-Z0-9_-]+\\.svg$/) with neutral MapPinIcon fallback"
    - "Reversible post-submit auto-link undo sending expectedVersion to POST /api/reports/[reportId]/unlink"

key-files:
  created:
    - src/components/report/DuplicateCandidatesCard.tsx
  modified:
    - src/lib/i18n/dictionaries.ts
    - src/components/report/StepConfirmSubmit.tsx
    - src/components/report/ReportWizardClient.tsx
    - src/components/report/__tests__/report-wizard.test.tsx

key-decisions:
  - "Format both emitted factor-chip strings ('38 m', '82% text match') and colon-delimited variants ('distance:38', 'text_match:82') inside DuplicateCandidatesCard.tsx so UI rendering stays localized and resilient."
  - "Handle W-04 short-input guard both in StepAiReview ('Next' disabled) and inside ReportWizardClient's Step 3 useEffect (skipping fetch when title < 4 or summary < 10)."
  - "Display separate-submission confirmation pill when selectedSeparate is true while leaving the candidate card visible so residents can switch back before submitting."

patterns-established:
  - "All reportWizard interactive controls use min-h-12 (48px), strictly 400/600 weights, 14/16/24px scale, tabular-nums, and zero dangerouslySetInnerHTML / @aws-sdk/* / @/lib/env imports."

requirements-completed:
  - DEDUP-02
  - DEDUP-03

duration: 4min
completed: 2026-12-25
---

# Phase 7 Plan 04: Step 3 Inline Duplicate Review Card, Auto-Link Undo UI & EN/HI Copy Summary

**Bilingual EN/HI Step 3 inline duplicate confirmation UX (`DuplicateCandidatesCard.tsx`), fail-open duplicate check with `W-04` short-input guard, calm mint auto-link notice with reversible post-submit undo (`POST /api/reports/[reportId]/unlink`), and full Phase 7 gate passing (`typecheck`, `typecheck:amplify`, `lint`, 42/42 test files / 253/253 tests, `build`).**

## Performance

- **Duration:** ~4 min
- **Started:** 2026-12-25T09:21:46Z
- **Completed:** 2026-12-25T09:25:36Z
- **Tasks:** 3
- **Files modified:** 5 (1 created, 4 modified)

## Accomplishments
- Added all 19 bilingual EN/HI `dup*` keys to `Dictionary['reportWizard']`, `dictionaries.en.reportWizard`, and `dictionaries.hi.reportWizard` in `src/lib/i18n/dictionaries.ts` with Western numerals `0–9` only (verified zero Devanagari digits).
- Created `src/components/report/DuplicateCandidatesCard.tsx` strictly adhering to `01-UI-SPEC.md`: light-only surfaces (`bg-card`, `bg-mint`, `border-mint-border`, `border-[var(--civic-orange-border)]`, `bg-[var(--civic-orange-surface)]`), `400`/`600` weights only, `14/16/24px` sizes, `tabular-nums`, `min-h-12` buttons, `min-w-0 max-w-full`, `break-words [overflow-wrap:anywhere]`, fluid `grid-cols-[repeat(auto-fit,minmax(min(100%,260px),1fr))]`, `data-lenis-prevent`, `lang="hi"` + `leading-[1.5]` on Devanagari candidate titles, `/seed-evidence/*.svg`-only preview thumbnails, and zero `dangerouslySetInnerHTML`, `@aws-sdk/*`, or `@/lib/env` imports.
- Updated `src/components/report/StepConfirmSubmit.tsx` to display the checking pill (`role="status"`), non-blocking fail-open unavailable notice, `<DuplicateCandidatesCard />`, dynamic success headings/bodies for `wasAutoLinked` and `attachedToExisting`, and the reversible post-submit undo button (`dupUndoPrompt`, `min-h-12`).
- Updated `src/components/report/ReportWizardClient.tsx` to run a fail-open `AbortController`-managed `POST /api/reports/duplicates/check` on Step 3 mount with the `W-04` short-input guard (`title.length >= 4 && summary.length >= 10`), send `duplicateDecision` / `targetCanonicalIssueId` / `rejectedCandidateIds` to `/api/reports/submit`, call `POST /api/reports/[reportId]/unlink` with `expectedVersion` in `handleUndoAutoLink`, and reset all duplicate state on reset/back.
- Extended `src/components/report/__tests__/report-wizard.test.tsx` (10/10 passing) covering `confirm_prompt` attach flow, `separate_new` with `rejectedCandidateIds`, `auto_link` + reversible `/unlink`, fail-open HTTP `500`, `W-04` short-input guard, and static hygiene inspection across `DuplicateCandidatesCard.tsx`.

## Task Commits

Each task was committed atomically:

1. **Task 1: Add bilingual EN/HI duplicate review and undo copy to dictionaries.ts** - `44ad9ef` (feat)
2. **Task 2: Build DuplicateCandidatesCard and integrate into StepConfirmSubmit and ReportWizardClient** - `e89b595` (feat)
3. **Task 3: Extend report-wizard.test.tsx and run full Phase 7 verification gate** - `ebdda2e` (test)

## Files Created/Modified
- `src/lib/i18n/dictionaries.ts` - Added 19 EN/HI `dup*` keys under `reportWizard`.
- `src/components/report/DuplicateCandidatesCard.tsx` - Created inline mint/orange-accented duplicate review card with matra-safe titles, factor chips, safe SVG previews, and `min-h-12` attach/separate buttons.
- `src/components/report/StepConfirmSubmit.tsx` - Integrated checking/error banners, `DuplicateCandidatesCard`, dynamic linked/attached success copy, and reversible auto-link undo button.
- `src/components/report/ReportWizardClient.tsx` - Wired fail-open Step 3 duplicate check (`W-04` guarded), submit decision payload overrides, `handleUndoAutoLink`, and reset cleanup.
- `src/components/report/__tests__/report-wizard.test.tsx` - Added 5 duplicate UI tests (confirm attach, separate new, auto-link + undo, fail-open 500, W-04 guard) and updated existing happy-path `fetchMock`.

## Decisions Made
None beyond those documented in `key-decisions`.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] Fixed test mock tuple typing and Step 1 skip button / query assertions in `report-wizard.test.tsx`**
- **Found during:** Task 3 (`npm run typecheck` and `npm test`)
- **Issue:** New `vi.fn` callbacks omitted `_init?: RequestInit` (triggering 8 TS tuple-index errors), new tests clicked `'Next'` instead of Step 1's `'Continue to Review'`, `38 m away` intentionally appeared in both the metadata line and factor chip (`getAllByText`), and the `W-04` test verified Step 2's disabled `'Next'` state instead of clicking through.
- **Fix:** Added `_init?: RequestInit` to mock functions, clicked `'Continue to Review'` on Step 1, asserted `getAllByText(/38 m away/).length >= 1`, and asserted Step 2 `'Next'` disabled + zero fetches for short inputs.
- **Files modified:** `src/components/report/__tests__/report-wizard.test.tsx`
- **Verification:** Complete Phase 7 gate passed with exit code 0.
- **Committed in:** `ebdda2e`

---

**Total deviations:** 1 auto-fixed (1 Rule 1 test bug fix)
**Impact on plan:** Kept tests accurate against actual UI controls without altering production behavior.

## Issues Encountered
None.

## User Setup Required
None - no external service configuration required.

## Verification Results
- `npm run typecheck` — passed (0 errors)
- `npm run typecheck:amplify` — passed (0 errors)
- `npm run lint` — passed (0 errors, 0 warnings)
- Static hygiene check (`DuplicateCandidatesCard.tsx`, `StepConfirmSubmit.tsx`, `ReportWizardClient.tsx`) — zero `dangerouslySetInnerHTML`, `@aws-sdk/`, `from '@/lib/env'`, `font-medium`, or `font-bold`
- `npm test` — passed (**42/42 test files, 253/253 tests**, 3.54s)
- `npm run build` — passed (Next.js 16 production build clean, `/api/reports/duplicates/check`, `/api/reports/submit`, `/api/reports/[reportId]/unlink`, and `/report` compiled)

## Next Phase Readiness
- Phase 7 (`Duplicate Detection`, Plans `07-01`–`07-04`) is complete and verified end-to-end across domain math, Bedrock/local embeddings, local & PostgreSQL repositories, authenticated API routes, and bilingual Step 3 UX.
- Ready for Phase 8 (Canonical Issue Accountability Timeline UI & resident reopen flow).

## Self-Check: PASSED
- `src/lib/i18n/dictionaries.ts` — 19 EN/HI `dup*` keys added, zero Devanagari digits
- `src/components/report/DuplicateCandidatesCard.tsx` — exists, obeys `01-UI-SPEC.md`, zero forbidden imports/patterns
- `src/components/report/StepConfirmSubmit.tsx` — renders checking/fail-open banners, `DuplicateCandidatesCard`, and `onUndoAutoLink`
- `src/components/report/ReportWizardClient.tsx` — calls `/api/reports/duplicates/check` with `W-04` guard and `/api/reports/[reportId]/unlink`
- `src/components/report/__tests__/report-wizard.test.tsx` — 10/10 tests passed
- Commits `44ad9ef`, `e89b595`, `ebdda2e` verified on `main`
- Full verification gate (`typecheck`, `typecheck:amplify`, `lint`, `test`, `build`) exited 0 (42/42 files, 253/253 tests)

---
*Phase: 07-duplicate-detection*
*Completed: 2026-12-25*
