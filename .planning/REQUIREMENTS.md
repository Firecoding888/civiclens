# Requirements: CivicLens

**Defined:** 2026-12-24
**Core Value:** Multiple resident reports converge into one verified, trackable canonical civic issue with a transparent Evidence-to-Accountability timeline—never lost as isolated duplicates.

## v1 Requirements

Requirements for the AWS Amplify Your Ideas hackathon release (Delhi NCR, English + Hindi). Each maps to exactly one roadmap phase.

### Foundation & Design System

- [x] **FND-01**: Project is scaffolded on Next.js 16 (`16.5.3` App Router), React 19, TypeScript (`^5.9.3`), Tailwind CSS v4, and `shadcn/ui` (`--base radix`), implementing CivicLens design tokens (clean white surfaces, deep navy typography, blue primary actions, mint-green secondary surfaces, orange accent actions, rounded cards, editorial heading font + `Noto Sans Devanagari` for Hindi legibility).
- [x] **FND-02**: Global `SmoothScrollProvider` wraps the app using `lenis/react` and `lenis/dist/lenis.css` (`duration: ~1.1`, `wheelMultiplier: ~0.9`, single RAF via `gsap.ticker` with `autoRaf: false` and `ScrollTrigger.update`), handles React Strict Mode cleanly, and respects `prefers-reduced-motion`.
- [x] **FND-03**: Native scrolling is preserved inside nested scrollable areas (tables, dropdowns, modals, drawers, dashboard panels, and MapLibre canvas) via explicit `data-lenis-prevent`, ref-counted modal scroll locking, and `overflow: clip` for sticky headers.
- [x] **FND-04**: User can browse a public showcase landing page featuring subtle GSAP animations, live computed duplicate noise-reduction impact stats, and direct navigation to the read-only Civic Intelligence Map and issue timelines.
- [x] **FND-05**: User can toggle core UI microcopy between English (`EN`) and Hindi (`हिन्दी`) across navigation, landing hero, report submission labels, categories, and status badges.
- [x] **FND-06**: Codebase isolates all data, storage, auth, and AI operations behind typed Ports & Adapters (`IssueRepository`, `ReportRepository`, `ModerationRepository`, `AiPipelinePort`, `StoragePort`, `AuthPort`) with Zod contracts controlled by `DATA_SOURCE`, `AI_MODE`, `STORAGE_MODE`, and `AUTH_MODE` env flags.

### AWS Amplify Infrastructure

- [ ] **INFRA-01**: Repository includes Amplify Gen 2 backend definitions provisioning Cognito Auth (`residents`, `moderators`, `analysts` groups), a scoped S3 evidence bucket (separating `evidence/raw/{entity_id}/*` from `evidence/public/*` with CORS), and Node 22 `defineFunction` Lambdas with least-privilege IAM policies.
- [ ] **INFRA-02**: Amplify Hosting SSR configuration (`amplify.yml` pinning Node 24, `npm ci`, targeted `.env.production` piping) documents Compute Role / secret boundaries without storing secrets in plain env maps.
- [ ] **INFRA-03**: Aurora PostgreSQL Serverless v2 with RDS Data API is provisioned with `postgis` and `pgvector` extensions verified in target region (`ap-south-1`), configured with demo-safe minimum capacity (`0.5 ACU` during live demos) to prevent auto-pause hangs.
- [ ] **INFRA-04**: Live AWS smoke checks confirm S3 presigned PUT uploads, same-region Amazon Transcribe access, and active Bedrock model/inference profile IDs (`ConverseCommand` + embedding model), surfaced alongside active adapter modes via `/api/health`.

### Authentication & Privacy

