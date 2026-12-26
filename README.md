<div align="center">

<!-- Visual header accent matching CivicLens Deep Navy & Mint identity -->
<h1>CivicLens</h1>

<p><strong>Every report strengthens one verified civic record.</strong></p>

<p>
  Bilingual (English &amp; Hindi / Hinglish) civic intelligence platform for Delhi NCR.<br/>
  Built with Next.js, AWS Amplify Gen 3 Hosting, Neon PostgreSQL, PostGIS, pgvector, and MapLibre.<br/>
  <em>Developed for the AWS Amplify Your Ideas Hackathon.</em>
</p>

<p>
  <a href="https://github.com/Firecoding888/civiclens"><img src="https://img.shields.io/badge/GitHub-Firecoding888%2Fciviclens-0F1E3A?style=flat-square&logo=github&logoColor=white" alt="GitHub Repository" /></a>
  <a href="https://civiclens-b3read.amplify.app"><img src="https://img.shields.io/badge/Live_Demo-Amplify_Gen_3-115E48?style=flat-square&logo=awsamplify&logoColor=white" alt="Live Amplify Gen 3 Demo" /></a>
  <img src="https://img.shields.io/badge/Database-Neon_PostgreSQL-115E48?style=flat-square&logo=postgresql&logoColor=white" alt="Neon PostgreSQL" />
  <img src="https://img.shields.io/badge/AI-Demo_Mock-C2410C?style=flat-square" alt="AI Mock Demo" />
  <a href="LICENSE"><img src="https://img.shields.io/badge/License-MIT-1D4ED8?style=flat-square" alt="MIT License" /></a>
</p>

<p>
  <img src="https://img.shields.io/badge/Next.js-16.5.3-0F1E3A?style=flat-square&logo=next.js&logoColor=white" alt="Next.js 16.5.3" />
  <img src="https://img.shields.io/badge/React-19.3.1-0F1E3A?style=flat-square&logo=react&logoColor=61DAFB" alt="React 19.3.1" />
  <img src="https://img.shields.io/badge/TypeScript-5.9.3-1D4ED8?style=flat-square&logo=typescript&logoColor=white" alt="TypeScript 5.9.3" />
  <img src="https://img.shields.io/badge/Tailwind_CSS-4.3.5-115E48?style=flat-square&logo=tailwindcss&logoColor=white" alt="Tailwind CSS 4.3.5" />
  <img src="https://img.shields.io/badge/MapLibre_GL-6.23.1-1D4ED8?style=flat-square" alt="MapLibre GL 6.23.1" />
</p>

<p>
  <a href="#getting-started"><strong>Quickstart</strong></a> &nbsp;·&nbsp;
  <a href="#how-it-works">How It Works</a> &nbsp;·&nbsp;
  <a href="#architecture">Architecture</a> &nbsp;·&nbsp;
  <a href="docs/demo-script.md">Demo Script</a> &nbsp;·&nbsp;
  <a href="docs/deployment-runbook.md">Deployment Runbook</a>
</p>

</div>

---

