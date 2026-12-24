---
phase: 2
slug: aws-amplify-infrastructure
status: draft
nyquist_compliant: true
wave_0_complete: false
created: 2026-12-24
---

# Phase 2 — Validation Strategy

> Per-phase validation contract for feedback sampling during execution.

---

## Test Infrastructure

| Property | Value |
|----------|-------|
| **Framework** | Vitest `5.1.2` + `aws-cdk-lib/assertions` (`Template.fromStack`) |
| **Config file** | `vitest.config.ts` (existing — infra/API tests opt into `// @vitest-environment node`) |
| **Quick run command** | `npx vitest run <test-file>` |
| **Full suite command** | `npm run typecheck && npm run typecheck:amplify && npm run lint && npm test && npm run build` |
| **Estimated runtime** | ~20–35 seconds (zero AWS creds, zero Docker, zero network) |

---

## Sampling Rate

- **After every task commit:** Run targeted Vitest file(s) (`npx vitest run ...`) + relevant typecheck
- **After every plan wave:** Run `npm run typecheck && npm run typecheck:amplify && npm run lint && npm test`
- **Before `/gsd-verify-work`:** Full suite green + production `next build` + HTTP smoke check on `GET /api/health` (public + unauthorized `?probe=live`)
- **Max feedback latency:** 35 seconds

---

## Per-Task Verification Map

| Req ID | Behavior | Test Type | Automated Command | File Exists | Status |
|--------|----------|-----------|-------------------|-------------|--------|
| INFRA-01 | Cognito groups, S3 `evidence/raw/{entity_id}/*` vs `evidence/public/*` isolation, Node 22 Lambdas, `amplify/tsconfig.json` & root `tsconfig.json`/`eslint.config.mjs` isolation | unit (node) | `npx vitest run tests/infra/amplify-config.test.ts` | ❌ Wave 0 | ⬜ pending |
| INFRA-02 | `amplify.yml` pins Node 24, runs `npm ci`, pipes only allowlisted keys to `.env.production`, zero secrets in plain env maps | unit (node) | `npx vitest run tests/infra/amplify-yml.test.ts` | ❌ Wave 0 | ⬜ pending |
| INFRA-03 | CDK `Template.fromStack` asserts Aurora PG v2, Data API enabled, `AURORA_MIN_ACU=0` auto-pause vs `0.5` floor, `0` NAT gateways, `dev` DESTROY vs `prod` SNAPSHOT + `deletionProtection`, least-privilege IAM | unit (node) | `npx vitest run tests/infra/aurora-stack.test.ts` | ❌ Wave 0 | ⬜ pending |
| INFRA-03 | Idempotent `verify-db-extensions.ts` SQL list & `pgvector >= 0.8.0` semver check | unit (node) | `npx vitest run tests/infra/verify-db-extensions.test.ts` | ❌ Wave 0 | ⬜ pending |
| INFRA-04 | Extended `src/lib/env.ts` AWS var parsing (`AWS_REGION`, `BEDROCK_REGION`, `AURORA_MIN_ACU`, `ALLOWED_CORS_ORIGINS`, `HEALTH_PROBE_TOKEN`) + fail-closed Phase 1 guard preserved | unit (node) | `npx vitest run src/lib/__tests__/env.test.ts` | ❌ Wave 0 | ⬜ pending |
| INFRA-04 | `/api/health` public minimal allowlist + constant-time `x-health-token` gating (`503` unset, `401` missing/wrong/length-mismatch, `200` valid) | unit (node) | `npx vitest run src/app/api/health/route.test.ts` | ❌ Wave 0 | ⬜ pending |
| INFRA-04 | Bedrock `ConverseCommand` + `InvokeModelCommand` (`cohere.` vs `titan.` 1024-dim), read-only Transcribe `ListTranscriptionJobsCommand`, S3 presign without URL leak | unit (node) | `npx vitest run tests/infra/health-probe.test.ts` | ❌ Wave 0 | ⬜ pending |

---

## Wave 0 Requirements

- [ ] `tests/infra/amplify-config.test.ts` — covers `INFRA-01`
- [ ] `tests/infra/amplify-yml.test.ts` — covers `INFRA-02`
- [ ] `tests/infra/aurora-stack.test.ts` — covers `INFRA-03`
- [ ] `tests/infra/verify-db-extensions.test.ts` — covers `INFRA-03`
- [ ] `src/lib/__tests__/env.test.ts` — covers `INFRA-02`/`INFRA-03`/`INFRA-04`
- [ ] `src/app/api/health/route.test.ts` — covers `INFRA-04`
- [ ] `tests/infra/health-probe.test.ts` — covers `INFRA-04`

---

## Manual-Only / Post-Credential Live Verifications

| Behavior | Requirement | Why Manual | Runbook Instructions |
|----------|-------------|------------|----------------------|
| Live `npx ampx sandbox` deployment in `ap-south-1` | INFRA-01, INFRA-03 | `aws` CLI & account credentials are not configured in this environment (`D-01`) | Follow `docs/runbooks/aws-deployment.md` once AWS CLI/account is ready |
| Live Aurora PG `postgis` & `pgvector >= 0.8.0` verification | INFRA-03 | Requires live Aurora cluster & Data API ARN | Run `npm run verify:db-extensions` against deployed sandbox cluster |
| Live Bedrock (`nova-lite` + `cohere.embed-multilingual-v3`), Transcribe & S3 presigned PUT smoke | INFRA-04 | Requires live AWS credentials & model access enablement in `ap-south-1` | Run `npm run smoke:aws` and `curl -H "x-health-token: $HEALTH_PROBE_TOKEN" "$URL/api/health?probe=live"` |

---

## Validation Sign-Off

- [x] All tasks have `<automated>` verify or Wave 0 dependencies
- [x] Sampling continuity: no 3 consecutive tasks without automated verify
- [x] Wave 0 covers all MISSING references
- [x] No watch-mode flags
- [x] Feedback latency < 35s
- [x] `nyquist_compliant: true` set in frontmatter

**Approval:** approved 2026-12-24
