---
phase: 02-aws-amplify-infrastructure
plan: 02
subsystem: infra
tags: [zod, env, aws-sdk-v3, bedrock, transcribe, s3, rds-data-api, healthcheck, vitest]

requires:
  - phase: 02-aws-amplify-infrastructure
    provides: Pinned AWS SDK v3 / tsx dependencies and Amplify Gen 2 backend scaffolding (02-01)
provides:
  - Extended server-only Zod env schema with optional AWS vars, resolveBedrockRegion, parseAllowedCorsOrigins, and AURORA_MIN_ACU half-step validation
  - Framework-free shared AWS live probe runner (health-probe-core.ts) with injectable clients, Cohere/Titan 1024-dim embedding branching, read-only Transcribe check, Transcribe API guardrail, S3 presign redaction, and error sanitization
  - server-only Next.js wrapper (health-probe.ts) and hardened /api/health endpoint (minimal 6-key public payload + constant-time timingSafeEqual x-health-token gating for ?probe=live)
  - Idempotent RDS Data API DB extension verifier (scripts/verify-db-extensions.ts, pgvector >= 0.8.0) and CLI smoke runner (scripts/smoke-aws.ts with --roundtrip cleanup)
  - 4 offline Vitest node-environment unit test suites covering env, /api/health, health-probe-core, and verify-db-extensions
affects: [02-03, phase-3, phase-6, phase-10]

tech-stack:
  added: []
  patterns:
    - "Pure framework-free core module (health-probe-core.ts) shared between Next.js server-only wrapper and plain tsx CLI scripts"
    - "Constant-time crypto.timingSafeEqual verification on length-checked UTF-8 buffers with fail-closed 503 when token is unset"
    - "Allowlisted 6-key public health status and sanitized error codes preventing ARN/bucket/URL/secret disclosure"

key-files:
  created:
    - src/lib/aws/health-probe-core.ts
    - src/lib/aws/health-probe.ts
    - src/app/api/health/route.ts
    - scripts/verify-db-extensions.ts
    - scripts/smoke-aws.ts
    - src/lib/__tests__/env.test.ts
    - src/app/api/health/route.test.ts
    - tests/infra/health-probe.test.ts
    - tests/infra/verify-db-extensions.test.ts
  modified:
    - src/lib/env.ts
    - .env.example

key-decisions:
  - "Evaluated parseAppEnv() lazily inside /api/health GET handler rather than exporting an eager env singleton."
  - "Kept HEALTH_PROBE_TOKEN preserving verbatim non-whitespace tokens while normalizing empty or whitespace-only values to undefined so misconfigurations fail closed with HTTP 503."
  - "Treated generic Error names as UnknownError in sanitizeErrorCode() (unless $metadata.httpStatusCode is present) while preserving safe AWS SDK / ProbeError code names matching /^[A-Za-z0-9_.-]{1,64}$/."
  - "Ran all 5 live probes concurrently via Promise.all inside independent try/catch wrappers to stay comfortably within Amplify Hosting SSR's 30s timeout."

patterns-established:
  - "CLI verification scripts guard main() with import.meta.url === pathToFileURL(process.argv[1]).href so Vitest can import pure helpers cleanly."
  - "AWS probe helpers accept injectable client functions so all branches stay 100% testable offline with zero credentials."

requirements-completed: [INFRA-02, INFRA-03, INFRA-04]

duration: 4min
completed: 2026-12-24
---

# Phase 2 Plan 02: Env Validation, Hardened /api/health, Live Probe Core & CLI Scripts Summary

**Extended server-only Zod env config for AWS defaults, shipped a framework-free AWS live probe runner (Bedrock Converse + Cohere/Titan 1024-dim InvokeModel, read-only Transcribe, S3 presign, Aurora Data API `SELECT 1`), hardened `/api/health` with constant-time token gating, and added idempotent DB extension & CLI smoke scripts with 22 passing offline unit tests.**

## Performance

- **Duration:** ~4 min
- **Started:** 2026-12-24T12:22:51Z
- **Completed:** 2026-12-24T12:26:00Z
- **Tasks:** 3
- **Files modified:** 11 (9 created, 2 modified)

