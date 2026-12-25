---
phase: 10-testing-and-deployment
plan: 04
subsystem: docs
tags: [mit-license, readme, mermaid, architecture, demo-script, deployment-runbook, ap-south-1, hackathon]

# Dependency graph
requires:
  - phase: 10-testing-and-deployment
    provides: Moderation dialog parity & adapter parity suite (10-01) and Turbopack/amplify.yml 19-key hardening (10-02)
provides:
  - MIT LICENSE attributed to 2026 CivicLens Contributors (D-08)
  - Judge-ready README.md with Evidence-to-Accountability overview, routes, zero-AWS quickstart, env modes matrix, exact demo personas, scripts, and doc links (D-09)
  - docs/architecture.md with Mermaid diagram, 6 hexagonal ports, data/AI/security model, and itemized ap-south-1 cost estimates (D-10)
  - Reproducible <3-minute docs/demo-script.md (0:00-2:55) covering dl-rd-001, /map + Analyst Drawer, /report Hinglish AI, /issues/[id] + hr-rd-006, and /moderator dl-cp-004-merged (D-11)
  - Step-by-step ap-south-1 docs/deployment-runbook.md with ALLOW_DEMO_FALLBACK=false, Aurora 0.5 ACU, DB/seed hygiene, lambda:InvokeFunction, /api/health, smoke:aws, and teardown guardrails (D-05)
affects: [hackathon-submission, phase-10-closeout, aws-deployment]

# Tech tracking
tech-stack:
  added: []
  patterns:
    - "All documentation cites only verified repo versions, seed counts, scripts, and clearly labeled ap-south-1 cost estimates with zero secrets."
    - "Relative markdown links and Mermaid block syntax are validated offline via script before commit."

key-files:
  created:
    - LICENSE
    - README.md
    - docs/architecture.md
    - docs/demo-script.md
    - docs/deployment-runbook.md
  modified: []

key-decisions:
  - "Verified live seed counts directly from buildDelhiNcrSeed() (22 canonical issues: 21 active + 1 merged dl-cp-004-merged, 54 reports/evidence items, 74 timeline events, 32 confirmations, 6 ward zones/hubs, 61% noise reduction)."
  - "Documented accurately in docs/demo-script.md that hr-rd-006 is already in reopened status demonstrating the resolved->reopened history, while dl-ln-004, dl-sl-004, and up-no-004 are currently resolved for live reopen clicks."
  - "Maintained strict parallel isolation from Plan 10-03 (zero edits to package.json, package-lock.json, playwright.config.ts, e2e/, STATE.md, or ROADMAP.md) and executed zero live AWS/ampx commands."

patterns-established:
  - "Public submission docs enforce zero hardcoded tokens/ARNs/keys and cross-link docs/deployment-runbook.md to docs/runbooks/aws-deployment.md."

requirements-completed:
  - DEP-01
  - DEP-02

# Metrics
duration: 3min
completed: 2026-12-25
---

# Phase 10 Plan 04: Deployment Runbook & Hackathon Submission Package Summary

**Shipped MIT `LICENSE`, judge-ready `README.md`, Mermaid-illustrated `docs/architecture.md` with itemized `ap-south-1` cost estimates, a `2:55` reproducible `docs/demo-script.md`, and a secret-free `docs/deployment-runbook.md` — all relative links verified and zero secrets detected.**

## Performance

- **Duration:** ~3 min
- **Started:** 2026-12-25T14:44:39Z
- **Completed:** 2026-12-25T14:47:30Z
- **Tasks:** 2
- **Files created:** 5 (0 existing source files modified)

## Accomplishments
- Created standard MIT `LICENSE` attributed to `2026 CivicLens Contributors` (`D-08`).
- Authored judge-ready `README.md` (`D-09`) with problem statement, Evidence-to-Accountability Engine walkthrough, complete routes table, local zero-AWS quickstart, env modes matrix (`DATA_SOURCE`, `AI_MODE`, `STORAGE_MODE`, `AUTH_MODE`, `ALLOW_DEMO_FALLBACK`), exact demo personas from `src/core/domain/auth.ts` (`Aarav Mehta` / `resident`, `Priya Sharma` / `moderator`, `Rohan Verma` / `analyst`), scripts/verification commands (including `npm run test:e2e`), and valid links to `docs/` and `LICENSE`.
- Authored `docs/architecture.md` (`D-10`) featuring a balanced Mermaid `flowchart LR` system diagram (all labels with parentheses/slashes quoted, zero HTML tags), exact 6 hexagonal port interfaces (`IssueRepository`, `ReportRepository`, `ModerationRepository`, `AiPipelinePort`, `StoragePort`, `AuthPort`), schema/index/3-band dedup graph details, Transcribe/Bedrock/S3 constraints, security/privacy model, and itemized `ap-south-1` cost breakdown clearly labeled as estimates.
- Authored `docs/demo-script.md` (`D-11`) with exact timestamp brackets summing to **`2:55` (`< 3:00`)** covering `/` + `dl-rd-001` (`3→1`), `/map` + Analyst Drawer, `/report` Hinglish AI + duplicate confirmation, `/issues/[id]` HI↔EN + `"Why?"` + `hr-rd-006` reopen history, and `/moderator` `dl-cp-004-merged` Merge/Unmerge + advisory closing-photo check.
- Authored `docs/deployment-runbook.md` (`D-05`) cross-referencing `docs/runbooks/aws-deployment.md`, covering `ampx pipeline-deploy`, Aurora `0.5 ACU` min floor, `verify:db-extensions`, `db:migrate`, `seed:reset`, `ALLOW_DEMO_FALLBACK=false`, Hosting Compute Role `lambda:InvokeFunction` on `civiclens-ai-pipeline`, `/api/health`, `smoke:aws`, and post-demo teardown/cost guardrails.

