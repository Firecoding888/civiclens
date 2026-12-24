---
phase: 03-authentication-and-database
plan: 03
subsystem: auth
tags: [auth, cognito, hmac-sha256, cookies, rbac, proxy, open-redirect, nextjs-16, vitest]

requires:
  - phase: 03-authentication-and-database
    plan: 01
    provides: 9-table Drizzle Evidence Graph schema and dual-driver PostgreSQL factory
  - phase: 03-authentication-and-database
    plan: 02
    provides: Deterministic Delhi NCR seed (DEMO_PERSONA_IDS), atomic local store, Drizzle Postgres profile ops, and AuthPort extensions
provides:
  - Fail-closed SESSION_SECRET validation in src/lib/env.ts for production AUTH_MODE=local (>= 32 chars)
  - Shared auth domain helpers (UserRole, ROLE_DEFAULT_ROUTES, PublicSessionUserSchema, LOCAL_DEMO_PERSONAS, getPrimaryRole, getRoleHomePath, sanitizeNextPath)
  - HMAC-SHA256 signed HttpOnly local session cookies (civiclens-session, SameSite=Lax, HTTPS-gated Secure, 7-day TTL, SHA-256 + timingSafeEqual)
  - Runtime-safe Amplify Gen 2 Cognito server runner (dynamic node:fs amplify_outputs.json loader, least-privilege default residents group, non-secret getPublicCognitoConfig)
  - Unified server session resolver and authoritative AuthzGuard (401/403 AuthzError)
  - AUTH_MODE=cognito adapter binding in src/core/adapters/index.ts (keeping AI_MODE=bedrock and STORAGE_MODE=s3 explicit throws)
  - Next.js 16 UX-only src/proxy.ts (Node.js runtime, no runtime export) protecting /dashboard/:path*, /report/:path*, /moderator/:path*
  - Auth API routes: POST /api/auth/persona, POST /api/auth/sign-out, GET /api/auth/session, PATCH /api/auth/profile
affects: [03-04, 04-resident-dashboard, 05-map-intelligence, 06-ai-reporting, 07-deduplication, 08-accountability-timeline, 09-moderator-dashboard]

tech-stack:
  added: []
  patterns:
    - "Dual-mode AuthPort dispatching on AUTH_MODE=local|cognito without static amplify_outputs.json imports"
    - "HMAC-SHA256 HttpOnly cookie verification via SHA-256 digest timingSafeEqual with zero hardcoded production secrets"
    - "UX-only Next.js 16 src/proxy.ts paired with authoritative server-side AuthzGuard (requireSession/requireRole/assertOwnerOrRole)"
    - "Strict Zod allowlist PublicSessionUserSchema excluding email from client pill payloads"

key-files:
  created:
    - src/core/domain/auth.ts
    - src/lib/auth/local-session.ts
    - src/lib/auth/cognito-server.ts
    - src/lib/auth/session.ts
    - src/lib/auth/authz-guard.ts
    - src/proxy.ts
    - src/app/api/auth/persona/route.ts
    - src/app/api/auth/sign-out/route.ts
    - src/app/api/auth/session/route.ts
    - src/app/api/auth/profile/route.ts
    - src/core/domain/__tests__/auth.test.ts
    - src/lib/auth/__tests__/local-session.test.ts
    - src/lib/auth/__tests__/cognito-server.test.ts
    - src/lib/auth/__tests__/authz-guard.test.ts
    - src/__tests__/proxy.test.ts
    - src/app/api/auth/__tests__/auth-routes.test.ts
  modified:
    - src/lib/env.ts
    - .env.example
    - src/core/adapters/index.ts
    - src/lib/__tests__/env.test.ts
    - src/core/__tests__/adapters.test.ts

key-decisions:
  - "Enforced fail-closed SESSION_SECRET (>= 32 chars) in parseAppEnv() unconditionally whenever NODE_ENV=production and AUTH_MODE=local (even when AUTH_MODE is defaulted and ALLOW_DEMO_FALLBACK=true), updating the pre-existing env.test.ts fallback assertion rather than introducing a bypass"
  - "Kept src/proxy.ts free of server-only/node:crypto imports by declaring LOCAL_SESSION_COOKIE locally and matching Cognito idToken cookies with .+ to support dotted email usernames"
  - "Kept amplify_outputs.json dynamically loaded via node:fs inside src/lib/auth/cognito-server.ts so next build succeeds before Amplify sandbox outputs exist"
  - "Defaulted missing or unrecognized cognito:groups claims strictly to lowest-privilege ['residents'] and kept email out of PublicSessionUserSchema"

