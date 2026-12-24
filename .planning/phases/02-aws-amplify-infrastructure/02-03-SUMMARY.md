---
phase: 02-aws-amplify-infrastructure
plan: 03
subsystem: infra
tags: [amplify-hosting, amplify-yml, node-24, runbook, secret-boundaries, smoke-test, vitest]

requires:
  - phase: 02-aws-amplify-infrastructure
    provides: Amplify Gen 2 backend + Aurora Serverless v2 CDK stack (02-01) and env validation, hardened /api/health, live probe core & CLI scripts (02-02)
provides:
  - Production-ready Amplify Hosting SSR build spec (amplify.yml) pinning Node 24, npm ci, allowlisted .env.production piping, and .next/.npm caching
  - Offline Vitest hygiene assertions for amplify.yml (tests/infra/amplify-yml.test.ts)
  - Gated ap-south-1 AWS deployment, Compute Role Scoped-mode, secret boundary, and live verification runbook (docs/runbooks/aws-deployment.md)
  - Full local Phase 2 verification gate green (typecheck, typecheck:amplify, lint, 62/62 Vitest tests, Next.js production build) + live HTTP smoke verification on /api/health
affects: [phase-3, phase-6, phase-10]

tech-stack:
  added: []
  patterns:
    - "Explicit non-secret allowlist shell loop in amplify.yml piping only approved runtime configuration into .env.production"
    - "Comment-stripped + full-text Vitest negative assertions on CI/CD YAML specs to prevent secret-boundary regressions"
    - "Direct ./node_modules/.bin/next spawn with deterministic SIGTERM/SIGKILL cleanup for local production HTTP smoke verification"

key-files:
  created:
    - amplify.yml
    - tests/infra/amplify-yml.test.ts
    - docs/runbooks/aws-deployment.md
  modified:
    - src/core/__tests__/adapters.test.ts

key-decisions:
  - "Kept Git CI/CD connection to Amplify Hosting deferred to Phase 10 (D-07) and documented Compute Role Scoped mode out-of-band console setup in docs/runbooks/aws-deployment.md."
  - "Avoided literal forbidden identifier strings even inside amplify.yml comments and added both active-line and full-file negative assertions in tests/infra/amplify-yml.test.ts."
  - "Used toMatchObject for Phase 1 adapter mode defaults in src/core/__tests__/adapters.test.ts so it remains resilient to optional Phase 2 AWS defaults covered exhaustively by src/lib/__tests__/env.test.ts."

patterns-established:
  - "Full verification gate runs all Vitest suites together (catching cross-plan contract regressions such as adapters.test.ts)."

requirements-completed: [INFRA-02, INFRA-04]

duration: 2min
completed: 2026-12-24
---

# Phase 2 Plan 03: Amplify Hosting SSR Build Spec, Deployment Runbook & Full Verification Gate Summary

**Authored `amplify.yml` (Node 24, `npm ci`, allowlisted non-secret `.env.production` piping) with Vitest hygiene checks, documented the gated `ap-south-1` AWS deployment and Compute Role Scoped-mode runbook, fixed one cross-plan test expectation caught by the full suite, and verified the production build plus live `/api/health` HTTP responses (`200`, `503`, `401`).**

## Performance

- **Duration:** ~2 min
- **Started:** 2026-12-24T12:25:36Z
- **Completed:** 2026-12-24T12:27:40Z
- **Tasks:** 3
- **Files modified:** 4 (3 created, 1 modified)

