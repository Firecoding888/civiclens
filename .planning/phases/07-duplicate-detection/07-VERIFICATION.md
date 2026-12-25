---
phase: 7
slug: duplicate-detection
status: human_needed
score: 16/16
verified_at: 2026-12-25T09:28:00Z
requirements:
  - DEDUP-01
  - DEDUP-02
  - DEDUP-03
  - DEDUP-04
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
human_verification:
  - id: HV-07-01
    requirement: DEDUP-01
    description: Live ap-south-1 Bedrock Cohere Embed Multilingual v3 & Titan v2 fallback latency, 1024-dim output, and embeddingModel persistence
    instructions: With AWS credentials and AI_MODE=bedrock, call POST /api/reports/duplicates/check and verify 1024-dim vectors and persisted embeddingModel attribution across both primary Cohere v3 and fallback Titan v2.
  - id: HV-07-02
    requirement: DEDUP-01, DEDUP-04
    description: Live Aurora PostgreSQL Serverless v2 ST_DWithin GiST CTE + ::vector cosine query under aws-data-api/pg
    instructions: With DATA_SOURCE=aws against ap-south-1 Aurora Serverless v2, submit near-duplicate and hard-negative reports and confirm ST_DWithin + ::vector executes cleanly and updates canonical metrics atomically with onConflictDoNothing delta-safe confirmCount.
  - id: HV-07-03
    requirement: DEDUP-03
    description: Real-device mobile (360-390px) visual & matra check of Step 3 DuplicateCandidatesCard in EN & HI
    instructions: Open /report at 360px viewport width in both EN and HI modes, trigger confirm_prompt and auto_link undo states, and verify zero horizontal overflow, unclipped Devanagari matras, Western numerals, and >= 48px touch targets.
---

# Phase 7: Duplicate Detection — Verification Report

**Status:** `human_needed` (automated goal-backward verification **16/16 passed**; 3 live AWS / real-device mobile checks remain in `human_verification` per `07-VALIDATION.md`)
**Verified:** 2026-12-25
**Codebase Commit Checked:** `ed1df12`

---

## Executive Summary

Phase 7 (`Duplicate Detection`) was verified directly against source files on disk, git history, static hygiene scans, TypeScript (`typecheck` + `typecheck:amplify`), ESLint, targeted Phase 7 tests, full Vitest suite (**42/42 files, 253/253 tests**), and Next.js 16 production build (`npm run build`). Zero production defects, zero IAM policy diffs, zero `'pending-phase-7'` stubs, and zero raw `cosineDistance(` calls remain in `src/`.

All 4 Phase 7 requirements (`DEDUP-01`–`DEDUP-04`), all 12 locked decisions (`D-01`–`D-12`), and prior audit safeguards (`B-01`, `W-01`, `W-04`) are verified in code and automated tests. Only live `ap-south-1` AWS Bedrock/Aurora execution and real-device `360–390px` browser visual verification remain pending manual confirmation.

---

## Requirement Verification Matrix (`DEDUP-01`–`DEDUP-04`)

