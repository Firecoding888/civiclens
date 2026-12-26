# CivicLens Architecture & AWS Cost Breakdown

CivicLens combines **Next.js `16.5.3` (App Router)**, **React `19.3.1`**, and **TypeScript `5.9.3`** on **AWS Amplify Hosting (SSR)** with a **hybrid AWS Amplify Gen 2 (`@aws-amplify/backend@1.25.1`) + Aurora PostgreSQL Serverless v2** backend in **`ap-south-1` (Mumbai)**. Zero VPC NAT gateways or RDS Proxy instances are required because database calls use the **Aurora RDS Data API** over HTTPS/IAM.

---

## 1. System Architecture Diagram

```mermaid
flowchart LR
    Users["Residents, Moderators & Public Visitors"]
    AmplifySSR["Amplify Hosting SSR (Next.js 16.5.3 + Lenis 1.3.32 + MapLibre 6.23.1)"]
    Ports["Hexagonal Ports & Adapters (env-flag router)"]

    subgraph AWS["Live AWS Mode (ap-south-1)"]
        Cognito["Amazon Cognito (residents / moderators / analysts)"]
        S3["Amazon S3 (evidence/raw/*, audio/uploads/*, evidence/public/*)"]
        Lambda["Lambda civiclens-ai-pipeline"]
        Transcribe["Amazon Transcribe Batch (hi-IN / en-IN)"]
        Bedrock["Amazon Bedrock (Nova Lite ConverseCommand + Cohere v3 / Titan v2 InvokeModelCommand)"]
        Aurora["Aurora PostgreSQL Serverless v2 (RDS Data API, postgis + pgvector)"]
    end

    subgraph Local["Local Zero-AWS Fallback (ALLOW_DEMO_FALLBACK=true)"]
        LocalAuth["HMAC Cookie Sessions (AUTH_MODE=local)"]
        LocalStore["Seeded JSON Store & Uploads (DATA_SOURCE=local / STORAGE_MODE=local)"]
        MockAI["Deterministic Extractor & Embeddings (AI_MODE=mock)"]
    end

    Users -->|"HTTPS"| AmplifySSR
    Users -.->|"Direct Presigned PUT (avoids 6 MB SSR limit)"| S3
    AmplifySSR --> Ports
    Ports -->|"AUTH_MODE=cognito"| Cognito
    Ports -->|"STORAGE_MODE=s3"| S3
    Ports -->|"AI_MODE=bedrock (lambda:InvokeFunction)"| Lambda
    Ports -->|"DATA_SOURCE=aws (drizzle-orm/aws-data-api/pg or node-postgres)"| Aurora
    Lambda --> Transcribe
    Lambda --> Bedrock
    Lambda --> S3
    Transcribe --> S3
    Ports -.->|"AUTH_MODE=local"| LocalAuth
    Ports -.->|"DATA_SOURCE=local / STORAGE_MODE=local"| LocalStore
    Ports -.->|"AI_MODE=mock"| MockAI
```

---

## 2. Hexagonal Ports & Adapters

UI components and API route handlers never import `@aws-sdk/*` directly. All I/O flows through **6 explicit port interfaces** defined in [`src/core/ports/index.ts`](../src/core/ports/index.ts) and wired by runtime environment flags:

| Port Interface | Local / Demo Adapter | Live AWS Adapter |
|---|---|---|
| `IssueRepository` | Seeded JSON store (`DATA_SOURCE=local`) | Aurora PostgreSQL via `drizzle-orm@0.45.4` (`aws-data-api/pg` or `pg`) |
| `ReportRepository` | Seeded JSON store (`DATA_SOURCE=local`) | Aurora PostgreSQL (`canonical_issues`, `reports`, `evidence_items`, `duplicate_candidates`) |
| `ModerationRepository` | Seeded JSON store (`DATA_SOURCE=local`) | Aurora PostgreSQL transactional merge/unmerge/split & timeline appends |
| `AiPipelinePort` | Deterministic local mock (`AI_MODE=mock`) | `civiclens-ai-pipeline` Lambda calling Bedrock + Transcribe (`AI_MODE=bedrock`) |
| `StoragePort` | Local upload store (`STORAGE_MODE=local`) | Direct-to-S3 presigned PUT/GET (`STORAGE_MODE=s3`) |
| `AuthPort` | HMAC-SHA256 persona cookies (`AUTH_MODE=local`) | Amazon Cognito session & group lookup (`AUTH_MODE=cognito`) |

