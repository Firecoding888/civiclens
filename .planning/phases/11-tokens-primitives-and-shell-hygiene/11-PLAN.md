---
phase: 11
slug: tokens-primitives-and-shell-hygiene
milestone: v1.1
title: Tokens, Primitives & Shell Hygiene
status: planned_awaiting_approval
requirements:
  - POL-TOK-01
  - POL-TOK-02
  - POL-TOK-03
  - POL-A11Y-01
---

# Phase 11 Plan — Tokens, Primitives & Shell Hygiene

> **Status:** Drafted for review. **No application files modified yet.**  
> **Scope guard:** Visual/token/accessibility hygiene only. Zero changes to API routes, database schemas, seeds, auth/RBAC, `actorRole` guards, `amplify/`, or business logic.

---

## Objective

Establish a single source of truth for CivicLens semantic badge, role, severity, and chart styling tokens; remove raw hex drift and unused `dark:` branches; align `Card` (unclipped!) and `Badge` primitives with `01-UI-SPEC.md`; and add baseline shell accessibility (`#main-content` skip-to-content link + `PublicHeader` active route state).

---

## Locked Constraints Honored

- **Typography lock:** `01-UI-SPEC.md` `14/16/24/36px`, weights `400/600` (no changes to landing hero in this phase; the `lg+` `40–44px` hero exception belongs to Phase 12).
- **Card overflow safety (Refinement #1):** Do **NOT** apply `overflow-clip` indiscriminately to `Card` (`src/components/ui/card.tsx`). Remove `overflow-hidden` from the `Card` root so focus rings, popovers, dropdowns, and sticky descendants are never clipped. Apply clipping (`overflow-hidden` or `overflow-clip`) **only** to specific media wrappers that need rounded corner clipping.
- **Animation safety (Refinement #3):** Zero changes to `SmoothScrollProvider.tsx` RAF loop or GSAP plugins in Phase 11; zero new dependencies.
- **Devanagari & numeral safety:** Preserve `line-height: 1.5` for Hindi/mixed-script pills and Western numerals (`0–9`).

---

## Execution Plan (4 Focused Tasks)

### Task 1 — Semantic Border Tokens + Shared Style Module (`POL-TOK-01`, `POL-TOK-02`)

**Files:**
- Modify `src/app/globals.css`:
  - Add 3 missing semantic border CSS variables matching existing palette values (zero palette change):
    - `--status-progress-border: oklch(88.2% 0.059 254.1);` *(equivalent to `#BFDBFE`)*
    - `--status-review-border: oklch(92.4% 0.120 95.7);` *(equivalent to Tailwind `amber-200`)*
    - `--status-error-border: oklch(88.5% 0.062 18.3);` *(equivalent to `#FECACA`)*
  - Expose them under `@theme inline` (`--color-status-progress-border`, `--color-status-review-border`, `--color-status-error-border`).
- Create `src/lib/civic-styles.ts`:
  - Export typed semantic style maps using CSS variables only (zero raw hex literals in class strings):
    - `ISSUE_STATUS_BADGE_STYLES: Record<IssueStatus, string>` (`reported`, `in_progress`, `needs_review`, `reopened`, `resolved`)
    - `WORKFLOW_STATUS_BADGE_STYLES: Record<WorkflowStatus, string>` (extends with `merged`, `rejected`)
    - `ROLE_BADGE_STYLES: Record<UserRole, string>` (`residents`, `moderators`, `analysts`)
    - `getSeverityBadgeClass(severity: number): string`
    - `CIVIC_CHART_COLORS` (Recharts palette referencing `var(--mint-ink)`, `var(--primary)`, `var(--civic-orange)`, `var(--destructive)`, `var(--foreground)`, `var(--muted-foreground)`, `var(--border)`, `var(--muted)`, `var(--card)`) and `CIVIC_CHART_TOOLTIP_STYLE`.
    - *(Note: Verify Recharts SVG attributes accept `var(--...)` cleanly in tests/build; if any SVG prop requires resolved fallback string, document and keep strictly centralized in `CIVIC_CHART_COLORS`.)*
- Create unit test `src/lib/__tests__/civic-styles.test.ts` verifying every `IssueStatus`, `WorkflowStatus`, `UserRole`, and severity level (`1–5`) maps cleanly to non-empty token-backed classes without raw `#` hex literals.

**Files refactored to consume `src/lib/civic-styles.ts` (zero behavior change):**
1. `src/components/auth/SignInClient.tsx` — replace `ROLE_BADGE_CLASSES` and raw hex banners (`#FECACA`, `#FEF2F2`, `#B91C1C`, `#FED7AA`, `#FFF7ED`, `#C2410C`, `#BFDBFE`, `#EFF6FF`, `#1E40AF`, `#CBE9DE`, `#EAF7F2`, `#115E48`).
2. `src/components/layout/UserSessionPill.tsx` — replace `ROLE_BADGE_CLASSES` and raw hex tags/preview boxes.
3. `src/components/report/StepAiReview.tsx` — replace raw hex mismatch banner (`#FED7AA`, `#FFF7ED`, `#C2410C`) with `var(--civic-orange-*)`.
4. `src/components/map/AnalystDrawer.tsx` — replace `SLA_BUCKET_COLORS`, `TOOLTIP_CONTENT_STYLE`, and inline Recharts hex fills/strokes with `CIVIC_CHART_COLORS` / `CIVIC_CHART_TOOLTIP_STYLE` (preserving all `320px–1440px` fluid layout and `48×48` close button untouched).
5. Replace duplicated `STATUS_BADGE_STYLES` / `getSeverityBadgeClass` in:
   - `src/components/landing/HeroConvergencePreview.tsx`
   - `src/components/landing/LandingSections.tsx`
   - `src/components/dashboard/ResidentDashboardClient.tsx`
   - `src/components/map/IssuePreviewCard.tsx`
   - `src/components/map/MapFallbackList.tsx`
   - `src/components/moderator/ModeratorDashboardClient.tsx`
   - `src/components/moderator/DuplicateReviewCard.tsx`
   - `src/components/moderator/IssueTriageSheet.tsx`

---

### Task 2 — Remove Unused `dark:` Classes from Light-Only UI Primitives (`POL-TOK-02`)

**Files:**
- `src/components/ui/badge.tsx`
- `src/components/ui/button.tsx`
- `src/components/ui/dropdown-menu.tsx`
- `src/components/ui/input.tsx`
- `src/components/ui/select.tsx`
- `src/components/ui/textarea.tsx`

**Changes:**
- Remove strictly dead `dark:` utility classes.
- Leave light-mode classes, Radix attributes, `data-lenis-prevent`, ARIA props, and focus-visible rings completely intact.
- Confirm via `grep -rn 'dark:' src/components/ui/` returning zero matches.

---

### Task 3 — Align `Card` (Unclipped!) & `Badge` Primitives (`POL-TOK-03`)

**Files:**
- `src/components/ui/card.tsx`:
  - Replace `ring-1 ring-foreground/10` with `border border-border shadow-[var(--shadow-card)]` to match `.civic-card` cleanly.
  - **Remove `overflow-hidden` from the `Card` root** and do **NOT** add `overflow-clip` to the `Card` root — keeping focus rings, popovers, dropdowns, and sticky descendants completely unclipped.
  - Keep `*:[img:first-child]:rounded-t-2xl *:[img:last-child]:rounded-b-2xl` (media wrappers inside feature cards remain responsible for clipping their own image corners).
  - Verify existing callers with custom `shadow-[var(--shadow-card)]` or `border` still compose cleanly with `cn()` / Tailwind merge (no double-border or visual jump).
  - Note: Do **not** alter `CardHeader`/`CardContent` padding blindly in Phase 11 if it breaks Phase 14's `/report` cards; leave `Card` `--card-spacing` untouched or document exact compatibility (Phase 14 cleans up `StepCapture`/`StepAiReview`/`DuplicateCandidatesCard` overrides).
- `src/components/ui/badge.tsx`:
  - Keep `badgeVariants` Devanagari-safe: remove rigid `h-5` (use `min-h-6 py-0.5 px-2.5 text-[14px] leading-[1.5]` — or add a `size: 'default' | 'sm'` variant defaulting to `default` matching `01-UI-SPEC.md` `14px`/`1.5`, so callers never clip Hindi matras and existing `className` overrides still win cleanly via `cn()`).
  - Keep `overflow-hidden` off `Badge` if it could clip Devanagari matras; use `whitespace-nowrap` default without vertical clipping.
  - Double-check all existing tests touching `Badge` / `Card` pass without regressions.

---

### Task 4 — Shell Accessibility: Skip-to-Content Link & `PublicHeader` Active Route (`POL-A11Y-01`)

**Files:**
- `src/lib/i18n/dictionaries.ts`:
  - Add `skipToContent` to `nav` in both English (`"Skip to main content"`) and Hindi (`"मुख्य सामग्री पर जाएं"`).
- Create tiny shared component `src/components/layout/SkipToContentLink.tsx`:
  - Keyboard-only visually hidden link (`sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 ...`) targeting `#main-content` with `rounded-xl border border-border bg-card px-4 py-2.5 text-[14px] leading-[1.5] font-semibold text-foreground shadow-[var(--shadow-card-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2`.
- Wire `SkipToContentLink` into:
  - `src/components/layout/PublicHeader.tsx` (rendered immediately before `<header>`)
  - `src/components/layout/DashboardShell.tsx` (rendered immediately before shell root)
- Add `id="main-content" tabIndex={-1}` on `<main>` in:
  - `src/app/page.tsx`
  - `src/app/sign-in/page.tsx`
  - `src/app/map/page.tsx`
  - `src/app/design-system/page.tsx`
  - `src/app/issues/[id]/page.tsx`
  - `src/app/issues/[id]/loading.tsx`
  - `src/app/issues/[id]/not-found.tsx`
  - `src/components/layout/DashboardShell.tsx`
- Update `src/components/layout/PublicHeader.tsx`:
  - Use `usePathname()` to detect active nav item (`pathname === item.href || (item.href !== '/' && pathname.startsWith(\`${item.href}/\`))`).
  - Set `aria-current={isActive ? 'page' : undefined}` on both desktop and mobile nav links.
  - Add subtle crisp active indicator matching CivicLens style (deep navy `text-foreground` + subtle bottom hairline/pill indicator in `bg-primary` on desktop; `bg-primary/5` + left `bg-primary` bar on mobile matching `DashboardShell`).
- Add/update tests covering:
  - `PublicHeader` renders `aria-current="page"` for active route and renders `SkipToContentLink` pointing to `#main-content` in both EN and HI.
  - `DashboardShell` renders `SkipToContentLink` pointing to `#main-content` and `<main id="main-content">`.

---

## Verification Criteria (Phase 11 Exit Gate)

Before marking Phase 11 complete and pausing for user review:
1. `grep -rn 'dark:' src/components/ui/` returns **0 matches**.
2. `grep -rnE '#[0-9A-Fa-f]{6}\b' src/components/auth/SignInClient.tsx src/components/layout/UserSessionPill.tsx src/components/report/StepAiReview.tsx src/components/map/AnalystDrawer.tsx` returns **0 matches** (except documented comment/fallback if required by Recharts — verified explicitly).
3. `src/components/ui/card.tsx` has **neither** `overflow-hidden` **nor** `overflow-clip` on the root `Card` element.
4. `git diff --name-only amplify/ src/app/api/ src/core/db/ src/core/ports/` is **empty** (zero backend/API/DB/auth/IAM modifications).
5. All checks pass cleanly:
   - `npm run typecheck`
   - `npm run typecheck:amplify`
   - `npm run lint`
   - `npm test`
   - `npm run build`
6. Create `11-VERIFICATION.md`, commit strictly scoped files, and **stop for user review and approval before Phase 12**.

---

## Risks & Mitigations

| Risk | Mitigation |
|------|------------|
| `Recharts` SVG `fill`/`stroke` props or inline tooltips behave unexpectedly with CSS `var(--...)` in jsdom or SVG serialization | Check `AnalystDrawer` tests and build output; Recharts supports CSS vars in modern Chromium DOM SVG, and any chart prop requiring a string fallback stays centralized in `CIVIC_CHART_COLORS` with a comment. |
| Removing `overflow-hidden` from `Card` exposes previously clipped image corners | Audit every `<Card>` that places an `<img>` or colored header strip directly inside without a rounded inner wrapper; apply `overflow-hidden` **only** to the specific media wrapper element. |
| Changing `Badge` default `text-xs h-5` → `text-[14px] min-h-6` slightly enlarges compact badges on `/design-system` or tables | Verify all existing Vitest assertions and inspect dense tables (`ResidentDashboardClient`, `ModeratorDashboardClient`) — most call sites already override to `text-[14px] min-h-6`/`min-h-7`. |
| `usePathname()` inside `PublicHeader` in unit tests without mocked `next/navigation` | Check existing header tests first and mock `usePathname` cleanly if needed. |
