# Roadmap: CivicLens

## Overview

CivicLens delivers an AI-powered, multilingual (English + Hindi/Hinglish) civic intelligence web platform for Delhi NCR built for the **AWS Amplify Your Ideas** hackathon. The roadmap follows the 10-stage build order calibrated to `fine` granularity: locking design tokens, smooth-scroll foundations, and hexagonal Ports & Adapters in Phase 1; burning down live AWS/Amplify/Bedrock/Aurora risks immediately in Phase 2; establishing the non-destructive Evidence-to-Accountability graph, Cognito RBAC, and deterministic Delhi NCR seed in Phase 3; building the shared Resident Dashboard reference (Phase 4) and public MapLibre Intelligence Map + integrated Analyst drawer (Phase 5); layering multimodal AI reporting (Phase 6), hybrid-confidence duplicate convergence (Phase 7), unified Evidence Timeline (Phase 8), and reversible Moderator triage (Phase 9); and closing with parity tests, production Amplify deployment, and hackathon submission artifacts (Phase 10).

## Phases

**Phase Numbering:**

- Integer phases (1–10): Planned v1 milestone work
- Decimal phases (e.g., 2.1): Urgent insertions if needed (marked with INSERTED)

- [x] **Phase 1: Project Architecture and Design System** - Scaffold Next.js 16, CivicLens OKLCH design tokens, `Noto Sans Devanagari`, single-RAF Lenis/GSAP smooth scrolling, native nested scroll guards, EN/हिं UI toggle, public showcase landing page, and Ports & Adapters seam. (completed 2026-12-24)
- [x] **Phase 2: AWS Amplify Infrastructure** - Provision Amplify Gen 2 Auth/Storage/Functions, Hosting SSR config, Aurora PostgreSQL Serverless v2 (`postgis` + `pgvector`) with RDS Data API, and live `/api/health` smoke checks in `ap-south-1`. (completed 2026-12-24)
- [x] **Phase 3: Authentication and Database** - Implement Cognito RBAC + local demo personas, `"Hide Name Publicly"` privacy masking, non-destructive Evidence Graph PostgreSQL schema, deterministic Delhi NCR seed dataset, and PII-stripped public DTOs. (completed 2026-12-24)
- [x] **Phase 4: Resident Dashboard** - Build `/dashboard` as the primary authenticated visual reference with live KPI cards, civic impact summary, native-scroll tracking tables, recent evidence activity feed, and quick reporting navigation. (completed 2026-12-24)
- [x] **Phase 5: Civic Intelligence Map** - Build the public read-only MapLibre GL JS Delhi NCR map with native clustering, filters, Delhi NCR Jurisdiction Routing Hints, and the integrated Civic Analyst Analytics Drawer. (completed 2026-12-25)
- [x] **Phase 6: AI Reporting Assistant** - Build the mobile-first `/report` multimodal capture flow with direct-to-S3 uploads, async Lambda orchestration, Amazon Transcribe Batch (`en-IN`/`hi-IN`), Bedrock `ConverseCommand` pre-fill, and persisted AI provenance. (completed 2026-12-25)
- [x] **Phase 7: Duplicate Detection** - Implement GiST spatial CTE + `vector(1024)` cosine duplicate scoring (with local parity), 3-band confidence routing, resident `"+1 Confirm & Attach My Evidence"` prompt, and automatic canonical metric rollups. (completed 2026-12-25)
- [x] **Phase 8: Evidence Timeline** - Build `/issues/[id]` unifying chronological evidence, AI decisions, multilingual Original HI↔EN toggles, `"Why?"` provenance popovers, idempotent `"+1 Confirm / Follow"`, resolution proof, and resident reopen flow. (completed 2026-12-25)
- [x] **Phase 9: Moderator Dashboard** - Build role-gated `/moderator` triage queue, side-by-side duplicate review, transactional reversible Merge/Unmerge/Split controls, AI overrides, lifecycle stage advancement, and advisory closing-photo verification. (completed 2026-12-25)
- [x] **Phase 10: Testing and Deployment** - Pass strict TypeScript, ESLint, unit, adapter contract parity, and Playwright E2E checks; deploy production Amplify Hosting (`ALLOW_DEMO_FALLBACK=false`) with `seed:reset` hygiene and hackathon submission package. (completed 2026-12-25)

