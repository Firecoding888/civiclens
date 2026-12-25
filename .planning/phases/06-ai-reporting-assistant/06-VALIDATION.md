---
phase: 6
slug: ai-reporting-assistant
status: verified_human_needed
nyquist_compliant: false
wave_0_complete: true
created: 2026-12-25
---

# Phase 6 — Validation Strategy

> Per-phase validation contract for feedback sampling during execution.

---

## Test Infrastructure

| Property | Value |
|----------|-------|
| **Framework** | Vitest `5.1.2` + React Testing Library `16.3.3` (`jsdom`) |
| **Config file** | `vitest.config.ts` |
| **Quick run command** | `npx vitest run tests/ai src/core/domain/__tests__/report-intake.test.ts src/core/adapters/local/__tests__/report-submit.test.ts src/app/api/reports src/components/report` |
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
| 06-01-01 | 01 | 1 | AI-01, AI-04, AI-05 | T-06-01 | Zod v4 `.strict()`, magic-byte sniffer, XML delimiter sanitizer | unit | `npx vitest run src/core/domain/__tests__/report-intake.test.ts` | ❌ W0 | ⬜ pending |
| 06-01-02 | 01 | 1 | AI-01, AI-05 | — | `switch.tsx` & `progress.tsx` Radix primitives + `reportWizard` EN/HI copy + expanded ports | unit | `npm run typecheck` | ❌ W0 | ⬜ pending |
| 06-02-01 | 02 | 2 | AI-02, AI-03, AI-04 | T-06-02 | Transcribe Batch omits `ContentRedaction`/`LanguageModelName` with `IdentifyMultipleLanguages`; Bedrock forced strict tool schema + `$schema` stripped | unit | `npx vitest run tests/ai/ai-pipeline-core.test.ts` | ❌ W0 | ⬜ pending |
| 06-02-02 | 02 | 2 | AI-02, AI-05 | T-06-03 | Dual-mode S3/Bedrock bindings fail closed; local upload/job store + deterministic EN/HI/Hinglish classifier; `submitReport` persists `ai_inferences` provenance | unit | `npx vitest run src/core/__tests__/adapters.test.ts src/core/adapters/local/__tests__/report-submit.test.ts` | ✅ (adapters.test.ts) / ❌ W0 | ⬜ pending |
| 06-03-01 | 03 | 3 | AI-02, AI-03, AI-04, AI-05 | T-06-04 | Every `/api/reports/*` route enforces `requireSession()` (`401`/`403` IDOR), key traversal rejection, magic bytes, size caps, `Cache-Control: no-store` | integration | `npx vitest run src/app/api/reports` | ❌ W0 | ⬜ pending |
| 06-04-01 | 04 | 4 | AI-01, AI-03, AI-04, AI-05 | T-06-05 | Client EXIF strip + resize `<=1600px`, `MediaRecorder` `webm`/`mp4` `60s` cap + track cleanup, MapLibre pin picker + non-WebGL fallback, plain React text rendering (zero `dangerouslySetInnerHTML`) | unit + component | `npx vitest run src/components/report` | ❌ W0 | ⬜ pending |

*Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky*

---

## Wave 0 Requirements

Existing Vitest + React Testing Library + `jsdom` infrastructure covers Phase 6 with zero new test-framework dependencies. Test files listed above are created inside their respective implementation plans.

---

## Manual-Only Verifications

| Behavior | Requirement | Why Manual | Test Instructions |
|----------|-------------|------------|-------------------|
| Real Delhi NCR Hinglish audio clips (`webm` Chrome / `mp4` iOS Safari) comparing `Auto` vs explicit `hi-IN`/`en-IN` | AI-03 | No `aws` CLI or live `ap-south-1` credentials in workspace | Upload 5–15s Hinglish clips in deployed AWS sandbox; compare transcript accuracy and latency |
| `amazon.nova-lite-v1:0` `toolSpec.strict: true` + `image.source.bytes` cold-start latency | AI-04 | Requires live Bedrock `ap-south-1` endpoint | Trigger `/api/reports/analyze` with `AI_MODE=bedrock` and inspect `ai_inferences` latency & JSON validity |
| Browser direct-to-S3 presigned PUT CORS + Transcribe S3 output + Aurora Data API submit + Lambda invoke IAM | AI-02, AI-05 | Requires live AWS Amplify Hosting environment | Complete end-to-end `/report` submission on deployed Amplify app with `STORAGE_MODE=s3 AI_MODE=bedrock DATA_SOURCE=aws` |

---

## Validation Sign-Off

- [ ] All tasks have `<automated>` verify or Wave 0 dependencies
- [ ] Sampling continuity: no 3 consecutive tasks without automated verify
- [ ] Wave 0 covers all MISSING references
- [ ] No watch-mode flags
- [ ] Feedback latency < 20s
- [ ] `nyquist_compliant: true` set in frontmatter

**Approval:** pending
