# CivicLens

**Turn duplicate civic complaints into one verified, auditable issue — built for the AWS Amplify Your Ideas hackathon.**

CivicLens is a bilingual (English + Hindi / Hinglish) civic intelligence web application for Delhi NCR built on **Next.js `16.5.3`**, **React `19.3.1`**, **TypeScript `5.9.3`**, **AWS Amplify Gen 2 (`@aws-amplify/backend@1.25.1`)**, **Aurora PostgreSQL Serverless v2** (`postgis` + `pgvector`), **Amazon Bedrock**, **Amazon Transcribe**, **Amazon S3**, and **MapLibre GL JS (`6.23.1`)**.

---

## Problem Statement

When a deep pothole, overflowing drain, or broken streetlight persists in Delhi NCR, dozens of residents submit separate reports across disconnected municipal channels (`MCD`, `PWD`, `DJB`, `NDMC`, `DDA`, `Noida Authority`, `GMDA`). Instead of strengthening the case for action, those reports fragment into isolated duplicates — obscuring true severity, slowing triage, and leaving residents with zero visibility into whether a closure was actually fixed.

## Core Innovation — Evidence-to-Accountability Engine

Multiple resident reports converge into **one canonical civic issue** with a transparent, append-only Evidence-to-Accountability timeline:

1. **Multimodal Intake (`/report`):** Residents submit photo, voice (`hi-IN` / `en-IN` via **Amazon Transcribe Batch**), and English/Hindi/Hinglish text. Uploads bypass Next.js SSR via direct-to-S3 presigned URLs.
2. **Structured AI Extraction (`civiclens-ai-pipeline`):** **Amazon Bedrock** (`amazon.nova-lite-v1:0` via `ConverseCommand` with strict tool schema & Zod validation) classifies category, severity, jurisdiction routing hint, and English normalization while preserving the original HI/Hinglish text.
3. **Hybrid Spatial + Multilingual Deduplication:** Combines `geography(Point, 4326)` proximity (`CATEGORY_RADII`), **1024-dim cross-lingual embeddings** (`cohere.embed-multilingual-v3` or fallback `amazon.titan-embed-text-v2:0` via `InvokeModelCommand`), category match, and temporal decay into **3 confidence bands**:
   - `>= 0.88` (`auto_link`) — attaches evidence automatically with an unlink escape hatch.
   - `0.60–0.87` (`confirm_prompt`) — prompts the resident to confirm `"+1 Confirm & Attach My Evidence"` or create a separate issue.
   - `< 0.60` (`new_issue`) — creates a new canonical issue.
4. **Unified Accountability Timeline (`/issues/[id]`):** Public timeline with HI↔EN toggle, `"Why?"` AI provenance popovers, `"Verified Resident"` privacy masking, idempotent `"+1 Confirm / Follow"`, and `"Not Actually Fixed — Reopen"` accountability.
5. **Reversible Moderation (`/moderator`):** Role-gated moderators review flagged clusters, perform transactional **Merge / Unmerge / Split** operations backed by `issue_merges` snapshots, override AI tags, and run advisory closing-photo verification checks.

On the seeded Delhi NCR dataset (**`6` hubs**, **`54` reports / `54` evidence items**, **`22` canonical issues**: `21` active + `1` merged), convergence yields a **`61%` duplicate noise reduction**.

---

## Routes Overview

| Route | Access | Purpose |
|---|---|---|
| `/` | Public | Editorial landing page, EN/HI toggle, live duplicate noise-reduction KPI, and Rajiv Chowk `dl-rd-001` (`3→1`) preview |
| `/map` | Public | Interactive MapLibre Delhi NCR clusters, jurisdiction filter chips, and collapsible **Analyst Drawer** (heatmap, SLA aging, consolidation metrics) |
| `/issues/[id]` | Public | Unified Evidence-to-Accountability timeline, HI↔EN toggle, `"Why?"` AI provenance, `"+1 Confirm / Follow"`, and reopen action |
| `/sign-in` | Public | Local demo persona buttons (`AUTH_MODE=local`) or Amazon Cognito sign-in (`AUTH_MODE=cognito`) |
| `/dashboard` | Resident | Personal submissions, followed/confirmed issues, and `"Hide Name Publicly"` privacy control |
| `/report` | Authenticated | 3-step AI Reporting Assistant (photo/voice/text intake, Bedrock extraction, duplicate check & submit) |
| `/moderator` | Moderator | Role-gated triage queue, Merge / Unmerge / Split dialogs, AI override, and advisory closing-photo verification |
| `/api/health` | Public / Token | Minimal 6-key status JSON (`GET /api/health`) and token-gated live AWS probe (`?probe=live`) |
| `/design-system` | Public | Shared UI tokens and component reference sandbox |

---

## Local Zero-AWS Quickstart

CivicLens runs completely offline with zero AWS credentials or Docker required.

**Prerequisites:** Node.js `22+` (`24` recommended to match Amplify Hosting SSR) and `npm`.

```bash
npm ci
cp .env.example .env.local
npm run dev
```

