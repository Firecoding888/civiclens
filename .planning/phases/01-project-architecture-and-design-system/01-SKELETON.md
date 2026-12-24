# Walking Skeleton — CivicLens

**Phase:** 1 — Project Architecture and Design System
**Generated:** 2026-12-24

## Capability Proven End-to-End

An unauthenticated visitor can open `/` in English (`EN`) or Hindi (`हिं`) with smooth single-RAF scrolling, view live duplicate noise-reduction KPIs computed through the Zod-validated `IssueRepository` adapter (`3 → 1` Rajiv Chowk convergence cluster and Delhi NCR sample issues), navigate cleanly with zero 404s across all preview routes (`/map`, `/dashboard`, `/report`, `/issues/[id]`, `/moderator`, `/sign-in`), and verify tokens, Devanagari matra legibility, ref-counted modal scroll locking, and bounded `data-lenis-prevent` nested scrolling on `/design-system`.

## Architectural Decisions

| Decision | Choice | Rationale |
|---|---|---|
| Framework | Next.js `16.5.3` App Router, React `19.3.1`, TypeScript `^5.9.3` (pinned below 6.1), ESLint `9.39.5` | Matches AWS Amplify Hosting SSR baseline (`>=16.2`) and avoids `typescript@7` / `eslint@10` transitive peer breakage (`eslint-plugin-react`, `eslint-plugin-jsx-a11y`). |
| Styling & Primitives | Tailwind CSS `4.3.5` CSS-first `@theme inline` + light-only OKLCH tokens + `shadcn@4.24.1 --base radix` (`radix-ui@1.9.1`, `tw-animate-css@1.5.0`, `sonner@2.0.8`) | WCAG AA-verified white/navy/blue/mint/orange CivicLens palette, crisp hairline cards (`rounded-2xl` / `rounded-xl` / `rounded-full`), Radix accessibility, zero deprecated `toast` or `tailwindcss-animate`. |
| Typography & i18n | `next/font/google`: `Fraunces` + `Plus Jakarta Sans` + `Noto Sans Devanagari` (`line-height >= 1.5`); cookie-backed `civiclens-lang` + React Context + Western numerals (`0–9`) | SSR-consistent `EN | हिं` switching with zero hydration flash, zero URL-prefix churn, unclipped Devanagari matras, and Latin `CivicLens` wordmark. |
| Smooth Scroll & Nested Scroll | Single-RAF `SmoothScrollProvider` (`lenis@1.3.32` `autoRaf: false`, `duration: 1.1`, `wheelMultiplier: 0.9`, `gsap.ticker`, `ScrollTriggerSync` via `useLenis()`) + `ModalScrollLockProvider` (integer ref counter) + explicit `data-lenis-prevent` + `overflow-x: clip` | Prevents dual-RAF ScrollTrigger drift, nested scroll traps inside modals/dropdowns/tables/maps, stuck modal locks, and broken sticky headers while respecting `prefers-reduced-motion`. |
| Data / AI / Storage / Auth Seam | Hexagonal 6-port boundary (`IssueRepository`, `ReportRepository`, `ModerationRepository`, `AiPipelinePort`, `StoragePort`, `AuthPort`) with Zod v4 contracts, `server-only` factory, and fail-closed `env.ts` (`DATA_SOURCE`, `AI_MODE`, `STORAGE_MODE`, `AUTH_MODE`, `ALLOW_DEMO_FALLBACK`) | Keeps UI completely decoupled from AWS SDKs and guarantees production deployments fail closed unless live AWS adapters or explicit demo fallback are configured. |
| Local Demo Mode | Zero-dependency deterministic Delhi NCR fixture (`src/core/adapters/local/*`) + subtle `Local Demo Mode` pill in footer/shell | Works immediately on fresh checkout with zero Docker or AWS credentials and zero SSR bundle bloat. |
| Deployment Target | AWS Amplify Hosting SSR (Node 24 compute, `npm ci`, configured in Phase 2); local run via `npm run dev` / `npm run build && npm start` | Matches hackathon target and keeps `package-lock.json` strictly deterministic. |
| Directory Layout | `src/app/` (routes), `src/components/{ui,layout,providers,landing,preview,design-system}/`, `src/core/{domain,ports,adapters/local}/`, `src/lib/{env.ts,utils.ts,i18n/}` | Clean separation between Next.js App Router views, shared design system, pure domain rules, port contracts, and swappable adapters. |
| Test Harness | Vitest `5.1.2` (`jsdom@31.3.0`, `@testing-library/react@16.3.3`, `@testing-library/jest-dom@8.0.0`) with `@` and `server-only` aliases | Fast (<5s) Wave 0 unit test feedback loop covering `FND-02` through `FND-06`. |

