---
phase: 06-ai-reporting-assistant
status: human_needed
score: 5/5
verified_at: 2026-12-25T07:06:00Z
requirements:
  - AI-01
  - AI-02
  - AI-03
  - AI-04
  - AI-05
decisions:
  - D-01
  - D-02
  - D-03
  - D-04
  - D-05
  - D-06
  - D-07
  - D-08
  - D-09
  - D-10
  - D-11
  - D-12
  - D-13
human_verification:
  - Live `ap-south-1` Transcribe Batch accuracy/latency on real Delhi NCR Hinglish/Hindi `<30s` audio clips (`audio/webm` from Chrome/Android and `audio/mp4` from iOS Safari), comparing `auto (hi-IN + en-IN)` vs explicit `hi-IN` / `en-IN`
  - Live `ap-south-1` Bedrock `amazon.nova-lite-v1:0` `ConverseCommand` with `toolSpec.strict: true` + `image.source.bytes` cold-start latency and JSON Schema adherence
  - Live browser direct-to-S3 presigned PUT CORS (`PUT`, `Content-Type`), Transcribe S3 `OutputKey` JSON readback, Aurora Data API transactional submit, and Amplify async Lambda invoke IAM (`InvocationType: 'Event'`)
  - Real-device mobile browser (`360–390px`) visual & interaction check: `min-h-12` hit targets, Devanagari matra unclipped line-height in `hi` mode, real `MediaRecorder` permission/stop/cleanup, EXIF stripping on rotated phone photo, and MapLibre wheel-zoom isolation via `data-lenis-prevent`
---

# Phase 6: AI Reporting Assistant — Verification Report

**Status:** `human_needed`  
**Score:** `5/5` requirements verified (`13/13` locked decisions satisfied in code; Phase 2 IAM patch `2e245c0` preserved verbatim; parallel Vitest DB race fixed & photo compression target/hard-limit tests added; live `ap-south-1` AWS & browser checks remain `human_needed`)  
**Verified at:** `2026-12-25T07:12:30Z`

## Executive Summary

Phase 6 (`06-01`–`06-04`) delivers the authenticated, mobile-first 3-step `/report` AI Reporting Assistant inside `DashboardShell`, pure Zod v4 `.strict()` report-intake contracts, dual-mode S3/Bedrock and local filesystem adapters, wired `civiclens-ai-pipeline` Lambda orchestration, six authenticated `/api/reports/*` route handlers, and full `ai_inferences` provenance persistence ready for Phase 7 duplicate detection and Phase 9 moderator overrides.

`npm run typecheck`, `npm run typecheck:amplify`, `npm run lint`, `npm run build`, static security/anti-pattern checks, and **3 consecutive parallel `npm test` runs (`37/37` files, `209/209` tests each)** passed with zero flakiness and zero mutation to `.local-data/civiclens-db.json` (SHA-256 unchanged). Client-side photo compression (`<= 1.5 MB` target, `1600px` max edge, `5 MB` hard cap, WebP→JPEG fallback) is now directly covered by unit tests in `media-utils.test.ts` without weakening server-side validation. No AWS resources or IAM policies were modified.

---

## Requirement Verification Matrix