- [x] **AUTH-01**: User can sign up, sign in, stay signed in across refreshes, and sign out using AWS Cognito email/password authentication with `residents`, `moderators`, and `analysts` role groups.
- [x] **AUTH-02**: Public visitors can read the landing page, Civic Intelligence Map, and canonical issue timelines without signing in, while every write and moderator action enforces authoritative server-side session + group RBAC (`src/proxy.ts` performs UX redirects only) and fails closed in production unless `ALLOW_DEMO_FALLBACK=true`.
- [x] **AUTH-03**: Developers and local demo evaluators can sign in via clearly badged seeded persona accounts (`resident`, `moderator`, `analyst`) when `AUTH_MODE=local`.
- [x] **AUTH-04**: Authenticated residents can toggle `"Hide Name Publicly"` per report/profile so their private `userId` remains linked for accountability and spam control while public timelines display `"Verified Resident"`.

### Database & Seed Data

- [x] **DATA-01**: PostgreSQL schema implements the non-destructive Evidence Graph (`user_profiles`, `canonical_issues`, `reports`, `evidence_items`, `duplicate_candidates`, `issue_timeline_events`, `issue_merges`, `ai_inferences`) with `geography(Point, 4326)` + GiST index, `vector(1024)` + HNSW + `embedding_model` guard, Open311 macro status (`open`/`closed`), and `UNIQUE(user_id, canonical_issue_id)` confirmations.
- [x] **DATA-02**: Shared deterministic Delhi NCR seed dataset (18–25 canonical issues, 45–60+ evidence items across Connaught Place, Lajpat Nagar, Rohini, Dwarka, Sector 62 Noida, and Gurugram; EN/HI/Hinglish reports; 1 merged cluster, 1 pending borderline duplicate, 1 reopened fake-closure story) hydrates identically in both PostgreSQL and the local fallback adapter.
- [x] **DATA-03**: All unauthenticated endpoints return strictly PII-stripped DTOs and filter `issue_timeline_events` to `visibility='public'` records only.

### Resident Dashboard

- [x] **RES-01**: Authenticated Resident Dashboard establishes the shared visual design reference for all authenticated screens (clean white cards, deep navy editorial typography, blue primary CTAs, mint-green secondary surfaces, orange accents, rounded cards, IST timestamps).
- [x] **RES-02**: Resident can view live summary KPI cards (Submitted, Linked/Confirmed, In Progress, Resolved) and a quiet civic impact summary computed from repository data.
- [x] **RES-03**: Resident can search, filter, and sort `My Reports` and `Followed / Confirmed Issues` tables inside bounded native-scroll containers with intentional loading, empty, and error states.
- [x] **RES-04**: Resident can inspect a recent evidence activity feed, launch the `"Report Issue"` flow via a quick CTA, and navigate directly to any canonical Evidence Timeline.

### Civic Intelligence Map & Analyst Drawer

- [x] **MAP-01**: User can explore an interactive MapLibre GL JS map centered on Delhi NCR (loaded via dynamic `ssr: false` client wrapper with proper `map.remove()` cleanup and free OpenFreeMap `positron` tiles, ready for optional S3 `.pmtiles` hosting).
- [x] **MAP-02**: User can navigate dense issue markers via native GeoJSON clustering (`clusterProperties` severity/category rollups), zoom-to-expand interactions, and fly-to Delhi NCR neighborhood/ward search.
- [x] **MAP-03**: User can filter map issues by category, severity, status, and Delhi NCR jurisdiction, and click any issue pin to preview a summary card linking to its full Evidence Timeline.
- [x] **MAP-04**: Each issue displays an advisory Delhi NCR Jurisdiction Routing Hint badge (MCD, PWD, DJB, NDMC, DDA, Noida Authority, or GMDA) with its target SLA window.
- [x] **MAP-05**: Civic Analysts and visitors can open an integrated Analytics Drawer on the map containing a severity-weighted heatmap toggle, SLA aging buckets (`<24h`, `1–3d`, `3–7d`, `>7d`), category/agency breakdowns, top hotspot clusters (click-to-fly-to), and the live Duplicate Consolidation / Noise-Reduction KPI.

### AI Reporting Assistant

