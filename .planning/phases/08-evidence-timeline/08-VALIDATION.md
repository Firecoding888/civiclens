---
phase: 8
slug: evidence-timeline
status: verified_human_needed
nyquist_compliant: false
wave_0_complete: true
created: 2026-12-25
---

# Phase 8 — Validation Strategy

> Per-phase validation contract for feedback sampling during execution.

---

## Test Infrastructure

| Property | Value |
|----------|-------|
| **Framework** | Vitest `5.1.2` + React Testing Library `16.3.3` (`jsdom`) |
| **Config file** | `vitest.config.ts` (`CIVICLENS_LOCAL_STORE_PATH` isolated per worker in `vitest.setup.ts`) |
| **Quick run command** | `npx vitest run src/core/domain/__tests__/public-dto.test.ts src/core/domain/__tests__/issue-timeline.test.ts src/core/adapters/local/__tests__/issue-timeline.test.ts src/app/api/issues/__tests__/issue-action-routes.test.ts src/components/issues/__tests__/IssueTimelineClient.test.tsx` |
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
| 08-01-01 | 01 | 1 | TIME-01, TIME-02, TIME-03, TIME-04 | T-08-01 | Non-PII `PublicAiProvenanceSchema`, `visibility='public'` filter, `classifyTimelineBucket()` 100% coverage, delta-safe `confirmCount` & `reopenResolvedIssue` RBAC/version guards | unit | `npx vitest run src/core/domain/__tests__/public-dto.test.ts src/core/domain/__tests__/issue-timeline.test.ts src/core/adapters/local/__tests__/issue-timeline.test.ts` | ✅ (public-dto.test.ts) / ❌ W0 | ⬜ pending |
| 08-02-01 | 02 | 2 | TIME-03, TIME-04 | T-08-02 | `POST /api/issues/[id]/confirm` & `/reopen` enforce `401`/`403`/`404`/`409`, `SafeIdSchema` `publicKey`, photo owner check, `Cache-Control: private, no-store`, zero PII on public GET | integration | `npx vitest run src/app/api/issues/__tests__/issue-action-routes.test.ts src/app/api/public/__tests__/public-issues.test.ts` | ❌ W0 / ✅ (public-issues.test.ts) | ⬜ pending |
| 08-03-01 | 03 | 2 | TIME-01, TIME-02, TIME-03, TIME-04 | T-08-03 | EN/HI `issueTimeline` copy, generalized `AiProvenancePopover` (zero PII), modular `src/components/issues/*` with `lang="hi"` + `leading-[1.5]`, `min-h-12`, zero `dangerouslySetInnerHTML` | typecheck + lint | `npm run typecheck && npm run lint` | ❌ W0 | ⬜ pending |
| 08-04-01 | 04 | 3 | TIME-01, TIME-02, TIME-03, TIME-04 | T-08-04 | Live `/issues/[id]` RSC (`getPublicIssueById()`), `dl-cp-004-merged` mint banner, `hr-rd-006` orange reopen highlight, `dl-rd-001` EN/HI/Hinglish toggle + `"Why?"` popover, confirm/unfollow + reopen modal, optional `/map?focus=` | component + build | `npm run typecheck && npm run typecheck:amplify && npm run lint && npm test && npm run build` | ❌ W0 | ⬜ pending |

*Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky*

---

## Wave 0 Requirements

Existing Vitest + React Testing Library + `jsdom` infrastructure (with per-worker `CIVICLENS_LOCAL_STORE_PATH` isolation) covers Phase 8 with zero new packages.

---

## Manual-Only Verifications

| Behavior | Requirement | Why Manual | Test Instructions |
|----------|-------------|------------|-------------------|
| Real-device mobile (`360–390px`) visual audit of `/issues/dl-rd-001`, `/issues/dl-cp-004-merged`, and `/issues/hr-rd-006` (EN & HI) | TIME-01, TIME-02 | Chrome remote debugging / Playwright unavailable locally | Verify zero horizontal overflow, unclipped Devanagari matras, `>= 48px` hit targets, and `data-lenis-prevent` on popovers/dialog |
| End-to-end Aurora PG transactional confirm/unfollow & reopen with optional proof photo (`DATA_SOURCE=aws`) | TIME-03, TIME-04 | Requires deployed Aurora Serverless v2 in `ap-south-1` | Confirm/unfollow and reopen a resolved issue; verify `UNIQUE` idempotency, `version` bump, and non-PII public DTO |

---

## Validation Sign-Off

- [ ] All tasks have `<automated>` verify or Wave 0 dependencies
- [ ] Sampling continuity: no 3 consecutive tasks without automated verify
- [ ] Wave 0 covers all MISSING references
- [ ] No watch-mode flags
- [ ] Feedback latency < 20s
- [ ] `nyquist_compliant: true` set in frontmatter

**Approval:** pending
