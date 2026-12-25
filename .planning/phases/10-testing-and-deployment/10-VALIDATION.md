---
phase: 10
slug: testing-and-deployment
status: verified_human_needed
nyquist_compliant: false
wave_0_complete: true
created: 2026-12-25
---

# Phase 10 — Validation Strategy

> Per-phase validation contract for feedback sampling during execution.

---

## Test Infrastructure

| Property | Value |
|----------|-------|
| **Framework** | Vitest `5.1.2` + React Testing Library `16.3.3` + Playwright `1.66.1` (`e2e/`) |
| **Config file** | `vitest.config.ts` (`CIVICLENS_LOCAL_STORE_PATH` isolated per worker) + `playwright.config.ts` |
| **Quick run command** | `npx vitest run tests/parity/adapter-contract-parity.test.ts tests/infra/amplify-yml.test.ts src/components/moderator/__tests__/ModeratorDashboardClient.test.tsx` |
| **Full suite command** | `npm run typecheck && npm run typecheck:amplify && npm run lint && npm test && npm run build` |
| **E2E command** | `npx playwright test --list` (compile/discovery offline); `npm run test:e2e` (live Chromium when installed) |
| **Estimated runtime** | ~5–15 seconds (unit/parity), ~35 seconds (full gate incl. `next build`) |

---

## Sampling Rate

- **After every task commit:** Run the targeted Vitest test file for the modified slice
- **After every plan wave:** Run `npm run typecheck && npm run typecheck:amplify && npm run lint && npm test`
- **Before `/gsd-verify-work`:** Full suite (`typecheck`, `typecheck:amplify`, `lint`, `test`, `build`, `playwright test --list`) must be green
- **Max feedback latency:** 20 seconds

---

## Per-Task Verification Map

| Task ID | Plan | Wave | Requirement | Threat Ref | Secure Behavior | Test Type | Automated Command | File Exists | Status |
|---------|------|------|-------------|------------|-----------------|-----------|-------------------|-------------|--------|
| 10-01-01 | 01 | 1 | TEST-01, TEST-02 | T-10-01 | `MergeIssueDialog` `payload.message` fix; `local`-vs-mocked-`postgres` contract parity (Open311 status, error codes, zero PII, reversibility) | unit + parity | `npx vitest run tests/parity/adapter-contract-parity.test.ts src/components/moderator/__tests__/ModeratorDashboardClient.test.tsx` | ❌ W0 / ✅ | ⬜ pending |
| 10-02-01 | 02 | 1 | DEP-01 | T-10-02 | `/*turbopackIgnore: true*/` on 6 dynamic `fs` lines (0 build warnings); `amplify.yml` non-secret allowlist (zero secrets); `.env.example` alignment | infra + build | `npx vitest run tests/infra/amplify-yml.test.ts && npm run build` | ✅ | ⬜ pending |
| 10-03-01 | 03 | 2 | TEST-02 | T-10-03 | `@playwright/test@1.66.1`, `playwright.config.ts`, `e2e/*.spec.ts` covering map/timeline, resident submit/confirm/reopen, moderator merge/unmerge/split/resolve, analyst drawer, nested scroll, `prefers-reduced-motion` | e2e discovery + tsc | `npm run typecheck && npm run lint && npx playwright test --list` | ❌ W0 | ⬜ pending |
| 10-04-01 | 04 | 2 | DEP-01, DEP-02 | T-10-04 | MIT `LICENSE`, judge-ready `README.md`, `docs/architecture.md` (Mermaid + AWS cost), `docs/demo-script.md` (`<3` min), `docs/deployment-runbook.md` (no secrets printed) | docs + full gate | `npm run typecheck && npm run typecheck:amplify && npm run lint && npm test && npm run build` | ❌ W0 | ⬜ pending |

*Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky*

---

## Wave 0 Requirements

`@playwright/test@1.66.1` installed as a `devDependency` in Plan `10-03` (without forcing Chromium download). All Vitest infrastructure is already present.

---

## Manual-Only Verifications

| Behavior | Requirement | Why Manual | Test Instructions |
|----------|-------------|------------|-------------------|
| Live Playwright Chromium execution (`npm run test:e2e`) | TEST-02 | Chromium browser binary not pre-installed locally | Run `npx playwright install chromium && npm run test:e2e` on a machine with browser access |
| Live AWS Amplify Hosting deployment (`ALLOW_DEMO_FALLBACK=false`, `seed:reset`, `/api/health`, `smoke:aws`, `verify:db-extensions`) | DEP-01 | `aws` CLI & credentials not present in workspace | Follow `docs/deployment-runbook.md` step-by-step in `ap-south-1` |
| End-to-end `<3`-minute recorded demo walkthrough | DEP-02 | Human presentation & video capture | Rehearse `docs/demo-script.md` against local demo mode or deployed Amplify URL |

---

## Validation Sign-Off

- [ ] All tasks have `<automated>` verify or Wave 0 dependencies
- [ ] Sampling continuity: no 3 consecutive tasks without automated verify
- [ ] Wave 0 covers all MISSING references
- [ ] No watch-mode flags
- [ ] Feedback latency < 20s
- [ ] `nyquist_compliant: true` set in frontmatter

**Approval:** pending
