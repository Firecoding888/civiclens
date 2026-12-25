# Phase 6: AI Reporting Assistant - Context

**Gathered:** 2026-12-25
**Status:** Ready for planning

<domain>
## Phase Boundary

Deliver the authenticated, mobile-first `/report` AI Reporting Assistant (`AI-01`–`AI-05`) inside `DashboardShell`:
- Guided 3-step capture flow combining client-compressed, EXIF-stripped JPEG/PNG/WebP photo upload, EN/HI/Hinglish text input, voice recording (`MediaRecorder` handling Chrome WebM + iOS Safari MP4 with file upload fallback), interactive Delhi NCR MapLibre pin drop / GPS locator (with non-WebGL coordinate/locality fallback), and `"Hide Name Publicly"` privacy toggle.
- Dual-mode direct-to-S3 presigned PUT uploads (`STORAGE_MODE=s3`) / local filesystem upload parity (`STORAGE_MODE=local`) with asynchronous Lambda orchestration (`amplify/functions/ai-pipeline/handler.ts`) and status polling — keeping Next.js SSR routes well inside Amplify's 6 MB payload and 30s timeout limits.
- Amazon Transcribe Batch (`hi-IN` / `en-IN` with `IdentifyMultipleLanguages: true`, defaulting to `Auto` with explicit `Hindi` / `English` selector for short `<30s` clips; strictly omitting incompatible `ContentRedaction` and `ModelSettings.LanguageModelName`) surfacing an editable transcript gate before Bedrock extraction.
- Amazon Bedrock `ConverseCommand` (forced strict tool schema, XML-delimited user input, Zod output validation) extracting editable pre-fill fields (title, summary, category, severity 1–5, suggested agency, original language) plus advisory rationale/landmarks/actionability and vision-text consistency hint.
- Full AI provenance persisted in `ai_inferences` (`modelId`, `promptVersion`, `mode: 'live_aws' | 'demo_fallback'`, `confidence`, `factorsJson`, `outputJson`) with crisp provenance badges, amber mismatch warnings, and expandable `"Why?"` details.
- Authenticated report submission creates `reports`, `evidence_items`, `ai_inferences`, a new `canonical_issues` record (ready for Phase 7 duplicate matching to intercept before creation), and initial public `issue_timeline_events`.

*Out of scope for Phase 6:* Hybrid geo+vector duplicate scoring and resident `"+1 Confirm & Attach My Evidence"` prompts (Phase 7), full `/issues/[id]` Timeline UI (Phase 8), Moderator triage/merge/split dashboard and closing-photo check (Phase 9), live AWS provisioning/deployment of unconfigured cloud accounts (Phase 2/10).

</domain>

<decisions>
## Implementation Decisions

