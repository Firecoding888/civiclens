---
phase: 11
slug: tokens-primitives-and-shell-hygiene
milestone: v1.1
status: passed_awaiting_approval
verified_at: 2026-12-25
requirements:
  - POL-TOK-01
  - POL-TOK-02
  - POL-TOK-03
  - POL-A11Y-01
---

# Phase 11 Verification — Tokens, Primitives & Shell Hygiene

## Summary
- **Result:** All automated gates passed (`54/54` test files, `335/335` tests, `typecheck`, `typecheck:amplify`, `lint`, `next build`).
- **Scope guard:** Zero changes to `amplify/`, `src/app/api/`, `src/core/ports/`, `src/core/adapters/`, `src/core/domain/`, or `SmoothScrollProvider.tsx`.
- **Visual verification note:** Live Chromium pixel verification is scheduled explicitly in Phase 15 (`POL-VER-03`, with `human_needed` fallback if Chromium is unavailable).

## Requirement Verification

| Requirement | Status | Evidence |
|---|---|---|
| **POL-TOK-01** | PASS | Added `--status-progress-border`, `--status-review-border`, and `--status-error-border` in `src/app/globals.css`. Created `src/lib/civic-styles.ts` (+ 4 unit tests in `src/lib/__tests__/civic-styles.test.ts`). Refactored `SignInClient`, `UserSessionPill`, `StepAiReview`, and `AnalystDrawer` — raw `#xxxxxx` grep returns **0 matches**. |
| **POL-TOK-02** | PASS | Removed dead `dark:` classes across `src/components/ui/{badge,button,dropdown-menu,input,select,tabs,textarea}.tsx` — `grep -rn 'dark:' src/components/ui/` returns **0 matches**. Replaced duplicated `STATUS_BADGE_STYLES` / `getSeverityBadgeClass` across 8 components (`HeroConvergencePreview`, `LandingSections`, `ResidentDashboardClient`, `IssuePreviewCard`, `MapFallbackList`, `ModeratorDashboardClient`, `DuplicateReviewCard`, `IssueTriageSheet`). |
| **POL-TOK-03** | PASS | Updated `src/components/ui/card.tsx` to `border border-border shadow-[var(--shadow-card)]` and removed `overflow-hidden` without adding `overflow-clip` — `grep -n 'overflow-' src/components/ui/card.tsx` returns **0 matches** (focus rings, popovers, dropdowns, and sticky descendants stay unclipped; clipping remains strictly on media wrappers). Updated `src/components/ui/badge.tsx` to Devanagari-safe `min-h-6 px-2.5 py-0.5 text-[14px] leading-[1.5]` with `overflow-hidden` removed. |
| **POL-A11Y-01** | PASS | Added `nav.skipToContent` (EN + HI) in `src/lib/i18n/dictionaries.ts`, created `src/components/layout/SkipToContentLink.tsx`, wired into `PublicHeader` and `DashboardShell`, added `id="main-content" tabIndex={-1}` across all 8 `<main>` landmarks, and added `usePathname()` + `aria-current="page"` + active indicator to `PublicHeader` (desktop + mobile). Verified by 3 new tests in `src/components/layout/__tests__/shell-a11y.test.tsx`. |

## Automated Checks Executed

| Check | Result |
|---|---|
| `grep -rn 'dark:' src/components/ui/` | **0 matches** |
| `grep -rnE '#[0-9A-Fa-f]{6}\b' SignInClient UserSessionPill StepAiReview AnalystDrawer` | **0 matches** |
| `grep -n 'overflow-' src/components/ui/card.tsx` | **0 matches** |
| `git diff --name-only amplify/ src/app/api/ src/core/ports/ src/core/adapters/ src/core/domain/` | **empty** |
| `npm run typecheck` | **PASS** (0 errors) |
| `npm run typecheck:amplify` | **PASS** (0 errors) |
| `npm run lint` | **PASS** (0 errors, 0 warnings) |
| `npm test` | **PASS** (`54/54` files, `335/335` tests) |
| `npm run build` | **PASS** (Next.js 16.5.3 Turbopack, 19/19 pages dynamic) |

## Extra Catch Fixed During Verification
- `src/components/ui/tabs.tsx` also contained 3 dead `dark:` utility strings missed in the initial truncated grep; stripped cleanly and re-verified (`0 matches`).

## Next Gate
Awaiting explicit user review and approval before starting **Phase 12: Editorial Assets, Landing (`/`) & Sign-In (`/sign-in`)**.
