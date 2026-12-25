# Phase 10: Testing and Deployment - Context

**Gathered:** 2026-12-25
**Status:** Ready for planning

<domain>
## Phase Boundary

Deliver the final hardening, verification, deployment readiness, and hackathon submission package for CivicLens (`TEST-01`, `TEST-02`, `DEP-01`, `DEP-02`):
- Strict TypeScript (`tsc --noEmit` & `typecheck:amplify`), ESLint flat config, unit coverage audit (geo/cosine duplicate scoring, 3-band routing, merge/unmerge/split reversibility, Open311 status mapping, Zod DTO validation), and minor `MergeIssueDialog.tsx` `payload.message` consistency fix.
- Adapter contract parity suite verifying consistent DTO contracts, error codes, and behavior across `local` and mocked `postgres` repositories (`TEST-02`).
- `@playwright/test@1.66.1` (devDependency) with `playwright.config.ts` and comprehensive `e2e/` smoke tests covering public map/timeline, Resident submit/confirm/reopen, Moderator merge/split/resolve, Analyst drawer, nested native scroll, and `prefers-reduced-motion` (executed live if Chromium is available, otherwise documented cleanly as `human_needed`).
- Production AWS Amplify Hosting SSR hardening: `/*turbopackIgnore: true*/` on local/outputs `fs` calls to eliminate dynamic tracing warnings (protecting the ~220 MB SSR package limit), updated `amplify.yml` non-secret env allowlist (`AI_PIPELINE_FUNCTION_NAME`, `BEDROCK_STRICT_TOOLS`, `NEXT_PUBLIC_MAP_STYLE_URL`, `NEXT_PUBLIC_COGNITO_*`), `ALLOW_DEMO_FALLBACK=false` deployment runbook (`docs/deployment-runbook.md`), and `seed:reset` hygiene check (**no live AWS provisioning or deployment executed from this environment**).
- Hackathon submission package: `README.md`, `LICENSE` (MIT), `docs/architecture.md` (AWS architecture & cost breakdown), and `docs/demo-script.md` (`<3`-minute end-to-end demo script).
- Final `ROADMAP.md` / `REQUIREMENTS.md` reconciliation (closing Phases 4, 5, and 8 alongside Phase 10).

*Out of scope for Phase 10:* Provisioning or deploying live AWS resources (no `aws` CLI or credentials in workspace), adding v2 features (`NOTF-01`, `OPEN-01`, `EXP-01`, `OFF-01`, `STRM-01`, `EXIF-01`, `LANG-01`, `CITY-01`, `MUN-01`, `PRED-01`).

</domain>

<decisions>
## Implementation Decisions

### Playwright E2E Setup (`TEST-02`)
- **D-01:** Install **`@playwright/test@1.66.1`** as a `devDependency` (`--save-exact`) and add `npm run test:e2e` script to `package.json`. Do not force-download Chromium binaries if blocked/slow; keep `e2e/` excluded from `vitest.config.ts`.
- **D-02:** Author `playwright.config.ts` (booting local `next start` or `next dev` with `ALLOW_DEMO_FALLBACK=true` and an ephemeral `SESSION_SECRET` / isolated `CIVICLENS_LOCAL_STORE_PATH`) and modular `e2e/` smoke specs covering:
  1. Public landing page, EN/HI toggle, `/map` + Analyst Drawer + `data-lenis-prevent` nested scroll.
  2. Resident sign-in → `/dashboard` → `/report` 3-step wizard (submit/duplicate check) → `/issues/[id]` confirm/follow + reopen.
  3. Moderator sign-in → `/moderator` (duplicate review Merge, Unmerge, Split, Resolve) + non-moderator `403` guard.
  4. `prefers-reduced-motion` emulation verifying Lenis/GSAP honor reduced motion.
  - Note: If Chromium is absent locally, verify TypeScript compilation of `e2e/` (`tsc --noEmit`) + Playwright `--list` discovery cleanly and record live browser execution as `human_needed` in `10-VERIFICATION.md`.