| Req | Criterion | Verified Evidence | Status |
|-----|-----------|-------------------|--------|
| **AI-01** | 3-step `/report` wizard in `DashboardShell`; EXIF-stripping canvas resize (`<=1600px`, `5 MB` cap); EN/HI/Hinglish text; `MediaRecorder` WebM/MP4 `60s` cap + upload fallback + track cleanup; MapLibre pin drop (`ssr: false`, `import.meta.url` worker, GPS + non-WebGL fallback); `"Hide Name Publicly"` seeded from profile & overrideable; `min-h-12` hit targets; `data-lenis-prevent`; zero `dangerouslySetInnerHTML`. | [page.tsx](file:///Users/akarsh/Desktop/Project_2/src/app/report/page.tsx), [ReportWizardClient.tsx](file:///Users/akarsh/Desktop/Project_2/src/components/report/ReportWizardClient.tsx), [StepCapture.tsx](file:///Users/akarsh/Desktop/Project_2/src/components/report/StepCapture.tsx), [StepConfirmSubmit.tsx](file:///Users/akarsh/Desktop/Project_2/src/components/report/StepConfirmSubmit.tsx), [media-utils.ts](file:///Users/akarsh/Desktop/Project_2/src/components/report/media-utils.ts), [useVoiceRecorder.ts](file:///Users/akarsh/Desktop/Project_2/src/components/report/useVoiceRecorder.ts), [ReportLocationPicker.tsx](file:///Users/akarsh/Desktop/Project_2/src/components/report/ReportLocationPicker.tsx) | PASS |
| **AI-02** | Dual-mode presigned PUT (`STORAGE_MODE=s3`) / local upload store (`.local-data/uploads/`); async job polling (`.local-data/jobs/`); `amplify/functions/ai-pipeline/handler.ts` wired to `runAiPipelineJob`; `AI_MODE: 'mock' \| 'bedrock'` fail-closed binding in `src/core/adapters/index.ts`; Phase 2 patch `2e245c0` IAM preserved (`s3:GetObject`, `bedrock:InvokeModel` — no `s3:HeadObject`, no `bedrock:Converse`). | [env.ts](file:///Users/akarsh/Desktop/Project_2/src/lib/env.ts), [adapters/index.ts](file:///Users/akarsh/Desktop/Project_2/src/core/adapters/index.ts), [s3/index.ts](file:///Users/akarsh/Desktop/Project_2/src/core/adapters/s3/index.ts), [bedrock/index.ts](file:///Users/akarsh/Desktop/Project_2/src/core/adapters/bedrock/index.ts), [upload-store.ts](file:///Users/akarsh/Desktop/Project_2/src/core/adapters/local/upload-store.ts), [handler.ts](file:///Users/akarsh/Desktop/Project_2/amplify/functions/ai-pipeline/handler.ts), [backend.ts](file:///Users/akarsh/Desktop/Project_2/amplify/backend.ts) (`git diff 2e245c0` empty) | PASS (live AWS `human_needed`) |
| **AI-03** | Transcribe Batch `auto` (`IdentifyMultipleLanguages: true` + `LanguageOptions: ['hi-IN', 'en-IN']`, omits `LanguageCode`, `ContentRedaction`, `ModelSettings.LanguageModelName`) vs explicit `hi-IN`/`en-IN`; reads S3 `OutputKey` (never fetches `TranscriptFileUri`); editable transcript gate before Bedrock extraction + `"Re-analyze"`. | [ai-pipeline-core.ts](file:///Users/akarsh/Desktop/Project_2/src/lib/aws/ai-pipeline-core.ts#L120-L169), [StepAiReview.tsx](file:///Users/akarsh/Desktop/Project_2/src/components/report/StepAiReview.tsx#L106-L165), [ai-pipeline-core.test.ts](file:///Users/akarsh/Desktop/Project_2/tests/ai/ai-pipeline-core.test.ts) | PASS (live Hinglish `human_needed`) |
| **AI-04** | Bedrock `ConverseCommand` with `toolSpec.strict: true`, `toolChoice.tool`, `$schema` stripped from `z.toJSONSchema()`, XML delimiter sanitizer, Zod v4 `.strict()`, editable core fields vs read-only advisory insights, amber mismatch banner. | [report-intake.ts](file:///Users/akarsh/Desktop/Project_2/src/core/domain/report-intake.ts#L316-L368), [ai-pipeline-core.ts](file:///Users/akarsh/Desktop/Project_2/src/lib/aws/ai-pipeline-core.ts#L244-L355), [StepAiReview.tsx](file:///Users/akarsh/Desktop/Project_2/src/components/report/StepAiReview.tsx#L167-L505) | PASS (live Nova Lite `human_needed`) |
| **AI-05** | `submitReport` persists `reports`, `evidence_items`, `canonical_issues`, `issue_timeline_events` (`visibility: 'public'`), and `ai_inferences` (`modelId`, `promptVersion`, `mode`, `confidence`, `factorsJson.humanEditedFields`, `overrideByUserId: null`); provenance clamped to active `AI_MODE` + `jobId` IDOR `403` check in `POST /api/reports/submit`; `"Why?"` popover renders provenance cleanly. | [local/index.ts](file:///Users/akarsh/Desktop/Project_2/src/core/adapters/local/index.ts#L576-L789), [postgres/index.ts](file:///Users/akarsh/Desktop/Project_2/src/core/adapters/postgres/index.ts#L1017-L1253), [submit/route.ts](file:///Users/akarsh/Desktop/Project_2/src/app/api/reports/submit/route.ts#L101-L164), [AiProvenancePopover.tsx](file:///Users/akarsh/Desktop/Project_2/src/components/report/AiProvenancePopover.tsx) | PASS |

---

## Locked Decision Matrix (`D-01`–`D-13`)

| Decision | Summary | Verified |
|----------|---------|----------|
| **D-01** | 3-step guided wizard (`Capture → AI Review → Confirm & Submit`) inside `DashboardShell`; Step 3 links to `/dashboard` and `/issues/${canonicalPublicKey}` | PASS — `ReportWizardClient.tsx`, `StepCapture.tsx`, `StepAiReview.tsx`, `StepConfirmSubmit.tsx`, `src/app/report/page.tsx` |
| **D-02** | Canvas EXIF stripping (`createImageBitmap({ imageOrientation: 'from-image' })` + `HTMLImageElement` fallback), JPEG/PNG/WebP, resize `<= 1600px`, target `<= 1.5 MB`, hard cap `5 MB` | PASS — `media-utils.ts` (`PHOTO_MAX_EDGE_PX = 1600`, `PHOTO_TARGET_BYTES = 1_500_000`, `PHOTO_MAX_BYTES = 5 MB`) + `report-intake.ts` |
| **D-03** | `MediaRecorder` negotiating `audio/webm` ↔ `audio/mp4`, `60s` cap, `<30s` clarity hint, upload fallback (`.webm/.mp4/.m4a/.wav/.mp3`, `<= 10 MB`), track/timer/URL cleanup | PASS — `useVoiceRecorder.ts`, `media-utils.ts`, `StepCapture.tsx` |
| **D-04** | MapLibre (`ssr: false`, `import.meta.url` worker, OpenFreeMap `positron`, `data-lenis-prevent`, `map.remove()` cleanup), GPS with Connaught Place fallback, non-WebGL locality/coordinate fallback | PASS — `ReportLocationPicker.tsx`, dynamic import in `StepCapture.tsx` |
| **D-05** | Dual-mode presigned PUT + async job polling (`idle → uploading → transcribing → transcript_ready → analyzing → ready \| failed`); local bytes under `.local-data/uploads/` and jobs under `.local-data/jobs/` | PASS — `presign/route.ts`, `local/[...key]/route.ts`, `jobs/[jobId]/route.ts`, `upload-store.ts`, `s3/index.ts`, `bedrock/index.ts` |
| **D-06** | `AI_MODE=bedrock` and `STORAGE_MODE=s3` bound cleanly in `src/core/adapters/index.ts` with fail-closed behavior and zero silent mock fallback | PASS — `src/core/adapters/index.ts`, `src/lib/env.ts` (`AI_MODE: z.enum(['mock', 'bedrock'])`) |
| **D-07** | Default `Auto (hi-IN + en-IN)` with explicit `Hindi (hi-IN)` and `English (en-IN)` pill buttons (`min-h-12`) | PASS — `StepCapture.tsx`, `report-wizard.test.tsx` |
| **D-08** | Editable transcript gate before Bedrock extraction with `"Analyze with AI"` / `"Re-analyze"` trigger | PASS — `StepAiReview.tsx`, `ReportWizardClient.tsx` |
| **D-09** | Transcribe Batch omits `ContentRedaction` and `ModelSettings.LanguageModelName` (and `LanguageCode`) when `IdentifyMultipleLanguages: true` is active | PASS — `ai-pipeline-core.ts` (`assertTranscribeOptionsSafe`), JSDoc preserved in `handler.ts` |
| **D-10** | Core 6 fields editable (`normalizedTitleEn`, `normalizedSummaryEn`, `category`, `severity`, `suggestedAgency`, `originalLanguage`); secondary insights strictly read-only plain text | PASS — `StepAiReview.tsx`, `report-wizard.test.tsx` |
| **D-11** | Non-blocking amber mismatch banner (`bg-[#FFF7ED] border-[#FED7AA] text-[#C2410C]`) when `visionTextConsistency === 'mismatch'` | PASS — `StepAiReview.tsx`, `local/ai-pipeline.ts` |
| **D-12** | Persisted `ai_inferences` provenance (`modelId`, `promptVersion`, `mode`, `confidence`, `factorsJson.humanEditedFields`, `overrideByUserId: null`) + crisp badge & expandable `"Why?"` popover | PASS — `local/index.ts`, `postgres/index.ts`, `AiProvenancePopover.tsx` |
| **D-13** | Forced strict tool schema (`toolSpec.strict: true`, `toolChoice.tool`, `$schema` stripped), XML-delimited escaped inputs, Zod v4 `.strict()`, authoritative `requireSession()` / `getServerSession()` auth on every route & RSC | PASS — `report-intake.ts`, `ai-pipeline-core.ts`, all 6 routes in `src/app/api/reports/`, `src/app/report/page.tsx` |

---

## Security, IAM & Static Hygiene Verification

| Check | Command / Scope | Result |
|-------|-----------------|--------|
| Phase 2 IAM patch `2e245c0` preserved | `git diff 2e245c0 -- amplify/functions/ai-pipeline/resource.ts amplify/backend.ts` | CLEAN (empty diff) |
| No `HeadObjectCommand`, `s3:HeadObject`, or `bedrock:Converse` action grants | `grep -rnE "HeadObjectCommand\|s3:HeadObject\|bedrock:Converse" src/core/adapters/s3/ src/lib/aws/ai-pipeline-core.ts amplify/` | CLEAN (comments only) |
| Zero `@/`, `server-only`, `node:fs`, `@aws-sdk/`, or `jurisdictions` imports in `report-intake.ts` | `grep` | CLEAN |
| Zero `@/`, `server-only`, or `next/` imports in `ai-pipeline-core.ts` | `grep` | CLEAN |
| Zero `dangerouslySetInnerHTML`, `@aws-sdk/*`, `src/lib/env`, or `public/vendor/maplibre-gl-worker.mjs` in `src/components/report/` | `grep` + `report-wizard.test.tsx` | CLEAN (only test assertions) |
| `server-only` present on all server adapter modules & `src/lib/env.ts` | `grep -L "server-only"` | CLEAN |
| `NEXT_PUBLIC_` secrets check | `grep -rn "NEXT_PUBLIC_" src/ amplify/` | CLEAN (only `NEXT_PUBLIC_MAP_STYLE_URL` and public Cognito pool/client/region IDs) |
| Legacy `middleware.ts` / `.eslintrc.*` check | `ls` | CLEAN (none found) |
| `max(1.5` check in `src/` | `grep -rn "max(1\.5" src/` | CLEAN |
| `font-medium` / `font-bold` in `src/components/ui/` and `src/components/report/` | `grep` | CLEAN |
| `overflow-hidden` in `src/components/report/` | `grep` | CLEAN (only on photo thumbnail frame and MapLibre map container, zero sticky ancestors) |
| `data-lenis-prevent` in `src/components/report/` | `grep` | PASS (7 placements: 3 `SelectContent`, locality listbox, MapLibre container, fallback `SelectContent`, `AiProvenancePopover` `PopoverContent`) |
| `min-h-12` (`48px`) hit targets in `src/components/report/` | `grep -c` | PASS (33 occurrences across all 6 UI files) |
| Route-level IDOR & upload hardening | Inspected all 6 handlers under `src/app/api/reports/` | PASS (`requireSession()`, owner checks, `403` on cross-user `jobId`/keys, `413` streaming cap, `415` magic-byte check, `nosniff`, `Cache-Control: no-store`, `404` for local upload route when `STORAGE_MODE=s3`, `AI_MODE` provenance clamping) |

---

## Automated Verification Command Outputs

| Command | Result |
|---------|--------|
| `npm run typecheck` (`tsc --noEmit`) | PASS (exit 0) |
| `npm run typecheck:amplify` (`tsc --noEmit -p amplify/tsconfig.json`) | PASS (exit 0) |
| `npm run lint` (`eslint`) | PASS (exit 0) |
| `npm test` (×3 consecutive parallel runs) | **PASS — 37/37 files, 209/209 tests on all 3 runs** (`.local-data/civiclens-db.json` SHA-256 unchanged: `5b273465355dbfe137a0486ef42bc4641158213cd5ab7548d6730dc558ca91d1`). Includes `local-store.test.ts` (`CIVICLENS_LOCAL_STORE_PATH` override test) and `media-utils.test.ts` (`compressAndStripExif` 1600px, `<= 1.5 MB` target, WebP→JPEG fallback, `1.5–5 MB` acceptance, `PHOTO_TOO_LARGE` rejection). |
| `npm run build` (`next build`, Next.js `16.5.3` Turbopack) | PASS (exit 0; `/report` and all 6 `/api/reports/*` routes built cleanly as dynamic `ƒ` routes; pre-existing dynamic `fs` tracing warnings emitted — see below) |

---

## Findings & Observations (Non-Blocking)

1. **~~Shared `.local-data/civiclens-db.json` parallel Vitest worker race~~ — RESOLVED (2026-12-25):**
   - Added `resolveLocalStorePath()` reading `process.env.CIVICLENS_LOCAL_STORE_PATH` in `src/core/adapters/local/store.ts` (defaulting `getLocalStore`, `saveLocalStore`, and `resetLocalStore` dynamically while preserving `LOCAL_STORE_PATH` for `scripts/seed.ts`).
   - Configured per-worker isolated temp paths in `vitest.setup.ts` (`os.tmpdir()` + `pid` + `VITEST_POOL_ID`/`VITEST_WORKER_ID` + `randomUUID()`, cleaned on worker exit).
   - Verified with **3 consecutive parallel `npm test` runs** (`37/37` files, `209/209` tests each) and matching before/after SHA-256 hashes on `.local-data/civiclens-db.json`.
2. **Photo compression target & hard limit coverage — VERIFIED (2026-12-25):**
   - Confirmed `media-utils.ts` compresses images to `PHOTO_MAX_EDGE_PX = 1600`, targets `PHOTO_TARGET_BYTES = 1_500_000` (`<= 1.5 MB`) across `[0.85, 0.72, 0.6, 0.5]` WebP→JPEG quality steps, accepts smallest valid output `<= PHOTO_MAX_BYTES` (`5 * 1024 * 1024`), and throws `PHOTO_TOO_LARGE` above `5 MB` without weakening server-side limits in `report-intake.ts`.
   - Added 5 unit tests in `src/components/report/__tests__/media-utils.test.ts` covering the constants, 1600px resize + quality step-down to `<= 1.5 MB`, WebP→JPEG fallback, `1.5–5 MB` acceptance, and `PHOTO_TOO_LARGE` rejection.
3. **Unused `aiInferenceId` returned when no AI metadata is supplied (Minor):**
   - Both `local/index.ts` and `postgres/index.ts` generate a UUID for `aiInferenceId` and return it in `SubmitReportResult` even when `hasAiMetadata` is `false` (no row is inserted into `ai_inferences`). `issueTimelineEvents.payloadJson.aiInferenceId` correctly stores `null`.
   - *Recommended follow-up:* Consider making `SubmitReportResult.aiInferenceId` nullable in a future contract cleanup when manual-only (no-AI) submissions occur.
4. **Turbopack dynamic `fs` tracing warnings during `next build` (Pre-existing + Phase 6):**
   - Dynamic `fs` tracing warnings emitted for `src/core/adapters/local/store.ts`, `src/core/adapters/local/upload-store.ts`, and `src/lib/auth/cognito-server.ts`. Pre-existing pattern; should be resolved (`/*turbopackIgnore: true*/` or scoped paths) before Phase 10 Amplify Hosting deployment to protect the ~220 MB SSR package limit.

---

## Human Verification Required (`human_needed`)

1. **Live `ap-south-1` Transcribe Batch Hinglish spike (`AI-03`):**
   - Record/upload 5–15s real Delhi NCR Hinglish/Hindi clips (`audio/webm` from Chrome/Android and `audio/mp4` from iOS Safari) in a deployed AWS sandbox with `STORAGE_MODE=s3 AI_MODE=bedrock`.
   - Compare `Auto (hi-IN + en-IN)` vs explicit `hi-IN` and `en-IN` accuracy on street/landmark names and confirm `OutputKey` S3 JSON readback succeeds cleanly without `ContentRedaction`/`LanguageModelName` errors.
2. **Live `ap-south-1` Bedrock `ConverseCommand` strict-tool latency (`AI-04`):**
   - Trigger `/api/reports/analyze` with `AI_MODE=bedrock` and a real JPEG/WebP photo + Hinglish transcript; measure cold-start/warm latency for `amazon.nova-lite-v1:0` with `toolSpec.strict: true` and verify `ai_inferences` row stores `mode: 'live_aws'`.
3. **End-to-end AWS Amplify Hosting flow (`AI-02`, `AI-05`):**
   - Verify browser direct-to-S3 presigned PUT CORS headers (`PUT`, `Content-Type`), async Lambda `InvocationType: 'Event'` invoke IAM permission, `GET /api/reports/jobs/[jobId]` polling transition, and transactional Aurora Data API persistence (`reports`, `evidence_items`, `canonical_issues`, `issue_timeline_events`, `ai_inferences`).
4. **Browser & mobile visual/interaction checks (`AI-01`):**
   - Check `/report` at `360–390px` viewport width in both `EN` and `हिं` modes for unclipped Devanagari matras, zero horizontal overflow, `>= 48px` tap targets, real `MediaRecorder` stop/cleanup, EXIF orientation preservation on rotated phone photo, and MapLibre wheel-zoom isolation via `data-lenis-prevent`.
