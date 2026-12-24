# CivicLens AWS Deployment & Live Verification Runbook (`ap-south-1`)

> **Status:** Gated post-credential runbook (`D-01`). AWS CLI is **not yet installed** on the current development machine, so Phase 2 validates everything offline (`npm run typecheck`, `npm run typecheck:amplify`, `npm run lint`, `npm test`, `npm run build`, and local `/api/health` HTTP smoke checks). Connecting live **Amplify Hosting Git CI/CD** is intentionally deferred to **Phase 10** (`D-07`) so premature builds do not fire before Phases 3–9 ship.

---

## 1. Prerequisites

1. **Install AWS CLI v2** (macOS example):
   ```bash
   brew install awscli
   aws --version
   ```
2. **Configure IAM / SSO credentials** scoped to `ap-south-1` (Mumbai) with permissions to deploy CloudFormation, Cognito, S3, Lambda, IAM, RDS/Aurora, Secrets Manager, Bedrock, and Transcribe:
   ```bash
   aws configure sso --profile civiclens-dev
   export AWS_PROFILE=civiclens-dev
   export AWS_REGION=ap-south-1
   ```
3. **Verify active identity** (confirm expected account and role before provisioning):
   ```bash
   aws sts get-caller-identity
   ```
4. **Verify Node runtime** matches the repository/Amplify target (`>=22`, `24` for Amplify Hosting SSR builds) and install dependencies from the lockfile:
   ```bash
   npm ci
   ```

---

## 2. `ap-south-1` Pre-Flight Checks

### 2.1 Aurora PostgreSQL Minor Version & `pgvector >= 0.8.0` (`D-06`)

`amplify/custom/aurora.ts` pins `rds.AuroraPostgresEngineVersion.VER_16_8` (supports both `postgis` and `pgvector >= 0.8.0` in Aurora PG 16.8+). Confirm available minor versions in `ap-south-1` before running `ampx sandbox`:

```bash
aws rds describe-db-engine-versions \
  --engine aurora-postgresql \
  --region ap-south-1 \
  --query "DBEngineVersions[?starts_with(EngineVersion, '16.') || starts_with(EngineVersion, '17.')].{Version:EngineVersion,Default:DefaultCharacterSet.CharacterSetName,Serverless:SupportsGlobalDatabases}" \
  --output table
```

If `16.8` is unavailable or superseded in your account/region, update `AuroraPostgresEngineVersion` in `amplify/custom/aurora.ts` to an available PG 16.8+ or 17.x minor version that supports RDS Data API (`EnableHttpEndpoint`) and `pgvector >= 0.8.0`, then re-run `npx vitest run tests/infra/aurora-stack.test.ts`.

### 2.2 Amazon Bedrock Model & Cross-Region Inference Profile Access (`D-03`, `D-10`)

Confirm runtime access in the AWS Bedrock console for `ap-south-1` (or your override `BEDROCK_REGION`):

- [ ] **Vision / Multimodal Classifier:** `amazon.nova-lite-v1:0` (or configured `BEDROCK_VISION_MODEL_ID`)
- [ ] **Primary Multilingual Embeddings (1024-dim):** `cohere.embed-multilingual-v3`
- [ ] **Fallback Embeddings (1024-dim):** `amazon.titan-embed-text-v2:0`
- [ ] If a target model requires a different region or cross-region inference profile, set `BEDROCK_REGION=<target-region>` (and optionally `BEDROCK_VISION_MODEL_ID` / `BEDROCK_EMBED_MODEL_ID`). `amplify/backend.ts` grants `bedrock:InvokeModel` (which authorizes both `ConverseCommand` and `InvokeModelCommand`) on both `arn:aws:bedrock:*::foundation-model/...` and `arn:aws:bedrock:${bedrockRegion}:${accountId}:inference-profile/*`.

### 2.3 Same-Region S3 + Amazon Transcribe Co-Location

- Keep S3 (`civiclensEvidence`), Transcribe, Aurora, Cognito, and Lambdas co-located in **`ap-south-1`** (`D-03`). Batch transcription requires the source audio object and `OutputBucketName` bucket to sit in the same region as the Transcribe API call.
- `amplify/backend.ts` uses the `backend.storage.resources.bucket` escape hatch to grant `ai-pipeline` scoped `s3:GetObject` / `s3:PutObject` access to:
  - `evidence/raw/*`
  - `audio/uploads/*`
  - `transcribe/output/*`
  - `evidence/public/*` (`s3:PutObject` only)
- During live verification, confirm Transcribe batch jobs can write transcripts to `transcribe/output/*` under the caller's IAM role.
- **API Constraint Reminder:** Never combine Transcribe `IdentifyMultipleLanguages: true` with `ModelSettings.LanguageModelName` (Custom LM — rejected by AWS API) or `ContentRedaction` (batch PII redaction only redacts `en-US` and `es-US`, not `hi-IN`/`en-IN`). CivicLens enforces this guardrail in `src/lib/aws/health-probe-core.ts` and handles PII stripping in the application DTO layer.

---

## 3. Sandbox Provisioning (`ampx sandbox`)

