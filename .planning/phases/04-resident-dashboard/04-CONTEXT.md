# Phase 4: Resident Dashboard - Context

**Gathered:** 2026-12-24
**Status:** Ready for planning

<domain>
## Phase Boundary

Deliver the authenticated `/dashboard` Resident Dashboard (`RES-01`–`RES-04`) establishing CivicLens's primary authenticated visual reference inside the existing `DashboardShell` (`sidebar + sticky header`):
- Live summary KPI cards (`Submitted`, `Linked / Confirmed`, `In Progress`, `Resolved`) and a quiet mint-surface civic impact summary computed directly from repository data (`DATA_SOURCE=local` / `aws`).
- Searchable, filterable, sortable `My Reports` and `Followed / Confirmed Issues` tables inside bounded native-scroll containers (`data-lenis-prevent`, `overflow-y-auto`) with intentional loading (`loading.tsx` skeletons), empty, and error states.
- Recent evidence activity feed with IST (`Asia/Kolkata`) timestamps and Western numerals (`0–9`), quick `"Report Issue"` CTA (→ `/report`), and direct links to canonical Evidence Timelines (`/issues/[id]`).
- Authoritative server-side session check (`requireSession()` / `getServerSession()`) inside `/dashboard` RSC and a dedicated read API (`GET /api/resident/dashboard`).

*Out of scope for Phase 4:* MapLibre Intelligence Map & Analyst Drawer (Phase 5), AI reporting submission/upload/Transcribe/Bedrock flow (Phase 6), duplicate scoring engine (Phase 7), full `/issues/[id]` Timeline UI (Phase 8), Moderator triage/merge/split dashboard (Phase 9).

</domain>

<decisions>
## Implementation Decisions