## Phase Details

### Phase 1: Project Architecture and Design System

**Goal:** Establish the Next.js 16 foundation, CivicLens design system, smooth-scroll and nested-scroll guarantees, bilingual microcopy toggle, public showcase landing shell, and strict Ports & Adapters seam so UI work stays decoupled from live AWS SDK calls.
**Mode:** mvp
**Depends on:** Nothing (first phase)
**Requirements:** FND-01, FND-02, FND-03, FND-04, FND-05, FND-06
**Success Criteria** (what must be TRUE):

  1. App runs on Next.js 16 (`16.5.3` App Router), React 19, TypeScript (`^5.9.3`), Tailwind CSS v4, and `shadcn/ui` (`--base radix`) displaying CivicLens tokens (clean white surfaces, deep navy typography, blue primary CTAs, mint-green secondary surfaces, orange accents, rounded cards, editorial heading font + `Noto Sans Devanagari` with unclipped Hindi matras).
  2. Global `SmoothScrollProvider` delivers smooth Lenis scrolling synchronized with GSAP via a single `gsap.ticker` RAF loop (`autoRaf: false`), handles React Strict Mode cleanly, and respects `prefers-reduced-motion`.
  3. Users can scroll natively inside bounded tables, dropdowns, modals, drawers, dashboard panels, and map containers via `data-lenis-prevent` and ref-counted modal scroll locking while sticky headers stay intact (`overflow: clip`).
  4. Unauthenticated visitors can browse the public showcase landing page with subtle GSAP motion, live computed duplicate noise-reduction impact stats, and direct navigation to the read-only Civic Intelligence Map and canonical issue timelines.
  5. Users can toggle core UI microcopy between English (`EN`) and Hindi (`हिन्दी`) across navigation, landing hero, report labels, categories, and status badges, while all data, storage, auth, and AI operations route strictly through Zod-validated Ports & Adapters governed by `DATA_SOURCE`, `AI_MODE`, `STORAGE_MODE`, and `AUTH_MODE` env flags.

**Plans:** 4/4 plans complete
**UI hint**: yes

### Phase 2: AWS Amplify Infrastructure

**Goal:** Provision and smoke-test live AWS Amplify Gen 2, Aurora PostgreSQL Serverless v2, S3, Transcribe, and Bedrock infrastructure in `ap-south-1` early so cloud permissions, runtime limits, and model access risks are retired before feature integration.
**Mode:** mvp
**Depends on:** Phase 1
**Requirements:** INFRA-01, INFRA-02, INFRA-03, INFRA-04
**Success Criteria** (what must be TRUE):

  1. Amplify Gen 2 backend definitions provision Cognito Auth (`residents`, `moderators`, `analysts` groups), a scoped S3 evidence bucket separating `evidence/raw/{entity_id}/*` from `evidence/public/*` with CORS, and Node 22 `defineFunction` Lambdas with least-privilege IAM policies.
  2. Amplify Hosting SSR build config (`amplify.yml` pinning Node 24, `npm ci`, targeted `.env.production` piping) deploys cleanly with documented Compute Role and secret boundaries and zero secrets stored in plain env maps.
  3. Aurora PostgreSQL Serverless v2 with RDS Data API is reachable in `ap-south-1` with verified `postgis` and `pgvector` extensions and demo-safe minimum capacity (`0.5 ACU` during live demos) preventing auto-pause hangs.
  4. Calling `/api/health` confirms active adapter modes and passes live smoke checks for S3 presigned PUT uploads, same-region Amazon Transcribe access, and active Bedrock `ConverseCommand` + embedding model/inference profile IDs.

**Plans:** 3/3 plans complete