| Requirement | Status | Direct Code Evidence | Test Evidence |
|-------------|--------|----------------------|---------------|
| **DEDUP-01**: Category-tuned spatial pre-filter + 1024-dim embeddings (`cohere.embed-multilingual-v3` via `InvokeModelCommand`, `amazon.titan-embed-text-v2:0` fallback, `embedding_model` guard) + local Haversine/cosine parity | **PASS** *(live AWS smoke in `human_verification`)* | `src/core/domain/duplicate-detection.ts` (`CATEGORY_RADII`, `DUPLICATE_WEIGHTS`, `NO_VECTOR_MAX_SCORE`, `createSemanticEmbedding`); `src/core/adapters/bedrock/index.ts` (`generateBedrockEmbeddingWithClient`, `InvokeModelCommand` only, `TITAN_EMBED_FALLBACK_MODEL_ID`); `src/lib/aws/health-probe-core.ts` (`inputType: 'search_document' \| 'search_query'`); `src/core/adapters/local/ai-pipeline.ts` (`SEED_EMBEDDING_MODEL = 'local-seeded-v1'`); `src/core/adapters/postgres/index.ts` (`ST_SetSRID(ST_MakePoint(lng, lat), 4326)::geography`, `JSON.stringify(vector)::vector`, `ci.embedding_model = ${activeModelId}`) | `tests/ai/duplicate-eval.test.ts` (1/1, `falseAutoLinks === 0`, 12 labeled EN/HI/Hinglish cases); `tests/ai/embeddings.test.ts` (15/15); `src/core/domain/__tests__/duplicate-detection.test.ts` (13/13); `src/core/adapters/local/__tests__/duplicate-detection.test.ts` (`D-10` mismatch cap `<= 0.85`) |
| **DEDUP-02**: 3-band confidence routing (`High >= 0.88` same-cat tight radius auto-link with reversible audit trail, `Medium 0.60–0.87` prompt, `Low < 0.60` new issue + `0.45` borderline queue) | **PASS** | `src/core/domain/duplicate-detection.ts` (`HIGH_CONFIDENCE_THRESHOLD = 0.88`, `MEDIUM_CONFIDENCE_THRESHOLD = 0.6`, `BORDERLINE_FLOOR_SCORE = 0.45`, `routeDuplicateMatch`); `src/core/adapters/local/index.ts` (Branch B `auto_link` persisting `duplicate_candidates`, `ai_inferences` `duplicate_match`, public `ai_auto_linked` timeline event; `unlinkAutoLinkedReport` with `expectedVersion` `CONFLICT` check); `src/core/adapters/postgres/index.ts` (matching transactional Branch B + optimistic-lock `WHERE id = ... AND version = ...` before mutation); `src/app/api/reports/[reportId]/unlink/route.ts` | `tests/ai/duplicate-eval.test.ts`; `src/core/adapters/local/__tests__/duplicate-detection.test.ts` (auto-link persistence, non-author `FORBIDDEN`, stale version `CONFLICT`, repeat unlink `CONFLICT`); `src/app/api/reports/__tests__/duplicate-routes.test.ts` (`401`/`403`/`404`/`409` + `200`) |
| **DEDUP-03**: Inline Step 3 duplicate review UX (`1–3` nearby canonical issues, safe preview, distance, status, match factors & %, `"+1 Confirm & Attach My Evidence"` / `"Submit as Separate Issue"`) | **PASS** *(real-device mobile visual check in `human_verification`)* | `src/app/api/reports/duplicates/check/route.ts` (`requireSession()`, Zod `.strict()`, fail-open embeddings, `Cache-Control: private, no-store`); `src/components/report/DuplicateCandidatesCard.tsx` (zero PII, `/^\/seed-evidence\/[a-zA-Z0-9_-]+\.svg$/` allowlist, `lang="hi"` + `leading-[1.5]`, `min-h-12`, zero `dangerouslySetInnerHTML`); `src/components/report/StepConfirmSubmit.tsx` (checking pill, fail-open notice, post-submit undo button); `src/components/report/ReportWizardClient.tsx` (`W-04` short-input guard + `AbortController` fail-open fetch); `src/lib/i18n/dictionaries.ts` (19 EN/HI `dup*` keys, zero Devanagari numerals) | `src/components/report/__tests__/report-wizard.test.tsx` (10/10 covering `confirm_prompt`, `separate_new`, `auto_link` + undo, fail-open `500`, `W-04` guard); `src/app/api/reports/__tests__/duplicate-routes.test.ts` (4/4) |
| **DEDUP-04**: Shared canonical metric rollups (`evidenceCount`, `confirmCount`, `uniqueReporters`, `corroborationScore`, `priorityIndex`) keeping `evidenceCount` distinct from `confirmCount` | **PASS** *(live Aurora parity in `human_verification`)* | `src/core/domain/metrics.ts` (`recomputeCanonicalMetrics`, `recomputeMetricsFromRows`, zero `@/`/`server-only`/`node:` imports); `src/core/seed/delhi-ncr.ts` (uses `recomputeCanonicalMetrics`); `src/core/adapters/local/index.ts` (uses `recomputeCanonicalMetrics`/`recomputeMetricsFromRows`, existence-gated delta-safe `confirmCount`); `src/core/adapters/postgres/index.ts` (uses `recomputeCanonicalMetrics`/`recomputeMetricsFromRows`, `onConflictDoNothing().returning()` delta-safe `confirmCount`) | `src/core/domain/__tests__/duplicate-detection.test.ts` (metrics formula parity); `src/core/adapters/local/__tests__/duplicate-detection.test.ts` (`dl-rd-001` `confirmCount` `8 -> 9 -> 9` while `evidenceCount` increments each time; `auto_link` leaves `confirmCount` unchanged) |

---

## Decision Verification Matrix (`D-01`–`D-12`)