Local vs mocked PostgreSQL DTO parity, Open311 mapping, error codes, and PII stripping are continuously verified offline by `tests/parity/adapter-contract-parity.test.ts` (`vitest@5.1.2`). End-to-end smoke workflows are defined with `@playwright/test@1.66.1`.

---

## 3. Data & Evidence Graph Model

Defined in [`src/db/schema.ts`](../src/db/schema.ts) using **Drizzle ORM (`0.45.4`)** with `pgcrypto`, `postgis`, and `pgvector >= 0.8.0`:

- **Core Tables:** `canonical_issues`, `reports`, `evidence_items`, `duplicate_candidates`, `issue_timeline_events`, `issue_merges`, `ai_inferences`, `user_profiles`, and `issue_confirmations`.
- **Geospatial Index:** `geography(Point, 4326)` (`location`) indexed with **GiST** (`canonical_issues_location_gist`, `reports_location_gist`) for accurate meter-level proximity search using `CATEGORY_RADII` (`pothole` `80 m`, `streetlight` `60 m`, `water_leakage` `100 m`, `drainage` `120 m`, `garbage` `100 m`; global cap `120 m`).
- **Vector Index & Model Guard:** `vector(1024)` (`embedding`) indexed with **HNSW** (`vector_cosine_ops`, `canonical_issues_embedding_hnsw`). Every row records `embedding_model` (`cohere.embed-multilingual-v3`, `amazon.titan-embed-text-v2:0`, or `local-seeded-v1`) so similarity queries never mix incompatible vector spaces.
- **Open311 Mapping:** Every canonical issue keeps a dual status representation — coarse Open311 `open` / `closed` (`open311_status`) paired with fine-grained `workflow_status` (`reported`, `in_progress`, `needs_review`, `reopened`, `resolved`, `merged`, `rejected`).
- **3-Band Duplicate Confidence Routing:** Hybrid score combines geo proximity (`0.30`), cosine similarity (`0.45`), category match (`0.15`), and temporal decay (`0.10`):
  - `>= 0.88` → `auto_link` (automatically attaches evidence with unlink option)
  - `0.60–0.87` → `confirm_prompt` (asks resident to confirm attachment or file separately)
  - `< 0.60` → `new_issue` (creates a new canonical issue)
- **Reversible Moderation:** `issue_merges` records `source_issue_id`, `target_issue_id`, `snapshot_json`, and `is_reversed`, allowing transactional Merge, Unmerge, and Split operations without losing evidence provenance.
- **Seeded Delhi NCR Dataset:** **`22` canonical issues** (`21` active + `1` merged: `dl-cp-004-merged`), **`54` reports / `54` evidence items**, **`74` timeline events**, **`32` confirmations**, and **`6` hubs** (`Connaught Place`, `Lajpat Nagar`, `Rohini Sector 7`, `Dwarka Sector 10`, `Sector 62 Noida`, `Gurugram DLF Phase 3`), achieving **`61%` noise reduction** (`(54 - 21) / 54`).

---

## 4. AWS AI & Media Constraints

- **Amazon Transcribe Batch (`hi-IN` + `en-IN`):** Uses `StartTranscriptionJob` with `IdentifyMultipleLanguages: true` on S3 audio objects co-located in `ap-south-1`. Browser `MediaRecorder` containers (`webm` / `mp4`) are accepted directly with no FFmpeg transcoding. **API guardrails:** never combine `IdentifyMultipleLanguages` with `ModelSettings.LanguageModelName` (custom LM rejected by AWS) or batch `ContentRedaction` (limited to `en-US` / `es-US`, not Hindi/Indian English); PII stripping is handled in the CivicLens DTO layer.
- **Direct-to-S3 Uploads (Bypassing Amplify SSR Limits):** Amplify Hosting SSR enforces a **6 MB** request/response payload cap and **30 s** request timeout. Photos and audio upload directly to S3 via short-lived presigned PUT URLs (`evidence/raw/*` and `audio/uploads/*`).
- **Bedrock Vision & Structured Output:** Uses `amazon.nova-lite-v1:0` via **`ConverseCommand`** with forced strict tool schema (`BEDROCK_STRICT_TOOLS=true`), XML-delimited untrusted user text (prompt-injection containment), and runtime Zod validation.
- **Bedrock Multilingual Embeddings:** Uses **`InvokeModelCommand`** (never `ConverseCommand`, which does not support embedding models) targeting `cohere.embed-multilingual-v3` (`1024`-dim cross-lingual HI/Hinglish↔EN alignment), with `amazon.titan-embed-text-v2:0` (`1024`-dim) as fallback.
- **Dedicated AI Lambda:** Long-running audio polling and Bedrock orchestration run inside `civiclens-ai-pipeline`, invoked by SSR via `lambda:InvokeFunction` and keeping the Next.js bundle well within Amplify's ~220 MB SSR limit.