patterns-established:
  - "All write/private API routes call requireSession() / requireRole() first and return 401/403 with Cache-Control: no-store"
  - "Open-redirect defense via sanitizeNextPath() is applied before issuing every post-sign-in redirect"
  - "Persona login (POST /api/auth/persona) returns 404 when AUTH_MODE !== 'local' and 403 in production without ALLOW_DEMO_FALLBACK=true"

requirements-completed:
  - AUTH-01
  - AUTH-02
  - AUTH-03
  - AUTH-04

duration: 4min
completed: 2026-12-24
---

# Phase 03 Plan 03: Dual-Mode Auth, AuthzGuard, Next.js 16 Proxy & Auth APIs Summary

**HMAC-SHA256 local demo session cookies with fail-closed `SESSION_SECRET`, dynamic Amplify Gen 2 Cognito server runner, open-redirect guard, authoritative `AuthzGuard` RBAC, Next.js 16 UX-only `src/proxy.ts`, and `/api/auth/{persona,sign-out,session,profile}` endpoints**

## Performance

- **Duration:** ~4 min
- **Started:** 2026-12-24T13:03:30Z
- **Completed:** 2026-12-24T13:07:00Z
- **Tasks:** 4
- **Files modified:** 21

## Accomplishments
- Extended `src/lib/env.ts` with optional trimmed `SESSION_SECRET` and a fail-closed production guard requiring `SESSION_SECRET` (`>= 32` chars) whenever `AUTH_MODE=local` (even when `ALLOW_DEMO_FALLBACK=true`), updated `.env.example` without touching `amplify.yml`, and authored `src/core/domain/auth.ts` (`ROLE_DEFAULT_ROUTES`, `LOCAL_DEMO_PERSONAS`, `PublicSessionUserSchema`, `getPrimaryRole`, `getRoleHomePath`, `sanitizeNextPath`).
- Implemented server-only auth modules: `src/lib/auth/local-session.ts` (HMAC-SHA256 signing/verification using SHA-256 + `timingSafeEqual`, HTTPS-gated `Secure`, 7-day TTL, ephemeral dev-only secret fallback), `src/lib/auth/cognito-server.ts` (dynamic `node:fs` `amplify_outputs.json` loader, non-secret `getPublicCognitoConfig`, least-privilege `['residents']` default for missing `cognito:groups`), `src/lib/auth/session.ts` (mode-dispatched session enrichment with `hideNamePublicly`), `src/lib/auth/authz-guard.ts` (`AuthzError`, `requireSession`, `requireRole`, `assertOwnerOrRole`), and bound `AUTH_MODE=cognito` in `src/core/adapters/index.ts` (leaving `AI_MODE=bedrock` and `STORAGE_MODE=s3` throwing explicitly).
- Created Next.js 16 UX-only `src/proxy.ts` (no `config.runtime` export, scoped to `/dashboard/:path*`, `/report/:path*`, `/moderator/:path*`, supporting both local and dotted-username Cognito cookies) and all 4 auth API routes (`POST /api/auth/persona`, `POST /api/auth/sign-out`, `GET /api/auth/session`, `PATCH /api/auth/profile`).
- Added 6 focused Vitest unit test suites plus updated `src/core/__tests__/adapters.test.ts` (and `src/lib/__tests__/env.test.ts`) — 8/8 suites, 43/43 tests passing with clean `typecheck` and `lint`.

## Task Commits

Each task was committed atomically:

1. **Task 1: Extend env.ts with fail-closed SESSION_SECRET, update .env.example, and author auth domain helpers** - `271b3ff` (feat)
2. **Task 2: Implement local HMAC session cookies, runtime-safe Cognito server runner, unified session resolver, AuthzGuard, and bind AUTH_MODE=cognito** - `0e293b5` (feat)
3. **Task 3: Create Next.js 16 UX-only src/proxy.ts and all 4 auth API routes** - `72419e3` (feat)
4. **Task 4: Author auth, session, Cognito, AuthzGuard, proxy, and route tests** - `35a0973` (test)

