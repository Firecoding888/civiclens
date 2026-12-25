---
phase: 06-ai-reporting-assistant
plan: 04
subsystem: ui
tags: [nextjs-rsc, react-19, maplibre, mediarecorder, exif-canvas, radix-ui, rtl, vitest, i18n]

# Dependency graph
requires:
  - phase: 01-project-architecture-and-design-system
    provides: 01-UI-SPEC.md tokens, DashboardShell, EN/HI I18nProvider, Radix UI primitives
  - phase: 05-civic-intelligence-map
    provides: CivicMapCanvas MapLibre v6 worker URL pattern, delhi-ncr-localities.ts, jurisdictions.ts
  - phase: 06-ai-reporting-assistant
    provides: Pure report-intake Zod v4 contracts (06-01), dual-mode adapters (06-02), authenticated /api/reports/* routes (06-03)
provides:
  - EXIF-stripping canvas photo compressor and audio MIME/file validators (src/components/report/media-utils.ts)
  - MediaRecorder voice capture hook with webm/mp4 negotiation, 60s cap, and track/timer/URL cleanup (src/components/report/useVoiceRecorder.ts)
  - Dynamic ssr:false MapLibre pin picker + GPS + non-WebGL fallback (src/components/report/ReportLocationPicker.tsx)
  - Provenance badge + expandable 'Why?' Radix Popover (src/components/report/AiProvenancePopover.tsx)
  - 3-step guided /report AI Reporting Assistant wizard inside DashboardShell (StepCapture, StepAiReview, StepConfirmSubmit, ReportWizardClient)
  - Authenticated /report RSC enforcing getServerSession() redirect and seeding initialHideNamePublicly
  - Vitest + RTL test suites covering media utils, transcript gate, mismatch banner, Why? popover, privacy switch, non-WebGL fallback, and static XSS/SDK safety
affects:
  - 07 (duplicate-detection engine can intercept Step 3 submit response)
  - 08 (/issues/[id] canonical timeline target linked from Step 3 post-submit card)
  - 09 (moderator overrides kept clean via humanEditedFields tracking)

# Tech tracking
tech-stack:
  added: []
  patterns:
    - Client-side EXIF stripping via createImageBitmap({ imageOrientation: 'from-image' }) + HTMLImageElement fallback + canvas re-encode (<= 1600px, <= 1.5 MB target, 5 MB cap)
    - useMemo + cleanup useEffect for preview object URLs (React 19 react-hooks/set-state-in-effect compliant)
    - MapLibre worker URL via new URL('maplibre-gl/dist/maplibre-gl-worker.mjs', import.meta.url) with dynamic ssr:false and non-WebGL coordinate/locality fallback
    - Fluid responsive grids using grid-cols-[repeat(auto-fit,minmax(min(100%,...),1fr))] with min-w-0 max-w-full and break-words [overflow-wrap:anywhere]
    - >= 48px (min-h-12) mobile hit targets on language pills, Hide Name Publicly switch label wrapper, severity buttons, and primary wizard CTAs

key-files:
  created:
    - src/components/report/media-utils.ts
    - src/components/report/useVoiceRecorder.ts
    - src/components/report/ReportLocationPicker.tsx
    - src/components/report/AiProvenancePopover.tsx
    - src/components/report/StepCapture.tsx
    - src/components/report/StepAiReview.tsx
    - src/components/report/StepConfirmSubmit.tsx
    - src/components/report/ReportWizardClient.tsx
    - src/components/report/__tests__/media-utils.test.ts
    - src/components/report/__tests__/report-wizard.test.tsx
  modified:
    - src/app/report/page.tsx

key-decisions:
  - "Used useMemo + cleanup useEffect instead of setState-in-effect for photo preview object URLs in StepCapture and StepConfirmSubmit to satisfy React 19 react-hooks/set-state-in-effect."
  - "Reused CivicMapCanvas worker URL pattern (new URL('maplibre-gl/dist/maplibre-gl-worker.mjs', import.meta.url)) without referencing public/vendor/maplibre-gl-worker.mjs."
  - "Enforced >= 48px (min-h-12) touch targets on Auto/Hindi/English language pills, Hide Name Publicly switch label wrapper, severity buttons, and primary/remove/close buttons."
  - "Kept secondary AI signals (subcategory, urgencyRationale, landmarkHints, actionability, visionTextConsistencyHint) strictly read-only plain text nodes alongside editable core pre-fill fields and non-blocking amber mismatch banner."
  - "Polled GET /api/reports/jobs/[jobId] with bounded interval (800ms, max 90 attempts) and AbortController teardown on unmount in both local and AWS modes."

patterns-established:
  - "All /report UI components strictly adhere to 01-UI-SPEC.md (light-only, 400/600 weights, 14/16/24/36px scale, leading-[1.5], Western digits tabular-nums, data-lenis-prevent, overflow-x: clip, zero dangerouslySetInnerHTML, zero @aws-sdk/* imports)."

requirements-completed: [AI-01, AI-03, AI-04, AI-05]

# Metrics
duration: 5min
completed: 2026-12-25
---

# Phase 6: AI Reporting Assistant — Plan 04 Summary

**Authenticated, mobile-first 3-step `/report` AI Reporting Assistant UI with EXIF-stripping photo compression, `MediaRecorder` voice capture, dynamic MapLibre/fallback pin picker, editable transcript gate, amber mismatch banner, `"Why?"` provenance popover, and privacy-seeded submission.**

## Performance

- **Duration:** ~5 min
- **Started:** 2026-12-25T06:59:02Z
- **Completed:** 2026-12-25T07:03:50Z
- **Tasks:** 3
- **Files modified:** 11 (10 created, 1 modified)

## Accomplishments
- Built `media-utils.ts`, `useVoiceRecorder.ts`, and `ReportLocationPicker.tsx` with canvas EXIF stripping (`<= 1600px`, `<= 1.5 MB` target / `5 MB` cap), `audio/webm` ↔ `audio/mp4` negotiation with `60s` cap and full track/timer/URL cleanup, audio upload fallback (`<= 10 MB`), `ssr: false` MapLibre worker pattern, GPS Connaught Place fallback, and non-WebGL locality/coordinate fallback.
- Built `AiProvenancePopover.tsx`, `StepCapture.tsx`, `StepAiReview.tsx`, `StepConfirmSubmit.tsx`, `ReportWizardClient.tsx`, and replaced `src/app/report/page.tsx` with an authenticated RSC redirecting unauthenticated users to `/sign-in?next=%2Freport` and seeding `initialHideNamePublicly` from `getPorts().auth.getUserProfile(session.userId)`.
- Implemented the full D-07/D-08/D-10/D-11/D-12 UX: default `Auto (hi-IN + en-IN)` selector with `min-h-12` Hindi/English pills, editable transcript gate before `POST /api/reports/analyze`, non-blocking amber mismatch banner, editable core fields tracking `humanEditedFields`, read-only advisory insights rendered as plain text, expandable `"Why?"` Radix popover, and `"Hide Name Publicly"` switch linking directly to `/dashboard` and `/issues/${canonicalPublicKey}`.
- Added 16 unit/RTL tests in `media-utils.test.ts` (11) and `report-wizard.test.tsx` (5) covering resize math, audio MIME negotiation/validation, Western-digit formatters, EN/HI labels, transcript gate, mismatch banner, read-only insights, `"Why?"` popover, privacy switch, non-WebGL fallback, and static XSS/SDK safety.

## Task Commits

1. **Task 1: Create media-utils.ts, useVoiceRecorder.ts, and ReportLocationPicker.tsx** - `48742d6` (feat)
2. **Task 2: Build 3-step wizard components, AiProvenancePopover, ReportWizardClient, and authenticated /report RSC** - `5ed9af9` (feat)
3. **Task 3: Add unit & RTL tests for media utils and /report wizard and fix objectURL hook** - `7a2f03c` (test)

## Files Created/Modified
- `src/components/report/media-utils.ts` - EXIF-stripping canvas compressor, resize math, audio MIME negotiation & validation, Western-digit formatters
- `src/components/report/useVoiceRecorder.ts` - `MediaRecorder` hook (`webm`/`mp4`, `60s` cap, unmount track/timer/URL cleanup)
- `src/components/report/ReportLocationPicker.tsx` - Dynamic MapLibre pin picker, locality search, GPS with Connaught Place fallback, non-WebGL coordinate/locality fallback
- `src/components/report/AiProvenancePopover.tsx` - Provenance badge (`AI Verified` / `Demo Fallback` + confidence `%`) and expandable `"Why?"` Radix popover
- `src/components/report/StepCapture.tsx` - Wizard Step 1 (photo, EN/HI/Hinglish text, voice recorder + upload fallback, dynamic location picker)
- `src/components/report/StepAiReview.tsx` - Wizard Step 2 (editable transcript gate, amber mismatch banner, editable core fields, read-only advisory insights)
- `src/components/report/StepConfirmSubmit.tsx` - Wizard Step 3 (compact summary, `"Hide Name Publicly"` switch `min-h-12`, submit, post-submit `/dashboard` and `/issues/[id]` links)
- `src/components/report/ReportWizardClient.tsx` - 3-step orchestrator driving `/api/reports/*` presign, PUT, transcribe, analyze, bounded job polling, and submit
- `src/app/report/page.tsx` - Authenticated RSC mounting `ReportWizardClient` inside `DashboardShell`
- `src/components/report/__tests__/media-utils.test.ts` - 11 unit tests for resize math, audio MIME negotiation, file validation, and Western-digit formatting
- `src/components/report/__tests__/report-wizard.test.tsx` - 5 RTL tests for wizard flow, EN/HI labels, transcript gate, mismatch banner, `"Why?"` popover, privacy toggle, non-WebGL fallback, and static safety

## Verification Output
- `npx vitest run src/components/report` → `Test Files 2 passed (2), Tests 16 passed (16)`
- `npm run typecheck` (`tsc --noEmit`) → exit 0, zero errors
- `npm run typecheck:amplify` (`tsc --noEmit -p amplify/tsconfig.json`) → exit 0, zero errors
- `npm run lint` (`eslint`) → exit 0, zero errors
- `npm test` (`vitest run`) → `Test Files 37 passed (37), Tests 203 passed (203)`
- `npm run build` (`next build`) → exit 0, `/report` dynamic route built cleanly (note: pre-existing Turbopack dynamic fs tracing warnings in `local/upload-store.ts` and `cognito-server.ts` from prior plans)

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] Avoided synchronous `setState` in `useEffect` for photo preview URLs**
- **Found during:** Task 3 (`npm run lint`)
- **Issue:** ESLint `react-hooks/set-state-in-effect` flagged `setPhotoPreviewUrl(null)` inside `useEffect` in `StepCapture.tsx` and `StepConfirmSubmit.tsx`.
- **Fix:** Replaced `useState` + `useEffect` creation with `useMemo(() => photo ? URL.createObjectURL(photo.file) : null, [photo])` plus a cleanup-only `useEffect` calling `URL.revokeObjectURL`.
- **Files modified:** `src/components/report/StepCapture.tsx`, `src/components/report/StepConfirmSubmit.tsx`
- **Verification:** `npm run lint` and `npm test` exit 0.
- **Committed in:** `7a2f03c`

**2. [Rule 3 - Blocking] Added `next/navigation` mock and unconditional `URL.createObjectURL` spy in RTL test**
- **Found during:** Task 3 (`npx vitest run src/components/report`)
- **Issue:** `I18nProvider` requires `useRouter()`, and Vitest 5's built-in `URL.createObjectURL` wrapper throws `Vitest cannot read the bytes of a jsdom Blob` when passed a jsdom `File`.
- **Fix:** Mocked `next/navigation`'s `useRouter`, spied on `URL.createObjectURL` / `URL.revokeObjectURL` in `beforeEach`, and mocked `HTMLCanvasElement.prototype.getContext` to return `null` for the non-WebGL test.
- **Files modified:** `src/components/report/__tests__/report-wizard.test.tsx`
- **Verification:** `npx vitest run src/components/report` (`16/16` passed).
- **Committed in:** `7a2f03c`

**Total deviations:** 2 auto-fixed (1 Rule 1 lint/effect bug, 1 Rule 3 test harness block)
**Impact on plan:** Clean minimal fixes; zero scope creep.

## Issues Encountered

None beyond the two auto-fixed issues above.

## User Setup Required

**Live `ap-south-1` AWS empirical checks (`human_needed` for deployed sandbox):**
- Verify real Delhi NCR Hinglish/Hindi `<30s` audio clips comparing `auto (hi-IN + en-IN)` vs explicit `hi-IN` / `en-IN` Transcribe Batch accuracy.
- Measure Amazon Nova Lite `strict: true` tool invocation latency and schema adherence on multimodal photo+text inputs.
- Verify browser direct-to-S3 presigned PUT CORS headers (`PUT`, `Content-Type`) and Amplify async Lambda invoke IAM permissions.

## Next Phase Readiness
- Phase 6 (`06-01` through `06-04`) is complete and passes the full typecheck, Amplify typecheck, lint, unit/integration/RTL test suite (37 files, 203 tests), and production `next build`.
- Ready for Phase 7 (Duplicate Detection Engine) to plug into `POST /api/reports/submit` and `SubmitReportResult`.

## Self-Check: PASSED

- All 11 target files exist and match plan specifications.
- All 3 atomic task commits (`48742d6`, `5ed9af9`, `7a2f03c`) succeeded on `main`.
- Zero `dangerouslySetInnerHTML`, zero `@aws-sdk/*`, and zero `src/lib/env.ts` imports inside `src/components/report/`.
- Full Phase 6 verification gate passed cleanly (`typecheck`, `typecheck:amplify`, `lint`, `37/37` test files / `203/203` tests, `next build`).

---
*Phase: 06-ai-reporting-assistant*
*Completed: 2026-12-25*