## Accomplishments
- Created `amplify.yml` pinning Node 24 (`nvm install 24 && nvm use 24`), running deterministic `npm ci --cache .npm --prefer-offline`, removing stale `.env.production`, piping only the 13 allowlisted non-secret runtime vars via `printf`, running `npm run build`, publishing `.next` (`**/*`), and caching `.next/cache/**/*` and `.npm/**/*`.
- Added `tests/infra/amplify-yml.test.ts` (5/5 passing node-env Vitest assertions covering Node 24 pinning, `npm ci` discipline, ordering of `rm -f .env.production` / `printf` / `npm run build`, full allowlist presence, forbidden dumps/secrets exclusion, and artifacts/cache config).
- Created `docs/runbooks/aws-deployment.md` documenting AWS CLI v2 prerequisites, `ap-south-1` pre-flight checks (Aurora PG minor version & `pgvector >= 0.8.0`, Bedrock model/inference-profile access & `BEDROCK_REGION` fallback, S3 + Transcribe co-location & API constraint reminder), `ampx sandbox` dev/demo (`AURORA_MIN_ACU=0.5`)/prod/teardown steps, Phase 10 Hosting deferral, Compute Role Scoped-mode policy & secret storage matrix, SSR runtime limits, and `verify:db-extensions`, `smoke:aws`, and `/api/health` curl verification commands.
- Executed the full local verification gate with zero AWS credentials configured and live HTTP smoke verification against the production Next.js server (`./node_modules/.bin/next start -H 127.0.0.1 -p 3102`), confirming port `3102` is cleanly released.

## Task Commits

Each task was committed atomically:

1. **Task 1: Author amplify.yml and add amplify-yml hygiene unit test** - `2633a63` (feat)
2. **Task 2: Author gated ap-south-1 AWS deployment & verification runbook** - `1853364` (docs)
3. **Task 3 auto-fix: Align adapters.test.ts default env assertion with Phase 2 AWS defaults** - `8cd33d9` (fix)

## Files Created/Modified
- `amplify.yml` - Amplify Hosting SSR build spec (Node 24, `npm ci`, allowlisted `.env.production` piping, `.next` artifacts, `.next/cache` & `.npm` cache)
- `tests/infra/amplify-yml.test.ts` - 5 node-env Vitest assertions enforcing `amplify.yml` build safety and secret hygiene
- `docs/runbooks/aws-deployment.md` - Gated `ap-south-1` deployment, Compute Role Scoped mode, secret boundary matrix, and post-credential smoke runbook (zero real keys/ARNs/tokens)
- `src/core/__tests__/adapters.test.ts` - Updated Phase 1 `parseAppEnv({})` default assertion from strict `.toEqual(...)` to `.toMatchObject(...)` to accommodate the 5 optional Phase 2 AWS defaults added in `02-02`

## Decisions Made
- Avoided writing literal forbidden identifiers (even in comments) inside `amplify.yml` while asserting against both comment-stripped lines and raw file text in `tests/infra/amplify-yml.test.ts`.
- Left `package.json` untouched during Task 3 read-only gate verification.
- Spawned `./node_modules/.bin/next` directly during HTTP smoke verification with an explicit `SIGTERM`/`SIGKILL` shutdown handler and verified `port-3102-free` via `lsof`.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] Updated strict `toEqual` assertion in `src/core/__tests__/adapters.test.ts`**
- **Found during:** Task 3 (full `npm test` gate)
- **Issue:** `src/core/__tests__/adapters.test.ts` asserted `expect(env).toEqual({ NODE_ENV, DATA_SOURCE, AI_MODE, STORAGE_MODE, AUTH_MODE, ALLOW_DEMO_FALLBACK })` on `parseAppEnv({})`. Plan `02-02` extended `EnvSchema` with 5 optional AWS defaults (`AWS_REGION`, `BEDROCK_VISION_MODEL_ID`, `BEDROCK_EMBED_MODEL_ID`, `AURORA_MIN_ACU`, `AURORA_DATABASE_NAME`), causing 1/62 test failures when running the full suite (02-02 had only executed its 4 new test files).
- **Fix:** Changed line 14 in `src/core/__tests__/adapters.test.ts` from `.toEqual(...)` to `.toMatchObject(...)` (all 5 AWS default fields remain strictly asserted in `src/lib/__tests__/env.test.ts`).
- **Files modified:** `src/core/__tests__/adapters.test.ts`
- **Verification:** `npx vitest run src/core/__tests__/adapters.test.ts` (10/10 passed) and full gate `npm test` (12/12 files, 62/62 passed).
- **Committed in:** `8cd33d9`

---

