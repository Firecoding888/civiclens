---
phase: 02-aws-amplify-infrastructure
status: human_needed
score: 4/4 local (live ap-south-1 checks gated per D-01)
verified_at: 2026-12-24T12:36:00Z
verifier: gsd-verifier
requirements:
  INFRA-01: local_verified_live_pending
  INFRA-02: local_verified_live_pending
  INFRA-03: local_verified_live_pending
  INFRA-04: local_verified_live_pending
human_verification:
  - id: HV-01
    requirement: INFRA-01, INFRA-03
    item: Install AWS CLI v2, configure ap-south-1 credentials, and run `npx ampx sandbox` (confirming Cognito groups, S3 prefix isolation + CORS, Node 22 Lambdas, Aurora PG 16.8+ Data API, and zero NAT gateways in live AWS).
    runbook: docs/runbooks/aws-deployment.md#3-sandbox-provisioning-ampx-sandbox
  - id: HV-02
    requirement: INFRA-03
    item: Verify available Aurora PostgreSQL minor versions in ap-south-1 and run `npm run verify:db-extensions` against the deployed cluster (asserting `pgcrypto`, `postgis`, and `pgvector >= 0.8.0` over RDS Data API).
    runbook: docs/runbooks/aws-deployment.md#51-bootstrap--verify-aurora-extensions-infra-03-d-06
  - id: HV-03
    requirement: INFRA-04
    item: Confirm Bedrock model/inference-profile access (`amazon.nova-lite-v1:0`, `cohere.embed-multilingual-v3`, fallback `amazon.titan-embed-text-v2:0`) and same-region S3 + Transcribe access by running `npm run smoke:aws` and `npm run smoke:aws -- --roundtrip`.
    runbook: docs/runbooks/aws-deployment.md#52-run-aws-cli-smoke-check-infra-04-d-10
  - id: HV-04
    requirement: INFRA-04
    item: Run `curl` verification against `GET /api/health?probe=live` with a real `HEALTH_PROBE_TOKEN` on the deployed/local server connected to live sandbox bindings (verifying `200`, `401`, and `503` responses with zero secret/ARN leakage).
    runbook: docs/runbooks/aws-deployment.md#53-verify-apihealth-over-http-infra-04-d-09
  - id: HV-05
    requirement: INFRA-02
    item: Before connecting live Amplify Hosting Git CI/CD in Phase 10, attach the Hosting SSR Compute Role in Scoped permission mode and store `HEALTH_PROBE_TOKEN` / DB secret ARNs in Secrets Manager (not plain `.env.production`).
    runbook: docs/runbooks/aws-deployment.md#4-amplify-hosting-compute-role--secret-boundaries-phase-10-wiring
---

# Phase 2 Verification: AWS Amplify Infrastructure

**Status:** `human_needed`  
**Score:** 4/4 requirements authored and verified offline (all live `ap-south-1` provisioning and smoke checks honestly gated behind post-credential runbook steps per locked decision `D-01` — `aws` CLI is not installed on this machine).

## Executive Summary

All Phase 2 artifacts (`02-01`, `02-02`, `02-03`) were independently inspected against the codebase, requirements (`INFRA-01`–`INFRA-04`), locked decisions (`D-01`–`D-10`), and ASVS L1 security expectations. Every local static, unit, CDK `Template.fromStack`, production build, and HTTP smoke check passes with zero AWS credentials configured.

All three non-blocking IAM & token-comparison findings surfaced during verification have since been **patched and re-verified** (see *Post-Verification Security & IAM Fixes* below). Zero open local/security advisories remain.

---

## Independent Command Outputs