## Stack Touched in Phase 1

- [x] Project scaffold (Next.js 16, TS 5.9.3, ESLint 9 flat config, Tailwind v4, shadcn Radix, Vitest 5)
- [x] Routing — `/` showcase, `/design-system` sandbox, and styled HTTP-200 preview routes (`/map`, `/dashboard`, `/report`, `/issues/[id]`, `/moderator`, `/sign-in`)
- [x] Data seam — typed `IssueRepository` read executing live Zod-validated KPI aggregation (`computeImpactStats`) + deterministic Delhi NCR local fixture *(database writes deferred to Phase 3)*
- [x] UI — interactive `EN | हिं` switcher, interactive `3 → 1` Hero convergence preview, ref-counted modal lock test, and bounded `data-lenis-prevent` table
- [x] Local full-stack run command — `npm run typecheck && npm run lint && npm test && npm run build` and `npm run dev` *(AWS Amplify Hosting deployment in Phase 2 / Phase 10)*

## Out of Scope (Deferred to Later Slices)

- Live AWS Amplify Gen 2 Auth/Storage/Functions/Aurora PostgreSQL provisioning (Phase 2)
- Real Cognito sign-in/RBAC, `"Hide Name Publicly"` masking, PostgreSQL Evidence Graph migrations, and full 18–25 issue Delhi NCR seed (Phase 3)
- Full Resident Dashboard KPI cards, tracking tables, and activity feed (Phase 4)
- Live MapLibre GL JS Delhi NCR map, clustering, filters, and Analyst Analytics Drawer (Phase 5)
- Multimodal `/report` flow, direct-to-S3 uploads, Transcribe Batch, and Bedrock `ConverseCommand` classification (Phase 6)
- Spatial GiST + `vector(1024)` duplicate detection and 3-band routing (Phase 7)
- Chronological `/issues/[id]` Evidence Timeline, HI↔EN toggles, `+1 Confirm`, and reopen flow (Phase 8)
- Role-gated `/moderator` triage queue, reversible Merge/Unmerge/Split, and advisory closing-photo check (Phase 9)
- Adapter parity suite, Playwright E2E, production Amplify Hosting deploy, and submission package (Phase 10)

## Subsequent Slice Plan

Each later phase layers one vertical slice onto this skeleton without breaking Phase 1's contracts:

- **Phase 2:** AWS Amplify Infrastructure — `amplify/` Gen 2 definitions, Aurora Serverless v2 (`postgis` + `pgvector`) Data API, `amplify.yml`, and `/api/health` smoke checks.
- **Phase 3:** Authentication and Database — live Cognito + local persona `AuthPort`, PostgreSQL Drizzle migrations + shared Delhi NCR seed (`DATA_SOURCE=aws` adapter), PII-stripped public DTOs.
- **Phase 4:** Resident Dashboard — real `/dashboard` inside `DashboardShell` with KPI rollups and native-scroll tracking tables.
- **Phase 5:** Civic Intelligence Map — live MapLibre GL JS Delhi NCR map at `/map` + integrated Analyst Analytics Drawer.
- **Phase 6:** AI Reporting Assistant — `/report` multimodal capture, presigned S3 upload, Transcribe Batch, Bedrock classification + provenance.
- **Phase 7:** Duplicate Detection — spatial + embedding cosine scoring, 3-band routing, `+1 Confirm & Attach`, metric rollups.
- **Phase 8:** Evidence Timeline — `/issues/[id]` unified timeline, HI↔EN cards, `"Why?"` popovers, idempotent confirm, reopen flow.
- **Phase 9:** Moderator Dashboard — role-gated `/moderator` triage queue, reversible Merge/Unmerge/Split, AI overrides, resolution photo check.
- **Phase 10:** Testing and Deployment — adapter parity tests, Playwright E2E, production Amplify deploy (`ALLOW_DEMO_FALLBACK=false`), hackathon submission package.
