# Phase 2: AWS Amplify Infrastructure — Research

**Researched:** 2026-12-24
**Domain:** AWS Amplify Gen 2 (Cognito, S3, Node 22 Lambdas, SSR Hosting), Aurora PostgreSQL Serverless v2 + RDS Data API (`postgis` + `pgvector >= 0.8.0`), Amazon Bedrock & Amazon Transcribe contracts (`ap-south-1`), and offline CDK synth/unit assertions
**Requirements Covered:** `INFRA-01`, `INFRA-02`, `INFRA-03`, `INFRA-04`
**Confidence:** HIGH (live npm metadata, peerDependencies, lifecycle scripts, and local CLI baseline verified directly; CDK v2 `DatabaseCluster` APIs, Amplify Gen 2 APIs, and Transcribe/Bedrock payload shapes verified via official AWS docs; live `ap-south-1` Aurora minor version & Bedrock model access flagged for post-credential verification)

> **Local Environment Baseline (verified 2026-12-24):**
> Node `v26.8.2` · npm `12.2.3` · `aws` CLI: **NOT_INSTALLED** · `docker`: `/Users/akarsh/.docker/bin/docker` (available if optional local PostGIS+pgvector testing is needed later, though Phase 2 requires zero Docker).

---

## User Constraints

*(Copied verbatim from `.planning/phases/02-aws-amplify-infrastructure/02-CONTEXT.md`)*

### Locked Decisions

- **D-01:** Because `aws` CLI is not installed on this machine yet, Phase 2 **authors and locally synthesizes/validates everything now** (Amplify Gen 2 backend TypeScript, CDK construct assertions/synth, `amplify.yml`, `/api/health`, idempotent DB verification script, and CLI smoke script) and keeps live `ap-south-1` deployment as a **clearly gated runbook/verification step** executed once AWS CLI and account credentials are configured.
- **D-02:** Aurora PostgreSQL Serverless v2 minimum capacity is **parameterized via `AURORA_MIN_ACU`** (`0` auto-pause in idle dev, `0.5` ACU floor for live demos) so hackathon dev stays inexpensive while demos avoid 15–30s auto-pause wake-up hangs.
- **D-03:** Default AWS region is **`ap-south-1` (Mumbai)** across Cognito, S3, Transcribe, Aurora, and Lambdas (keeping S3 + Transcribe strictly co-located), with an **env-configurable `BEDROCK_REGION`** allowing cross-region inference profile fallback if a target Bedrock model is unavailable in Mumbai.
- **D-04:** Provision Aurora PostgreSQL Serverless v2 **via a custom CDK construct inside `amplify/backend.ts`** (single code-first stack covering Aurora PG v2, RDS Data API enabled, Secrets Manager master credentials, and least-privilege IAM grants to functions).
- **D-05:** Apply an **environment-aware CloudFormation removal/deletion policy**: `DESTROY` in sandbox/dev for clean teardown, and `SNAPSHOT` + `deletionProtection: true` in production.
- **D-06:** Verify and bootstrap `postgis` and `pgvector` (asserting `pgvector >= 0.8.0`) through an **idempotent `scripts/verify-db-extensions.ts` script executed over the RDS Data API** (zero VPC or bastion host required).
- **D-07:** Author **`amplify.yml`** (pinning Node 24, `npm ci`, targeted `.env.production` piping without secrets in plain env maps) and the **Amplify Hosting Compute Role / secret boundary runbook** now; use `ampx sandbox` for development and **defer connecting Amplify Hosting Git CI/CD to Phase 10** so premature builds don't fail before Phases 3–9 ship.
- **D-08:** Organize Node 22 `defineFunction` Lambdas cleanly into **two least-privilege stubs**: `ai-pipeline` (for Phase 6 async media/AI orchestration) and `health-probe` (for Phase 2 live AWS smoke checks).
- **D-09:** `GET /api/health` returns a **public minimal adapter-mode status** (`status`, `dataSource`, `aiMode`, `storageMode`, `authMode`, `isDemoMode` — zero ARNs, bucket names, secrets, or AWS regions). Passing `?probe=live` executes live AWS checks **only when authorized by a constant-time verified `x-health-token` header matching `HEALTH_PROBE_TOKEN`** (returns `401`/`403` when missing/invalid, never burns Bedrock credits publicly).
- **D-10:** The token-gated Bedrock live smoke check executes a **tiny 1-call `ConverseCommand` ("ping") plus a tiny 1-string `InvokeModelCommand` embedding check verifying `1024`-dim output** (confirming real runtime model/inference profile access, not just control-plane metadata).

### Claude's Discretion

- Exact TypeScript file layout under `amplify/` (`backend.ts`, `auth/resource.ts`, `storage/resource.ts`, `data/` or `custom/aurora.ts`, `functions/ai-pipeline/`, `functions/health-probe/`).
- Exact CDK constructs, VPC/subnet configuration required by Aurora Serverless v2 RDS Data API, IAM policy action lists, and unit test framework assertions (`aws-cdk-lib/assertions` or Vitest mocks) for local synth verification without live AWS credentials.
- Exact S3 CORS allowed methods/headers/origins parameterized for local dev + Amplify Hosting domain.
- Exact CLI smoke script naming (`scripts/smoke-aws.ts` / `npm run smoke:aws`) reusing the same probe logic as `/api/health?probe=live`.

### Deferred Ideas

None — discussion stayed within phase scope.

---

## Project Constraints (from GEMINI.md)

