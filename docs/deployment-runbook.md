# CivicLens Production Deployment Runbook (`ap-south-1`)

> **Scope:** Step-by-step operator guide for deploying CivicLens to **AWS Amplify Hosting (SSR)** + **Aurora PostgreSQL Serverless v2** in **`ap-south-1` (Mumbai)**. For initial Phase 2 `ampx sandbox` bootstrap, VPC-less Data API setup, and troubleshooting, cross-reference [`docs/runbooks/aws-deployment.md`](runbooks/aws-deployment.md).
>
> **Safety:** Never commit secrets, ARNs, `SESSION_SECRET`, `HEALTH_PROBE_TOKEN`, or AWS keys into Git, `amplify.yml`, or `NEXT_PUBLIC_*` environment variables. No live AWS commands are executed from automated repository checks.

---

## 1. Pre-Flight AWS & Bedrock Model Access

1. Confirm AWS CLI identity and region (`ap-south-1` Mumbai keeps S3, Transcribe, Cognito, Lambda, and Aurora co-located):
   ```bash
   export AWS_REGION=ap-south-1
   aws sts get-caller-identity
   ```
2. Verify **Amazon Bedrock** model access in `ap-south-1` (or your override `BEDROCK_REGION`):
   - **Vision / Structured extraction:** `amazon.nova-lite-v1:0`
   - **Primary multilingual embeddings (`1024`-dim):** `cohere.embed-multilingual-v3`
   - **Fallback embeddings (`1024`-dim):** `amazon.titan-embed-text-v2:0`
3. Verify available Aurora PostgreSQL `16.8+` or `17.x` minor version supporting RDS Data API and `pgvector >= 0.8.0` (see Section 2.1 of [`docs/runbooks/aws-deployment.md`](runbooks/aws-deployment.md)).
4. Set an AWS Budgets billing alert (recommended: `$5` warning / `$10` threshold) before provisioning.

---

## 2. Deploy Backend & Amplify Hosting CI/CD (`ampx pipeline-deploy`)

[`amplify.yml`](../amplify.yml) pins **Node 24** (`nvm install 24 && nvm use 24`), runs deterministic **`npm ci --cache .npm --prefer-offline`**, writes only the **19 allowlisted non-secret keys** into `.env.production`, and runs `npm run build`.

In Amplify Hosting CI/CD, execute the Gen 2 pipeline deploy command:

```bash
npx ampx pipeline-deploy --branch "$AWS_BRANCH" --app-id "$AWS_APP_ID"
```

After the first deploy finishes, record the CloudFormation outputs locally in your shell (never commit them):
- `AURORA_CLUSTER_ARN`
- `AURORA_SECRET_ARN`
- `EVIDENCE_BUCKET_NAME`
- `AI_PIPELINE_FUNCTION_NAME` (default: `civiclens-ai-pipeline`)
- `NEXT_PUBLIC_COGNITO_USER_POOL_ID`, `NEXT_PUBLIC_COGNITO_CLIENT_ID`, `NEXT_PUBLIC_COGNITO_REGION`

---

## 3. Aurora Serverless v2 Configuration (`0.5 ACU` Demo Floor)

- **Active Demo Window:** Set **`AURORA_MIN_ACU=0.5`** on the Aurora Serverless v2 cluster (with **RDS Data API** enabled). Keeping a `0.5 ACU` floor disables auto-pause so judges never hit a 15–30 second cold wake-up hang.
- **Idle / Dev Mode:** Outside live demos, return `AURORA_MIN_ACU=0` (`300s` auto-pause) to eliminate idle compute billing.

---

## 4. Database Extensions, Migrations & Clean Seed Hygiene

Export the target DB identifiers in your operator shell and run over HTTPS/IAM RDS Data API (zero bastion/VPC needed):

```bash
export AWS_REGION=ap-south-1
export AURORA_CLUSTER_ARN="<cluster-arn-from-stack-output>"
export AURORA_SECRET_ARN="<secret-arn-from-stack-output>"
export AURORA_DATABASE_NAME=civiclens

# 1. Enable & verify pgcrypto, postgis, and pgvector >= 0.8.0
npm run verify:db-extensions

# 2. Apply Drizzle PostgreSQL migrations
npm run db:migrate

# 3. Reset & populate repeatable Delhi NCR demo state (22 issues / 54 reports)
npm run seed:reset
```

---

## 5. Amplify Hosting Environment Variables & Secrets

Configure these **non-secret** values in **Amplify Console → App settings → Environment variables** (matching the 19-key allowlist in [`amplify.yml`](../amplify.yml)):