### /report Flow & Capture UX (`AI-01`)
- **D-01:** Use a **3-step guided wizard** inside `DashboardShell`:
  1. **Capture:** Photo upload (JPEG/PNG/WebP), EN/HI/Hinglish description text, Voice recorder (`MediaRecorder` + upload fallback), and interactive Delhi NCR MapLibre pin drop / GPS locator (with non-WebGL fallback).
  2. **AI Review:** Editable transcript (when voice is attached), editable AI pre-filled fields, advisory insights, vision-text consistency banner, and expandable `"Why?"` provenance popover.
  3. **Confirm & Submit:** Compact review summary, `"Hide Name Publicly"` privacy toggle (seeded from the resident's `user_profiles.hideNamePublicly` setting, overrideable per report), and final Submit CTA linking directly to `/dashboard` and `/issues/[id]`.
- **D-02:** Client-side photo handling strips EXIF metadata via `<canvas>` re-encoding (preserving orientation before stripping), validates JPEG/PNG/WebP, resizes to `<= 1600px` max edge targeting `<= 1.5 MB` (hard server/presign cap `5 MB`).
- **D-03:** Voice capture supports browser `MediaRecorder` auto-detecting Chrome/Android `audio/webm` and iOS Safari `audio/mp4`, caps recordings at `60s` with a gentle `<30s` clarity hint, and offers an audio file upload fallback (`.webm`, `.mp4`, `.m4a`, `.wav`, `.mp3`, `<= 10 MB`).
- **D-04:** Location pin picker reuses Phase 5's `MapLibre` (`ssr: false`, OpenFreeMap `positron`, `data-lenis-prevent`) and `delhi-ncr-localities.ts` gazetteer, plus a `"Use My Location"` GPS button (gracefully falling back to Connaught Place center if denied) and an accessible non-WebGL locality/coordinate fallback.

### Async Upload & Dual-Mode AI Orchestration (`AI-02`)
- **D-05:** Use a **dual-mode presigned PUT + async job polling contract** across both `local` and `aws` modes so tests and demos exercise identical state transitions (`idle → uploading → transcribing → analyzing → ready | failed`):
  - **`STORAGE_MODE=s3` / `AI_MODE=bedrock`:** Direct-to-S3 presigned PUT URL under `evidence/raw/{entity_id}/*` (`@aws-sdk/s3-request-presigner`), async invocation of `amplify/functions/ai-pipeline/handler.ts` (keeping Next.js SSR safely under 6 MB payload / 30s timeout), and polling via `GET /api/reports/jobs/[jobId]`.
  - **`STORAGE_MODE=local` / `AI_MODE=local`:** Local upload endpoint storing validated bytes under gitignored `.local-data/uploads/` (never bundled into SSR/public statically), instant deterministic mock transcription & multilingual classification with `mode: 'demo_fallback'`, persisted job status via `.local-data/`, and zero live AWS dependency.
- **D-06:** Bind `AI_MODE=bedrock` and `STORAGE_MODE=s3` cleanly in `src/core/adapters/index.ts` (replacing the Phase 1–5 placeholder throw) while preserving fail-closed behavior — never silently falling back to local mocks when live AWS modes are explicitly requested.

### Voice Transcription & Editable Transcript Gate (`AI-03`)
- **D-07:** Language selector defaults to **`Auto (hi-IN + en-IN)`** with explicit **`Hindi (hi-IN)`** and **`English (en-IN)`** pill options for short `<30s` Hinglish/Hindi clips where single-language mode can be more accurate.
- **D-08:** Enforce an **editable transcript gate before Bedrock extraction**: once transcription finishes, surface the detected language + editable transcript textarea so the resident can fix misheard Delhi NCR street names/landmarks before triggering (or re-running) Bedrock classification via `"Analyze with AI"` / `"Re-analyze"`.
- **D-09:** Live AWS Transcribe Batch strictly omits `ContentRedaction` and `ModelSettings.LanguageModelName` whenever `IdentifyMultipleLanguages: true` is active (hard AWS API constraint documented in `amplify/functions/ai-pipeline/handler.ts`). CivicLens strips PII in its own DTO layer.

### Bedrock Extraction, Editable Pre-Fill & Provenance (`AI-04`, `AI-05`)
- **D-10:** Core extracted fields are **editable** on Step 2: `normalizedTitleEn`, `normalizedSummaryEn`, `category` (5 categories), `severity` (1–5), `suggestedAgency` (advisory Delhi NCR jurisdiction), and `originalLanguage` (`en | hi | hinglish`). Secondary AI signals (`subcategory`, `urgencyRationale`, `landmarkHints`, `actionability`, `visionTextConsistencyHint`) render as **read-only advisory insights** so residents clearly see what the AI inferred without overwriting structured rationale.
- **D-11:** When vision and text/transcript disagree (e.g., pothole photo paired with garbage text), render an **amber advisory mismatch banner** (using CivicLens orange/amber surface tokens, non-blocking) inviting the resident to verify the category or photo before submitting.
- **D-12:** Every inference persists structured provenance in `ai_inferences` (`modelId`, `promptVersion`, `mode: 'live_aws' | 'demo_fallback'`, `confidence`, `factorsJson`, `outputJson`). On the UI, display crisp provenance badges (`AI Verified` / `Demo Fallback` + confidence %) with an **expandable `"Why?"` popover** revealing model ID, prompt version, execution mode, contributing factors, and human-edited field tracking (stored inside `factorsJson` so `overrideByUserId` remains clean for Phase 9 moderator overrides).
- **D-13:** Live Bedrock `ConverseCommand` uses a **forced strict tool schema**, wraps untrusted resident text/transcript in **XML delimiters** (prompt-injection defense), validates output with **Zod v4 `.strict()`**, and enforces **authoritative server-side auth (`AuthzGuard`)** on every upload/job/submit route (`401` when unauthenticated; `redirect('/sign-in?next=%2Freport')` on RSC).

### Claude's Discretion
- Exact wizard step indicator & responsive mobile layout (ensuring `48px` hit targets, `data-lenis-prevent` on scrollable inner panels/map, `overflow-x: clip`, Devanagari `line-height >= 1.5`, Western numerals `0–9`, strictly `400`/`600` weights, `14/16/24/36px` scale).
- Exact Zod schemas & expanded `ReportRepository` / `AiPipelinePort` / `StoragePort` method signatures (preserving backward compatibility with Phases 1–5 tests).
- Exact deterministic EN/HI/Hinglish keyword/vision-stub heuristics in the local fallback AI adapter so demo submissions across potholes, garbage, water leakage, streetlights, and drainage look realistic (including a triggerable mismatch hint demo path).
- Exact API route structure under `src/app/api/reports/` (e.g. `uploads/presign`, `uploads/local/[key]`, `analyze`, `jobs/[jobId]`, `submit`).

</decisions>

<canonical_refs>
## Canonical References

**Downstream agents MUST read these before planning or implementing.**

### Project Scope & Requirements
- `.planning/REQUIREMENTS.md` — `AI-01`–`AI-05`
- `.planning/ROADMAP.md` — Phase 6 goal, success criteria & Hinglish audio/Bedrock empirical spike flag
- `.planning/PROJECT.md` — CivicLens core value & AWS Amplify hackathon constraints

### Prior Phase Foundations
- `.planning/phases/01-project-architecture-and-design-system/01-UI-SPEC.md` — Design tokens (`400`/`600`, `14/16/24/36px`, mint/navy/blue/orange surfaces), `Noto Sans Devanagari` `line-height >= 1.5`, `48px` mobile hit targets, `data-lenis-prevent`, `overflow: clip`
- `.planning/phases/02-aws-amplify-infrastructure/02-VERIFICATION.md` — S3 bucket paths (`evidence/raw/{entity_id}/*`), Lambda IAM permissions (`s3:GetObject`, `bedrock:InvokeModel`, `transcribe:*`), Amplify 6 MB / 30s SSR boundaries
- `.planning/phases/03-authentication-and-database/03-CONTEXT.md` — `AuthzGuard`, `"Hide Name Publicly"` (`AUTH-04`), `.local-data/civiclens-db.json` store
- `.planning/phases/04-resident-dashboard/04-CONTEXT.md` — Authenticated `DashboardShell` visual reference, IST timestamps (`Asia/Kolkata`)
- `.planning/phases/05-civic-intelligence-map/05-CONTEXT.md` — `MapLibre` `ssr: false` pattern, `delhi-ncr-localities.ts`, `JURISDICTION_SLA_MAP`

### Existing Implementation & Research
- `src/db/schema.ts` — `reports`, `evidence_items`, `ai_inferences`, `canonical_issues`, `issue_timeline_events`
- `src/core/ports/index.ts` — `ReportRepository`, `AiPipelinePort`, `StoragePort`
- `src/core/adapters/index.ts` — Adapter factory (`AI_MODE`, `STORAGE_MODE`, `DATA_SOURCE`)
- `amplify/functions/ai-pipeline/handler.ts` — Lambda stub documenting Transcribe `IdentifyMultipleLanguages` API constraint
- `.planning/research/STACK.md` — `@aws-sdk/client-bedrock-runtime`, `@aws-sdk/client-transcribe`, `@aws-sdk/client-s3`, `@aws-sdk/s3-request-presigner`, `amazon.nova-lite-v1:0`
- `GEMINI.md` — Workspace constraints

</canonical_refs>

<code_context>
## Existing Code Insights

### Reusable Assets
- `src/components/layout/DashboardShell.tsx` — Authenticated shell wrapping `/report`.
- `src/core/domain/delhi-ncr-localities.ts` & `src/core/domain/jurisdictions.ts` — Curated Delhi NCR gazetteer and 7-agency advisory routing/SLA map.
- `src/core/domain/types.ts` — Shared Zod v4 enums (`IssueCategorySchema`, `JurisdictionSchema`, `LanguageCodeSchema`, `SafeIdSchema`).
- `src/core/adapters/local/store.ts` — Persistent JSON snapshot store under `.local-data/civiclens-db.json`.
- `src/lib/auth/authz-guard.ts` & `src/lib/format-ist.ts` — Server-side RBAC + deterministic IST timestamp formatting.
- `src/components/ui/{button,card,badge,input,textarea,select,switch,popover,dialog,skeleton}.tsx` — Radix primitives ready for the 3-step wizard and `"Why?"` popover.

### Established Patterns
- Strict `server-only` guards on adapters, env, and AWS SDK clients; UI never imports `@aws-sdk/*`.
- MapLibre GL JS v6 loaded exclusively via `next/dynamic(..., { ssr: false })` with namespace import `import * as maplibregl from 'maplibre-gl'` and `map.remove()` cleanup.
- Non-destructive Evidence Graph writes with `visibility: 'public'` vs `'internal'` timeline events and PII-stripped public DTOs.
- Bilingual `EN | हिं` microcopy dictionary (`src/lib/i18n/`) with Western numerals (`0–9`).

### Integration Points
- Replace `src/app/report/page.tsx` placeholder with authenticated RSC + 3-step wizard client component (`src/components/report/`).
- Expand `src/core/ports/index.ts` and implement live/local adapters in `src/core/adapters/s3/`, `src/core/adapters/bedrock/`, `src/core/adapters/local/`, and `src/core/adapters/postgres/` (report submission + `ai_inferences` persistence).
- Implement `amplify/functions/ai-pipeline/handler.ts` orchestration for async S3/Transcribe/Bedrock execution.
- Add authenticated API routes under `src/app/api/reports/` protected by `AuthzGuard`.

</code_context>

<specifics>
## Specific Ideas

- Keep the Phase 6 submission seam cleanly extensible for **Phase 7 Duplicate Detection** (`submitReport` returns the created report & canonical issue ID plus normalized summary/coords so Phase 7 can plug in 3-band candidate matching and resident `"+1 Confirm & Attach My Evidence"` without rewriting the wizard).
- Keep the existing `amplify/functions/ai-pipeline/resource.ts` IAM policies least-privilege (matching Phase 2 patch `2e245c0`: `s3:GetObject`, `bedrock:InvokeModel` — no `s3:HeadObject` or `bedrock:Converse`).
- Note empirical spike item from ROADMAP.md: during planning/verification, document/test `Auto (hi-IN + en-IN)` vs explicit `hi-IN`/`en-IN` and Bedrock strict-tool latency when live AWS creds are available; keep offline tests deterministic via `AI_MODE=local`.

</specifics>

<deferred>
## Deferred Ideas

- Hybrid geo + `vector(1024)` duplicate candidate scoring & resident confirmation modal (Phase 7: `DEDUP-01`–`DEDUP-04`).
- Full `/issues/[id]` Timeline UI with HI↔EN toggle & reopen flow (Phase 8: `TIME-01`–`TIME-04`).
- Real-time streaming Transcribe captioning during live recording (v2 `STRM-01`).
- Advisory EXIF GPS/timestamp consistency check vs dropped pin (v2 `EXIF-01`).
- Offline IndexedDB draft queue / PWA (v2 `OFF-01`).

</deferred>

---

*Phase: 6-AI Reporting Assistant*
*Context gathered: 2026-12-25*