- [x] **AI-01**: Authenticated resident can submit a civic report using a guided, mobile-first flow combining Photo (client-compressed, EXIF-stripped JPEG/PNG/WebP), Text (EN/HI/Hinglish), Voice (`MediaRecorder` handling Chrome WebM + iOS Safari MP4 with file upload fallback), Delhi NCR MapLibre pin drop/GPS, and the `"Hide Name Publicly"` toggle.
- [x] **AI-02**: Media uploads route directly to S3 via presigned PUT URLs (or local adapter storage) and trigger asynchronous Lambda processing to stay within Amplify SSR payload (6 MB) and timeout (30s) limits.
- [x] **AI-03**: Voice submissions transcribe via Amazon Transcribe Batch (`hi-IN` / `en-IN` with `IdentifyMultipleLanguages` and an explicit `Auto / Hindi / English` selector for short <30s clips, without incompatible PII redaction or custom LM flags), surfacing an editable transcript before final submission.
- [x] **AI-04**: Amazon Bedrock `ConverseCommand` (forced strict tool schema, XML-delimited user input, Zod output validation) classifies photo + transcript + text into category, subcategory, severity (1–5), urgency rationale, `normalizedTitleEn`, `normalizedSummaryEn`, original language, landmark hints, suggested agency, actionability flag, and vision-text consistency hint—presented as an editable pre-fill step.
- [x] **AI-05**: Every AI inference persists structured provenance (`modelId`, `promptVersion`, mode `live_aws | demo_fallback`, confidence %, contributing factors, human override actor) in `ai_inferences` and renders crisp provenance badges with expandable `"Why?"` details.

### Hybrid-Confidence Duplicate Detection

- [x] **DEDUP-01**: Duplicate candidate search runs a spatial CTE pre-filter (`geography(Point, 4326)` category-tuned meter radius) plus exact cosine similarity over 1024-dim embeddings (`cohere.embed-multilingual-v3` via `InvokeModelCommand` primary, `amazon.titan-embed-text-v2:0` fallback, `embedding_model` guard) generated from the normalized EN summary; local fallback executes equivalent Haversine + cosine matching.
- [x] **DEDUP-02**: Matching scores route through 3 confidence bands: High (`>=0.88`, same-category tight radius) auto-links with a reversible audit event; Medium (`0.60–0.87`) prompts the resident; Low (`<0.60`) creates a new canonical issue while surfacing borderline pairs to the Moderator queue.
- [x] **DEDUP-03**: During submission of a medium-confidence match, resident sees top 1–3 nearby canonical issues (photo, distance in meters, status, match factors) and can choose `"+1 Confirm & Attach My Evidence"` or `"Submit as Separate Issue"`.
- [x] **DEDUP-04**: Linking, confirming, merging, or splitting evidence automatically recomputes canonical metrics (`evidenceCount`, `confirmCount`, `uniqueReporters`, `corroborationScore`, `priorityIndex`).

### Evidence-to-Accountability Timeline

- [x] **TIME-01**: User can inspect a unified chronological Evidence-to-Accountability Timeline per canonical issue combining resident evidence submissions, AI classification/deduplication nodes, confirmations, and moderator/agency stage transitions, filterable by `All`, `Evidence`, `AI Decisions`, and `Accountability Actions`.
- [x] **TIME-02**: Multilingual voice and text evidence cards provide a side-by-side `"Original HI/Hinglish"` vs `"Normalized EN"` toggle and an expandable `"Why?"` AI provenance popover.
- [x] **TIME-03**: Authenticated resident can click an idempotent `"+1 Confirm / Follow"` action on a canonical issue view, keeping `evidenceCount` distinct from `confirmCount`.
- [x] **TIME-04**: Resolved issues display moderator resolution notes and proof photos, and authors/confirmers can trigger `"Not Actually Fixed — Reopen"` with a note and optional photo to return the issue to Moderator triage.

