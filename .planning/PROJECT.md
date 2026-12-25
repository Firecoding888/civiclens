# CivicLens

## What This Is

CivicLens is an AI-powered civic intelligence web application built for the AWS Amplify Your Ideas hackathon. It enables Delhi NCR residents to report local infrastructure issues—such as potholes, garbage accumulation, water leakage, damaged streetlights, and blocked drainage—using photo, voice, and text inputs in English and Hindi (plus extensible regional-language pipelines).

Its core innovation is the **Evidence-to-Accountability Engine**, which uses AI to classify reports, detect likely duplicates, connect multiple resident submissions to a single canonical civic issue, and track progress through a transparent, auditable timeline visible to residents, moderators, and civic analysts.

## Core Value

Multiple resident reports converge into one verified, trackable canonical civic issue with a transparent Evidence-to-Accountability timeline—never lost as isolated duplicates.

## Current Milestone: v1.1 CivicLens Premium UI/UX Polish

**Goal:** Elevate CivicLens's visual polish, editorial cohesion, responsive hygiene, accessibility, and single-RAF motion craft across all seven user-facing routes without changing any functionality, APIs, database contracts, authentication, authorization, or business logic.

**Target features:**
- Centralized semantic design tokens, badge/chart style constants, dead `dark:` removal, aligned `Card`/`Badge` primitives (keeping `Card` unclipped for focus rings, popovers, dropdowns, and sticky descendants; clipping only media wrappers), skip-to-content links, and `PublicHeader` active route state
- Cohesive editorial vector replacements for the 5 local SVG seed evidence previews (`public/seed-evidence/*.svg`)
- Landing (`/`) editorial hero backdrop, eyebrow pill, visual convergence connector spine, `ImpactKpiBand` EN↔HI tween stability, and Sign-In (`/sign-in`) split-card refinement
- Authenticated workspace polish across Resident Dashboard (`/dashboard`) and Moderator Dashboard (`/moderator`) including de-densified table pills, filter rhythm, side-by-side merge comparison framing, and accessible mobile touch targets
- Map (`/map`), AI Report Wizard (`/report`), and Evidence Timeline (`/issues/[id]`) polish including frosted floating chrome, unified mobile toggle touch height, clean card spacing, and a continuous vertical timeline spine
- Animation performance polish (CSS-first for simple transitions, selective GSAP animating `transform`/`opacity`, single Lenis/GSAP RAF preserved, zero continuous off-screen animations) and Chromium-based visual verification across all six major experiences (`EN`/`HI`, `320px–1440px`; `human_needed` if Chromium is unavailable)

**Typography lock & documented exception:**
- Keep `01-UI-SPEC.md` strictly locked at **14px / 16px / 24px / 36px** and weights **400 / 600** across the entire application.
- **Single documented exception (v1.1):** Landing page desktop hero `<h1>` may use **40–44px** on `lg+` screens only. Mobile hero typography stays responsive (`36px` or smaller as needed for zero overflow).

**Milestone execution rule:**
- Execute incrementally, one polish phase at a time (Phases 11 → 12 → 13 → 14 → 15).
- Require user review and approval before starting the next phase.

## Requirements

### Validated

