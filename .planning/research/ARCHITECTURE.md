# Architecture Research — CivicLens

**Domain:** AI-powered civic intelligence platform (geospatial + multilingual multimodal AI + auditable evidence graph)
**Researched:** 2026-12-24
**Overall Confidence:** HIGH (Next.js App Router, Lenis + GSAP, Amplify Gen 2 Auth/Storage/SSR, Drizzle ORM + PostGIS + pgvector 0.8, AWS Bedrock/Transcribe APIs verified via Context7 and official AWS docs; minor LOW/MEDIUM flags noted inline where live AWS account validation is required)

---

## Executive Architectural Summary

CivicLens should be built as a **modular monolith on Next.js App Router (recommended `>=16.2` for Amplify Hosting SSR) with a strict Ports-and-Adapters (Hexagonal) backend boundary**, paired with **AWS Amplify Gen 2** for Cognito Auth, S3 Storage, optional async Lambda workers, and SSR Hosting, and **Amazon Aurora PostgreSQL Serverless v2** (with `postgis` and `pgvector 0.8+`) accessed via **RDS Data API** (eliminating VPC NAT Gateway charges and Lambda cold-start pool exhaustion for the hackathon) plus **Amazon Bedrock** and **Amazon Transcribe**.

Two architectural decisions carry the entire project:

1. **Repository / Adapter Port Layer from Day 1:** UI components, Server Components, Route Handlers, and Server Actions **never** import `pg`, `drizzle-orm`, `@aws-sdk/*`, or `aws-amplify/storage` directly for domain data. All reads/writes flow through typed service interfaces (`IssueRepository`, `ReportRepository`, `TimelineRepository`, `AiPipelinePort`, `StoragePort`, `AuthPort`) selected by explicit environment toggles (`DATA_SOURCE=local|aws`, `AI_MODE=mock|bedrock`, `STORAGE_MODE=local|s3`, `AUTH_MODE=local|cognito`). This keeps Phases 1–9 independently buildable and demoable with zero AWS credentials while guaranteeing a single swap to live AWS.
2. **Append-Only Accountability Ledger + Non-Destructive Reversible Merges:** Reports (`reports`) are immutable evidence submissions linked to `canonical_issues`. Merging never deletes a source issue or rewrites past timeline events; instead it marks the source issue `status='merged'`, records a full snapshot in `issue_merges`, updates `reports.canonical_issue_id`, and appends linked events to `issue_timeline_events` on **both** issues. Unmerging or splitting replays the journal cleanly in one ACID transaction.

---

## Standard Architecture

### System Overview

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                         PRESENTATION LAYER (Browser)                        │
│  ┌──────────────────┐ ┌──────────────────┐ ┌──────────────┐ ┌────────────┐  │
│  │ Public Showcase  │ │ Intelligence Map │ │ Resident     │ │ Moderator  │  │
│  │ & Issue Timeline │ │ + Analyst Drawer │ │ Dashboard &  │ │ Triage     │  │
│  │ (RSC + GSAP)     │ │ (MapLibre, CSR)  │ │ AI Assistant │ │ Workspace  │  │
│  └────────┬─────────┘ └────────┬─────────┘ └──────┬───────┘ └─────┬──────┘  │
│           │                    │                  │               │         │
│  ┌────────┴────────────────────┴──────────────────┴───────────────┴──────┐  │
│  │ Client Providers: AuthProvider -> SmoothScrollProvider (Lenis + GSAP) │  │
│  │ Nested Scroll Boundaries: data-lenis-prevent on tables/modals/map     │  │
│  └─────────────────────────────────┬─────────────────────────────────────┘  │
└────────────────────────────────────┼────────────────────────────────────────┘
                                     │ HTTPS (RSC props / fetch / Server Actions)
                                     ▼
