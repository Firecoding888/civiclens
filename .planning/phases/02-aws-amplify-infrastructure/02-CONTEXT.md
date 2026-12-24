# Phase 2: AWS Amplify Infrastructure - Context

**Gathered:** 2026-12-24
**Status:** Ready for planning

<domain>
## Phase Boundary

Author, locally synthesize/validate, and prepare live deployment & smoke-test tooling for AWS Amplify Gen 2 Auth (`residents`, `moderators`, `analysts` Cognito groups), scoped S3 evidence storage (`evidence/raw/{entity_id}/*` vs `evidence/public/*` with CORS), Node 22 `defineFunction` Lambdas (`ai-pipeline`, `health-probe`), Amplify Hosting SSR config (`amplify.yml` pinning Node 24) + Compute Role runbook, Aurora PostgreSQL Serverless v2 + RDS Data API custom CDK construct (`postgis` + `pgvector`), idempotent DB extension verification script, and `/api/health` (public minimal adapter modes + token-gated `?probe=live`).

Delivers requirements: `INFRA-01`, `INFRA-02`, `INFRA-03`, `INFRA-04`.

*Out of scope for Phase 2:* Full Cognito sign-in UI / local persona auth flows (Phase 3), PostgreSQL Evidence Graph schema tables & Delhi NCR seed data (Phase 3), Resident Dashboard (Phase 4), MapLibre map (Phase 5), AI reporting UI & full Transcribe/Bedrock pipeline logic (Phase 6), duplicate detection logic (Phase 7), Evidence Timeline (Phase 8), Moderator Dashboard (Phase 9), connecting live Amplify Hosting Git CI/CD (Phase 10).

</domain>

<decisions>
## Implementation Decisions

### AWS Account & Provisioning Readiness
- **D-01:** Because `aws` CLI is not installed on this machine yet, Phase 2 **authors and locally synthesizes/validates everything now** (Amplify Gen 2 backend TypeScript, CDK construct assertions/synth, `amplify.yml`, `/api/health`, idempotent DB verification script, and CLI smoke script) and keeps live `ap-south-1` deployment as a **clearly gated runbook/verification step** executed once AWS CLI and account credentials are configured.
- **D-02:** Aurora PostgreSQL Serverless v2 minimum capacity is **parameterized via `AURORA_MIN_ACU`** (`0` auto-pause in idle dev, `0.5` ACU floor for live demos) so hackathon dev stays inexpensive while demos avoid 15–30s auto-pause wake-up hangs.
- **D-03:** Default AWS region is **`ap-south-1` (Mumbai)** across Cognito, S3, Transcribe, Aurora, and Lambdas (keeping S3 + Transcribe strictly co-located), with an **env-configurable `BEDROCK_REGION`** allowing cross-region inference profile fallback if a target Bedrock model is unavailable in Mumbai.

### Aurora Serverless v2 Ownership
- **D-04:** Provision Aurora PostgreSQL Serverless v2 **via a custom CDK construct inside `amplify/backend.ts`** (single code-first stack covering Aurora PG v2, RDS Data API enabled, Secrets Manager master credentials, and least-privilege IAM grants to functions).
- **D-05:** Apply an **environment-aware CloudFormation removal/deletion policy**: `DESTROY` in sandbox/dev for clean teardown, and `SNAPSHOT` + `deletionProtection: true` in production.
- **D-06:** Verify and bootstrap `postgis` and `pgvector` (asserting `pgvector >= 0.8.0`) through an **idempotent `scripts/verify-db-extensions.ts` script executed over the RDS Data API** (zero VPC or bastion host required).

### Hosting & Sandbox Workflow
- **D-07:** Author **`amplify.yml`** (pinning Node 24, `npm ci`, targeted `.env.production` piping without secrets in plain env maps) and the **Amplify Hosting Compute Role / secret boundary runbook** now; use `ampx sandbox` for development and **defer connecting Amplify Hosting Git CI/CD to Phase 10** so premature builds don't fail before Phases 3–9 ship.
- **D-08:** Organize Node 22 `defineFunction` Lambdas cleanly into **two least-privilege stubs**: `ai-pipeline` (for Phase 6 async media/AI orchestration) and `health-probe` (for Phase 2 live AWS smoke checks).

### `/api/health` Endpoint & Smoke-Test Security
- **D-09:** `GET /api/health` returns a **public minimal adapter-mode status** (`status`, `dataSource`, `aiMode`, `storageMode`, `authMode`, `isDemoMode` — zero ARNs, bucket names, secrets, or AWS regions). Passing `?probe=live` executes live AWS checks **only when authorized by a constant-time verified `x-health-token` header matching `HEALTH_PROBE_TOKEN`** (returns `401`/`403` when missing/invalid, never burns Bedrock credits publicly).
- **D-10:** The token-gated Bedrock live smoke check executes a **tiny 1-call `ConverseCommand` ("ping") plus a tiny 1-string `InvokeModelCommand` embedding check verifying `1024`-dim output** (confirming real runtime model/inference profile access, not just control-plane metadata).