- ✓ **FND-01–FND-06** — Next.js 16 foundation, CivicLens OKLCH design tokens, `Noto Sans Devanagari`, single-RAF Lenis/GSAP smooth scrolling, native nested scroll guards, EN/हिं toggle, public landing showcase, Ports & Adapters seam *(v1.0 Phase 1)*
- ✓ **AUTH-01–AUTH-04, DATA-01–DATA-03** — Cognito RBAC + local demo personas, `"Hide Name Publicly"` masking, Evidence Graph schema, deterministic Delhi NCR seed, PII-stripped public DTOs *(v1.0 Phase 3)*
- ✓ **RES-01–RES-04** — Authenticated Resident Dashboard reference layout, live KPIs, civic impact strip, native-scroll tables, activity feed *(v1.0 Phase 4)*
- ✓ **MAP-01–MAP-05** — Public MapLibre Delhi NCR map, clustering, filters, Jurisdiction Routing Hints, responsive `AnalystDrawer` *(v1.0 Phase 5)*
- ✓ **AI-01–AI-05** — Mobile-first `/report` multimodal capture, direct-to-S3/local uploads, Transcribe Batch, Bedrock structured extraction, persisted AI provenance *(v1.0 Phase 6)*
- ✓ **DEDUP-01–DEDUP-04** — Spatial + multilingual cosine duplicate scoring, 3-band confidence routing, resident attach prompt, metric rollups *(v1.0 Phase 7)*
- ✓ **TIME-01–TIME-04** — Unified `/issues/[id]` Evidence-to-Accountability Timeline, HI↔EN toggles, `"Why?"` provenance, confirm/follow, resolution proof, reopen flow *(v1.0 Phase 8)*
- ✓ **MOD-01–MOD-04** — Role-gated `/moderator` triage queue, reversible Merge/Unmerge/Split with adapter-level `actorRole` guards, AI overrides, advisory closing-photo checks *(v1.0 Phase 9)*
- ✓ **TEST-01–TEST-02, DEP-01–DEP-02** — Strict typechecks, ESLint, 328 unit/parity tests, Playwright E2E specs, zero Turbopack dynamic-`fs` warnings, hackathon docs & runbooks *(v1.0 Phase 10)*

### Active

- [ ] **INFRA-01–INFRA-04** *(carried from v1.0, out of v1.1 visual scope)* — Live `ap-south-1` AWS provisioning & `/api/health` smoke checks via deployment runbook
- [ ] **v1.1 Premium UI/UX Polish (`POL-*`)** — Visual refinement, editorial assets, token hygiene, single-RAF motion polish, and responsive/accessibility fixes across Phases 11–15 (tracked in `.planning/REQUIREMENTS.md`)

### Out of Scope

- Separate third authenticated dashboard exclusively for Civic Analysts in v1 — analyst capabilities (clusters, hotspots, SLA/trends) are folded into the Civic Intelligence Map and analytics drawer to stay sharp for the hackathon
- Anonymous (unauthenticated) report submission — public viewing is allowed, but submitting reports, confirming duplicates, and moderating require authentication for accountability and spam control
- Full multi-city tenancy or custom municipal ERP/ticketing integrations — anchored on Delhi NCR for the hackathon demo
- Native mobile apps (iOS/Android) — responsive web-first experience built with Next.js

## Context

- **Hackathon**: Built for the **AWS Amplify Your Ideas** hackathon; must demonstrate a live, compelling end-to-end AWS flow with seeded Delhi NCR demo data immediately ready on first load.
- **Workspace state**: Fresh greenfield setup in `/Users/akarsh/Desktop/Project_2`. `package.json` currently has `@gsap/react` (`^2.1.2`), `gsap` (`^3.15.1`), and `lenis` (`^1.3.32`) pre-installed; Next.js, React, TypeScript, Tailwind CSS, shadcn/ui, MapLibre, and AWS Amplify packages will be scaffolded in Phase 1+.
- **Target users**:
  - **Residents**: Submit multilingual evidence, confirm nearby duplicates, track canonical issue accountability.
  - **Community Moderators**: Verify reports, manage merges/splits, update issue status timelines.
  - **Civic Analysts**: Explore spatial hotspots, cluster density, category breakdowns, and resolution SLA trends via the Intelligence Map + analytics drawer.
- **Languages**: English and Hindi tailored to Delhi NCR (with Amazon Transcribe + Amazon Bedrock translation/normalization designed so additional Indian regional languages can be added cleanly).
- **Preferred build sequence**:
  1. Project architecture and design system
  2. AWS Amplify infrastructure
  3. Authentication and database
  4. Resident dashboard
  5. Civic intelligence map
  6. AI reporting assistant
  7. Duplicate detection
  8. Evidence timeline
  9. Moderator dashboard
  10. Testing and deployment