| Command | Result | Details |
|---|---|---|
| `npm run typecheck` | PASS (exit 0) | `tsc --noEmit` (Next.js app, `amplify/` excluded) |
| `npm run typecheck:amplify` | PASS (exit 0) | `tsc --noEmit -p amplify/tsconfig.json` (`strict: true`) |
| `npm run lint` | PASS (exit 0) | `eslint` flat config (`eslint.config.mjs`, `amplify/**` ignored) |
| `npm test` | PASS (exit 0) | **12/12 test files passed, 62/62 tests passed** (`843ms`) |
| `npm run build` | PASS (exit 0) | Next.js `16.5.3` Turbopack production build; `/api/health` is dynamic `ƒ` |
| `which aws` | Not installed | Confirmed `aws not found` (consistent with `D-01`) |
| `npm run verify:db-extensions` | Clean exit 1 | Missing-ARN message printed cleanly; zero `server-only` crash |
| `npx tsx -e "import('./scripts/smoke-aws.ts')..."` | PASS (exit 0) | `smoke-aws-import-ok` (zero `server-only` crash) |
| Production HTTP smoke (`127.0.0.1:3103`) | PASS | `GET /api/health` → `200`, `Cache-Control: no-store`, exact 6 keys `aiMode,authMode,dataSource,isDemoMode,status,storageMode`; `?probe=live` token unset → `503 ProbeTokenUnconfigured`; wrong token → `401 Unauthorized`; missing token → `401 Unauthorized`; `lsof -iTCP:3103` → `port-3103-free` |

### Test Breakdown (`npm test`)

- `tests/infra/amplify-config.test.ts` — 6/6
- `tests/infra/amplify-yml.test.ts` — 5/5
- `tests/infra/aurora-stack.test.ts` — 5/5 (CDK `Template.fromStack`)
- `tests/infra/health-probe.test.ts` — 7/7
- `tests/infra/verify-db-extensions.test.ts` — 4/4
- `src/lib/__tests__/env.test.ts` — 7/7
- `src/app/api/health/route.test.ts` — 4/4
- `src/core/__tests__/adapters.test.ts` — 10/10
- `src/core/domain/__tests__/metrics.test.ts` — 4/4
- `src/components/providers/__tests__/ModalScrollLockProvider.test.tsx` — 3/3
- `src/components/providers/__tests__/SmoothScrollProvider.test.tsx` — 2/2
- `src/lib/i18n/__tests__/i18n.test.ts` — 5/5

---

## Requirement Verification Matrix

| Req ID | Requirement Summary | Local Evidence Inspected | Offline Status | Overall Status |
|---|---|---|---|---|
| **INFRA-01** | Amplify Gen 2 Cognito Auth (`residents`, `moderators`, `analysts`), scoped S3 bucket (`evidence/raw/{entity_id}/*` vs `evidence/public/*` + CORS), Node 22 `defineFunction` Lambdas with least-privilege IAM | `amplify/auth/resource.ts`, `amplify/storage/resource.ts`, `amplify/functions/ai-pipeline/{resource,handler}.ts`, `amplify/functions/health-probe/{resource,handler}.ts`, `amplify/backend.ts`, `tests/infra/amplify-config.test.ts` | PASS | **Human Verification Needed** (`HV-01`: live `ampx sandbox`) |
| **INFRA-02** | `amplify.yml` pinning Node 24, `npm ci`, targeted `.env.production` piping, Compute Role & secret boundary docs | `amplify.yml`, `tests/infra/amplify-yml.test.ts`, `docs/runbooks/aws-deployment.md`, `src/lib/env.ts`, `.env.example` | PASS | **Human Verification Needed** (`HV-05`: Phase 10 Hosting Compute Role + Secrets Manager wiring) |
| **INFRA-03** | Aurora PG Serverless v2 + RDS Data API, `postgis` & `pgvector >= 0.8.0` verification in `ap-south-1`, `AURORA_MIN_ACU` (`0.5` demo floor) | `amplify/custom/aurora.ts`, `amplify/backend.ts`, `scripts/verify-db-extensions.ts`, `tests/infra/aurora-stack.test.ts`, `tests/infra/verify-db-extensions.test.ts` | PASS | **Human Verification Needed** (`HV-01`, `HV-02`: live cluster + Data API extension check) |
| **INFRA-04** | S3 presigned PUT, same-region Transcribe, Bedrock `ConverseCommand` + 1024-dim embedding probes, surfaced alongside adapter modes via `/api/health` | `src/lib/aws/health-probe-core.ts`, `src/lib/aws/health-probe.ts`, `src/app/api/health/route.ts`, `scripts/smoke-aws.ts`, `src/app/api/health/route.test.ts`, `tests/infra/health-probe.test.ts`, live local HTTP smoke | PASS | **Human Verification Needed** (`HV-03`, `HV-04`: live AWS smoke + curl with real token) |