*Research flag:* Live spike required during `/gsd-plan-phase 2` — verify `ap-south-1` Aurora PG minor version shipping `pgvector 0.8+`, exact `cohere.embed-multilingual-v3` (vs `amazon.titan-embed-text-v2:0`) and `amazon.nova-lite-v1:0` inference profile access, `backend.storage.resources.bucket` IAM escape hatch for Transcribe output, and Hosting Compute Role Scoped-mode policy.

### Phase 3: Authentication and Database

**Goal:** Deliver role-based authentication (Cognito + local demo personas), privacy masking, the immutable Evidence-to-Accountability PostgreSQL schema, PII-stripped public DTOs, and a single deterministic Delhi NCR seed shared across PostgreSQL and local adapters.
**Mode:** mvp
**Depends on:** Phase 1 (Phase 2 for live AWS Cognito/Aurora bindings; local fallback adapter unblocked immediately)
**Requirements:** AUTH-01, AUTH-02, AUTH-03, AUTH-04, DATA-01, DATA-02, DATA-03
**Success Criteria** (what must be TRUE):

  1. Users can sign up, sign in, stay signed in across page refreshes, and sign out via Cognito email/password (`residents`, `moderators`, `analysts` groups), and evaluators can sign in using clearly badged seeded persona accounts when `AUTH_MODE=local`.
  2. Public visitors can read the landing page, map data, and canonical issue timelines without signing in using strictly PII-stripped DTOs filtered to `visibility='public'` timeline events only, while every write and moderator action enforces authoritative server-side session + group RBAC (failing closed in production unless `ALLOW_DEMO_FALLBACK=true`; `src/proxy.ts` redirects only).
  3. Authenticated residents can toggle `"Hide Name Publicly"` per report or profile so their private `userId` stays linked for accountability while public timelines show `"Verified Resident"`.
  4. PostgreSQL migrations create the non-destructive Evidence Graph (`user_profiles`, `canonical_issues`, `reports`, `evidence_items`, `duplicate_candidates`, `issue_timeline_events`, `issue_merges`, `ai_inferences`) with `geography(Point, 4326)` + GiST index (meter-accurate), `vector(1024)` + HNSW + `embedding_model` guard, Open311 macro status (`open`/`closed`), and `UNIQUE(user_id, canonical_issue_id)` confirmations.
  5. Both PostgreSQL and local fallback adapters hydrate identically from the deterministic Delhi NCR seed dataset (18–25 canonical issues, 45–60+ evidence items across Connaught Place, Lajpat Nagar, Rohini, Dwarka, Sector 62 Noida, and Gurugram; EN/HI/Hinglish reports; 1 merged cluster, 1 pending borderline duplicate, and 1 reopened fake-closure story).

**Plans:** 4/4 plans complete
**UI hint**: yes

### Phase 4: Resident Dashboard

**Goal:** Deliver the authenticated Resident Dashboard establishing the shared CivicLens visual design language, KPI rollups, native-scroll tracking tables, and quick access to report submission and canonical Evidence Timelines.
**Mode:** mvp
**Depends on:** Phase 1, Phase 3
**Requirements:** RES-01, RES-02, RES-03, RES-04
**Success Criteria** (what must be TRUE):

  1. Authenticated resident lands on `/dashboard` showcasing the shared CivicLens authenticated visual reference (clean white cards, deep navy editorial typography, blue primary CTAs, mint-green secondary surfaces, orange accents, rounded cards, IST timestamps).
  2. Resident sees live summary KPI cards (Submitted, Linked/Confirmed, In Progress, Resolved) and a quiet civic impact summary computed directly from repository data.
  3. Resident can search, filter, and sort `My Reports` and `Followed / Confirmed Issues` tables inside bounded native-scroll containers with intentional loading, empty, and error states.
  4. Resident can inspect a recent evidence activity feed, launch the `"Report Issue"` flow via a quick CTA, and navigate directly to any canonical Evidence Timeline.

**Plans:** 2/2 plans complete
**UI hint**: yes

### Phase 5: Civic Intelligence Map