*(Applied recommended defaults per user's Phase 3 preference to move briskly without excessive single-question prompts; user can edit before planning.)*

### Visual Reference & Layout Hierarchy
- **D-01:** Reuse the Phase 1 `DashboardShell` (`240px` left sidebar + `64px` sticky header over `overflow-x: clip`) and approved `01-UI-SPEC.md` design system verbatim (clean white `#FFFFFF` cards on `#F8FAFC` canvas, `#0F1E3A` deep navy `Fraunces` headings, `#1D4ED8` primary CTAs, `#EAF7F2` mint secondary civic impact surface, `#C2410C` orange urgency badges, `rounded-2xl` cards / `rounded-xl` controls / `rounded-full` pills, strictly `400`/`600` weights, `4` font sizes, Devanagari `line-height >= 1.5`, Western numerals `0–9`).
- **D-02:** Desktop `/dashboard` uses a clean vertical rhythm:
  1. Compact welcome row with role badge, bilingual subtitle, and primary `"Report Issue"` CTA (→ `/report`).
  2. **4-column Summary KPI Row:** `Submitted`, `Linked / Confirmed`, `In Progress`, `Resolved` (`tabular-nums`, crisp icons, subtle hairline borders).
  3. **Quiet Mint Civic Impact Strip (`#EAF7F2`):** Shows how the resident's reports/confirmations feed into consolidated canonical issues and cluster noise reduction (computed directly from repository data, zero hardcoded numbers).
  4. **12-column Main Content Split (`lg:grid-cols-12`):** Left `8 cols` tabbed/switched **Tracking Tables** (`My Reports` | `Followed / Confirmed Issues`) inside bounded `max-h-[420px] overflow-y-auto` containers with `data-lenis-prevent`; Right `4 cols` **Recent Evidence Activity Feed** inside a bounded `data-lenis-prevent` scroll card.

### Data Scoping, Privacy & Timestamps
- **D-03:** Server-side `getResidentDashboardData(sessionUser)` computes resident KPIs, `My Reports` (canonical issues where the authenticated resident owns a report), `Followed / Confirmed Issues` (canonical issues linked via `issue_confirmations` where the resident is a confirmer/follower), and the `Recent Evidence Activity` feed directly from the active repository adapter (`DATA_SOURCE=local` / `aws`), honoring **both** `local` JSON store and PostgreSQL implementations cleanly.
- **D-04:** Format all timestamps deterministically in **IST (`Asia/Kolkata`)** with Western digits (`en-IN` locale, e.g., `24 Dec 2026, 06:45 pm IST`) and zero server/client timezone hydration mismatch.
- **D-05:** Enforce **authoritative server-side auth** inside `/dashboard` (`page.tsx`) and `GET /api/resident/dashboard` via `getServerSession()` / `AuthzGuard` (`401` on API; `redirect('/sign-in?next=%2Fdashboard')` on RSC). Allow all authenticated groups (`residents`, `moderators`, `analysts`) to view their own dashboard cleanly (demo persona `resident-demo` owns realistic seeded reports & confirmations in the Delhi NCR seed!).

### Table UX & Intentional States
- **D-06:** Both `My Reports` and `Followed / Confirmed Issues` support **client-side instant search** (title/area/ward/ID), **category filter**, **status filter**, **jurisdiction filter** (optional compact dropdown), and **column sorting** (Updated IST date, Severity 1–5, Evidence Count, Status). Add a crisp `"Reset Filters"` action in filtered empty states.
- **D-07:** Ship **intentional loading, empty, and error states**: `src/app/dashboard/loading.tsx` matching the KPI/table/feed skeleton layout, `src/app/dashboard/error.tsx` with actionable retry, and tailored empty states for both "no reports submitted yet" (linking straight to `/report`) and "no matches for active filters" (resetting filters).
- **D-08:** Preserve **strict bilingual `EN | हिं` parity**: translate dashboard headings, KPI labels, tabs, filter labels, column headers, empty/error states, and status/category pills while preserving authentic EN/HI/Hinglish issue titles (tagged `lang="hi"` where Devanagari appears so matras never clip).

### Claude's Discretion
- Exact table columns (Issue Title + Area + ID, Category pill, Status pill, Severity badge, Evidence / Confirms counts, Jurisdiction pill, Updated IST, Timeline link arrow).
- Exact `ResidentDashboardDTO` Zod `.strict()` schema and repository port method signature (`getResidentDashboardData`).
- Whether `DashboardShell` top header shows the duplicate `"Report Issue"` button on `/dashboard` (keep clean — avoid awkward duplicate primary blue buttons if the welcome row already emphasizes it, or keep header CTA subtle on mobile).
- Subtle GSAP `useGSAP()` entrance fade (disabled cleanly under `prefers-reduced-motion`).

</decisions>

<canonical_refs>
## Canonical References

**Downstream agents MUST read these before planning or implementing.**

- `.planning/REQUIREMENTS.md` — `RES-01`–`RES-04`
- `.planning/ROADMAP.md` — Phase 4 goal & success criteria
- `.planning/phases/01-project-architecture-and-design-system/01-UI-SPEC.md` — Shared design tokens, typography, spacing, radius, Devanagari `line-height >= 1.5`, `48px` mobile hit targets
- `.planning/phases/03-authentication-and-database/03-CONTEXT.md` — Session cookie, `AuthzGuard`, Delhi NCR seed (`resident-demo` `Aarav Mehta`)
- `GEMINI.md` — Workspace constraints

</canonical_refs>

<code_context>
## Existing Code Insights

### Reusable Assets
- `src/components/layout/DashboardShell.tsx` — Ready-to-use `240px` sidebar + `64px` sticky header shell with `UserSessionPill`, `LanguageToggle`, `LocalDemoPill`, and `data-lenis-prevent`.
- `src/components/ui/{card,badge,button,input,select,table,tabs,skeleton,tooltip}.tsx` — All official Radix primitives already installed and normalized to `400`/`600` weights with `data-lenis-prevent`.
- `src/core/seed/delhi-ncr.ts` & `src/core/adapters/local/store.ts` — Deterministic Delhi NCR dataset (`resident-demo` `Aarav Mehta` is seeded across canonical issues, reports, and confirmations!).
- `src/lib/auth/authz-guard.ts` & `src/lib/auth/session.ts` — Authoritative server-side session checks (`getServerSession`, `requireSession`).

### Integration Points
- Replace `src/app/dashboard/page.tsx` preview placeholder with the real RSC Resident Dashboard.
- Add `src/app/dashboard/loading.tsx` and `src/app/dashboard/error.tsx`.
- Add `GET /api/resident/dashboard` (`src/app/api/resident/dashboard/route.ts`) protected by `AuthzGuard`.
- Extend `IssueRepository` (`src/core/ports/index.ts`) and both `local` / `postgres` adapters with `getResidentDashboardData(userId)`.

</code_context>

<specifics>
## Specific Ideas

- Ensure `resident-demo` (`Aarav Mehta`) has **rich, realistic rows** in both `My Reports` and `Followed / Confirmed Issues` plus activity events right out of the box when logging in via the Resident demo persona on `/sign-in` (so the dashboard looks immediately alive in hackathon demos!). Check `src/core/seed/delhi-ncr.ts` during planning to verify exact counts for `resident-demo`.

</specifics>

<deferred>
## Deferred Ideas

None — discussion stayed within phase scope.

</deferred>

---

*Phase: 4-Resident Dashboard*
*Context gathered: 2026-12-24*