┌─────────────────────────────────────────────────────────────────────────────┐
│              NEXT.JS APP ROUTER SERVER (AWS Amplify Hosting SSR)            │
│  ┌───────────────────────────────────────────────────────────────────────┐  │
│  │ proxy.ts (Next.js 16) — Optimistic auth redirects ONLY (UX layer)     │  │
│  └─────────────────────────────────┬─────────────────────────────────────┘  │
│  ┌────────────────────┐ ┌──────────┴──────────┐ ┌────────────────────────┐  │
│  │ Public RSC & GET   │ │ Authenticated Route │ │ Server Actions         │  │
│  │ /api/public/*      │ │ Handlers /api/*     │ │ (mutations + RBAC)     │  │
│  │ (PII-stripped DTO) │ │ (upload/transcribe) │ │ (submit/confirm/merge) │  │
│  └─────────┬──────────┘ └──────────┬──────────┘ └───────────┬────────────┘  │
│            └───────────────────────┼────────────────────────┘               │
│                                    ▼                                        │
│  ┌───────────────────────────────────────────────────────────────────────┐  │
│  │ DOMAIN SERVICE LAYER (framework-agnostic TypeScript)                  │  │
│  │  • AuthzGuard (authoritative Cognito/local group & ownership checks)  │  │
│  │  • ReportIngestionService   • DuplicateDetectionService               │  │
│  │  • IssueLifecycleService    • MergeSplitService   • AnalyticsService  │  │
│  └─────────────────────────────────┬─────────────────────────────────────┘  │
│                                    │ Port Interfaces                        │
│  ┌─────────────────────────────────┴─────────────────────────────────────┐  │
│  │ ADAPTER / REPOSITORY FACTORY (src/lib/adapters/index.ts)              │  │
│  │  DATA_SOURCE=local|aws  •  AI_MODE=mock|bedrock                       │  │
│  │  STORAGE_MODE=local|s3  •  AUTH_MODE=local|cognito                    │  │
│  └───────────────┬───────────────────────────────────┬───────────────────┘  │
└──────────────────┼───────────────────────────────────┼──────────────────────┘
                   │ local/mock (zero AWS creds)       │ aws/bedrock (IAM Compute Role)
                   ▼                                   ▼
┌──────────────────────────────────┐ ┌────────────────────────────────────────┐
│   LOCAL FALLBACK ADAPTERS        │ │      AWS CLOUD INFRASTRUCTURE          │
│  ┌────────────────────────────┐  │ │  ┌───────────────┐ ┌────────────────┐  │
│  │ Seeded Delhi NCR Store     │  │ │  │ Amplify Gen 2 │ │ Amplify Gen 2  │  │
│  │ (JSON + in-memory + disk   │  │ │  │ Cognito Auth  │ │ S3 Storage     │  │
│  │ snapshot in .local-data/)  │  │ │  │ (3 role grps) │ │ (scoped paths) │  │
│  ├────────────────────────────┤  │ │  ├───────────────┘ └───────┬────────┘  │
│  │ Haversine + Cosine Sim     │  │ │  │ Aurora PostgreSQL       │           │
│  │ (pure TS parity matcher)   │  │ │  │ Serverless v2 (Data API)│           │
│  ├────────────────────────────┤  │ │  │ PostGIS + pgvector 0.8+ │           │
│  │ Mock AI & Transcripts      │  │ │  ├─────────────────────────┤           │
│  │ (en-IN/hi-IN deterministic │  │ │  │ Amazon Bedrock          │           │
│  │ fixtures + local uploads)  │  │ │  │ • Nova Lite (Converse)  │           │
│  └────────────────────────────┘  │ │  │ • Cohere Multiling v3   │           │
│                                  │ │  │   or Titan Embed v2     │           │
│                                  │ │  ├─────────────────────────┤           │
│                                  │ │  │ Amazon Transcribe       │           │
│                                  │ │  │ (en-IN + hi-IN auto-ID) │           │
│                                  │ │  ├─────────────────────────┤           │
│                                  │ │  │ Optional Amplify Lambda │           │
│                                  │ │  │ (async audio/EventBridge│           │
│                                  │ │  │ job completion handler) │           │
│                                  │ │  └─────────────────────────┘           │
└──────────────────────────────────┘ └────────────────────────────────────────┘
```

**Data-flow direction:** Strictly top-down for requests (`UI → App Router Boundary → Domain Service → Port → Adapter → Store/Cloud`), with DTO projection returning minimal, role-scoped view models upward. The browser **only** bypasses the Next.js server for **direct media upload/download to S3** via scoped Amplify Storage / presigned PUT URLs (never sending large photo/audio binaries through SSR Lambda body limits).

### Component Responsibilities

| Component | Responsibility | Implementation |
|-----------|----------------|----------------|
| **Public App Routes (`/`, `/map`, `/issues/[id]`)** | Marketing showcase, read-only Intelligence Map + Analyst drawer, public canonical issue timelines | React Server Components for initial SEO/SSR hydration + Client islands for MapLibre, charts, filters |
| **Authenticated Routes (`/dashboard`, `/report`, `/moderator`)** | Resident report tracking, multimodal AI Reporting Assistant, Moderator triage & merge/split console | RSC shell verifying session + Client interactive workspaces sharing Resident Dashboard design tokens |
| **`proxy.ts` (Next.js 16)** | Fast optimistic redirect when session cookie is missing on `/dashboard`, `/report`, `/moderator` | Edge/Node request boundary calling cookie existence check or `runWithAmplifyServerContext` (`fetchAuthSession`). **Never** treated as the sole auth firewall. |
| **Authoritative `AuthzGuard`** | Verifies session, parses `cognito:groups` (`residents`, `moderators`, `analysts`), enforces ownership & RBAC | Called at the entry of **every** Server Action, Route Handler, and privileged RSC query |
| **Domain Services (`src/services/*`)** | Business rules: submission orchestration, 3-tier duplicate scoring, merge/split math, timeline provenance, SLA metrics | Pure TypeScript depending only on Port interfaces + Zod schemas — unit-testable with zero network/DB |
| **Adapter Factory (`src/lib/adapters/*`)** | Selects `aws` vs `local` implementations per subsystem via validated env config | Hard boot guard blocks `AUTH_MODE=local` or `DATA_SOURCE=local` if `APP_ENV=production` unless `ALLOW_DEMO_FALLBACK=true` |
| **Amplify Gen 2 Auth (`amplify/auth/resource.ts`)** | Cognito User Pool + Identity Pool + role groups: `residents`, `moderators`, `analysts` | Email sign-in, optional phone later; post-confirmation Lambda assigns new users to `residents` by default |
| **Amplify Gen 2 Storage (`amplify/storage/resource.ts`)** | Scoped S3 prefixes for raw evidence, processed thumbnails, and Transcribe output transcripts | Prefix rules via `allow.entity('identity')` and `allow.groups(...)` (details below) |
| **Aurora PostgreSQL Serverless v2** | Source of truth for relational evidence graph, PostGIS spatial queries, pgvector similarity search, append-only timeline | Accessed via **RDS Data API** + `drizzle-orm/aws-data-api/pg` (no VPC NAT overhead); `node-postgres` swap possible for dedicated RDS |
| **Amplify Hosting SSR Compute Role** | Zero-key IAM credential injection for Next.js SSR runtime (`rds-data:*`, `bedrock:InvokeModel`, `transcribe:*`, `s3:GetObject`/`PutObject`) | Attached in Amplify Hosting branch settings / CDK (`computeRoleArn`); no static AWS keys in env vars |
| **Amazon Bedrock** | Multimodal image+text classification, `hi-IN → en-IN` normalization, severity rubric, structured extraction (`toolConfig`), 1024-dim embeddings | `ConverseCommand` with Amazon Nova Lite (`toolChoice` forced) + `cohere.embed-multilingual-v3` (1024d) or `amazon.titan-embed-text-v2:0` (1024d) in `ap-south-1` |
| **Amazon Transcribe** | Speech-to-text for Delhi NCR English (`en-IN`), Hindi (`hi-IN`), and code-switched audio | `StartTranscriptionJobCommand` with `IdentifyMultipleLanguages: true`, `LanguageOptions: ['en-IN', 'hi-IN']` (fallback: explicit user-selected language if audio < 30s) |
| **Optional Async Lambda (`amplify/functions/*`)** | Processes long audio jobs / S3 upload events / periodic SLA escalations without tying up SSR compute | Triggered by EventBridge (Transcribe state change) or invoked asynchronously; updates `reports` + `issue_timeline_events` idempotently |

---

## Amplify Gen 2 Auth & Storage Topology

### Cognito Role Groups & RBAC Matrix

Define groups in `amplify/auth/resource.ts`:

```typescript
import { defineAuth } from '@aws-amplify/backend';

export const auth = defineAuth({
  loginWith: { email: true },
  groups: ['residents', 'moderators', 'analysts'],
  userAttributes: {
    fullname: { required: false, mutable: true },
    preferredUsername: { required: false, mutable: true },
  },
});
```

| Action / Resource | Anonymous (Public) | `residents` | `analysts` | `moderators` |
|-------------------|:------------------:|:-----------:|:----------:|:------------:|
| View landing page, map, cluster hotspots, public canonical issues & public timeline events | Read (DTO, no PII) | Read | Read | Read |
| View SLA analytics & CSV/GeoJSON summary drawer | Summary only | Summary only | Full read | Full read |
| Upload evidence (photo/audio) to own prefix | Deny | Write | Write | Write |
| Submit report & run AI assistant | Deny | Create | Create | Create |
| "+1 Confirm & attach evidence" on candidate duplicate | Deny | Create | Create | Create |
| Edit/view own private draft & raw submissions | Deny | Own only | Own only | All |
| View `internal` moderation notes & duplicate audit queue | Deny | Deny | Read | Read/Write |
| Merge / Unmerge / Split canonical issues | Deny | Deny | Deny | Execute |
| Advance canonical issue status / verify / reject / assign agency | Deny | Deny | Deny | Execute |

> **Security rule (HIGH confidence):** `residents` is the default lowest-privilege group assigned at signup (via a Cognito Post-Confirmation trigger or treating "authenticated with no elevated group" as `residents`). `moderators` and `analysts` are assigned only by an admin CLI/seed script—never self-selectable from client signup forms.

### Scoped S3 Storage Prefixes (`amplify/storage/resource.ts`)

```typescript
import { defineStorage } from '@aws-amplify/backend';

export const civicStorage = defineStorage({
  name: 'civiclensEvidence',
  access: (allow) => ({
    // Uploader owns write/delete; moderators & analysts can read for triage;
    // public viewers receive ONLY short-lived server-signed GET URLs for verified evidence
    'evidence/raw/{entity_id}/*': [
      allow.entity('identity').to(['read', 'write', 'delete']),
      allow.groups(['moderators', 'analysts']).to(['read']),
    ],
    // Derived, EXIF-stripped / face-blurred public thumbnails written ONLY by server/Lambda
    'evidence/public/*': [
      allow.guest.to(['read']),
      allow.authenticated.to(['read']),
      allow.groups(['moderators']).to(['read', 'write', 'delete']),
    ],
    // Audio uploads staged for Amazon Transcribe (lifecycle rule: expire after 30 days if desired)
    'audio/uploads/{entity_id}/*': [
      allow.entity('identity').to(['read', 'write']),
      allow.groups(['moderators']).to(['read']),
    ],
    // Amazon Transcribe JSON output transcripts (written by Transcribe service role / read by server)
    'transcribe/output/*': [
      allow.groups(['moderators']).to(['read']),
    ],
  }),
});
```

**Why raw vs public prefixes matter:** Resident smartphone photos frequently contain GPS EXIF metadata, faces, and license plates. Never make `evidence/raw/*` world-readable; serve public timeline photos either from server-processed `evidence/public/*` or short-lived presigned GET URLs issued only for `evidence_items.visibility = 'public'` after verification/moderation. *(Also confirm Amplify Gen 2 IAM role trust for Transcribe writing to `transcribe/output/*` or pass `OutputBucketName` pointing to the Amplify-managed bucket via `backend.storage.resources.bucket` IAM grant — verify during Phase 2.)*

### Database Connectivity Decision: Aurora Serverless v2 + RDS Data API (vs RDS in VPC)

| Criterion | Aurora Serverless v2 + RDS Data API *(Recommended)* | Standard RDS PostgreSQL in VPC + `node-postgres` |
|-----------|------------------------------------------------------|--------------------------------------------------|
| **Amplify Hosting SSR integration** | Works directly over HTTPS via IAM Compute Role — zero VPC peering needed | Requires VPC networking / public IP + security group allowlists + connection pooling |
| **Lambda / Serverless pooling** | Stateless HTTP API; zero connection exhaustion during spikes | Needs RDS Proxy (~$15+/mo minimum) or aggressive pool limits |
| **VPC NAT Gateway cost** | **$0** (no NAT Gateway required to reach Bedrock/Transcribe/S3 from app) | VPC Lambdas need NAT Gateway (~$32+/mo) or VPC Endpoints |
| **Extensions (`postgis`, `pgvector 0.8+`)** | Natively supported in Aurora PG 16.x+ (`ap-south-1`) | Natively supported in RDS PG 16.x+ |
| **Cold start / cache tradeoff** | `MinCapacity=0` pauses cluster (~15s resume + cold HNSW buffer cache); set **`MinCapacity=0.5`** during hackathon demo days for instant responses | Always-on instance (t4g.micro/small) — no pause/resume |
| **Complex type caveat** | Requires explicit `::vector` / `::geography` casts in `sql` fragments | Native binary/text wire handling in `pg` |

**Recommendation:** Use **Aurora PostgreSQL Serverless v2 (16.8+) with RDS Data API enabled (`--enable-http-endpoint`)** in `ap-south-1`, keeping `MinCapacity=0.0` during idle dev weeks and bumping to `MinCapacity=0.5` before judge demos so HNSW and GiST indexes stay warm in memory. Use `drizzle-orm/aws-data-api/pg` in the `aws` adapter, and note that `drizzle-kit` migrations run either via `aws-data-api` driver or a temporary bastion/public dev rule.

**Confidence:** HIGH on Data API + PostGIS + pgvector 0.8 + `MinCapacity=0` resume latency (~15s) per AWS docs; MEDIUM on exact current `ap-south-1` Aurora PG minor version shipping pgvector 0.8.x (verify via `aws rds describe-db-engine-versions --engine aurora-postgresql --region ap-south-1` in Phase 2).

---

## Recommended Project Structure

```text
src/
├── proxy.ts                            # Next.js 16 optimistic auth redirect (NOT sole auth guard)
├── app/
│   ├── layout.tsx                      # Server Component: fonts, metadata, mounts <Providers />
│   ├── globals.css                     # Design tokens, Tailwind v4, lenis.css, scroll-lock rules
│   ├── (public)/                       # Unauthenticated read-only shell (no auth wall)
│   │   ├── page.tsx                    # Public showcase landing (GSAP ScrollTrigger + Lenis)
│   │   ├── map/page.tsx                # Full-viewport MapLibre + Analyst Drawer (Lenis paused)
│   │   └── issues/[id]/page.tsx        # Canonical issue detail + Evidence-to-Accountability Timeline
│   ├── (auth)/
│   │   └── sign-in/page.tsx            # Cognito Hosted/custom UI or local persona switcher (dev only)
│   ├── (workspace)/                    # Authenticated shell sharing Resident Dashboard design system
│   │   ├── layout.tsx                  # Auth check + sidebar + topbar
│   │   ├── dashboard/page.tsx          # Resident Dashboard (primary design reference)
│   │   ├── report/page.tsx             # AI Reporting Assistant (photo/voice/text, EN/HI)
│   │   └── moderator/page.tsx          # Moderator triage, merge/split, status transitions
│   └── api/
│       ├── public/
│       │   ├── issues/route.ts         # GET spatial/filter query + map GeoJSON clusters
│       │   ├── issues/[id]/route.ts    # GET canonical issue + public timeline (PII stripped)
│       │   └── analytics/route.ts      # GET hotspot, category, SLA aggregations
│       ├── uploads/presign/route.ts    # POST scoped upload ticket (S3 PUT or local disk route)
│       ├── transcribe/route.ts         # POST start & GET poll Amazon Transcribe (en-IN/hi-IN)
│       ├── reports/analyze/route.ts    # POST AI classify/normalize/severity + duplicate candidates
│       ├── reports/route.ts            # POST finalize report (new / auto-link / +1 confirm)
│       └── moderator/
│           ├── queue/route.ts          # GET triage & duplicate candidate review queue
│           ├── merge/route.ts          # POST merge source issues into target
│           ├── unmerge/route.ts        # POST revert a merge batch
│           ├── split/route.ts          # POST split subset of reports into new canonical issue
│           └── status/route.ts         # POST advance lifecycle status + timeline event
├── components/
│   ├── providers/
│   │   ├── Providers.tsx               # Client boundary composing Auth + Motion + UI providers
│   │   ├── SmoothScrollProvider.tsx    # ReactLenis (autoRaf: false) + gsap.ticker + ScrollTriggerSync
│   │   └── ModalScrollLockProvider.tsx # Ref-counted lenis.stop()/start() for Dialog/Sheet overlays
│   ├── ui/                             # shadcn/ui primitives (patched w/ data-lenis-prevent on portals)
│   ├── layout/                         # AppShell, Sidebar, TopNav, PublicHeader
│   ├── map/                            # MapLibreClient.tsx (dynamic ssr:false wrapper), AnalystDrawer
│   ├── reporting/                      # VoiceRecorder, PhotoDropzone, DuplicateMatchCards
│   ├── timeline/                       # AccountabilityTimeline, EvidenceCard, ProvenanceBadge
│   └── moderator/                      # TriageTable (data-lenis-prevent), MergeSplitDialog
├── domain/                             # Pure types, enums, Zod schemas, state-machine rules
│   ├── enums.ts                        # IssueStatus, IssueCategory, Severity, Role, LinkType
│   ├── schemas.ts                      # Request/response/AI structured extraction Zod schemas
│   ├── state-machine.ts                # Legal status transitions & RBAC transition table
│   └── duplicate-scoring.ts            # Weighted geo + vector + category + recency scorer
├── services/                           # Orchestration services (depend ONLY on ports)
│   ├── authz.service.ts                # requireSession(), requireRole(), assertCanMutateIssue()
│   ├── report-ingestion.service.ts     # Upload -> Transcribe -> Analyze -> Embed -> Match -> Commit
│   ├── merge-split.service.ts          # Transactional merge, unmerge, and subset split
│   ├── timeline.service.ts             # Append-only event builder + public DTO redactor
│   └── analytics.service.ts            # Hotspot density, category share, SLA trend calculator
├── lib/
│   ├── env.ts                          # Zod-validated env flags + production safety guard
│   ├── config/amplify.ts               # Client Amplify.configure(outputs)
│   ├── auth/amplify-server.ts          # createServerRunner({ config: outputs }) + cookie helper
│   ├── db/
│   │   ├── client.ts                   # Drizzle aws-data-api/pg client (server-only)
│   │   ├── custom-types.ts             # geographyPoint4326 + pgvector1024 customTypes
│   │   └── schema.ts                   # Full Evidence-to-Accountability relational schema
│   └── adapters/
│       ├── ports.ts                    # Repository & cloud port interfaces
│       ├── index.ts                    # Factory wiring local vs aws adapters
│       ├── aws/                        # AuroraRepo, BedrockAiAdapter, TranscribeAdapter, S3StorageAdapter, CognitoAuthAdapter
│       └── local/                      # LocalSeededRepo, MockAiAdapter, LocalDiskStorageAdapter, LocalDemoAuthAdapter
├── data/
│   └── seed-delhi-ncr.ts               # Deterministic EN/HI Delhi NCR canonical issues, clusters, timelines
└── amplify/                            # AWS Amplify Gen 2 IaC
    ├── backend.ts                      # defineBackend({ auth, civicStorage, transcribeCallback })
    ├── auth/resource.ts                # Cognito User Pool + groups
    ├── storage/resource.ts             # S3 buckets + scoped prefixes
    └── functions/                      # Optional async Transcribe completion Lambda + post-confirmation
```

### Structure Rationale

- **`domain/` + `services/` isolated from Next.js and AWS:** Lets automated tests run Vitest directly against `duplicate-scoring.ts`, `state-machine.ts`, `merge-split.service.ts`, and `report-ingestion.service.ts` in milliseconds using the local adapter.
- **`(public)/` vs `(workspace)/` route groups:** Visually enforces the split between open civic transparency and authenticated accountability without polluting URLs (`/map`, `/issues/[id]`, `/dashboard`, `/report`, `/moderator`).
- **`lib/adapters/` strictly server-only (`import 'server-only'`):** Prevents accidentally leaking AWS SDKs, RDS ARNs, or server secrets into Client Component bundles.

---

## Relational Schema — Evidence-to-Accountability Engine

PostgreSQL extensions required in the initial SQL migration (Drizzle Kit does not emit `CREATE EXTENSION` automatically):

```sql
CREATE EXTENSION IF NOT EXISTS pgcrypto;   -- gen_random_uuid()
CREATE EXTENSION IF NOT EXISTS postgis;    -- geography(Point, 4326), GiST, ST_DWithin
CREATE EXTENSION IF NOT EXISTS vector;     -- pgvector 0.8+: vector(1024), HNSW, iterative_scan
```

### Entity-Relationship Overview

```
user_profiles (1) ────────< (N) reports (N) >──────── (1) canonical_issues
                                   │                           │
                                   │ (1)                       │ (1)
                                   ▼                           ▼
                           evidence_items (N)       issue_timeline_events (N)
                                   │                           ▲
                                   │                           │ (appends audit rows)
reports (1) ──< duplicate_candidates (N) >── canonical_issues (1)
                                                      ▲
                                                      │ (source / target refs)
                                            issue_merges (N)
                                    (supports active/reverted + split)
```

### Core Tables & Column Specification

#### 1. `user_profiles`
Mirrors authenticated identities (Cognito `sub` in AWS mode, seeded persona UUID in local mode) without duplicating password/auth secrets.

| Column | Type | Notes |
|--------|------|-------|
| `id` | `uuid PK` | Internal profile ID |
| `cognito_sub` | `text UNIQUE NOT NULL` | Immutable Cognito subject (or `local:<persona>`) |
| `display_name` | `text NOT NULL` | Publicly displayed as first name / initials only on public timelines (or `"Verified Resident"`) |
| `email` | `text UNIQUE NOT NULL` | Private — stripped from all public DTOs |
| `primary_role` | `text NOT NULL` | `resident \| moderator \| analyst` (UI hint; **RBAC reads live Cognito JWT groups**) |
| `preferred_language` | `text NOT NULL DEFAULT 'en-IN'` | `en-IN \| hi-IN` (extensible to `mr-IN`, `ta-IN`, `bn-IN`, etc.) |
| `home_locality` | `text` | Optional Delhi NCR zone (e.g., `South Delhi`, `Noida Sector 62`, `Gurugram DLF Phase 3`) |
| `trust_score` | `numeric(3,2) DEFAULT 0.50` | Future spam/credibility weighting |
| `created_at` / `updated_at` | `timestamptz NOT NULL` | |

#### 2. `canonical_issues`
The single source of truth that multiple resident reports converge onto.

| Column | Type | Notes |
|--------|------|-------|
| `id` | `uuid PK` | |
| `issue_code` | `text UNIQUE NOT NULL` | Human-readable ref (e.g., `DL-RD-0412`) |
| `title_en` | `text NOT NULL` | Normalized English summary |
| `title_hi` | `text` | Optional Hindi display title (for bilingual UX) |
| `description_en` | `text NOT NULL` | Canonical synthesized description |
| `category` | `text NOT NULL` | `pothole \| garbage \| water_leakage \| streetlight \| drainage \| encroachment \| other` |
| `status` | `text NOT NULL` | `open \| triage \| verified \| in_progress \| resolved \| closed \| rejected \| merged` |
| `severity` | `text NOT NULL` | `low \| medium \| high \| critical` |
| `severity_score` | `smallint NOT NULL` | `0..100` numeric score for ranking & hotspot weighting |
| `location` | `geography(Point, 4326) NOT NULL` | Centroid of active linked reports; **GiST indexed** |
| `lat` / `lng` | `double precision NOT NULL` | Denormalized from `location` for fast JSON/MapLibre GeoJSON serialization without WKB decoding |
| `address_label` | `text NOT NULL` | Human locality (e.g., `Aurobindo Marg, near Green Park Metro Gate 2`) |
| `ward_zone` | `text NOT NULL` | e.g., `MCD South Zone`, `NDMC`, `Noida Authority`, `MCG` |
| `assigned_agency` | `text` | e.g., `PWD Delhi`, `MCD`, `DJB`, `BSES`, `Noida Authority` |
| `embedding` | `vector(1024)` | Centroid/representative embedding of normalized English+Hindi issue text; **HNSW indexed (`vector_cosine_ops`)** |
| `embedding_model` | `text NOT NULL` | e.g., `cohere.embed-multilingual-v3` or `amazon.titan-embed-text-v2:0` (guards against mixing vector spaces!) |
| `report_count` | `integer NOT NULL DEFAULT 1` | Count of active linked `reports` (maintained transactionally) |
| `unique_reporter_count` | `integer NOT NULL DEFAULT 1` | Distinct reporters (prevents one user spamming severity) |
| `confirmation_count` | `integer NOT NULL DEFAULT 0` | Number of resident "+1 confirm & attach" actions |
| `evidence_count` | `integer NOT NULL DEFAULT 0` | Total public/active `evidence_items` across linked reports |
| `merged_into_issue_id` | `uuid FK -> canonical_issues(id)` | Non-null ONLY when `status = 'merged'`; enables 301 redirect + full merge chain resolution |
| `sla_due_at` | `timestamptz` | Computed from `category` + `severity` SLA matrix for Analyst drawer |
| `first_reported_at` | `timestamptz NOT NULL` | |
| `verified_at` | `timestamptz` | |
| `resolved_at` | `timestamptz` | |
| `version` | `integer NOT NULL DEFAULT 1` | Optimistic concurrency token for moderator merge/status updates |
| `created_at` / `updated_at` | `timestamptz NOT NULL` | |

#### 3. `reports`
Immutable resident submissions linking to a single active `canonical_issue_id`.

| Column | Type | Notes |
|--------|------|-------|
| `id` | `uuid PK` | |
| `reporter_id` | `uuid FK -> user_profiles(id) NOT NULL` | Private (never exposed as email/full ID publicly) |
| `canonical_issue_id` | `uuid FK -> canonical_issues(id) NOT NULL` | Current owning issue (updated only by merge/unmerge/split) |
| `original_canonical_issue_id` | `uuid FK -> canonical_issues(id)` | Preserves first issue assigned at submission (audit provenance) |
| `input_modality` | `text NOT NULL` | `photo \| voice \| text \| multimodal` |
| `source_language` | `text NOT NULL` | `en-IN \| hi-IN \| mixed` |
| `raw_text` | `text` | Original user text (Hindi/Devanagari, Hinglish, or English) |
| `raw_transcript` | `text` | Raw Amazon Transcribe output before Bedrock normalization |
| `normalized_text_en` | `text NOT NULL` | Bedrock English normalization used for canonical search & display |
| `normalized_title_en` | `text NOT NULL` | Short normalized title |
| `ai_category` | `text NOT NULL` | Predicted category |
| `ai_severity` | `text NOT NULL` | Predicted severity |
| `ai_confidence` | `numeric(4,3) NOT NULL` | `0.000..1.000` |
| `ai_model_id` | `text` | e.g., `amazon.nova-lite-v1:0` or `mock-v1` |
| `ai_extraction_json` | `jsonb` | Structured `toolConfig` output (hazards, landmarks, estimated scale, PII flags) |
| `location` | `geography(Point, 4326) NOT NULL` | Report GPS coordinate; **GiST indexed** |
| `lat` / `lng` | `double precision NOT NULL` | Fast serialization |
| `location_accuracy_m` | `integer` | Browser Geolocation API accuracy or pin-drop flag |
| `address_label` | `text` | Reverse-geocoded / user-entered landmark |
| `embedding` | `vector(1024)` | Embedding of normalized text (+ original transcript); **HNSW indexed** |
| `embedding_model` | `text NOT NULL` | Must match `canonical_issues.embedding_model` for cosine comparisons |
| `link_type` | `text NOT NULL` | `primary \| auto_linked \| resident_confirmed \| moderator_merged \| split_root` |
| `link_confidence` | `numeric(4,3)` | Duplicate score when linked |
| `is_corroboration_only` | `boolean NOT NULL DEFAULT false` | True for quick "+1 confirm & attach" submissions |
| `processing_status` | `text NOT NULL` | `draft \| transcribing \| analyzing \| awaiting_confirm \| linked \| rejected` |
| `created_at` | `timestamptz NOT NULL` | |

#### 4. `evidence_items`
Individual media and textual proof artifacts attached to a report (and rolled up to its current `canonical_issue_id` via join).

| Column | Type | Notes |
|--------|------|-------|
| `id` | `uuid PK` | |
| `report_id` | `uuid FK -> reports(id) NOT NULL` | |
| `evidence_type` | `text NOT NULL` | `photo \| audio \| text_note \| moderator_verification \| resolution_proof` |
| `s3_key` | `text` | Raw private S3 key (`evidence/raw/{entity_id}/...`) or `local:...` |
| `public_s3_key` | `text` | EXIF-stripped derived public key (`evidence/public/...`), null until cleared |
| `mime_type` | `text` | e.g., `image/jpeg`, `audio/webm` |
| `size_bytes` | `integer` | Validated server-side (e.g., photo <= 10MB, audio <= 15MB) |
| `sha256_hash` | `text` | Exact binary duplicate / spam-upload suppression |
| `width` / `height` / `duration_sec` | `integer` | Media metadata |
| `transcript_job_name` | `text` | Amazon Transcribe job name for polling/idempotency |
| `transcript_status` | `text` | `not_applicable \| queued \| in_progress \| completed \| failed` |
| `visibility` | `text NOT NULL DEFAULT 'pending_review'` | `public \| redacted \| internal \| pending_review` |
| `caption_en` | `text` | Bedrock vision description (e.g., *"Deep water-filled pothole covering left lane"*) |
| `created_at` | `timestamptz NOT NULL` | |

#### 5. `duplicate_candidates`
Captures hybrid geo+vector matching evaluations so both residents ("+1 confirm") and moderators see transparent AI reasoning.

| Column | Type | Notes |
|--------|------|-------|
| `id` | `uuid PK` | |
| `report_id` | `uuid FK -> reports(id) NOT NULL` | |
| `candidate_issue_id` | `uuid FK -> canonical_issues(id) NOT NULL` | |
| `geo_distance_m` | `double precision NOT NULL` | Exact PostGIS `ST_Distance` in meters |
| `vector_similarity` | `numeric(5,4) NOT NULL` | `1 - (embedding <=> query_embedding)` |
| `category_match` | `boolean NOT NULL` | Exact or compatible-family match |
| `temporal_score` | `numeric(4,3) NOT NULL` | Recency decay (e.g., open issues within 30 days score higher) |
| `combined_score` | `numeric(5,4) NOT NULL` | Weighted hybrid score `0.0000..1.0000` |
| `confidence_tier` | `text NOT NULL` | `auto_link \| confirm_prompt \| weak_hint` |
| `scoring_version` | `text NOT NULL` | e.g., `hybrid-v1` (enables threshold tuning without erasing history) |
| `resident_decision` | `text DEFAULT 'pending'` | `pending \| confirmed \| declined \| bypassed` |
| `moderator_decision` | `text DEFAULT 'pending'` | `pending \| merged \| dismissed` |
| `decided_by` | `uuid FK -> user_profiles(id)` | |
| `decided_at` | `timestamptz` | |
| `created_at` | `timestamptz NOT NULL` | |
| `UNIQUE` | `(report_id, candidate_issue_id)` | Idempotent re-evaluation |

#### 6. `issue_timeline_events` (Append-Only Accountability Ledger)
**Never UPDATE or DELETE rows** in this table. Corrections append a compensating event (e.g., `merge_reverted`, `status_corrected`).

| Column | Type | Notes |
|--------|------|-------|
| `id` | `uuid PK` | |
| `canonical_issue_id` | `uuid FK -> canonical_issues(id) NOT NULL` | Issue whose timeline displays this event |
| `event_type` | `text NOT NULL` | `issue_created \| report_attached \| evidence_added \| ai_classified \| duplicate_flagged \| duplicate_auto_linked \| resident_confirmed \| issue_merged_in \| issue_merged_out \| merge_reverted \| issue_split_out \| issue_split_created \| status_changed \| severity_changed \| agency_assigned \| moderator_note \| resolution_proof_added` |
| `actor_type` | `text NOT NULL` | `resident \| moderator \| analyst \| ai_pipeline \| system` |
| `actor_id` | `uuid FK -> user_profiles(id)` | Null for `ai_pipeline`/`system` |
| `actor_label` | `text NOT NULL` | Safe display label (e.g., `"Verified Resident #41"`, `"Moderator · South Delhi"`, `"Bedrock Nova Lite"`) |
| `related_report_id` | `uuid FK -> reports(id)` | Optional drill-down |
| `related_evidence_id` | `uuid FK -> evidence_items(id)` | Optional drill-down |
| `related_merge_id` | `uuid FK -> issue_merges(id)` | Links merge/unmerge/split events to the journal entry |
| `visibility` | `text NOT NULL DEFAULT 'public'` | `public \| internal` |
| `title_en` | `text NOT NULL` | Human-readable headline |
| `title_hi` | `text` | Bilingual headline when available |
| `payload` | `jsonb NOT NULL DEFAULT '{}'` | Structured provenance (`{ oldStatus, newStatus, combinedScore, geoDistanceM, modelId, reason, movedReportCount }`) |
| `created_at` | `timestamptz NOT NULL DEFAULT now()` | Monotonic audit timestamp |

#### 7. `issue_merges` (Reversible Merge / Unmerge / Split Journal)
This table guarantees **every merge is 100% reversible** and **every split preserves full provenance**.

| Column | Type | Notes |
|--------|------|-------|
| `id` | `uuid PK` | |
| `merge_batch_id` | `uuid NOT NULL` | Groups multi-issue merges (e.g., merging B + C → A shares one batch ID) |
| `operation_type` | `text NOT NULL` | `merge \| split` |
| `source_canonical_issue_id` | `uuid FK -> canonical_issues(id) NOT NULL` | Issue merged away (for `merge`) or parent issue split from (for `split`) |
| `target_canonical_issue_id` | `uuid FK -> canonical_issues(id) NOT NULL` | Surviving issue (for `merge`) or newly created issue (for `split`) |
| `moved_report_ids` | `jsonb NOT NULL` | Exact `string[]` of report UUIDs reassigned in this operation |
| `moved_evidence_count` | `integer NOT NULL` | Snapshot count for display |
| `prior_source_snapshot` | `jsonb NOT NULL` | Source issue `{ status, severity, severity_score, report_count, unique_reporter_count, location, lat, lng, merged_into_issue_id, version }` **before** mutation |
| `prior_target_snapshot` | `jsonb NOT NULL` | Target issue snapshot **before** mutation (null for newly created `split` target) |
| `reason` | `text NOT NULL` | Moderator justification (required) |
| `status` | `text NOT NULL DEFAULT 'active'` | `active \| reverted` |
| `performed_by` | `uuid FK -> user_profiles(id) NOT NULL` | Moderator user ID |
| `performed_at` | `timestamptz NOT NULL DEFAULT now()` | |
| `reverted_by` | `uuid FK -> user_profiles(id)` | Populated on unmerge |
| `reverted_at` | `timestamptz` | |
| `revert_reason` | `text` | Required when reverting |

### Required Indexes

```sql
-- Spatial (PostGIS GiST on geography meters)
CREATE INDEX canonical_issues_location_gist ON canonical_issues USING GIST (location);
CREATE INDEX reports_location_gist ON reports USING GIST (location);

-- Vector (pgvector HNSW cosine distance)
CREATE INDEX canonical_issues_embedding_hnsw
  ON canonical_issues USING HNSW (embedding vector_cosine_ops)
  WITH (m = 16, ef_construction = 64);

CREATE INDEX reports_embedding_hnsw
  ON reports USING HNSW (embedding vector_cosine_ops)
  WITH (m = 16, ef_construction = 64);

-- Filtering, timelines & queues (composite B-Tree)
CREATE INDEX canonical_issues_status_cat_idx ON canonical_issues (status, category, severity_score DESC);
CREATE INDEX canonical_issues_ward_status_idx ON canonical_issues (ward_zone, status, created_at DESC);
CREATE INDEX reports_canonical_issue_idx ON reports (canonical_issue_id, created_at DESC);
CREATE INDEX reports_reporter_idx ON reports (reporter_id, created_at DESC);
CREATE INDEX timeline_issue_vis_idx ON issue_timeline_events (canonical_issue_id, visibility, created_at ASC);
CREATE INDEX dup_candidates_report_idx ON duplicate_candidates (report_id, combined_score DESC);
CREATE INDEX dup_candidates_queue_idx ON duplicate_candidates (moderator_decision, confidence_tier, created_at DESC);
CREATE INDEX issue_merges_batch_idx ON issue_merges (merge_batch_id, status);
```

> **Note on `drizzle-orm` custom types & RDS Data API:** Use `customType` for `geography(Point, 4326)` and `vector(1024)` (or Drizzle's built-in `vector`), and **always** apply explicit SQL casts (`::vector`, `::geography`) inside `sql` template fragments (`ST_DWithin`, `ST_Distance`, `<=>`) because RDS Data API serializes parameters over JSON-HTTP. Also maintain `lat`/`lng` float columns alongside `location` so reads feeding MapLibre GeoJSON never depend on EWKB hex parsing differences between `node-postgres`, `aws-data-api`, and the local JSON adapter.

---

## End-to-End Data Flows

### Flow 1: Multimodal Report Submission & Hybrid Duplicate Detection

```
Resident (/report)
  │
  ├─ 1. Media Upload (photo and/or voice clip)
  │     └─ POST /api/uploads/presign -> validates MIME/size/auth
  │        • AWS mode: client uploads directly to S3 `evidence/raw/{entity_id}/*`
  │          (Amplify Storage `uploadData` or server-issued presigned PUT)
  │        • Local mode: PUT to dev-only local upload endpoint (`.local-data/uploads/`)
  │
  ├─ 2. Voice Transcription (if audio attached)
  │     └─ POST /api/transcribe -> Amazon Transcribe `StartTranscriptionJob`
  │        (`IdentifyMultipleLanguages: true`, `LanguageOptions: ['en-IN','hi-IN']`,
  │         OR explicit language code if user picked Hindi/English for short <15s clips)
  │     └─ Client polls GET /api/transcribe?job=... (short backoff) until COMPLETED
  │        (Local mock mode returns realistic hi-IN / en-IN transcript immediately)
  │     └─ User reviews/edits transcript before AI analysis (critical UX safety net!)
  │
  ├─ 3. AI Classify, Normalize & Severity Extraction
  │     └─ POST /api/reports/analyze (authenticated)
  │        • Reads photo bytes from S3 (size-capped) + text/transcript
  │        • Bedrock Converse API (`amazon.nova-lite-v1:0`) with forced `toolConfig`:
  │          returns `{ titleEn, titleHi, normalizedTextEn, category, severity,
  │                     severityScore, confidence, detectedLanguage, landmarks[],
  │                     hazards[], visionCaptionEn, piiDetected }`
  │        • Bedrock Embeddings (`cohere.embed-multilingual-v3` or `amazon.titan-embed-text-v2:0`,
  │          1024 dims) on normalized text + key landmark tokens
  │
  ├─ 4. Hybrid Geospatial + Vector Duplicate Search
  │     └─ Inside single DB transaction:
  │        • `SET LOCAL hnsw.iterative_scan = 'relaxed_order';`  (pgvector 0.8+ prevents under-filtering!)
  │        • PostGIS `ST_DWithin(location, ST_SetSRID(ST_MakePoint(lng, lat), 4326)::geography, radiusM)`
  │          (radius varies by category: 100m pothole/streetlight, 200m garbage/water/drainage)
  │        • Exclude `status IN ('merged', 'rejected', 'closed')` (include recently resolved <7d as reopen hint)
  │        • Compute hybrid score:
  │            combined = 0.40 * geoScore
  │                     + 0.35 * vectorSimilarity
  │                     + 0.15 * categoryMatch
  │                     + 0.10 * temporalDecay
  │        • Persist top candidates in `duplicate_candidates` and classify tier:
  │            - `>= 0.86` (and geo <= 50m & same category): `auto_link`
  │            - `0.62 .. 0.85`: `confirm_prompt` (surface to resident!)
  │            - `< 0.62`: no match (create new canonical issue)
  │
  └─ 5. Resident Confirmation & Commit (POST /api/reports)
        • Case A (`confirm_prompt` + user taps "+1 Confirm & Attach Evidence"):
            -> inserts `reports` (`link_type='resident_confirmed'`, `canonical_issue_id=target`)
            -> inserts `evidence_items`
            -> increments `report_count`, `unique_reporter_count`, `confirmation_count`
            -> appends `report_attached` + `resident_confirmed` to `issue_timeline_events`
        • Case B (`auto_link` and user didn't override as "Different issue"):
            -> attaches with `link_type='auto_linked'`, appends `duplicate_auto_linked`
               + queues lightweight moderator review flag in case resident disputes it later
        • Case C (No match OR resident clicks "Report as New Issue"):
            -> creates new `canonical_issues` row + `reports` (`link_type='primary'`)
            -> appends `issue_created`, `ai_classified`, `evidence_added` timeline events
```

**Why Transcribe uses explicit `LanguageOptions` fallback:** Official Amazon Transcribe docs note that `IdentifyMultipleLanguages` performs best with >= 30s of speech. Civic voice notes are often 5–20 seconds long (and frequently Hinglish). Therefore the UI should offer a lightweight language toggle (`Auto (EN/HI)`, `Hindi`, `English`) so short clips stay accurate, and always display the editable transcript before invoking Bedrock.

**Embedding model choice:** Prefer **`cohere.embed-multilingual-v3` (1024 dims)** if cross-lingual Hindi↔English similarity quality is prioritized (short civic descriptions stay well below its 512-token limit), OR **`amazon.titan-embed-text-v2:0` (1024 dims)** if you prefer zero third-party model access setup and 8,192-token headroom. **Never mix embeddings from different models** in the same column — always tag `embedding_model` and verify model match in the SQL `WHERE` clause. *(Both are documented as supported in `ap-south-1`; verify live account access flags during Phase 2.)*

### Flow 2: Moderator Merge, Unmerge, Split & Status Transitions

All moderator mutations run inside **one ACID transaction** with optimistic concurrency checks (`WHERE id = $1 AND version = $2`) and require `AuthzGuard.requireRole(['moderators'])`.

#### A. Merge (`B -> A`, or batch `[B, C] -> A`)
1. Validate neither `A` nor `B` is already `merged` (or resolve `merged_into_issue_id` chain cleanly).
2. Capture `prior_source_snapshot` (of `B`) and `prior_target_snapshot` (of `A`).
3. Generate shared `merge_batch_id`. Collect active `moved_report_ids` where `canonical_issue_id = B.id`.
4. Insert row into `issue_merges` (`operation_type='merge'`, `status='active'`, `reason`).
5. Update `reports SET canonical_issue_id = A.id, link_type = 'moderator_merged'` where `id = ANY(moved_report_ids)`.
6. Update `B`: `status = 'merged'`, `merged_into_issue_id = A.id`, `version = version + 1`. *(Never DELETE `B` — `/issues/B` resolves to a banner linking cleanly to `/issues/A`!)*
7. Recompute `A`: `report_count`, `unique_reporter_count`, `evidence_count`, `location` centroid (`ST_Centroid`), `severity_score` (max or weighted bump), `version = version + 1`.
8. Append `issue_merged_out` to `B`'s timeline and `issue_merged_in` to `A`'s timeline (carrying `related_merge_id`, `movedReportCount`, `reason`).

#### B. Unmerge (Revert `issue_merges` row)
1. Assert `issue_merges.status = 'active'` and `operation_type = 'merge'`.
2. Reassign **only** the `moved_report_ids` still owned by `A` (if a report was subsequently split elsewhere, surface a 409 Conflict with details instead of silently corrupting state!).
3. Restore `B`'s `status`, `merged_into_issue_id = NULL`, and snapshot fields (recomputing live counts in case new evidence attached while merged).
4. Recompute `A`'s counts/centroid/severity.
5. Mark `issue_merges.status = 'reverted'`, set `reverted_by`, `reverted_at`, `revert_reason`.
6. Append compensating `merge_reverted` events to **both** `A` and `B`'s timelines (history stays 100% intact).

#### C. Split (Move subset `R_subset` out of `A` into new canonical issue `C`)
1. Validate `R_subset` is a strict non-empty subset of `A`'s active reports (`1 <= |R_subset| < |A.reports|`).
2. Create new `canonical_issues` row `C` seeded from the centroid/title/category of `R_subset` (re-embed asynchronously or via Bedrock).
3. Record `issue_merges` row (`operation_type='split'`, `source=A`, `target=C`, `moved_report_ids=R_subset`, `prior_source_snapshot=A`, `prior_target_snapshot=null`).
4. Update `reports` in `R_subset` to `canonical_issue_id = C.id`.
5. Recompute aggregates on both `A` and `C`.
6. Append `issue_split_out` to `A` and `issue_split_created` to `C`.

#### D. Status Transitions (Explicit State Machine in `src/domain/state-machine.ts`)

```
open ──► triage ──► verified ──► in_progress ──► resolved ──► closed
  │        │            │              │             │
  └────────┴──► rejected ◄─────────────┘             └──► in_progress (reopened w/ new evidence)
  (any non-merged/closed status can also transition to `merged` via MergeSplitService ONLY)
```

Every transition validates the edge against `state-machine.ts`, requires optional `resolution_proof` evidence photo for `resolved` (recommended), updates `canonical_issues.status` + lifecycle timestamps (`verified_at`, `resolved_at`), and appends `status_changed` to `issue_timeline_events`.

### Flow 3: Public Read-Only Queries vs Authenticated Writes (RBAC)

- **Public reads (`/`, `/map`, `/issues/[id]`, `/api/public/*`):**
  - Query **only** `canonical_issues` (`status != 'merged'` on map/list; `/issues/[id]` follows `merged_into_issue_id` with an explanatory redirect banner) and `issue_timeline_events` filtered strictly by `WHERE visibility = 'public'`.
  - Apply an explicit **Public DTO mapper** (`toPublicIssueDTO`, `toPublicTimelineEventDTO`) that strips `email`, `cognito_sub`, `reporter_id`, `raw s3_key` (uses `public_s3_key` or signed expiring URL only), exact GPS jitter if needed for privacy-sensitive complaints, and `internal` moderator notes.
  - Cache public cluster/analytics aggregates safely (e.g., `revalidate = 30` or `Cache-Control: s-maxage=30, stale-while-revalidate=60`).
- **Authenticated writes (Server Actions & `/api/*` mutations):**
  1. `proxy.ts` performs fast optimistic redirect on page navigations only (never protects `/api/*` alone).
  2. Handler calls `const session = await authz.requireSession()` (via `runWithAmplifyServerContext` + `fetchAuthSession` in Cognito mode, or signed HttpOnly dev cookie in local mode).
  3. Handler calls `authz.requireRole(session, ['moderators'])` or `assertOwnership(session, report.reporterId)`.
  4. Input validated with Zod; domain service executes; `revalidatePath`/`revalidateTag` refreshes affected RSC views.

---

## Adapter / Fallback Seam (Zero-AWS UI Testability)

Every environment toggle is validated in `src/lib/env.ts`:

```typescript
// .env.local (default greenfield / credential-free development)
DATA_SOURCE=local        # local | aws
AI_MODE=mock             # mock | bedrock
STORAGE_MODE=local       # local | s3
AUTH_MODE=local          # local | cognito
ALLOW_DEMO_FALLBACK=true # MUST be false in live production!
```

```typescript
// src/lib/adapters/ports.ts
export interface IssueRepository {
  listForMap(filter: MapQueryFilter): Promise<PublicIssueSummary[]>;
  getById(id: string): Promise<CanonicalIssueDetail | null>;
  findHybridCandidates(params: HybridSearchParams): Promise<DuplicateCandidateMatch[]>;
  getAnalytics(filter: AnalyticsFilter): Promise<CivicAnalyticsSummary>;
}

export interface ReportRepository {
  createAndLink(cmd: CreateReportCommand): Promise<CreateReportResult>;
  listByReporter(reporterId: string): Promise<ReportSummary[]>;
}

export interface ModerationRepository {
  listTriageQueue(filter: QueueFilter): Promise<TriageQueueItem[]>;
  mergeIssues(cmd: MergeIssuesCommand): Promise<MergeResult>;
  unmergeBatch(cmd: UnmergeCommand): Promise<UnmergeResult>;
  splitIssue(cmd: SplitIssueCommand): Promise<SplitResult>;
  transitionStatus(cmd: TransitionStatusCommand): Promise<CanonicalIssueDetail>;
}

export interface AiPipelinePort {
  startTranscription(req: TranscribeStartRequest): Promise<{ jobName: string }>;
  getTranscriptionStatus(jobName: string): Promise<TranscribePollResult>;
  analyzeReport(req: AnalyzeReportRequest): Promise<AiExtractionResult>;
  embedText(text: string): Promise<{ vector: number[]; modelId: string }>;
}

export interface StoragePort {
  createUploadTarget(req: UploadTargetRequest): Promise<UploadTarget>;
  getReadableUrl(key: string, opts?: { expiresInSec?: number }): Promise<string>;
  getObjectBytes(key: string): Promise<{ bytes: Uint8Array; contentType: string }>;
}

export interface AuthPort {
  getSession(): Promise<AppSession | null>;
}
```

**Local Adapter Parity Rules:**
- **Seeded Delhi NCR dataset (`src/data/seed-delhi-ncr.ts`)**: 25–40 rich canonical issues across South Delhi, Central Delhi, East Delhi, Noida, and Gurugram, with multi-report evidence clusters, Hindi + English submissions, realistic `duplicate_candidates`, and full timelines.
- **Persistence in dev:** Store mutable state (new reports, "+1 confirms", merges, splits, status updates) in a lightweight JSON snapshot under `.local-data/store.json` (gitignored) initialized from `seed-delhi-ncr.ts`, plus a "Reset Demo Data" script/dev action.
- **Math parity:** Local `findHybridCandidates` runs **real** Haversine meter distance + **real** cosine similarity against deterministic seeded embeddings and invokes the **exact same** `src/domain/duplicate-scoring.ts` weights as AWS mode!
- **Local Auth safety:** `AUTH_MODE=local` uses a dev-only HttpOnly signed persona switcher (`resident`, `moderator`, `analyst`) **and throws at startup** if `NODE_ENV === 'production' && ALLOW_DEMO_FALLBACK !== 'true'`.
- **Optional split toggles:** You can test live **AWS Cognito + S3** while keeping `DATA_SOURCE=local`, or test live **Bedrock + Transcribe** while seeding locally—accelerating incremental debugging.

---

## Lenis + GSAP ScrollTrigger + App Router Layout Architecture

### Provider Hierarchy

```tsx
// src/app/layout.tsx (Server Component)
import 'lenis/dist/lenis.css';
import './globals.css';
import { Providers } from '@/components/providers/Providers';

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={fontVars}>
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
```

```tsx
// src/components/providers/Providers.tsx ('use client')
'use client';
import { AuthProvider } from './AuthProvider';
import { SmoothScrollProvider } from './SmoothScrollProvider';
import { ModalScrollLockProvider } from './ModalScrollLockProvider';
import { TooltipProvider } from '@/components/ui/tooltip';

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <AuthProvider>
      <SmoothScrollProvider>
        <ModalScrollLockProvider>
          <TooltipProvider>{children}</TooltipProvider>
        </ModalScrollLockProvider>
      </SmoothScrollProvider>
    </AuthProvider>
  );
}
```

### Single-RAF `SmoothScrollProvider` (Lenis `^1.3.32` + GSAP `^3.15.1`)

Verified directly against `darkroomengineering/lenis` official `SKILL.md`:

- **One frame driver only:** Pass `options={{ autoRaf: false }}` to `<ReactLenis root>` and drive `lenis.raf(time * 1000)` inside `gsap.ticker` with `gsap.ticker.lagSmoothing(0)`. (Duplicate drivers advance scroll twice per frame!)
- **Sync ScrollTrigger:** Mount `<ScrollTriggerSync />` inside `<ReactLenis>` using `useLenis(ScrollTrigger.update)`.
- **Respect `prefers-reduced-motion`:** Listen to `window.matchMedia('(prefers-reduced-motion: reduce)')`; when matched, do not mount `<ReactLenis>` (fall back to native instant scroll) and pass reduced-motion flags to GSAP animations.
- **Navigation reset:** Enable `stopInertiaOnNavigate: true` and call `lenis.reset()` on pathname transitions (`usePathname()`).
- **Route-aware map pause:** On `/map` (full-viewport MapLibre canvas), stop Lenis automatically (or skip wrapping the map layout scroll) so wheel/trackpad gestures go exclusively to MapLibre and the Analyst Drawer scrolls natively.

```tsx
// src/components/providers/SmoothScrollProvider.tsx
'use client';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { type LenisRef, ReactLenis, useLenis } from 'lenis/react';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';

gsap.registerPlugin(ScrollTrigger);

function ScrollTriggerSync() {
  useLenis(ScrollTrigger.update);
  return null;
}

const LENIS_OPTIONS = {
  autoRaf: false,
  duration: 1.1,
  wheelMultiplier: 0.9,
  stopInertiaOnNavigate: true,
  autoToggle: true,
} as const;

export function SmoothScrollProvider({ children }: { children: React.ReactNode }) {
  const lenisRef = useRef<LenisRef>(null);
  const pathname = usePathname();
  const [reducedMotion, setReducedMotion] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const sync = () => setReducedMotion(mq.matches);
    sync();
    mq.addEventListener('change', sync);
    return () => mq.removeEventListener('change', sync);
  }, []);

  useEffect(() => {
    if (reducedMotion) return;
    const update = (time: number) => lenisRef.current?.lenis?.raf(time * 1000);
    gsap.ticker.add(update);
    gsap.ticker.lagSmoothing(0);
    return () => {
      gsap.ticker.remove(update);
    };
  }, [reducedMotion]);

  useEffect(() => {
    const lenis = lenisRef.current?.lenis;
    if (!lenis) return;
    lenis.scrollTo(0, { immediate: true });
    if (pathname?.startsWith('/map')) {
      lenis.stop();
    } else {
      lenis.start();
    }
    ScrollTrigger.refresh();
  }, [pathname]);

  if (reducedMotion) return <>{children}</>;

  return (
    <ReactLenis root options={LENIS_OPTIONS} ref={lenisRef}>
      <ScrollTriggerSync />
      {children}
    </ReactLenis>
  );
}
```

### Nested Scroll Boundaries Matrix

Avoid `allowNestedScroll: true` globally on complex dashboards (per Lenis docs, it walks the DOM tree on every wheel event and can cause perf issues). Prefer explicit **`data-lenis-prevent`**:

| Surface | Conflict Without Guard | Required Pattern |
|---------|------------------------|------------------|
| **Data tables, sidebar nav, report feeds, AI assistant thread** | Wheel zooms/scrolls outer document instead of inner list | `<div data-lenis-prevent className="overflow-y-auto overscroll-contain">` |
| **shadcn/ui `SelectContent`, `DropdownMenuContent`, `PopoverContent`, `CommandList`** | Radix portals mount under `<body>`; Lenis intercepts wheel events over options | Add `data-lenis-prevent` directly inside our wrapped `components/ui/*` portal primitives so every dropdown works automatically (including inside Dialogs!) |
| **shadcn/ui `Dialog`, `Sheet`, `AlertDialog`** | Radix `react-remove-scroll` sets `body[data-scroll-locked]` and fights Lenis virtual momentum / causes layout shift | Use ref-counted `useModalScrollLock(open)` calling `lenis.stop()` / `lenis.start()` (never double-unlock when a `Select` opens inside a `Dialog`!) + `data-lenis-prevent` on scrollable modal body + CSS `html { scrollbar-gutter: stable; }` |
| **MapLibre GL JS (full `/map` route)** | Simultaneous Lenis page scroll + MapLibre `scrollZoom` causes jitter | `lenis.stop()` on `/map` route + `data-lenis-prevent` + `e.stopPropagation()` on container `wheel` event; **load MapLibre via `next/dynamic(..., { ssr: false })` inside a `'use client'` wrapper** (App Router rejects `ssr: false` in Server Components!) |
| **MapLibre preview (embedded on `/` landing)** | Users scrolling the page get scroll-trapped inside the map | Require `Ctrl`/`Cmd + Scroll` to zoom map preview; normal wheel passes smoothly to Lenis |
| **Analyst Drawer over `/map`** | Drawer scroll pans/zooms map underneath | Drawer panel uses `data-lenis-prevent` + `overflow-y-auto overscroll-contain` |
| **Sticky dashboard headers & columns** | `overflow: hidden` on ancestors breaks `position: sticky` | Use `overflow-x: clip` (never `overflow: hidden`) on layout containers |

---

## Anti-Patterns to Avoid

| Anti-Pattern | Why It Breaks CivicLens | Do This Instead |
|--------------|-------------------------|-----------------|
| Importing AWS SDK / Drizzle directly inside React components or Route Handlers | Blocks Phases 1–9 whenever AWS creds are absent; makes unit testing impossible | Route everything through `src/lib/adapters/` port interfaces |
| Treating `proxy.ts` / `middleware.ts` as the sole RBAC boundary | Request-boundary bypasses (e.g., CVE-2025-29927 class bugs) or matcher mistakes leak moderator endpoints | Re-verify session + Cognito `cognito:groups` in **every** Server Action & Route Handler |
| Hard-deleting merged canonical issues | Breaks resident bookmarks/shared URLs and destroys audit accountability | Mark `status='merged'`, set `merged_into_issue_id`, snapshot in `issue_merges`, append timeline events |
| Updating/deleting `issue_timeline_events` on edits/unmerges | Violates Evidence-to-Accountability transparency guarantee | Strictly append-only ledger; emit compensating events (`merge_reverted`, `status_changed`) |
| Unfiltered pgvector HNSW query + PostGIS `WHERE ST_DWithin(...)` | Pre-0.8 ANN stops after top-k globally and returns 0–1 nearby candidates ("overfiltering") | Use pgvector `0.8+` with `SET LOCAL hnsw.iterative_scan = 'relaxed_order'` inside the transaction |
| Mixing embeddings from different models/dimensions | Cosine similarity becomes mathematically meaningless noise | Tag `embedding_model` on every row and filter by matching model ID |
| Sending raw photo/audio files through Next.js SSR Route Handlers | Hits serverless body-size limits (~4.5–6MB) and spikes latency/cost | Direct-to-S3 upload via Amplify Storage `uploadData` / presigned PUT URL |
| Exposing `evidence/raw/*` publicly or returning raw DB rows on public APIs | Leaks smartphone GPS EXIF, resident emails, `cognito_sub`, and internal mod notes | Separate `raw/` vs `public/` S3 prefixes + strict public DTO mappers |
| Running both `autoRaf: true` and `gsap.ticker` for Lenis | Double-advances scroll each frame causing visible jitter and broken ScrollTrigger pins | `autoRaf: false` + single `gsap.ticker.add(...)` + `lagSmoothing(0)` |
| Using `next/dynamic(..., { ssr: false })` inside a Server Component | Next.js App Router build error | Wrap MapLibre in a thin `'use client'` loader component |
| Locking `AUTH_MODE=local` in env without a production guard | Accidental demo persona bypass deployed to public URL | Fail-closed assertion in `src/lib/env.ts` when `NODE_ENV==='production'` unless `ALLOW_DEMO_FALLBACK==='true'` |

---

## Scaling Considerations

| Scale | Architecture Adjustments |
|-------|--------------------------|
| **Hackathon / 0–1k users** | Single Amplify Hosting SSR app + Aurora Serverless v2 (`0.5` ACU floor during demo, `0` idle) + RDS Data API + HNSW (`m=16`) + GiST + direct GeoJSON clustering on `/api/public/issues` (cached 30s). Fully adequate and zero ops burden. |
| **1k–50k users (single metro / multi-zone)** | Move Transcribe completion & Bedrock analysis off request polling into **EventBridge + SQS + Lambda** workers; add materialized summary tables/views for Analyst SLA dashboards; add CloudFront signed URLs for `evidence/public/*`; introduce **Redis/ElastiCache** or server-side bbox clustering (Supercluster/PostGIS `ST_ClusterDBSCAN` / vector tiles via `ST_AsMVT`) for dense maps; raise Aurora ACU min floor. |
| **50k–1M+ users (multi-city)** | Partition `reports` and `issue_timeline_events` by city/month; separate read replica for public map/analytics queries; add explicit `tenant_city_id` scoping + municipal ERP webhooks/outbox pattern; evaluate OpenSearch or pgvector `halfvec` quantization for million-scale embeddings. |

**First bottleneck:** Public map GeoJSON payload size + synchronous AI analysis latency under concurrent uploads. Fix map first via viewport `bbox` filtering + server clustering (`ST_SnapToGrid` / `ST_ClusterDBSCAN`); fix ingestion first by decoupling Transcribe + Bedrock into an async EventBridge-triggered job queue.

---

## Integration Points

| Service / Boundary | Pattern | Gotchas |
|--------------------|---------|---------|
| **Amplify Hosting ↔ Next.js 16** | Managed SSR Hosting + IAM Compute Role | Use **Next.js `>=16.2`** (`16.0`/`16.1` warn and restrict middleware to Edge; `<15.5.15` fails). Write non-secret runtime vars (`RDS_RESOURCE_ARN`, `BEDROCK_MODEL_ID`, `DATA_SOURCE`, etc.) into `.env.production` during `amplify.yml` build phase. |
| **Next.js SSR ↔ Aurora Serverless v2** | RDS Data API (`@aws-sdk/client-rds-data` + `drizzle-orm/aws-data-api/pg`) | Always cast `::vector` and `::geography` in SQL snippets. Budget >15s client timeout if `MinCapacity=0` (or keep `0.5` ACU during live demos). |
| **Next.js SSR ↔ Amazon Bedrock** | `ConverseCommand` + `toolConfig` (`toolChoice` forced) + `InvokeModelCommand` for embeddings | Ensure model IDs / cross-region inference profiles are enabled in `ap-south-1` account settings; wrap responses in Zod validation with retry fallback on malformed JSON. |
| **Next.js SSR / Client ↔ Amazon Transcribe** | `StartTranscriptionJobCommand` + `GetTranscriptionJobCommand` polling (or EventBridge Lambda) | `IdentifyMultipleLanguages` works best on >=30s audio; pass `LanguageOptions: ['en-IN', 'hi-IN']` (one dialect per language max!). Offer manual EN/HI selector for short clips. |
| **Client ↔ S3 (Amplify Storage)** | `uploadData` (`aws-amplify/storage`) or server-issued presigned `PUT` URL | Never mix Amplify Storage `{entity_id}` path logic with raw `PutObjectCommand` prefixes unless the IAM identity matches; keep raw vs public prefixes strictly separated. |
| **MapLibre ↔ Next.js / Lenis** | `'use client'` wrapper + `next/dynamic(..., { ssr: false })` + `data-lenis-prevent` | Stop Lenis on `/map`; use `Ctrl/Cmd+Scroll` on embedded landing preview maps; never call `map.setData` on every React render — memoize GeoJSON FeatureCollection. |

---

## Suggested Build Order (Mapping the 10-Stage Priority Sequence)

| Stage | Scope & Deliverable | Architecture Layer | Unblocks / Depends On | Independent Verification Gate |
|-------|---------------------|--------------------|-----------------------|-------------------------------|
| **1. Architecture & Design System** | Next.js `>=16.2` scaffold, Tailwind + shadcn/ui tokens, `SmoothScrollProvider` (Lenis+GSAP), `ModalScrollLockProvider`, `data-lenis-prevent` patched UI primitives, `domain/` enums/Zod/state-machine, `lib/adapters/ports.ts` + `local` seeded store | Presentation foundations + Domain + Ports | Foundation for all stages | `tsc`, `next build`, visual token + nested-scroll + reduced-motion smoke check (zero AWS creds) |
| **2. AWS Amplify Infrastructure** | `amplify/` backend (`auth`, `storage`, `functions` stub), Aurora Serverless v2 + Data API + extensions (`postgis`, `pgvector 0.8`), IAM Compute Role, `ap-south-1` Bedrock/Transcribe access check | Cloud IaC (`amplify/`, `lib/db/`) | Parallelizable alongside Stage 4–5 UI once contracts are locked! | `ampx sandbox` deploys, `pg_extension` confirms PostGIS + pgvector 0.8+, IAM check succeeds |
| **3. Auth & Database Schema** | Drizzle `schema.ts` + migrations + `seed-delhi-ncr.ts`, `LocalDemoAuthAdapter` + `CognitoAuthAdapter`, `AuthzGuard`, `proxy.ts`, `/sign-in` | Data & Security layer | Stage 1 (optional AWS live check after Stage 2) | Unit tests for RBAC + migration up/seed/query smoke test in both `local` and `aws` modes |
| **4. Resident Dashboard** | Public showcase landing (`/`) + authenticated Resident Dashboard (`/dashboard`) — primary visual reference for all workspaces; nested scrollable tables, modals, filters | `(public)/page.tsx`, `(workspace)/dashboard` | Stages 1 & 3 (local adapter OK!) | Responsive + scroll-boundary UAT (table/select/dialog scroll inside Lenis) |
| **5. Civic Intelligence Map** | Full `/map` route w/ MapLibre CSR wrapper, clustering, category/severity filters, hotspot heatmap layer, integrated Analyst Drawer (clusters, hotspots, SLA/trends) | `(public)/map`, `/api/public/issues`, `/api/public/analytics` | Stages 1, 3, 4 (uses seeded Delhi NCR data) | Map zoom/pan smooth with Lenis paused; Drawer scrolls independently; Analyst metrics match DB |
| **6. AI Reporting Assistant** | `/report` flow: photo/voice/text capture, `StoragePort` upload, `AiPipelinePort` Transcribe (`en-IN`/`hi-IN`) + Bedrock Converse (`toolConfig`) + editable transcript preview | `services/report-ingestion`, `/api/uploads`, `/api/transcribe`, `/api/reports/analyze` | Stages 1, 3, 4 (mock AI works immediately; swap `AI_MODE=bedrock` once Stage 2 ready) | Both EN & HI photo/voice/text flows pass with mock adapter + live Bedrock/Transcribe smoke test |
| **7. Duplicate Detection** | `duplicate-scoring.ts` + hybrid PostGIS `ST_DWithin` + pgvector 0.8 `iterative_scan` query + 3-tier UI (`+1 confirm & attach`, `auto_link`, `create new`) | `DuplicateDetectionService`, `duplicate_candidates` | Stages 3 & 6 | Recall/precision test suite on seeded EN↔HI near-duplicate Delhi NCR pairs |
| **8. Evidence Timeline** | `/issues/[id]` public Accountability Timeline rendering linked resident reports, EXIF-safe evidence cards, AI provenance badges, merge/split/status history, bilingual summaries | `timeline.service.ts`, `(public)/issues/[id]` | Stages 3, 6, 7 | Public DTO audit confirms zero PII/raw S3 key leakage; `merged` IDs redirect cleanly |
| **9. Moderator Dashboard** | `/moderator` triage queue (reusing Resident Dashboard design system), `MergeSplitService` (merge, unmerge, subset split), status transitions, internal notes | `(workspace)/moderator`, `/api/moderator/*` | Stages 3, 7, 8 | Transaction tests: merge -> verify totals -> unmerge -> exact restore; split -> verify both timelines |
| **10. Testing & Deployment** | Full TS check, Vitest domain/service suite, Playwright E2E (public + resident + moderator + EN/HI + scroll lock), Amplify Hosting SSR prod deploy (`ALLOW_DEMO_FALLBACK=false`), demo seed + smoke test | CI/CD, QA, Ops | All prior stages | Production build green on Amplify Hosting, live AWS end-to-end demo verified with `MinCapacity=0.5` |

> **Key Parallelization Insight:** Because Stage 1 locks the Port interfaces + `local` seeded adapter, Stages 4, 5, 6 (mock), 7 (local parity), 8, and 9 can progress without being blocked by AWS account provisioning, IAM quotas, or Bedrock model access approvals in Stage 2!

---

## Confidence Assessment & Open Gaps

| Area | Confidence | Basis / Validation Needed |
|------|------------|---------------------------|
| Next.js App Router (`>=16.2`), `proxy.ts` vs RBAC, `next/dynamic` `ssr: false` | **HIGH** | Verified via Context7 (`/vercel/next.js`) + AWS Amplify Next.js 16 Hosting docs |
| Lenis `^1.3.32` + GSAP `^3.15.1` single-RAF + `data-lenis-prevent` + Radix scroll lock | **HIGH** | Verified via Context7 (`/darkroomengineering/lenis` official `SKILL.md`) + Radix/MapLibre docs |
| Amplify Gen 2 `defineAuth` groups, `defineStorage` scoped prefixes, `runWithAmplifyServerContext` | **HIGH** | Verified via Context7 (`/websites/amplify_aws_nextjs`) |
| Aurora Serverless v2 + RDS Data API + Drizzle + PostGIS + pgvector 0.8 `iterative_scan` | **HIGH** (concepts) / **MEDIUM** (exact `ap-south-1` minor PG version) | Verify exact available Aurora PG minor version with `pgvector 0.8+` in `ap-south-1` during Phase 2 CLI check |
| Amazon Bedrock Nova Lite (`toolConfig`), Cohere Multilingual v3 / Titan Embed v2 (1024d) in `ap-south-1` | **MEDIUM** | Official docs confirm availability in `ap-south-1`; verify account-level model access, throughput, and cross-lingual Hindi↔English Hinglish recall in Phase 2/6 spike |
| Amazon Transcribe `en-IN` + `hi-IN` (`IdentifyMultipleLanguages`) on short (<20s) Hinglish voice clips | **MEDIUM** | Official docs warn optimal accuracy requires >=30s speech; mitigate with manual language toggle + editable transcript UI; validate accuracy with real Delhi NCR audio in Phase 6 |
| Amplify-managed S3 bucket + Transcribe `OutputBucketName` IAM grant | **MEDIUM** | Standard CDK escape hatch (`backend.storage.resources.bucket`) required; confirm exact permissions in Phase 2 |

---

## Sources

- [Lenis Official Repository & SKILL.md (Context7 `/darkroomengineering/lenis`)](https://github.com/darkroomengineering/lenis/blob/main/skills/lenis/SKILL.md)
- [Next.js `next/dynamic` Reference (Context7 `/vercel/next.js`)](https://github.com/vercel/next.js/blob/canary/docs/01-app/03-api-reference/04-functions/next-dynamic.mdx)
- [Next.js `proxy.ts` Rename & Auth Boundary Guidance](https://nextjs.org/docs)
- [AWS Amplify Gen 2 Next.js SSR & Server Context (Context7 `/websites/amplify_aws_nextjs`)](https://docs.amplify.aws/nextjs/frontend/server-side-rendering/)
- [AWS Amplify Gen 2 Storage Authorization (`allow.entity`, `allow.groups`)](https://docs.amplify.aws/nextjs/build-a-backend/storage/authorization/)
- [AWS Amplify Hosting Next.js 16 Version Support & IAM Compute Roles](https://docs.aws.amazon.com/amplify/latest/userguide/ssr-nextjs.html)
- [Drizzle ORM pgvector & PostGIS Guides (Context7 `/drizzle-team/drizzle-orm-docs`)](https://github.com/drizzle-team/drizzle-orm-docs/blob/main/src/content/docs/guides/vector-similarity-search.mdx)
- [Drizzle ORM AWS Data API Driver](https://github.com/drizzle-team/drizzle-orm-docs/blob/main/src/content/docs/pg/drizzle-kit-pull.mdx)
- [Amazon Aurora PostgreSQL Serverless v2 Scale-to-Zero & RDS Data API](https://docs.aws.amazon.com/AmazonRDS/latest/AuroraUserGuide/aurora-serverless-v2.html)
- [pgvector 0.8 Iterative Index Scans (PostgreSQL News / Crunchy Data)](https://www.crunchydata.com/blog/hnsw-indexes-with-postgres-and-pgvector)
- [Amazon Bedrock Supported Models in `ap-south-1`, Titan Text Embeddings V2, Cohere Embed Multilingual v3](https://docs.aws.amazon.com/bedrock/latest/userguide/models-regions.html)
- [Amazon Bedrock Converse API Multimodal & `toolConfig`](https://docs.aws.amazon.com/bedrock/latest/userguide/conversation-inference.html)
- [Amazon Transcribe Language Identification (`en-IN`, `hi-IN`, `IdentifyMultipleLanguages`)](https://docs.aws.amazon.com/transcribe/latest/dg/lang-id.html)
- [MapLibre GL JS `scrollZoom` Reference](https://maplibre.org/maplibre-gl-js/docs/API/classes/ScrollZoomHandler/)

---
*Architecture research for: CivicLens (hybrid AWS Amplify Gen 2 + Aurora PostgreSQL/PostGIS/pgvector + Bedrock + Transcribe + Next.js App Router)*
*Researched: 2026-12-24*