- **Smooth scrolling & motion requirements**: Global Lenis `SmoothScrollProvider` using `lenis/react` and `lenis/dist/lenis.css`, tuned smoothly (`duration: ~1.1`, `wheelMultiplier: ~0.9`), respecting `prefers-reduced-motion`, preserving native scrolling for nested containers (tables, dropdowns, modals, dashboard panels), and avoiding duplicate RAF loops for clean GSAP ScrollTrigger compatibility.

## Constraints

- **Tech stack**: Next.js (App Router), React, TypeScript, Tailwind CSS, shadcn/ui, AWS Amplify Gen 2, PostgreSQL, Amazon S3, Amazon Bedrock, Amazon Transcribe, MapLibre, GSAP (`@gsap/react`), Lenis
- **Architecture**: Hybrid Amplify Gen 2 (Auth, Storage, Functions, Hosting) + PostgreSQL (RDS/Aurora via Drizzle or `pg` with PostGIS/geo & vector embeddings)
- **Developer experience & demo resilience**: Keep the core design system and UI independently testable even before AWS credentials are active via a clean local seeded DB/AI fallback adapter layer—never hard-couple UI components to live AWS SDK calls
- **Workflow**: Build in independently testable phases; research, plan, and verify each phase before advancing
- **Design consistency**: Resident Dashboard establishes the visual language and layout system shared across all authenticated views
- **Accessibility & UX**: Respect `prefers-reduced-motion` and preserve native nested scrolling inside tables, dropdowns, modals, and dashboard panels

## Key Decisions

| Decision | Rationale | Outcome |
|----------|-----------|---------|
| Hybrid AWS Amplify Gen 2 + PostgreSQL (RDS/Aurora via Drizzle or `pg`) | Gives native Amplify Auth/S3/Functions/Hosting while unlocking PostGIS geospatial queries, relational evidence graphs, and pgvector embeddings for duplicate detection | — Pending |
| Live end-to-end AWS flow + seeded Delhi NCR demo dataset + local fallback | Ensures instant demo wow-factor on first load, reliable offline/unauthenticated local development, and real AWS execution for hackathon judges | — Pending |
| Hybrid-confidence duplicate linking | Auto-flagging lets residents "+1 confirm & attach evidence", very high confidence reduces triage noise, and moderator merge/split preserves accountability and error recovery | — Pending |
| Public landing + read-only map/timelines; auth required for writes | Maximizes hackathon discoverability and civic transparency while preventing spam on submissions and moderation | — Pending |
| Delhi NCR with English + Hindi multilingual flow | Concrete regional anchor for map data, voice transcription (Amazon Transcribe), and Bedrock normalization | — Pending |
| Analyst insights folded into Intelligence Map + analytics drawer in v1 | Delivers value to all three user personas without diluting v1 polish across three separate full dashboards | — Pending |
| Pre-installed `lenis`, `gsap`, `@gsap/react` reused directly | Already installed in `package.json`; avoid redundant animation libraries or duplicate RAF loops | ✓ Validated (v1.0) |
| v1.1 `01-UI-SPEC.md` typography lock with single `lg+` hero exception | Retain strict `14/16/24/36px` & `400/600` weights globally; allow landing desktop hero `<h1>` at `40–44px` on `lg+` screens only (responsive mobile, zero overflow) | — Active (v1.1) |
| v1.1 polish strictly non-breaking & phase-gated | Preserve all APIs, DB contracts, auth, authorization, and business logic; execute one polish phase at a time with review & approval between phases | — Active (v1.1) |

## Evolution

This document evolves at phase transitions and milestone boundaries.

**After each phase transition** (via `/gsd-transition`):
1. Requirements invalidated? → Move to Out of Scope with reason
2. Requirements validated? → Move to Validated with phase reference
3. New requirements emerged? → Add to Active
4. Decisions to log? → Add to Key Decisions
5. "What This Is" still accurate? → Update if drifted

**After each milestone** (via `/gsd-complete-milestone`):
1. Full review of all sections
2. Core Value check — still the right priority?
3. Audit Out of Scope — reasons still valid?
4. Update Context with current state

---
*Last updated: 2026-12-25 after starting Milestone v1.1 (CivicLens Premium UI/UX Polish)*