**Goal:** Deliver the public read-only MapLibre GL JS Civic Intelligence Map for Delhi NCR with clustering, filtering, advisory Jurisdiction Routing Hints, and an integrated Civic Analyst Analytics Drawer.
**Mode:** mvp
**Depends on:** Phase 1, Phase 3, Phase 4
**Requirements:** MAP-01, MAP-02, MAP-03, MAP-04, MAP-05
**Success Criteria** (what must be TRUE):

  1. Visitors can pan and zoom an interactive MapLibre GL JS map centered on Delhi NCR (dynamic `ssr: false` client wrapper, `map.remove()` cleanup, OpenFreeMap `positron` tiles ready for optional S3 `.pmtiles`, Lenis paused on map canvas).
  2. Users can expand dense issue clusters via native GeoJSON clustering (`clusterProperties` severity/category rollups) and fly to Delhi NCR neighborhoods or wards via locality search.
  3. Users can filter issues by category, severity, status, and Delhi NCR jurisdiction, and click any pin to open a preview card linking to its full Evidence Timeline.
  4. Every issue preview displays an advisory Delhi NCR Jurisdiction Routing Hint badge (MCD, PWD, DJB, NDMC, DDA, Noida Authority, or GMDA) alongside its target SLA window.
  5. Civic Analysts and visitors can toggle the integrated Analytics Drawer to inspect a severity-weighted heatmap layer, SLA aging buckets (`<24h`, `1–3d`, `3–7d`, `>7d`), category/agency breakdowns, click-to-fly-to hotspot clusters, and the live Duplicate Consolidation / Noise-Reduction KPI.

**Plans:** 3/3 plans complete
**UI hint**: yes

*Research flag:* Verify OpenFreeMap `positron` Delhi NCR street detail/latency (vs optional S3-hosted Protomaps `.pmtiles` fallback) and any AWS Location Service trade-off for hackathon scoring during `/gsd-plan-phase 5`.

### Phase 6: AI Reporting Assistant

**Goal:** Enable authenticated residents to submit photo, voice, and text reports in English, Hindi, or Hinglish with direct-to-S3 media upload, async Transcribe + Bedrock extraction, editable pre-fill, and auditable AI provenance.
**Mode:** mvp
**Depends on:** Phase 1, Phase 3, Phase 4, Phase 5 (Phase 2 for live S3, Transcribe, and Bedrock execution; mock adapter unblocked locally)
**Requirements:** AI-01, AI-02, AI-03, AI-04, AI-05
**Success Criteria** (what must be TRUE):

  1. Authenticated resident can complete the guided, mobile-first `/report` flow with a client-compressed, EXIF-stripped JPEG/PNG/WebP photo, EN/HI/Hinglish text, voice recording (`MediaRecorder` handling Chrome WebM + iOS Safari MP4 with file upload fallback), Delhi NCR MapLibre pin drop/GPS, and the `"Hide Name Publicly"` toggle.
  2. Media uploads route directly to S3 via presigned PUT URLs (or local adapter storage) and trigger asynchronous Lambda processing, staying safely within Amplify SSR payload (6 MB) and timeout (30s) limits.
  3. Voice submissions transcribe via Amazon Transcribe Batch (`hi-IN` / `en-IN` with `IdentifyMultipleLanguages` and an explicit `Auto / Hindi / English` selector for short `<30s` clips, omitting incompatible PII redaction or custom LM flags) and present an editable transcript before final submission.
  4. Bedrock `ConverseCommand` (forced strict tool schema, XML-delimited user input, Zod output validation) classifies photo, transcript, and text into editable pre-filled fields: category, subcategory, severity (1–5), urgency rationale, `normalizedTitleEn`, `normalizedSummaryEn`, original language, landmark hints, suggested agency, actionability flag, and vision-text consistency hint.
  5. Every AI inference persists structured provenance (`modelId`, `promptVersion`, mode `live_aws | demo_fallback`, confidence %, contributing factors, human override actor) in `ai_inferences` and renders crisp provenance badges with expandable `"Why?"` details.

**Plans:** 4/4 plans complete
**UI hint**: yes

