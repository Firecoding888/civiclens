---
phase: 03-authentication-and-database
status: human_needed
score: 7/7 requirements implemented & verified offline (3 manual/post-credential checks pending)
verified_at: 2026-12-24T13:12:30Z
requirements_verified:
  - AUTH-01
  - AUTH-02
  - AUTH-03
  - AUTH-04
  - DATA-01
  - DATA-02
  - DATA-03
decisions_verified:
  - D-01
  - D-02
  - D-03
  - D-04
  - D-05
  - D-06
  - D-07
  - D-08
  - D-09
  - D-10
  - D-11
human_verification:
  - id: HV-01
    requirement: AUTH-01
    title: Live AWS Cognito email/password lifecycle
    reason: Requires deployed ap-south-1 Cognito User Pool and generated amplify_outputs.json
    steps: Run `npx ampx sandbox`, set `AUTH_MODE=cognito`, and test Sign Up -> Confirm Code -> Sign In -> Refresh -> Sign Out on `/sign-in`, verifying `cognito:groups` mapping and absence of local demo persona cards.
  - id: HV-02
    requirement: DATA-01, DATA-02
    title: Live Aurora PostgreSQL migration and seed execution
    reason: Requires live Aurora Serverless v2 cluster/secret ARNs or local Docker PostgreSQL with PostGIS + pgvector
    steps: Run `npx drizzle-kit migrate` and `npm run seed:reset -- --postgres`, verify PostGIS `geography(Point,4326)` GiST and `vector(1024)` HNSW indexes exist, confirm multi-row self-referencing `canonical_issues.merged_into_issue_id` inserts cleanly, and verify 22 canonical issues + 54 evidence items hydrate identically.
  - id: HV-03
    requirement: AUTH-03, AUTH-04
    title: Browser visual & interactive check for /sign-in, Hindi toggle, and UserSessionPill
    reason: Visual typography (Fraunces + Noto Sans Devanagari matras), responsive 360px-390px overflow-free header, popover scrolling, and cookie reload UX require browser rendering
    steps: Open `/sign-in` in a browser, switch `EN | हिं`, click the `Resident` demo persona (`Aarav Mehta`), confirm redirect to `/dashboard`, open `UserSessionPill`, toggle `Hide Name Publicly`, confirm live preview changes to `Verified Resident` / `सत्यापित निवासी` and persists across reload, then click `Sign Out`.
---

# Phase 3 Verification: Authentication and Database

**Overall Status:** `human_needed` (zero code or security blockers found; all automated static, unit, build, seed, and live HTTP smoke checks passed offline; live Cognito, live Aurora PG migration/seed, and browser visual checks remain post-credential/manual per `03-VALIDATION.md`).

---

## Requirement Verification Matrix