**Total deviations:** 1 auto-fixed (1 bug / cross-plan test regression)
**Impact on plan:** Necessary to pass the full local verification gate without weakening Phase 1 or Phase 2 env guarantees. No scope creep.

## Verification Results

### Full Local Gate (Zero AWS Credentials)
- `npm run typecheck`: **exit 0**
- `npm run typecheck:amplify`: **exit 0**
- `npm run lint`: **exit 0**
- `npm test`: **12/12 test files passed, 62/62 tests passed** (`884ms`)
  - `tests/infra/amplify-config.test.ts`: 6/6
  - `tests/infra/amplify-yml.test.ts`: 5/5
  - `tests/infra/aurora-stack.test.ts`: 5/5
  - `tests/infra/health-probe.test.ts`: 7/7
  - `tests/infra/verify-db-extensions.test.ts`: 4/4
  - `src/lib/__tests__/env.test.ts`: 7/7
  - `src/app/api/health/route.test.ts`: 4/4
  - `src/core/__tests__/adapters.test.ts`: 10/10
  - `src/core/domain/__tests__/metrics.test.ts`: 4/4
  - `src/components/providers/__tests__/ModalScrollLockProvider.test.tsx`: 3/3
  - `src/components/providers/__tests__/SmoothScrollProvider.test.tsx`: 2/2
  - `src/lib/i18n/__tests__/i18n.test.tsx`: 5/5
- `npm run build`: **exit 0** (compiled in `777ms`, TypeScript `2.5s`, static pages `9/9`, `/api/health` rendered dynamically `ƒ`)

### Live Production Server HTTP Smoke (`./node_modules/.bin/next start -H 127.0.0.1 -p 3102`)
- `GET /api/health` (`ALLOW_DEMO_FALLBACK=true`, `HEALTH_PROBE_TOKEN=''`): **HTTP 200**, sorted keys exact match `aiMode,authMode,dataSource,isDemoMode,status,storageMode`, body `{"status":"ok","dataSource":"local","aiMode":"mock","storageMode":"local","authMode":"local","isDemoMode":true}`
- `GET /api/health?probe=live` (`HEALTH_PROBE_TOKEN=''`): **HTTP 503**, body `{"status":"error","errorCode":"ProbeTokenUnconfigured"}`
- `GET /api/health?probe=live` (`HEALTH_PROBE_TOKEN='local-smoke-secret'`, header `x-health-token: wrong-token`): **HTTP 401**, body `{"status":"error","errorCode":"Unauthorized"}`
- Cleanup: `lsof -iTCP:3102 -sTCP:LISTEN` confirmed **`port-3102-free`** (no orphaned process).

## Issues Encountered
- Initial full `npm test` run failed 1 assertion in `src/core/__tests__/adapters.test.ts` (see Deviations above); resolved cleanly and re-verified.

## User Setup Required
None for local development or CI. Once AWS CLI v2 and `ap-south-1` credentials are configured on this machine, follow [`docs/runbooks/aws-deployment.md`](../../../docs/runbooks/aws-deployment.md) to run `npx ampx sandbox`, `npm run verify:db-extensions`, `npm run smoke:aws`, and `/api/health?probe=live` curl checks. Amplify Hosting Git CI/CD wiring remains deferred to Phase 10 (`D-07`).

## Next Phase Readiness
- Phase 2 (`02-01`, `02-02`, `02-03`) is locally complete and verified offline (`INFRA-01`, `INFRA-02`, `INFRA-03`, `INFRA-04`).
- Ready for Phase 3 (PostgreSQL Evidence Graph schema, Cognito/local persona auth adapter layer, and Delhi NCR seed data).

## Self-Check: PASSED
- Created/modified files verified in commits `2633a63`, `1853364`, and `8cd33d9`.
- `package.json`, `STATE.md`, and `ROADMAP.md` were not modified by this executor.
- Full gate (`typecheck`, `typecheck:amplify`, `lint`, `test` 12/12 files & 62/62 tests, `build`) and production HTTP smoke (`200`, `503`, `401`, port `3102` free) all passed.

---
*Phase: 02-aws-amplify-infrastructure*
*Completed: 2026-12-24*