## Accomplishments
- Extended `src/lib/env.ts` with optional Phase 2 AWS configuration (`AWS_REGION` default `'ap-south-1'`, `BEDROCK_REGION`, `BEDROCK_VISION_MODEL_ID`, `BEDROCK_EMBED_MODEL_ID`, `AURORA_MIN_ACU` half-step validation, `AURORA_CLUSTER_ARN`, `AURORA_SECRET_ARN`, `AURORA_DATABASE_NAME`, `EVIDENCE_BUCKET_NAME`, `ALLOWED_CORS_ORIGINS`, `HEALTH_PROBE_TOKEN`), exported `resolveBedrockRegion` and `parseAllowedCorsOrigins`, preserved Phase 1 fail-closed `ALLOW_DEMO_FALLBACK` guard, and updated `.env.example` with commented defaults only.
- Created `src/lib/aws/health-probe-core.ts` (zero `server-only`, zero `process.env`), `src/lib/aws/health-probe.ts` (`server-only` wrapper), and `src/app/api/health/route.ts` (`force-dynamic`, `Cache-Control: no-store`, exact 6-key public payload, constant-time `timingSafeEqual` gating on `x-health-token` failing closed with `503`/`401`).
- Created `scripts/verify-db-extensions.ts` (idempotent `pgcrypto`, `postgis`, `vector` bootstrap over RDS Data API + strict `pgvector >= 0.8.0` semver check) and `scripts/smoke-aws.ts` (reusing `health-probe-core` cleanly under `tsx`, optional `--roundtrip` S3 PUT/HEAD/DELETE with `finally` cleanup).
- Added 4 offline Vitest suites (`// @vitest-environment node`): `src/lib/__tests__/env.test.ts` (7), `src/app/api/health/route.test.ts` (4), `tests/infra/health-probe.test.ts` (7), `tests/infra/verify-db-extensions.test.ts` (4).

## Task Commits

Each task was committed atomically:

1. **Task 1: Extend src/lib/env.ts with optional AWS configuration and add env unit tests** - `04aecc9` (feat)
2. **Task 2: Build shared AWS health-probe core, server-only wrapper, and token-gated /api/health route** - `107d5ca` (feat)
3. **Task 3: Build scripts/verify-db-extensions.ts, scripts/smoke-aws.ts, and Wave 0 unit test suites** - `ca61e0a` (feat)

## Files Created/Modified
- `src/lib/env.ts` - Extended server-only Zod schema + `resolveBedrockRegion` & `parseAllowedCorsOrigins`
- `.env.example` - Appended commented optional Phase 2 AWS configuration variables (no real secrets)
- `src/lib/aws/health-probe-core.ts` - Framework-free AWS probe runner, Transcribe guardrail, Cohere/Titan payload builders, and error sanitizer
- `src/lib/aws/health-probe.ts` - `server-only` wrapper delegating `parseAppEnv()` config to `runAwsLiveProbes`
- `src/app/api/health/route.ts` - Public minimal 6-key status + constant-time token-gated `?probe=live` Route Handler
- `scripts/verify-db-extensions.ts` - Idempotent RDS Data API extension bootstrapper & `pgvector >= 0.8.0` verifier
- `scripts/smoke-aws.ts` - CLI smoke runner sharing `health-probe-core` with optional `--roundtrip` S3 check
- `src/lib/__tests__/env.test.ts` - 7 env parsing & fail-closed guard unit tests
- `src/app/api/health/route.test.ts` - 4 `/api/health` allowlist & token-gating unit tests
- `tests/infra/health-probe.test.ts` - 7 probe core, Cohere/Titan, Transcribe guardrail, and redaction unit tests
- `tests/infra/verify-db-extensions.test.ts` - 4 extension SQL, semver, and row evaluation unit tests

## Decisions Made
- Evaluated `parseAppEnv()` lazily inside `/api/health` `GET` handler rather than exporting an eager module singleton.
- Preserved non-whitespace `HEALTH_PROBE_TOKEN` verbatim while normalizing empty/whitespace-only strings to `undefined` so misconfigurations fail closed with HTTP 503.
- Ran all 5 probe checks concurrently via `Promise.all` inside independent try/catch wrappers to stay within Amplify Hosting SSR's 30s timeout.

## Verification
- `npx vitest run src/lib/__tests__/env.test.ts src/app/api/health/route.test.ts tests/infra/health-probe.test.ts tests/infra/verify-db-extensions.test.ts`: **4/4 test files, 22/22 tests passed** (`210ms`)
- `npm run typecheck`: exit 0
- `npm run lint`: exit 0
- `npm run verify:db-extensions`: exited cleanly with code 1 and clear missing-ARN message (`Missing required Aurora Data API configuration: set AURORA_CLUSTER_ARN and AURORA_SECRET_ARN before running verify:db-extensions.`)
- `npx tsx -e "import('./src/lib/aws/health-probe-core.ts')..."` & `import('./scripts/smoke-aws.ts')`: loaded cleanly with zero `server-only` errors

## Deviations from Plan
None - plan executed exactly as written.

## Issues Encountered
None.

## User Setup Required
None for local development/CI. Once AWS CLI and credentials are configured in `ap-south-1`, run `npm run verify:db-extensions` and `npm run smoke:aws` (covered in the Plan 02-03 runbook).

## Next Phase Readiness
- Ready for Plan `02-03` (`amplify.yml`, Amplify Hosting Compute Role & deployment runbook, `amplify-yml.test.ts`, full verification gate).

## Self-Check: PASSED
- All 9 created files and 2 modified files verified in commits `04aecc9`, `107d5ca`, and `ca61e0a`.
- `STATE.md` and `ROADMAP.md` were not modified by this executor.
- Typecheck, lint, all 22 new unit tests, and `tsx` script import checks pass.

---
*Phase: 02-aws-amplify-infrastructure*
*Completed: 2026-12-24*
