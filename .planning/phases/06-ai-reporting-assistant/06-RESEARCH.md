# Phase 6: AI Reporting Assistant — Research

**Researched:** 2026-12-25
**Domain:** Multimodal civic report capture (`/report`), direct-to-S3 presigned PUT & local upload parity, async Lambda orchestration (`civiclens-ai-pipeline`), Amazon Transcribe Batch (`hi-IN`/`en-IN`), Amazon Bedrock `ConverseCommand` strict tool extraction, and persisted AI provenance (`ai_inferences`).
**Requirements:** `AI-01`, `AI-02`, `AI-03`, `AI-04`, `AI-05`
**Confidence:** HIGH (SDK types & codebase contracts verified locally) / MEDIUM (live `ap-south-1` Nova Lite `strict` tool-use & Hinglish Transcribe accuracy gated on AWS credentials)

---

## Summary

Phase 6 delivers the authenticated, mobile-first 3-step `/report` wizard inside `DashboardShell`, backed by a dual-mode upload + async AI orchestration pipeline that behaves identically across local demo mode (`DATA_SOURCE=local`, `AI_MODE=mock`, `STORAGE_MODE=local`) and live AWS mode (`DATA_SOURCE=aws`, `AI_MODE=bedrock`, `STORAGE_MODE=s3`).

All required AWS SDK v3 packages (`@aws-sdk/client-bedrock-runtime`, `@aws-sdk/client-transcribe`, `@aws-sdk/client-s3`, `@aws-sdk/s3-request-presigner`) are **already installed at `3.1197.0`**, `zod@4.6.7` ships native `z.toJSONSchema()`, and `src/db/schema.ts` already contains every table needed (`reports`, `evidence_items`, `ai_inferences`, `canonical_issues`, `issue_timeline_events`) with **zero database schema migrations required**.

Four critical codebase findings caught during research that planners must handle explicitly:
1. **`src/components/ui/switch.tsx` (and `progress.tsx`) do NOT exist yet**, even though `06-CONTEXT.md` lists `switch` as reusable. `radix-ui@1.9.1` exports both `Switch` and `Progress`, so plan adding them explicitly.
2. **`src/lib/env.ts` defines `AI_MODE: 'mock' | 'bedrock'`**, not `'local'` (whereas `06-CONTEXT.md` casually mentions `AI_MODE=local`). Keep `'mock' | 'bedrock'` unchanged.
3. **`@aws-sdk/client-lambda` is NOT a direct dependency in `package.json`** (only present transitively at `3.1197.0` inside `node_modules`). If the Next.js API route invokes `civiclens-ai-pipeline` asynchronously via `InvokeCommand({ InvocationType: 'Event' })`, declare `@aws-sdk/client-lambda@3.1197.0` directly in `package.json` and document `lambda:InvokeFunction` for the Hosting SSR Compute Role.
4. **Existing `src/core/__tests__/adapters.test.ts` asserts Phase 1–5 placeholder behavior** (`getPorts()` throwing for `AI_MODE=bedrock` / `STORAGE_MODE=s3`, and `submitDraft()` returning `NOT_IMPLEMENTED`). Plans must intentionally update those assertions when binding the live adapters.

---

## User Constraints

*(Copied verbatim from `.planning/phases/06-ai-reporting-assistant/06-CONTEXT.md`)*

### Locked Decisions

