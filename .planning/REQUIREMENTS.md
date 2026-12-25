# Requirements: CivicLens

**Defined:** 2026-12-24  
**Current Milestone:** v1.1 — CivicLens Premium UI/UX Polish (started 2026-12-25)  
**Core Value:** Multiple resident reports converge into one verified, trackable canonical civic issue with a transparent Evidence-to-Accountability timeline—never lost as isolated duplicates.

---

## v1.1 Requirements — CivicLens Premium UI/UX Polish

Visual refinement, editorial cohesion, responsive hygiene, accessibility, and single-RAF motion polish across all seven user-facing routes. **All v1.0 functionality, APIs, database contracts, authentication, authorization, and business logic MUST be preserved.**

> **Typography Exception (Approved 2026-12-25):** Keep `01-UI-SPEC.md` strictly locked at **14px / 16px / 24px / 36px** and weights **400 / 600** throughout the application, with **one documented exception**: the landing page (`/`) desktop hero `<h1>` may use **40–44px** on `lg+` screens only. Mobile hero typography stays responsive (`36px` or below) with zero horizontal or vertical overflow in both `EN` and `हिं`.

### Tokens, Primitives & Shell Hygiene (Phase 11)

- [x] **POL-TOK-01**: Shared style constants (`src/lib/civic-styles.ts` or equivalent) centralize semantic status badge styles, role badge styles, severity badge styles, and Recharts chart palette tokens backed by `globals.css` OKLCH CSS variables; raw hex literals in `SignInClient`, `UserSessionPill`, `StepAiReview`, and `AnalystDrawer` are replaced without changing the CivicLens palette.
- [x] **POL-TOK-02**: Unused `dark:` Tailwind utility classes are removed from light-only primitives (`src/components/ui/{badge,button,dropdown-menu,input,select,textarea}.tsx`), and duplicated `STATUS_BADGE_STYLES` maps across feature components reuse the shared token module.
- [x] **POL-TOK-03**: `src/components/ui/card.tsx` aligns with CivicLens's crisp hairline border (`border-border`), ambient elevation (`shadow-[var(--shadow-card)]`), and clean default padding while **removing `overflow-hidden` and NOT applying `overflow-clip` indiscriminately**—keeping the main card unclipped so focus rings, popovers, dropdowns, and sticky descendants are never cut off (clipping applies only to specific media wrappers that need rounded corners). `src/components/ui/badge.tsx` supports unclipped `14px` / `leading-[1.5]` pills cleanly with Devanagari matra safety.
- [x] **POL-A11Y-01**: Public and authenticated shells (`PublicHeader`, `DashboardShell`, layouts) include a keyboard-visible skip-to-content link targeting `#main-content`, and `PublicHeader` indicates the active route visually and via `aria-current="page"`.

### Editorial Assets, Landing (`/`) & Sign-In (`/sign-in`) (Phase 12)

- [x] **POL-ASSET-01**: All 5 local SVG seed evidence previews in `public/seed-evidence/*.svg` are upgraded into cohesive CivicLens editorial vector illustrations aligned to the OKLCH palette (removing wireframe `"Local Preview"` footer styling) with accessible `<title>`/`aria-label` preserved.
- [x] **POL-LAND-01**: Landing page (`/`) hero receives a subtle pure-CSS editorial backdrop wash/grid, optional eyebrow pill, and the **single approved `lg+` desktop hero `<h1>` exception (`40–44px`)** with responsive mobile sizing and zero EN/HI overflow; step and sample issue cards share cohesive footer alignment and hover feedback.
- [x] **POL-LAND-02**: `HeroConvergencePreview` displays a crisp visual connector spine linking the 3 incoming multilingual reports to the canonical mint issue card, and `ImpactKpiBand` keeps numbers formatted cleanly during EN↔HI language switches without flashing `0` or re-running the count-up tween.
- [x] **POL-AUTH-01**: Sign-In (`/sign-in`) split-card layout elevates visual separation between the auth form and local demo personas panel using semantic mint/navy/blue tokens, cohesive persona card hover states, and clear disabled-Cognito vs instant-persona framing.

### Authenticated Workspaces (`/dashboard` & `/moderator`) (Phase 13)