## Task Commits

Each task was committed atomically:

1. **Task 1: Create MIT LICENSE and judge-ready README.md (D-08, D-09)** - `48c57e0` (`docs(10-04): add MIT license and judge-ready README`)
2. **Task 2: Author docs/architecture.md, docs/demo-script.md, and docs/deployment-runbook.md (D-05, D-10, D-11)** - `58e20b2` (`docs(10-04): add architecture, demo script, and deployment runbook`)

## Files Created/Modified
- `LICENSE` — MIT License (`Copyright (c) 2026 CivicLens Contributors`).
- `README.md` — Judge-ready overview, routes, quickstart, env modes matrix, exact demo personas, scripts, and links.
- `docs/architecture.md` — Mermaid system diagram, hexagonal ports, schema & 3-band dedup, AWS AI/media constraints, security/privacy model, and `ap-south-1` cost estimates.
- `docs/demo-script.md` — Reproducible `2:55` (`< 3:00`) timestamped hackathon demo walkthrough and setup checklist.
- `docs/deployment-runbook.md` — Production `ap-south-1` Amplify Hosting + Aurora Serverless v2 deployment, verification, and teardown runbook.

## Decisions Made
- Checked exact runtime seed outputs via `tsx` rather than relying on prose summaries: confirmed `22` canonical issues (`21` active + `1` merged `dl-cp-004-merged`), `54` reports / `54` evidence items, `74` timeline events, `32` confirmations, `6` ward zones/hubs, and `61%` noise reduction (`(54 - 21) / 54`).
- Clarified in `docs/demo-script.md` that `hr-rd-006` already showcases the `reported → in_progress → resolved → reopened` history in the seed, while `dl-ln-004`, `dl-sl-004`, and `up-no-004` are in `resolved` status for a live reopen button click.

## Deviations from Plan

None - plan executed exactly as written.

## Verification Output

```text
Task 1 verify:
  LICENSE exists, contains "MIT License" and "2026 CivicLens" -> PASS
  README.md links docs/architecture.md, docs/demo-script.md, docs/deployment-runbook.md -> PASS

Task 2 verify:
  docs/architecture.md contains ```mermaid -> PASS
  docs/demo-script.md contains dl-rd-001, hr-rd-006, dl-cp-004-merged -> PASS
  docs/deployment-runbook.md contains ALLOW_DEMO_FALLBACK=false, 0.5 ACU, lambda:InvokeFunction -> PASS
  Secret scan regex (AKIA..., hardcoded aws_secret_access_key) across all 5 files -> PASS (0 matches)
  Relative markdown link & Mermaid fence/HTML-tag validator -> PASS: All relative markdown links resolve and mermaid block is balanced with 0 HTML tags.
```

> Note: Orchestrator should run the combined post-Wave-2 verification gate (`npm run typecheck && npm run typecheck:amplify && npm run lint && npm test && npm run build && npx playwright test --list`) once sibling Plan `10-03` finishes.

## Issues Encountered
None.

## User Setup Required
None — zero live AWS commands were executed. Follow `docs/deployment-runbook.md` when ready to deploy to `ap-south-1`.

## Next Phase Readiness
- Plan `10-04` deliverables are complete and committed cleanly on `main`.
- Ready for final Wave 2 closeout once Plan `10-03` completes.

## Self-Check: PASSED

- Verified `LICENSE`, `README.md`, `docs/architecture.md`, `docs/demo-script.md`, and `docs/deployment-runbook.md` exist and are committed (`48c57e0`, `58e20b2`).
- Verified all relative markdown links resolve on disk, Mermaid block is balanced with 0 HTML tags, demo timeline sums to `2:55` (`< 3:00`), and secret-scan regex returned 0 matches.
- Verified parallel isolation respected (zero edits to `package.json`, `package-lock.json`, `playwright.config.ts`, `e2e/`, `STATE.md`, `ROADMAP.md`, `.agent/`, `AGENTS.md`, or `amplify/`).

---
*Phase: 10-testing-and-deployment*
*Completed: 2026-12-25*