> **Live Demo:** [https://civiclens-b3read.amplify.app](https://civiclens-b3read.amplify.app) — deployed on **AWS Amplify Gen 3 Hosting** in `ap-south-1` and connected to **Neon PostgreSQL** in Singapore. The hosted demo uses `DATA_SOURCE=aws`, `AI_MODE=mock`, `AUTH_MODE=local`, `STORAGE_MODE=local`, and `ALLOW_DEMO_FALLBACK=true`. PostGIS and pgvector are enabled. **Limitations:** AI processing is mocked, sign-in uses demo persona cookies rather than Cognito, and persistent S3 uploads are not enabled (new uploads are unavailable on the hosted demo). This is a seeded hackathon demo—not a service for unrestricted real-world civic submissions.

---

## Product Preview

Captured from the seeded Delhi NCR demo experience at `1440×900` desktop via Chrome. Screenshots are illustrative product views, not real resident submissions or a guarantee of live operational workflows.

<table>
  <tr>
    <td align="center" width="50%">
      <a href="docs/assets/screenshots/landing-desktop.png"><img src="docs/assets/screenshots/landing-desktop.png" alt="CivicLens landing page hero with 3-to-1 Bezier convergence diagram and Delhi NCR skyline backdrop" width="100%" /></a><br/>
      <sub><strong>Landing Page</strong> (<code>/</code>) — Editorial hero &amp; 3→1 evidence convergence</sub>
    </td>
    <td align="center" width="50%">
      <a href="docs/assets/screenshots/dashboard-desktop.png"><img src="docs/assets/screenshots/dashboard-desktop.png" alt="CivicLens Resident Dashboard showing floating Deep Navy sidebar, four KPI cards, scoped cluster impact chart, and recent evidence activity" width="100%" /></a><br/>
      <sub><strong>Resident Dashboard</strong> (<code>/dashboard</code>) — KPIs &amp; resident-scoped cluster chart</sub>
    </td>
  </tr>
  <tr>
    <td align="center" width="50%">
      <a href="docs/assets/screenshots/map-desktop.png"><img src="docs/assets/screenshots/map-desktop.png" alt="CivicLens Civic Intelligence Map split workbench with OpenFreeMap Delhi NCR clusters, Liquid Glass floating toolbar, and contextual Intelligence Panel" width="100%" /></a><br/>
      <sub><strong>Civic Intelligence Map</strong> (<code>/map</code>) — Split workbench &amp; Liquid Glass toolbar</sub>
    </td>
    <td align="center" width="50%">
      <a href="docs/assets/screenshots/report-desktop.png"><img src="docs/assets/screenshots/report-desktop.png" alt="CivicLens two-column AI Reporting Studio with Mint editorial guidance rail, connected three-step stepper, photo upload zone, and voice note selector" width="100%" /></a><br/>
      <sub><strong>AI Reporting Studio</strong> (<code>/report</code>) — 2-column wizard &amp; guidance rail</sub>
    </td>
  </tr>
  <tr>
    <td align="center" width="50%">
      <a href="docs/assets/screenshots/moderator-desktop.png"><img src="docs/assets/screenshots/moderator-desktop.png" alt="CivicLens Moderator Triage Workspace on the Duplicate Review tab with pinned Duplicate Comparison spotlight comparing dl-rh-004 and dl-wl-003" width="100%" /></a><br/>
      <sub><strong>Moderator Workbench</strong> (<code>/moderator</code>) — Duplicate Review &amp; pinned comparison</sub>
    </td>
    <td align="center" width="50%">
      <a href="docs/assets/screenshots/timeline-desktop.png"><img src="docs/assets/screenshots/timeline-desktop.png" alt="CivicLens Issue Accountability Timeline for hr-gg-002 water main overflow showing connected vertical events, AI Decision provenance popover trigger, evidence gallery, and issue details rail" width="100%" /></a><br/>
      <sub><strong>Accountability Timeline</strong> (<code>/issues/hr-gg-002</code>) — Connected spine &amp; evidence gallery</sub>
    </td>
  </tr>
</table>

<details>
<summary><strong>More Views — Sign In &amp; Civic Analyst Drawer</strong></summary>

<table>
  <tr>
    <td align="center" width="50%">
      <a href="docs/assets/screenshots/sign-in-desktop.png"><img src="docs/assets/screenshots/sign-in-desktop.png" alt="CivicLens Sign In page with centered segmented control, Cognito info notice, and compact horizontal demo persona rows for Resident, Moderator, and Analyst" width="100%" /></a><br/>
      <sub><strong>Sign In &amp; Demo Personas</strong> (<code>/sign-in</code>) — Segmented auth form &amp; persona rows</sub>
    </td>
    <td align="center" width="50%">
      <a href="docs/assets/screenshots/map-analyst-drawer.png"><img src="docs/assets/screenshots/map-analyst-drawer.png" alt="CivicLens floating Civic Analyst Drawer over blurred Deep Navy map scrim showing duplicate noise reduction and SLA aging bucket bar chart" width="100%" /></a><br/>
      <sub><strong>Civic Analyst Drawer</strong> (<code>/map</code>) — Floating analytics panel &amp; SLA aging chart</sub>
    </td>
  </tr>
</table>

</details>

<details>
<summary><strong>Preview included editorial evidence vectors (5 SVGs in <code>public/seed-evidence/</code>)</strong></summary>

| Pothole | Drainage | Garbage | Streetlight | Water Leakage |
| :---: | :---: | :---: | :---: | :---: |
| <img src="public/seed-evidence/pothole-preview.svg" width="150" alt="Pothole evidence illustration" /> | <img src="public/seed-evidence/drainage-preview.svg" width="150" alt="Drainage evidence illustration" /> | <img src="public/seed-evidence/garbage-preview.svg" width="150" alt="Garbage evidence illustration" /> | <img src="public/seed-evidence/streetlight-preview.svg" width="150" alt="Streetlight evidence illustration" /> | <img src="public/seed-evidence/water-leak-preview.svg" width="150" alt="Water leakage evidence illustration" /> |

</details>

### Responsive &amp; Bilingual Experience (Mobile &amp; Hindi)

All layouts adapt down to `390×844` mobile viewports with zero horizontal overflow, and toggle cleanly between English and Hindi (`Noto Sans Devanagari`, Western `0–9` numerals).

<table>
  <tr>
    <td align="center" width="24%">
      <a href="docs/assets/screenshots/landing-mobile.png"><img src="docs/assets/screenshots/landing-mobile.png" alt="CivicLens landing page rendered on a 390 by 844 mobile viewport with zero horizontal overflow" width="200" /></a><br/>
      <sub><strong>Landing (Mobile)</strong><br/><code>390×844</code></sub>
    </td>
    <td align="center" width="24%">
      <a href="docs/assets/screenshots/map-mobile.png"><img src="docs/assets/screenshots/map-mobile.png" alt="CivicLens Civic Intelligence Map on a 390 by 844 mobile viewport showing compact floating search card, cluster map, and bottom summary bar" width="200" /></a><br/>
      <sub><strong>Intelligence Map (Mobile)</strong><br/><code>390×844</code></sub>
    </td>
    <td align="center" width="52%">
      <a href="docs/assets/screenshots/dashboard-hi-desktop.png"><img src="docs/assets/screenshots/dashboard-hi-desktop.png" alt="CivicLens Resident Dashboard switched to Hindi showing Devanagari UI labels, KPI cards, and scoped cluster chart with Western numerals" width="100%" /></a><br/>
      <sub><strong>Resident Dashboard (Hindi · <code>हिं</code>)</strong><br/><code>1440×900</code> · <code>Noto Sans Devanagari</code></sub>
    </td>
  </tr>
</table>

See [`docs/assets/screenshots/README.md`](docs/assets/screenshots/README.md) for the complete asset manifest and capture notes.

---

## Why CivicLens

When a deep pothole, overflowing drain, or broken streetlight persists in Delhi NCR, multiple residents report the same problem across separate municipal channels (`MCD`, `PWD`, `DJB`, `NDMC`, `DDA`, `Noida Authority`, `GMDA`). Instead of building stronger proof, those submissions scatter as isolated duplicates—obscuring severity, multiplying triage work, and leaving citizens with no way to confirm whether a closed ticket was actually resolved.

CivicLens solves this with the **Evidence-to-Accountability Engine**:

- **Duplicate convergence instead of fragmented tickets:** Nearby, semantically similar reports in English, Hindi, or Hinglish merge around **one canonical civic issue** with preserved provenance.
- **Evidence provenance & explainability:** Every AI extraction persists its model ID, prompt version, execution mode (`live_aws` or `demo_fallback`), confidence score, contributing factors, and human overrides—inspectable behind `"Why?"` popovers.
- **Human-owned moderation:** AI advises; moderators decide. Merges, unmerges, splits, category/severity overrides, and closing-photo checks are transactional, reversible, and auditable.
- **Transparent resolution tracking:** Residents can add idempotent `+1` confirmations (kept strictly separate from evidence report counts), inspect resolution proof, and reopen unresolved issues back into triage.

---

## How It Works

The product workflow is designed so automated AI steps are **advisory suggestions** and final linking, status transitions, and reversals belong to **residents and human moderators**. In the current hosted demo, AI runs in deterministic mock mode; live Bedrock and Transcribe processing is not enabled.

```mermaid
flowchart LR
    A["Resident Report<br/>(Photo · Voice hi-IN/en-IN · Text)"]

    subgraph AI["Automated AI Suggestions (Advisory)"]
        B["AI Analysis<br/>Transcribe Batch + Bedrock Nova Lite<br/>(Zod-validated extraction & provenance)"]
        C["Hybrid Duplicate Detection<br/>Geo radius + 1024-d cosine + category + time<br/>&ge;0.88 auto · 0.60–0.87 prompt · &lt;0.60 new"]
    end

    D["Canonical Civic Issue<br/>(Evidence Graph record)"]

    subgraph Human["Human-Owned Decisions"]
        E["Resident Confirmation<br/>(+1 Confirm/Attach or File Separate,<br/>Unlink auto-linked report)"]
        F["Human Moderation<br/>(Merge · Unmerge · Split · AI Override ·<br/>Advisory Closing-Photo Check)"]
    end

    G["Public Accountability Timeline<br/>(Original HI ↔ EN · Resolution Proof · Reopen)"]

    A --> B --> C
    C -->|"New or Auto-link"| D
    C -.->|"0.60–0.87 match"| E --> D
    D --> F --> G
    G -.->|"Not Actually Fixed"| F
```

---

## Key Features

| Area | Capabilities |
| --- | --- |
| **Resident Dashboard** (`/dashboard`) | Floating rounded Deep Navy navigation shell, dimensional 4-KPI row with explicit scope tooltips, strictly resident-scoped `Your Activity — Linked Clusters` Recharts breakdown (no synthetic trends), vertical activity timeline, and searchable/filterable tracking tables. |
| **AI Reporting Studio** (`/report`) | Two-column studio with Mint editorial guidance rail, live synced 3-step checklist, connected horizontal stepper, drag-and-drop photo capture (client-side EXIF stripping, `<= 1.5 MB` compression target, `5 MB` hard cap), `MediaRecorder` / audio upload fallback, MapLibre pin picker, editable transcript gate, and `"Hide Name Publicly"` privacy toggle. |
| **Civic Intelligence Map** (`/map`) | Split workbench pairing a clustered MapLibre GL JS vector map (OpenFreeMap `positron`, single-font glyph stack, severity halo rings, hover/selected pin states, heatmap overlay) with a persistent contextual **Intelligence Panel** (live severity distribution bar, active ward hotspots, issue feed, embedded detail view), floating **Liquid Glass** toolbar, WebGL2 fallback list, and floating **Analyst Drawer** (Recharts SLA aging, category & agency charts). |
| **Evidence Graph & Deduplication** | PostGIS `geography(Point, 4326)` GiST spatial pre-filter (`60–120 m` category radii) + `pgvector` HNSW `1024`-dim cosine similarity (`cohere.embed-multilingual-v3` primary, `amazon.titan-embed-text-v2:0` fallback, `embedding_model` guard), mirrored locally via Haversine + cosine parity. |
| **Moderator Workbench** (`/moderator`) | Role-gated (`moderators`) `7/5` split workspace with 5 bounded queue tabs (`Needs Verification`, `Duplicate Review`, `Reopened`, `High Severity`, `Merged History`), thumbnail rows, pinned `Duplicate Comparison` spotlight, transactional reversible **Merge / Unmerge / Split** backed by `issue_merges` snapshots, optimistic concurrency (`409` conflict recovery), AI overrides, and advisory closing-photo review. |
| **Accountability Timeline** (`/issues/[id]`) | Breadcrumb header, flipped `8/4` layout with a cohesive connected vertical timeline card, sticky `Evidence (N)` thumbnail gallery with floating preview modal, `Issue Details` key-value rail, HI↔EN toggle, `"Why?"` AI provenance popover, idempotent `+1 Confirm / Follow`, resolution proof card, and resident reopen dialog. |
| **Bilingual & Accessible UI** | Full English and Hindi (`Noto Sans Devanagari`, `line-height >= 1.5`, Western `0–9` numerals), skip-to-content links (`#main-content`), single-RAF Lenis + GSAP `ScrollTrigger` sync (`respectReducedMotion: true`), `data-lenis-prevent` nested scrolling, and responsive layouts from `320px` to `1440px`. |

> **Seeded Delhi NCR Demo Fixtures** *(offline demo dataset, not live production metrics)*: `6` NCR hubs · `54` reports / `54` evidence items · `22` canonical issues (`21` active + `1` merged `dl-cp-004-merged`) · `74` timeline events · `32` confirmations.

---

## Architecture

UI components and route handlers never import `@aws-sdk/*` directly. All I/O routes through **6 hexagonal port interfaces** (`src/core/ports/index.ts`), switching cleanly between implemented local adapters and implemented AWS adapters via environment flags.

```mermaid
flowchart LR
    Users["Residents · Demo Personas · Public"]
    Hosting["AWS Amplify Gen 3 Hosting<br/>(Next.js SSR · ap-south-1)"]
    App["Next.js 16.5.3 App Router<br/>(React 19 · MapLibre · Lenis)"]
    Ports["Hexagonal Ports & Adapters"]
    DB["Neon PostgreSQL 18<br/>(Singapore · pooled app connection)"]
    Geo["PostGIS 3.6.4 + pgvector 0.8.7"]
    MockAI["Deterministic Mock AI<br/>(AI_MODE=mock)"]
    LocalAuth["HMAC Demo Personas<br/>(AUTH_MODE=local)"]
    LocalStorage["Local Storage Adapter<br/>(hosted uploads unavailable)"]
    Users --> Hosting --> App --> Ports
    Ports --> DB --> Geo
    Ports --> MockAI
    Ports --> LocalAuth
    Ports --> LocalStorage
    subgraph Deferred["Implemented integrations — not active in hosted demo"]
      Cognito["Amazon Cognito"]
      S3["Amazon S3"]
      Lambda["AWS Lambda AI Pipeline"]
      Bedrock["Amazon Bedrock"]
      Transcribe["Amazon Transcribe"]
      Aurora["Aurora PostgreSQL Serverless v2"]
    end
```


### Adapter Implementation vs. Provisioning Status

| Subsystem | Hosted demo configuration | Status |
| --- | --- | --- |
| **Hosting** | AWS Amplify Gen 3 SSR (`ap-south-1`) | **Active** |
| **Database** | Neon PostgreSQL 18 via Drizzle (`DATA_SOURCE=aws`) | **Active**; seeded demo records |
| **Geospatial & vectors** | PostGIS 3.6.4 + pgvector 0.8.7 | **Enabled** |
| **AI & Voice** | Deterministic mock (`AI_MODE=mock`) | **Demo mode**; Bedrock/Transcribe deferred |
| **Auth / RBAC** | HMAC demo persona cookies (`AUTH_MODE=local`) | **Demo mode**; Cognito deferred |
| **Evidence storage** | Local adapter (`STORAGE_MODE=local`) | **Limited**; hosted uploads unavailable; S3 deferred |

> **Demo safety note:** The hosted environment explicitly enables `ALLOW_DEMO_FALLBACK=true` so mock/local adapters can run. This configuration is not production-ready for public submissions or sensitive resident data.

For deep architectural detail, security/privacy model, API constraints, and `ap-south-1` cost estimates, see **[docs/architecture.md](docs/architecture.md)**.

---

## Technology Stack

**Frontend & Motion**
<p>
  <img src="https://img.shields.io/badge/Next.js-16.5.3-0F1E3A?style=flat-square&logo=next.js&logoColor=white" alt="Next.js" />
  <img src="https://img.shields.io/badge/React-19.3.1-0F1E3A?style=flat-square&logo=react&logoColor=61DAFB" alt="React" />
  <img src="https://img.shields.io/badge/TypeScript-5.9.3-1D4ED8?style=flat-square&logo=typescript&logoColor=white" alt="TypeScript" />
  <img src="https://img.shields.io/badge/Tailwind_CSS-4.3.5-115E48?style=flat-square&logo=tailwindcss&logoColor=white" alt="Tailwind CSS" />
  <img src="https://img.shields.io/badge/shadcn%2Fui-Radix-0F1E3A?style=flat-square" alt="shadcn/ui Radix" />
  <img src="https://img.shields.io/badge/MapLibre_GL-6.23.1-1D4ED8?style=flat-square" alt="MapLibre GL" />
  <img src="https://img.shields.io/badge/Recharts-3.11.3-115E48?style=flat-square" alt="Recharts" />
  <img src="https://img.shields.io/badge/GSAP-3.15.1-0F1E3A?style=flat-square" alt="GSAP" />
  <img src="https://img.shields.io/badge/Lenis-1.3.32-0F1E3A?style=flat-square" alt="Lenis" />
</p>

**Cloud, AI & Data**
<p>
  <img src="https://img.shields.io/badge/AWS_Amplify_Gen_3-Hosting-0F1E3A?style=flat-square&logo=awsamplify&logoColor=FF9900" alt="AWS Amplify Gen 3 Hosting" />
  <img src="https://img.shields.io/badge/Neon-PostgreSQL_18-115E48?style=flat-square&logo=postgresql&logoColor=white" alt="Neon PostgreSQL" />
  <img src="https://img.shields.io/badge/PostGIS-3.6.4-1D4ED8?style=flat-square" alt="PostGIS" />
  <img src="https://img.shields.io/badge/pgvector-0.8.7-1D4ED8?style=flat-square" alt="pgvector" />
  <img src="https://img.shields.io/badge/Bedrock_·_Transcribe-Implemented%2FDeferred-64748B?style=flat-square" alt="Bedrock and Transcribe deferred" />
  <img src="https://img.shields.io/badge/Drizzle_ORM-0.45.4-0F1E3A?style=flat-square" alt="Drizzle ORM" />
  <img src="https://img.shields.io/badge/Zod-4.6.7-1D4ED8?style=flat-square" alt="Zod" />
</p>

**Quality & Testing**
<p>
  <img src="https://img.shields.io/badge/Vitest-5.1.2-115E48?style=flat-square&logo=vitest&logoColor=white" alt="Vitest" />
  <img src="https://img.shields.io/badge/Playwright-1.66.1-0F1E3A?style=flat-square" alt="Playwright" />
  <img src="https://img.shields.io/badge/ESLint-9.39.5-1D4ED8?style=flat-square&logo=eslint&logoColor=white" alt="ESLint" />
</p>

---

## Getting Started

### Prerequisites
- **Node.js** `22+` (`24` recommended to match Amplify Hosting SSR)
- **npm** (use `npm install`; the current Amplify build uses this to work around an upstream bundled dependency lockfile mismatch)
- *No AWS account or Docker required for local demo mode.*

### Installation & Local Run

```bash
git clone https://github.com/Firecoding888/civiclens.git
cd civiclens
npm install
cp .env.example .env.local
npm run dev
```

Open **`http://localhost:3000`**. All routes work offline with seeded Delhi NCR fixtures (`ALLOW_DEMO_FALLBACK=true`).

### Local Demo Personas (`/sign-in` when `AUTH_MODE=local`)

| Persona | Name | Role Group | Default Route |
| --- | --- | --- | --- |
| `resident` | Aarav Mehta | `residents` | `/dashboard` |
| `moderator` | Priya Sharma | `moderators` | `/moderator` |
| `analyst` | Rohan Verma | `analysts` | `/map` |

### Application Routes

| Route | Access | Description |
| --- | --- | --- |
| `/` | Public | Editorial landing page with `3→1` convergence diagram & live impact counters |
| `/map` | Public | Civic Intelligence Map split workbench, Liquid Glass toolbar & Analyst Drawer |
| `/issues/[id]` | Public | Accountability Timeline, `Evidence (N)` gallery, `+1 Confirm` & reopen flow |
| `/sign-in` | Public | Cognito Auth form (`AUTH_MODE=cognito`) or one-click demo personas (`AUTH_MODE=local`) |
| `/dashboard` | Resident | Personal submissions, scoped cluster chart, activity feed & tracking tables |
| `/report` | Authenticated | 2-column AI Reporting Studio (photo, voice, text, pin picker & dedup check) |
| `/moderator` | Moderator | Role-gated triage workbench, duplicate spotlight & Merge/Unmerge/Split |
| `/api/health` | Public / Token | Minimal status JSON (`?probe=live` requires `HEALTH_PROBE_TOKEN`) |
| `/design-system` | Internal QA | Component & token sandbox *(intentionally excluded from user-facing navigation)* |

### Environment Configuration

| Variable | Local default | Hosted demo value |
| --- | --- | --- |
| `DATA_SOURCE` | `local` | `aws` (Neon PostgreSQL adapter) |
| `AI_MODE` | `mock` | `mock` |
| `STORAGE_MODE` | `local` | `local` (hosted uploads unavailable) |
| `AUTH_MODE` | `local` | `local` (demo persona cookies) |
| `ALLOW_DEMO_FALLBACK` | `true` | `true` |
| `ENABLE_AURORA` | `false` | `false` |
| `DATABASE_URL` | local/optional | Amplify Gen 3 sensitive environment variable |
| `SESSION_SECRET` | local/optional | Amplify Gen 3 sensitive environment variable |

See [`.env.example`](.env.example) for the complete list of optional AWS, Cognito, and MapLibre style variables. Never store `SESSION_SECRET`, `HEALTH_PROBE_TOKEN`, `AURORA_SECRET_ARN`, `AURORA_CLUSTER_ARN`, or AWS credentials in `NEXT_PUBLIC_*`, `amplify.yml`, or Git.

---

## Project Structure

```text
civiclens/
├── amplify/                    # Amplify Gen 2 backend definitions (not active in hosted demo)
│   ├── auth/                   # Cognito user pool & role groups
│   ├── custom/aurora.ts        # Aurora PostgreSQL Serverless v2 CDK construct
│   ├── functions/              # ai-pipeline & health-probe Lambdas
│   └── storage/                # S3 evidence bucket rules
├── docs/                       # Architecture, demo script & deployment runbooks
│   ├── assets/screenshots/     # Verified desktop, mobile & Hindi PNG captures + manifest
│   └── runbooks/               # Sandbox bootstrap reference
├── drizzle/                    # SQL migrations (PostGIS + pgvector)
├── e2e/                        # Playwright E2E smoke suite
├── public/seed-evidence/       # 5 editorial SVG evidence illustrations
├── scripts/                    # seed.ts, smoke-aws.ts, verify-db-extensions.ts
├── src/
│   ├── app/                    # Next.js App Router pages & API route handlers
│   ├── components/             # Feature UI (auth, dashboard, map, report, issues, moderator, ui)
│   ├── core/                   # Hexagonal domain logic, ports, seed & local/postgres adapters
│   ├── db/                     # Drizzle schema & connection wiring
│   ├── lib/                    # i18n (EN/HI), auth guards, civic-styles, gsap-setup
│   └── proxy.ts                # Lightweight route gating
├── tests/                      # Infra, AI pipeline & adapter parity suites
├── amplify.yml                 # Classic Amplify Hosting build spec (Gen 3 uses its own build settings)
└── .env.example                # Safe local defaults & documented AWS keys
```

---

## Testing & Quality

All scripts are defined in [`package.json`](package.json):

```bash
npm run typecheck           # Strict TypeScript check (tsc --noEmit)
npm run typecheck:amplify   # Amplify Gen 2 backend type check
npm run lint                # ESLint flat-config check
npm test                    # Vitest unit, component, infra & adapter parity tests
npm run test:e2e            # Playwright E2E smoke tests (requires Chromium)
npm run build               # Production Next.js Turbopack build
```

Useful database & seed commands:

```bash
npm run seed                # Seed local store or PostgreSQL
npm run seed:reset          # Reset & re-seed Delhi NCR fixtures
npm run db:generate         # Generate Drizzle SQL migrations
npm run db:migrate          # Apply Drizzle migrations
npm run verify:db-extensions # Check pgcrypto, postgis & pgvector >= 0.8.0
npm run smoke:aws           # Live AWS smoke checks (requires provisioned stack)
```

> **Note:** In the current development environment, all unit/component/infra/parity suites, TypeScript checks, ESLint, and `next build` pass on `main`. Playwright Chromium execution requires installing browser binaries (`npx playwright install chromium`) locally or in CI.

---

## Deployment

### Hosted demo

- **Application:** [https://civiclens-b3read.amplify.app](https://civiclens-b3read.amplify.app)
- **Hosting:** AWS Amplify Gen 3, production environment, `ap-south-1`.
- **Database:** Neon PostgreSQL 18 in `aws-ap-southeast-1` (Singapore), using a pooled application connection. PostGIS 3.6.4 and pgvector 0.8.7 are enabled.
- **Health check:** [`/api/health`](https://civiclens-b3read.amplify.app/api/health) reports the active adapter modes.

### Current hosted configuration and limitations

| Capability | Hosted status |
| --- | --- |
| Next.js SSR hosting | Active on Amplify Gen 3 |
| PostgreSQL reads/writes | Active on Neon; seeded demo data loaded |
| PostGIS / pgvector | Extensions enabled |
| AI extraction and embeddings | Mock mode; no live Bedrock invocation |
| Resident/moderator sign-in | Local HMAC demo personas; no Cognito authentication |
| Evidence uploads | Local storage adapter; uploads unavailable on hosted filesystem |
| Aurora / S3 / Lambda / Transcribe / Bedrock | Implemented or planned integrations, not active in this deployment |

This is a **hackathon demonstration deployment**, not a production service for real resident reports or sensitive personal information. Do not submit sensitive or personally identifying information.

For future AWS integration work, see **[docs/deployment-runbook.md](docs/deployment-runbook.md)** and **[docs/runbooks/aws-deployment.md](docs/runbooks/aws-deployment.md)**. These runbooks describe target integrations and do not mean those services are currently provisioned.

---

## Roadmap

- [x] **v1.0 — Hackathon MVP:** Core architecture, local & AWS hexagonal adapters, Auth/RBAC, Resident Dashboard, MapLibre map, AI Reporting Assistant, Duplicate Detection, Evidence Timeline, Moderator Workbench, tests, and docs.
- [x] **v1.1 — Premium UI/UX Polish:** Editorial design tokens, upgraded evidence SVGs, landing `3→1` Bezier convergence diagram, scoped Resident impact chart, Moderator `7/5` workbench, Map split workbench + Liquid Glass toolbar + OpenFreeMap glyph fix, 2-column Reporting Studio, Sign-In redesign, floating rounded drawers/dialogs/sidebar, Timeline `8/4` gallery layout, and single-RAF motion hygiene.
- [x] **Hosted Hackathon Demo:** Deployed Next.js SSR to AWS Amplify Gen 3 (`ap-south-1`), connected Neon PostgreSQL, enabled PostGIS and pgvector, loaded seeded Delhi NCR records, and verified public health, landing, map, issue detail, and API routes.
- [ ] **Production Readiness:** Enable Cognito authentication and S3 evidence storage, validate secure uploads, integrate live Bedrock/Transcribe only after permissions and credit/cost eligibility are confirmed, tighten demo fallback settings, and complete browser E2E/security testing.

---

## Contributing

Contributions and hackathon review feedback are welcome:

1. Fork the repository and create a feature branch from `main`.
2. Keep backend/UI concerns separated through `src/core/ports/`—never import `@aws-sdk/*` inside React components.
3. Keep English and Hindi strings synchronized in `src/lib/i18n/dictionaries.ts` and preserve `prefers-reduced-motion` and `data-lenis-prevent` behavior.
4. Run `npm run typecheck`, `npm run typecheck:amplify`, `npm run lint`, `npm test`, and `npm run build` before opening a pull request.
5. Never commit `.env*` secrets, `amplify_outputs.json`, `.local-data/`, or credentials.

---

## License

Released under the **[MIT License](LICENSE)** © 2026 CivicLens Contributors.

## Acknowledgements

- **AWS Amplify Gen 3 Hosting** (live demo), with future integration code for **Amazon Cognito**, **Amazon S3**, **AWS Lambda**, **Amazon Bedrock**, **Amazon Transcribe**, and **Aurora PostgreSQL Serverless v2**
- **MapLibre GL JS** & **OpenFreeMap** (`positron` vector basemap)
- **Next.js**, **React**, **Tailwind CSS**, **shadcn/ui (Radix)**, **Drizzle ORM**, **Recharts**, **GSAP**, and **Lenis**
- Fonts: **Fraunces**, **Plus Jakarta Sans**, and **Noto Sans Devanagari**