Open `http://localhost:3000`. The default `.env.example` boots in local seeded mode (`DATA_SOURCE=local`, `AI_MODE=mock`, `STORAGE_MODE=local`, `AUTH_MODE=local`, `ALLOW_DEMO_FALLBACK=true`) with full map clustering, mock AI extraction, duplicate scoring, timeline actions, and reversible moderation backed by an isolated local store.

---

## Environment Modes Matrix

Each subsystem is decoupled behind hexagonal Ports & Adapters and configured independently:

| Variable | Local / Demo Default | Live AWS Value | Notes |
|---|---|---|---|
| `DATA_SOURCE` | `local` | `postgres` | Seeded JSON store vs Drizzle ORM (`aws-data-api/pg` Aurora Data API or `pg`) |
| `AI_MODE` | `mock` | `bedrock` | Deterministic local extractor/embeddings vs `civiclens-ai-pipeline` (Bedrock + Transcribe) |
| `STORAGE_MODE` | `local` | `s3` | Local filesystem upload store vs direct-to-S3 presigned PUT/GET |
| `AUTH_MODE` | `local` | `cognito` | HMAC-signed cookie persona sessions (`SESSION_SECRET`) vs Amazon Cognito groups |
| `ALLOW_DEMO_FALLBACK` | `true` | **`false`** | **Fail-closed production guard:** `NODE_ENV=production` rejects local/mock modes unless explicitly set to `true` |

Additional non-secret runtime/build keys allowlisted in [`amplify.yml`](amplify.yml) (19 total): `AWS_REGION`, `BEDROCK_REGION`, `BEDROCK_VISION_MODEL_ID`, `BEDROCK_EMBED_MODEL_ID`, `AI_PIPELINE_FUNCTION_NAME`, `BEDROCK_STRICT_TOOLS`, `AURORA_DATABASE_NAME`, `AURORA_MIN_ACU`, `EVIDENCE_BUCKET_NAME`, `ALLOWED_CORS_ORIGINS`, `NEXT_PUBLIC_MAP_STYLE_URL`, `NEXT_PUBLIC_COGNITO_USER_POOL_ID`, `NEXT_PUBLIC_COGNITO_CLIENT_ID`, and `NEXT_PUBLIC_COGNITO_REGION`.

> **Security note:** Never place `SESSION_SECRET`, `HEALTH_PROBE_TOKEN`, `AURORA_SECRET_ARN`, `AURORA_CLUSTER_ARN`, or AWS credentials in `NEXT_PUBLIC_*`, `amplify.yml`, or committed files.

---

## Local Demo Personas

When `AUTH_MODE=local`, sign in via the persona selector on `/sign-in` (backed by `/api/auth/persona`). No passwords are used in local demo mode.

| Persona Key | Display Name | Role Group | Badge Label (EN / HI) | Default Redirect |
|---|---|---|---|---|
| `resident` | Aarav Mehta | `residents` | Resident / निवासी | `/dashboard` |
| `moderator` | Priya Sharma | `moderators` | Moderator / मॉडरेटर | `/moderator` |
| `analyst` | Rohan Verma | `analysts` | Analyst / विश्लेषक | `/map` |

---

## Scripts & Verification Commands

| Command | Purpose |
|---|---|
| `npm run dev` | Start Next.js `16.5.3` development server |
| `npm run typecheck` | Strict TypeScript check (`tsc --noEmit`) |
| `npm run typecheck:amplify` | Type-check Amplify Gen 2 backend (`amplify/tsconfig.json`) |
| `npm run lint` | ESLint flat-config lint check |
| `npm test` | Run Vitest (`5.1.2`) unit, component, infra, and adapter parity suites |
| `npm run test:e2e` | Run Playwright (`1.66.1`) end-to-end smoke tests against local demo mode |
| `npm run build` | Production Turbopack build (`next build`) |
| `npm run seed` | Seed local store or PostgreSQL with Delhi NCR fixtures |
| `npm run seed:reset` | Reset and re-seed Delhi NCR fixtures cleanly |
| `npm run verify:db-extensions` | Enable/verify `pgcrypto`, `postgis`, and `pgvector >= 0.8.0` on Aurora via Data API |
| `npm run smoke:aws` | Run live AWS smoke checks (add `-- --roundtrip` for S3 PUT/HEAD/DELETE) |

---

## Documentation

- [Architecture & Cost Breakdown (`docs/architecture.md`)](docs/architecture.md) — Mermaid system diagram, hexagonal Ports & Adapters, AWS AI/media constraints, security/privacy model, and itemized `ap-south-1` cost estimates
- [Under-3-Minute Demo Script (`docs/demo-script.md`)](docs/demo-script.md) — Reproducible timestamped hackathon walkthrough (`0:00–2:55`)
- [Production Deployment Runbook (`docs/deployment-runbook.md`)](docs/deployment-runbook.md) — Step-by-step Amplify Hosting + Aurora Serverless v2 `ap-south-1` deployment, verification, and teardown guide
- [AWS Sandbox Bootstrap Runbook (`docs/runbooks/aws-deployment.md`)](docs/runbooks/aws-deployment.md) — Phase 2 `ampx sandbox` bootstrap and troubleshooting reference
- [License (`LICENSE`)](LICENSE) — MIT License (`2026 CivicLens Contributors`)