- **Stack pins:** Next.js `16.5.3` App Router, React `19.3.1`, TypeScript `^5.9.3` (do **NOT** bump to TS `7.x`), ESLint `9.39.5` (do **NOT** bump to ESLint `10.x`), `@types/node@^22.20.8` (aligned to Lambda runtime; avoids Node 26-only APIs).
- **Architecture:** Hybrid Amplify Gen 2 (Auth, Storage, Functions, Hosting) + Aurora PostgreSQL Serverless v2 (RDS Data API) — keep UI components completely decoupled from `@aws-sdk/*` imports.
- **Demo resilience:** Phase 1 `npm run typecheck && npm run lint && npm test && npm run build` MUST remain green with zero AWS credentials configured and zero live `amplify_outputs.json` required.
- **Hosting limits:** Amplify Hosting SSR enforces **30s timeout**, **6 MB payload limit**, and **~220 MB SSR bundle limit**; media uploads go directly to S3 via presigned PUT URLs, and async AI processing belongs in `defineFunction` Lambdas.
- **Lockfile discipline:** Commit `package-lock.json` and build with `npm ci` (never `npm install`) in `amplify.yml`.
- **Fail-closed production:** Preserve `ALLOW_DEMO_FALLBACK` fail-closed guard in `src/lib/env.ts`; never store secrets in `NEXT_PUBLIC_*` or plaintext `environment` maps.

---

## Architectural Responsibility Map

| Artifact / Module | Responsibility | Phase 2 Requirement(s) |
|---|---|---|
| `amplify/backend.ts` | Composes `auth`, `storage`, `aiPipeline`, `healthProbe`, custom Aurora Serverless v2 stack (`createAuroraStack`), S3 CORS escape hatch, and least-privilege IAM grants | `INFRA-01`, `INFRA-03` |
| `amplify/auth/resource.ts` | `defineAuth` email login + Cognito groups `['residents', 'moderators', 'analysts']` | `INFRA-01` |
| `amplify/storage/resource.ts` | `defineStorage` separating `evidence/raw/{entity_id}/*`, `evidence/public/*`, `audio/uploads/{entity_id}/*`, and `transcribe/output/*` | `INFRA-01` |
| `amplify/custom/aurora.ts` | Reusable pure-CDK construct/stack (`AuroraServerlessConstruct` + `createAuroraStack`) with isolated VPC (`natGateways: 0`), `DatabaseCluster` (`enableDataApi: true`), `AURORA_MIN_ACU` + `serverlessV2AutoPauseDuration`, env-aware `removalPolicy`/`deletionProtection`, and `grantDataApiAccess` helper | `INFRA-03` |
| `amplify/functions/ai-pipeline/{resource,handler}.ts` | Node 22 `defineFunction` stub (timeout 60–120s) for Phase 6 async Transcribe/Bedrock orchestration | `INFRA-01` |
| `amplify/functions/health-probe/{resource,handler}.ts` | Node 22 `defineFunction` stub (timeout 30s) executing live AWS probe checks (reusing shared pure probe module or SDK clients) | `INFRA-01`, `INFRA-04` |
| `amplify/tsconfig.json` + root `tsconfig.json` + `eslint.config.mjs` | Isolates CDK/Lambda compilation (`$amplify/*`) from Next.js 16 build & ESLint while allowing `npm run typecheck:amplify` | `INFRA-01`, `INFRA-02` |
| `amplify.yml` | Amplify Hosting SSR build spec (Node 24, `npm ci`, targeted `.env.production` piping, `.next` artifacts & cache) | `INFRA-02` |
| `docs/runbooks/aws-deployment.md` (or `.planning/...`) | Step-by-step gated `ap-south-1` runbook: AWS CLI install, `ampx sandbox`, Aurora minor version & `pgvector >= 0.8.0` check, Bedrock model access, Amplify Hosting Compute Role (Scoped mode), secret boundaries, and smoke test execution | `INFRA-01`, `INFRA-02`, `INFRA-03`, `INFRA-04` |
| `src/lib/env.ts` (extended) | Adds optional server-only AWS env vars (`AWS_REGION`, `BEDROCK_REGION`, `AURORA_CLUSTER_ARN`, `AURORA_SECRET_ARN`, `AURORA_DATABASE_NAME`, `AURORA_MIN_ACU`, `EVIDENCE_BUCKET_NAME`, `BEDROCK_VISION_MODEL_ID`, `BEDROCK_EMBED_MODEL_ID`, `HEALTH_PROBE_TOKEN`, `ALLOWED_CORS_ORIGINS`) without breaking Phase 1 `local` defaults | `INFRA-02`, `INFRA-03`, `INFRA-04` |
| `src/lib/aws/health-probe.ts` | Shared pure probe runner (injectable AWS SDK clients for unit tests): S3 presign PUT sanity check, Transcribe `ListTranscriptionJobsCommand` read-only check, Bedrock `ConverseCommand` ("ping") + `InvokeModelCommand` (`1024`-dim check), Aurora Data API `SELECT 1` / extension probe | `INFRA-04` |
| `src/app/api/health/route.ts` | Public minimal adapter-mode JSON (`getActiveAdapterModes()` only); `?probe=live` gated by `crypto.timingSafeEqual` on `x-health-token` vs `HEALTH_PROBE_TOKEN` (fails closed when unset) | `INFRA-04` |
| `scripts/verify-db-extensions.ts` | Idempotent RDS Data API script enabling `pgcrypto`, `postgis`, `vector`, querying `pg_available_extensions`, and asserting `pgvector >= 0.8.0` (exports pure SQL + semver parser helpers for Vitest) | `INFRA-03` |
| `scripts/smoke-aws.ts` | CLI smoke runner (`npm run smoke:aws`) calling the shared `runAwsLiveProbes()` helper and printing non-secret pass/fail summary (non-zero exit on failure) | `INFRA-04` |

---

## Standard Stack — Live npm Verification (2026-12-24)

All versions checked read-only via `npm view <pkg> version peerDependencies engines scripts.postinstall scripts.install scripts.preinstall --json` (no packages installed).

