---
phase: 08-evidence-timeline
plan: 03
subsystem: ui, i18n, components
tags: [react-19, tailwind-v4, radix-dialog, radix-popover, bilingual-en-hi, devanagari, ai-provenance, exif-strip, sonner]

requires:
  - phase: 01-project-architecture-and-design-system
    provides: "01-UI-SPEC.md tokens (400/600 weights, 14/16/24/36px scale, mint/orange/blue surfaces, Devanagari leading-[1.5], min-h-12, data-lenis-prevent, overflow-x: clip)"
  - phase: 06-ai-reporting-assistant
    provides: "AiProvenancePopover styling, compressAndStripExif() EXIF stripper, /api/reports/uploads/presign upload seam"
  - phase: 08-evidence-timeline
    provides: "08-01 PublicIssueDTO, PublicAiProvenance, IssueViewerState, ConfirmIssue/ReopenIssue Zod contracts, timeline bucket/reopen helpers"
provides:
  - "Complete EN/HI issueTimeline dictionary section in src/lib/i18n/dictionaries.ts"
  - "Backwards-compatible AiProvenancePopover supporting optional humanEditedFields, showHumanEdits, and overrideInfo"
  - "Modular src/components/issues/* Evidence-to-Accountability Timeline client workspace (7 components)"
affects: [08-04, 09-moderation]

tech-stack:
  added: []
  patterns:
    - "Shared isSafePublicAssetPath() mirroring full PublicAssetPathSchema rules before rendering any public <img>"
    - "Multilingual evidence cards pairing mobile min-h-12 Original HI/Hinglish | Normalized EN toggle with desktop md:grid-cols-2 side-by-side comparison"
    - "In-modal URL.createObjectURL photo preview revoked cleanly on clear/unmount before presigned PUT upload"
    - "Render-phase route-ID state sync avoiding synchronous setState inside useEffect"

key-files:
  created:
    - src/components/issues/ConfirmFollowButton.tsx
    - src/components/issues/ResolutionProofCard.tsx
    - src/components/issues/ReopenIssueDialog.tsx
    - src/components/issues/IssueSummaryRail.tsx
    - src/components/issues/TimelineFilterBar.tsx
    - src/components/issues/TimelineEventCard.tsx
    - src/components/issues/IssueTimelineClient.tsx
  modified:
    - src/lib/i18n/dictionaries.ts
    - src/components/report/AiProvenancePopover.tsx

key-decisions:
  - "Exported isSafePublicAssetPath() from ResolutionProofCard.tsx so TimelineEventCard.tsx and IssueTimelineClient.tsx enforce identical PublicAssetPathSchema guards with zero extra files."
  - "Typed AiProvenancePopoverProps.provenance as Omit<AiProvenance, 'humanEditedFields'> & optional humanEditedFields so both Phase 6 StepAiReview and Phase 8 PublicAiProvenance work seamlessly."
  - "Synchronized route issue ID changes during render instead of inside useEffect to avoid unnecessary cascading renders and satisfy React 19 ESLint rules."

patterns-established:
  - "All Phase 8 interactive controls use min-h-12 (48px), strictly font-normal/font-semibold, Western numerals (tabular-nums), lang='hi' + leading-[1.5] on Devanagari text, and plain React text nodes."

requirements-completed:
  - TIME-01
  - TIME-02
  - TIME-03
  - TIME-04

duration: ~4min
completed: 2026-12-25
---

# Phase 8 Plan 03: Evidence Timeline UI Components & Bilingual Copy Summary

**Complete EN/HI `issueTimeline` dictionary, backwards-compatible `AiProvenancePopover`, and 7 modular `src/components/issues/*` components delivering the split-layout Evidence-to-Accountability Timeline UI**

## Performance

- **Duration:** ~4 min
- **Started:** 2026-12-25T10:06:38Z
- **Completed:** 2026-12-25T10:10:00Z
- **Tasks:** 3
- **Files modified:** 9

## Accomplishments
- Extended `src/lib/i18n/dictionaries.ts` (`Dictionary` interface + both `en` and `hi` objects) with full `issueTimeline` copy covering summary rail, merged banner, filters/sort, multilingual toggles, AI provenance, confirm/follow, resolution proof, reopen dialog, and error/empty/loading states with Western numerals (`0–9`).
- Backwards-compatibly generalized `src/components/report/AiProvenancePopover.tsx` with optional `humanEditedFields` (default `[]`), `showHumanEdits` (default `true`), and `overrideInfo` (`isHumanOverridden`, `overrideNote`), keeping Phase 6 `StepAiReview.tsx` untouched and passing all 10 `report-wizard.test.tsx` tests.
- Created `ConfirmFollowButton.tsx` (signed-out `/sign-in?next=%2Fissues%2F...` CTA, disabled note on merged shadow issues, authenticated idempotent toggle to `POST /api/issues/[id]/confirm`), `ResolutionProofCard.tsx` (mint proof panel, safe `isSafePublicAssetPath()` image guard, non-PII photo badge, role-gated reopen trigger), and `ReopenIssueDialog.tsx` (Radix Dialog with `data-lenis-prevent`, `10..1000` char validation, `compressAndStripExif()` + revoked `URL.createObjectURL` preview, confirmed `{ uploadUrl, storageKey }` presign PUT upload, `409`/`403`/`200` handling).
- Created `IssueSummaryRail.tsx` (sticky `lg:top-20` rail, status/severity/ID badges, advisory Delhi NCR routing hint + SLA window, distinct 2x2 KPI tiles, confirm button, map link, resolution proof), `TimelineFilterBar.tsx` (4 live-count `min-h-12` filter pills + oldest/newest toggle), `TimelineEventCard.tsx` (orange reopened highlight, mobile EN/HI toggle + desktop `md:grid-cols-2` side-by-side comparison, safe asset/badge media handling, voice transcript, reused `AiProvenancePopover`), and `IssueTimelineClient.tsx` (`lg:grid-cols-12` over `overflow-x-clip`, mint merged shadow redirect banner, derived `resolvedMeta` from latest `statusTo === 'resolved'` public event, live refresh on reopen/conflict).