### Moderator Dashboard

- [x] **MOD-01**: Authenticated moderator accesses a role-gated Moderator Dashboard built in the Resident Dashboard visual language with a unified triage queue (`Needs Verification`, `Duplicate Review`, `Reopened`, `High Severity`).
- [x] **MOD-02**: Moderator can inspect duplicate candidates side-by-side and execute transactional, reversible **Merge**, **Unmerge**, and **Split** actions backed by pre-mutation snapshots (`issue_merges`), optimistic locking (`version`), conflict checks, and paired compensating timeline events without deleting evidence.
- [x] **MOD-03**: Moderator can verify or reject reports (with mandatory reason), override AI category/severity (logged as human override against `ai_inferences`), and advance canonical issue stages with Open311-compatible `status_notes` and optional resolution proof photo.
- [x] **MOD-04**: When a moderator attaches a resolution closing photo, an advisory Bedrock multimodal before/after check compares it against issue evidence and flags blank, recycled, or mismatched images without auto-rejecting.

### Testing & Deployment

- [x] **TEST-01**: Project passes strict TypeScript checks (`tsc --noEmit`), ESLint, and automated unit tests covering geo/cosine duplicate scoring, 3-band routing, merge/unmerge/split reversibility, Open311 status mapping, and Zod DTO validation.
- [x] **TEST-02**: Adapter contract parity suite confirms consistent behavior across `local` and `aws` repositories, and Playwright E2E smoke tests cover public map/timeline, Resident submit/confirm/reopen, Moderator merge/split/resolve, Analyst drawer, nested native scroll, and `prefers-reduced-motion`.
- [x] **DEP-01**: Production Next.js build succeeds and CivicLens deploys cleanly to AWS Amplify Hosting with `ALLOW_DEMO_FALLBACK=false`, a `seed:reset` demo hygiene script, and live smoke verification of Auth, S3, Transcribe, Bedrock, and Aurora PostgreSQL.
- [x] **DEP-02**: Hackathon submission package includes README, open-source license, AWS architecture & cost breakdown notes, and a reproducible <3-minute end-to-end demo script.

## v2 Requirements

Deferred to post-hackathon releases. Tracked but not in the current roadmap.

### Notifications & Interoperability

- **NOTF-01**: Users receive email/push/WhatsApp alerts (via Amazon SNS/SES) when confirmed or followed canonical issues change status or reopen.
- **OPEN-01**: Read-only Open311 GeoReport v2 API export (`GET /open311/v2/requests.json` & `services.json`) for journalists, NGOs, and civic portals.
- **EXP-01**: CSV and GeoJSON slice export directly from the Civic Analyst Analytics Drawer.

### Field Capture & Offline Resilience

- **OFF-01**: PWA installability with IndexedDB offline draft queue for flaky network conditions.
- **STRM-01**: Real-time streaming Amazon Transcribe captioning during live voice recording.
- **EXIF-01**: Advisory EXIF GPS/timestamp consistency check comparing uploaded photos against dropped map pins.

### Expansion & Governance

- **LANG-01**: Additional Indian regional languages (Punjabi, Urdu, Bengali, Marathi, Tamil, Kannada, Telugu).
- **CITY-01**: Multi-city tenancy with configurable map bounds, wards, and municipal agency directories.
- **MUN-01**: Dedicated field-officer mobile web view with geofenced resolution photo capture and two-way municipal ERP webhooks.
- **PRED-01**: Predictive monsoon waterlogging and winter dust risk modeling from longitudinal history.

## Out of Scope

Explicitly excluded to protect v1 hackathon quality, trust, and focus.