| Decision | Summary | Verified Location(s) | Status |
|----------|---------|----------------------|--------|
| **D-01** | Category-tuned radii (`pothole 80/40`, `streetlight 60/30`, `water_leakage 100/50`, `drainage 120/60`, `garbage 100/50`), wider-of-two cross-category lookup | `src/core/domain/duplicate-detection.ts:31-40,86-94` | PASS |
| **D-02** | Hybrid weights `0.30` geo / `0.45` vector / `0.15` category / `0.10` temporal; `merged`/`rejected` excluded; resolved `< 7d` eligible | `src/core/domain/duplicate-detection.ts:21-23,42-47,424-441,497-557` | PASS |
| **D-03** | Borderline floor `0.45` (`0.45 <= score < 0.60`) queued with `moderatorDecision: 'pending'` | `src/core/domain/duplicate-detection.ts:19,619`; `local/index.ts:1557-1583`; `postgres/index.ts:2182-2207` | PASS |
| **D-04** | `High >= 0.88` requires `categoryMatch && geoDistanceMeters <= tightRadius && status !== 'resolved' && vectorMatchesModel`, else downgraded to `confirm_prompt` | `src/core/domain/duplicate-detection.ts:582-605` | PASS |
| **D-05** | Auto-link persists `duplicate_candidates`, `ai_inferences` (`duplicate_match`), public `ai_auto_linked` timeline event, and reversible Step 3 undo | `local/index.ts:1269-1339,1673-1895`; `postgres/index.ts:1897-1975,2276-2645`; `StepConfirmSubmit.tsx:182-209` | PASS |
| **D-06** | `Medium 0.60–0.87` → `confirm_prompt` (top 1–3); `Low < 0.60` → `new_issue` (+ borderline queueing) | `duplicate-detection.ts:17-19,607-620`; `local/index.ts:246-267`; `postgres/index.ts:1291-1312` | PASS |
| **D-07** | Step 3 inline check with loading pill, fail-open error message, and `W-04` short-input guard (`title >= 4`, `summary >= 10`) | `ReportWizardClient.tsx:167-237`; `StepAiReview.tsx:101-102,521`; `StepConfirmSubmit.tsx:314-340` | PASS |
| **D-08** | Mint/orange inline `DuplicateCandidatesCard` (safe SVG preview, `lang="hi"` + `leading-[1.5]`, Western numerals, pills, factor chips, `min-h-12` attach/separate CTAs) | `src/components/report/DuplicateCandidatesCard.tsx`; `src/lib/i18n/dictionaries.ts:910-933,1403-1425` | PASS |
| **D-09** | `cohere.embed-multilingual-v3` primary (`search_document`/`search_query`) + `amazon.titan-embed-text-v2:0` fallback via `InvokeModelCommand` (never `ConverseCommand`) | `src/core/adapters/bedrock/index.ts:40-163,263-273`; `src/lib/aws/health-probe-core.ts:116-142` | PASS |
| **D-10** | Strict `embedding_model` equality guard; incompatible vectors excluded (`vectorSimilarity: null`, `vectorExcluded: true`) and renormalized non-vector score capped at `0.85` | `duplicate-detection.ts:49-50,536-556`; `local/index.ts:169-177`; `postgres/index.ts:1118-1126,1208-1216` | PASS |
| **D-11** | Deterministic semantic `1024`-dim `local-seeded-v1` embeddings aligned with Delhi NCR seed | `duplicate-detection.ts:368-418`; `local/ai-pipeline.ts:334-354`; `seed/delhi-ncr.ts:1460,1545` | PASS |
| **D-12** | Single shared `recomputeCanonicalMetrics()` / `recomputeMetricsFromRows()` used across seed, local, and Postgres | `src/core/domain/metrics.ts`; `seed/delhi-ncr.ts:14,1467`; `local/index.ts:43-44`; `postgres/index.ts:32-33` | PASS |

---

## Audit Safeguards (`B-01`, `W-01`, `W-04`) & Static Hygiene

