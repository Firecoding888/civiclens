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

## v1.1 — CivicLens Premium UI/UX Polish (In Planning)

**Started:** 2026-12-25  
**Scope:** Phases 11–15 (visual refinement, editorial assets, single-RAF motion polish, responsive & accessibility fixes). Zero backend, API, DB contract, auth, or business-logic changes.
