# Phase 2: AWS Amplify Infrastructure - Discussion Log

> **Audit trail only.** Do not use as input to planning, research, or execution agents.
> Decisions are captured in CONTEXT.md — this log preserves the alternatives considered.

**Date:** 2026-12-24
**Phase:** 2-AWS Amplify Infrastructure
**Areas discussed:** AWS account & provisioning readiness, Aurora Serverless v2 ownership, Hosting & sandbox workflow, `/api/health` endpoint & smoke-test security

---

## AWS account & provisioning readiness

### Q1: Handling live AWS provisioning without `aws` CLI installed
| Option | Description | Selected |
|--------|-------------|----------|
| Author + locally synth/validate everything now, keep live deploy as a gated step | Ship complete Amplify Gen 2, CDK, `amplify.yml`, `/api/health`, and CLI smoke script now; run live `ap-south-1` deploy once AWS CLI/account is ready | ✓ |
| Provision live in `ap-south-1` during Phase 2 | Install/configure AWS CLI credentials before executing Phase 2 | |
| Build UI phases (4–5) on local mode first | Pause AWS provisioning completely | |
| You decide | Let agent decide | |

**User's choice:** Author + locally synth/validate everything now, keep live deploy as a gated step
**Notes:** Recommended option selected.

### Q2: Aurora Serverless v2 minimum capacity
| Option | Description | Selected |
|--------|-------------|----------|
| Parameterized ACU floor (`0.0` dev / `0.5` demo) | Controlled via `AURORA_MIN_ACU=0 | 0.5` | ✓ |
| Always keep `0.5` ACU minimum | Low latency, continuous baseline cost | |
| Start with `0.0` ACU auto-pause everywhere | Lowest cost, 15–30s cold wake-up | |
| You decide | Let agent decide | |

**User's choice:** Parameterized ACU floor (`0.0` dev / `0.5` demo)

### Q3: AWS region configuration
| Option | Description | Selected |
|--------|-------------|----------|
| Default `ap-south-1` everywhere + env-configurable `BEDROCK_REGION` | Keeps S3 + Transcribe co-located in Mumbai, allows Bedrock cross-region fallback if needed | ✓ |
| Strict `ap-south-1` only | Single-region IAM everywhere | |
| Use `us-east-1` for everything | Broadest model catalog, higher latency | |
| You decide | Let agent decide | |

**User's choice:** Default `ap-south-1` everywhere + env-configurable `BEDROCK_REGION`

---

## Aurora Serverless v2 ownership

### Q1: Provisioning ownership
| Option | Description | Selected |
|--------|-------------|----------|
| Custom CDK construct inside `amplify/backend.ts` | Single code-first stack with Data API + Secrets Manager + IAM grants | ✓ |
| External RDS Console / separate CloudFormation stack | Reference ARNs via env/secrets | |
| Hybrid toggle | Uses external ARN if set, else CDK construct | |
| You decide | Let agent decide | |

**User's choice:** Custom CDK construct inside `amplify/backend.ts`

### Q2: Removal / deletion policy
| Option | Description | Selected |
|--------|-------------|----------|
| Environment-aware deletion policy | `DESTROY` in sandbox/dev, `SNAPSHOT` + `deletionProtection` in prod | ✓ |
| `SNAPSHOT` everywhere | Safer, slower sandbox cleanup | |
| `DESTROY` everywhere | Simplest teardown | |
| You decide | Let agent decide | |

**User's choice:** Environment-aware deletion policy

### Q3: Verifying `postgis` and `pgvector`
| Option | Description | Selected |
|--------|-------------|----------|
| Idempotent `scripts/verify-db-extensions.ts` via RDS Data API | Creates/verifies `postgis` + `pgvector >= 0.8.0` with zero VPC/bastion | ✓ |
| Defer strictly to Phase 3 Drizzle migration | Reachability only in Phase 2 | |
| You decide | Let agent decide | |

**User's choice:** Idempotent `scripts/verify-db-extensions.ts` via RDS Data API

---

## Hosting & sandbox workflow

### Q1: Amplify Hosting Git CI/CD connection timing
| Option | Description | Selected |
|--------|-------------|----------|
| Author `amplify.yml` + runbook now, use `ampx sandbox` for dev, connect Hosting CI/CD in Phase 10 | Avoids premature failed builds before Phases 3–9 ship | ✓ |
| Connect GitHub repo right away in Phase 2 | Deploys Walking Skeleton early | |
| You decide | Let agent decide | |

**User's choice:** Author `amplify.yml` + runbook now, use `ampx sandbox` for dev, connect Hosting CI/CD in Phase 10

### Q2: Lambda function organization
| Option | Description | Selected |
|--------|-------------|----------|
| Two least-privilege stubs (`ai-pipeline` + `health-probe`) | Matches Phase 6 async pipeline and Phase 2 smoke verification | ✓ |
| Single shared Lambda (`civic-worker`) | Fewer CloudFormation resources, broader IAM | |
| You decide | Let agent decide | |

**User's choice:** Two least-privilege stubs (`ai-pipeline` + `health-probe`)

---

## `/api/health` endpoint & smoke-test security

### Q1: `/api/health` exposure & gating
| Option | Description | Selected |
|--------|-------------|----------|
| Public minimal adapter-mode status + token-gated `?probe=live` (`x-health-token` / `HEALTH_PROBE_TOKEN`) | Protects Bedrock credits and hides ARNs/regions | ✓ |
| Public full probe results (no token) | Easy manual checks, credit abuse risk | |
| Minimal public `/api/health` + CLI-only smoke script | Zero live probes over HTTP | |
| You decide | Let agent decide | |

**User's choice:** Public minimal adapter-mode status + token-gated `?probe=live`

### Q2: Bedrock smoke check depth
| Option | Description | Selected |
|--------|-------------|----------|
| Tiny 1-call `ConverseCommand` ("ping") + tiny 1-string `InvokeModelCommand` 1024-dim check | Verifies real runtime inference profile & embedding contract | ✓ |
| Control-plane metadata check only | Zero inference cost, misses invocation errors | |
| You decide | Let agent decide | |

**User's choice:** Tiny 1-call `ConverseCommand` + tiny 1-string `InvokeModelCommand` 1024-dim check

---

## the agent's Discretion

- Exact layout under `amplify/`
- Exact CDK constructs, VPC config for Aurora Data API, IAM action lists, local synth test assertions
- Exact S3 CORS rules parameterized for dev + Hosting domain
- Exact CLI smoke script naming (`scripts/smoke-aws.ts` / `npm run smoke:aws`)

## Deferred Ideas

None — discussion stayed within phase scope.
