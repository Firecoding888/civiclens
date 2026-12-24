# Project Research Summary

**Project:** CivicLens
**Domain:** AI-powered multilingual civic infrastructure reporting & Evidence-to-Accountability platform (Delhi NCR, English + Hindi/Hinglish)
**Researched:** 2026-12-24
**Confidence:** MEDIUM-HIGH (Core Next.js 16, Amplify Gen 2, Drizzle/PostGIS/pgvector, MapLibre v6, Lenis/GSAP, and Transcribe/Bedrock API patterns verified via live npm, Context7, and official docs; live `ap-south-1` Bedrock model access, exact Aurora PG minor version, and hackathon submission rules flagged for verification)

## Executive Summary

CivicLens is a geospatial, multimodal civic intelligence web application built for the **AWS Amplify Your Ideas** hackathon. Traditional 311 apps (FixMyStreet, SeeClickFix, Swachhata-MoHUA, MCD 311, Green Delhi) excel at ticket intake yet fail citizens on two core fronts: fragmented duplicate tickets that bury recurring hazards, and opaque/fake closures that destroy trust. Experts solve this not with a flat ticket CRUD table, but with an **Evidence-to-Accountability graph**—separating immutable resident evidence submissions (`reports`, `evidence_items`) from trackable `canonical_issues`, linked via an append-only audit ledger (`issue_timeline_events`) and a reversible merge/split journal (`issue_merges`).

The recommended architecture is a **modular monolith on Next.js 16.5.3 (App Router) with strict Ports-and-Adapters boundaries**, backed by **AWS Amplify Gen 2** (Cognito Auth, S3 Storage, async Lambda Functions, SSR Hosting), **Amazon Aurora PostgreSQL Serverless v2** (`postgis` + `pgvector 0.8+`) over **RDS Data API** (zero VPC/NAT Gateway overhead and zero Lambda pool exhaustion), **Amazon Transcribe Batch** (`en-IN` / `hi-IN`), and **Amazon Bedrock** (`amazon.nova-lite-v1:0` multimodal extraction + `cohere.embed-multilingual-v3` cross-lingual embeddings). Every UI surface and domain service talks strictly through typed port interfaces wired by explicit subsystem flags (`DATA_SOURCE`, `AI_MODE`, `STORAGE_MODE`, `AUTH_MODE`), keeping Phases 1–9 independently buildable and demoable on a deterministic Delhi NCR dataset even without live AWS credentials—while enforcing fail-closed production safety (`ALLOW_DEMO_FALLBACK=false`).