| Check | Command / Inspection | Result |
|-------|----------------------|--------|
| **`B-01`** (`vectorSimilarity ?? 0` + `rationaleJson.vectorExcluded` on every `duplicate_candidates` insert) | Direct inspection of `local/index.ts` (lines 1115, 1270, 1527, 1565) & `postgres/index.ts` (lines 1726, 1897, 2162, 2190) | **PASS** (all 8 insert sites coalesce to `0` and record `vectorExcluded`) |
| **`W-01`** (target `canonicalIssueId`/`canonicalPublicKey` returned on `attach_existing`/`auto_link`; `aiInferenceId: null` on manual-only submit) | Direct inspection of `local/index.ts` (lines 1173–1174, 1344–1345, 1618) & `postgres/index.ts` (lines 1785–1786, 1981–1982, 2236) | **PASS** |
| **`W-04`** (short-input guard before duplicate check) | `StepAiReview.tsx:101-102,521` + `ReportWizardClient.tsx:171-180` | **PASS** |
| Zero `'pending-phase-7'` or raw `cosineDistance(` in `src/` | `grep -rn "pending-phase-7\|cosineDistance(" src/` | **CLEAN (0 matches)** |
| Zero IAM diffs on Amplify backend resources | `git log --oneline 4d03232^..HEAD -- amplify/backend.ts amplify/functions/ai-pipeline/resource.ts` | **CLEAN (0 commits)** |
| UI hygiene (`DuplicateCandidatesCard`, `StepConfirmSubmit`, `ReportWizardClient`) | `grep -rn "dangerouslySetInnerHTML\|@aws-sdk/\|from '@/lib/env'\|font-medium\|font-bold" ...` | **CLEAN (0 matches)** |
| Western numerals in `dictionaries.ts` | `grep -n "[०-९]" src/lib/i18n/dictionaries.ts` | **CLEAN (0 matches)** |
| Pure domain module isolation (`duplicate-detection.ts`, `metrics.ts`) | `grep -n "from '@/\|server-only\|node:" ...` | **CLEAN (0 imports)** |
| No deprecated `middleware.ts` or `.eslintrc.*` | `ls -la middleware.ts .eslintrc*` | **CLEAN (none exist)** |
| No `NEXT_PUBLIC_` secret leaks | `grep -rn "NEXT_PUBLIC_" src/ \| grep -iE "secret\|key\|token\|password\|arn"` | **CLEAN (0 matches)** |
| `Cache-Control: private, no-store` on all 3 Phase 7 routes | `grep -rn "Cache-Control\|NO_STORE_HEADERS" src/app/api/reports/{duplicates/check,submit,[reportId]/unlink}/route.ts` | **PASS** (all responses use `NO_STORE_HEADERS`) |

---

## Automated Verification Command Outputs

- `npm run typecheck` — **EXIT 0** (0 errors)
- `npm run typecheck:amplify` — **EXIT 0** (0 errors)
- `npm run lint` — **EXIT 0** (0 errors, 0 warnings)
- Targeted Phase 7 Vitest suite (`tests/ai/duplicate-eval.test.ts`, `tests/ai/embeddings.test.ts`, `src/core/domain/__tests__/duplicate-detection.test.ts`, `src/core/adapters/local/__tests__/duplicate-detection.test.ts`, `src/app/api/reports/__tests__/duplicate-routes.test.ts`, `src/components/report/__tests__/report-wizard.test.tsx`) — **EXIT 0** (**6/6 files, 49/49 tests, 1.02s**)
- `npm test` — **EXIT 0** (**42/42 test files, 253/253 tests, 3.39s**)
- `npm run build` — **EXIT 0** (Next.js `16.5.3` Turbopack clean build; compiled `/api/reports/duplicates/check`, `/api/reports/submit`, `/api/reports/[reportId]/unlink`, and `/report`; 6 pre-existing dynamic `fs` tracing warnings in `local/upload-store.ts` and `lib/auth/cognito-server.ts`, unrelated to Phase 7)

---

## Human Verification Checklist (`human_needed`)

1. **HV-07-01 — Live `ap-south-1` Bedrock Cohere v3 & Titan v2 Fallback (`DEDUP-01`):** Run `POST /api/reports/duplicates/check` with `AI_MODE=bedrock` and verify `1024`-dim vectors and exact `embeddingModel` attribution.
2. **HV-07-02 — Live Aurora Serverless v2 `ST_DWithin` + `::vector` (`DEDUP-01`, `DEDUP-04`):** Submit near-duplicate and hard-negative reports with `DATA_SOURCE=aws` against `ap-south-1` Aurora PG (`aws-data-api/pg`) and verify GiST spatial filtering, `::vector` cosine scoring, and transactional `onConflictDoNothing` metric rollups.
3. **HV-07-03 — Real-Device Mobile (`360–390px`) EN & HI Visual Check (`DEDUP-03`):** Inspect `/report` Step 3 duplicate review card and auto-link undo banner on a `360–390px` viewport for zero overflow, unclipped Devanagari matras, Western numerals, and `>= 48px` hit targets.