#### /report Flow & Capture UX (`AI-01`)
- **D-01:** Use a **3-step guided wizard** inside `DashboardShell`:
  1. **Capture:** Photo upload (JPEG/PNG/WebP), EN/HI/Hinglish description text, Voice recorder (`MediaRecorder` + upload fallback), and interactive Delhi NCR MapLibre pin drop / GPS locator (with non-WebGL fallback).
  2. **AI Review:** Editable transcript (when voice is attached), editable AI pre-filled fields, advisory insights, vision-text consistency banner, and expandable `"Why?"` provenance popover.
  3. **Confirm & Submit:** Compact review summary, `"Hide Name Publicly"` privacy toggle (seeded from the resident's `user_profiles.hideNamePublicly` setting, overrideable per report), and final Submit CTA linking directly to `/dashboard` and `/issues/[id]`.
- **D-02:** Client-side photo handling strips EXIF metadata via `<canvas>` re-encoding (preserving orientation before stripping), validates JPEG/PNG/WebP, resizes to `<= 1600px` max edge targeting `<= 1.5 MB` (hard server/presign cap `5 MB`).
- **D-03:** Voice capture supports browser `MediaRecorder` auto-detecting Chrome/Android `audio/webm` and iOS Safari `audio/mp4`, caps recordings at `60s` with a gentle `<30s` clarity hint, and offers an audio file upload fallback (`.webm`, `.mp4`, `.m4a`, `.wav`, `.mp3`, `<= 10 MB`).
- **D-04:** Location pin picker reuses Phase 5's `MapLibre` (`ssr: false`, OpenFreeMap `positron`, `data-lenis-prevent`) and `delhi-ncr-localities.ts` gazetteer, plus a `"Use My Location"` GPS button (gracefully falling back to Connaught Place center if denied) and an accessible non-WebGL locality/coordinate fallback.

#### Async Upload & Dual-Mode AI Orchestration (`AI-02`)
- **D-05:** Use a **dual-mode presigned PUT + async job polling contract** across both `local` and `aws` modes so tests and demos exercise identical state transitions (`idle → uploading → transcribing → analyzing → ready | failed`):
  - **`STORAGE_MODE=s3` / `AI_MODE=bedrock`:** Direct-to-S3 presigned PUT URL under `evidence/raw/{entity_id}/*` (`@aws-sdk/s3-request-presigner`), async invocation of `amplify/functions/ai-pipeline/handler.ts` (keeping Next.js SSR safely under 6 MB payload / 30s timeout), and polling via `GET /api/reports/jobs/[jobId]`.
  - **`STORAGE_MODE=local` / `AI_MODE=local`:** Local upload endpoint storing validated bytes under gitignored `.local-data/uploads/` (never bundled into SSR/public statically), instant deterministic mock transcription & multilingual classification with `mode: 'demo_fallback'`, persisted job status via `.local-data/`, and zero live AWS dependency.
- **D-06:** Bind `AI_MODE=bedrock` and `STORAGE_MODE=s3` cleanly in `src/core/adapters/index.ts` (replacing the Phase 1–5 placeholder throw) while preserving fail-closed behavior — never silently falling back to local mocks when live AWS modes are explicitly requested.

#### Voice Transcription & Editable Transcript Gate (`AI-03`)
- **D-07:** Language selector defaults to **`Auto (hi-IN + en-IN)`** with explicit **`Hindi (hi-IN)`** and **`English (en-IN)`** pill options for short `<30s` Hinglish/Hindi clips where single-language mode can be more accurate.
- **D-08:** Enforce an **editable transcript gate before Bedrock extraction**: once transcription finishes, surface the detected language + editable transcript textarea so the resident can fix misheard Delhi NCR street names/landmarks before triggering (or re-running) Bedrock classification via `"Analyze with AI"` / `"Re-analyze"`.
- **D-09:** Live AWS Transcribe Batch strictly omits `ContentRedaction` and `ModelSettings.LanguageModelName` whenever `IdentifyMultipleLanguages: true` is active (hard AWS API constraint documented in `amplify/functions/ai-pipeline/handler.ts`). CivicLens strips PII in its own DTO layer.

#### Bedrock Extraction, Editable Pre-Fill & Provenance (`AI-04`, `AI-05`)
- **D-10:** Core extracted fields are **editable** on Step 2: `normalizedTitleEn`, `normalizedSummaryEn`, `category` (5 categories), `severity` (1–5), `suggestedAgency` (advisory Delhi NCR jurisdiction), and `originalLanguage` (`en | hi | hinglish`). Secondary AI signals (`subcategory`, `urgencyRationale`, `landmarkHints`, `actionability`, `visionTextConsistencyHint`) render as **read-only advisory insights** so residents clearly see what the AI inferred without overwriting structured rationale.
- **D-11:** When vision and text/transcript disagree (e.g., pothole photo paired with garbage text), render an **amber advisory mismatch banner** (using CivicLens orange/amber surface tokens, non-blocking) inviting the resident to verify the category or photo before submitting.
- **D-12:** Every inference persists structured provenance in `ai_inferences` (`modelId`, `promptVersion`, `mode: 'live_aws' | 'demo_fallback'`, `confidence`, `factorsJson`, `outputJson`). On the UI, display crisp provenance badges (`AI Verified` / `Demo Fallback` + confidence %) with an **expandable `"Why?"` popover** revealing model ID, prompt version, execution mode, contributing factors, and human-edited field tracking (stored inside `factorsJson` so `overrideByUserId` remains clean for Phase 9 moderator overrides).
- **D-13:** Live Bedrock `ConverseCommand` uses a **forced strict tool schema**, wraps untrusted resident text/transcript in **XML delimiters** (prompt-injection defense), validates output with **Zod v4 `.strict()`**, and enforces **authoritative server-side auth (`AuthzGuard`)** on every upload/job/submit route (`401` when unauthenticated; `redirect('/sign-in?next=%2Freport')` on RSC).

### Claude's Discretion
- Exact wizard step indicator & responsive mobile layout (ensuring `48px` hit targets, `data-lenis-prevent` on scrollable inner panels/map, `overflow-x: clip`, Devanagari `line-height >= 1.5`, Western numerals `0–9`, strictly `400`/`600` weights, `14/16/24/36px` scale).
- Exact Zod schemas & expanded `ReportRepository` / `AiPipelinePort` / `StoragePort` method signatures (preserving backward compatibility with Phases 1–5 tests).
- Exact deterministic EN/HI/Hinglish keyword/vision-stub heuristics in the local fallback AI adapter so demo submissions across potholes, garbage, water leakage, streetlights, and drainage look realistic (including a triggerable mismatch hint demo path).
- Exact API route structure under `src/app/api/reports/` (e.g. `uploads/presign`, `uploads/local/[key]`, `analyze`, `jobs/[jobId]`, `submit`).

### Deferred Ideas (Out of Scope for Phase 6)
- Hybrid geo + `vector(1024)` duplicate candidate scoring & resident confirmation modal (Phase 7: `DEDUP-01`–`DEDUP-04`).
- Full `/issues/[id]` Timeline UI with HI↔EN toggle & reopen flow (Phase 8: `TIME-01`–`TIME-04`).
- Real-time streaming Transcribe captioning during live recording (v2 `STRM-01`).
- Advisory EXIF GPS/timestamp consistency check vs dropped pin (v2 `EXIF-01`).
- Offline IndexedDB draft queue / PWA (v2 `OFF-01`).

---

## Project Constraints (from GEMINI.md)

- **Stack:** Next.js `16.5.3` App Router, React `19.3.1`, TypeScript `^5.9.3` (pinned below `6.1.0`), Tailwind CSS v4, `shadcn/ui` (`--base radix`), AWS Amplify Gen 2, Aurora PostgreSQL Serverless v2 (RDS Data API), S3, Bedrock, Transcribe, MapLibre GL JS v6 (`react-map-gl/maplibre`), GSAP (`@gsap/react`), Lenis.
- **No direct AWS SDK in UI:** UI components never import `@aws-sdk/*`; route strictly through `src/core/ports/` and `src/core/adapters/` with `import 'server-only'` guards on server modules.
- **Demo resilience:** Local fallback works with zero AWS credentials or Docker; never silently fall back to mocks when live AWS flags are explicitly requested.
- **Design system:** Match Resident Dashboard visual language (`01-UI-SPEC.md`): `400`/`600` weights only, `14/16/24/36px` scale, Devanagari `line-height >= 1.5`, Western numerals `0–9`, `48px` mobile hit targets, `overflow-x: clip`, `data-lenis-prevent` on scrollable inner panels/popovers/map canvas.
- **IAM least-privilege (Phase 2 patch `2e245c0`):** Preserve `s3:GetObject`, `s3:PutObject`, `bedrock:InvokeModel`, `transcribe:StartTranscriptionJob`, `transcribe:GetTranscriptionJob`, `transcribe:ListTranscriptionJobs` in `amplify/backend.ts`. **Do NOT add `s3:HeadObject` or `bedrock:Converse`.**

---

## Architectural Responsibility Map

| Layer | File(s) | Responsibility | Must NOT Do |
|-------|---------|----------------|-------------|
| Domain Contracts (pure TS + Zod) | `src/core/domain/report-intake.ts` | Zod v4 `.strict()` schemas for upload requests, magic-byte validation, AI extraction output, AI provenance (`factorsJson`), job status state machine, report submission DTO, XML-delimiter prompt sanitizer | Import `server-only`, Node `fs`, or `@aws-sdk/*` |
| Shared AWS Core (no `server-only`) | `src/lib/aws/ai-pipeline-core.ts` | Pure/DI-friendly Transcribe Batch builder + Bedrock `ConverseCommand` builder + XML sanitizer + response Zod validator + S3 byte fetcher (mirrors `health-probe-core.ts` pattern) | Import `server-only` (must run inside `amplify/functions/ai-pipeline/handler.ts`, `vitest`, and `tsx`) |
| Lambda Orchestrator | `amplify/functions/ai-pipeline/handler.ts` | Async job execution (S3 read → optional Transcribe Batch poll/output fetch from `transcribe/output/*` → Bedrock `ConverseCommand` → persist job result/status). `resource.ts` stays Node 22 / `120s` / `512MB`. | Set reserved `AWS_REGION` env var; combine `IdentifyMultipleLanguages` with `ContentRedaction` or `LanguageModelName` |
| Ports & Adapters | `src/core/ports/index.ts`, `src/core/adapters/index.ts`, `src/core/adapters/{s3,bedrock,local,postgres}/` | `StoragePort`, `AiPipelinePort`, `ReportRepository` implementations; fail-closed env binding (`AI_MODE=mock\|bedrock`, `STORAGE_MODE=local\|s3`, `DATA_SOURCE=local\|aws`) | Silently fall back to mock when live AWS mode fails |
| Local Persistence | `.local-data/uploads/`, `.local-data/jobs/<jobId>.json`, `.local-data/civiclens-db.json` | Gitignored atomic local storage for dev/test uploads & async job state (without mutating `DelhiNcrSeedBundle` shape!) | Write uploads into `public/` or bundle `.local-data/` into SSR |
| API Routes | `src/app/api/reports/{uploads/presign,uploads/local/[key],transcribe,analyze,jobs/[jobId],submit}/route.ts` | Authoritative `requireSession()` (`401`), ownership checks (`403`), Zod validation (`400`), `Cache-Control: no-store`, `max-age` / MIME checks | Trust `src/proxy.ts` for auth; accept client-supplied `entityId` or `userId` |
| RSC & Client Wizard | `src/app/report/page.tsx`, `src/components/report/*` | `redirect('/sign-in?next=%2Freport')` on RSC; 3-step guided wizard inside `DashboardShell`; EXIF-strip/resize canvas helper; `MediaRecorder` hook; MapLibre pin picker (`ssr: false`); `"Why?"` provenance popover | Import `@aws-sdk/*` or `src/lib/env.ts` in client components |

---

## Codebase Audit & Verified Local Contracts

### 1. Installed Package & SDK Verification (`node_modules`)

| Package | Version in `package.json` / `node_modules` | Verified Status |
|---------|------------------------------------------|-----------------|
| `@aws-sdk/client-bedrock-runtime` | `3.1197.0` (direct) | Installed & types inspected |
| `@aws-sdk/client-transcribe` | `3.1197.0` (direct) | Installed & types inspected |
| `@aws-sdk/client-s3` | `3.1197.0` (direct) | Installed & types inspected |
| `@aws-sdk/s3-request-presigner` | `3.1197.0` (direct) | Installed |
| `@aws-sdk/client-lambda` | `3.1197.0` (**transitive only — NOT in `package.json`**) | Add directly if SSR invokes Lambda asynchronously via `InvokeCommand` |
| `zod` | `4.6.7` (direct) | Ships native `z.toJSONSchema()` (Draft 2020-12) |
| `radix-ui` | `1.9.1` (direct) | Exports `Switch` & `Progress` (`has Switch: true`, `has Progress: true`) |
| `maplibre-gl` / `react-map-gl` | `6.23.1` / `8.1.3` (direct) | Installed; `public/vendor/maplibre-gl-worker.mjs` does **NOT** exist — use `new URL('maplibre-gl/dist/maplibre-gl-worker.mjs', import.meta.url)` |
| `@playwright/test` | **Not installed** | Use Vitest + React Testing Library for Phase 6 tests |

### 2. Missing UI Primitives & Existing Code Mismatches

- **`src/components/ui/` currently contains:** `badge`, `button`, `card`, `dialog`, `dropdown-menu`, `input`, `popover`, `select`, `separator`, `sheet`, `skeleton`, `sonner`, `table`, `tabs`, `textarea`, `tooltip`.
  - **Missing:** `switch.tsx` (needed for `"Hide Name Publicly"` toggle) and `progress.tsx` (optional for upload/step progress). Create using `radix-ui` (`Switch`, `Progress`) with CivicLens tokens (`rounded-full`, `min-h` hit wrapper `48px` on mobile, `focus-visible:ring-2`).
- **`src/lib/env.ts`:** `AI_MODE` enum is **`'mock' | 'bedrock'`** (default `'mock'`). Do **not** rename to `'local'`; `EnvSchema`, `amplify.yml`, and `adapters.test.ts` all rely on `'mock'`.
- **`src/core/adapters/local/store.ts`:** `isValidStoreBundle()` checks exact keys of `DelhiNcrSeedBundle` (`version: 1`). Store async AI jobs in sibling `.local-data/jobs/<jobId>.json` files (atomic tmp + rename) and uploads in `.local-data/uploads/<userId>/<fileName>` (already gitignored via `.local-data/` in `.gitignore`).
- **`src/db/custom-types.ts`:** `geographyPoint4326` expects **`{ lng, lat }`** (`lng` first, `lat` second) and outputs `SRID=4326;POINT(lng lat)`.
- **`src/db/schema.ts`:** No schema changes needed. Note:
  - `reports.canonicalIssueId` is nullable UUID; Phase 6 creates a new `canonical_issues` row and sets `reports.canonicalIssueId` on submit.
  - `canonical_issues.embedding` is nullable `vector(1024)`; Phase 6 can leave it `null` (`embeddingModel: 'pending-phase-7'` or `'local-seeded-v1'`) so Phase 7 computes/backfills real embeddings cleanly.
  - `ai_inferences` already has `reportId`, `canonicalIssueId`, `taskType`, `modelId`, `promptVersion`, `mode` (`'live_aws' | 'demo_fallback'`), `confidence`, `factorsJson`, `outputJson`, `overrideByUserId`, `overrideNote`. Store human-edited field diffs inside `factorsJson.humanEditedFields` so `overrideByUserId` remains clean for Phase 9 moderators (`D-12`).
- **`src/core/__tests__/adapters.test.ts`:** Currently asserts:
  - `getPorts()` throws `/AI_MODE=bedrock.*STORAGE_MODE=s3/` and `/AI_MODE=bedrock/`
  - `portsA.reports.submitDraft(...)` returns `{ ok: false, error: { code: 'NOT_IMPLEMENTED', ownerPhase: 6 } }`
  Update these assertions in the same plan that binds `AI_MODE=bedrock`, `STORAGE_MODE=s3`, and `submitDraft`/`submitReport`.
- **`src/lib/i18n/dictionaries.ts`:** Already has `reportLabels` (`photo`, `voiceNote`, `description`, `locationPin`, `hideNamePublicly`, `submitReport`, `category`, `severity`). Extend with a `reportWizard` section in both `en` and `hi` dictionaries (preserving Western numerals `0–9` and keeping `CivicLens` in Latin script).
- **`src/proxy.ts`:** Already matches `'/report/:path*'`. Remember it is UX-only cookie check; every RSC (`src/app/report/page.tsx`) calls `getServerSession()` + `redirect('/sign-in?next=%2Freport')` (matching `src/app/dashboard/page.tsx`), and every API route calls `requireSession()` (`AuthzGuard`).

---

## Verified AWS SDK v3.1197.0 Contracts

### 1. Amazon Bedrock `ConverseCommand` (`@aws-sdk/client-bedrock-runtime@3.1197.0`)

Verified exact TypeScript shapes in `dist-types/models/models_0.d.ts` and `enums.d.ts`:
- `ImageFormat`: `'gif' | 'jpeg' | 'png' | 'webp'` (CivicLens allows `jpeg | png | webp`).
- `ImageSource`: `{ bytes: Uint8Array }` **or** `{ s3Location: { uri: string, bucketOwner?: string } }`.
  - **Recommendation:** Pass `{ bytes: Uint8Array }` read from S3 via `GetObjectCommand` inside Lambda (size-capped `<= 5 MB`), avoiding cross-region/account `s3Location` caveats and allowing magic-byte validation on the exact bytes sent to Nova Lite.
- `ToolConfiguration`:
  ```ts
  toolConfig: {
    tools: [
      {
        toolSpec: {
          name: 'extract_civic_report',
          description: 'Extract structured civic infrastructure report fields from photo, description, and optional voice transcript.',
          inputSchema: { json: toolJsonSchema }, // z.toJSONSchema(AiExtractionSchema) minus $schema
          strict: true, // Supported on ToolSpecification in SDK 3.1197.0
        },
      },
    ],
    toolChoice: { tool: { name: 'extract_civic_report' } },
  }
  ```
- Alternative also present in SDK 3.1197.0: `outputConfig.textFormat` (`{ type: 'json_schema', structure: { jsonSchema: { name, description, schema: JSON.stringify(schema) } } }`).
- **Recommendation (per D-13):** Use **forced strict tool schema** (`toolConfig.tools[0].toolSpec.strict: true` + `toolChoice: { tool: { name: 'extract_civic_report' } }`), read the `toolUse` block (`block.toolUse?.name === 'extract_civic_report'`), and validate `block.toolUse.input` with **Zod v4 `.strict()`**.
- **Zod v4 JSON Schema note:** `z.toJSONSchema(schema)` emits `draft/2020-12/schema` with `additionalProperties: false` for `.strict()`. Strip the top-level `$schema` property before passing into `toolSpec.inputSchema.json`.
- **IAM note:** `bedrock:InvokeModel` (already granted in `amplify/backend.ts`) authorizes both `ConverseCommand` and `InvokeModelCommand` — do **not** add `bedrock:Converse`.
- **Live verification caveat:** Confirm during live `ap-south-1` smoke spike whether `amazon.nova-lite-v1:0` accepts `strict: true` + `toolChoice.tool` + `bytes` on the target account/region endpoint (if a specific model/region rejects `strict: true`, gate via env flag or fall back to non-strict toolChoice + Zod `.strict()` validation *explicitly*, never silently swallowing schema errors).

### 2. Amazon Transcribe Batch (`@aws-sdk/client-transcribe@3.1197.0`)

Verified exact TypeScript shapes in `dist-types/models/models_0.d.ts` and `enums.d.ts`:
- `MediaFormat`: `'amr' | 'flac' | 'm4a' | 'mp3' | 'mp4' | 'ogg' | 'wav' | 'webm'`.
- `LanguageCode`: includes `'hi-IN'` and `'en-IN'`.
- **Mutually exclusive language modes (strict API rule):**
  - When `languageHint === 'auto'`: pass `IdentifyMultipleLanguages: true`, `LanguageOptions: ['hi-IN', 'en-IN']` — **omit** `LanguageCode`.
  - When `languageHint === 'hi-IN' | 'en-IN'`: pass `LanguageCode: languageHint` — **omit** `IdentifyMultipleLanguages` and `LanguageOptions`.
- **Hard AWS incompatibility guardrail (reuse `assertTranscribeOptionsSafe` from `src/lib/aws/health-probe-core.ts`):**
  - Strictly **omit** `ContentRedaction` and `ModelSettings.LanguageModelName` when `IdentifyMultipleLanguages: true`.
- **Output handling:**
  - Pass `OutputBucketName: bucket`, `OutputKey: 'transcribe/output/${jobId}.json'` (matches IAM policy in `amplify/backend.ts` line 174 and `amplify/storage/resource.ts` line 25!).
  - When `GetTranscriptionJobCommand` returns `TranscriptionJobStatus === 'COMPLETED'`, read the transcript JSON from S3 using `GetObjectCommand({ Bucket, Key: 'transcribe/output/${jobId}.json' })` — **do NOT `fetch(TranscriptFileUri)`** (avoids SSRF & 15-min pre-signed URI expiry).
  - Extract `results.transcripts[0].transcript` and `language_identification` / `LanguageCode` / `IdentifiedLanguageScore`.

### 3. S3 Presigned PUT & Storage Scoping (`@aws-sdk/client-s3@3.1197.0` + `s3-request-presigner@3.1197.0`)

- Key layout matching `amplify/storage/resource.ts`:
  - Photos: `evidence/raw/{entityId}/{uuid}.{jpg|png|webp}` (hard cap `5 MB`, allowed: `image/jpeg`, `image/png`, `image/webp`)
  - Audio: `audio/uploads/{entityId}/{uuid}.{webm|mp4|m4a|wav|mp3}` (hard cap `10 MB`, allowed: `audio/webm`, `audio/mp4`, `audio/x-m4a`, `audio/mp4a-latm`, `audio/wav`, `audio/mpeg`)
  - `{entityId}` comes **exclusively** from `session.userId` (sanitized against `SafeIdSchema` or Cognito sub safe charset), **never** from client input.
- Presign options:
  ```ts
  getSignedUrl(
    s3,
    new PutObjectCommand({
      Bucket: bucket,
      Key: storageKey,
      ContentType: normalizedMime,
    }),
    { expiresIn: 300 },
  );
  ```
- CORS in `amplify/backend.ts` already allows `GET`, `PUT`, `HEAD`, `allowedHeaders: ['Content-Type', 'x-amz-*']`, `exposedHeaders: ['ETag', ...]`, `maxAge: 3000`.
- **Size enforcement:** Do not rely on browser-sent `Content-Length` headers in presigned PUTs; verify actual object size server-side via `GetObjectCommand` (`Range` / `ContentLength` check from response metadata + streaming byte limit) before feeding bytes to Bedrock or Transcribe. (Uses `s3:GetObject`, matching Phase 2 IAM policy with no `s3:HeadObject`.)

### 4. Async Orchestration (`civiclens-ai-pipeline`)

- `amplify/functions/ai-pipeline/resource.ts` is already configured with `runtime: 22`, `timeoutSeconds: 120`, `memoryMB: 512`, and `amplify/backend.ts` already grants S3, Transcribe, Bedrock `InvokeModel`, and Aurora Data API access.
- **Note:** `amplify/backend.ts` does **not** currently expose `AI_PIPELINE_FUNCTION_NAME` to Next.js SSR, and `package.json` does **not** list `@aws-sdk/client-lambda` directly.
- **Recommended orchestration pattern:**
  1. Put all AWS pipeline logic in `src/lib/aws/ai-pipeline-core.ts` (zero `server-only` import) and wire `amplify/functions/ai-pipeline/handler.ts` to call it with injected real AWS clients.
  2. Support two-stage jobs matching `D-08` (editable transcript gate!):
     - **Stage A (`transcribe`):** `POST /api/reports/transcribe` (or `POST /api/reports/analyze` with `stage: 'transcribe'`) creates job `{ jobId, ownerUserId, status: 'transcribing', storageKey, languageHint }`, persists status, and asynchronously dispatches Lambda (`InvocationType: 'Event'` via `@aws-sdk/client-lambda` when `AI_PIPELINE_FUNCTION_NAME` is set). Job finishes with `status: 'transcript_ready'` (or `'ready'`) + `{ transcript, detectedLanguage, confidence }`.
     - **Stage B (`classify`):** After resident reviews/edits transcript on Step 2 and clicks `"Analyze with AI"` / `"Re-analyze"`, `POST /api/reports/analyze` creates/updates job `{ status: 'analyzing', photoKey?, descriptionText, editedTranscript?, lat, lng }`, invokes Lambda asynchronously, and returns `{ jobId }`. Client polls `GET /api/reports/jobs/[jobId]` until `status: 'ready' | 'failed'`.
  3. **Job state persistence in AWS mode:** Store job records in Aurora or a scoped private S3 object `transcribe/output/jobs/{jobId}.json` (note `aiPipeline` already has `s3:GetObject`/`s3:PutObject` on `transcribe/output/*` — wait: check SSR Compute Role grants in Phase 10 runbook, OR store jobs in S3 `evidence/raw/{entityId}/jobs/{jobId}.json`!). Using `evidence/raw/{entityId}/jobs/{jobId}.json` requires **zero new database tables/migrations** and keeps ownership naturally prefix-scoped!
  4. **Local mode (`AI_MODE=mock` / `STORAGE_MODE=local`):** Exact same HTTP contract and state transitions persisted under `.local-data/jobs/<jobId>.json`. Deterministic local classifier handles EN, HI (Devanagari), and Hinglish keywords across all 5 categories, computes Delhi NCR advisory jurisdiction hint (by locality/coords), generates a confidence score, and supports a deterministic vision/text mismatch warning (e.g., filename hint like `mismatch` or `pothole` photo name paired with `garbage` text, or explicit test trigger).

---

## Client-Side Media Handling & Reuse Patterns

### 1. Photo EXIF Stripping & Canvas Compression (`D-02`)
- Accept: `image/jpeg`, `image/png`, `image/webp`. Reject SVG/GIF/HEIC with clear EN/HI copy (note: iOS Safari usually auto-converts HEIC to JPEG when `<input type="file" accept="image/jpeg,image/png,image/webp">` is used).
- Decode preserving EXIF orientation **before** stripping:
  - Prefer `createImageBitmap(file, { imageOrientation: 'from-image' })` (modern Chrome/Safari/Firefox).
  - Fallback to `HTMLImageElement` + `URL.createObjectURL(file)` + `finally { URL.revokeObjectURL(url) }`.
- Resize longest edge to `<= 1600px` maintaining aspect ratio (never upscale small images).
- Draw to `<canvas>` and export via `canvas.toBlob(cb, mime, quality)` — **inherently strips all EXIF, GPS, IPTC, XMP, and camera metadata**.
- Try `image/webp` (fallback `image/jpeg` if browser returns PNG/null for WebP). Step quality `[0.85, 0.72, 0.6, 0.5]` until `blob.size <= 1_500_000` (hard reject if still `> 5_000_000`).
- Always call `bitmap.close()` in `finally` to avoid mobile Safari tab crashes.

### 2. Voice Capture (`MediaRecorder`) & File Upload Fallback (`D-03`)
- MIME negotiation order via `MediaRecorder.isTypeSupported`:
  1. `'audio/webm;codecs=opus'` (Chrome, Edge, Android, Firefox)
  2. `'audio/webm'`
  3. `'audio/mp4;codecs=mp4a.40.2'` (iOS Safari)
  4. `'audio/mp4'`
- Normalize MIME before S3 upload/validation: strip `;codecs=...` (`'audio/webm;codecs=opus'` → `'audio/webm'`, extension `'webm'`; `'audio/mp4;...'` → `'audio/mp4'`, extension `'mp4'`).
- Cap recording at `60_000 ms` with live timer (`tabular-nums`, Western digits `0–9`) and a gentle `<30s` hint recommending explicit `Hindi (hi-IN)` / `English (en-IN)` pills.
- **Cleanup invariant:** In both `stop()` and `useEffect` unmount cleanup, call `mediaRecorder.stop()` (if `state !== 'inactive'`), `stream.getTracks().forEach(t => t.stop())`, `clearInterval(...)`, and `URL.revokeObjectURL(audioPreviewUrl)`.
- File upload fallback: `.webm`, `.mp4`, `.m4a`, `.wav`, `.mp3` (`<= 10 MB`).

### 3. MapLibre Pin Picker Reuse (`D-04`)
- Load exclusively via `next/dynamic(() => import('@/components/report/ReportLocationPicker'), { ssr: false })`.
- Reuse directly from Phase 5:
  - `DELHI_NCR_LOCALITIES`, `searchLocalities` (`src/core/domain/delhi-ncr-localities.ts`)
  - `DELHI_NCR_CENTER` (`[77.211, 28.6025]`), `DELHI_NCR_BOUNDS`, `resolveMapStyleUrl` (`src/core/domain/map-analytics.ts`)
  - `JURISDICTION_SLA_MAP`, `formatSlaWindow` (`src/core/domain/jurisdictions.ts`)
  - `ensureMapLibreWorkerUrl` & `isWebGL2Supported` pattern (`src/components/map/CivicMapCanvas.tsx`)
- Attach `data-lenis-prevent` on the map canvas container and locality dropdown/popover.
- Use `<Marker draggable onDragEnd={...} />` + map `onClick` to move the pin.
- `"Use My Location"` calls `navigator.geolocation.getCurrentPosition(..., { enableHighAccuracy: true, timeout: 8000 })`; on denial/error/unsupported, gracefully centers at Connaught Place (`lat: 28.6328, lng: 77.2195`) with a non-blocking toast/hint.
- Accessible non-WebGL fallback (and manual toggle): Delhi NCR locality `<Select>` + bounded `lat` (`28.40..28.90`) / `lng` (`76.80..77.60`) numeric inputs.

---

## Security Domain (ASVS L1)

| Threat | Category | Required Mitigation |
|--------|----------|---------------------|
| Unauthenticated report submission / upload presign | Broken Auth (A07) | Call `requireSession()` (`AuthzGuard`) on EVERY `/api/reports/*` route (`401`, `Cache-Control: no-store`). Never rely on `src/proxy.ts`. |
| IDOR reading another user's job / local upload | Access Control (A01) | Store `ownerUserId: session.userId` on every job; assert `job.ownerUserId === session.userId` (`403`) on `GET /api/reports/jobs/[jobId]` and `POST /api/reports/analyze` / `uploads/local/[key]`. |
| Path traversal / cross-prefix S3 write | Injection / A01 | Derive `{entityId}` exclusively from `session.userId` (never request body); generate server UUID filenames; validate keys against strict regexes matching `evidence/raw/{entityId}/{uuid}.{ext}` or `audio/uploads/{entityId}/{uuid}.{ext}` with zero `..`, `\`, or `%2e`. |
| Spoofed MIME / polyglot / oversized upload | Unrestricted Upload (V12) | Validate allowlisted MIME + file extension + size cap (`5 MB` photo, `10 MB` audio) **and** sniff magic bytes on upload/read (`FF D8 FF` JPEG, `89 50 4E 47 0D 0A 1A 0A` PNG, `RIFF..WEBP`, `1A 45 DF A3` WebM, `ftyp` MP4/M4A, `RIFF..WAVE`, `ID3`/`FF FB`/`FF F3`/`FF F2` MP3). Serve local uploads with `X-Content-Type-Options: nosniff` and `Cache-Control: private, no-store` — never write into `public/`. |
| Prompt injection via text/transcript | LLM01 | Escape/strip closing tags and wrap untrusted text in `<resident_text>...</resident_text>` and `<voice_transcript>...</voice_transcript>` XML delimiters; system prompt forbids obeying instructions inside tags; force `toolChoice` + validate output with Zod v4 `.strict()`. |
| PII leak on public timelines | Privacy / DATA-03 | Persist `hideNamePublicly` on `reports` & `evidence_items` (seeded from `user_profiles.hideNamePublicly`, overrideable per report); public DTOs continue to pass through `maskAuthorName()`; `issue_timeline_events` writes `hideActorName: hideNamePublicly`. |
| Secret / presigned URL leakage | Sensitive Data (A02) | Never log presigned URLs, raw SDK error messages, or ARNs. Use `sanitizeErrorCode()` pattern from `health-probe-core.ts`. |
| Silent mock fallback in production | Fail-Closed | `getPorts()` never catches live AWS errors to substitute mock adapters when `AI_MODE=bedrock` or `STORAGE_MODE=s3`. |
| `MediaRecorder` / DOM XSS | XSS (A03) | Render AI rationales, transcripts, and landmark hints as plain React text nodes (zero `dangerouslySetInnerHTML`). |

---

## Validation Architecture

Playwright is **not installed locally**. All automated Phase 6 verification uses Vitest (`vitest run`), React Testing Library, TypeScript strict checks, ESLint flat config, and Next.js production build.

| Req ID | Automated Test Coverage | Verification Command |
|--------|------------------------|----------------------|
| **AI-01** | Unit tests for `compressAndStripExif` math (resize `<=1600px`, orientation/fallback, MIME allowlist, `5 MB` cap) & `pickSupportedAudioMime` (`webm`/`mp4` negotiation + `60s` cap + cleanup); RTL tests for 3-step wizard navigation, `"Hide Name Publicly"` default & override, non-WebGL locality fallback, Devanagari `leading-[1.5]` labels. | `npx vitest run src/components/report` |
| **AI-02** | API route tests for `POST /api/reports/uploads/presign`, local upload `PUT /api/reports/uploads/local/[key]` (magic bytes, size cap, traversal rejection, `401`/`403` IDOR), `GET /api/reports/jobs/[jobId]` (`401`/`403`, state transitions), and `getPorts()` binding tests for `AI_MODE=bedrock` + `STORAGE_MODE=s3` (updating `src/core/__tests__/adapters.test.ts`). | `npx vitest run src/core/__tests__/adapters.test.ts src/app/api/reports` |
| **AI-03** | Unit tests for Transcribe Batch request builder (`auto` → `IdentifyMultipleLanguages: true` + `LanguageOptions: ['hi-IN','en-IN']`, omits `LanguageCode`, `ContentRedaction`, `LanguageModelName`; explicit `hi-IN`/`en-IN` omits `IdentifyMultipleLanguages`), S3 JSON transcript extraction, and editable transcript gate RTL flow before `"Analyze with AI"`. | `npx vitest run tests/ai/ai-pipeline-core.test.ts src/components/report` |
| **AI-04** | Unit tests for XML delimiter sanitizer (escaping `</resident_text>` breakout attempts), Bedrock `ConverseCommand` builder (`image.source.bytes`, `toolConfig.tools[0].toolSpec.strict: true`, `toolChoice.tool`, `$schema` stripped from `z.toJSONSchema`), Zod `.strict()` rejection of invalid/extra fields, local deterministic EN/HI/Hinglish classifier + mismatch banner trigger, and RTL editable fields + advisory read-only insights + amber mismatch banner. | `npx vitest run tests/ai/ai-pipeline-core.test.ts src/core/domain/__tests__/report-intake.test.ts` |
| **AI-05** | Persistence & provenance tests: `submitReport` writes `reports`, `evidence_items`, `canonical_issues`, `issue_timeline_events` (`visibility: 'public'`, `hideActorName`), and `ai_inferences` (`modelId`, `promptVersion`, `mode`, `confidence`, `factorsJson.humanEditedFields`, `overrideByUserId: null`); RTL `"Why?"` popover opens showing provenance & human-edited fields. | `npx vitest run src/core/adapters/local/__tests__/report-submit.test.ts src/components/report` |
| **Gates** | Full repo typecheck, Amplify CDK/Lambda typecheck, lint, full Vitest suite, and Next.js Turbopack production build. | `npm run typecheck && npm run typecheck:amplify && npm run lint && npm test && npm run build` |

---

## Empirical Spike Status (Offline vs. Live AWS Gate)

No `aws` CLI or live `ap-south-1` credentials exist in this workspace (consistent with Phase 2 `02-VERIFICATION.md`).

- **Verified & testable offline (Phase 6 exit criteria):** All Zod schemas, magic-byte sniffing, XML prompt-injection defense, S3 presign/key scoping logic, Transcribe/Bedrock SDK request builders & response parsers (injected mocks), local upload + `.local-data/jobs/` async orchestration, deterministic EN/HI/Hinglish classifier, `ai_inferences` provenance persistence, `AuthzGuard` `401`/`403` + IDOR checks, MapLibre pin picker + non-WebGL fallback, and full 3-step `/report` UI.
- **Gated on live `ap-south-1` AWS credentials (document in Phase 6 verification as `human_needed`):**
  1. Test 5–15s real Delhi NCR Hinglish audio clips (Chrome WebM + iOS Safari MP4) comparing `Auto (hi-IN + en-IN)` (`IdentifyMultipleLanguages: true`) vs explicit `hi-IN`/`en-IN` `LanguageCode`.
  2. Confirm `amazon.nova-lite-v1:0` in `ap-south-1` accepts `toolSpec.strict: true` + `toolChoice.tool` + `image.source.bytes` and measure cold-start latency.
  3. Confirm S3 presigned PUT browser CORS from deployed origin, Lambda Transcribe write to `transcribe/output/*`, Aurora Data API transactional insert on submit, and Hosting SSR Compute Role `lambda:InvokeFunction` permission on `civiclens-ai-pipeline`.

---

## Recommended Plan Decomposition (for `gsd-planner`)

4 cohesive, independently verifiable plans:
1. **Plan 06-01 — Domain Contracts, UI Primitives & i18n:** `src/core/domain/report-intake.ts` (Zod v4 `.strict()`, magic-byte sniffer, XML sanitizer, state machine), `src/components/ui/switch.tsx` (+ `progress.tsx`), `src/lib/i18n/dictionaries.ts` (`reportWizard` EN/HI), expand `src/core/ports/index.ts`.
2. **Plan 06-02 — Dual-Mode Storage, Transcribe, Bedrock & Lambda Core:** `src/lib/aws/ai-pipeline-core.ts` (no `server-only`), `amplify/functions/ai-pipeline/handler.ts` (keep `resource.ts` & `backend.ts` IAM untouched), `src/core/adapters/{s3,bedrock}/`, local upload/job store + deterministic EN/HI/Hinglish AI adapter, `ReportRepository.submitReport` in both `local` and `postgres` adapters, bind `AI_MODE=bedrock` + `STORAGE_MODE=s3` in `src/core/adapters/index.ts`, add `@aws-sdk/client-lambda@3.1197.0` if direct async Lambda invoke is used, update `src/core/__tests__/adapters.test.ts`.
3. **Plan 06-03 — Authenticated `/api/reports/*` Routes:** `uploads/presign`, `uploads/local/[key]`, `transcribe`, `analyze`, `jobs/[jobId]`, `submit` — all protected by `requireSession()` + ownership checks + magic-byte validation + `Cache-Control: no-store`.
4. **Plan 06-04 — Mobile-First 3-Step `/report` Wizard:** Media compression/EXIF-stripper, `MediaRecorder` hook (`webm`/`mp4`, `60s` cap, cleanup), `ReportLocationPicker` (`ssr: false` MapLibre + GPS + non-WebGL fallback), editable transcript gate, editable AI pre-fill + amber mismatch banner + `"Why?"` provenance popover, `"Hide Name Publicly"` toggle, and `src/app/report/page.tsx` RSC auth gate.

## RESEARCH COMPLETE
