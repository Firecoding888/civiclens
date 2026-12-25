---
phase: 13
slug: authenticated-workspaces
milestone: v1.1
title: Authenticated Workspaces (/dashboard & /moderator)
status: planned_awaiting_approval
requirements:
  - POL-DASH-01
  - POL-DASH-02
  - POL-MOD-01
---

# Phase 13 Plan — Authenticated Workspaces (`/dashboard` & `/moderator`)

> **Status:** Drafted for review. **No Phase 13 application files modified yet.**  
> **Scope guard:** Visual hierarchy, pill rhythm, comparison framing, image framing parity, and mobile touch targets only. Zero changes to APIs, DB schemas, RBAC, `actorRole` guards, Merge/Unmerge/Split transactions, or `SmoothScrollProvider`.

---

## Objective

Harmonize visual density, metadata-vs-status pill hierarchy, filter grid wrapping, `Source → Target` duplicate comparison framing, preview image framing parity, and mobile touch targets across both authenticated workspaces (`/dashboard` and `/moderator`).

---

## Locked Constraints Honored

- **Typography lock:** Strict `14/16/24/36px` and weights `400/600` (`01-UI-SPEC.md`). No exceptions outside Phase 12's `/` hero `<h1>`.
- **Card overflow safety (Refinement #1):** Keep card roots unclipped. Apply `overflow-hidden` **only** to explicit media wrapper frames (`aspect-[16/10]`) around preview images.
- **Animation performance (Refinement #3):** Pure CSS transitions (`transition-colors`, `transition-[border-color,box-shadow]`), zero extra GSAP tweens or RAF loops.
- **Native nested scroll:** Keep all `data-lenis-prevent` attributes on tables, feeds, queues, dropdowns, and horizontal tab strips untouched.
- **Devanagari & numerals:** Preserve `leading-[1.5]` for Hindi text and Western numerals (`0–9`) with `tabular-nums`.

---

## Execution Plan (3 Focused Tasks)

### Task 1 — Resident Dashboard Hierarchy, Filter Rhythm & Mobile Touch Targets (`POL-DASH-01`, `POL-DASH-02`)

**Files:**
- Modify `src/components/dashboard/ResidentDashboardClient.tsx`:
  - **De-densify table pills:** Change `Category` and `Jurisdiction` chips to quieter neutral hairline pills (`border-border bg-muted/50 text-muted-foreground`) so `Status`, high-urgency `Severity`, and `Resolved` mint accents pop cleanly.
  - **Hover & row clarity:** Add subtle `transition-colors` on table rows (`hover:bg-muted/40`) and keep action arrow button aligned cleanly.
  - **Filter toolbar wrapping:** Tighten responsive grid (`grid-cols-1 sm:grid-cols-2 xl:grid-cols-12`) so tablet widths (`640px–1024px`) render balanced 2-column filter rows without orphaned controls.
  - **Activity Feed visual cueing:** Add a subtle vertical rail + semantic dot marker inside `activity-scroll-feed` cards connecting timestamps/statuses into a clean accountability rhythm (respecting `data-lenis-prevent` and existing `data-testid`).
  - **Mobile touch targets (`POL-DASH-02`):** Upgrade table sort header buttons (`status`, `severity`, `evidence`, `updatedIst`) and `"Inspect issue"` feed links from `min-h-8` (`32px`) to `min-h-11 sm:min-h-8` (`44px` on touch viewports while keeping compact desktop density).

---

### Task 2 — Moderator Queue Hierarchy & `DuplicateReviewCard` Framing (`POL-MOD-01`)

**Files:**
- Modify `src/components/moderator/ModeratorDashboardClient.tsx`:
  - **KPI grid narrow-phone safety:** Change `grid-cols-2 gap-4 lg:grid-cols-4` to `grid-cols-1 min-[420px]:grid-cols-2 lg:grid-cols-4` so Hindi/long KPI labels never crowd at `320px–419px`.
  - **De-densify queue pills:** Change `Category` and `Jurisdiction` chips to quiet neutral hairline pills (`border-border bg-muted/50 text-muted-foreground`), letting `Reopened`, high `Severity`, and `Status` stand out immediately.
  - **Token cleanup:** Replace remaining `border-destructive/30` on the error retry button with `border-[var(--status-error-border)]`.
  - **Queue row hover polish:** Add subtle `transition-[border-color,background-color]` and crisp reopened left accent (`border-l-2` or semantic orange border) without altering any `data-testid` or triage action handlers.
- Modify `src/components/moderator/DuplicateReviewCard.tsx`:
  - **Directional `Source → Target` comparison connector:** Replace flat `grid-cols-1 gap-4 lg:grid-cols-2` with `grid grid-cols-1 items-stretch gap-3 lg:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] lg:gap-4`, placing a crisp centered circular directional badge (`ArrowDownIcon` below `lg`, `ArrowRightIcon` on `lg+`, mint border/tint, `aria-hidden="true"`) between the Source and Target panes.
  - **Aligned pane footers:** Ensure `renderIssuePane` uses `flex h-full flex-col` and `mt-auto` on the timestamp/`Inspect` footer row so both panes align horizontally even when titles differ in height.
  - **Token cleanup:** Replace remaining `border-primary/20` and `border-amber-200` on metric badges with `border-[var(--status-progress-border)]` and `border-[var(--status-review-border)]`.
  - **Harmonized preview image wrapper:** Use `aspect-[16/10] w-full overflow-hidden rounded-xl border border-border bg-muted/30` around `Image` (`object-cover` matches exact `480×300` 16:10 SVG aspect ratio with zero clipping!).

---

### Task 3 — Preview Image Framing Parity & Tests (`POL-MOD-01`, `POL-DASH-02`)

**Files:**
- Modify `src/components/map/IssuePreviewCard.tsx`:
  - Harmonize preview media wrapper to `aspect-[16/10] w-full overflow-hidden rounded-t-2xl bg-muted/30` (preserving `h-28` placeholder icon height when `previewAssetPath` is null, or matching cleanly so the `480×300` SVGs never crop heavily).
- Modify `src/components/issues/ResolutionProofCard.tsx`:
  - Harmonize resolution proof photo wrapper to `aspect-[16/10] w-full overflow-hidden rounded-xl border border-[var(--mint-border)] bg-card` so `480×300` SVG proofs render uncropped with consistent framing across Moderator, Map, and Timeline.
- Update / add lightweight regression assertions:
  - Verify `DuplicateReviewCard` renders both panes, directional connector, aligned metadata, and harmonized `aspect-[16/10]` preview wrapper.
  - Verify `ResidentDashboardClient` keeps `data-lenis-prevent` on both scroll containers and meets `min-h-11` mobile tap targets on sort/feed triggers.
  - Verify `ModeratorDashboardClient` keeps all 5 queue tabs, RBAC/action handlers, and `data-testid`s intact.

---

## Verification Criteria (Phase 13 Exit Gate)

1. `git diff --name-only amplify/ src/app/api/ src/core/ports/ src/core/adapters/ src/core/domain/` is **empty**.
2. Zero remaining `border-amber-200` or `border-red-200` in `DuplicateReviewCard.tsx` and `ModeratorDashboardClient.tsx`.
3. `DuplicateReviewCard`, `IssuePreviewCard`, and `ResolutionProofCard` share harmonized `aspect-[16/10]` media wrappers (unclipped `Card` roots untouched).
4. `npm run typecheck`, `npm run typecheck:amplify`, `npm run lint`, `npm test`, and `npm run build` all pass cleanly.
5. Create `13-VERIFICATION.md`, commit strictly Phase 13 files, and **stop for user review and approval before Phase 14**.

---

## Risks & Mitigations

| Risk | Mitigation |
|---|---|
| `aspect-[16/10]` inside `IssuePreviewCard` (`max-w-[380px]`) makes preview slightly taller than `h-28` on short screens | Card already has `max-h-[75vh] overflow-y-auto data-lenis-prevent`; `360px × 10/16 ≈ 225px` → cap gracefully with `max-h-44` or `object-contain` + `h-36` so the card title & CTA stay visible above the fold on laptops! Verify exact height choice during execution. |
| `ModeratorDashboardClient` KPI `grid-cols-1` on `<420px` adds vertical scroll height | Acceptable at `320px–419px` in exchange for zero cramped Hindi/English wrapping; `420px+` keeps 2-column grid and `lg+` keeps 4-column grid. |
| Existing `ResidentDashboardClient.test.tsx` / `ModeratorDashboardClient.test.tsx` assertions | Preserve every `data-testid`, ARIA label, `role`, and handler verbatim. |
