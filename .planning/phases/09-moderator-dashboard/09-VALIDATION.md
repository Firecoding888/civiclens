---
phase: 9
slug: moderator-dashboard
status: verified_human_needed
nyquist_compliant: false
wave_0_complete: true
created: 2026-12-25
---

# Phase 9 — Validation Strategy

> Per-phase validation contract for feedback sampling during execution.

---

## Test Infrastructure

| Property | Value |
|----------|-------|
| **Framework** | Vitest `5.1.2` + React Testing Library `16.3.3` (`jsdom`) |
| **Config file** | `vitest.config.ts` (`CIVICLENS_LOCAL_STORE_PATH` isolated per worker in `vitest.setup.ts`) |
| **Quick run command** | `npx vitest run src/core/domain/__tests__/moderation.test.ts src/core/adapters/local/__tests__/moderation.test.ts tests/ai/closing-photo.test.ts src/app/api/moderator/__tests__/moderator-routes.test.ts src/components/moderator/__tests__/ModeratorDashboardClient.test.tsx` |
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
| 09-01-01 | 01 | 1 | MOD-01, MOD-02, MOD-03, MOD-04 | T-09-01 | Strict Zod v4 `moderation.ts`, legacy+full `issue_merges.snapshotJson`, closing-photo Bedrock/local checks, transactional merge/unmerge/split/override/action parity, `closing_photo_check` timeline guard | unit | `npx vitest run src/core/domain/__tests__/moderation.test.ts src/core/adapters/local/__tests__/moderation.test.ts tests/ai/closing-photo.test.ts` | ❌ W0 | ⬜ pending |
| 09-02-01 | 02 | 2 | MOD-01, MOD-02, MOD-03, MOD-04 | T-09-02 | Every `/api/moderator/*` route enforces `requireRole(['moderators'])` (`401`/`403`), optimistic-lock `409`, split `>= 1` remaining guard, photo owner check, `Cache-Control: private, no-store` | integration | `npx vitest run src/app/api/moderator/__tests__/moderator-routes.test.ts` | ❌ W0 | ⬜ pending |
| 09-03-01 | 03 | 2 | MOD-01, MOD-02, MOD-03, MOD-04 | T-09-03 | Radix `checkbox.tsx`, EN/HI `moderator` copy, modular `src/components/moderator/*` with `400`/`600`, `leading-[1.5]`, `min-h-12`, `data-lenis-prevent`, zero `dangerouslySetInnerHTML` | typecheck + lint | `npm run typecheck && npm run lint` | ❌ W0 | ⬜ pending |
| 09-04-01 | 04 | 3 | MOD-01, MOD-02, MOD-03, MOD-04 | T-09-04 | Role-gated `/moderator` RSC (`403` panel for non-moderators), seeded `dl-rh-004↔dl-wl-003` / `hr-rd-006` / `dl-cp-004-merged`, merge/unmerge/split/override/resolve/closing-photo UI tests, full build gate | component + build | `npm run typecheck && npm run typecheck:amplify && npm run lint && npm test && npm run build` | ❌ W0 | ⬜ pending |

*Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky*

---

## Wave 0 Requirements

Existing Vitest + React Testing Library + `jsdom` infrastructure covers Phase 9 with zero new dependencies.

---

## Manual-Only Verifications

| Behavior | Requirement | Why Manual | Test Instructions |
|----------|-------------|------------|-------------------|
| Live `ap-south-1` Bedrock `ConverseCommand` before/after closing-photo check | MOD-04 | No `aws` CLI or live credentials locally | Attach a mismatched/blank closing photo in Resolve modal with `AI_MODE=bedrock`; confirm non-blocking amber warning + `ai_inferences` `mode: 'live_aws'` |
| Live Aurora PG transactional Merge / Unmerge / Split / Override / Resolve (`DATA_SOURCE=aws`) | MOD-02, MOD-03 | Requires deployed Aurora Serverless v2 in `ap-south-1` | Merge `dl-rh-004` into `dl-wl-003`, unmerge, split, override AI, verify `409` on stale version, and check `/issues/[id]` `"Why?"` popover |
| Real-device mobile (`360–390px`) visual audit of `/moderator` (EN & HI) | MOD-01 | Chrome remote debugging / Playwright unavailable locally | Verify tabs, KPI strip, side-by-side duplicate cards, dialogs, Devanagari matras, and `>= 48px` hit targets |

---

## Validation Sign-Off

- [ ] All tasks have `<automated>` verify or Wave 0 dependencies
- [ ] Sampling continuity: no 3 consecutive tasks without automated verify
- [ ] Wave 0 covers all MISSING references
- [ ] No watch-mode flags
- [ ] Feedback latency < 20s
- [ ] `nyquist_compliant: true` set in frontmatter

**Approval:** pending
