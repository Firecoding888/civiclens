# Feature Landscape

**Domain:** AI-Powered Civic Infrastructure Reporting & Evidence-to-Accountability Platform (Delhi NCR, English + Hindi)
**Researched:** 2026-12-24
**Confidence:** HIGH (domain patterns verified across official civic platform docs, AWS Transcribe/Bedrock/MapLibre documentation, and Delhi NCR civic reporting studies; hackathon criteria MEDIUM via third-party aggregators—verify final rules on AWS Builder Center)

> **Executive Thesis:** Traditional 311 and civic reporting apps (FixMyStreet, SeeClickFix, Swachhata-MoHUA, MCD 311, Green Delhi) excel at *ticket intake*, yet fail citizens on two fronts: **fragmented duplicate tickets** that bury recurring neighborhood hazards, and **black-box/fake closures** that erode public trust. CivicLens differentiates through its **Evidence-to-Accountability Engine**—turning multilingual (English/Hindi/Hinglish) photo, voice, and text submissions into a single canonical civic issue enriched with stacked resident evidence, AI provenance, and an auditable timeline across Delhi NCR's multi-agency reality (MCD, PWD, DJB, NDMC, DDA, Noida Authority, GMDA).

---

## Feature Landscape

### Table Stakes (Users Expect These)

Features residents, moderators, analysts, and hackathon judges assume exist. Missing any of these makes CivicLens feel like a toy prototype rather than a credible civic platform.