### Amplify Hosting & SSR Hardening (`DEP-01`)
- **D-03:** Add **`/*turbopackIgnore: true*/`** annotations on the dynamic `fs` calls flagged by `next build` (`src/core/adapters/local/store.ts`, `src/core/adapters/local/upload-store.ts`, `src/lib/auth/cognito-server.ts`) so `npm run build` compiles with **0 Turbopack dynamic `fs` trace warnings** and keeps the Amplify SSR bundle lean under ~220 MB.
- **D-04:** Update **`amplify.yml`** non-secret env allowlist to include `AI_PIPELINE_FUNCTION_NAME`, `BEDROCK_STRICT_TOOLS`, `NEXT_PUBLIC_MAP_STYLE_URL`, `NEXT_PUBLIC_COGNITO_USER_POOL_ID`, `NEXT_PUBLIC_COGNITO_CLIENT_ID`, and `NEXT_PUBLIC_COGNITO_REGION` (never secrets, never `SESSION_SECRET` or AWS keys!), keeping Node 24 + `npm ci`. Update `tests/infra/amplify-yml.test.ts` if assertions check exact keys.
- **D-05:** Author **`docs/deployment-runbook.md`** covering step-by-step `ap-south-1` deployment (`npx ampx pipeline-deploy`, Aurora Serverless v2 `0.5 ACU` min, `npm run verify:db-extensions`, `npm run db:migrate`, `npm run seed:reset`, `ALLOW_DEMO_FALLBACK=false`, Hosting Compute Role `lambda:InvokeFunction` on `civiclens-ai-pipeline`, `/api/health`, `npm run smoke:aws`, and post-demo teardown / cost guardrails). **Do NOT execute any live AWS commands or modify `amplify/backend.ts` / IAM policies.**

### Unit, Parity & Code Polish (`TEST-01`, `TEST-02`) *(recommended defaults)*
- **D-06:** Add an offline **adapter contract parity suite** (`tests/parity/adapter-contract-parity.test.ts`) verifying identical Zod DTO shapes, Open311 status mapping, error codes (`VALIDATION_ERROR`, `NOT_FOUND`, `FORBIDDEN`, `CONFLICT`), PII stripping, and reversibility invariants between `local` and mocked `postgres` repositories (zero live DB required).
- **D-07:** Fix the minor `MergeIssueDialog.tsx` non-409 error parsing (`payload.message` before `payload.error`) to match `SplitIssueDialog.tsx` and `UnmergeDialog.tsx` (`35cadfb`), plus add a regression assertion.

### License & Hackathon Submission Package (`DEP-02`) *(recommended defaults)*
- **D-08:** Add **MIT `LICENSE`** (2026 CivicLens contributors).
- **D-09:** Write a crisp, judge-ready **`README.md`** covering problem statement, Evidence-to-Accountability innovation, screenshots/routes overview, local zero-AWS quickstart, env modes matrix (`DATA_SOURCE`, `AI_MODE`, `STORAGE_MODE`, `AUTH_MODE`, `ALLOW_DEMO_FALLBACK`), demo personas, scripts & testing commands, and links to docs.
- **D-10:** Author **`docs/architecture.md`** (Mermaid system diagram, hexagonal Ports & Adapters, hybrid Amplify Gen 2 + Aurora Serverless v2 PostGIS/pgvector, Bedrock Nova Lite + Cohere Embed v3/Titan v2 + Transcribe Batch constraints, security/privacy model, and itemized AWS cost breakdown for hackathon evaluation + idle cost).
- **D-11:** Author **`docs/demo-script.md`** — reproducible **`<3`-minute end-to-end hackathon demo script** walking through Rajiv Chowk `dl-rd-001` (`3→1`), `/map` + Analyst Drawer, `/report` Hinglish AI capture & duplicate confirmation, `/issues/[id]` HI↔EN + `"Why?"` + confirm/reopen (`hr-rd-006`), and `/moderator` Merge/Unmerge (`dl-cp-004-merged`) + advisory closing-photo check.

### Claude's Discretion
- Exact `e2e/*.spec.ts` modular organization and `playwright.config.ts` timeouts/retries.
- Exact `tests/parity/` mock driver setup covering `IssueRepository`, `ReportRepository`, and `ModerationRepository`.
- Whether `npm run typecheck` checks `e2e/` cleanly or via `tsconfig.json` (ensure `npm run lint` and `npm run build` remain 0 errors, 0 warnings!).
- Reconciling already-verified Phases 4, 5, and 8 in `ROADMAP.md` / `REQUIREMENTS.md` during Phase 10 closeout when approved by the user.

</decisions>

<canonical_refs>
## Canonical References

**Downstream agents MUST read these before planning or implementing.**

### Project Scope & Requirements
- `.planning/REQUIREMENTS.md` — `TEST-01`, `TEST-02`, `DEP-01`, `DEP-02`
- `.planning/ROADMAP.md` — Phase 10 goal & success criteria
- `.planning/PROJECT.md` — CivicLens vision, hackathon target (**AWS Amplify Your Ideas**), constraints