| Package | Exact Version | Dep Type | Peer Dependencies | Engines | Lifecycle Scripts |
|---|---|---|---|---|---|
| `@aws-amplify/backend` | `1.25.1` | devDependency | `aws-cdk-lib: ^2.257.0`, `constructs: ^10.6.0` | *(none)* | none |
| `@aws-amplify/backend-cli` | `1.10.1` | devDependency | `aws-cdk-lib: ^2.257.0`, `@aws-sdk/types: ^3.734.0` | `^18.19.0 \|\| ^20.6.0 \|\| >=22` | none |
| `aws-cdk-lib` | `2.279.0` | devDependency | `constructs: ^10.5.0` | `>= 20.0.0` | none |
| `constructs` | `10.8.1` | devDependency | *(none)* | *(none)* | none |
| `aws-amplify` | `6.22.3` | dependency | *(none)* | *(none)* | none |
| `@aws-amplify/adapter-nextjs` | `1.8.2` | dependency | `next: >=13.5.0 <17.0.0`, `aws-amplify: ^6.21.0` | *(none)* | none |
| `@aws-sdk/client-s3` | `3.1197.0` | dependency | *(none)* | `>=20.0.0` | none |
| `@aws-sdk/s3-request-presigner` | `3.1197.0` | dependency | *(none)* | `>=20.0.0` | none |
| `@aws-sdk/client-transcribe` | `3.1197.0` | dependency | *(none)* | `>=20.0.0` | none |
| `@aws-sdk/client-bedrock-runtime` | `3.1197.0` | dependency | *(none)* | `>=20.0.0` | none |
| `@aws-sdk/client-rds-data` | `3.1197.0` | dependency | *(none)* | `>=20.0.0` | none |
| `tsx` | `4.23.16` | devDependency | *(none)* | `>=18.0.0` | none |
| `esbuild` | `0.28.2` | transitive / optional dev | *(none)* | `>=18` | `postinstall: "node install.js"` *(standard binary fetcher)* |

**Compatibility check against pinned workspace (`package.json`):**
- `typescript@5.9.3`: compatible with `aws-cdk-lib@2.279.0`, `@aws-amplify/backend@1.25.1`, `@aws-sdk/*@3.1197.0`, and `eslint-config-next@16.5.3` (`<6.1.0`). **Keep pinned.**
- `@types/node@22.20.8`: satisfies Node 22 Lambda target and `>=20.0.0` SDK engines. **Keep pinned.**
- `eslint@9.39.5`: satisfies `eslint-config-next@16.5.3` (`>=9.0.0`). **Keep pinned.**
- `next@16.5.3`: satisfies `@aws-amplify/adapter-nextjs@1.8.2` (`>=13.5.0 <17.0.0`).
- **About `esbuild` & local CDK synth without Docker:** `esbuild` is pulled transitively by `tsx` and `@aws-amplify/backend-cli` (for bundling `defineFunction` handlers locally during `ampx sandbox` / `cdk synth` without Docker). You do **not** need Docker to run `Template.fromStack` unit assertions against our custom `AuroraServerlessConstruct` or `amplify/` stack helpers. Note that **only** the `esbuild` binary fetch runs `scripts.postinstall: "node install.js"`.
- **Phase 2 install scope:** Install `@aws-amplify/backend`, `@aws-amplify/backend-cli`, `aws-cdk-lib`, `constructs`, `tsx` as devDependencies, and `@aws-sdk/client-s3`, `@aws-sdk/s3-request-presigner`, `@aws-sdk/client-transcribe`, `@aws-sdk/client-bedrock-runtime`, `@aws-sdk/client-rds-data` as dependencies (`aws-amplify` & `@aws-amplify/adapter-nextjs` can be installed now or in Phase 3 when Cognito SSR auth wires up — installing only what Phase 2 imports keeps Phase 2 minimal and clean).

---

## Core Technical Findings

### 1. Amplify Gen 2 Backend APIs (`@aws-amplify/backend@1.25.1`)

#### A. Auth (`amplify/auth/resource.ts`)
```ts
import { defineAuth } from '@aws-amplify/backend';

export const auth = defineAuth({
  loginWith: { email: true },
  groups: ['residents', 'moderators', 'analysts'],
  userAttributes: {
    fullname: { required: false, mutable: true },
    preferredUsername: { required: false, mutable: true },
  },
});
```
- Groups are **lowercase plural** (`residents`, `moderators`, `analysts`), matching `REQUIREMENTS.md` (`INFRA-01`, `AUTH-01`).