> Phase 2 uses **`ampx sandbox`** for backend development (`D-07`). Do **not** connect Amplify Hosting Git CI/CD until Phase 10.

### 3.1 Dev Idle Mode (Default — Cost-Saving Auto-Pause)

Provisions Aurora Serverless v2 with `AURORA_MIN_ACU=0`, `serverlessV2AutoPauseDuration` of `300s`, `natGateways: 0` (zero NAT gateway cost), `DESTROY` removal policy, and `deletionProtection: false`:

```bash
export AWS_REGION=ap-south-1
export CIVIC_DEPLOY_STAGE=sandbox
export AURORA_MIN_ACU=0
export ALLOWED_CORS_ORIGINS=http://localhost:3000

npx ampx sandbox
```

### 3.2 Live Demo Pre-Warm Checklist (`D-02`)

Before any judge demo or recorded walkthrough, **raise the floor to `0.5` ACU** so Aurora omits auto-pause and avoids 15–30 second cold wake-up hangs:

- [ ] Set `AURORA_MIN_ACU=0.5` and re-deploy the sandbox/stack (`npx ampx sandbox`).
- [ ] Run `npm run verify:db-extensions` and `npm run smoke:aws` at least 15 minutes before the demo.
- [ ] Confirm `GET /api/health?probe=live` returns `200` with `auroraDataApi.ok: true`.
- [ ] After the demo, return `AURORA_MIN_ACU=0` (or tear down the sandbox) to avoid ongoing ACU billing.

### 3.3 Production Protection Summary (`D-05`)

When deploying with `CIVIC_DEPLOY_STAGE=prod`:

- `amplify/custom/aurora.ts` sets `removalPolicy: RemovalPolicy.SNAPSHOT` and `deletionProtection: true`.
- `amplify/backend.ts` requires `ALLOWED_CORS_ORIGINS` to be explicitly set and **rejects wildcard `*` origins** (overriding Amplify Storage's default `*` rule directly on `cfnBucket.corsConfiguration`).

### 3.4 Clean Teardown

Only valid in `dev` / `sandbox` stages (`DESTROY` policy, `deletionProtection: false`):

```bash
npx ampx sandbox delete
```

---

## 4. Amplify Hosting Compute Role & Secret Boundaries (Phase 10 Wiring)

### 4.1 Compute Role Location & Scoped Mode

The Amplify Hosting SSR **Compute Role** is attached out-of-band and cannot be set from `amplify/backend.ts`:

1. Open **Amplify Console → App settings → IAM roles → Compute role**.
2. Create/attach a dedicated SSR execution role using Amplify's **Scoped permission mode** (runtime credentials are limited to the intersection of the role's policies and the linked Amplify backend resources).
3. Grant only the minimum required actions:
   - **S3 (`civiclensEvidence`):** `s3:GetObject`, `s3:PutObject` (`s3:GetObject` also authorizes `HeadObject`) scoped to `evidence/raw/*`, `audio/uploads/*`, `transcribe/output/*`, and `s3:GetObject` / `s3:PutObject` on `evidence/public/*` (never `s3:*` on `*`).
   - **Aurora Data API & Secrets Manager:** `rds-data:ExecuteStatement`, `rds-data:BatchExecuteStatement`, `rds-data:BeginTransaction`, `rds-data:CommitTransaction`, `rds-data:RollbackTransaction` on the specific cluster ARN + `secretsmanager:GetSecretValue` on the specific generated DB secret ARN.
   - **Transcribe (Batch):** `transcribe:StartTranscriptionJob`, `transcribe:GetTranscriptionJob`, `transcribe:ListTranscriptionJobs`.
   - **Bedrock Runtime:** `bedrock:InvokeModel` (authorizes both `ConverseCommand` and `InvokeModelCommand`) scoped to `arn:aws:bedrock:*::foundation-model/{amazon.nova-lite-v1:0,cohere.embed-multilingual-v3,amazon.titan-embed-text-v2:0}` and `arn:aws:bedrock:<BEDROCK_REGION>:<ACCOUNT_ID>:inference-profile/*`.

### 4.2 Secret Storage Matrix

| Category | Variables | Where Allowed |
|---|---|---|
| **Safe `.env.production` allowlist** (`amplify.yml`) | `DATA_SOURCE`, `AI_MODE`, `STORAGE_MODE`, `AUTH_MODE`, `ALLOW_DEMO_FALLBACK`, `AWS_REGION`, `BEDROCK_REGION`, `BEDROCK_VISION_MODEL_ID`, `BEDROCK_EMBED_MODEL_ID`, `AURORA_DATABASE_NAME`, `AURORA_MIN_ACU`, `EVIDENCE_BUCKET_NAME`, `ALLOWED_CORS_ORIGINS` | Amplify Hosting environment variables piped explicitly into `.env.production` by `amplify.yml` |
| **Sensitive runtime values** | `HEALTH_PROBE_TOKEN`, `AURORA_SECRET_ARN`, `AURORA_CLUSTER_ARN`, database credentials | **AWS Secrets Manager** (or runtime secret injection / Amplify Gen 2 `secret()` for Lambda functions); **never** written to `.env.production` by `amplify.yml` |
| **Strictly forbidden** | `NEXT_PUBLIC_*` secrets/tokens/keys, bulk `env` dumps into `.env.production`, plaintext secrets in Lambda `environment` maps or committed files | **Never allowed anywhere** |