## Verification Output

- **Task 1:** `npx vitest run src/lib/__tests__/env.test.ts && npm run typecheck` — 7/7 passed, `tsc --noEmit` exited 0.
- **Task 2:** `npm run typecheck` — exited 0.
- **Task 3:** `npm run typecheck` — exited 0.
- **Task 4 & full gate:** `npx vitest run src/core/domain/__tests__/auth.test.ts src/lib/auth/__tests__/local-session.test.ts src/lib/auth/__tests__/cognito-server.test.ts src/lib/auth/__tests__/authz-guard.test.ts src/__tests__/proxy.test.ts src/app/api/auth/__tests__/auth-routes.test.ts src/core/__tests__/adapters.test.ts src/lib/__tests__/env.test.ts && npm run typecheck && npm run lint`
  - `src/core/domain/__tests__/auth.test.ts` — 3/3 passed
  - `src/lib/__tests__/env.test.ts` — 7/7 passed
  - `src/__tests__/proxy.test.ts` — 5/5 passed
  - `src/lib/auth/__tests__/local-session.test.ts` — 5/5 passed
  - `src/lib/auth/__tests__/cognito-server.test.ts` — 5/5 passed
  - `src/lib/auth/__tests__/authz-guard.test.ts` — 3/3 passed
  - `src/app/api/auth/__tests__/auth-routes.test.ts` — 5/5 passed
  - `src/core/__tests__/adapters.test.ts` — 10/10 passed
  - **Total: 8 test files, 43/43 tests passed** (706ms)
  - `npm run typecheck` — exited 0
  - `npm run lint` — exited 0

## Files Created/Modified
- `src/lib/env.ts` - Added `SESSION_SECRET` schema field and fail-closed production check for `AUTH_MODE=local`.
- `.env.example` - Documented commented `SESSION_SECRET=` and runtime `amplify_outputs.json` loading.
- `src/core/domain/auth.ts` - Role constants, strict `PublicSessionUserSchema`, demo persona metadata, `getPrimaryRole`, `getRoleHomePath`, `sanitizeNextPath`.
- `src/lib/auth/local-session.ts` - HMAC-SHA256 cookie token signer/verifier with `timingSafeEqual` on SHA-256 digests and HTTPS-gated `Secure`.
- `src/lib/auth/cognito-server.ts` - Dynamic `amplify_outputs.json` loader, non-secret `getPublicCognitoConfig`, `extractCognitoSessionFromTokens`, `getCognitoServerSession`, `createCognitoAuthPort`.
- `src/lib/auth/session.ts` - `getServerSession` / `getServerSessionSummary` dispatching on `AUTH_MODE` and enriching `hideNamePublicly`.
- `src/lib/auth/authz-guard.ts` - `AuthzError`, `requireSession`, `requireRole`, `assertOwnerOrRole`.
- `src/core/adapters/index.ts` - Bound `AUTH_MODE=cognito` while keeping `AI_MODE=bedrock` and `STORAGE_MODE=s3` throwing explicitly.
- `src/proxy.ts` - Next.js 16 UX-only redirect proxy for protected routes (no `config.runtime`).
- `src/app/api/auth/persona/route.ts` - One-click local persona sign-in endpoint (returns `404` when `AUTH_MODE !== 'local'`).
- `src/app/api/auth/sign-out/route.ts` - Clears `civiclens-session` cookie with `Max-Age=0`.
- `src/app/api/auth/session/route.ts` - Returns `no-store` `{ user, authMode }` summary.
- `src/app/api/auth/profile/route.ts` - Authenticated `PATCH` endpoint persisting `hideNamePublicly`.
- `src/core/domain/__tests__/auth.test.ts`, `src/lib/auth/__tests__/local-session.test.ts`, `src/lib/auth/__tests__/cognito-server.test.ts`, `src/lib/auth/__tests__/authz-guard.test.ts`, `src/__tests__/proxy.test.ts`, `src/app/api/auth/__tests__/auth-routes.test.ts`, `src/core/__tests__/adapters.test.ts`, `src/lib/__tests__/env.test.ts` - Test coverage for all auth invariants.

