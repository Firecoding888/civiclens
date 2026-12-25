# Phase 10: Testing and Deployment - Discussion Log

> **Audit trail only.** Do not use as input to planning, research, or execution agents.
> Decisions are captured in CONTEXT.md — this log preserves the alternatives considered.

**Date:** 2026-12-25
**Phase:** 10-Testing and Deployment
**Areas discussed:** Playwright E2E setup, Amplify Hosting & SSR hardening (plus recommended defaults for License/submission package and Parity/bookkeeping)

---

## Playwright E2E setup

| Option | Description | Selected |
|--------|-------------|----------|
| Install `@playwright/test@1.66.1` + `playwright.config.ts` + full `e2e/` smoke suite | Run Chromium if available or mark live E2E `human_needed`; verify compile + `--list` | ✓ |
| Author config + specs only (skip npm install) | No `@playwright/test` dependency added | |
| Skip Playwright entirely | Vitest + RTL only | |

**User's choice:** Install `@playwright/test@1.66.1` + `playwright.config.ts` + full `e2e/` smoke suite
**Notes:** Recommended default selected.

---

## Amplify Hosting & SSR hardening

| Option | Description | Selected |
|--------|-------------|----------|
| `/*turbopackIgnore: true*/` + updated `amplify.yml` allowlist + `docs/deployment-runbook.md` | Silences dynamic `fs` trace warnings, keeps SSR bundle lean, no live AWS deploy | ✓ |
| Update `amplify.yml` & runbook only | Leaves Turbopack dynamic `fs` warnings untouched | |
| Conditional dynamic `import()` refactor + `amplify.yml` & runbook | Larger refactor of local adapters | |

**User's choice:** `/*turbopackIgnore: true*/` + updated `amplify.yml` allowlist + `docs/deployment-runbook.md`
**Notes:** Recommended default selected.

---

## Agent's Discretion (Recommended Defaults Applied)

- License: MIT (`LICENSE`).
- Submission docs: `README.md`, `docs/architecture.md` (Mermaid + AWS cost breakdown), `docs/demo-script.md` (`<3`-min script).
- Offline adapter contract parity suite (`tests/parity/adapter-contract-parity.test.ts`).
- `MergeIssueDialog.tsx` `payload.message` consistency fix (`35cadfb` parity).
- Final `ROADMAP.md` / `REQUIREMENTS.md` reconciliation at closeout.

## Deferred Ideas

- Live AWS deployment & smoke run (operator-executed via `docs/deployment-runbook.md` once `aws` CLI/credentials exist).
- Post-hackathon v2 backlog.