*Research flag:* Empirical spike during `/gsd-plan-phase 6` — test 5–15s real Delhi NCR Hinglish audio clips across Chrome WebM and Safari MP4 to compare `IdentifyMultipleLanguages` vs explicit `LanguageCode`, and measure Bedrock `ConverseCommand` strict-schema cold-start latency.

### Phase 7: Duplicate Detection

**Goal:** Converge incoming resident reports into canonical civic issues using spatial + multilingual embedding similarity, 3-band confidence routing, resident confirmation prompts, and automatic corroboration metric rollups.
**Mode:** mvp
**Depends on:** Phase 3, Phase 6
**Requirements:** DEDUP-01, DEDUP-02, DEDUP-03, DEDUP-04
**Success Criteria** (what must be TRUE):

  1. Duplicate candidate search executes a category-tuned `geography(Point, 4326)` spatial CTE pre-filter plus exact cosine similarity over 1024-dim embeddings (`cohere.embed-multilingual-v3` via `InvokeModelCommand` primary, `amazon.titan-embed-text-v2:0` fallback, `embedding_model` guard) computed from normalized EN summaries, with equivalent Haversine + cosine matching in local fallback mode.
  2. Candidate scores route deterministically across 3 confidence bands: High (`>=0.88`, same-category tight radius) auto-links with a reversible audit event; Medium (`0.60–0.87`) prompts the resident; Low (`<0.60`) creates a new canonical issue while surfacing borderline pairs to the Moderator queue.
  3. On a medium-confidence match during submission, the resident sees the top 1–3 nearby canonical issues (photo, distance in meters, status, match factors) and can choose `"+1 Confirm & Attach My Evidence"` or `"Submit as Separate Issue"`.
  4. Linking, confirming, merging, or splitting evidence automatically recomputes canonical metrics (`evidenceCount`, `confirmCount`, `uniqueReporters`, `corroborationScore`, `priorityIndex`).

**Plans:** 4/4 plans complete
**UI hint**: yes

*Research flag:* Calibrate hybrid scoring weights (`geo`, `vector`, `category`, `temporal`) and `0.60` / `0.88` thresholds against a labeled EN/HI/Hinglish Delhi NCR true-positive + hard-negative evaluation fixture during `/gsd-plan-phase 7`.

### Phase 8: Evidence Timeline

**Goal:** Deliver the unified public/authenticated Evidence-to-Accountability Timeline for every canonical issue with multilingual Original HI↔EN views, AI explainability, idempotent community confirmations, resolution proof, and resident reopen flow.
**Mode:** mvp
**Depends on:** Phase 3, Phase 6, Phase 7
**Requirements:** TIME-01, TIME-02, TIME-03, TIME-04
**Success Criteria** (what must be TRUE):

  1. Users can inspect a chronological Evidence-to-Accountability Timeline per canonical issue combining resident evidence submissions, AI classification/deduplication nodes, confirmations, and moderator/agency stage transitions, filterable by `All`, `Evidence`, `AI Decisions`, and `Accountability Actions`.
  2. Multilingual voice and text evidence cards offer a side-by-side `"Original HI/Hinglish"` vs `"Normalized EN"` toggle and an expandable `"Why?"` AI provenance popover.
  3. Authenticated residents can trigger an idempotent `"+1 Confirm / Follow"` action on a canonical issue view while keeping `evidenceCount` distinct from `confirmCount`.
  4. Resolved issues display moderator resolution notes and proof photos, and authors or confirmers can submit `"Not Actually Fixed — Reopen"` with a note and optional photo to return the issue to Moderator triage.

**Plans:** 4/4 plans complete
**UI hint**: yes

### Phase 9: Moderator Dashboard

