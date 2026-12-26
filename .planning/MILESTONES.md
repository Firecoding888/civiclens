# Milestones: CivicLens

## v1.0 — Hackathon MVP (Complete)

**Closed:** 2026-12-25  
**Final Commit:** `7495225`  
**Scope:** Phases 1–10 (36/36 plans complete; 43/47 v1.0 requirements complete)

### Shipped Capabilities
- **Phase 1 — Project Architecture and Design System:** Next.js 16 App Router, React 19, TypeScript 5.9, Tailwind CSS v4 OKLCH tokens, `shadcn/ui` (`--base radix`), `Fraunces` + `Plus Jakarta Sans` + `Noto Sans Devanagari`, single-RAF Lenis/GSAP `SmoothScrollProvider`, `data-lenis-prevent`, EN/हिं toggle, public landing page, Ports & Adapters seam.
- **Phase 2 — AWS Amplify Infrastructure:** Amplify Gen 2 Auth/Storage/Functions definitions, `amplify.yml` SSR config, Aurora Serverless v2 (`postgis` + `pgvector`) Data API wiring, `/api/health` route. *(Live `ap-south-1` provisioning tracked as pending `INFRA-01`–`INFRA-04`.)*
- **Phase 3 — Authentication and Database:** Cognito RBAC (`residents`, `moderators`, `analysts`) + local demo personas, `"Hide Name Publicly"` masking, non-destructive Evidence Graph PostgreSQL schema, deterministic Delhi NCR seed dataset, PII-stripped public DTOs.
- **Phase 4 — Resident Dashboard:** `/dashboard` reference layout with live KPI cards, mint civic impact strip, native-scroll tracking tables, and recent evidence activity feed.
- **Phase 5 — Civic Intelligence Map:** Public MapLibre GL JS Delhi NCR map with native clustering, filters, Delhi NCR Jurisdiction Routing Hints, and responsive `AnalystDrawer` (`320px–1440px`).
- **Phase 6 — AI Reporting Assistant:** Mobile-first `/report` flow with EXIF-stripped photo compression (`<=1.5 MB` target, `<=5 MB` limit), `MediaRecorder`/upload voice notes, Amazon Transcribe Batch (`hi-IN`/`en-IN`), Bedrock `ConverseCommand` structured extraction, and persisted AI provenance.
- **Phase 7 — Duplicate Detection:** GiST spatial CTE + `vector(1024)` cosine scoring (with local Haversine/cosine parity), 3-band confidence routing, resident `"+1 Confirm & Attach My Evidence"` prompt, and automatic metric rollups.
- **Phase 8 — Evidence Timeline:** `/issues/[id]` unifying evidence, AI decisions, multilingual HI↔EN toggles, `"Why?"` provenance popovers, idempotent `"+1 Confirm / Follow"`, resolution proof, and resident reopen flow.
- **Phase 9 — Moderator Dashboard:** Role-gated `/moderator` triage queue, side-by-side duplicate review, transactional reversible Merge/Unmerge/Split with `actorRole` adapter guards, AI overrides, and advisory closing-photo checks.
- **Phase 10 — Testing and Deployment:** Strict `tsc --noEmit`, Amplify typecheck, ESLint (`0` warnings), 52/52 Vitest suites (328/328 tests), adapter parity suite, 0 Turbopack dynamic-`fs` warnings, Playwright E2E spec suite (7 tests discovered), MIT license, architecture/demo/deployment docs.