#### B. Storage (`amplify/storage/resource.ts`) + S3 Escape Hatch
```ts
import { defineStorage } from '@aws-amplify/backend';

export const storage = defineStorage({
  name: 'civiclensEvidence',
  access: (allow) => ({
    'evidence/raw/{entity_id}/*': [
      allow.entity('identity').to(['read', 'write', 'delete']),
      allow.groups(['moderators', 'analysts']).to(['read']),
    ],
    'evidence/public/*': [
      allow.guest.to(['read']),
      allow.authenticated.to(['read']),
      allow.groups(['moderators']).to(['read', 'write', 'delete']),
    ],
    'audio/uploads/{entity_id}/*': [
      allow.entity('identity').to(['read', 'write']),
      allow.groups(['moderators']).to(['read']),
    ],
    'transcribe/output/*': [
      allow.groups(['moderators']).to(['read']),
    ],
  }),
});
```
- **Bucket escape hatch for CORS & IAM grants in `amplify/backend.ts`:**
  - L2 construct: `backend.storage.resources.bucket` (`addCorsRule(...)`, `grantReadWrite(...)`, `bucketArn`).
  - L1 escape hatch (if needed for lifecycle rules like expiring unlinked pending uploads): `backend.storage.resources.cfnResources.cfnBucket`.
  - **CORS parameterization:** Parse `ALLOWED_CORS_ORIGINS` (comma-separated, defaulting to `['http://localhost:3000']` in dev — **avoid `['*']` in production**). Allow `[s3.HttpMethods.GET, s3.HttpMethods.PUT, s3.HttpMethods.HEAD]`, `allowedHeaders: ['Content-Type', 'x-amz-*']` (or explicit headers), `exposedHeaders: ['ETag']`, `maxAge: 3000`.
  - **Transcribe `OutputBucketName` note:** In `amplify/backend.ts`, grant the `ai-pipeline` Lambda read/write on `evidence/raw/*`, `audio/uploads/*`, and `transcribe/output/*`, plus `s3:GetObject` on `audio/uploads/*` and `s3:PutObject` on `transcribe/output/*` (Transcribe batch runs under the caller's IAM identity when using the default AWS-managed output or caller-authorized bucket; verify exact live bucket policy behavior during the `ap-south-1` runbook smoke check).

#### C. Functions (`defineFunction`)
- Verified official API: `runtime` accepts a **numeric Node.js major version** (`runtime: 22` — valid values include `20`, `22`).
- Default `timeoutSeconds` is **3 seconds** — **must** set explicitly! Use:
  - `ai-pipeline`: `runtime: 22`, `timeoutSeconds: 120`, `memoryMB: 512`, `entry: './handler.ts'`
  - `health-probe`: `runtime: 22`, `timeoutSeconds: 30`, `memoryMB: 256`, `entry: './handler.ts'`
- Extend Lambda IAM roles in `amplify/backend.ts` via `backend.<fn>.resources.lambda.role?.addToRolePolicy(new iam.PolicyStatement(...))` (never put credentials or secrets in plaintext `environment`; use `secret('KEY_NAME')` for any sensitive value in Gen 2 functions).
- Also grant Bedrock IAM actions on **both** foundation model ARNs and cross-region inference profile ARNs (per Pitfall 5):
  - `arn:aws:bedrock:*::foundation-model/*` (or scoped to `amazon.nova-lite-v1:0`, `cohere.embed-multilingual-v3`, `amazon.titan-embed-text-v2:0`)
  - `arn:aws:bedrock:${bedrockRegion}:${accountId}:inference-profile/*`

#### D. TypeScript & ESLint Isolation (`amplify/` vs Next.js 16)
- Root `tsconfig.json`: add `"amplify"` (and `".amplify"`) to `"exclude"` so `tsc --noEmit` and `next build` never compile CDK/Lambda/`$amplify/*` files.
- Dedicated `amplify/tsconfig.json`:
  ```json
  {
    "compilerOptions": {
      "target": "es2022",
      "module": "es2022",
      "moduleResolution": "bundler",
      "resolveJsonModule": true,
      "esModuleInterop": true,
      "forceConsistentCasingInFileNames": true,
      "strict": true,
      "skipLibCheck": true,
      "noEmit": true,
      "paths": {
        "$amplify/*": ["../.amplify/generated/*"]
      }
    },
    "include": ["./**/*.ts"]
  }
  ```
- Optional root `package.json` script: `"typecheck:amplify": "tsc --noEmit -p amplify/tsconfig.json"` (runs cleanly without `amplify_outputs.json` or `.amplify/generated/*` as long as Phase 2 handlers don't import `$amplify/env/*` before sandbox generation — use standard `process.env` reads in Phase 2 stubs or generate `.amplify` during sandbox!).
- `eslint.config.mjs`: add `'.amplify/**'` and `'amplify/**'` to `globalIgnores([...])` (or configure a separate non-Next rule block if linting `amplify/` is desired — adding `'.amplify/**'` is mandatory, and adding `'amplify/**'` prevents `eslint-config-next` React/Next rules from firing on CDK/Lambda files).
- **Important:** Do **NOT** statically `import outputs from '@/amplify_outputs.json'` anywhere in Next.js app code in Phase 2 (it doesn't exist until `ampx sandbox` runs!).

#### E. Local CDK Unit Assertions (`Template.fromStack`) Without AWS Credentials
- Isolate Aurora (and IAM grant helper) inside a pure CDK construct/stack (`amplify/custom/aurora.ts`) that takes explicit props (`environment: 'dev' | 'prod'`, `minAcu: number`, `maxAcu: number`, `autoPauseSeconds?: number`, `databaseName?: string`) and does **NOT** call `Vpc.fromLookup` or depend on live AWS context lookups.
- In Vitest (`tests/infra/aurora-stack.test.ts`), add **`// @vitest-environment node`** at the top of the file (since root `vitest.config.ts` defaults to `jsdom` for React tests).
- Synthesize cleanly in memory with:
  ```ts
  const app = new cdk.App();
  const stack = createAuroraStack(app, 'TestAuroraStack', {
    env: { account: '111111111111', region: 'ap-south-1' },
    stage: 'dev', // or 'prod'
    minAcu: 0,    // or 0.5
    maxAcu: 2,
  });
  const template = Template.fromStack(stack);
  template.hasResourceProperties('AWS::RDS::DBCluster', {
    EnableHttpEndpoint: true,
    ServerlessV2ScalingConfiguration: { MinCapacity: 0, MaxCapacity: 2, SecondsUntilAutoPause: 300 },
  });
  ```
- **Zero AWS credentials, zero `aws` CLI, zero Docker required.** Note that CloudFormation's synthesized template property IS `SecondsUntilAutoPause`, whereas the **CDK v2 TypeScript prop** on `DatabaseClusterProps` is **`serverlessV2AutoPauseDuration`** (see Section 2 below!).

---

### 2. Aurora PostgreSQL Serverless v2 + RDS Data API (`aws-cdk-lib/aws-rds`)

**Critical CDK v2 API verification (avoid common hallucination!):**
- On `rds.DatabaseClusterProps` in `aws-cdk-lib` v2:
  - **Use `serverlessV2AutoPauseDuration: cdk.Duration.seconds(300)`** (valid range: `300s` / 5 min to `86,400s` / 24 h; default 300s when `serverlessV2MinCapacity: 0`).
  - **Do NOT use `secondsUntilAutoPause`** — that was the deprecated Aurora Serverless **v1** `scaling` prop!
  - Only set `serverlessV2AutoPauseDuration` when `minAcu === 0` (setting auto-pause when `minAcu >= 0.5` is invalid/meaningless for non-pausing demo clusters).
- **VPC requirement (`natGateways: 0`):** `rds.DatabaseCluster` requires a `vpc`. Provision a minimal isolated VPC with **zero NAT gateways** so cost stays **$0/mo** (RDS Data API communicates over AWS HTTPS endpoints, not inside the customer VPC):
  ```ts
  const vpc = new ec2.Vpc(this, 'AuroraVpc', {
    maxAzs: 2,
    natGateways: 0,
    subnetConfiguration: [
      { name: 'aurora-isolated', subnetType: ec2.SubnetType.PRIVATE_ISOLATED },
    ],
  });
  ```
- **Engine version (`pgvector >= 0.8.0` + `postgis`):**
  - AWS docs confirm both `postgis` and `pgvector` are supported on Aurora PostgreSQL **16** and **17**, with `pgvector 0.8.x` introduced in Aurora PG **16.8+ / 15.12+ / 14.17+ / 13.20+** (and current 17.x minor releases).
  - Use `rds.AuroraPostgresEngineVersion.of('16.8', '16', { s3Import: true, s3Export: true })` (or a verified static constant present in `aws-cdk-lib@2.279.0` once installed — check `.d.ts` during implementation!).
  - **Honest live-account flag:** Exact available Aurora PG minor versions and their bundled `pgvector`/`postgis` versions in `ap-south-1` MUST be verified on the live AWS account (`aws rds describe-db-engine-versions --engine aurora-postgresql --region ap-south-1`) before running `ampx sandbox` and verified in-DB via `scripts/verify-db-extensions.ts`.
- **RDS Data API + Secrets Manager + `grantDataApiAccess`:**
  - `enableDataApi: true` enables `EnableHttpEndpoint: true` on `AWS::RDS::DBCluster`.
  - Default `credentials: rds.Credentials.fromGeneratedSecret('civiclens_admin')` automatically provisions an AWS Secrets Manager secret and wires it to `cluster.secret`.
  - `cluster.grantDataApiAccess(grantee)` grants `rds-data:BatchExecuteStatement`, `rds-data:BeginTransaction`, `rds-data:CommitTransaction`, `rds-data:ExecuteStatement`, `rds-data:RollbackTransaction` AND read access to `cluster.secret` automatically.
- **Environment-aware deletion/removal policy (D-05):**
  - `stage === 'prod'`: `removalPolicy: cdk.RemovalPolicy.SNAPSHOT`, `deletionProtection: true`.
  - `stage === 'dev' | 'sandbox'`: `removalPolicy: cdk.RemovalPolicy.DESTROY`, `deletionProtection: false`.
  - Also export `AURORA_MIN_ACU` handling: default `0` (dev auto-pause), support `0.5` (live demo floor — **no** `serverlessV2AutoPauseDuration`), validate in Zod schema (`0` or `0.5..128` in `0.5` increments).

- **RDS Data API Extension Bootstrap (`scripts/verify-db-extensions.ts`):**
  - Execute sequentially via `ExecuteStatementCommand` (`@aws-sdk/client-rds-data`):
    1. `CREATE EXTENSION IF NOT EXISTS pgcrypto;`
    2. `CREATE EXTENSION IF NOT EXISTS postgis;`
    3. `CREATE EXTENSION IF NOT EXISTS vector;`
    4. `SELECT name, default_version, installed_version FROM pg_available_extensions WHERE name IN ('pgcrypto', 'postgis', 'vector') ORDER BY name;`
  - Parse `installed_version` strictly (`semver` comparison helper `isVersionAtLeast(installed, '0.8.0')`) and fail non-zero if `postgis` or `vector` is missing/uninstalled or `vector < 0.8.0`.
  - **Zero VPC, zero bastion host, zero `pg` TCP driver needed.**

---

### 3. Bedrock, Transcribe & Amplify Hosting Contracts (`ap-south-1`)

#### A. Bedrock Runtime Smoke Check (D-10)
Both **`amazon.nova-lite-v1:0`** and **`cohere.embed-multilingual-v3`** are documented as available in `ap-south-1` (Mumbai), with live AWS account model-access enablement still requiring runtime verification.
- **Chat/Vision ping (`ConverseCommand`):**
  - Model ID from `BEDROCK_VISION_MODEL_ID` (default `amazon.nova-lite-v1:0`, region `BEDROCK_REGION` defaulting to `AWS_REGION` / `ap-south-1`).
  - Tiny bounded call: `messages: [{ role: 'user', content: [{ text: 'ping' }] }]`, `inferenceConfig: { maxTokens: 16, temperature: 0 }`.
  - Verify `response.output?.message?.content?.[0]?.text` is a non-empty string.
- **Embedding ping (`InvokeModelCommand` — NEVER `ConverseCommand`!):**
  - Model ID from `BEDROCK_EMBED_MODEL_ID` (default `cohere.embed-multilingual-v3`).
  - **Branch request/response payload by model family:**
    - If `modelId.startsWith('cohere.')`:
      - Request: `{ texts: ['civiclens health check'], input_type: 'search_query', truncate: 'END' }`
      - Response: `parsed.embeddings[0]` (array of numbers)
    - If `modelId.startsWith('amazon.titan-embed-text-v2')`:
      - Request: `{ inputText: 'civiclens health check', dimensions: 1024, normalize: true }`
      - Response: `parsed.embedding` (array of numbers)
  - Assert `Array.isArray(vector) && vector.length === 1024` (and finite numeric entries).

#### B. Amazon Transcribe Smoke Check (`ap-south-1`)
- Read-only check: `ListTranscriptionJobsCommand({ MaxResults: 1 })` in `AWS_REGION` (`ap-south-1`).
  - Confirms IAM + regional endpoint connectivity **without** creating orphaned audio jobs or incurring transcription charges.
- **API constraint guard (document & enforce in shared helper/comment):**
  - Amazon Transcribe **multi-language identification (`IdentifyMultipleLanguages: true`) does NOT support Custom Language Models (`LanguageModelName`)**, and **streaming** language ID cannot be combined with content redaction; for batch jobs, PII redaction (`ContentRedaction`) only redacts `en-US` and `es-US` — **not** `hi-IN` or `en-IN`! Therefore CivicLens explicitly forbids combining `IdentifyMultipleLanguages` with `ContentRedaction` or `ModelSettings.LanguageModelName` (we handle PII stripping in our own DTO/redaction layer!).

#### C. S3 Presigned PUT Smoke Check
- Generate a short-lived presigned PUT URL (`@aws-sdk/s3-request-presigner` `getSignedUrl` + `PutObjectCommand`, e.g., `expiresIn: 60`, key `evidence/raw/health-probe/<timestamp>.txt`, `ContentType: 'text/plain'`).
- In **unit tests / `/api/health?probe=live`**, verify URL generation (non-empty `https://` URL pointing to configured bucket host, never returning the signed URL query string in public output — return `{ ok: true, latencyMs }`!).
- In `scripts/smoke-aws.ts` (CLI smoke run with real AWS credentials), optionally execute the actual `PUT` + `HEAD`/`DELETE` roundtrip (flagged via `--roundtrip` so default smoke check is fast and side-effect free or cleans up immediately).

#### D. Amplify Hosting SSR `amplify.yml` (D-07)
```yaml
version: 1
frontend:
  phases:
    preBuild:
      commands:
        - nvm install 24 && nvm use 24
        - npm ci --cache .npm --prefer-offline
    build:
      commands:
        - rm -f .env.production
        # Pipe ONLY explicitly allowlisted runtime vars (NO env >> .env.production, NO secrets in plain env maps)
        - |
          for key in \
            DATA_SOURCE AI_MODE STORAGE_MODE AUTH_MODE ALLOW_DEMO_FALLBACK \
            AWS_REGION BEDROCK_REGION \
            BEDROCK_VISION_MODEL_ID BEDROCK_EMBED_MODEL_ID \
            AURORA_DATABASE_NAME AURORA_MIN_ACU \
            EVIDENCE_BUCKET_NAME ALLOWED_CORS_ORIGINS; do
            val="${!key-}"
            if [ -n "$val" ]; then
              printf '%s=%s\n' "$key" "$val" >> .env.production
            fi
          done
        - npm run build
  artifacts:
    baseDirectory: .next
    files:
      - '**/*'
  cache:
    paths:
      - .next/cache/**/*
      - .npm/**/*
```
- **Compute Role & Scoped Mode (runbook note):**
  - Amplify Hosting SSR's **Compute Role** is attached out-of-band in **Amplify Console → App settings → IAM roles → Compute role** (cannot be set from `amplify/backend.ts`).
  - Default **Scoped permission mode** restricts runtime credentials to the intersection of the Compute Role's attached policies and linked Amplify backend resources.
  - Sensitive values (`HEALTH_PROBE_TOKEN`, `AURORA_SECRET_ARN` / DB credentials) must be injected via **AWS Secrets Manager** (or Amplify Hosting secret runtime fetch) — **never** committed to git, **never** prefixed `NEXT_PUBLIC_`, and **never** dumped with `env >> .env.production`.

---

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---|---|---|---|
| RDS Data API IAM grants | Manual `rds-data:*` + `secretsmanager:GetSecretValue` JSON policies with brittle ARNs | `cluster.grantDataApiAccess(fn)` | Handles exact Data API actions + KMS/Secrets Manager secret read permissions automatically |
| Constant-time token comparison | `header === process.env.HEALTH_PROBE_TOKEN` | `crypto.timingSafeEqual` on equal-length UTF-8 buffers | Prevents timing side-channel leaks; fail closed when `HEALTH_PROBE_TOKEN` is unset or empty |
| VPC lookups in tests | `ec2.Vpc.fromLookup(...)` | Explicit `new ec2.Vpc(..., { natGateways: 0, subnetConfiguration: [PRIVATE_ISOLATED] })` | Works offline during CDK unit assertions with zero AWS creds and keeps NAT cost $0 |
| S3 presigned URL signing | Manual SigV4 signing | `getSignedUrl(s3, new PutObjectCommand(...))` | Standard AWS SDK v3 signer handling region/session tokens cleanly |
| Amplify backend CloudFormation | Hand-written YAML/JSON CFN templates | `defineAuth`, `defineStorage`, `defineFunction`, `aws-cdk-lib/aws-rds` | Type-safe, composable, testable with `Template.fromStack` |

---

## Common Pitfalls (Phase 2 Specific)

1. **Using `secondsUntilAutoPause` instead of `serverlessV2AutoPauseDuration`** on `aws-cdk-lib/aws-rds` `DatabaseClusterProps`: `secondsUntilAutoPause` is Serverless v1; Serverless v2 uses `serverlessV2AutoPauseDuration: cdk.Duration.seconds(...)` (which synthesizes to `ServerlessV2ScalingConfiguration.SecondsUntilAutoPause`).
2. **Leaving `natGateways` at CDK default (`1` per AZ)**: `new ec2.Vpc(this, ...)` defaults to creating NAT Gateways if private-with-egress subnets exist! Explicitly pass `natGateways: 0` and only `SubnetType.PRIVATE_ISOLATED`.
3. **Omitting `// @vitest-environment node`** on CDK / `/api/health` / script Vitest tests: root `vitest.config.ts` uses `jsdom`, which can break Node-only crypto/CDK/SDK globals or `Buffer` checks.
4. **Hardcoding `amplify_outputs.json` import** in `src/` before `ampx sandbox` runs: fails `next build` on fresh checkouts and CI. Keep Phase 2 decoupled via `src/lib/env.ts` and defer Amplify outputs loader to Phase 3.
5. **Running `env >> .env.production` in `amplify.yml`**: leaks unrelated build/CI tokens into `.next` runtime artifact. Use the explicit allowlist loop shown above.
6. **Passing `ConverseCommand` to embedding models**: `cohere.embed-multilingual-v3` and `amazon.titan-embed-text-v2:0` require `InvokeModelCommand`.
7. **Passing `deletionProtection: true` in dev/sandbox**: breaks `ampx sandbox --delete` / stack teardown. Gate on `stage === 'prod'`.
8. **Mixing `AURORA_MIN_ACU=0` with live demos**: causes 15–30s auto-pause wake-up hangs; set `AURORA_MIN_ACU=0.5` before live judge demos.

---

## Validation Architecture

### Testing Framework & Existing Harness
- **Runner:** Vitest `5.1.2` (already installed, configured in `vitest.config.ts` with `@/` and `server-only` aliases, `include: ['src/**/*.test.{ts,tsx}', 'tests/**/*.test.{ts,tsx}']`).
- **Environment override:** Add `// @vitest-environment node` at top of infra, API route, and script test files (keeps React component tests in `jsdom`).
- **Execution:** `npm test` (full suite < 10s, zero AWS creds, zero Docker, zero network).

### Wave 0 Test Matrix (`INFRA-01` .. `INFRA-04`)

| Requirement | Test File | What It Asserts |
|---|---|---|
| `INFRA-01` | `tests/infra/amplify-config.test.ts` | Auth group names equal `['residents', 'moderators', 'analysts']`; S3 storage access rules isolate `evidence/raw/{entity_id}/*` from `evidence/public/*`; `ai-pipeline` & `health-probe` declare `runtime: 22` and explicit timeouts; root `tsconfig.json` excludes `amplify`; `eslint.config.mjs` ignores `.amplify/**` / `amplify/**` |
| `INFRA-02` | `tests/infra/amplify-yml.test.ts` | `amplify.yml` pins Node 24, runs `npm ci`, writes only allowlisted keys to `.env.production` (no `env >> .env.production`, no `HEALTH_PROBE_TOKEN`, no `NEXT_PUBLIC_` secrets), outputs `.next` |
| `INFRA-02` / `03` / `04` | `src/lib/env.test.ts` (extended) | Existing Phase 1 fail-closed tests stay green; new optional AWS vars default cleanly (`AWS_REGION='ap-south-1'`, `BEDROCK_REGION` falls back to `AWS_REGION`, `AURORA_MIN_ACU` accepts `0` or `0.5..128` half-steps and rejects invalid values like `-1` or `0.3`, `ALLOWED_CORS_ORIGINS` parses CSV cleanly) |
| `INFRA-03` | `tests/infra/aurora-stack.test.ts` | CDK `Template.fromStack` asserts: `AWS::RDS::DBCluster` has `Engine: 'aurora-postgresql'`, `EnableHttpEndpoint: true`, `ServerlessV2ScalingConfiguration` matches `minAcu=0` (+ `SecondsUntilAutoPause: 300`) vs `minAcu=0.5` (no auto-pause), **0** `AWS::EC2::NatGateway` resources, `DeletionProtection: false` + `DeletionPolicy: 'Delete'` in `dev` vs `DeletionProtection: true` + `DeletionPolicy: 'Snapshot'` in `prod`, `AWS::SecretsManager::Secret` exists, IAM policy grants `rds-data:ExecuteStatement` & secret read when `grantDataApiAccess` is called |
| `INFRA-03` | `tests/infra/verify-db-extensions.test.ts` | Unit tests pure SQL list (`pgcrypto`, `postgis`, `vector` with `IF NOT EXISTS`), `parseExtensionRows()`, and `isVersionAtLeast()` (passes `0.8.0`, `0.8.2`, `0.10.0`; fails `0.7.4`, `null`, missing `postgis`/`vector`) |
| `INFRA-04` | `src/app/api/health/route.test.ts` | Public `GET /api/health` returns `200` with **exact** minimal keys (`status`, `dataSource`, `aiMode`, `storageMode`, `authMode`, `isDemoMode`) — asserts **zero** ARNs, bucket names, secrets, or regions; `?probe=live` returns `503` (or `401`) fail-closed when `HEALTH_PROBE_TOKEN` is unset, `401`/`403` when header missing/wrong/different length, and `200` with mocked probe summary when valid `x-health-token` matches |
| `INFRA-04` | `tests/infra/health-probe.test.ts` | Tests `runAwsLiveProbes()` & `smoke-aws` logic with mocked AWS SDK clients: verifies Bedrock `ConverseCommand` ("ping") + `InvokeModelCommand` payload shapes for **both** `cohere.embed-multilingual-v3` (`texts`/`input_type`) and `amazon.titan-embed-text-v2:0` (`inputText`/`dimensions: 1024`), fails when vector length != `1024`, verifies Transcribe uses `ListTranscriptionJobsCommand` (read-only) and never sets `ContentRedaction` with `IdentifyMultipleLanguages`, verifies S3 presign returns `{ ok: true }` without leaking signed URL |

### Local Gate Commands (No AWS Credentials Required)
```bash
npm run typecheck
npm run typecheck:amplify
npm run lint
npm test
npm run build
```

---

## Security Domain (ASVS L1)

| Area | Control | Verification |
|---|---|---|
| **Least-Privilege IAM** | Lambda execution roles scoped to specific S3 prefixes, Aurora Data API cluster ARN + secret ARN (via `grantDataApiAccess`), specific Transcribe actions (`StartTranscriptionJob`, `GetTranscriptionJob`, `ListTranscriptionJobs`), and Bedrock actions (`bedrock:InvokeModel`, `bedrock:Converse`) scoped to model/inference-profile ARNs. Zero `AdministratorAccess` or `s3:*` on `*`. | `Template.fromStack` IAM assertions in `tests/infra/aurora-stack.test.ts` |
| **Token-Gated `/api/health?probe=live`** | Header `x-health-token` compared against `HEALTH_PROBE_TOKEN` using `crypto.timingSafeEqual` (checking length match first to avoid throwing `RangeError` and avoiding short-circuit leaks). **Fails closed** when `HEALTH_PROBE_TOKEN` is unset/empty (never allows live Bedrock/S3 calls unauthenticated!). | Unit tests covering unset env, missing header, wrong header, wrong-length header, valid header |
| **Information Disclosure Prevention** | Public `GET /api/health` emits only `{ status, dataSource, aiMode, storageMode, authMode, isDemoMode }` — zero ARNs, bucket names, DB hosts, stack IDs, AWS regions, or presigned URLs. Even `?probe=live` responses return sanitized `{ ok, latencyMs, dimensions?, errorCode? }` (never raw stack traces or tokens). | JSON key-allowlist assertion in `src/app/api/health/route.test.ts` |
| **S3 Prefix & CORS Isolation** | `evidence/raw/{entity_id}/*` denies guest/other-resident access; `evidence/public/*` serves only derived/cleared media. CORS restricted via `ALLOWED_CORS_ORIGINS` (default `http://localhost:3000`; tighten to Amplify domain in prod; never `*` in prod). | Storage access rule check + CDK CORS assertion |
| **Secret Boundary & Build Hygiene** | Zero secrets in `NEXT_PUBLIC_*`, zero secrets in `amplify.yml` plain env maps, zero `env >> .env.production`, Secrets Manager for Aurora credentials, Amplify `secret()` for Lambda secrets. | `tests/infra/amplify-yml.test.ts` + grep check |
| **Data Destruction Protection** | `prod` Aurora cluster enforces `deletionProtection: true` and `removalPolicy: RemovalPolicy.SNAPSHOT`. | `Template.fromStack` prod-stage assertion |
| **Transcribe Privacy / API Safety** | Guardrail prevents combining `IdentifyMultipleLanguages` with `ContentRedaction` or custom LMs (since AWS API rejects CLMs and silently skips `hi-IN`/`en-IN` PII redaction). | Probe/config guard test + code comment |

---

## Package Legitimacy Audit

Verified via live `npm view` (2026-12-24). Note: an external `slopcheck` CLI tool is not installed in this environment, so verification relied on official AWS/Amplify scopes, live npm registry metadata, peerDependency cross-checks, and lifecycle-script inspection.

| Package | Scope / Publisher | Verified Version | Lifecycle Scripts | Status |
|---|---|---|---|---|
| `@aws-amplify/backend` | `@aws-amplify` (official AWS) | `1.25.1` | none | LEGIT |
| `@aws-amplify/backend-cli` | `@aws-amplify` (official AWS) | `1.10.1` | none | LEGIT |
| `aws-cdk-lib` | official AWS CDK | `2.279.0` | none | LEGIT |
| `constructs` | official AWS CDK | `10.8.1` | none | LEGIT |
| `@aws-sdk/client-s3` | `@aws-sdk` (official AWS) | `3.1197.0` | none | LEGIT |
| `@aws-sdk/s3-request-presigner` | `@aws-sdk` (official AWS) | `3.1197.0` | none | LEGIT |
| `@aws-sdk/client-transcribe` | `@aws-sdk` (official AWS) | `3.1197.0` | none | LEGIT |
| `@aws-sdk/client-bedrock-runtime` | `@aws-sdk` (official AWS) | `3.1197.0` | none | LEGIT |
| `@aws-sdk/client-rds-data` | `@aws-sdk` (official AWS) | `3.1197.0` | none | LEGIT |
| `tsx` | established TS runner | `4.23.16` | none | LEGIT |
| `esbuild` *(transitive)* | established bundler | `0.28.2` | `postinstall: "node install.js"` | LEGIT (known binary installer) |
| `aws-amplify` *(defer to Ph 3 if unused)* | official AWS | `6.22.3` | none | LEGIT |
| `@aws-amplify/adapter-nextjs` *(defer to Ph 3 if unused)* | `@aws-amplify` (official AWS) | `1.8.2` | none | LEGIT |

---

## Sources & Confidence

- **Live npm registry (`npm view`, 2026-12-24)** — exact versions, peerDependencies, engines, and lifecycle scripts for all 13 packages (HIGH).
- **Local workspace inspection** — `package.json`, `tsconfig.json`, `eslint.config.mjs`, `vitest.config.ts`, `src/lib/env.ts`, `src/core/adapters/index.ts`, CLI availability (`node v26.8.2`, `npm 12.2.3`, `aws` missing, `docker` present) (HIGH).
- **AWS Amplify Gen 2 docs (`docs.amplify.aws`)** — `defineAuth`, `defineStorage` (`allow.entity('identity')`, `allow.groups`), `defineFunction` (`runtime: 22`, `timeoutSeconds`), `backend.storage.resources.bucket` / `cfnResources.cfnBucket` escape hatches, `addToRolePolicy` (HIGH).
- **AWS CDK v2 docs (`docs.aws.amazon.com/cdk/api/v2`)** — `rds.DatabaseCluster`, `serverlessV2MinCapacity`, **`serverlessV2AutoPauseDuration`** (v2 prop replacing v1 `secondsUntilAutoPause`), `enableDataApi`, `grantDataApiAccess`, `removalPolicy`, `deletionProtection`, `AuroraPostgresEngineVersion.of()`, `Template.fromStack` (HIGH).
- **AWS Aurora PostgreSQL docs** — RDS Data API supported in `ap-south-1`; `postgis` & `pgvector 0.8.x` supported on Aurora PG 16.8+ / 17.x (**exact available minor versions in target `ap-south-1` account flagged for live verification**).
- **Amazon Bedrock & Transcribe docs** — `amazon.nova-lite-v1:0` and `cohere.embed-multilingual-v3` documented in `ap-south-1`; `InvokeModelCommand` payload shapes (`cohere.` `texts`/`input_type` vs `amazon.titan-embed-text-v2` `inputText`/`dimensions: 1024`); Transcribe `IdentifyMultipleLanguages` + Custom LM / batch PII redaction limitations (HIGH on API contract; **MEDIUM on live account model access & inference profiles**).
- **AWS Amplify Hosting docs** — Node 24 SSR runtime, targeted `.env.production` piping, IAM Compute Role Scoped mode (HIGH).