---

## Locked Decision Verification Matrix (`D-01`–`D-10`)

| Decision | Specification | Verified Implementation | Status |
|---|---|---|---|
| **D-01** | No `aws` CLI locally — author & synthesize/validate offline, keep live `ap-south-1` deployment as gated runbook step | `which aws` confirmed absent; offline `Template.fromStack` + Vitest + build + local HTTP smoke all pass; `docs/runbooks/aws-deployment.md` gates live deployment | PASS |
| **D-02** | `AURORA_MIN_ACU` parameterized (`0` auto-pause in idle dev, `0.5` ACU floor for live demos) | `parseAuroraMinAcu` in `amplify/custom/aurora.ts` & `auroraMinAcuSchema` in `src/lib/env.ts`; `serverlessV2AutoPauseDuration: 300s` emitted only when `minAcu === 0`, omitted when `minAcu === 0.5` (CDK-asserted) | PASS |
| **D-03** | Default region `ap-south-1` (Mumbai) with env-configurable `BEDROCK_REGION` fallback | `DEFAULT_AWS_REGION = 'ap-south-1'` in `amplify/backend.ts`, `src/lib/env.ts` (`resolveBedrockRegion`), `scripts/verify-db-extensions.ts`, and `scripts/smoke-aws.ts` | PASS |
| **D-04** | Aurora Serverless v2 provisioned via custom CDK construct inside `amplify/backend.ts` | `backend.createStack('CivicLensAurora')` + `new AuroraServerlessConstruct(...)` + `grantDataApiAccess` on both Lambdas | PASS |
| **D-05** | Environment-aware removal/deletion policy: `DESTROY` in dev/sandbox, `SNAPSHOT` + `deletionProtection: true` in prod | Verified in `amplify/custom/aurora.ts` lines 158–159 and asserted in `tests/infra/aurora-stack.test.ts` | PASS |
| **D-06** | Idempotent `scripts/verify-db-extensions.ts` over RDS Data API asserting `pgvector >= 0.8.0` | Verified `CREATE EXTENSION IF NOT EXISTS` for `pgcrypto`, `postgis`, `vector`, strict `isVersionAtLeast('0.8.0')`, and `RDSDataClient` (zero `pg` driver/VPC) | PASS |
| **D-07** | Author `amplify.yml` (Node 24, `npm ci`, allowlisted `.env.production`) + Compute Role runbook; defer Git CI/CD to Phase 10 | Verified `amplify.yml` lines 1–33 and `docs/runbooks/aws-deployment.md` section 4 | PASS |
| **D-08** | Two least-privilege Node 22 `defineFunction` stubs: `ai-pipeline` & `health-probe` | `civiclens-ai-pipeline` (`runtime: 22`, `120s`, `512MB`) & `civiclens-health-probe` (`runtime: 22`, `30s`, `256MB`), neither overrides reserved `AWS_REGION` | PASS |
| **D-09** | Public `GET /api/health` returns minimal 6 keys; `?probe=live` gated by constant-time `x-health-token` matching `HEALTH_PROBE_TOKEN` (`503`/`401` fail closed) | Verified `src/app/api/health/route.ts` uses `timingSafeEqual`, `Cache-Control: no-store`, exact 6 keys, `503 ProbeTokenUnconfigured`, and `401 Unauthorized` (unit + runtime verified) | PASS |
| **D-10** | Live Bedrock probe executes tiny `ConverseCommand` ("ping") + `InvokeModelCommand` asserting 1024-dim vector | Verified in `src/lib/aws/health-probe-core.ts` (`cohere.` and `amazon.titan-embed-text-v2` branches, `EXPECTED_EMBEDDING_DIMENSIONS = 1024`, finite numeric check) | PASS |

