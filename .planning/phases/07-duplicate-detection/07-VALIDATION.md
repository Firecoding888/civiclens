---
phase: 7
slug: duplicate-detection
status: verified_human_needed
nyquist_compliant: false
wave_0_complete: true
created: 2026-12-25
---

# Phase 7 — Validation Strategy

> Per-phase validation contract for feedback sampling during execution.

---

## Test Infrastructure

| Property | Value |
|----------|-------|
| **Framework** | Vitest `5.1.2` + React Testing Library `16.3.3` (`jsdom`) |
| **Config file** | `vitest.config.ts` (`CIVICLENS_LOCAL_STORE_PATH` isolated per worker in `vitest.setup.ts`) |
| **Quick run command** | `npx vitest run tests/ai/duplicate-eval.test.ts src/core/domain/__tests__/duplicate-detection.test.ts src/core/adapters/local/__tests__/duplicate-detection.test.ts src/app/api/reports/__tests__/duplicate-routes.test.ts src/components/report/__tests__/report-wizard.test.tsx` |
| **Full suite command** | `npm run typecheck && npm run typecheck:amplify && npm run lint && npm test && npm run build` |
| **Estimated runtime** | ~5–15 seconds (unit/RTL), ~35 seconds (full gate incl. `next build`) |

---

## Sampling Rate

- **After every task commit:** Run the targeted Vitest test file for the modified slice
- **After every plan wave:** Run `npm run typecheck && npm run typecheck:amplify && npm run lint && npm test`
- **Before `/gsd-verify-work`:** Full suite (`typecheck`, `typecheck:amplify`, `lint`, `test`, `build`) must be green
- **Max feedback latency:** 20 seconds

---

## Per-Task Verification Map

| Task ID | Plan | Wave | Requirement | Threat Ref | Secure Behavior | Test Type | Automated Command | File Exists | Status |
|---------|------|------|-------------|------------|-----------------|-----------|-------------------|-------------|--------|
| 07-01-01 | 01 | 1 | DEDUP-01, DEDUP-02, DEDUP-04 | T-07-01 | Deterministic semantic `local-seeded-v1` embeddings, calibrated 3-band router, `recomputeCanonicalMetrics()` parity with `delhi-ncr.ts` | unit | `npx vitest run tests/ai/duplicate-eval.test.ts src/core/domain/__tests__/duplicate-detection.test.ts src/core/seed/__tests__/delhi-ncr.test.ts` | ✅ | ✅ green |
| 07-02-01 | 02 | 2 | DEDUP-01 | T-07-02 | Cohere v3 primary / Titan v2 fallback via `InvokeModelCommand`, `search_document`/`search_query`, strict `embedding_model` guard | unit | `npx vitest run tests/ai/embeddings.test.ts` | ✅ | ✅ green |
| 07-03-01 | 03 | 3 | DEDUP-01, DEDUP-02, DEDUP-03, DEDUP-04 | T-07-03 | Spatial CTE `ST_MakePoint(lng, lat)::geography` + `::vector` cast, `UNIQUE` idempotent confirmations, `401`/`403`/`409` guards, zero PII, `private, no-store` | integration | `npx vitest run src/core/adapters/local/__tests__/duplicate-detection.test.ts src/app/api/reports/__tests__/duplicate-routes.test.ts src/core/adapters/local/__tests__/report-submit.test.ts` | ✅ | ✅ green |
| 07-04-01 | 04 | 4 | DEDUP-02, DEDUP-03 | T-07-04 | Inline Step 3 duplicate card, `"+1 Confirm & Attach My Evidence"`, `"Submit as Separate Issue"`, reversible auto-link undo, fail-open, `min-h-12`, zero `dangerouslySetInnerHTML` | component | `npx vitest run src/components/report/__tests__/report-wizard.test.tsx` | ✅ | ✅ green |

*Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky*

---

## Wave 0 Requirements

Existing Vitest + React Testing Library + `jsdom` infrastructure (with per-worker `CIVICLENS_LOCAL_STORE_PATH` isolation) covers Phase 7 with zero new dependencies.

---

## Manual-Only Verifications

| Behavior | Requirement | Why Manual | Test Instructions |
|----------|-------------|------------|-------------------|
| Live `ap-south-1` Bedrock Cohere Embed Multilingual v3 & Titan v2 fallback latency/dimensions | DEDUP-01 | No `aws` CLI or live credentials locally (`human_needed`) | Trigger `POST /api/reports/duplicates/check` with `AI_MODE=bedrock` and verify `1024`-dim vectors and `embeddingModel` persistence |
| Live Aurora PG `ST_DWithin` + `::vector` cosine query under `aws-data-api/pg` | DEDUP-01, DEDUP-04 | Requires deployed Aurora Serverless v2 in `ap-south-1` (`human_needed`) | Submit near-duplicate & hard-negative reports against `DATA_SOURCE=aws` and confirm GiST + `::vector` CTE succeeds and updates metrics atomically |
| Real-device mobile (`360–390px`) visual check of Step 3 duplicate review card (EN & HI) | DEDUP-03 | Chrome remote debugging / Playwright unavailable locally (`human_needed`) | Open `/report` at `360px` width in EN & HI, trigger `confirm_prompt`, verify zero overflow, unclipped matras, and `>= 48px` CTAs |

---

## Validation Sign-Off

- [x] All tasks have `<automated>` verify or Wave 0 dependencies
- [x] Sampling continuity: no 3 consecutive tasks without automated verify
- [x] Wave 0 covers all MISSING references
- [x] No watch-mode flags
- [x] Feedback latency < 20s
- [ ] `nyquist_compliant: true` set in frontmatter *(awaiting 3 `human_needed` live AWS / mobile visual checks)*

**Approval:** verified_human_needed (see `07-VERIFICATION.md`)