- [x] **POL-DASH-01**: Resident Dashboard (`/dashboard`) de-densifies table pills (quieter hairline metadata pills for category/jurisdiction so status and high-urgency severity stand out), tightens responsive filter toolbar grid rhythm across `md`/`lg`/`xl`, and refines Activity Feed visual rhythm with clear timeline cueing.
- [x] **POL-DASH-02**: Interactive mobile controls on `/dashboard` (sort header triggers, `"Inspect issue"` feed links, and action links) meet accessible touch targets without breaking desktop table density or `data-lenis-prevent` native scrolling.
- [x] **POL-MOD-01**: Moderator Dashboard (`/moderator`) refines triage queue tab/header hierarchy and `DuplicateReviewCard` side-by-side comparison framing (`Source → Target` directional connector, aligned footers, harmonized preview image framing across `DuplicateReviewCard`, `IssuePreviewCard`, and `ResolutionProofCard`) while preserving all RBAC and transactional Merge/Unmerge/Split behaviors.

### Map (`/map`), AI Report Wizard (`/report`) & Timeline (`/issues/[id]`) (Phase 14)

- [x] **POL-MAP-01**: Map workspace (`/map`) unifies frosted floating elevation across `MapFilterBar` and `IssuePreviewCard`, updates `MapWorkspaceClient`'s map/list toggle to `min-h-12 md:min-h-10` on mobile, ensures `MapFallbackList` clears the wrapped filter bar cleanly at `320px–399px`, and adds visual preview header parity while preserving all `AnalystDrawer` `320px–1440px` responsiveness and `48×48` close target.
- [x] **POL-RPT-01**: AI Reporting Assistant (`/report`) removes `Card` `pt-2 pb-2` spacing hacks, enriches photo dropzone and active recording states (reduced-motion safe), and aligns `DuplicateCandidatesCard` match score/distance/action footers across responsive columns.
- [x] **POL-TIME-01**: Evidence Timeline (`/issues/[id]`) introduces a continuous vertical timeline spine with semantic node markers (`Evidence`, `AI Decision`, `Accountability`, `Reopened`), sharpens `IssueSummaryRail` hierarchy, and ensures SVG evidence previews use clean non-distorting framing (`object-contain` or harmonized aspect framing).

### Single-RAF Motion, A11y Sweep & Final Verification (Phase 15)

- [ ] **POL-MOT-01**: `gsap.registerPlugin(ScrollTrigger)` is centralized cleanly (eliminating redundant registrations across landing components) while keeping `SmoothScrollProvider`'s single `gsap.ticker` RAF loop (`autoRaf: false`, `lagSmoothing(0)`, `respectReducedMotion: true`) strictly unchanged; zero new animation libraries, competing RAF loops, or continuous off-screen animations are introduced.
- [ ] **POL-MOT-02**: Simple transitions prefer CSS (animating `transform`/`opacity` where possible), GSAP is used selectively, `HeroConvergencePreview`'s infinite pulse stops/pauses when off-screen (or converts to reduced-motion-safe compositor CSS), `.civic-card` hover lift applies subtly only to interactive cards under `@media (hover: hover) and (prefers-reduced-motion: no-preference)`, and restrained fade+`y` entrance transitions extend cohesively to `/sign-in`, `/report`, `/issues/[id]`, `/moderator`, and `/map` preview swaps.
- [ ] **POL-VER-01**: Full EN and HI responsive/accessibility audit confirms zero horizontal overflow, unclipped Devanagari matras, Western numerals (`0–9`), keyboard focus rings, skip links, `aria-current`, accessible touch heights, and intact `data-lenis-prevent` native scrolling across `320px–1440px`.
- [ ] **POL-VER-02**: Repository passes `npm run typecheck`, `npm run typecheck:amplify`, `npm run lint`, full `npm test`, and `npm run build` with zero regressions.
- [ ] **POL-VER-03**: Actual **Chromium-based visual verification** covers all **six major experiences** (`/`, `/dashboard`, `/map`, `/report`, `/issues/[id]`, `/moderator`), in both `EN` and `HI`, across viewports from `320px` to `1440px`, capturing screenshots and verifying focus states, dialogs, dropdowns, nested scrolling, and `prefers-reduced-motion`. **If Chromium is unavailable in the environment, report this check explicitly as `human_needed` rather than claiming visual verification passed.**

---