| Feature | Reason |
|---------|--------|
| Separate third authenticated Civic Analyst dashboard | Analyst insights (heatmap, SLA aging, hotspots, noise-reduction KPI) live inside the Intelligence Map Analytics Drawer in v1 |
| Anonymous (unauthenticated) report submission | Invites spam and breaks accountability; public read + `"Hide Name Publicly"` toggle solves privacy without losing identity tracking |
| Live municipal ERP write-back (MCD 311, Swachhata, PWD, DJB) | Closed APIs and bureaucratic approvals block hackathon delivery; advisory routing hints + Open311-compatible statuses provide honest foundation |
| Real-time WebSocket chat / public comment threads | Creates rumor/moderation overhead and distracts from structured Evidence-to-Accountability records |
| Native iOS / Android apps | Web-first responsive Next.js app aligns with AWS Amplify Your Ideas scope |
| Custom GIS tile server / proprietary Mapbox billing lock-in | OpenFreeMap + MapLibre GL JS (with optional S3 `.pmtiles`) eliminates billing/API-key failures |
| Gamification points, streaks, or public leaderboards | Encourages petty duplicate spam instead of verified issue resolution |
| Fully autonomous AI rejection or final issue closure | High false-positive cost destroys resident trust; humans remain in the loop |
| Combining Transcribe `IdentifyMultipleLanguages` with PII redaction or custom LM | Hard AWS Transcribe API constraint — requests fail |

## Traceability

Which phases cover which requirements. Every v1 requirement maps to exactly one roadmap phase.

| Requirement | Phase | Status |
|-------------|-------|--------|
| FND-01 | Phase 1 | Complete |
| FND-02 | Phase 1 | Complete |
| FND-03 | Phase 1 | Complete |
| FND-04 | Phase 1 | Complete |
| FND-05 | Phase 1 | Complete |
| FND-06 | Phase 1 | Complete |
| INFRA-01 | Phase 2 | Pending |
| INFRA-02 | Phase 2 | Pending |
| INFRA-03 | Phase 2 | Pending |
| INFRA-04 | Phase 2 | Pending |
| AUTH-01 | Phase 3 | Complete |
| AUTH-02 | Phase 3 | Complete |
| AUTH-03 | Phase 3 | Complete |
| AUTH-04 | Phase 3 | Complete |
| DATA-01 | Phase 3 | Complete |
| DATA-02 | Phase 3 | Complete |
| DATA-03 | Phase 3 | Complete |
| RES-01 | Phase 4 | Complete |
| RES-02 | Phase 4 | Complete |
| RES-03 | Phase 4 | Complete |
| RES-04 | Phase 4 | Complete |
| MAP-01 | Phase 5 | Complete |
| MAP-02 | Phase 5 | Complete |
| MAP-03 | Phase 5 | Complete |
| MAP-04 | Phase 5 | Complete |
| MAP-05 | Phase 5 | Complete |
| AI-01 | Phase 6 | Complete |
| AI-02 | Phase 6 | Complete |
| AI-03 | Phase 6 | Complete |
| AI-04 | Phase 6 | Complete |
| AI-05 | Phase 6 | Complete |
| DEDUP-01 | Phase 7 | Complete |
| DEDUP-02 | Phase 7 | Complete |
| DEDUP-03 | Phase 7 | Complete |
| DEDUP-04 | Phase 7 | Complete |
| TIME-01 | Phase 8 | Complete |
| TIME-02 | Phase 8 | Complete |
| TIME-03 | Phase 8 | Complete |
| TIME-04 | Phase 8 | Complete |
| MOD-01 | Phase 9 | Complete |
| MOD-02 | Phase 9 | Complete |
| MOD-03 | Phase 9 | Complete |
| MOD-04 | Phase 9 | Complete |
| TEST-01 | Phase 10 | Complete |
| TEST-02 | Phase 10 | Complete |
| DEP-01 | Phase 10 | Complete |
| DEP-02 | Phase 10 | Complete |

**Coverage:**

- v1 requirements: 47 total
- Mapped to phases: 47
- Unmapped: 0 ✓

---
*Requirements defined: 2026-12-24*
*Last updated: 2026-12-24 after roadmap creation (47/47 mapped)*