### Infrastructure & Security References
- `amplify.yml` — Current Amplify Hosting SSR build config
- `scripts/seed.ts`, `scripts/smoke-aws.ts`, `scripts/verify-db-extensions.ts` — Existing hygiene & verification scripts
- `tests/infra/amplify-yml.test.ts` — Existing Amplify YAML contract test
- `.planning/phases/02-aws-amplify-infrastructure/02-VERIFICATION.md` — Phase 2 `ap-south-1` IAM/infra notes (`2e245c0`)
- `.planning/phases/06-ai-reporting-assistant/06-VERIFICATION.md` — Phase 6 live AWS & `lambda:InvokeFunction` runbook note
- `.planning/phases/07-duplicate-detection/07-VERIFICATION.md` — Phase 7 live Bedrock/Aurora notes
- `.planning/phases/08-evidence-timeline/08-VERIFICATION.md` — Phase 8 live/mobile notes
- `.planning/phases/09-moderator-dashboard/09-VERIFICATION.md` — Phase 9 live/mobile notes

### Code Polish Targets
- `src/core/adapters/local/store.ts` — Turbopack dynamic `fs` trace warning source
- `src/core/adapters/local/upload-store.ts` — Turbopack dynamic `fs` trace warning source
- `src/lib/auth/cognito-server.ts` — Turbopack dynamic `fs` trace warning source
- `src/components/moderator/MergeIssueDialog.tsx` — Minor `payload.message` error-banner consistency target
- `GEMINI.md` — Workspace constraints

</canonical_refs>

<code_context>
## Existing Code Insights

### Reusable Assets
- `vitest.config.ts` already excludes `e2e/` and `vitest.setup.ts` isolates `CIVICLENS_LOCAL_STORE_PATH` per worker.
- `package.json` already defines `seed`, `seed:reset`, `verify:db-extensions`, `smoke:aws`, `typecheck`, `typecheck:amplify`, `lint`, `test`, `build`.
- `src/core/adapters/local/index.ts` & `src/core/adapters/postgres/index.ts` implement full `IssueRepository`, `ReportRepository`, and `ModerationRepository` parity ready for offline contract testing.

### Established Patterns
- Zero secrets in `amplify.yml` or `NEXT_PUBLIC_*`.
- `/*turbopackIgnore: true*/` keeps local/outputs `fs` calls out of Amplify SSR trace bundles.
- All docs reference exact verified scripts, demo personas, and honest `ap-south-1` cost estimates.

### Integration Points
- Add `@playwright/test@1.66.1`, `playwright.config.ts`, `e2e/*.spec.ts`, `tests/parity/adapter-contract-parity.test.ts`.
- Harden `store.ts`, `upload-store.ts`, `cognito-server.ts`, `amplify.yml`, and `MergeIssueDialog.tsx`.
- Add `LICENSE`, `README.md`, `docs/architecture.md`, `docs/demo-script.md`, `docs/deployment-runbook.md`.

</code_context>

<specifics>
## Specific Ideas

- Never commit `.env.local` or print secrets in docs/scripts; keep `.env.example` aligned with `amplify.yml` non-secret keys.
- In `docs/demo-script.md`, keep timing crisp under **3:00** (e.g., `0:00–0:30` landing + `dl-rd-001`, `0:30–1:00` `/map` + Analyst Drawer, `1:00–1:45` `/report` Hinglish AI + duplicate confirm, `1:45–2:15` `/issues/[id]` HI↔EN + `"Why?"` + reopen, `2:15–2:55` `/moderator` Merge/Unmerge + closing-photo check).
- Confirm `next build` reports **0** Turbopack dynamic `fs` tracing warnings after `D-03`.

</specifics>

<deferred>
## Deferred Ideas

- Live AWS provisioning, Aurora/Bedrock/Transcribe smoke run, and Amplify Hosting URL cutover (executed by operator once `aws` CLI & credentials exist, following `docs/deployment-runbook.md`).
- Full v2 backlog (`NOTF-01`, `OPEN-01`, `EXP-01`, `OFF-01`, `STRM-01`, `EXIF-01`, `LANG-01`, `CITY-01`, `MUN-01`, `PRED-01`).

</deferred>

---

*Phase: 10-Testing and Deployment*
*Context gathered: 2026-12-25*