### Claude's Discretion
- Exact TypeScript file layout under `amplify/` (`backend.ts`, `auth/resource.ts`, `storage/resource.ts`, `data/` or `custom/aurora.ts`, `functions/ai-pipeline/`, `functions/health-probe/`).
- Exact CDK constructs, VPC/subnet configuration required by Aurora Serverless v2 RDS Data API, IAM policy action lists, and unit test framework assertions (`aws-cdk-lib/assertions` or Vitest mocks) for local synth verification without live AWS credentials.
- Exact S3 CORS allowed methods/headers/origins parameterized for local dev + Amplify Hosting domain.
- Exact CLI smoke script naming (`scripts/smoke-aws.ts` / `npm run smoke:aws`) reusing the same probe logic as `/api/health?probe=live`.

</decisions>

<canonical_refs>
## Canonical References

**Downstream agents MUST read these before planning or implementing.**

### Project Scope & Phase 1 Backbone
- `.planning/PROJECT.md` — CivicLens architecture & hackathon constraints
- `.planning/REQUIREMENTS.md` — `INFRA-01` through `INFRA-04` acceptance requirements
- `.planning/ROADMAP.md` — Phase 2 goal, research flags, and success criteria
- `.planning/phases/01-project-architecture-and-design-system/01-SKELETON.md` — Phase 1 architectural contract that Phase 2 builds on

### Reconciled AWS & Stack Research
- `.planning/research/SUMMARY.md` — Amplify Gen 2, Cognito groups, S3 prefix scoping, RDS Data API, Bedrock/Transcribe pitfalls
- `.planning/research/STACK.md` — Exact Amplify Gen 2 & AWS SDK v3 versions (`@aws-amplify/backend@1.25.1`, `@aws-sdk/client-rds-data`, `@aws-sdk/client-bedrock-runtime`, `@aws-sdk/client-transcribe`, `@aws-sdk/client-s3`)
- `.planning/research/ARCHITECTURE.md` — Backend module boundaries & Hosting Compute Role limits (30s timeout, 6 MB payload)
- `.planning/research/PITFALLS.md` — Transcribe `OutputBucketName` IAM grant, Amplify SSR build env-var piping, Aurora PG `0.5 ACU` cold wake-up, `InvokeModelCommand` vs `ConverseCommand`
- `GEMINI.md` — Active workspace rules and pinned technical constraints

</canonical_refs>

<code_context>
## Existing Code Insights

### Reusable Assets
- `src/lib/env.ts` — `server-only` Zod-validated env loader with fail-closed `ALLOW_DEMO_FALLBACK` guard; extend cleanly with optional AWS env vars (`AWS_REGION`, `BEDROCK_REGION`, `AURORA_MIN_ACU`, `HEALTH_PROBE_TOKEN`, etc.) without breaking Phase 1 `local` defaults.
- `src/core/adapters/index.ts` — `server-only` adapter factory exposing `getPorts()` and `getActiveAdapterModes()`. `/api/health` reuses `getActiveAdapterModes()` directly.
- `vitest.config.ts` — Already configured with jsdom, `@/` alias, and `server-only` mock stub; Phase 2 can add unit tests for env parsing, `/api/health` token gating & redaction, and CDK/IAM policy structure.

### Established Patterns
- Strict `server-only` guard on all server env/adapter modules; zero secrets in `NEXT_PUBLIC_*`.
- Pinned `typescript@5.9.3`, `@types/node@22.20.8`, `eslint@9.39.5` (do NOT bump to TS 7 or ESLint 10 — Amplify CDK & `eslint-config-next` depend on these pins).
- `npm ci` strict lockfile discipline for Amplify Hosting SSR builds.

### Integration Points
- `amplify/backend.ts` wires `auth`, `storage`, `ai-pipeline`, `health-probe`, and the custom Aurora Serverless v2 CDK construct.
- `src/app/api/health/route.ts` implements the public minimal status + token-gated `?probe=live` handler.
- `scripts/verify-db-extensions.ts` and `scripts/smoke-aws.ts` provide repeatable CLI verification once live AWS credentials are active.

</code_context>

<specifics>
## Specific Ideas

- Never combine Transcribe `IdentifyMultipleLanguages` with PII redaction or Custom LM (hard AWS API limit — document/guard in probe helper and comments).
- Check `crypto.timingSafeEqual` for comparing `x-health-token` against `HEALTH_PROBE_TOKEN` (and fail closed with `401` / `503` if `HEALTH_PROBE_TOKEN` is unset when `?probe=live` is requested!).
- Keep Phase 1 `npm run typecheck`, `npm run lint`, `npm test`, and `npm run build` green even when zero AWS credentials are configured in the environment.
- Remember `exclude: ["amplify"]` or dedicated `amplify/tsconfig.json` if Amplify CDK types collide with Next.js app compilation (researcher should verify cleanest setup!).

</specifics>

<deferred>
## Deferred Ideas

None — discussion stayed within phase scope.

</deferred>

---

*Phase: 2-AWS Amplify Infrastructure*
*Context gathered: 2026-12-24*