```dotenv
DATA_SOURCE=postgres
AI_MODE=bedrock
STORAGE_MODE=s3
AUTH_MODE=cognito
ALLOW_DEMO_FALLBACK=false

AWS_REGION=ap-south-1
BEDROCK_REGION=ap-south-1
BEDROCK_VISION_MODEL_ID=amazon.nova-lite-v1:0
BEDROCK_EMBED_MODEL_ID=cohere.embed-multilingual-v3
AI_PIPELINE_FUNCTION_NAME=civiclens-ai-pipeline
BEDROCK_STRICT_TOOLS=true

AURORA_DATABASE_NAME=civiclens
AURORA_MIN_ACU=0.5
EVIDENCE_BUCKET_NAME=<bucket-name>
ALLOWED_CORS_ORIGINS=https://<your-amplify-domain>

NEXT_PUBLIC_MAP_STYLE_URL=https://tiles.openfreemap.org/styles/positron
NEXT_PUBLIC_COGNITO_USER_POOL_ID=<user-pool-id>
NEXT_PUBLIC_COGNITO_CLIENT_ID=<app-client-id>
NEXT_PUBLIC_COGNITO_REGION=ap-south-1
```

> **Fail-closed guard:** **`ALLOW_DEMO_FALLBACK=false`** is mandatory in production so Next.js refuses to fall back to mock/local adapters if any live AWS variable is missing.

### Sensitive Values (AWS Secrets Manager / Runtime Injection Only)
Store these **outside** `amplify.yml`, `.env.production`, and `NEXT_PUBLIC_*`:
- `AURORA_SECRET_ARN` and `AURORA_CLUSTER_ARN`
- `HEALTH_PROBE_TOKEN` (high-entropy random token for `GET /api/health?probe=live`)
- `SESSION_SECRET` (only required if ever running `AUTH_MODE=local`; not needed when `AUTH_MODE=cognito`)

---

## 6. Hosting Compute Role (Least-Privilege IAM)

Attach a dedicated **Scoped Compute Role** in **Amplify Console → App settings → IAM roles → Compute role** (cannot be assigned inside `amplify/backend.ts`):

- **Lambda Invoke:** Grant **`lambda:InvokeFunction`** scoped specifically to the **`civiclens-ai-pipeline`** function ARN (`AI_PIPELINE_FUNCTION_NAME`).
- **Data API / Secrets / S3 / Bedrock / Transcribe:** Follow the exact scoped ARN policy matrix in Section 4.1 of [`docs/runbooks/aws-deployment.md`](runbooks/aws-deployment.md) (never grant `*` actions on `*` resources).

---

## 7. Live Post-Deploy Verification

1. **Public minimal health endpoint** (expect HTTP `200`, exactly 6 keys, `isDemoMode: false`):
   ```bash
   curl -i "https://<your-amplify-domain>/api/health"
   ```
2. **Token-gated live AWS probe** (pass `HEALTH_PROBE_TOKEN` via runtime env/header, never hardcoded):
   ```bash
   curl -i -H "x-health-token: ${HEALTH_PROBE_TOKEN}" \
     "https://<your-amplify-domain>/api/health?probe=live"
   ```
   Confirm `auroraDataApi.ok`, `bedrockConverse.ok`, `bedrockEmbedding.ok`, `s3.ok`, and `transcribe.ok` are all `true`.
3. **CLI AWS smoke test** (add `-- --roundtrip` to validate presigned PUT → HEAD → DELETE cleanup):
   ```bash
   npm run smoke:aws
   ```
4. **Cognito Group Assignment:** Ensure test users are assigned to lowercase plural Cognito groups: `residents`, `moderators`, or `analysts`. Confirm a `residents` user receives `403` on `/api/moderator/**` and a `moderators` user can open `/moderator`.
5. **Re-run clean demo state** immediately before judging if test reports were submitted:
   ```bash
   npm run seed:reset
   ```

---

## 8. Post-Demo Teardown & Cost Guardrails

- [ ] **Scale Aurora back down:** Set `AURORA_MIN_ACU=0` (`300s` auto-pause) immediately after demos, or delete the stack/sandbox if finished (`npx ampx sandbox delete` for sandbox stages; remove production deletion protection only when intentionally retiring).
- [ ] **Purge temporary S3 uploads:** Delete test objects under `evidence/raw/health-probe/`, `audio/uploads/`, and `transcribe/output/` beyond retained demo assets.
- [ ] **Verify billing & budgets:** Check AWS Cost Explorer / Budgets alerts (`ap-south-1`) to confirm zero unexpected ongoing compute charges.
- [ ] **Rotate / revoke temporary tokens:** Rotate `HEALTH_PROBE_TOKEN` if shared during evaluation.