| Feature | Why Expected | Complexity | Notes |
|---------|--------------|------------|-------|
| **Public Showcase Landing Page & Read-Only Transparency Portal** | Judges and residents expect to understand the platform and inspect live civic issues *before* creating an account (FixMyStreet, SeeClickFix, Ushahidi all allow public viewing). | Low | Clean white/navy/blue/mint/orange editorial landing with Lenis smooth scroll + subtle GSAP motion (`prefers-reduced-motion` safe). Links directly to read-only Intelligence Map and public canonical issue timelines. Must load instantly via seeded Delhi NCR dataset. |
| **Role-Based Authentication & Protected Write Paths** | Any modern civic tracker requires identities for status updates, moderation, and spam prevention. CivicLens has 3 roles: `resident`, `moderator`, `analyst`. | Medium | AWS Cognito via Amplify Gen 2 (email/password + groups). Public read allowed; submitting reports, `+1` confirming, and moderating require auth. Include demo-friendly quick-hinted role switching/seeded accounts in local fallback mode (clearly badged so judges understand auth vs demo). |
| **Optional Reporter Identity Masking ("Hide Name Publicly")** | Established pattern in SeeClickFix/CivicPlus 311 CRM: residents reporting dumping, encroachment, or civic violations want retaliation protection without disabling accountability. | Low | Keeps full Cognito `userId` linked privately in PostgreSQL for spam/rate control and moderator trust, while rendering `"Verified Resident"` on public timelines and map popups when toggled on. Zero extra infra cost; solves the anonymous-vs-accountability tradeoff cleanly. |
| **Structured Issue Categories & Delhi NCR Location Pinning** | Standard across Open311, Swachhata, MCD 311, Green Delhi. Citizens expect exact pin drop + reverse-geocoded locality + familiar issue types. | Medium | Core v1 categories: `pothole_road`, `garbage_sanitation`, `water_leakage`, `streetlight_power`, `blocked_drainage`, `construction_dust` (resonates strongly with Delhi NCR/Green Delhi). Supports browser GPS, click/drag pin on MapLibre, manual locality search across curated Delhi NCR neighborhoods/wards, and jurisdiction hint tag (e.g., MCD, PWD, DJB, NDMC, DDA, Noida, GMDA). |
| **Multi-Modal Evidence Capture (Photo + Text + Voice)** | Smartphones trained citizens to attach photo evidence (Swachhata mandates geo-tagged photos; Green Delhi adds audio/video). Voice unlocks accessibility for Hindi-first residents. | Medium | Direct-to-S3 presigned upload (or local blob/fallback adapter) for JPEG/PNG/WebP photos (client-side compression + preview + MIME/size validation), freeform English/Hindi text, and browser `MediaRecorder` audio capture (plus file upload fallback for demo reliability). |
| **Authenticated Resident Dashboard** | Citizens expect a "My Reports" workspace showing submission status, confirmed issues, and recent updates (standard in SeeClickFix & Swachhata). | Medium | **Primary design reference for all authenticated views.** Displays KPI summary cards (Submitted, Linked/Confirmed, In Progress, Resolved), active report tracking table, followed/confirmed canonical issues, evidence activity feed, and quick "Report Issue" CTA. Nested scrollable tables/dropdowns/modals preserve native scroll (isolated from global Lenis). |
| **Interactive Civic Intelligence Map (Clustering & Filters)** | Geographic visibility is foundational to FixMyStreet, Ushahidi, and Open311 portals. Without clustering, dense Delhi NCR areas turn into unreadable pin soup. | Medium | MapLibre GL JS with GeoJSON source (`cluster: true`, `clusterRadius`, `clusterProperties` for severity/category rollup), zoom-to-expand clusters, category/severity/status/jurisdiction filters, search/fly-to Delhi NCR hubs, and click-to-preview canonical issue card linking to full timeline. |
| **Canonical Issue Status Lifecycle & Audit Trail** | Open311 GeoReport v2 standardizes macro states (`open`/`closed`) + `status_notes`; citizens expect clear progression and timestamps from intake to resolution. | Low | 5-stage citizen-readable lifecycle: `Submitted` → `Verified` → `Routed / Assigned` → `In Progress` → `Resolved` (plus `Reopened` and `Merged/Duplicate` state metadata). Every change logs actor, timestamp, and public note. Internally stores an Open311-compatible macro status (`open`/`closed`) for future interoperability. |
| **Community Confirmation / "Follow" Counter** | FixMyStreet, SeeClickFix, and Swachhata-MoHUA all replace silent duplicate complaints with visible citizen endorsement ("+1 / Vote up / Follow") that signals urgency. | Low | Authenticated residents can endorse or follow canonical issues (one active endorsement per user per canonical issue, idempotent). Surface `evidenceCount` (unique reports + photos) separately from `confirmCount` (endorsements) so analysts distinguish rich evidence from passive upvotes. |
| **Resolution Proof Photo & Basic Reopen Flag** | Swachhata-MoHUA and MCD 311 users strongly distrust text-only closures ("fake closure / recycled photo" is the #1 reported pain point in Indian civic apps). | Low | Moderators must attach a resolution note (and optional/encouraged closing photo) to transition to `Resolved`. Residents who authored/confirmed the issue can flag `"Not Actually Fixed — Reopen"` with a note + photo, transitioning status to `Reopened` and surfacing back in Moderator triage. |
| **Authenticated Moderator Triage Dashboard** | Ushahidi and SeeClickFix/CivicPlus 311 both require a unified inbox for verifiers/admins to approve, categorize, reject spam, and advance tickets. | Medium | Shares Resident Dashboard visual language. Unified queue filterable by status (`Needs Triage`, `Duplicate Review`, `Reopened`, `High Severity`), side-by-side duplicate candidate review, approve/verify/reject actions (with mandatory reason), category/severity override, and canonical stage advancement controls. |
| **Search, Sort, Filter & Pagination on Issue Lists** | Dense civic queues become unusable quickly without slicing by ward, category, severity, language, date, or status. | Low | Client/server hybrid filtering on Resident and Moderator tables and Map list drawer; preserves native scroll inside bounded containers. Empty, loading, and error states designed intentionally. |
| **Responsive Web-First UX & Accessibility Baseline** | Hackathon judges test on desktop + mobile viewports; civic tools serve diverse users and assistive needs. | Low | Mobile-first submission flow (camera/mic friendly), keyboard-accessible shadcn/ui dialogs/drawers, visible focus states, WCAG-friendly navy/white contrast, and global `prefers-reduced-motion` guard for Lenis + GSAP. |
| **Bilingual UI Microcopy Toggle (EN / हिं)** | For a Delhi NCR English + Hindi platform, having English-only chrome undermines the inclusivity story even if AI accepts Hindi inputs. | Low | Lightweight dictionary-based toggle (`EN` / `हिन्दी`) for navigation, Landing hero headline, Report Assistant labels, categories, and status badges. Keep seeded report content visibly bilingual rather than translating every UI string with live LLM calls. |

---

### Differentiators (Competitive Advantage)

Features that set CivicLens apart from generic 311 clones and directly showcase the **Evidence-to-Accountability Engine** and AWS Amplify + Bedrock + Transcribe stack.

| Feature | Value Proposition | Complexity | Notes |
|---------|-------------------|------------|-------|
| **Evidence-to-Accountability Engine (Non-Destructive Evidence Graph)** | **Core innovation.** Unlike SeeClickFix/MCD 311—which "archives & locks" duplicate tickets and hides secondary photos—CivicLens keeps *every* resident submission as a first-class linked `EvidenceItem` attached to one `CanonicalIssue`. Ten residents reporting one pothole produce *stronger proof*, multi-angle photos, corroborating timestamps, and rising urgency rather than 10 dead tickets or 9 discarded complaints. | High | Relational PostgreSQL schema: `canonical_issues` (1) → `evidence_items` (N) → `timeline_events` (N) → `ai_inferences` (N). Auto-recomputes `corroboration_score`, `unique_reporters_count`, and `priority_index` whenever evidence is linked, merged, or split. |
| **Hybrid-Confidence Duplicate Detection & "+1 Confirm & Attach Evidence" Flow** | Replaces blunt admin-only deduplication with a **3-band confidence engine** combining geospatial distance (Haversine/PostGIS radius tuned by category, e.g., 50m for streetlight, 150m for waterlogging/garbage), category compatibility, time window, and vector cosine similarity (`pgvector` + Bedrock Titan Text Embeddings V2 on normalized English text). | High | **Band 1 — High (`≥ 0.88`):** Auto-links to canonical issue with reversible audit event (shows banner + "Not the same issue? Request split"). **Band 2 — Medium (`0.60–0.87`):** Live submission prompt showing top 1–3 nearby canonical matches with photo, distance in meters, status, and **"+1 Confirm & Attach My Evidence"** vs *"Submit as Separate Issue"*. **Band 3 — Low (`< 0.60`):** Creates new canonical issue; also flags borderline pairs to Moderator Duplicate Queue. *(Thresholds tunable by category and calibrated against seeded Delhi NCR cases.)* |
| **Multilingual EN/HI/Hinglish Voice & Text Normalization Pipeline** | Turns messy voice notes (*"Yahan Lajpat Nagar metro gate 2 ke paas bada gaddha hai, paani bhar gaya hai"*) and Devanagari text into structured, English-normalized canonical summaries *while preserving the original verbatim Hindi/Hinglish transcript and detected language tag*. Solves cross-lingual duplicate matching (Titan Embeddings V2 works best when matching normalized English summaries alongside native text!). | High | **AWS pipeline:** S3 upload → Amazon Transcribe (`hi-IN` / `en-IN` with `IdentifyMultipleLanguages` where appropriate; note: Transcribe batch docs recommend ≥30s speech for optimal multi-lang ID, so short 5–15s demo clips should support either explicit language picker `Auto / Hindi / English` or streaming/fallback normalization) → Amazon Bedrock `Converse` API (multimodal photo + transcript + text) with strict JSON schema / tool use outputting: `category`, `subCategory`, `severity (1–5)`, `urgencyRationale`, `normalizedTitleEn`, `normalizedSummaryEn`, `originalLanguage`, `suggestedAgency`, `landmarkHints`, `isActionableCivicIssue`. Includes clean local seeded/deterministic fallback adapter when AWS creds are inactive. |
| **Multimodal Photo Intake Pre-Fill & Vision-Text Consistency Check** | Cuts submission friction to <30 seconds: upload a pothole or overflowing garbage photo, and Bedrock suggests category, severity, and a draft caption in EN/HI before the user submits. Also flags mismatch warnings (e.g., blurry/unrelated image or text says "water leak" while photo shows "streetlight"). | Medium | Uses Bedrock `Converse` API image content blocks (`png`/`jpeg`/`webp`) with strict structured output. Human-editable pre-fill form—never submits silently without resident confirmation. *(First-time JSON schema compilation on Bedrock can introduce cold-start latency up to ~90s on new schemas; warm/pre-test schema or use strict tool use—see PITFALLS.md.)* |
| **AI Provenance, Confidence & Explainability Badges** | Builds trust with skeptical residents and hackathon judges alike: never show a black-box score. Every AI decision displays structured provenance—model/adapter source (`Bedrock Live` vs `Local Demo Fallback`), confidence score (`92%`), decision factors (`42m away · 0.91 semantic match · same category: water_leakage`), and who overrode it (`Verified by Moderator Priya S.`). | Medium | Persisted in `ai_inferences` table with `modelId`, `promptVersion`, `confidence`, `factors[]` JSON, `mode ('live_aws' \| 'demo_fallback')`, and `humanOverrideBy`. Rendered as crisp pill badges + expandable "Why?" popover on Issue Timeline & Moderator Review cards. |
| **Transparent Evidence-to-Accountability Timeline (Unified Ledger)** | The signature storytelling screen of CivicLens. Chronologically weaves **resident evidence submissions** (photos, voice transcripts in HI+EN, timestamps), **AI engine events** (classification, duplicate match/auto-link with confidence), **community confirmations**, and **moderator/agency actions** (verified, routed to PWD/MCD/DJB, stage update, merge/split, resolution proof, reopen) into one tamper-evident visual ledger. | Medium | Filterable timeline chips: `All`, `Evidence`, `AI Decisions`, `Accountability Actions`. Includes side-by-side "Original Hindi/Hinglish" ↔ "Normalized English" toggle on voice/text evidence cards and expandable provenance drawer for every AI node. |
| **Reversible Moderator Merge & Split Controls** | AI is never 100% right. Giving moderators one-click **Merge Two Canonical Issues** and **Split Evidence Item Out to New Issue**—automatically updating both issues' timelines, counts, and AI feedback logs—prevents permanent data corruption and demonstrates responsible human-in-the-loop AI. | Medium | Transactional PostgreSQL updates writing paired audit events (`merged_into` / `split_from`) on both affected canonical timelines. Preserves all child `evidence_items` and endorsements without data loss. |
| **Spatial Clustering, Heatmap & SLA Hotspot Analytics Drawer (Civic Analyst View)** | Delivers full value to the **Civic Analyst** persona *without* fragmenting the hackathon MVP into a third separate dashboard. Slides out from the Intelligence Map so analysts explore live data spatially in context. | Medium | Includes: (1) MapLibre `heatmap` layer toggle showing severity-weighted density across Delhi NCR; (2) SLA aging buckets (`<24h`, `1–3d`, `3–7d`, `>7d overdue` vs category SLA targets); (3) Category & Delhi NCR Jurisdiction breakdown (MCD, PWD, DJB, NDMC, DDA, Noida, GMDA); (4) Top 5 recurring hotspot clusters with click-to-fly-to-map; (5) Duplicate consolidation rate KPI (e.g., *"142 raw reports → 48 canonical issues · 66% noise reduced"*—killer hackathon stat!). |
| **Hackathon-Ready Delhi NCR Seeded Storytelling Dataset** | Instant "wow factor" on cold load for judges in <10 seconds. No empty maps or Lorem Ipsum. Showcases authentic Delhi NCR civic reality: multi-agency jurisdictions, monsoon drainage + winter dust + pothole clusters, bilingual HI/EN/Hinglish evidence, one showcase **merged duplicate cluster**, one **medium-confidence pending review**, and one **reopened fake-closure** story. | Medium | 12–18+ rich canonical issues (with 45–60+ linked evidence items, precomputed vectors, realistic SVG/local placeholder or royalty-free curated civic photography, voice transcript samples) spanning Connaught Place (NDMC), Lajpat Nagar & Rohini & Dwarka (MCD/PWD/DJB), Karol Bagh, Sector 62 Noida (Noida Authority), and DLF CyberHub / MG Road Gurugram (GMDA). Deterministic seed script works identically in local fallback and PostgreSQL/Amplify deployments. |
| **Jurisdiction Routing Hint Badge (Delhi NCR Multi-Agency Awareness)** | Directly solves Delhi NCR's #1 documented civic complaint failure ("jurisdictional buck-passing" between MCD, PWD, DDA, DJB, NDMC). Surfaces the likely responsible agency + SLA target window directly on the issue card without claiming live ERP integration. | Low | Lightweight rule/lookup table (locality + category → suggested agency + target SLA hours) enhanced by Bedrock context hint; clearly labeled `"Suggested Agency (Advisory)"` to remain honest. |
| **Duplicate Noise Reduction / Accountability Scorecard** | Surfaces the platform's core thesis quantitatively across Landing, Resident Dashboard, and Analytics Drawer: Raw Reports Ingested vs Canonical Issues Tracked, Average Evidence per Issue, Median Time-to-Verify, SLA Breach Rate, and Reopen Rate. | Low | Computed directly from relational DB / seeded dataset—zero fake hard-coded numbers. Gives judges an unforgettable 3-second impact story during the <3-minute demo video. |

---

### Anti-Features (Commonly Requested, Often Problematic)

Features that seem appealing on paper but actively hurt v1 hackathon quality, reliability, or product integrity. Explicitly **do NOT build** these in v1.

| Anti-Feature | Why Requested | Why Problematic | What to Do Instead |
|--------------|---------------|-----------------|-------------------|
| **Live Municipal ERP / Open311 Write-Back Integrations (MCD 311, Swachhata, PWD, DJB)** | "Make it truly submit straight to government systems!" | Closed/unauthenticated APIs, bureaucratic onboarding approvals, MOU requirements, and flaky government endpoints will stall a hackathon and create broken live demos. | Anchor on an **advisory Jurisdiction Routing Hint** (agency + SLA target) and design the internal status schema to be **Open311 GeoReport v2-compatible** (`open`/`closed` + `status_notes` mapping) so v2 export/webhooks drop in cleanly. |
| **Anonymous (Unauthenticated) Report Submission** | "Zero friction—let anyone report without logging in." | Invites spam floods, bot abuse, duplicate manipulation, un-trackable fake reports, and breaks the accountability half of *Evidence-to-Accountability*. (Also explicitly Out of Scope in `PROJECT.md`.) | Allow **100% public read-only** Landing, Map, and Timelines; require Cognito login for writes, AND add the **"Hide my name publicly"** toggle for privacy without losing internal accountability. |
| **Separate Third Authenticated Civic Analyst Dashboard** | "We have 3 personas, so build 3 full apps/dashboards!" | Splits polish, duplicates map/chart code, adds navigation sprawl, and dilutes judge attention inside a 3-minute demo. (Explicitly Out of Scope in `PROJECT.md`.) | Fold full Civic Analyst tooling (heatmap layer, hotspot rankings, SLA aging, consolidation rate, category/agency charts) into an **integrated Analytics Drawer inside the Civic Intelligence Map**. |
| **Custom GIS Tile Server / Proprietary Mapbox Lock-In** | "Self-host custom vector tiles or use fancy Mapbox Studio 3D." | Massive ops overhead, billing/API-key failures during judging, credit card walls, and zero incremental civic storytelling value over crisp vector basemaps. | Use **MapLibre GL JS** with a reliable free/open basemap style (e.g., OpenFreeMap / Carto Positron / MapTiler free tier with clean fallback styling) and native client-side GeoJSON clustering + heatmap layers. |
| **Real-Time WebSocket Chat / Open Public Comment Threads** | "Let neighbors debate under every pothole!" | Turns accountability timelines into toxic WhatsApp-style rumor threads, introduces moderation nightmare, WebSocket state bugs, and distracts from structured evidence. | Allow only **structured evidence contributions** (`+1 Confirm & Attach Evidence`, photo/voice/text notes, and Moderator status notes / Reopen reason). Zero free-for-all chat. |
| **Native Mobile Apps (iOS / Android)** | "Citizens report potholes on the street from phones." | Doubles/triples build surface; fails AWS Amplify Your Ideas web-app focus; unnecessary for hackathon validation. (Out of Scope in `PROJECT.md`.) | Build a **responsive, mobile-first Next.js web app** with camera/photo file capture and browser `MediaRecorder` voice recording. PWA installability can be considered in v1.x. |
| **Multi-City / Multi-Tenant White-Labeling** | "Support Mumbai, Bengaluru, and every Indian city from day one." | Forces tenant isolation, dynamic map bounds, multi-language packs (Tamil/Marathi/Kannada), and agency schemas that dilute Delhi NCR demo authenticity. | Deeply nail **Delhi NCR + English/Hindi** with clean abstractions (`city_config`, pluggable language codes in Transcribe/Bedrock pipeline) so v2 expansion is clean without paying the cost now. |
| **Gamification Points, Leaderboards & Crypto/Token Rewards** | "Incentivize more reports with badges and coins!" | Proven civic-tech trap: rewards *volume of complaints*, incentivizing petty duplicate submissions, staged photos, and leaderboard gaming instead of genuine resolution. | Show quiet **civic impact stats** on Resident Dashboard (e.g., *"Your 3 evidence reports contributed to 2 resolved issues"*). No coins, streaks, or public leaderboards. |
| **Fully Autonomous AI Rejection or Final Closure** | "Let AI close spam or mark potholes fixed automatically!" | High false-positive cost: wrongly rejecting a genuine Hindi resident's complaint or rubber-stamping a fake closure photo destroys civic trust instantaneously. | Keep **human-in-the-loop** for rejections, final closures, and medium-confidence duplicates. AI only auto-links at very high confidence (`≥ 0.88`, always reversible) and provides advisory classification + provenance. |
| **Combining Transcribe PII Redaction / Custom Language Models with Multi-Language ID** | "Turn on auto PII redaction AND Hinglish multi-language ID together!" | **AWS API hard constraint:** Amazon Transcribe docs explicitly disallow combining `IdentifyMultipleLanguages` with PII Content Redaction or Custom Language Models. Requests will fail. | Keep `IdentifyMultipleLanguages` clean for `hi-IN`/`en-IN` (or explicit single-language option for short clips), and handle any optional display-name masking / PII hygiene inside the application layer & Bedrock prompt. |
| **Heavy Unbounded Polling / "Real-Time Everything" Dashboards** | "Live push updates for every pin every second." | Bloats AWS free-tier invocations/costs (important for Amplify hackathon cost write-up!) and causes flickering map clusters while judges inspect a popup. | Standard HTTP revalidation on action + manual refresh / optimistic updates on mutations + optional lightweight poll only while an async Transcribe batch job is `IN_PROGRESS`. |

---

## Feature Dependencies

```
[1. Design System, Shell & Smooth Scroll (Lenis + GSAP)]
    └──required by──> [Public Showcase Landing]
    └──required by──> [Resident Dashboard]
    └──required by──> [Civic Intelligence Map]
    └──required by──> [AI Reporting Assistant]
    └──required by──> [Evidence Timeline]
    └──required by──> [Moderator Dashboard]

[2. Amplify Gen 2 Infra (Auth/Cognito, S3, Functions, Hosting)]
    └──required by──> [3. Auth & RBAC + PostgreSQL Schema + Seed Adapter]
    └──required by──> [Photo/Voice Media Upload (S3)]
    └──required by──> [Live AI Pipeline (Transcribe + Bedrock)]

[3. Auth, RBAC, PostgreSQL Schema (geo + vector) & Local Seeded Fallback]
    ├──required by──> [4. Resident Dashboard (KPIs, Tracking, Activity)]
    ├──required by──> [5. Civic Intelligence Map (Read-Only Public + Filters)]
    ├──required by──> [Privacy Toggle ("Hide Name Publicly")]
    ├──required by──> [6. AI Reporting Assistant (Submission Persistence)]
    ├──required by──> [8. Evidence Timeline (Relational Ledger)]
    └──required by──> [9. Moderator Dashboard (Role-Gated Triage)]

[5. Civic Intelligence Map (MapLibre)]
    ├──enhances──> [6. AI Reporting Assistant (Delhi NCR Pin Drop Picker)]
    └──required by──> [5b. Analyst Analytics Drawer (Heatmap, SLA, Hotspots)]

[6. AI Reporting Assistant (Photo/Voice/Text + Transcribe + Bedrock)]
    ├──outputs──> [Structured Classification + EN Normalized Summary + Provenance]
    └──required by──> [7. Hybrid-Confidence Duplicate Detection]

[7. Hybrid-Confidence Duplicate Detection (Geo + Category + pgvector)]
    ├──requires──> [3. Canonical Issues + Evidence Schema & Embeddings]
    ├──requires──> [6. Normalized EN Summary from AI Assistant]
    ├──feeds──> [Resident "+1 Confirm & Attach Evidence" Prompt]
    └──feeds──> [9. Moderator Duplicate Review + Merge/Split Queue]

[8. Evidence-to-Accountability Timeline]
    ├──requires──> [3. Canonical Issues, Evidence Items, Timeline Events]
    ├──enhanced by──> [6. AI Classification Provenance + HI/EN Original↔Normalized]
    ├──enhanced by──> [7. Duplicate Auto-Link / "+1 Confirm" Events]
    └──updated by──> [9. Moderator Verify / Route / Merge / Split / Resolve + Resident Reopen]

[9. Moderator Dashboard]
    ├──requires──> [3. Moderator RBAC]
    ├──requires──> [7. Duplicate Candidate Pairs]
    └──requires──> [8. Timeline Event Transition Mutations]

[10. E2E Testing, Cost Check & Amplify Hosting Deployment]
    └──requires──> [All v1 P1 Features Complete & Verifiable in Both Live AWS + Fallback Modes]

--- Key Cross-Cutting Conflicts ---

[Anonymous Unauthenticated Reporting] ──conflicts with──> [Evidence-to-Accountability & Spam Control]
[Global Lenis Smooth Scroll] ──conflicts with──> [Nested Scrollable Tables/Dropdowns/Map Zoom/Modals]
    (Mitigation: `data-lenis-prevent` on map canvas, tables, modals, drawers, dropdowns)
[Transcribe IdentifyMultipleLanguages] ──conflicts with──> [Transcribe PII Redaction & Custom Language Models]
[Auto-AI Final Rejection/Closure] ──conflicts with──> [Human-in-the-Loop Accountability & Trust]
```

### Dependency Notes

- **Canonical Issue vs Raw Report Schema Must Exist Early (Stage 3):** Even before AI or duplicate detection is built in Stages 6–7, the PostgreSQL schema and local seeded adapter in Stage 3 *must* model `canonical_issues`, `evidence_items`, `timeline_events`, and `ai_inferences` separately. If Stage 4 builds against a flat `reports` table, Stages 7–9 will force a painful rewrite.
- **Normalized English Summary Precedes Embeddings (Stage 6 → Stage 7):** Because Amazon Titan Text Embeddings V2 is primarily optimized for English (with multilingual support whose cross-lingual retrieval accuracy varies), running Bedrock normalization on Hindi/Hinglish inputs *before* computing embeddings drastically improves cross-lingual duplicate detection (e.g., matching a Hindi voice report of a pothole with an English photo report 30m away).
- **MapLibre Pin Picker Reuses Map Foundation (Stage 5 → Stage 6):** Building the Intelligence Map in Stage 5 lets Stage 6 reuse the Delhi NCR bounds, geocoding/locality lookup, category colors, and MapLibre component for pin dropping and inline nearby-duplicate previews.
- **Global Lenis vs Nested Native Scroll (Stage 1 → Stages 4, 5, 8, 9):** MapLibre scroll-wheel zoom, shadcn modals/selects, Analytics Drawer, and Resident/Moderator tables *must* opt out of Lenis wheel interception (`data-lenis-prevent`) so native scroll and map zoom never fight the page scroller.
- **Adapter Boundary Enables Unblocked UI & Resilient Demo (Stage 2–3 → All Stages):** Every data/AI call routes through a repository/service interface (`live_aws` vs `local_fallback`). Stages 4, 5, 8, and 9 can be built, visually polished, and tested end-to-end even before live AWS credentials/RDS are turned on, while clearly badging provenance so judges see real Bedrock/Transcribe execution when live.

---

## MVP Definition & 10-Stage Alignment

Aligned directly with the user's preferred 10-stage build order from `PROJECT.md` and AWS Amplify Your Ideas hackathon constraints (live public web app, compelling end-to-end AWS flow, <3-min demo video, clear cost story).

### Launch With (v1 — Hackathon MVP)

Every item maps directly to the 10-stage build sequence:

- [ ] **Stage 1 — Project Architecture & Design System**
  - Clean white/navy/blue/mint/orange design tokens, rounded cards, editorial typography, shadcn/ui base primitives
  - Global `SmoothScrollProvider` (Lenis + `lenis/dist/lenis.css` + GSAP ScrollTrigger single RAF, `prefers-reduced-motion`, nested scroll guard)
  - Public showcase landing page + EN/हिं microcopy toggle + core navigation shell
  - Data/AI adapter interface contract (`DataProvider` / `AIProvider`)
- [ ] **Stage 2 — AWS Amplify Infrastructure**
  - Amplify Gen 2 backend scaffolding (Cognito Auth, S3 evidence bucket with upload policies, serverless Functions, Hosting config)
  - Environment flags switching cleanly between `live_aws` and `local_fallback`
  - Basic rate/cost discipline (upload size caps, S3 lifecycle note, model cost budget for hackathon write-up)
- [ ] **Stage 3 — Authentication & Database**
  - Cognito RBAC (`resident`, `moderator`, `analyst` groups) + public read-only bypass for Landing/Map/Timelines
  - PostgreSQL relational schema (`canonical_issues`, `evidence_items`, `issue_confirmations`, `timeline_events`, `ai_inferences`, `duplicate_candidates`, `users_profile`) with geo coords/PostGIS & `pgvector` support (and matching JS/in-memory cosine + Haversine fallback)
  - Rich Delhi NCR seeded dataset (12–18 canonical issues, 45–60+ evidence items, bilingual HI/EN/Hinglish submissions, multi-agency tags, duplicate cluster demo, reopened fake-closure demo)
  - Privacy flag (`hide_identity_publicly`) stored on reports/profile
- [ ] **Stage 4 — Resident Dashboard** *(Primary Authenticated Design Reference)*
  - Summary KPI cards (My Reports, Confirmed Issues, In Progress, Resolved) + quiet civic impact line
  - My Reports & Followed Issues tables (search, filter, status chips, native nested scroll)
  - Recent Evidence Activity feed
  - Quick CTA to Report Issue + link to every canonical Evidence Timeline
- [ ] **Stage 5 — Civic Intelligence Map (+ Integrated Analyst Analytics Drawer)**
  - Public read-only & authenticated MapLibre GL JS map centered on Delhi NCR
  - Native GeoJSON clustering (`clusterProperties`), category/severity/status/jurisdiction filters, fly-to locality search
  - Issue preview card linking to Evidence Timeline + Jurisdiction Routing Hint badge
  - **Analyst Analytics Drawer**: heatmap layer toggle, SLA aging buckets, category/agency breakdown, top hotspots (click-to-fly-to), Duplicate Consolidation Rate KPI
- [ ] **Stage 6 — AI Reporting Assistant**
  - Guided submission flow: Photo (upload/camera + S3), Voice (`MediaRecorder` + upload fallback), Text (EN/HI/Hinglish), MapLibre Delhi NCR pin drop, privacy toggle
  - Amazon Transcribe integration (`hi-IN` / `en-IN` + explicit language selector `Auto / Hindi / English` to handle short <30s clips cleanly)
  - Amazon Bedrock `Converse` multimodal classification, vision-text consistency hint, severity + urgency rationale, suggested Delhi NCR agency, EN normalization (preserving verbatim HI/Hinglish)
  - Editable AI pre-fill review step + provenance badge (`Live Bedrock` / `Demo Fallback`)
- [ ] **Stage 7 — Hybrid-Confidence Duplicate Detection**
  - Geospatial radius (category-tuned Haversine/PostGIS) + category match + time window + vector cosine similarity (`pgvector` + Titan Text Embeddings V2 on normalized EN summary)
  - 3-band decision logic: auto-link (`≥ 0.88`, reversible), resident prompt (`0.60–0.87`), new canonical issue (`< 0.60`)
  - Resident **"+1 Confirm & Attach My Evidence"** UX card showing nearby match photo, distance, status, and match factors
  - Borderline duplicate pair insertion into Moderator Review Queue
- [ ] **Stage 8 — Evidence-to-Accountability Timeline**
  - Unified public/authenticated ledger per canonical issue: evidence submissions, AI provenance/confidence nodes, duplicate link events, confirmations, moderator/agency stage transitions
  - Bilingual toggle (`Original HI/Hinglish` ↔ `Normalized EN`) on evidence cards
  - Filter chips (`All`, `Evidence`, `AI Decisions`, `Accountability`)
  - Resolution proof photo display + resident `"Not Fixed — Reopen"` action (with note/photo)
  - Idempotent `"+1 Confirm / Follow"` button directly on canonical issue view
- [ ] **Stage 9 — Moderator Dashboard**
  - Role-gated dashboard reusing Resident Dashboard visual language
  - Unified triage queue (`Needs Verification`, `Duplicate Review`, `Reopened`, `High Severity`)
  - One-click **Merge** two canonical issues and **Split** an evidence item out into a new canonical issue (transactional + reversible audit events on timelines)
  - Verify/Reject actions (with reason), category/severity override (logs human override against AI inference), Advance Stage controls with `status_notes` + optional resolution proof photo
- [ ] **Stage 10 — Testing & Deployment**
  - TypeScript strict checks, unit tests (geo/cosine dedupe scoring, confidence band routing, merge/split transactions, Open311 status mapping), smoke E2E flows across all 3 personas (Resident, Moderator, Analyst via Map Drawer)
  - Production Next.js build verification
  - Live AWS Amplify deployment smoke test (public URL reachable, seeded Delhi NCR map loads, live auth/AI flow verified, fallback resilience verified)
  - Hackathon polish: README, open-source license, cost breakdown notes, <3-minute demo script path showcasing Hindi voice → Bedrock → duplicate prompt → Timeline → Moderator merge/resolve

### Add After Validation (v1.x — Post-Hackathon Fast Follows)

- [ ] **AI Before/After Resolution Photo Verification** — Use Bedrock multimodal comparison when a moderator uploads a closing photo to flag recycled, blank, or mismatched images (directly eliminates "photographic escapism" found in Swachhata/MCD 311 research). *Trigger:* Pilot feedback from residents/RWAs or Round-2 finalist refinement.
- [ ] **Email / Push / WhatsApp Status Notifications** — Amazon SNS/SES notifications when a confirmed/followed canonical issue changes stage or is reopened. *Trigger:* Repeat resident engagement testing.
- [ ] **Read-Only Open311 GeoReport v2 API Export** — Expose `GET /open311/v2/requests.json` and `services.json` mapped from canonical issues so journalists, NGOs, and municipal portals can pull CivicLens data cleanly. *Trigger:* Civic Analyst / municipal partner interest.
- [ ] **CSV / GeoJSON Snapshot Export in Analytics Drawer** — Download filtered hotspot/SLA slices for RWA meetings and ward-level reporting. *Trigger:* Analyst usage.
- [ ] **Real-Time Streaming Transcribe for Live Mic** — Stream PCM audio chunks for instant captioning during voice recording instead of post-record upload. *Trigger:* Improving UX for longer voice complaints (>15s).
- [ ] **PWA Installability & Offline Queue** — Draft report + photo cached locally in IndexedDB on flaky Delhi metro/underground networks and synced when online. *Trigger:* Field testing with residents.
- [ ] **Additional Indian Regional Languages (Punjabi, Urdu, Bengali, Marathi, Tamil)** — Plug cleanly into the existing Transcribe + Bedrock normalization pipeline. *Trigger:* Multi-city expansion.

### Future Consideration (v2+ — After Product-Market Fit)

- [ ] **Municipal Agency Portal / Field Officer Mobile Web View** — Dedicated lightweight view for ward engineers/MCD/PWD officers with geofenced resolution photo capture (like Green Delhi's 200m proximity check). *Why defer:* Requires municipal partnership & MOU.
- [ ] **Two-Way Open311 / Government Portal Connectors** — Sync verified canonical issues with MCD 311, Swachhata, CPGRAMS, or Noida Authority backends. *Why defer:* Requires formal government API credentials.
- [ ] **Dedicated Civic Analyst Workspace & Predictive Risk Modeling** — Historical monsoon waterlogging / winter dust forecasting across Delhi NCR wards. *Why defer:* Needs months of real longitudinal data first.
- [ ] **EXIF GPS Extraction & Anti-Spoofing / Tamper Detection** — Validate image capture time/location metadata against dropped pin (optional advisory signal). *Why defer:* Browser strips/varies EXIF inconsistently; high false-positive risk without careful calibration.
- [ ] **Public Audit RSS / Embeddable Ward Widgets** — Let local newsrooms and RWAs embed live neighborhood accountability timelines. *Why defer:* Needs established traffic/community first.

---

## Feature Prioritization Matrix

| Feature | User Value | Implementation Cost | Priority | Stage |
|---------|------------|---------------------|----------|-------|
| Public Showcase Landing + Read-Only Map/Timelines | HIGH | LOW | P1 | 1, 5, 8 |
| Design System + Lenis/GSAP (`prefers-reduced-motion`) | HIGH | LOW | P1 | 1 |
| Amplify Gen 2 Infra + Local Fallback Adapter | HIGH | MEDIUM | P1 | 2 |
| Cognito RBAC + PostgreSQL Relational Schema + Delhi NCR Seed | HIGH | HIGH | P1 | 3 |
| Optional Reporter Identity Masking | MEDIUM | LOW | P1 | 3, 6 |
| Bilingual UI Microcopy Toggle (EN / हिं) | MEDIUM | LOW | P1 | 1, 4, 6 |
| Resident Dashboard (KPIs, Tracking, Native Scroll) | HIGH | MEDIUM | P1 | 4 |
| Civic Intelligence Map (Clustering + Filters) | HIGH | MEDIUM | P1 | 5 |
| Jurisdiction Routing Hint (MCD/PWD/DJB/NDMC/DDA/Noida/GMDA) | MEDIUM | LOW | P1 | 5, 6 |
| Analyst Analytics Drawer (Heatmap, SLA, Hotspots, Noise KPI) | HIGH | MEDIUM | P1 | 5 |
| AI Reporting Assistant (Photo/Voice/Text + Transcribe + Bedrock) | HIGH | HIGH | P1 | 6 |
| Hybrid-Confidence Duplicate Detection + "+1 Confirm & Attach" | HIGH | HIGH | P1 | 7 |
| AI Provenance & Confidence Badges | HIGH | MEDIUM | P1 | 6, 7, 8 |
| Evidence-to-Accountability Timeline (+ HI↔EN Toggle) | HIGH | MEDIUM | P1 | 8 |
| Resolution Proof Photo + Resident Reopen Flag | HIGH | LOW | P1 | 8, 9 |
| Moderator Dashboard + Reversible Merge/Split Controls | HIGH | MEDIUM | P1 | 9 |
| E2E Verification, Cost Notes & Amplify Hosting Deploy | HIGH | MEDIUM | P1 | 10 |
| AI Before/After Resolution Photo Verification | HIGH | MEDIUM | P2 | v1.x |
| Read-Only Open311 GeoReport v2 Export | MEDIUM | LOW | P2 | v1.x |
| Email/SNS Status Notifications | MEDIUM | MEDIUM | P2 | v1.x |
| CSV/GeoJSON Export in Analytics Drawer | MEDIUM | LOW | P2 | v1.x |
| Real-Time Streaming Voice Transcription | MEDIUM | HIGH | P2 | v1.x |
| PWA Offline Draft Queue | MEDIUM | MEDIUM | P2 | v1.x |
| Additional Regional Languages | LOW (v1) / HIGH (v2) | MEDIUM | P3 | v1.x / v2+ |
| Geofenced Field-Officer Portal & ERP Sync | HIGH (v2) | HIGH | P3 | v2+ |
| Predictive Monsoon/Dust Risk Modeling | MEDIUM | HIGH | P3 | v2+ |

**Priority key:**
- **P1:** Must have for hackathon v1 launch
- **P2:** High-impact fast-follow (great finalist polish if time remains)
- **P3:** Defer until post-hackathon validation / municipal partnerships

---

## Competitor Feature Analysis

| Feature | FixMyStreet / FixMyStreet Pro | SeeClickFix (CivicPlus 311) | Swachhata-MoHUA / MCD 311 / Green Delhi | Ushahidi | **CivicLens Approach** |
|---------|-------------------------------|-----------------------------|-----------------------------------------|----------|------------------------|
| **Public Read-Only Map & Viewing** | Yes (open map + Open311 feed) | Yes (public map + list) | Partial (mostly mobile-app centric, limited web transparency) | Yes (core strength: live clustered map) | **Yes** — public web showcase, MapLibre clusters/heatmap, read-only timelines before sign-in |
| **Multimodal & Multilingual Intake** | Photo + text (mainly single-language web forms) | Photo + text (EN-centric, mobile/web) | Geo-photo required; Green Delhi adds audio/video; bilingual UI support varies | Web/SMS/email/social intake | **Yes** — Photo + Voice + Text in **EN / HI / Hinglish** via Transcribe + Bedrock structured extraction |
| **Duplicate Handling** | Nearby warnings; FixMyStreet Pro helps flag failure demand | Staff manually "Mark as Duplicate" → **archives & locks** duplicate ticket | Backend geo-clustering + resident "upvote" button; cross-app duplicates persist | Manual moderator inbox triage/merge | **Hybrid 3-Band Engine** — auto-link (`≥0.88`), live **"+1 Confirm & Attach Evidence"** prompt (`0.60–0.87`), moderator **reversible merge/split** — *never deletes/archives evidence* |
| **AI Provenance & Explainability** | Minimal / none on citizen view | AI categorization on some modern tiers (opaque to citizens) | None visible to residents | None built-in | **Core differentiator** — visible model source, confidence %, match factors, human override audit on every timeline |
| **Timeline & Accountability** | Linear updates + Open311 status sync | Status history + comments + email alerts | Basic status + inspector closing photo; **reopen exists** but "fake closures" erode trust | Verification tags (`Unverified`/`Verified`/`False`) + audit log | **Evidence-to-Accountability Ledger** — unifies stacked resident proof, AI decisions, HI↔EN pairs, agency routing, proof photos & reopen loop |
| **Reporter Privacy** | Configurable public name display | Guest submit *or* "Hide Your Identity" (logged-in masked) | Account/phone bound | Configurable anonymity per deployment | **Best of both** — auth required for writes (anti-spam), optional **"Hide Name Publicly"** mask |
| **Spatial Analytics & SLA Insights** | Pro admin reports (municipal buyers) | Paid CivicPlus CRM analytics | Internal agency dashboards (DPCC/MCD DC level); opaque to public | Map clusters, date/category filters | **Integrated Analyst Analytics Drawer** — public/analyst-accessible heatmap, SLA aging, Delhi NCR agency breakdown, duplicate noise reduction KPI |
| **Delhi NCR Multi-Agency Context** | UK/international council boundaries | US/municipal single-tenant | Fragmented across MCD 311, Swachhata, Green Delhi ("DDA/PWD buck-passing") | Deployment-specific | **Unified Advisory Routing Hint** across MCD, PWD, DJB, NDMC, DDA, Noida Authority, GMDA |

---

## Sources

**Competitor & Civic Tech Standards:**
- Open311 GeoReport v2 specification overview & status lifecycle (`open`/`closed`, `status_notes`): [FixMyStreet Open311 docs](https://www.fixmystreet.com/open311/), [Open311 GeoReport v2 Apiary / docs](https://wiki.open311.org/GeoReport_v2/) (HIGH — standard verified across multiple search results including [CivicPlus/FixMyStreet/ReadTheDocs mirrors](https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQHb_XzFt93Y5FRGVUqyzXE-trAo1LHxO1YUYTM-7ecHpDFpxV-h-j-LWid8a2oa6HXeICjeh3JbP2wURh_3vhUeTRM09UU-yc7m8A2iH8pfAlBI9pau1RUtH2uBOBxFT4kAmkYZZNhwNueuk8z6KkrYvRGyIgFqkpUY8nihddQaXwD6I9p0-O1CDcL43SK-BqktPOqu9NYds3oq3gjEOkDXm01mHusX0JpdDEI=))
- SeeClickFix / CivicPlus 311 CRM duplicate management & "Hide Your Identity" privacy: [CivicPlus Help — Mark as Duplicate](https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQFO8UwqqGxbSiyNJuWCiR0_EgOLJpfQRX9sIjmRB77xR882B0mlDtyP_zv7tCPDdb4S4GD--sqXkrqxJQpR_Ip49T54bLpGuPwDeRlsIrQF8g-gZQXTUUCaBiOHn42HQiNfl_2gyNdZHFF0wx24X6BA1GEmJoDVboyBj4cuKJrpL), [CivicPlus Help — Reporter Identity Masking](https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQHNNNI1T2ZEn5XF0yxGJYgKewXi6PZJDB6p9kEjbkr6fEuH6ksOUug8bkqNEirjC1C-eRwUswAZaOfiEcPVPJATm7XEIg3g3gaQo3-D4xzZpfOphfX3RJq_OQJwIXh9W4bkb1W6m5Csa_ZyEdEolGpWOZnOMg7DSUxB4kIMb1TsjKtFNUn) (MEDIUM-HIGH — official CivicPlus help center via search)
- FixMyStreet Pro duplicate/failure demand handling: [FixMyStreet Pro](https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQE5rPST36R4P36Rdf65Dz8JuLI3r61ldxe-CqJDFuf3SJ4LE7SRIIF0tPkFU3Q5DGuytJgqSgxHeQvte5gbbZ0YkueBktihSxfPGTQvte5gbbZ0YkueBktihSxfPGTQv6279iRE3LQuw==) (MEDIUM — official vendor site via search)
- Ushahidi moderation inbox, verification statuses, and map clustering: [Ushahidi Platform Features](https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQHVW_OBst7k5RZjwDRrtPZ_ZriIMi1IJl2xcPYsnBsD9LitW8U7IKo-8kmRQN3YF6WLNNfMjI31MgMjy0wNSVGwqCvfbxBSbBBzRKu3TcbdsysHsLXtwwa1_-CxUWr6Ul0LZ0HNTGapZ_VXeaMGV1xbt1cO6mfjy-VoNcn3ReFChPE1iwYkAxtWDizZwA==), [Ushahidi Moderation Inbox](https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQF0O4az2BjfKZHDT-saPcpLkawxEHRNytJz7d63BOpJZe7ItYKGUaJ8h186o7rXtJ_SR_YTliTQUmLjFvMlTUZjRi0C0BYotlJa66TWV8NnIW-QGKlCLI43-F59IcMxoEDhI-YjeWApkGvQwb-u3pvjNZ4hF_J8ewwXbSHnSH0J79jfI0x-c69Ifghuf3s=) (HIGH — official product documentation via search)
- Delhi NCR civic app ecosystem (Swachhata-MoHUA, MCD 311, Green Delhi 200m proximity check) & fake-closure/jurisdictional friction: [Swachhata-MoHUA on Vikaspedia](https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQHVUzWaWOlvLZK0DzYIPUtvg9MKgi6Za_K0pAHoxqgI3_Fs4SFtmPkdVBOOslNdASwcdX0_OE5uFat7-5QB0VLbrxd0MDlxDyJ2WJHbMYOUENVp570dW1h_ZZ1h), [MCD 311 coverage — Livemint](https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQF-p6tDPwf59Bba0eZNY8kQWPT34lkgQnKZyRnL0LXGmf57X5235ca2vqzvVDSplahZzi68NchAxkCSZ6rCBU8yQJuUzBln8ozfPEmOwxHfrCCIljmmeFVII8Q8dQEU1l8Ap-5TVg8bXF8jMnFkMHDeA0DXZ1mzz5tsqiLRmfUoJgNzrJnKQOEdcy5z5mCEbrMj39tMiDr_IDAyOTsUQ5BvxM5GjuQvfEBW_GnV98gnWo1DCttg0vA2xRgNW8bQdufIqjcmzsPFFefwDQ8_K8SIoKsBfjzE), [Green Delhi App](https://greendelhi.nic.in/), [Jurisdictional overlap — Indian Express](https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQHWZMIYMktMdMvprcVmL1aBtOL74qOxtsm_yp8AXzjGZUJdCKPKgKpF66zaJLFgxbwRGIEhlNQ7g-YiWo1P0IsxgJZAkilunJC8XxCkuVYjgVZgACUwA63q_h-7XVECNtmN8egwfDbxZCTsISEn9yLOoogkkNRT9ETCs491ntKldKZxxLFzmRukISySz78_gAJbaqRDJv447mPxMLmFz2MLuayIUPycAuqnmzvI) (MEDIUM — multiple news/gov/community sources agree)

**AWS & Mapping Capabilities Verified:**
- Amazon Transcribe Multi-Language Identification (`IdentifyMultipleLanguages`, `hi-IN` + `en-IN`, 30s batch recommendation, incompatible with CLM/PII redaction): [Batch Language ID Docs](https://docs.aws.amazon.com/transcribe/latest/dg/how-idi-batch.html), [Streaming Language ID Docs](https://docs.aws.amazon.com/transcribe/latest/dg/how-idi-streaming.html), [Supported Languages](https://docs.aws.amazon.com/transcribe/latest/dg/supported-languages.html) (HIGH — official AWS docs)
- Amazon Bedrock Converse API multimodal image input + strict JSON schema (`outputConfig.textFormat` / `toolConfig` `strict: true`, ~90s first-time schema compilation): [AWS Bedrock Structured Outputs Docs](https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQHukip2k1ulcDSH37A1wq-sE8vA7crE6LtZE-2Et_UbONX1nkeNMVkOzunT3SUAoCwORMA9Qj4d-Js0H-yzg4ocSum52i5CSzHhHMa5MvevdsNtTupWo_vDpkaO7g1GVtDiT4rLS8rUjjtlMezJqSnQq0x_JeB5YPRnn7gbETEdgpA=) (HIGH — official AWS docs)
- Amazon Titan Text Embeddings V2 (`1024/512/256` dims, 8,192 tokens, multilingual incl. Hindi with evaluation caveat for cross-lingual retrieval): [Amazon Bedrock Titan Embeddings V2 Docs](https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQFdqyZTbEHAp28KNT-L5A5BhCdYUGqlqwGp40dNoKiKEgcTb5clHHCDKUmKu4tpIjbiBEl7Y4kX3cY3w56IzNl7xPWU8Zjk5F3-uZz2Yr455uTGNXFMIL8vc25qfVYwKllY4W9yBKddmczz8pwTEFLpkIkRGZ9wS53nCzrDPmgICGE7Os3OuA==) (HIGH — official AWS docs)
- MapLibre GL JS GeoJSON clustering (`cluster`, `clusterRadius`, `clusterProperties`), `heatmap` layers, and `getClusterExpansionZoom` / `getClusterLeaves`: [MapLibre GeoJSONSource API](https://maplibre.org/maplibre-gl-js/docs/API/classes/GeoJSONSource.html), [MapLibre Heatmap Style Spec](https://maplibre.org/maplibre-style-spec/layers/#heatmap) (HIGH — official MapLibre docs)
- AWS Amplify Your Ideas Hackathon format (live public web app, Amplify free-tier focus, public repo + README + license, <3-min demo video, Builder Center article incl. costs, judging on Impact / Technical Execution / Originality / Communication): third-party summaries ([DEV.to](https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQHO7l-hTlRsg0Ei-ivcVqPzlrglJllKUPtZgaytQkC-RW4xHOUmxPFf-BFY69PwL3eiCzc6z8ivSS8LDAAthkxiusCTt9plSVa4Zw1P9dnJHydse5IlEPfHYlPVQtCsOPX_piixTr8fEnrbgOTrCTnkEOrICRdNLkCUz_LWbPncw_BNrD7sV1dltF9x-L5G_lAusIxTt2K5XlutlIz6Kg5CVp8CPkSsgt5h8EKEOFH3Ig==), [Nepvents](https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQEDZ7-xO9ARqhkWbYKUSywn3bP386e6G_jkEOqZBhhQ3qsRH8vAipVoaQGyJXAvzLEy5e4mRhDS_-Obd_mY3cxLfXWM8VkCsS3A7Y0eG_-UurketK3alqk6f7y8LI_SBuy0v1WQ8sERww-TJ76PYGU=)) (MEDIUM — verify exact current requirements on official AWS Builder Center portal before submission)

---
*Feature research for: CivicLens (Delhi NCR AI-Powered Civic Infrastructure Reporting & Evidence-to-Accountability Platform)*
*Researched: 2026-12-24*
