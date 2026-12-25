---
phase: 14
slug: map-report-and-timeline
milestone: v1.1
status: passed_awaiting_approval
verified_at: 2026-12-25
requirements:
  - POL-MAP-01
  - POL-RPT-01
  - POL-TIME-01
---

# Phase 14 Verification — Map (`/map`), AI Report (`/report`) & Timeline (`/issues/[id]`)

## Summary
- **Result:** All automated gates passed (`55/55` test files, `338/338` tests, `typecheck`, `typecheck:amplify`, `lint`, `next build`).
- **Scope guard:** Zero changes to `amplify/`, `src/app/api/`, `src/core/ports/`, `src/core/adapters/`, `src/core/domain/`, `AnalystDrawer.tsx`, or `SmoothScrollProvider.tsx`.
- **Visual verification note:** Live Chromium pixel verification is scheduled explicitly in Phase 15 (`POL-VER-03`, with `human_needed` fallback if Chromium is unavailable).

## Requirement Verification

| Requirement | Status | Evidence |
|---|---|---|
| **POL-MAP-01** | PASS | Unified frosted floating chrome (`border-border/80 bg-card/95 backdrop-blur-md shadow-[var(--shadow-card-hover)]`) on `MapFilterBar.tsx` and `IssuePreviewCard.tsx`; raised `MapWorkspaceClient.tsx` map/list toggle to `min-h-12 md:min-h-10`; widened `MapFallbackList.tsx` narrow top clearance (`pt-44 min-[400px]:pt-36 md:pt-24`) and added category icons matching `IssuePreviewCard`. `AnalystDrawer` responsiveness and `48×48` close target remain intact. |
| **POL-RPT-01** | PASS | Removed redundant `pt-2`/`pb-2` card overrides across `StepCapture.tsx`, `StepAiReview.tsx`, `StepConfirmSubmit.tsx`, and `DuplicateCandidatesCard.tsx` (`0 matches` remaining). Enriched photo dropzone hover state and active recording dot (`motion-safe:animate-pulse`, pure CSS). Replaced `border-destructive/20`–`/25` with `--status-error-border` / `CALLOUT_BANNER_STYLES.error`. Aligned `DuplicateCandidatesCard` footers (`h-full` + `mt-auto`), reused `ISSUE_STATUS_BADGE_STYLES`, and framed thumbnails in `aspect-[16/10] w-24` with `object-contain`. |
| **POL-TIME-01** | PASS | Added continuous vertical hairline spine + semantic node dots (`evidence` mint, `ai` blue, `accountability` slate, `reopened` orange) along `<ol>` in `IssueTimelineClient.tsx` (`pl-7 sm:pl-9` safe at `320px`). Reused `WORKFLOW_STATUS_BADGE_STYLES` in `IssueSummaryRail.tsx` (removed duplicate local helper). Updated `TimelineEventCard.tsx` media wrapper to use `aspect-[16/10] object-contain` for `.svg` evidence previews and `object-cover` for raster photos. |

## Automated Checks Executed

| Check | Result |
|---|---|
| `grep -rn "CardHeader className=.*pt-2\|CardContent className=.*pb-2" src/components/report/` | **0 matches** |
| `MapWorkspaceClient.tsx` map/list toggle `min-h-12 md:min-h-10` | **Confirmed (line 227)** |
| `git diff --name-only amplify/ src/app/api/ src/core/ports/ src/core/adapters/ src/core/domain/` | **empty** |
| `npm run typecheck` | **PASS** (0 errors) |
| `npm run typecheck:amplify` | **PASS** (0 errors) |
| `npm run lint` | **PASS** (0 errors, 0 warnings) |
| `npm test` | **PASS** (`55/55` files, `338/338` tests) |
| `npm run build` | **PASS** (Next.js 16.5.3 Turbopack, 19/19 dynamic routes) |

## Next Gate
Awaiting explicit user review and approval before starting **Phase 15: Single-RAF Motion, A11y Sweep & Final Verification**.