| Req ID | Requirement Summary | Automated Evidence | Independent File Check | Status |
|--------|--------------------|--------------------|------------------------|--------|
| **AUTH-01** | Cognito email/password sign-up, sign-in, refresh, sign-out with `residents`/`moderators`/`analysts` groups | `cognito-server.test.ts` (5/5), `SignInClient.test.tsx` (3/3), `next build` passes without `amplify_outputs.json` | [cognito-server.ts](file:///Users/akarsh/Desktop/Project_2/src/lib/auth/cognito-server.ts) dynamically loads `amplify_outputs.json` via `node:fs`, defaults missing/unknown `cognito:groups` to `['residents']`; [SignInClient.tsx](file:///Users/akarsh/Desktop/Project_2/src/components/auth/SignInClient.tsx) dynamically imports `aws-amplify` / `aws-amplify/auth` and has no role picker in Sign Up | Verified (Live Cognito check in HV-01) |
| **AUTH-02** | Public read access, authoritative server-side session + group RBAC, UX-only `src/proxy.ts`, fail-closed production guard | `proxy.test.ts` (5/5), `authz-guard.test.ts` (3/3), `auth.test.ts` (3/3), `env.test.ts` (7/7), HTTP smoke: `/dashboard` -> `307 /sign-in?next=%2Fdashboard`, unauth `PATCH /api/auth/profile` -> `401`, `/api/public/issues` -> `200` | [proxy.ts](file:///Users/akarsh/Desktop/Project_2/src/proxy.ts) exports no `runtime`, matches `/dashboard/:path*`, `/report/:path*`, `/moderator/:path*`; [authz-guard.ts](file:///Users/akarsh/Desktop/Project_2/src/lib/auth/authz-guard.ts) enforces `401`/`403`; [env.ts](file:///Users/akarsh/Desktop/Project_2/src/lib/env.ts) fails closed when prod uses local/mock without `ALLOW_DEMO_FALLBACK=true` or lacks 32+ char `SESSION_SECRET` | **Verified** |
| **AUTH-03** | Badged local demo personas (`resident`, `moderator`, `analyst`) when `AUTH_MODE=local`, hidden in `cognito` | `local-session.test.ts` (5/5), `auth-routes.test.ts` (5/5), `SignInClient.test.tsx` (3/3), HTTP smoke: `POST /api/auth/persona` sets `HttpOnly; SameSite=lax` cookie & redirects `/dashboard` | [persona/route.ts](file:///Users/akarsh/Desktop/Project_2/src/app/api/auth/persona/route.ts) returns `404` when `AUTH_MODE !== 'local'`, `403` in prod without `ALLOW_DEMO_FALLBACK=true`; [SignInClient.tsx](file:///Users/akarsh/Desktop/Project_2/src/components/auth/SignInClient.tsx) renders `demo-personas-panel` only when `isLocalMode` | Verified (Browser check in HV-03) |
| **AUTH-04** | `"Hide Name Publicly"` toggle defaults `false`, keeps internal `userId` linked, masks public DTOs to `"Verified Resident"` / `"सत्यापित निवासी"` | `public-dto.test.ts` (5/5), `auth-routes.test.ts` (5/5), HTTP smoke: `PATCH /api/auth/profile` `true` -> `false` (`200`) | [schema.ts](file:///Users/akarsh/Desktop/Project_2/src/db/schema.ts) defaults `hide_name_publicly` to `false`; [public-dto.ts](file:///Users/akarsh/Desktop/Project_2/src/core/domain/public-dto.ts) implements `maskAuthorName()` (EN/HI); [UserSessionPill.tsx](file:///Users/akarsh/Desktop/Project_2/src/components/layout/UserSessionPill.tsx) renders accessible `role="switch"` toggle + live preview | Verified (Browser check in HV-03) |
| **DATA-01** | Non-destructive 9-table Evidence Graph schema with `geography(Point, 4326)` + GiST, `vector(1024)` + HNSW + `embedding_model`, Open311 `open`/`closed`, `UNIQUE(user_id, canonical_issue_id)` | `schema.test.ts` (14/14) | [schema.ts](file:///Users/akarsh/Desktop/Project_2/src/db/schema.ts) defines all 9 tables & 10 enums; [0000_extensions.sql](file:///Users/akarsh/Desktop/Project_2/drizzle/0000_extensions.sql) enables `pgcrypto`, `postgis`, `vector`; [0001_evidence_graph.sql](file:///Users/akarsh/Desktop/Project_2/drizzle/0001_evidence_graph.sql) emits unquoted `geography(Point,4326)`, `USING gist`, `USING hnsw ("embedding" vector_cosine_ops)`, `embedding_model`, `version`, and `issue_confirmations_user_issue_uidx` | Verified (Live PG migrate in HV-02) |
| **DATA-02** | Shared deterministic Delhi NCR seed (22 canonical issues, 54 evidence items, 6 hubs, `dl-rd-001`, merged cluster, borderline duplicate, reopened story) | `delhi-ncr.test.ts` (5/5), `local-store.test.ts` (3/3), independent `tsx` seed invariant run | [delhi-ncr.ts](file:///Users/akarsh/Desktop/Project_2/src/core/seed/delhi-ncr.ts) verified live: `totalCanonicalIssues: 22`, `activeIssues: 21`, `evidenceItems: 54`, `userProfiles: 5`, `defaultHiddenProfiles: 0`, `hubCount: 6`, `dlRd001Present: true`, `dlRd001EvidenceCount: 3`, `mergedCount: 1`, `issueMergesCount: 1`, `borderlineCount: 1`, `reopenedCount: 1` (`hr-rd-006`), `internalTimelineEvents: 4`, `externalAssetUrls: 0`, `embeddingDims: 1024` (`local-seeded-v1`) | Verified (Live PG seed in HV-02) |
| **DATA-03** | Unauthenticated endpoints return strictly PII-stripped DTOs and filter `issue_timeline_events` to `visibility='public'` only | `public-dto.test.ts` (5/5), `public-issues.test.ts` (3/3), HTTP smoke: `GET /api/public/issues` clean of `email`, `cognitoSub`, `reporterId`, `internalNote`, `INTERNAL-TRIAGE-NOTE-ONLY`, `s3Key` | [public-dto.ts](file:///Users/akarsh/Desktop/Project_2/src/core/domain/public-dto.ts) uses Zod `.strict()` allowlists; both [local/index.ts](file:///Users/akarsh/Desktop/Project_2/src/core/adapters/local/index.ts) and [postgres/index.ts](file:///Users/akarsh/Desktop/Project_2/src/core/adapters/postgres/index.ts) filter `visibility = 'public'` and resolve `mergedIntoIssueId` UUID -> `publicKey` slug | **Verified** |

---

## Decision Verification Matrix (`D-01`–`D-11`)

| Decision | Summary | File Evidence | Status |
|----------|---------|---------------|--------|
| **D-01** | Split-card `/sign-in` (Sign In / Sign Up tabs left, badged Demo Persona cards right only in `AUTH_MODE=local`) | [SignInClient.tsx](file:///Users/akarsh/Desktop/Project_2/src/components/auth/SignInClient.tsx), [sign-in/page.tsx](file:///Users/akarsh/Desktop/Project_2/src/app/sign-in/page.tsx) | Verified |
| **D-02** | Role-smart redirect with open-redirect guard (`residents`->`/dashboard`, `moderators`->`/moderator`, `analysts`->`/map`) | [auth.ts](file:///Users/akarsh/Desktop/Project_2/src/core/domain/auth.ts) (`ROLE_DEFAULT_ROUTES`, `sanitizeNextPath`), HTTP smoke verified `next=https://evil.example/phish` -> `/dashboard` | Verified |
| **D-03** | HMAC-SHA256 `HttpOnly`, `SameSite=Lax`, HTTPS-gated `Secure`, fail-closed `SESSION_SECRET` + visible user pill & Sign Out | [local-session.ts](file:///Users/akarsh/Desktop/Project_2/src/lib/auth/local-session.ts), [env.ts](file:///Users/akarsh/Desktop/Project_2/src/lib/env.ts), [UserSessionPill.tsx](file:///Users/akarsh/Desktop/Project_2/src/components/layout/UserSessionPill.tsx), [PublicHeader.tsx](file:///Users/akarsh/Desktop/Project_2/src/components/layout/PublicHeader.tsx), [DashboardShell.tsx](file:///Users/akarsh/Desktop/Project_2/src/components/layout/DashboardShell.tsx) | Verified |
| **D-04** | `src/proxy.ts` UX-only (Next.js 16 Node.js runtime, no `middleware.ts`, no `config.runtime`) + authoritative `AuthzGuard` | [proxy.ts](file:///Users/akarsh/Desktop/Project_2/src/proxy.ts), [authz-guard.ts](file:///Users/akarsh/Desktop/Project_2/src/lib/auth/authz-guard.ts); confirmed no `middleware.ts` exists | Verified |
| **D-05** | `"Hide Name Publicly"` defaults `false`, toggleable in user pill, internal `userId` linked, masks to `"Verified Resident"` / `"सत्यापित निवासी"` | [schema.ts](file:///Users/akarsh/Desktop/Project_2/src/db/schema.ts), [public-dto.ts](file:///Users/akarsh/Desktop/Project_2/src/core/domain/public-dto.ts), [UserSessionPill.tsx](file:///Users/akarsh/Desktop/Project_2/src/components/layout/UserSessionPill.tsx) | Verified |
| **D-06** | Unauthenticated endpoints return strictly PII-stripped DTOs + `visibility = 'public'` filter | [public-dto.ts](file:///Users/akarsh/Desktop/Project_2/src/core/domain/public-dto.ts), [postgres/index.ts](file:///Users/akarsh/Desktop/Project_2/src/core/adapters/postgres/index.ts), [local/index.ts](file:///Users/akarsh/Desktop/Project_2/src/core/adapters/local/index.ts), [public/issues/route.ts](file:///Users/akarsh/Desktop/Project_2/src/app/api/public/issues/route.ts) | Verified |
| **D-07** | Local fallback persists under gitignored `.local-data/civiclens-db.json` with atomic temp+rename & `seed:reset` | [store.ts](file:///Users/akarsh/Desktop/Project_2/src/core/adapters/local/store.ts); `git check-ignore` confirmed `.gitignore:11:.local-data/` | Verified |
| **D-08** | Drizzle ORM with dual driver (`aws-data-api/pg` + `node-postgres`) | [src/db/index.ts](file:///Users/akarsh/Desktop/Project_2/src/db/index.ts), [drizzle.config.ts](file:///Users/akarsh/Desktop/Project_2/drizzle.config.ts), [package.json](file:///Users/akarsh/Desktop/Project_2/package.json) (`drizzle-orm: 0.45.4`, `pg: 8.23.1`) | Verified |
| **D-09** | 9-table non-destructive Evidence Graph, `geography(Point,4326)` + GiST, `vector(1024)` + HNSW + `embedding_model`, Open311 `open`/`closed`, `version`, `UNIQUE(user_id, canonical_issue_id)` | [schema.ts](file:///Users/akarsh/Desktop/Project_2/src/db/schema.ts), [custom-types.ts](file:///Users/akarsh/Desktop/Project_2/src/db/custom-types.ts), [0001_evidence_graph.sql](file:///Users/akarsh/Desktop/Project_2/drizzle/0001_evidence_graph.sql) | Verified |
| **D-10** | Single shared deterministic Delhi NCR seed (`22` issues, `54` evidence items, 6 hubs, `dl-rd-001`, merged cluster, borderline duplicate, reopened story) | [delhi-ncr.ts](file:///Users/akarsh/Desktop/Project_2/src/core/seed/delhi-ncr.ts), [scripts/seed.ts](file:///Users/akarsh/Desktop/Project_2/scripts/seed.ts) | Verified |
| **D-11** | Seed media uses clean local SVG evidence previews under `public/seed-evidence/` (zero external image URLs) | Verified 5 SVGs (`pothole`, `garbage`, `water-leak`, `streetlight`, `drainage`) and `externalAssetUrls: 0` | Verified |

---

## ASVS L1 Security & Project Hygiene Audit

| Check | Result | Notes |
|-------|--------|-------|
| Fail-closed `SESSION_SECRET` (`>= 32` chars in prod `AUTH_MODE=local`) | PASS | Enforced in both [env.ts](file:///Users/akarsh/Desktop/Project_2/src/lib/env.ts) (even when `ALLOW_DEMO_FALLBACK=true`) and [local-session.ts](file:///Users/akarsh/Desktop/Project_2/src/lib/auth/local-session.ts); `amplify.yml` excludes `SESSION_SECRET` |
| Constant-time HMAC verification (`timingSafeEqual`) | PASS | `local-session.ts` hashes both provided & expected base64url signatures with SHA-256 before `timingSafeEqual` |
| `AuthzGuard` on writes/profile endpoints | PASS | `PATCH /api/auth/profile` calls `requireSession()` first; returns `401`/`403` with `Cache-Control: no-store` |
| `src/proxy.ts` UX-only, no `config.runtime`, no `middleware.ts` | PASS | No `middleware.ts` or `src/middleware.ts`; no `runtime` export in `src/proxy.ts` |
| No static `amplify_outputs.json` import; gitignored | PASS | Loaded dynamically via `node:fs`; `.gitignore:22:amplify_outputs*.json` |
| No `.eslintrc.*` / ESLint 9 flat config | PASS | None found |
| No `dangerouslySetInnerHTML` | PASS | None found in `src/` |
| No `NEXT_PUBLIC_` secrets | PASS | Only non-secret `NEXT_PUBLIC_COGNITO_{USER_POOL_ID,USER_POOL_CLIENT_ID,REGION}` fallback refs in `cognito-server.ts` |
| PII stripping + `visibility='public'` filter | PASS | Zod `.strict()` allowlist in `public-dto.ts` + SQL `eq(issueTimelineEvents.visibility, 'public')` + local store filter |
| Open-redirect sanitizer | PASS | `sanitizeNextPath` blocks protocol-relative `//`, `\`, control chars, and encoded `%2f`/`%5c`/`%0d`/`%0a`; verified live via smoke test |
| Unquoted `geography(Point,4326)` in SQL DDL | PASS | Both `canonical_issues` and `reports` emit unquoted `"location" geography(Point,4326) NOT NULL` in `0001_evidence_graph.sql` |
| `UUID_RE` guards on PG UUID lookups | PASS | Present in `postgres/index.ts` and `local/index.ts` |
| `server-only` vs CLI-safe module separation | PASS | Present on all 8 server modules (`db/index`, `env`, `local-session`, `cognito-server`, `session`, `authz-guard`, `adapters/index`, `adapters/postgres/index`); absent from all 5 CLI modules (`custom-types`, `schema`, `seed/delhi-ncr`, `local/store`, `scripts/seed`) |
| `data-lenis-prevent` on overlays/scrollable drawers | PASS | Present on `UserSessionPill` `PopoverContent` and `DashboardShell` sidebar/drawer scroll containers |
| `48px` mobile hit targets (`min-h-12`) | PASS | Present across `SignInClient`, `UserSessionPill`, `PublicHeader`, and `DashboardShell` mobile triggers/actions |
| `400`/`600` font weights only; no `max(1.5` | PASS | Zero matches for `font-(medium|bold|extrabold|black|light|thin)` in `src/components/ui/`, `src/components/auth/`, `UserSessionPill.tsx`, or `src/app/sign-in/`; zero `max(1.5` matches |
| No `overflow-hidden` on sticky ancestors | PASS | Zero matches in `src/app/sign-in/`, `src/components/auth/`, or `src/components/layout/` (uses `overflow-x-clip`) |

---

## Verification Command Outputs

### Static Checks, Lint, and Tests
```text
npm run typecheck         -> exit 0 (tsc --noEmit)
npm run typecheck:amplify -> exit 0 (tsc --noEmit -p amplify/tsconfig.json)
npm run lint              -> exit 0 (eslint, 0 errors, 0 warnings)
npm test                  -> exit 0 (24 test files passed, 121/121 tests passed, 1.47s)
```

### Seed Invariants (`npx tsx`)
```json
{
  "totalCanonicalIssues": 22,
  "activeIssues": 21,
  "evidenceItems": 54,
  "userProfiles": 5,
  "defaultHiddenProfiles": 0,
  "hubCount": 6,
  "hubs": [
    "Connaught Place",
    "Lajpat Nagar",
    "Rohini Sector 7",
    "Dwarka Sector 10",
    "Sector 62 Noida",
    "Gurugram DLF Phase 3"
  ],
  "dlRd001Present": true,
  "dlRd001EvidenceCount": 3,
  "dlRd001Highlight": true,
  "mergedCount": 1,
  "issueMergesCount": 1,
  "borderlineCount": 1,
  "reopenedCount": 1,
  "reopenedKeys": ["hr-rd-006"],
  "internalTimelineEvents": 4,
  "externalAssetUrls": 0,
  "embeddingDims": 1024,
  "embeddingModel": "local-seeded-v1"
}
```

### Production Build (`npm run build`)
- `next build` (Next.js 16.5.3 Turbopack): **PASSED (exit 0)**, all routes dynamic (`ƒ`), `ƒ Proxy (Middleware)` active.

### Live HTTP Smoke Checks (`next start`, port `3104`, `NODE_ENV=production`, `AUTH_MODE=local`, `ALLOW_DEMO_FALLBACK=true`, ephemeral 32-byte `SESSION_SECRET`)
1. `GET /sign-in` -> `200`, contains `Aarav Mehta`
2. `GET /api/public/issues` -> `200`, `issues: 21`, `totalEvidence: 54`, PII check `CLEAN`
3. `GET /api/public/issues/dl-rd-001` -> `200`
4. `GET /api/public/issues/invalid!!id` -> `400`
5. `GET /dashboard` (unauth) -> `307`, `location: /sign-in?next=%2Fdashboard`
6. `PATCH /api/auth/profile` (unauth) -> `401`
7. `POST /api/auth/persona` (`{"persona":"resident","next":"https://evil.example/phish"}`) -> `200`, `HttpOnly; SameSite=lax` cookie, `redirectTo: /dashboard`, `email present: false`
8. `GET /api/auth/session` (auth) -> `200`, `displayName: "Aarav Mehta"`, `hideNamePublicly: false`
9. `PATCH /api/auth/profile` (auth) -> `200` (`true`), then restored `200` (`false`)
10. `POST /api/auth/sign-out` -> `200`, clears `civiclens-session` with `Max-Age=0`
11. `GET /api/health` -> `200`

---

## Non-Blocking Observations (Track for Later Phases)

1. **Turbopack dynamic `node:fs` tracing warnings (4 warnings during `next build`):** `src/core/adapters/local/store.ts` (`existsSync`/`readFileSync`) and `src/lib/auth/cognito-server.ts` (`existsSync`/`readFileSync`) emit non-blocking warnings about dynamic filesystem access tracing the whole project. Worth resolving (e.g., `/*turbopackIgnore: true*/` or scoped paths) before Phase 10 Amplify Hosting deployment to protect the ~220 MB SSR bundle limit.
2. **`scripts/seed.ts` explicit PG flag fallback:** Lines 281–286 fall back silently to local JSON seeding if `--postgres` or `DATA_SOURCE=aws` is set without `DATABASE_URL` or `AURORA_*` env vars. Consider throwing explicitly when `--postgres` / `DATA_SOURCE=aws` is passed without Postgres config during Phase 10 demo hygiene hardening.
3. **Pre-existing Vitest config notice:** `vitest.config.ts` emits the non-blocking ESM-in-CommonJS Vite warning (pre-existing repo config).

---

## Conclusion

Phase 3 meets every code, schema, seed, RBAC, privacy, and ASVS L1 security requirement verified offline. Marking `status: human_needed` solely for the 3 post-credential / browser checks (`HV-01`, `HV-02`, `HV-03`) defined in `03-VALIDATION.md`. Ready to proceed with Phase 4 while post-credential checks wait for AWS/browser validation.