**Goal:** Equip community moderators with a role-gated triage workspace built in the Resident Dashboard visual language supporting transactional, reversible Merge/Unmerge/Split operations, AI overrides, lifecycle stage updates, and advisory resolution-photo checks.
**Mode:** mvp
**Depends on:** Phase 3, Phase 4, Phase 7, Phase 8
**Requirements:** MOD-01, MOD-02, MOD-03, MOD-04
**Success Criteria** (what must be TRUE):

  1. Authenticated moderator accesses role-gated `/moderator` (resident requests rejected server-side) styled in the Resident Dashboard visual language with a unified triage queue (`Needs Verification`, `Duplicate Review`, `Reopened`, `High Severity`).
  2. Moderator can inspect duplicate candidates side-by-side and execute transactional, reversible **Merge**, **Unmerge**, and **Split** actions backed by `issue_merges` pre-mutation snapshots, optimistic locking (`version`), conflict checks, and paired compensating timeline events without deleting evidence.
  3. Moderator can verify or reject reports (with mandatory reason), override AI category or severity (logged as human override against `ai_inferences`), and advance canonical issue stages with Open311-compatible `status_notes` and optional resolution proof photos.
  4. Attaching a closing resolution photo triggers an advisory Bedrock multimodal before/after comparison against issue evidence that flags blank, recycled, or mismatched images without auto-rejecting.

**Plans:** 4/4 plans complete
**UI hint**: yes

### Phase 10: Testing and Deployment

**Goal:** Verify end-to-end correctness across `local` and live `aws` modes, harden production AWS Amplify Hosting deployment with repeatable demo hygiene, and package hackathon submission artifacts.
**Mode:** mvp
**Depends on:** Phase 1, Phase 2, Phase 3, Phase 4, Phase 5, Phase 6, Phase 7, Phase 8, Phase 9
**Requirements:** TEST-01, TEST-02, DEP-01, DEP-02
**Success Criteria** (what must be TRUE):

  1. Repository passes strict `tsc --noEmit`, ESLint flat-config checks, and automated unit tests covering geo/cosine duplicate scoring, 3-band routing, merge/unmerge/split reversibility, Open311 status mapping, and Zod DTO validation.
  2. Adapter contract parity tests confirm consistent behavior across `local` and `aws` repositories, and Playwright E2E smoke tests pass for public map/timeline, Resident submit/confirm/reopen, Moderator merge/split/resolve, Analyst drawer, nested native scroll, and `prefers-reduced-motion`.
  3. Production Next.js build succeeds and CivicLens deploys cleanly to AWS Amplify Hosting with `ALLOW_DEMO_FALLBACK=false`, a `seed:reset` demo hygiene script, and live green smoke verification of Auth, S3, Transcribe, Bedrock, and Aurora PostgreSQL.
  4. Hackathon submission package includes a clear README, open-source license, AWS architecture & cost breakdown notes, and a reproducible `<3`-minute end-to-end demo script.

**Plans:** 4/4 plans complete

## Progress

**Execution Order:**
Phases execute in numeric order: 1 → 2 → 3 → 4 → 5 → 6 → 7 → 8 → 9 → 10
*(Phases 4–5 can optionally run against the `local` fallback adapter in parallel with Phase 2 AWS provisioning if cloud approvals wait.)*

| Phase | Plans Complete | Status | Completed |
|-------|----------------|--------|-----------|
| 1. Project Architecture and Design System | 4/4 | Complete    | 2026-12-24 |
| 2. AWS Amplify Infrastructure | 3/3 | Complete   | 2026-12-24 |
| 3. Authentication and Database | 4/4 | Complete    | 2026-12-24 |
| 4. Resident Dashboard | 2/2 | Complete   | 2026-12-24 |
| 5. Civic Intelligence Map | 3/3 | Complete   | 2026-12-25 |
| 6. AI Reporting Assistant | 4/4 | Complete | 2026-12-25 |
| 7. Duplicate Detection | 4/4 | Complete | 2026-12-25 |
| 8. Evidence Timeline | 4/4 | Complete | 2026-12-25 |
| 9. Moderator Dashboard | 4/4 | Complete | 2026-12-25 |
| 10. Testing and Deployment | 4/4 | Complete | 2026-12-25 |

---
*Roadmap created: 2026-12-24*
*Granularity: fine | Project Mode: mvp | Coverage: 47/47 v1 requirements mapped*