---

## 5. Security & Privacy Model

- **Role-Based Access Control (Cognito Groups):** Uses lowercase plural groups: `residents`, `moderators`, and `analysts`. `src/proxy.ts` performs lightweight route redirects only — every protected API handler and Server Component verifies the session and group membership server-side.
- **Fail-Closed Production Guard:** Setting `ALLOW_DEMO_FALLBACK=false` ensures `NODE_ENV=production` refuses to boot with `local` or `mock` adapters.
- **Privacy Masking (`"Hide Name Publicly"`):** When enabled on a report or profile, public DTOs mask the reporter's display name as **`Verified Resident`** (`सत्यापित निवासी`).
- **Strict Public DTOs:** `PublicIssueDTO` strips `email`, `cognitoSub`, and `reporterId` and returns **only** timeline events with `visibility = 'public'` (internal triage notes never leak to public endpoints).
- **Lean SSR Bundles & Secret Hygiene:** Runtime-only dynamic `node:fs` calls in local/outputs adapters carry `/*turbopackIgnore: true*/` (yielding **0** Turbopack dynamic `fs` warnings in `next build`). `amplify.yml` writes only **21 explicitly allowlisted non-secret keys** into `.env.production` — `SESSION_SECRET`, `HEALTH_PROBE_TOKEN`, `AURORA_SECRET_ARN`, `AURORA_CLUSTER_ARN`, and AWS keys are never committed or exposed in `NEXT_PUBLIC_*`.

---

## 6. Itemized `ap-south-1` AWS Cost Breakdown *(Estimates)*

> **Note:** All figures below are **planning estimates** for `ap-south-1` (Mumbai) based on standard on-demand serverless usage patterns and typical hackathon demo volume (~200–500 visitor sessions, ~100 AI report analyses, ~30 short voice notes). Actual AWS billing varies with traffic, model tokens, storage retention, and AWS Free Tier credits.

| Service | Hackathon Demo Window *(active, ~1 week / 4 hr pre-warmed demo)* | Idle / Post-Demo *(auto-pause / minimal)* | Pricing Basis / Guardrail |
|---|---|---|---|
| **Aurora PostgreSQL Serverless v2** | **~$0.30–$1.50** (`0.5 ACU` min active during live demos) | **$0.00 compute** (`AURORA_MIN_ACU=0`, `300s` auto-pause) + **~$0.10–$0.30/mo** minimal storage | Raise to `0.5 ACU` only ahead of demos; revert to `0 ACU` or delete stack afterward |
| **AWS Amplify Hosting (SSR)** | **~$0.00–$1.00** (Free Tier covers typical hackathon build minutes & SSR) | **~$0.00/mo** | Node 24 build caching reduces CI build minutes |
| **Amazon S3 (`civiclensEvidence`)** | **~$0.01–$0.10** (< 1 GB photos/audio + presigned PUT/GET) | **~$0.01–$0.05/mo** | Purge temporary test uploads post-demo |
| **Amazon Bedrock (`nova-lite-v1:0` + `cohere.embed-multilingual-v3`)** | **~$0.05–$0.50** (~100 multimodal extractions + ~200 embeddings) | **$0.00/mo** | Pay-per-token; zero idle cost |
| **Amazon Transcribe Batch (`hi-IN`/`en-IN`)** | **~$0.20–$0.75** (~30 short voice clips, ~15–30 min total audio) | **$0.00/mo** | Pay-per-second audio processed; zero idle cost |
| **Amazon Cognito & AWS Lambda** | **$0.00** (covered by Free Tier for demo scale) | **$0.00/mo** | No NAT Gateway / RDS Proxy fixed hourly fees |
| **Estimated Total** | **~$0.56–$3.85** *(for demo week)* | **~$0.11–$0.35/mo** *(if paused)* / **$0.00** *(if torn down)* | Set an AWS Budget alert (e.g. `$5` / `$10`) before provisioning |