---

## ASVS L1 Security & Anti-Pattern Audit

### Security Controls Verified
- **Least-privilege IAM & zero wildcards:** `amplify/backend.ts` has no `AdministratorAccess`, no `s3:*`, and uses `aurora.grantDataApiAccess()` for scoped RDS Data API + Secrets Manager grants. S3 grants are prefix-scoped (`evidence/raw/*`, `audio/uploads/*`, `transcribe/output/*`, `evidence/public/*`, `evidence/raw/health-probe/*`). Bedrock actions target explicit foundation-model ARNs and `inference-profile/*`.
- **S3 CORS hardening:** `amplify/backend.ts` replaces `cfnBucket.corsConfiguration` directly (avoiding Amplify Storage's default wildcard `allowedOrigins: ['*']` rule) and throws if `ALLOWED_CORS_ORIGINS` is empty or contains `'*'` when `CIVIC_DEPLOY_STAGE=prod`.
- **Private prefix isolation:** `evidence/raw/{entity_id}/*`, `audio/uploads/{entity_id}/*`, and `transcribe/output/*` contain zero `allow.guest` rules; only `evidence/public/*` allows guest read.
- **Constant-time token comparison & fail-closed `/api/health`:** Uses `node:crypto` `timingSafeEqual` on length-checked UTF-8 buffers. Returns `503` when `HEALTH_PROBE_TOKEN` is unset or whitespace-only, `401` when header is missing/wrong/length-mismatched, and `Cache-Control: no-store` on all responses.
- **Zero secret leaks:** Confirmed zero hardcoded keys/tokens/ARNs in `amplify/`, `amplify.yml`, `docs/runbooks/aws-deployment.md`, and `.env.example`. `amplify.yml` writes only 13 explicitly allowlisted non-secret config vars (never `env >> .env.production`, never `HEALTH_PROBE_TOKEN`, never `AURORA_SECRET_ARN`, never `AURORA_CLUSTER_ARN`).
- **Error & URL redaction:** `health-probe-core.ts` never logs or returns presigned S3 URLs; `sanitizeErrorCode()` drops raw SDK error messages, URLs, and stack traces.
- **Cost & destruction safeguards:** `natGateways: 0` with `PRIVATE_ISOLATED` subnets only; `storageEncrypted: true`; `deletionProtection: true` + `RemovalPolicy.SNAPSHOT` in `prod`.
- **`server-only` vs `tsx` split:** `src/lib/env.ts` and `src/lib/aws/health-probe.ts` enforce `import 'server-only'`, while `src/lib/aws/health-probe-core.ts`, `scripts/verify-db-extensions.ts`, and `scripts/smoke-aws.ts` have zero `server-only` imports and load cleanly under `tsx`.
- **Phase 1 pins intact:** `typescript: "^5.9.3"`, `@types/node: "^22.20.8"`, `eslint: "^9.39.5"`.
- **Transcribe API guardrail:** `assertTranscribeOptionsSafe` and `ai-pipeline/handler.ts` block/document prohibiting `IdentifyMultipleLanguages` combined with `ContentRedaction` or `LanguageModelName`.

### Repo-Wide Anti-Pattern Scan
- `middleware.ts` / `src/middleware.ts`: **None**
- `.eslintrc.*`: **None** (uses flat config `eslint.config.mjs`)
- `NEXT_PUBLIC_` secrets: **None** (only referenced inside warning text in `.env.example` and `docs/runbooks/aws-deployment.md`)
- `dangerouslySetInnerHTML`: **None**
- `max(1.5` in `src/`: **None**
- `font-medium` / `font-bold` in `src/components/ui/`: **None**
- `overflow-hidden` on sticky ancestors: **None** (only on `card`, `badge`, `dropdown-menu`, and design-system swatch cards)
- `data-lenis-prevent`: Present on `popover`, `sheet`, `dialog`, `dropdown-menu`, `select`, `DashboardShell`, and bounded sample table.
- Working tree hygiene: Clean relative to Phase 2 code (only orchestrator-managed `.planning/ROADMAP.md` & `.planning/STATE.md` modified; `.agent/` & `AGENTS.md` untracked).

### Post-Verification Security & IAM Fixes (Resolved 2026-12-24)

1. **Resolved — `s3:HeadObject` → `s3:GetObject` (`amplify/backend.ts`, `docs/runbooks/aws-deployment.md`, `tests/infra/amplify-config.test.ts`):** Replaced the invalid standalone `s3:HeadObject` IAM action on `healthProbeLambda` with `s3:GetObject` while preserving exact resource scoping (`${bucket.bucketArn}/evidence/raw/health-probe/*`). Updated the runbook Compute Role guidance and added a regression test asserting `s3:HeadObject` is absent and `['s3:PutObject', 's3:GetObject']` is scoped to `evidence/raw/health-probe/*`.
2. **Resolved — Removed `bedrock:Converse` (`amplify/backend.ts`, `docs/runbooks/aws-deployment.md`, `tests/infra/amplify-config.test.ts`):** Removed the unrecognized `bedrock:Converse` IAM action from `bedrockInvokeStatement` while retaining `bedrock:InvokeModel` (which authorizes both `ConverseCommand` and `InvokeModelCommand`) on scoped foundation-model and inference-profile ARNs. Updated the runbook and added a regression test asserting `bedrock:Converse` is absent.
3. **Resolved — SHA-256 pre-hash before `timingSafeEqual` (`src/app/api/health/route.ts`, `src/app/api/health/route.test.ts`):** `verifyHealthToken` now computes fixed 32-byte SHA-256 digests (`createHash('sha256')`) of both supplied and configured tokens before calling `timingSafeEqual`, eliminating length short-circuiting while preserving fail-closed `503` (unset/whitespace `HEALTH_PROBE_TOKEN`) and `401` (missing, empty, wrong, or different-length `x-health-token`). Added empty-string header case to `src/app/api/health/route.test.ts`.
4. **Remaining benign note — Vitest config warning:** `vitest.config.ts` emits a benign Vite native-configLoader future-version warning (ESM syntax in CJS-loaded file); unrelated to Phase 2 and non-failing.

---

## Human / Post-Credential Verification Required

Per locked decision `D-01` (`aws` CLI is not installed on this machine) and `02-VALIDATION.md`, Phase 2 remains `human_needed` until the following live AWS checks are executed using `docs/runbooks/aws-deployment.md`:

1. **HV-01:** Install AWS CLI v2, configure `ap-south-1` credentials, and run `npx ampx sandbox` to confirm live CloudFormation provisioning (Cognito groups, S3 prefix rules + CORS, Node 22 Lambdas, Aurora PG v2 + Data API, `0` NAT gateways).
2. **HV-02:** Confirm available Aurora PG minor version supporting `pgvector >= 0.8.0` in `ap-south-1` and run `npm run verify:db-extensions`.
3. **HV-03:** Confirm Bedrock model/inference-profile access and same-region Transcribe/S3 access via `npm run smoke:aws` and `npm run smoke:aws -- --roundtrip`.
4. **HV-04:** Verify `GET /api/health?probe=live` via `curl` with a live `HEALTH_PROBE_TOKEN` against sandbox bindings (`200` on pass, `401` on invalid token, `503` when unset).
5. **HV-05:** In Phase 10, attach the Amplify Hosting SSR **Compute Role** in Scoped permission mode and store `HEALTH_PROBE_TOKEN` / DB secret ARNs in Secrets Manager.