### 4.3 Amplify Hosting SSR Runtime Limits

- **Max SSR request timeout:** `30s` (keep `/api/health?probe=live` concurrent; offload audio/AI orchestration to `ai-pipeline` Lambda).
- **Max request/response payload:** `6 MB` (upload photos/audio directly to S3 via short-lived presigned PUT URLs, never through Next.js API routes).
- **Max SSR bundle size:** `~220 MB` (never bundle FFmpeg, Playwright, or canvas binaries in Next.js server routes).

---

## 5. Live Verification Commands (Post-Sandbox)

Export the non-secret identifiers and secret ARNs printed in `ampx sandbox` CloudFormation outputs (do **not** commit these values or write them into `.env.example`):

```bash
export AWS_REGION=ap-south-1
export BEDROCK_REGION=ap-south-1
export AURORA_CLUSTER_ARN="<cluster-arn-from-sandbox-output>"
export AURORA_SECRET_ARN="<secret-arn-from-sandbox-output>"
export AURORA_DATABASE_NAME=civiclens
export EVIDENCE_BUCKET_NAME="<bucket-name-from-sandbox-output>"
export HEALTH_PROBE_TOKEN="<strong-random-token-from-secrets-manager>"
```

### 5.1 Bootstrap & Verify Aurora Extensions (`INFRA-03`, `D-06`)

Executes idempotent `CREATE EXTENSION IF NOT EXISTS` statements for `pgcrypto`, `postgis`, and `vector` over the **RDS Data API** (zero VPC, bastion host, or TCP tunnel required) and asserts **`pgvector >= 0.8.0`**:

```bash
npm run verify:db-extensions
```

Expected output ends with:
```text
PASS: All required extensions verified (pgvector >= 0.8.0).
```

### 5.2 Run AWS CLI Smoke Check (`INFRA-04`, `D-10`)

Exercises S3 presigned URL signing, read-only Transcribe `ListTranscriptionJobs`, Bedrock `ConverseCommand` ("ping"), Bedrock `InvokeModelCommand` (asserts 1024-dim embedding), and Aurora Data API `SELECT 1`:

```bash
# Default non-mutating smoke check
npm run smoke:aws

# Include live S3 presigned PUT -> HEAD -> DELETE cleanup roundtrip
npm run smoke:aws -- --roundtrip
```

Expected output ends with:
```text
PASS: All AWS live smoke checks succeeded.
```

### 5.3 Verify `/api/health` Over HTTP (`INFRA-04`, `D-09`)

Set `APP_URL` to your running Next.js server (e.g. `http://127.0.0.1:3000` or the Phase 10 Amplify Hosting domain):

```bash
export APP_URL="http://127.0.0.1:3000"

# 1. Public minimal status: expect HTTP 200 and EXACTLY 6 keys
#    (status, dataSource, aiMode, storageMode, authMode, isDemoMode)
curl -i "${APP_URL}/api/health"

# 2. Unauthorized live probe: expect HTTP 401 (or 503 if HEALTH_PROBE_TOKEN is unset)
curl -i -H "x-health-token: invalid-token" "${APP_URL}/api/health?probe=live"

# 3. Authorized live probe: expect HTTP 200 (or 503 degraded if a check fails)
curl -i -H "x-health-token: ${HEALTH_PROBE_TOKEN}" "${APP_URL}/api/health?probe=live"
```

---

## 6. Quick Troubleshooting

| Symptom | Likely Cause | Action |
|---|---|---|
| `verify:db-extensions` reports `vector < 0.8.0` | Live Aurora minor version in `ap-south-1` predates `pgvector 0.8.0` | Upgrade cluster engine to PG `16.8+` or `17.x` and re-run `npm run verify:db-extensions` |
| `bedrockConverse` / `bedrockEmbedding` returns `AccessDeniedException` | Model access not enabled in `ap-south-1` or IAM missing inference-profile ARN | Enable model access in Bedrock Console or set `BEDROCK_REGION` to a supported region |
| `bedrockEmbedding` fails dimension check | Wrong model ID or non-1024-dim model | Confirm `BEDROCK_EMBED_MODEL_ID` is `cohere.embed-multilingual-v3` or `amazon.titan-embed-text-v2:0` |
| `auroraDataApi` times out on first request | Cluster auto-paused with `AURORA_MIN_ACU=0` | Retry once after 20–30s; set `AURORA_MIN_ACU=0.5` ahead of live demos (`D-02`) |
| `GET /api/health?probe=live` returns `503 ProbeTokenUnconfigured` | `HEALTH_PROBE_TOKEN` unset or whitespace-only | Inject a strong secret token in runtime env / Secrets Manager and restart |
| `GET /api/health?probe=live` returns `401 Unauthorized` | Missing or mismatched `x-health-token` header | Pass exact header matching `HEALTH_PROBE_TOKEN` |