## Task Commits

Each task was committed atomically:

1. **Task 1: Add EN/HI issueTimeline dictionaries and extend AiProvenancePopover compatibly** - `89e1722` (`feat(08-03): add EN/HI issueTimeline copy and extend AiProvenancePopover`)
2. **Task 2: Build ConfirmFollowButton, ResolutionProofCard, and ReopenIssueDialog** - `247e683` (`feat(08-03): add confirm button, resolution proof card, and reopen dialog`)
3. **Task 3: Build IssueSummaryRail, TimelineFilterBar, TimelineEventCard, and IssueTimelineClient** - `c2db9b1` (`feat(08-03): add split-layout Evidence Timeline client components`)

## Files Created/Modified
- `src/lib/i18n/dictionaries.ts` — Added complete EN and HI `issueTimeline` dictionaries.
- `src/components/report/AiProvenancePopover.tsx` — Backwards-compatible `showHumanEdits`, optional `humanEditedFields`, and `overrideInfo` support.
- `src/components/issues/ConfirmFollowButton.tsx` — Created signed-out sign-in link, merged guard, and authenticated idempotent confirm/unfollow button.
- `src/components/issues/ResolutionProofCard.tsx` — Created mint resolution proof card + exported `isSafePublicAssetPath()`.
- `src/components/issues/ReopenIssueDialog.tsx` — Created Radix reopen modal with EXIF-stripped photo upload and optimistic locking.
- `src/components/issues/IssueSummaryRail.tsx` — Created sticky summary rail with KPIs, advisory jurisdiction routing hint, confirm button, map link, and resolution proof.
- `src/components/issues/TimelineFilterBar.tsx` — Created 4-bucket live-count filter pill bar and oldest/newest sort toggle.
- `src/components/issues/TimelineEventCard.tsx` — Created timeline event card with orange reopen styling, mobile toggle + wide side-by-side multilingual view, safe media, and `AiProvenancePopover`.
- `src/components/issues/IssueTimelineClient.tsx` — Created split-layout client timeline workspace with merged banner, `resolvedMeta` derivation, and live reopen/conflict refresh.

## Decisions Made
- Exported `isSafePublicAssetPath()` from `ResolutionProofCard.tsx` to enforce the full `PublicAssetPathSchema` rules consistently across all image rendering sites without creating files outside the plan.
- Relaxed `AiProvenancePopoverProps.provenance` to make `humanEditedFields` optional inside `provenance` so `PublicAiProvenance` from Phase 8 passes cleanly while retaining full compatibility with Phase 6 `AiProvenance`.
- Used render-phase `trackedIssueId` synchronization in `IssueTimelineClient.tsx` so client state resets cleanly on issue route navigation without synchronous `setState` inside `useEffect`.

## Deviations from Plan
None - plan executed faithfully as written, incorporating all checker warnings (WARNING-2 full safe asset path check, WARNING-3 `resolvedMeta` derivation from latest `statusTo === 'resolved'` event, WARNING-4 verified `uploadUrl`/`storageKey` presign fields, and strict `01-UI-SPEC.md` + parallel isolation invariants).

## Verification Results
- `npm run typecheck` — passed (exit 0)
- `npm run lint` — passed (exit 0, zero errors/warnings)
- `npx vitest run src/components/report/__tests__/report-wizard.test.tsx` — 1 test file passed, 10 tests passed
- Static invariant grep (`font-medium|font-bold|dangerouslySetInnerHTML|@aws-sdk|@/lib/env|s3Key`) across `src/components/issues/` and `src/components/report/AiProvenancePopover.tsx` — `CLEAN`

## Issues Encountered
None.

## User Setup Required
None - no external service configuration required.

## Next Phase Readiness
Wave 3 (`08-04`: replacing `src/app/issues/[id]/page.tsx` with the live RSC + loading/error/not-found polish + Phase 8 UI/route tests) can proceed immediately against `IssueTimelineClient` and Wave 2 API routes (`08-02`).

## Self-Check: PASSED

---
*Phase: 08-evidence-timeline*
*Completed: 2026-12-25*