## v1.1 Out of Scope

| Area | Reason |
|------|--------|
| Changes to API routes, DB schemas, Drizzle migrations, seeds, or repository contracts | Visual-only polish milestone; all v1.0 backend behavior is frozen |
| Changes to authentication, Cognito groups, RBAC, `actorRole` guards, or `amplify/` IAM | Security and infrastructure boundaries remain untouched |
| Live AWS provisioning (`INFRA-01`–`INFRA-04`) | Tracked separately via `docs/deployment-runbook.md` |
| New animation libraries (e.g., Framer Motion) or competing RAF loops | Must reuse existing `lenis`, `gsap`, `@gsap/react` single-RAF architecture |
| Dark mode toggle / `.dark` theme | CivicLens remains light-only |
| Global typography scale changes beyond the single approved `lg+` hero `<h1>` `40–44px` exception | Preserves locked `01-UI-SPEC.md` `14/16/24/36px` and `400/600` weight discipline |

---

## v1.1 Traceability

| Requirement | Phase | Status |
|-------------|-------|--------|
| POL-TOK-01 | Phase 11 | Complete |
| POL-TOK-02 | Phase 11 | Complete |
| POL-TOK-03 | Phase 11 | Complete |
| POL-A11Y-01 | Phase 11 | Complete |
| POL-ASSET-01 | Phase 12 | Complete |
| POL-LAND-01 | Phase 12 | Complete |
| POL-LAND-02 | Phase 12 | Complete |
| POL-AUTH-01 | Phase 12 | Complete |
| POL-DASH-01 | Phase 13 | Complete |
| POL-DASH-02 | Phase 13 | Complete |
| POL-MOD-01 | Phase 13 | Complete |
| POL-MAP-01 | Phase 14 | Complete |
| POL-RPT-01 | Phase 14 | Complete |
| POL-TIME-01 | Phase 14 | Complete |
| POL-MOT-01 | Phase 15 | Pending |
| POL-MOT-02 | Phase 15 | Pending |
| POL-VER-01 | Phase 15 | Pending |
| POL-VER-02 | Phase 15 | Pending |
| POL-VER-03 | Phase 15 | Pending |

**v1.1 Coverage:**
- v1.1 requirements: 19 total
- Mapped to phases: 19
- Unmapped: 0 ✓

---

## v1.0 Requirements (Shipped Reference — 43/47 Complete)

*(4 v1.0 infrastructure requirements `INFRA-01`–`INFRA-04` remain Pending solely for live `ap-south-1` AWS provisioning.)*

| Group | Requirements | Status |
|-------|--------------|--------|
| Foundation & Design System (Phase 1) | FND-01, FND-02, FND-03, FND-04, FND-05, FND-06 | Complete |
| AWS Amplify Infrastructure (Phase 2) | INFRA-01, INFRA-02, INFRA-03, INFRA-04 | Pending (live AWS provisioning) |
| Authentication & Privacy (Phase 3) | AUTH-01, AUTH-02, AUTH-03, AUTH-04 | Complete |
| Database & Seed Data (Phase 3) | DATA-01, DATA-02, DATA-03 | Complete |
| Resident Dashboard (Phase 4) | RES-01, RES-02, RES-03, RES-04 | Complete |
| Civic Intelligence Map & Analyst Drawer (Phase 5) | MAP-01, MAP-02, MAP-03, MAP-04, MAP-05 | Complete |
| AI Reporting Assistant (Phase 6) | AI-01, AI-02, AI-03, AI-04, AI-05 | Complete |
| Hybrid-Confidence Duplicate Detection (Phase 7) | DEDUP-01, DEDUP-02, DEDUP-03, DEDUP-04 | Complete |
| Evidence-to-Accountability Timeline (Phase 8) | TIME-01, TIME-02, TIME-03, TIME-04 | Complete |
| Moderator Dashboard (Phase 9) | MOD-01, MOD-02, MOD-03, MOD-04 | Complete |
| Testing & Deployment (Phase 10) | TEST-01, TEST-02, DEP-01, DEP-02 | Complete |

---
*Requirements defined: 2026-12-24*  
*Last updated: 2026-12-25 after starting Milestone v1.1 (CivicLens Premium UI/UX Polish — 18/18 v1.1 requirements mapped)*
