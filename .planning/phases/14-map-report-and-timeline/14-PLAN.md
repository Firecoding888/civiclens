---
phase: 14
slug: map-report-and-timeline
milestone: v1.1
title: Map (/map), AI Report (/report) & Timeline (/issues/[id])
status: planned_awaiting_approval
requirements:
  - POL-MAP-01
  - POL-RPT-01
  - POL-TIME-01
---

# Phase 14 Plan — Map (`/map`), AI Report (`/report`) & Timeline (`/issues/[id]`)

> **Status:** Drafted for review. **No Phase 14 application files modified yet.**  
> **Scope guard:** Visual framing, floating chrome elevation, capture-state polish, vertical timeline spine, and mobile clearance/touch-height fixes only. Zero changes to MapLibre logic, AI pipeline, upload endpoints, duplicate scoring, timeline mutations, APIs, DB, auth, or `SmoothScrollProvider`.

---

## Objective

Elevate CivicLens's three signature interactive experiences—the spatial Intelligence Map (`/map`), the multimodal AI Reporting Assistant (`/report`), and the Evidence-to-Accountability Timeline (`/issues/[id]`)—while keeping `AnalystDrawer` `320px–1440px` responsiveness and `48×48` close target intact.

---

## Locked Constraints Honored

- **Typography lock:** Strict `14/16/24/36px` and weights `400/600` (`01-UI-SPEC.md`).
- **Card overflow safety (Refinement #1):** Keep `Card` roots unclipped. Clip only explicit media wrapper containers.
- **Animation performance (Refinement #3):** Pure CSS transitions and `motion-safe:` compositor animations only (e.g. subtle `motion-safe:animate-pulse` on active recording dot — never continuous off-screen GSAP tweens).
- **Native nested scroll:** Keep every `data-lenis-prevent` attribute on map canvas, fallback list, preview card, drawer, dropdowns, and selects untouched.
- **Devanagari & numerals:** Preserve `leading-[1.5]` for Hindi text and Western numerals (`0–9`) with `tabular-nums`.

---

## Execution Plan (3 Focused Tasks)

### Task 1 — Map Floating Chrome, Mobile Toggle & Fallback Clearance (`POL-MAP-01`)

**Files:**
- Modify `src/components/map/MapFilterBar.tsx`:
  - Elevate frosted floating chrome cleanly: `border-border/80 bg-card/95 shadow-[var(--shadow-card-hover)] backdrop-blur-md` (matching crisp floating overlay depth over vector tiles).
- Modify `src/components/map/IssuePreviewCard.tsx`:
  - Harmonize floating card border/surface (`border-border/80 bg-card/95 backdrop-blur-md shadow-[var(--shadow-card-hover)]`), preserving `data-lenis-prevent`, `max-h-[75vh]`, and `aspect-[16/10] max-h-44` media wrapper from Phase 13.
- Modify `src/components/map/MapWorkspaceClient.tsx`:
  - Upgrade bottom-left map/list toggle button from `min-h-9` to `min-h-12 md:min-h-10` so touch viewports meet accessible tap height.
- Modify `src/components/map/MapFallbackList.tsx`:
  - Increase top padding on narrow wrapped filter bars (`pt-44 min-[400px]:pt-36 md:pt-24`) so the notice banner clears the multi-row mobile `MapFilterBar` cleanly at `320px–399px`.
  - Add a compact category accent header bar on each fallback card matching `IssuePreviewCard`'s category icon rhythm.
- Leave `src/components/map/AnalystDrawer.tsx` layout grids & `48×48` close button strictly intact.

---

### Task 2 — AI Report Wizard Spacing, Dropzone & Duplicate Footer Polish (`POL-RPT-01`)

**Files:**
- Modify `src/components/report/StepCapture.tsx`:
  - Clean redundant `px-6 pt-2` / `px-6 pb-2` card overrides to uniform `px-6` (keeping `--card-spacing` balanced without cramped vertical edges).
  - Enrich photo empty dropzone button with subtle hover tint/border feedback (`hover:border-primary/40 hover:bg-primary/5 transition-colors`) and enrich the active recording badge dot with `motion-safe:animate-pulse` (reduced-motion safe, pure CSS!).
  - Replace remaining `border-destructive/20` / `border-destructive/25` error/recording pills with `border-[var(--status-error-border)]`.
- Modify `src/components/report/StepAiReview.tsx`:
  - Clean redundant `px-6 pt-2` / `px-6 pb-2` card overrides to uniform `px-6`, and swap `border-destructive/20` error box to `CALLOUT_BANNER_STYLES.error`.
- Modify `src/components/report/StepConfirmSubmit.tsx`:
  - Clean redundant `px-6 pt-2` / `px-6 pb-2` card overrides to uniform `px-6`.
- Modify `src/components/report/DuplicateCandidatesCard.tsx`:
  - Clean redundant `px-6 pt-2` / `px-6 pb-2` overrides; ensure candidate cards use `flex h-full flex-col` with `mt-auto` action buttons so `+1 Confirm & Attach My Evidence` aligns evenly across responsive columns.
  - Reuse `ISSUE_STATUS_BADGE_STYLES[statusKey]` from `@/lib/civic-styles` instead of the inline ternary status badge class string, and give the thumbnail image `object-contain bg-muted/20` or clean `aspect-[16/10]` framing (`w-20` thumbnail so `480×300` SVGs never crop!).

---

### Task 3 — Evidence Timeline Vertical Spine & Summary Rail Polish (`POL-TIME-01`)

**Files:**
- Modify `src/components/issues/IssueTimelineClient.tsx`:
  - Transform the `<ol>` event list into a true connected **Evidence-to-Accountability vertical spine**: continuous hairline vertical rail (`left-[19px]` on `sm+` / clean spacing on `320px`) with semantic colored circular node markers per event bucket (`evidence`: mint ring/dot, `ai`: progress blue ring/dot, `accountability`: slate ring/dot, `reopened`: civic orange ring/dot) aligned vertically to each `TimelineEventCard`.
- Modify `src/components/issues/IssueSummaryRail.tsx`:
  - Reuse `ISSUE_STATUS_BADGE_STYLES` / `WORKFLOW_STATUS_BADGE_STYLES` from `@/lib/civic-styles` (removing local `getWorkflowBadgeClass` duplication).
  - Refine visual separation between identity header, 2×2 KPI tiles, advisory jurisdiction routing hint, and `ResolutionProofCard`.
- Modify `src/components/issues/TimelineEventCard.tsx`:
  - Ensure any inline SVG evidence preview renders inside an `aspect-[16/10]` / `max-h-72` wrapper with clean non-distorting framing (`object-contain` for `.svg` assets so no edge detail clips) while keeping raster photos clean (`object-cover`).

---

## Verification Criteria (Phase 14 Exit Gate)

1. `git diff --name-only amplify/ src/app/api/ src/core/ports/ src/core/adapters/ src/core/domain/` is **empty**.
2. Zero `pt-2` / `pb-2` hacks left on `CardHeader`/`CardContent` in `StepCapture`, `StepAiReview`, `StepConfirmSubmit`, and `DuplicateCandidatesCard`.
3. `MapWorkspaceClient` map/list toggle uses `min-h-12 md:min-h-10`.
4. `IssueTimelineClient` `<ol>` renders the continuous vertical spine + semantic node markers without hiding overflow or breaking mobile wrapping.
5. `npm run typecheck`, `npm run typecheck:amplify`, `npm run lint`, `npm test`, and `npm run build` all pass cleanly.
6. Create `14-VERIFICATION.md`, commit strictly Phase 14 files, and **stop for user review and approval before Phase 15**.

---

## Risks & Mitigations

| Risk | Mitigation |
|---|---|
| Vertical timeline spine on `320px` phones squeezes `TimelineEventCard` width | Keep compact left gutter (`pl-7 sm:pl-9`), single `w-px` rail, and `min-w-0 max-w-full` on every `<li>` and card. |
| Removing `pt-2`/`pb-2` on `/report` `CardHeader`/`CardContent` slightly increases card height | Check spacing consistency against `Card` `--card-spacing: 1rem` (`py-4` → `px-6 py-1` or clean default `px-6`) — cards gain comfortable vertical rhythm matching `/dashboard` and `/moderator`. |
| Existing `MapWorkspaceClient.test.tsx`, `report-wizard.test.tsx`, `IssueTimelineClient.test.tsx` assertions | Preserve every `role`, `aria-label`, `data-testid`, and click handler verbatim. |
