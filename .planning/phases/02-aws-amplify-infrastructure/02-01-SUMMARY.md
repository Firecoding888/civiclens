---
phase: 02-aws-amplify-infrastructure
plan: 01
subsystem: infra
tags: [amplify-gen2, cdk, aurora-serverless-v2, rds-data-api, cognito, s3, lambda, vitest]

requires:
  - phase: 01-project-architecture-and-design-system
    provides: Next.js 16 foundation, pinned TS 5.9.3 / @types/node 22 / ESLint 9.39.5, Vitest harness
provides:
  - Pinned Amplify Gen 2, CDK v2, AWS SDK v3, and tsx dependencies
  - Isolated amplify/ TypeScript and ESLint configuration
  - Amplify Gen 2 Auth (residents, moderators, analysts), scoped S3 Storage, Node 22 ai-pipeline & health-probe Lambda stubs
  - Pure-CDK Aurora PostgreSQL Serverless v2 + RDS Data API construct (natGateways: 0, AURORA_MIN_ACU, env-aware deletion policy)
  - Offline CDK Template.fromStack and Amplify config unit tests
affects: [02-02, 02-03, phase-3, phase-6, phase-7]

key-files:
  created:
    - amplify/tsconfig.json
    - amplify/auth/resource.ts
    - amplify/storage/resource.ts
    - amplify/functions/ai-pipeline/resource.ts
    - amplify/functions/ai-pipeline/handler.ts
    - amplify/functions/health-probe/resource.ts
    - amplify/functions/health-probe/handler.ts
    - amplify/custom/aurora.ts
    - amplify/backend.ts
    - tests/infra/amplify-config.test.ts
    - tests/infra/aurora-stack.test.ts
  modified:
    - package.json
    - package-lock.json
    - tsconfig.json
    - eslint.config.mjs
    - .gitignore

key-decisions:
  - Used CDK v2 serverlessV2AutoPauseDuration (300s) only when AURORA_MIN_ACU === 0 inside an isolated VPC with natGateways: 0.
  - Applied environment-aware Aurora removal/deletion policies (DESTROY in dev/sandbox, SNAPSHOT + deletionProtection: true in prod).
  - Kept amplify/ and .amplify/ excluded from root Next.js tsconfig.json and eslint.config.mjs.

patterns-established:
  - Offline CDK unit tests using `// @vitest-environment node` and `Template.fromStack` require zero AWS credentials.

requirements-completed: [INFRA-01, INFRA-03]

duration: ~5m (resumed after quota reset)
completed: 2026-12-24
---

# Phase 2 Plan 01: Amplify Gen 2 Backend & Aurora Serverless v2 CDK Summary

**Scaffolded and offline-verified CivicLens's Amplify Gen 2 backend (Cognito groups, scoped S3 evidence storage, two Node 22 Lambda stubs, and pure-CDK Aurora PostgreSQL Serverless v2 with RDS Data API) with zero AWS credentials required.**

## Accomplishments
- Installed pinned `@aws-amplify/backend@1.25.1`, `@aws-amplify/backend-cli@1.10.1`, `aws-cdk-lib@2.279.0`, `constructs@10.8.1`, `tsx@4.23.16`, `@aws-sdk/client-{s3,transcribe,bedrock-runtime,rds-data}@3.1197.0`, and `@aws-sdk/s3-request-presigner@3.1197.0` without touching Phase 1 pins (`typescript@5.9.3`, `@types/node@22.20.8`, `eslint@9.39.5`).
- Isolated `amplify/` with dedicated `amplify/tsconfig.json`, root `tsconfig.json` `exclude`, `eslint.config.mjs` `globalIgnores`, `.gitignore` rules, and `package.json` scripts (`typecheck:amplify`, `verify:db-extensions`, `smoke:aws`).
- Authored Cognito Auth (`residents`, `moderators`, `analysts`), scoped S3 Storage (`evidence/raw/{entity_id}/*`, `evidence/public/*`, `audio/uploads/{entity_id}/*`, `transcribe/output/*`), and Node 22 `ai-pipeline` & `health-probe` Lambda stubs.
- Authored pure-CDK `amplify/custom/aurora.ts` (`EnableHttpEndpoint: true`, `natGateways: 0`, `AURORA_MIN_ACU` toggle, env-aware `DESTROY`/`SNAPSHOT` + `deletionProtection`) and wired CORS + least-privilege IAM in `amplify/backend.ts`.
- Added offline Vitest suites `tests/infra/amplify-config.test.ts` (6 tests) and `tests/infra/aurora-stack.test.ts` (5 tests).

## Task Commits
1. `3f7a498` — `chore(02-01): install pinned AWS/Amplify packages and isolate amplify/ tooling`
2. `dc7c806` — `feat(02-01): add Amplify Gen 2 Auth, scoped S3 Storage, and Node 22 Lambda stubs`
3. `0e405df` — `feat(02-01): add Aurora Serverless v2 CDK construct, wire backend.ts, and add infra tests`

## Verification
- `npm run typecheck`: exit 0
- `npm run typecheck:amplify`: exit 0
- `npm run lint`: exit 0
- `npm test`: **7/7 test files, 35/35 tests passed** (`828ms`)

## Deviations from Plan
- The previous `gsd-executor` completed and committed all 3 task commits before hitting an API quota limit (`429`). Orchestrator verified all commits cleanly after quota reset and wrote this summary to close out `02-01`.

## Self-Check: PASSED
- All 11 created files and 5 modified files verified in git history (`3f7a498`, `dc7c806`, `0e405df`).
- Typecheck (app + amplify), lint, and all 35 unit/CDK tests pass.