The highest risks are **infrastructure traps at deploy time** (Amplify Hosting's 30s SSR timeout and 6 MB payload limit, missing runtime env vars, out-of-band SSR Compute Role IAM, Aurora `0 ACU` wake-up latency, and `ap-south-1` Bedrock inference-profile/embedding access), **silent spatial/vector bugs** (`geometry` degrees vs `geography` meters, HNSW post-filtering starvation, cross-lingual Hinglish mismatches), and **UI interaction collisions** (Lenis + GSAP duplicate RAF loops, nested scroll deadlocks inside tables/Radix portals/MapLibre, and Devanagari matra clipping). Mitigation is built directly into phase ordering: lock contracts and Lenis/scroll boundaries in Phase 1, smoke-test live AWS/Amplify/Bedrock/Aurora in Phase 2, enforce `geography(Point, 4326)` and non-destructive schema invariants in Phase 3, and run contract + precision/recall tests across both `local` and `aws` modes before submission.

---

## Reconciled Cross-Research Decisions

The 4 research tracks contained minor naming and configuration discrepancies. Use **this table as the single authoritative standard** for roadmap creation and all implementation phases:

| Topic | Discrepancy Across Tracks | Unified Standard (Adopt Everywhere) |
|-------|---------------------------|-------------------------------------|
| **PostGIS Column Type** | `STACK.md` used `geometry(Point, 4326)`; `ARCHITECTURE.md` & `PITFALLS.md` warned `geometry` compares degrees instead of meters and recommended `geography(Point, 4326)`. | **`geography(Point, 4326)`** (via Drizzle `customType`) + **GiST index** + denormalized `lat`/`lng` `double precision` columns for fast MapLibre JSON serialization + explicit `::geography` casts in `ST_DWithin`/`ST_Distance`. Add automated 100 m vs 1 km test. |
| **Cognito Group Naming** | `STACK.md`: `RESIDENT`/`MODERATOR`/`ANALYST`; `FEATURES.md`: `resident`/`moderator`/`analyst`; `ARCHITECTURE.md`: `residents`/`moderators`/`analysts`; `PITFALLS.md`: `Moderators`. | **Lowercase plural Cognito groups: `residents`, `moderators`, `analysts`** across `defineAuth`, `defineStorage`, and JWT `cognito:groups` checks. Map 1:1 inside `AuthzGuard` to singular domain role union `'resident' \| 'moderator' \| 'analyst'`. |
| **Fallback Ports & Env Flags** | `STACK.md`: `CIVIC_DATA_MODE` / `CivicRepository`; `PITFALLS.md`: `DATA_MODE`; `FEATURES.md`: `DataProvider`; `ARCHITECTURE.md`: per-subsystem flags & ports. | **Granular port interfaces** (`IssueRepository`, `ReportRepository`, `ModerationRepository`, `AiPipelinePort`, `StoragePort`, `AuthPort`) wired by `src/lib/adapters/index.ts` via **`DATA_SOURCE=local\|aws`**, **`AI_MODE=mock\|bedrock`**, **`STORAGE_MODE=local\|s3`**, **`AUTH_MODE=local\|cognito`**. Production is **fail-closed**: startup throws if any local/mock flag is active in `NODE_ENV=production` unless **`ALLOW_DEMO_FALLBACK=true`**. `/api/health` reports all 4 modes explicitly. |
| **Embedding Model** | `STACK.md` & `PITFALLS.md` favored `cohere.embed-multilingual-v3`; `FEATURES.md` referenced Titan v2; `ARCHITECTURE.md` listed both. | **Primary: `cohere.embed-multilingual-v3` (`vector(1024)`) via `InvokeModelCommand`**, run *after* Bedrock normalizes Hindi/Hinglish → canonical English summary (embedding normalized EN + key original HI/Hinglish terms). **Fallback: `amazon.titan-embed-text-v2:0` (`vector(1024)`)** if third-party access isn't enabled or inputs exceed 512 tokens. Store `embedding_model` on every row; **verify live `ap-south-1` access in Phase 2**. |
| **Database Driver & Pooling** | `STACK.md` & `ARCHITECTURE.md` chose Aurora Serverless v2 + RDS Data API; `PITFALLS.md` detailed VPC `pg.Pool`/`max: 1` & RDS Proxy traps. | **Primary: Aurora Serverless v2 (PG 16.8+) + RDS Data API** (`drizzle-orm/aws-data-api/pg`, zero VPC/NAT/RDS Proxy cost, no pool exhaustion). Keep `MinCapacity=0.5 ACU` during demo days (`0.0` only during idle dev). Reserve `node-postgres` + `pg@8.23.1` (`max: 1`, `globalThis` cached) for local Docker Postgres. |
| **Duplicate Thresholds & Vector Scan** | Thresholds ranged `0.86–0.90` (auto-link) and `0.60–0.62` (prompt); `ARCHITECTURE.md` cited `iterative_scan` while `PITFALLS.md` favored spatial CTE pre-filter. | **Precision-first configurable defaults:** `>= 0.88` **AND** exact same category **AND** `<= 50m` **AND** active open issue → reversible `auto_link`; `0.60–0.87` → resident `confirm_prompt` (`+1 confirm & attach evidence`); `< 0.60` → new canonical issue. Query via **GiST spatial + category/status CTE pre-filter → exact cosine similarity** (100% recall, zero starvation at hackathon scale); reserve `pgvector >= 0.8` `SET LOCAL hnsw.iterative_scan = 'strict_order'` past ~50k active issues. Calibrate against Delhi NCR EN/HI/Hinglish fixture in Phase 7. |
| **Next.js Request Guard** | `STACK.md` & `ARCHITECTURE.md` specify Next.js 16 `proxy.ts`; `PITFALLS.md` occasionally referenced `middleware.ts`. | **`src/proxy.ts`** (Node.js runtime in Next.js `16.5.3`) for optimistic redirects on page routes **only**. Always re-verify session + `cognito:groups` in `AuthzGuard` inside every Server Action, Route Handler, and privileged RSC query. |
| **Lenis Nested Scroll & Reduced Motion** | `STACK.md` included `allowNestedScroll: true`; `ARCHITECTURE.md` & `PITFALLS.md` warned against global `allowNestedScroll` DOM walking. | **`autoRaf: false`** driven solely by `gsap.ticker` (`lagSmoothing(0)`), explicit **`data-lenis-prevent`** (do **not** enable global `allowNestedScroll: true`), `respectReducedMotion: true` (no `window.matchMedia` during initial render), `lenis.stop()` on `/map` and open modals (ref-counted), and `overflow: clip` (not `overflow: hidden`) on sticky ancestors. |
| **SSR vs Lambda Execution** | `ARCHITECTURE.md` showed SSR calling AWS SDK directly via Compute Role; `PITFALLS.md` flagged 30s timeout, 6 MB cap, and out-of-band IAM. | Direct browser-to-S3 uploads via presigned PUT / Amplify Storage (bypasses 6 MB cap). **Offload async Transcribe polling & heavy Bedrock pipelines to Amplify Gen 2 `defineFunction` Lambdas** (60–120s timeout, code-defined IAM in `backend.ts`). Use SSR Compute Role (configured explicitly in Console during Phase 2) only for fast Data API/read calls. |
| **Map Basemap Tiles** | `STACK.md` picked OpenFreeMap `positron` (with optional S3 `.pmtiles`); `PITFALLS.md` warned off `demotiles.maplibre.org` and cited MapTiler/PMTiles/AWS Location. | **OpenFreeMap (`https://tiles.openfreemap.org/styles/positron`)** as zero-key default matching CivicLens's minimal palette; **Protomaps `.pmtiles` on S3** (`pmtiles@4.5.0`) as optional zero-third-party-outage hardening for final demo. Never use `demotiles.maplibre.org`. |
| **Seeded Dataset Size** | `FEATURES.md`: 12–18 canonical issues; `ARCHITECTURE.md`: 25–40. | **18–25 curated Delhi NCR canonical issues** (50–75+ evidence items) in one deterministic module (`src/data/seed-delhi-ncr.ts`) shared by local fallback and Postgres `seed.ts` — spanning MCD, PWD, DJB, NDMC, DDA, Noida Authority, GMDA, bilingual EN/HI/Hinglish submissions, 1 merged cluster, 1 medium-confidence pending duplicate, and 1 reopened fake-closure story. |

---

## Key Findings

### Recommended Stack

*Detailed specs & exact compatibility matrix: [STACK.md](file:///Users/akarsh/Desktop/Project_2/.planning/research/STACK.md)*

Pre-installed workspace baseline: Node `v26.8.2`, `gsap@3.15.1`, `@gsap/react@2.1.2`, `lenis@1.3.32` (with transitive `react@19.3.1`). **Reuse these three directly without reinstalling.**

**Core technologies:**
- **Next.js `16.5.3` (App Router) + React `19.3.1`:** Satisfies AWS Amplify Hosting's recommended `>=16.2` baseline with Node.js-runtime `proxy.ts` and Turbopack; compatible with `@aws-amplify/adapter-nextjs@1.8.2` (`>=13.5.0 <17.0.0`).
- **TypeScript `^5.9.3` (PIN — do NOT install `7.x`):** Go-native `typescript@7.1.2` drops the JS Compiler API and breaks `eslint-config-next@16.5.3` and `typescript-eslint@8.77.0` (`<6.1.0`). Also pin `@types/node@^22.20.8` to match Lambda runtime.
- **Tailwind CSS `4.3.5` + `shadcn@4.24.1` (`--base radix`) + `radix-ui@1.9.1` + `tw-animate-css@1.5.0`:** CSS-first `@theme inline` OKLCH design tokens; pass `--base radix` explicitly since CLI v4 defaults to Base UI. Use `sonner@2.0.8` (replaces deprecated `toast`) and pair **`Noto Sans Devanagari`** (`next/font/google`, `subsets: ['latin', 'devanagari']`, `line-height >= 1.5`) so Hindi matras never clip.
- **AWS Amplify Gen 2 (`@aws-amplify/backend@1.25.1`, `aws-amplify@6.22.3`, `@aws-amplify/adapter-nextjs@1.8.2`):** Code-first Cognito groups, scoped S3 Storage, Node 22 `defineFunction` Lambdas, and SSR Hosting (`npm ci`, Node 24 SSR compute, ~220 MB SSR bundle limit).
- **Aurora PostgreSQL Serverless v2 (PG 16.8+) + PostGIS + `pgvector 0.8+` + Drizzle ORM `0.45.4`:** Single database unifying relational evidence graphs, spheroid meter proximity (`geography(Point, 4326)` + GiST), and `vector(1024)` similarity via **`drizzle-orm/aws-data-api/pg`**. Zero WASM bloat (do **not** bundle `@electric-sql/pglite-postgis` into SSR).
- **Amazon Bedrock (`@aws-sdk/client-bedrock-runtime@3.1197.0`) + Amazon Transcribe (`@aws-sdk/client-transcribe@3.1197.0`):** `ConverseCommand` (Amazon Nova Lite `amazon.nova-lite-v1:0`, forced `toolConfig` `strict: true` JSON extraction) for multimodal classification/normalization, **`InvokeModelCommand`** (`cohere.embed-multilingual-v3`, fallback `amazon.titan-embed-text-v2:0`) for 1024-dim embeddings, and Batch S3 `StartTranscriptionJobCommand` (`IdentifyMultipleLanguages: true`, `LanguageOptions: ['en-IN', 'hi-IN']`) supporting Chrome `webm` and Safari `mp4` natively (Streaming rejects `audio/webm`).
- **MapLibre GL JS `6.23.1` + `react-map-gl@8.1.3` (`react-map-gl/maplibre`):** ESM-only WebGL2 vector maps with built-in GeoJSON clustering (no standalone `supercluster`) + `recharts@3.11.3` for the Analyst drawer.
- **Tooling:** `eslint@10.17.0` (Flat Config `eslint.config.mjs` — `.eslintrc.*` removed), `zod@4.6.7`, `react-hook-form@7.94.0` + `@hookform/resolvers@7.0.27`, `vitest@5.1.2`, `@testing-library/jest-dom@8.0.0`, `@playwright/test@1.66.1`, `tsx@4.23.16`.

### Expected Features

*Full prioritization matrix & competitor comparison: [FEATURES.md](file:///Users/akarsh/Desktop/Project_2/.planning/research/FEATURES.md)*

**Must have (table stakes):**
- Public showcase landing page & read-only Intelligence Map + canonical issue timelines (zero sign-in barrier)
- Role-based auth (`residents`, `moderators`, `analysts` Cognito groups) + protected write paths + optional **"Hide Name Publicly"** identity masking
- Structured Delhi NCR categories (`pothole_road`, `garbage_sanitation`, `water_leakage`, `streetlight_power`, `blocked_drainage`, `construction_dust`) + draggable MapLibre pin + multi-agency jurisdiction hint (MCD, PWD, DJB, NDMC, DDA, Noida Authority, GMDA)
- Multi-modal capture (photo, voice, text in EN/HI) + bilingual UI microcopy toggle (`EN` / `हिं`, lightweight dictionary, no `next-intl` URL churn)
- Authenticated Resident Dashboard (**primary visual design reference for all authenticated views**) with KPI cards, tracking tables, native nested scroll
- Interactive MapLibre map with native GeoJSON clustering, filters, fly-to locality search
- Canonical 5-stage citizen lifecycle (Open311-compatible macro status `open`/`closed`), idempotent `"+1 Confirm / Follow"` (`UNIQUE(user_id, canonical_issue_id)`), resolution proof photo, and resident `"Not Actually Fixed — Reopen"` flag
- Authenticated Moderator triage inbox (search, filter, verify/reject with reason, stage advancement)

**Should have (competitive differentiators):**
- **Non-destructive Evidence-to-Accountability Engine** — every resident submission persists as linked evidence enriching one canonical issue (never archived/locked dead duplicates)
- **Hybrid 3-band Duplicate Detection + "+1 Confirm & Attach My Evidence" prompt** (auto-link only at high confidence + same category + close distance, always reversible)
- **Multilingual EN/HI/Hinglish Voice & Text Normalization** preserving verbatim original alongside canonical English summary (+ manual `Auto / Hindi / English` toggle for short <30s voice clips)
- **Multimodal photo pre-fill + vision-text consistency hint** with **AI Provenance & Confidence badges** (`Bedrock Live` vs `Demo Fallback`, score, match factors, human override audit)
- **Unified Evidence-to-Accountability Timeline** weaving resident proof, HI↔EN toggle, AI provenance, confirmations, agency routing, merge/split, resolution proof, and reopen events
- **Reversible Moderator Merge / Unmerge / Split controls** (transactional snapshot journal)
- **Integrated Civic Analyst Analytics Drawer** inside the Intelligence Map (heatmap toggle, SLA aging buckets, category/agency breakdown, top hotspots, **Duplicate Noise Reduction KPI**)
- **Hackathon-ready seeded Delhi NCR dataset** with instant first-load wow factor

**Defer (v1.x / v2+):**
- AI before/after resolution photo verification, SNS/SES/WhatsApp notifications, read-only Open311 GeoReport v2 export, CSV/GeoJSON drawer export, streaming live-mic Transcribe (`AudioWorklet`), PWA offline draft queue, additional Indian regional languages
- **Explicit anti-features (do NOT build in v1):** live municipal ERP write-backs, anonymous report submission, separate third Civic Analyst dashboard, native mobile apps, multi-city tenancy, free-for-all comment threads, gamification points/leaderboards, autonomous AI final rejection/closure, combining Transcribe `IdentifyMultipleLanguages` with PII redaction/CLMs (hard AWS API conflict)

### Architecture Approach

*Diagrams, full schema & flows: [ARCHITECTURE.md](file:///Users/akarsh/Desktop/Project_2/.planning/research/ARCHITECTURE.md)*

A modular monolith (`src/app`, `src/domain`, `src/services`, `src/lib/adapters`) with route groups `(public)` (`/`, `/map`, `/issues/[id]`), `(auth)` (`/sign-in`), and `(workspace)` (`/dashboard`, `/report`, `/moderator`). Pure TypeScript domain services depend strictly on port interfaces—never importing `drizzle-orm` or `@aws-sdk/*` directly—so Vitest and Playwright run identically against `local` or `aws` adapters.

**Major components:**
1. **Presentation & Motion Shell:** RSC public pages + CSR interactive islands (`MapWrapper` using `next/dynamic(..., { ssr: false })` inside a `'use client'` file), single-RAF `SmoothScrollProvider`, ref-counted `ModalScrollLockProvider`, and `data-lenis-prevent` patched shadcn/ui portal primitives.
2. **Auth & Security Boundary:** `src/proxy.ts` for fast redirects only; authoritative `AuthzGuard` enforcing per-request `runWithAmplifyServerContext` (`{ cookies }` in RSC/Actions, `{ request, response }` in proxy) and `cognito:groups` checks on every mutation; public APIs return explicit PII-stripped DTOs and never serve `evidence/raw/*` publicly.
3. **Normalized Evidence Graph (PostgreSQL + Local Parity Store):** `user_profiles`, `canonical_issues` (`geography(Point, 4326)`, denormalized `lat`/`lng`, `vector(1024)`, `embedding_model`, `version` optimistic lock, `merged_into_issue_id`), immutable `reports`, `evidence_items` (`raw` vs `public` S3 keys, SHA-256 hash), `issue_confirmations` (`UNIQUE(user_id, canonical_issue_id)`), `duplicate_candidates`, append-only `issue_timeline_events`, and snapshot-backed `issue_merges` (supporting lossless merge, unmerge, and subset split).
4. **AI & Media Pipeline:** Direct-to-S3 presigned PUT uploads (`evidence/raw/{entity_id}/*`, `audio/uploads/{entity_id}/*`), async Gen 2 Lambda running Amazon Transcribe Batch + Bedrock `ConverseCommand` (forced strict `toolConfig`, XML-delimited prompt-injection isolation, Zod double-validation) + `InvokeModelCommand` embeddings.
5. **Amplify Gen 2 IaC (`amplify/`):** `auth/resource.ts`, `storage/resource.ts` (scoped prefixes + CORS override + pending lifecycle TTL), and `functions/` (post-confirmation group assignment, async Transcribe/Bedrock worker).

### Critical Pitfalls

*Full 21-item catalog, "looks done" checklist & recovery steps: [PITFALLS.md](file:///Users/akarsh/Desktop/Project_2/.planning/research/PITFALLS.md)*

1. **Amplify Hosting SSR Runtime Traps & Limits** — Console env vars aren't injected into SSR runtime automatically; SSR has a hard **30s timeout**, **6 MB payload limit**, and an **out-of-band IAM Compute Role**. *Avoid:* target-`grep` non-secret keys into `.env.production` (never `env >>`), store secrets in Gen 2 `secret()`/Secrets Manager, upload media direct-to-S3, run Transcribe/Bedrock in Gen 2 `defineFunction` Lambdas, and smoke-test a live deploy in Phase 2.
2. **Aurora Serverless v2 Wake-Up & RDS Proxy Conflict** — `0 ACU` auto-pause hangs demos for 15–30s; adding RDS Proxy silently disables auto-pause forever. *Avoid:* use RDS Data API (`zero VPC/NAT cost`), set `MinCapacity=0.5 ACU` for demo windows, and keep `0.0` only when idle in dev.
3. **Silent PostGIS & pgvector Recall Failures** — `geometry(4326)` compares degrees (~5,500 km for `50`!), and naive `WHERE ST_DWithin(...) ORDER BY embedding <=>` suffers HNSW post-filtering starvation (0 candidates!). *Avoid:* use `geography(Point, 4326)` + GiST + automated 100 m vs 1 km unit test, and pre-filter spatially/by category in a CTE before exact cosine scoring.
4. **Cross-Lingual Hinglish & `ap-south-1` Bedrock / Transcribe Traps** — Bare Claude IDs fail in `ap-south-1` (need inference profiles); Transcribe fails cross-region S3 mismatches, disables CLM/PII redaction with `IdentifyMultipleLanguages`, and iOS Safari requires `audio/mp4` finalized in `onstop`. *Avoid:* pin S3 + Transcribe + Lambda to `ap-south-1`, normalize HI/Hinglish → EN before embedding with `cohere.embed-multilingual-v3`, use `isTypeSupported()` codec detection + editable transcript preview, and smoke-test Bedrock profiles in Phase 2.
5. **Local Fallback Drift & Destructive Merges** — Ad-hoc `if (mock)` UI branches diverge before Phase 10; destructive merges erase citizen evidence and break splits. *Avoid:* strict port layer + single shared seed JSON + fail-closed `ALLOW_DEMO_FALLBACK=false` + `/api/health` mode reporting + contract tests across both modes + immutable `reports`/`issue_timeline_events`/`issue_merges` from Phase 3.
6. **Lenis + GSAP + MapLibre + Radix + Devanagari Collisions** — Dual RAF loops, wheel hijacking, deadlocked nested tables/dropdowns/modals, `overflow: hidden` breaking `sticky`, SSR `window` crashes, and clipped Hindi matras. *Avoid:* single `gsap.ticker` RAF (`autoRaf: false`), `data-lenis-prevent`, ref-counted modal lock, `lenis.stop()` on `/map`, `overflow: clip`, `map.remove()` cleanup, client-side `'use client'` `MapWrapper`, and `Noto Sans Devanagari` (`line-height >= 1.5`).
7. **Auth SSR Hydration & Security Leaks** — Global server clients leak tokens; missing `{ ssr: true }` causes hydration mismatches; trusting UI button hiding allows resident JWTs to hit moderator mutations; public APIs leak PII/EXIF. *Avoid:* per-request `runWithAmplifyServerContext`, server-side `cognito:groups` checks, `forceRefresh: true` after role changes, `UNIQUE(user_id, canonical_issue_id)`, client EXIF stripping, and strict public DTO mappers.

---

## Implications for Roadmap

Aligns directly with the 10-stage build order in `PROJECT.md`. Because **Phase 1 locks the port interfaces and local Delhi NCR seed**, Phases 4–9 can advance cleanly without blocking on live AWS account approvals or Bedrock quota troubleshooting in Phase 2.

### Phase 1: Project Architecture & Design System
**Rationale:** Locks dependency versions (`typescript@5.9.3`, `next@16.5.3`, `shadcn --base radix`), design tokens, bilingual typography, smooth-scroll foundations, and the hexagonal port interfaces so no downstream phase hard-couples to AWS or introduces scroll/font bugs.
**Delivers:** Scaffolded Next.js 16 app, OKLCH CivicLens design tokens (white/navy/blue/mint/orange), `Noto Sans Devanagari` pairing, `SmoothScrollProvider` (single-RAF Lenis + GSAP), `ModalScrollLockProvider`, `data-lenis-prevent` patched shadcn/ui portals, EN/हिं microcopy dictionary, `domain/` enums/Zod/state-machine, `src/lib/adapters/ports.ts`, `src/lib/env.ts` fail-closed boot guard, and initial public showcase landing shell (`/`).
**Addresses:** Design system + smooth scroll, public showcase landing shell, bilingual UI toggle, adapter seam.
**Avoids:** Pitfall #6 (fallback drift architecture), #9 (dual RAF, `prefers-reduced-motion` hydration, `overflow: clip`), #12 (Next.js/TS pin), #15 (Devanagari clipping/CLS).

### Phase 2: AWS Amplify Infrastructure
**Rationale:** De-risks the highest-severity cloud unknowns **early** (Amplify Hosting deploy, SSR env vars, out-of-band Compute Role, Aurora PG minor version + extensions, S3 CORS, same-region Transcribe, and `ap-south-1` Bedrock model/embedding access) before building full cloud-dependent features.
**Delivers:** `amplify/` Gen 2 definitions (`auth`, `storage`, `functions` stub), Aurora Serverless v2 (`postgis` + `pgvector 0.8+`, Data API enabled, `MinCapacity=0.5` demo config), S3 CORS + pending upload lifecycle rule, `amplify.yml` (`npm ci`, Node 24, targeted `.env.production` grep, `ampx pipeline-deploy`), IAM grants for Bedrock/Transcribe/S3, and live `/api/health` endpoint verified on a deployed Amplify URL.
**Uses:** `@aws-amplify/backend@1.25.1`, `aws-cdk-lib`, Aurora Data API, Bedrock, Transcribe, S3 in `ap-south-1`.
**Avoids:** Pitfall #1 (SSR env/secret leaks), #2 (30s/6 MB/IAM Compute Role), #3 (Aurora pause/RDS Proxy/NAT trap), #5 (`ap-south-1` Bedrock inference profile & embedding check), #10 (same-region S3+Transcribe), #12 (early Hosting SSR smoke test), #17 (S3 CORS).

### Phase 3: Authentication & Database
**Rationale:** Establishes the immutable Evidence-to-Accountability relational graph, Cognito RBAC (`residents`, `moderators`, `analysts`), local demo auth parity, and the single deterministic Delhi NCR seed **before** dashboards or AI write against a schema—preventing a flat-table rewrite later.
**Delivers:** Drizzle `schema.ts` + SQL migrations (`pgcrypto`, `postgis`, `vector`), `geography(Point, 4326)` + `lat`/`lng` + GiST, `vector(1024)` + `embedding_model`, `issue_confirmations` unique constraint, append-only `issue_timeline_events`, snapshot-backed `issue_merges`, `src/data/seed-delhi-ncr.ts` (18–25 canonical issues, 50–75+ evidence items), `CognitoAuthAdapter` + `LocalDemoAuthAdapter`, `AuthzGuard`, `src/proxy.ts`, `/sign-in`, and public PII-stripped DTO mappers.
**Implements:** Auth/RBAC topology, dual-mode `Civic` repositories, privacy flag (`hide_identity_publicly`).
**Avoids:** Pitfall #4 (`geography` vs `geometry` 100 m vs 1 km test), #6 (shared seed parity), #7 (immutable evidence schema), #8 (`{ ssr: true }`, per-request `runWithAmplifyServerContext`, missing `amplify_outputs.json` guard), #14 (`UNIQUE` confirmations), #20 (PII stripping).

### Phase 4: Resident Dashboard
**Rationale:** Establishes the **primary authenticated visual reference** shared by `/report` and `/moderator`, and validates nested scrolling, bilingual tables, and IST timezone formatting early.
**Delivers:** Polished public showcase landing completion + `/dashboard` with KPI summary cards, quiet civic impact line, searchable/filterable "My Reports" and "Followed Issues" tables, recent evidence activity feed, quick CTA to `/report`, and links to `/issues/[id]`.
**Addresses:** Resident Dashboard, bilingual status badges, search/sort/filter/pagination, reporter privacy badge.
**Avoids:** Pitfall #9 (nested scroll inside tables/dropdowns/modals), #15 (long Hindi strings in badges/cells), #19 (`Asia/Kolkata` hydration consistency).

### Phase 5: Civic Intelligence Map (+ Integrated Analyst Analytics Drawer)
**Rationale:** Builds the reusable MapLibre Delhi NCR foundation (bounds, category styling, locality lookup, clustering) **before** Phase 6's AI Assistant needs pin dropping, while delivering the complete Civic Analyst persona without a third separate dashboard.
**Delivers:** Public read-only `/map` (`'use client'` `MapWrapper` + `dynamic ssr: false`), OpenFreeMap `positron` basemap, native GeoJSON clustering (`clusterProperties`), category/severity/status/jurisdiction filters, fly-to locality search, issue preview card with advisory **Jurisdiction Routing Hint** (MCD/PWD/DJB/NDMC/DDA/Noida/GMDA), and slide-over **Analyst Analytics Drawer** (heatmap toggle, SLA aging buckets, category/agency charts via Recharts, top hotspots, **Duplicate Noise Reduction KPI**).
**Addresses:** Interactive Civic Intelligence Map, Analyst Analytics Drawer, Jurisdiction Routing Hint, Accountability Scorecard.
**Avoids:** Pitfall #9 (Lenis paused on `/map`, `cooperativeGestures` on landing preview, `map.remove()` cleanup), #16 (WebGL clustering, no `demotiles`), #18 (`map.resize()` on drawer toggle), #20 (zero PII on public GeoJSON).

### Phase 6: AI Reporting Assistant
**Rationale:** Produces the structured classification, severity assessment, and **canonical English normalized summary** required as input to Phase 7's cross-lingual duplicate detection.
**Delivers:** `/report` workflow with client-side photo compression/EXIF strip + direct-to-S3 presigned PUT, browser `MediaRecorder` voice capture (`isTypeSupported` Chrome `webm`/Safari `mp4` + `onstop` + upload/text fallback + sample Delhi NCR clip), draggable MapLibre pin with `gps_accuracy_meters` + landmark quick-picks, privacy toggle, async Gen 2 Lambda invoking Transcribe (`Auto EN/HI` / `Hindi` / `English` selector) + Bedrock `ConverseCommand` (strict `toolConfig`, XML delimiters, Zod validation) + editable AI pre-fill review + provenance badge (`Bedrock Live` / `Demo Fallback`).
**Addresses:** Multi-modal photo/voice/text capture, multilingual EN/HI/Hinglish normalization, vision-text consistency check, AI provenance badges.
**Avoids:** Pitfall #2 (6 MB & 30s limits via S3 + async Lambda), #10 (Safari MP4/same-region/`LanguageOptions`), #11 (hallucinated JSON & prompt injection), #13 (urban canyon GPS drift), #17 (CORS/Content-Type matching).

### Phase 7: Hybrid-Confidence Duplicate Detection
**Rationale:** Turns isolated submissions into CivicLens's signature Evidence-to-Accountability convergence engine using Phase 3's `geography` + `vector(1024)` schema and Phase 6's normalized English summary.
**Delivers:** `duplicate-scoring.ts` (weighted geo + `cohere.embed-multilingual-v3` cosine + category hard-gate + temporal decay, adaptive accuracy radius), GiST spatial CTE pre-filter → exact cosine similarity query (parity with local Haversine + cosine), 3-band routing (`>= 0.88` reversible `auto_link`, `0.60–0.87` `confirm_prompt`, `< 0.60` new issue), resident **"+1 Confirm & Attach My Evidence"** UI card with match factors/distance, and borderline pair insertion into Moderator Duplicate Queue.
**Addresses:** Hybrid-confidence duplicate detection, "+1 confirm & attach evidence", duplicate provenance factors, anti-brigading decoupling.
**Avoids:** Pitfall #4 (degrees vs meters & HNSW starvation), #5 (EN↔HI↔Hinglish cross-lingual recall + `embedding_model` lock), #7 (precision-first category hard-gate), #14 (decoupling `+1` from hazard severity).

### Phase 8: Evidence-to-Accountability Timeline
**Rationale:** Unifies outputs from Phases 3, 6, and 7 into CivicLens's centerpiece public accountability story before Moderator actions mutate stage transitions and merge/split history in Phase 9.
**Delivers:** Public/authenticated `/issues/[id]` ledger with filter chips (`All`, `Evidence`, `AI Decisions`, `Accountability`), side-by-side `Original HI/Hinglish` ↔ `Normalized EN` toggle, expandable AI provenance popovers, idempotent `"+1 Confirm / Follow"`, merged-issue redirect banner following `merged_into_issue_id`, resolution proof photo display, and resident `"Not Actually Fixed — Reopen"` flow.
**Addresses:** Transparent Evidence-to-Accountability Timeline, AI explainability, resolution proof & reopen loop, community endorsement.
**Avoids:** Pitfall #7 (append-only audit integrity), #15 (bilingual rendering), #19 (`Asia/Kolkata` formatting), #20 (EXIF-stripped public media & anonymized labels).

### Phase 9: Moderator Dashboard
**Rationale:** Completes the human-in-the-loop accountability loop by wiring RBAC-protected triage, reversible merge/unmerge/split transactions, and stage transitions onto the Phase 7 duplicate queue and Phase 8 timeline.
**Delivers:** `/moderator` workspace reusing Resident Dashboard visual design, filterable queue (`Needs Triage`, `Duplicate Review`, `Reopened`, `High Severity`, velocity/low-accuracy flags), side-by-side duplicate candidate comparison, transactional **Merge**, **Unmerge**, and **Subset Split** dialogs (`issue_merges` snapshot journal + optimistic `version` lock), verify/reject (mandatory reason), category/severity override (logs human override against AI), and lifecycle advancement with `status_notes` + resolution proof photo.
**Addresses:** Moderator Triage Dashboard, reversible merge/split controls, fake-closure prevention.
**Avoids:** Pitfall #7 (non-destructive reversible merge/split), #8 (server-side `moderators` group check returning `403` to residents + `forceRefresh: true`), #9 (nested queue/modal scroll lock), #14 (velocity spike flagging).

### Phase 10: Testing & Deployment
**Rationale:** Proves end-to-end correctness across both `local` and live `aws` modes, hardens production config, and prepares a repeatable hackathon demo state.
**Delivers:** `tsc --noEmit`, ESLint flat-config check, Vitest unit/contract parity suite (geo 100 m vs 1 km, EN↔HI duplicate precision/hard-negatives, merge→unmerge→split transactions, RBAC `403`, prompt-injection Zod validation), Playwright E2E across all 3 personas + scroll/reduced-motion checks, production Amplify Hosting deploy (`ALLOW_DEMO_FALLBACK=false`, tightened S3 CORS, `MinCapacity=0.5 ACU`, cleared `.next/cache`, `/api/health` all-green `aws-live`), `seed:reset` demo snapshot script, README, open-source license, cost breakdown notes, and <3-min demo script.
**Addresses:** End-to-end verification, deployment readiness, hackathon polish.
**Avoids:** Pitfall #1 (stale cache/env), #3 (cold DB during judging), #6 (local/AWS drift), #17 (wildcard CORS), #21 (mutated demo state).

### Phase Ordering Rationale

- **Dependency chain:** `Phase 1 (contracts/tokens)` → `Phase 3 (canonical graph + seed)` → `Phase 4 (dashboard ref)` → `Phase 5 (MapLibre)` → `Phase 6 (AI extraction & EN summary)` → `Phase 7 (dedup embeddings)` → `Phase 8 (timeline)` → `Phase 9 (merge/split/triage)` → `Phase 10 (E2E/deploy)`.
- **Early risk burn-down:** Running **Phase 2 (Amplify/AWS infra)** immediately after Phase 1 catches account-level Bedrock access, IAM Compute Role, Aurora PG minor version, and Amplify Hosting deploy quirks while there are zero blockers—and Phases 4–5 can run even in parallel using the `local` adapter if AWS provisioning waits on approvals.
- **Zero-rewrite guarantee:** Modeling `canonical_issues` vs immutable `reports`/`evidence_items`/`issue_timeline_events`/`issue_merges` in Phase 3 avoids a painful mid-project schema migration during Phases 7–9.

### Research Flags

Phases likely needing targeted research / live spikes during planning (`/gsd-plan-phase --research-phase <N>`):
- **Phase 2 (AWS Amplify Infrastructure):** Confirm live `ap-south-1` Aurora PostgreSQL minor version shipping `pgvector 0.8+`, exact `cohere.embed-multilingual-v3` & `amazon.nova-lite-v1:0` (or `apac.`/`in.` inference profile) enablement, Amplify Gen 2 `backend.storage.resources.bucket` IAM escape hatch for Transcribe output, and Hosting Compute Role Scoped-mode policy.
- **Phase 5 (Civic Intelligence Map):** Verify OpenFreeMap `positron` tile detail/latency across Delhi NCR (vs S3-hosted Protomaps `.pmtiles` fallback) and optional AWS Location Service trade-off for hackathon AWS bonus points.
- **Phase 6 (AI Reporting Assistant):** Empirical spike with real 5–15s Delhi NCR Hinglish audio clips across Chrome `webm` and Safari `mp4` to measure Transcribe `IdentifyMultipleLanguages` vs explicit `LanguageCode` accuracy and Bedrock `ConverseCommand` cold-start schema compilation latency.
- **Phase 7 (Duplicate Detection):** Calibrate hybrid weights (`geo`, `vector`, `category`, `temporal`) and `0.60`/`0.88` thresholds against a labeled EN/HI/Hinglish true-positive + hard-negative Delhi NCR evaluation fixture.

Phases with well-documented standard patterns (skip deep research):
- **Phase 1 (Architecture & Design System):** Verified npm versions, Lenis `1.3.32` + GSAP `3.15.1` single-RAF recipe, Tailwind v4 + shadcn `--base radix` fully documented in `STACK.md`.
- **Phase 3 (Auth & Database):** Schema, Drizzle customTypes, Cognito groups, and `runWithAmplifyServerContext` fully specified in `ARCHITECTURE.md`.
- **Phase 4 (Resident Dashboard):** Standard RSC + shadcn/ui + Recharts/table composition with `data-lenis-prevent`.
- **Phase 8 (Evidence Timeline):** Standard ledger rendering over Phase 3's finalized schema.
- **Phase 9 (Moderator Dashboard):** Merge/unmerge/split transaction steps explicitly specified in `ARCHITECTURE.md`.
- **Phase 10 (Testing & Deployment):** Standard Vitest/Playwright + Amplify Hosting `amplify.yml` checklist.

---

## Confidence Assessment

| Area | Confidence | Notes |
|------|------------|-------|
| **Stack** | **HIGH** | All npm versions, `peerDependencies`, `engines`, Lenis `1.3.32` internals, Next.js 16 `proxy.ts`, shadcn v4 `--base radix`, and MapLibre v6 breaking changes verified directly against live npm registry, `node_modules`, and Context7. Minor MEDIUM sub-area: account-level Bedrock model enablement. |
| **Features** | **HIGH** | Grounded in Open311 GeoReport v2, FixMyStreet, SeeClickFix/CivicPlus 311, Ushahidi, Swachhata-MoHUA/MCD 311/Green Delhi research, and official Transcribe/Bedrock/MapLibre docs. Hackathon rubric details are MEDIUM (verify directly on AWS Builder Center). |
| **Architecture** | **HIGH** | Ports-and-adapters boundary, Aurora Data API, Amplify Gen 2 Auth/Storage, append-only ledger + reversible `issue_merges`, and Lenis+GSAP single-RAF patterns verified against official docs. MEDIUM sub-areas: exact `ap-south-1` Aurora PG minor version and Transcribe `OutputBucketName` CDK grant. |
| **Pitfalls** | **MEDIUM-HIGH** | Core Amplify SSR, Aurora pause/Proxy, PostGIS degrees, pgvector starvation, Transcribe codec, and Lenis/Radix pitfalls verified via official docs & Context7. Live `ap-south-1` Bedrock quotas and Next.js `16.5.3` Amplify adapter edge cases require Phase 2 smoke-testing. |

**Overall confidence:** **MEDIUM-HIGH**

### Gaps to Address

- **Live `ap-south-1` Bedrock model & profile inventory:** Run `aws bedrock list-foundation-models` and `list-inference-profiles --region ap-south-1` in Phase 2 to confirm `cohere.embed-multilingual-v3` (vs `amazon.titan-embed-text-v2:0` fallback) and `amazon.nova-lite-v1:0` access + check first-time JSON-schema compilation cold-start latency (~90s warning in Bedrock docs).
- **Exact Aurora PG minor version in `ap-south-1`:** Run `aws rds describe-db-engine-versions --engine aurora-postgresql --region ap-south-1` in Phase 2 to confirm `postgis` + `pgvector >= 0.8.0` support and Data API availability.
- **Amplify Gen 2 S3 ↔ Transcribe IAM escape hatch:** Confirm exact `backend.storage.resources.bucket` IAM grant allowing Transcribe to write `transcribe/output/*` (and presigned PUT CORS for `localhost:3000` + deployed Amplify origins).
- **Empirical Hinglish ASR & dedup benchmark:** Collect 5–10 short (5–20s) real English/Hindi/Hinglish Delhi NCR test clips and ~20 labeled duplicate/hard-negative pairs to calibrate Transcribe mode selection and Phase 7 scoring thresholds.
- **Official AWS Amplify Your Ideas hackathon rules:** Confirm exact current submission deadline, live-URL requirements, cost write-up format, repo license, and demo video length on the official AWS Builder Center portal (current notes came from third-party summaries).
- **Demo basemap uptime guarantee:** Verify OpenFreeMap `positron` Delhi NCR street fidelity and latency; generate an optional Delhi NCR `.pmtiles` extract on S3 if third-party rate-limit/outage risk is unacceptable for judging.

---

## Sources

### Primary (HIGH confidence)
- **Workspace & Live npm Registry (2026-12-24):** `node_modules/lenis` (`1.3.32`), `node_modules/@gsap/react` (`2.1.2`), `npm view` peerDeps/engines for Next.js `16.5.3`, TypeScript `5.9.3`, Drizzle `0.45.4`, Amplify Gen 2, MapLibre `6.23.1`, shadcn `4.24.1`, AWS SDK v3 `3.1197.0`, Vitest `5.1.2`, Playwright `1.66.1`.
- **Context7 MCP:** `/aws-amplify/docs`, `/aws-amplify/amplify-backend`, `/websites/amplify_aws_nextjs`, `/vercel/next.js`, `/drizzle-team/drizzle-orm-docs`, `/shadcn-ui/ui`, `/visgl/react-map-gl`, `/darkroomengineering/lenis`, `/electric-sql/pglite`, `/websites/aws_amazon_awsjavascriptsdk_v3`.
- **Official Documentation:** AWS Amplify Hosting Next.js SSR (`>=15.5.15`, `16.2+` recommended, Node 24 SSR runtime, 30s/6 MB limits, Compute Role), Aurora Serverless v2 + RDS Data API, Bedrock Converse API / `InvokeModelCommand`, Transcribe Batch (`IdentifyMultipleLanguages`, `hi-IN`/`en-IN`, codec rules), MapLibre GL JS v6 / GeoJSON clustering / heatmap specs, OpenFreeMap, Open311 GeoReport v2, Ushahidi docs, PostGIS (`postgis.net`), `pgvector` 0.8 iterative scans.

### Secondary (MEDIUM confidence)
- AWS Bedrock `ap-south-1` model/profile availability (`amazon.nova-lite-v1:0`, `cohere.embed-multilingual-v3`, `amazon.titan-embed-text-v2:0`, cross-region inference profiles `apac.*`/`in.*`).
- Delhi NCR civic reporting ecosystem (Swachhata-MoHUA, MCD 311, Green Delhi 200m check, SeeClickFix/CivicPlus 311 duplicate & identity masking patterns, multi-agency jurisdictional overlap).
- AWS Amplify Your Ideas Hackathon format (third-party summaries — verify on official AWS Builder Center).

### Individual Research Artifacts
- [STACK.md](file:///Users/akarsh/Desktop/Project_2/.planning/research/STACK.md)
- [FEATURES.md](file:///Users/akarsh/Desktop/Project_2/.planning/research/FEATURES.md)
- [ARCHITECTURE.md](file:///Users/akarsh/Desktop/Project_2/.planning/research/ARCHITECTURE.md)
- [PITFALLS.md](file:///Users/akarsh/Desktop/Project_2/.planning/research/PITFALLS.md)

---
*Research completed: 2026-12-24*
*Ready for roadmap: yes*