### Known Pending Items Carried Forward (Out of v1.1 Polish Scope)
- **`INFRA-01`–`INFRA-04`:** Live `ap-south-1` AWS account provisioning and smoke verification via [deployment-runbook.md](file:///Users/akarsh/Desktop/Project_2/docs/deployment-runbook.md).
- **Playwright Chromium browser run:** Spec suite discovered (`7` tests in `4` files); local Chromium cache absent during v1.0 closure.

---

## v1.1 — CivicLens Premium UI/UX Polish (Complete)

**Started:** 2026-12-25  
**Closed:** 2026-12-26  
**Final Commit:** `c1aa0e3`  
**Scope:** Phases 11–15 + Approved Premium Redesign Pass (Steps A–H, floating rounded drawers/dialogs/sidebar, Sign In redesign, Resident Dashboard metric provenance, OpenFreeMap single-font glyph 404 fix, Liquid Glass map toolbar). Zero backend, API, DB contract, auth, or business-logic changes.

### Shipped Capabilities
- **Phase 11 (`f0bfd89`):** Centralized semantic tokens (`src/lib/civic-styles.ts`), stripped dead `dark:` classes, aligned unclipped `Card`/`Badge`, added skip links (`#main-content`) and `aria-current="page"`.
- **Phase 12 (`a319930`):** Upgraded all 5 `public/seed-evidence/*.svg` editorial vectors, refined landing hero backdrop and approved `lg:text-[42px]` `<h1>`, fixed `ImpactKpiBand` EN↔HI stability, polished `/sign-in`.
- **Phase 13 (`d8b588c`):** Refined `/dashboard` & `/moderator` hierarchy, quiet neutral pills, mobile tap targets, `Source → Target` duplicate connector, and `16:10` media wrappers.
- **Phase 14 (`8376c40`):** Refined `/map` floating chrome, `/report` spacing & capture states, and `/issues/[id]` continuous vertical timeline spine.
- **Design-System Cleanup (`74f04af`, `6b3edda`):** Removed all user-facing `/design-system` links (route & internal sandbox kept intact).
- **Premium Redesign Pass (Steps A–H):**
  - `c530864` (Step A): Deep Navy `DashboardShell` sidebar, dark `BrandMark`, anchored `UserSessionPill`.
  - `d995ad6` (Step B): `DelhiSkylineBackdrop`, left-to-right `3→1` Bezier convergence diagram, visual impact bar.
  - `69db8b0` (Part A + Part B): Fixed `ImpactKpiBand` `0/0/0%/0` mount bug; redesigned `/dashboard` with strictly resident-scoped `CivicImpactChart` (`Your Activity — Linked Clusters`).
  - `9c6282f`: Explicit EN/HI scope labels & accessible tooltips clarifying `20` vs `46`, `21` vs `17`, and `63%` vs `61%`.
  - `baa14e1` (Step G): Moderator Dashboard `7/5` split workbench with pinned `DuplicateSpotlightCard`, `16:10` queue thumbnails, and honest workload meters.
  - `94dfbf7` (Step D v2): Civic Intelligence Map split workbench, `MapIntelligencePanel`, Liquid Glass floating toolbar, cluster halos/hover/selected rings, and OpenFreeMap `['Noto Sans Bold']` glyph 404 fix.
  - `6376f35` (Step E): 2-column AI Reporting Studio with Mint guidance rail, synced checklist, connected horizontal stepper, and drag-and-drop preview tray.
  - `8eee419`: Sign In / Sign Up equal-width centered segmented control fix, password visibility toggles, quiet local notice, `DEMO ENVIRONMENT` eyebrow, and compact horizontal persona rows.
  - `82da3d8`: Shared floating rounded semantic tokens (`--radius-card`, `--radius-panel`, `--radius-float`, `--surface-floating`, `--surface-overlay-scrim`, `--shadow-panel`), upgraded `sheet`/`dialog`/`popover`/`dropdown-menu`/`select`, floating inset `DashboardShell` desktop sidebar, and floating all-4-corners `AnalystDrawer`/`IssueTriageSheet`.
  - `b2fdeae` (Step F): Issue Accountability Timeline breadcrumb header, flipped `8/4` cohesive timeline card, sticky `Evidence (N)` thumbnail gallery modal, and hairline `Issue Details` card.
  - `c1aa0e3` (Step H): Centralized `ScrollTrigger` registration (`src/lib/gsap-setup.ts`), `motion-safe:animate-pulse` on `Skeleton`, removed last stray TSX hex (`to-[#F4FBF8]`) and last 2 `/design-system` text hints.

### Verification & Carried-Forward Items
- **Automated gates:** `typecheck`, `typecheck:amplify`, `lint` (`0` errors, `0` warnings), Vitest `56/56` files / `353/353` tests, `next build` (`19/19` dynamic routes).
- **Protected paths:** Zero diffs across `amplify/`, `src/app/api/`, `src/core/ports/`, `src/core/adapters/`, `src/core/domain/`.
- **Manual browser verification:** Completed by user on 2026-12-26; automated Playwright Chromium remains unavailable locally (`human_needed` for CI/E2E runs).
- **AWS deployment (`INFRA-01`–`INFRA-04`):** Not yet provisioned (`amplify_outputs.json` and `.env.local` absent locally; runs in local seeded demo mode).