## Decisions Made
- Kept `src/proxy.ts` decoupled from `server-only` / `node:crypto` modules by declaring the cookie name constant directly in `proxy.ts`.
- Used strict `.strict()` Zod schemas on all auth API request bodies and `PublicSessionUserSchema`.
- Did not touch `amplify.yml` so `SESSION_SECRET` is never written into `.env.production` or plain env maps.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug / Contradictory Test Assumption] Updated pre-existing `fallbackEnv` test in `src/lib/__tests__/env.test.ts` and `src/core/__tests__/adapters.test.ts`**
- **Found during:** Task 1 (`npx vitest run src/lib/__tests__/env.test.ts`)
- **Issue:** Plan Task 1 stated both "Existing `src/lib/__tests__/env.test.ts` passes unchanged" AND "`parseAppEnv({ NODE_ENV: 'production', AUTH_MODE: 'local', ALLOW_DEMO_FALLBACK: 'true' })` throws when `SESSION_SECRET` is absent or `< 32` chars". In reality, `src/lib/__tests__/env.test.ts` line 56 called `parseAppEnv({ NODE_ENV: 'production', ALLOW_DEMO_FALLBACK: 'true' })` (which defaults `AUTH_MODE` to `'local'` with no `SESSION_SECRET`), and `src/core/__tests__/adapters.test.ts` line 54 passed `AUTH_MODE: 'local'` with no `SESSION_SECRET`.
- **Fix:** Enforced the strict fail-closed `SESSION_SECRET` guard in `src/lib/env.ts` without any bypass for defaulted `AUTH_MODE`, and updated both test cases to pass a 32+ char test `SESSION_SECRET` (plus added explicit throw assertions for missing and short `SESSION_SECRET` in `env.test.ts`). The `AUTH_MODE: 'cognito'` live AWS test continues passing without `SESSION_SECRET`.
- **Files modified:** `src/lib/__tests__/env.test.ts`, `src/core/__tests__/adapters.test.ts`
- **Verification:** `npx vitest run src/lib/__tests__/env.test.ts src/core/__tests__/adapters.test.ts` passed (17/17 tests).
- **Committed in:** `271b3ff` (env.test.ts), `35a0973` (adapters.test.ts)

---

**Total deviations:** 1 auto-fixed (1 Rule 1 bug/contradiction between plan requirement and pre-existing test).
**Impact on plan:** Preserved strict fail-closed security on `SESSION_SECRET` in production without leaving a default-`AUTH_MODE` bypass. No scope creep.

## Issues Encountered
- Pre-existing non-blocking Vite ESM config warning for `vitest.config.ts` emitted by Vitest 5 (unchanged repo config).

## User Setup Required
None for `AUTH_MODE=local` in development/test. For production with `AUTH_MODE=local`, set `SESSION_SECRET` (`>= 32` random characters) in the server runtime secret store (never in `amplify.yml` or `NEXT_PUBLIC_*`). For `AUTH_MODE=cognito`, deploy/sandbox Amplify Gen 2 so `amplify_outputs.json` is generated.

## Next Phase Readiness
- Dual-mode server auth, `AuthzGuard`, `src/proxy.ts`, and `/api/auth/*` endpoints are ready for Plan 03-04 (split-card `/sign-in` UI, `UserSessionMenu` pill in `PublicHeader` and `DashboardShell`, privacy toggle UI, and full Phase 3 verification gate).

## Self-Check: PASSED

- All 21 created/modified files exist on disk and are committed cleanly in `271b3ff`, `0e293b5`, `72419e3`, and `35a0973`.
- `npm run typecheck`, `npm run lint`, and all 8 Vitest test suites (43/43 tests) passed.
- `.planning/STATE.md`, `.planning/ROADMAP.md`, and `amplify.yml` were not modified by this executor.
- `.local-data/` remains reset, gitignored, and uncommitted.

---
*Phase: 03-authentication-and-database*
*Completed: 2026-12-24*
