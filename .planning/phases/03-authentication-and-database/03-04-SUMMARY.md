---
phase: 03-authentication-and-database
plan: 04
subsystem: ui
tags: [auth, sign-in, cognito, demo-personas, privacy-toggle, i18n, ssr-hydration, radix, nextjs-16, vitest]

requires:
  - phase: 03-authentication-and-database
    plan: 02
    provides: Deterministic Delhi NCR seed (22 issues, 54 evidence items, 3 demo personas) and PII-stripped /api/public/issues endpoints
  - phase: 03-authentication-and-database
    plan: 03
    provides: Dual-mode AuthPort, local HMAC-SHA256 session cookies, Cognito server runner, src/proxy.ts, and /api/auth/{persona,sign-out,session,profile} routes
provides:
  - Bilingual EN/HI auth and privacy i18n dictionary keys (including 'Verified Resident' / 'सत्यापित निवासी')
  - SSR-hydrated AuthSessionProvider wired into Providers and RootLayout with zero SSR flash
  - UserSessionPill displaying role badge, accessible 'Hide Name Publicly' toggle (PATCH /api/auth/profile), live public preview, workspace link, and Sign Out button across PublicHeader and DashboardShell
  - Split-card /sign-in UI with Radix Sign In / Sign Up tabs, Cognito confirmation code step, and conditional one-click Demo Persona cards (strictly hidden in AUTH_MODE=cognito)
  - Component tests verifying persona visibility rules, POST /api/auth/persona dispatch, no role picker in Sign Up, and missing Cognito config handling
  - Green Phase 3 full verification gate (typecheck, typecheck:amplify, lint, 24 Vitest suites / 121 tests, next build) and live HTTP smoke suite
affects: [04-resident-dashboard, 05-map-intelligence, 06-ai-reporting, 07-deduplication, 08-accountability-timeline, 09-moderator-dashboard]

tech-stack:
  added: []
  patterns:
    - "SSR getServerSessionSummary() hydration into AuthSessionProvider inside RootLayout with render-phase prop sync (React 19 react-hooks/set-state-in-effect safe)"
    - "Compact mobile-safe UserSessionPill hidden on narrow header rows and mirrored inside mobile Sheets so EN | हिं stays visible without horizontal overflow"
    - "Lazy dynamic import of aws-amplify and aws-amplify/auth inside SignInClient and UserSessionPill so local mode and builds stay decoupled from Cognito"

key-files:
  created:
    - src/components/providers/AuthSessionProvider.tsx
    - src/components/layout/UserSessionPill.tsx
    - src/components/auth/SignInClient.tsx
    - src/components/auth/__tests__/SignInClient.test.tsx
  modified:
    - src/lib/i18n/dictionaries.ts
    - src/components/providers/Providers.tsx
    - src/app/layout.tsx
    - src/components/layout/PublicHeader.tsx
    - src/components/layout/DashboardShell.tsx
    - src/app/sign-in/page.tsx

key-decisions:
  - "Synced initialUser/initialAuthMode props during render (keyed via JSON serialization) inside AuthSessionProvider instead of useEffect to satisfy React 19 ESLint react-hooks/set-state-in-effect without cascading renders"
  - "Rendered UserSessionPill in md+/sm+ header right clusters and inside mobile Sheet drawers (PublicHeader & DashboardShell) so 360-390px screens keep EN | हिं directly visible with zero horizontal overflow"
  - "Sanitized ?next= on both server (src/app/sign-in/page.tsx) and client (SignInClient.tsx) via sanitizeNextPath() and omitted any role selector from the Sign Up tab"
  - "Applied explicit data-[state=active]:* utilities on Radix TabsTrigger inside SignInClient so active tab contrast renders crisply without modifying shared shadcn primitive tabs.tsx"

patterns-established:
  - "UI strictly follows 01-UI-SPEC.md tokens: Fraunces / Plus Jakarta Sans / Noto Sans Devanagari, 4 sizes / 2 weights (400/600), line-height >= 1.5 Devanagari protection, 48px mobile hit targets, and data-lenis-prevent on overlays/drawers"
  - "Only PublicSessionUser (no tokens, no email, no cognitoSub, no SESSION_SECRET) is hydrated into client context"

requirements-completed:
  - AUTH-01
  - AUTH-02
  - AUTH-03
  - AUTH-04
  - DATA-03

duration: 4min
completed: 2026-12-24
---

# Phase 03 Plan 04: Split-Card `/sign-in` UI, `UserSessionPill` & Phase 3 Verification Summary

**Bilingual EN/HI `/sign-in` split-card UI (Cognito tabs + conditional local Demo Persona cards), SSR-hydrated `AuthSessionProvider`, `UserSessionPill` with `"Hide Name Publicly"` privacy toggle across both shells, and green full-suite + live HTTP smoke verification**

## Performance

- **Duration:** ~4 min
- **Started:** 2026-12-24T13:07:06Z
- **Completed:** 2026-12-24T13:11:10Z
- **Tasks:** 4
- **Files modified:** 10

## Accomplishments
- Extended `src/lib/i18n/dictionaries.ts` with complete EN/HI `auth` keys (including `'Verified Resident'` / `'सत्यापित निवासी'`), created `AuthSessionProvider` (`'use client'`), made `Providers` accept optional `initialSession`/`authMode` (preserving backwards compatibility), and hydrated `getServerSessionSummary()` in `src/app/layout.tsx` via `Promise.all`.
- Built `src/components/layout/UserSessionPill.tsx` with role-tinted pill (`residents` Mint, `moderators` Blue, `analysts` Orange), Radix Popover (`data-lenis-prevent`), accessible `"Hide Name Publicly"` `role="switch"` toggle calling `PATCH /api/auth/profile` with live public preview and `sonner` feedback, workspace quick-link, and `Sign Out` button (`POST /api/auth/sign-out` + dynamic Cognito `signOut()` when in `cognito` mode). Integrated into `PublicHeader` and `DashboardShell` (plus `data-lenis-prevent` on the mobile drawer scroll wrapper).
- Replaced `/sign-in` placeholder with split-card `SignInClient.tsx` and Server Component `src/app/sign-in/page.tsx`: email/password Sign In & Sign Up tabs (plus inline Cognito email confirmation code step, NO role picker in Sign Up) on the left, and clearly badged one-click Demo Persona cards (`Aarav Mehta` → `/dashboard`, `Priya Sharma` → `/moderator`, `Rohan Verma` → `/map`) strictly visible only in `AUTH_MODE=local` and completely absent from the DOM in `AUTH_MODE=cognito`.
- Passed full static + unit + build gate (`typecheck`, `typecheck:amplify`, `lint`, 24 test files / 121 tests, `next build`) and verified all 8 live HTTP smoke checks against `./node_modules/.bin/next start` on port `3103` (including clean server termination and port release).

## Task Commits

Each task was committed atomically:

1. **Task 1: Add bilingual auth/privacy i18n keys and wire SSR-hydrated AuthSessionProvider into RootLayout** - `a5d7212` (feat)
2. **Task 2: Build UserSessionPill with privacy toggle and Sign Out, and integrate into PublicHeader and DashboardShell** - `fd30dfe` (feat)
3. **Task 3: Replace /sign-in placeholder with split-card SignInClient (Cognito tabs + conditional Demo Persona cards)** - `b73c69d` (feat)
4. **Lint fix (Task 4): Sync AuthSessionProvider props during render to satisfy React 19 lint rule** - `b814d07` (fix)

## Verification Results

### Full Static, Unit & Build Gate
- `npm run typecheck` (`tsc --noEmit`): **PASSED (exit 0)**
- `npm run typecheck:amplify` (`tsc --noEmit -p amplify/tsconfig.json`): **PASSED (exit 0)**
- `npm run lint` (`eslint`): **PASSED (exit 0, 0 errors, 0 warnings)**
- `npm test` (`vitest run`): **PASSED — 24 test files, 121/121 tests passed** (1.61s)
  - Includes `src/lib/i18n/__tests__/i18n.test.tsx` (5/5) and `src/components/auth/__tests__/SignInClient.test.tsx` (3/3)
- `npm run build` (`next build` — Next.js 16.5.3 Turbopack): **PASSED (exit 0)** — all routes dynamic (`ƒ`), `ƒ Proxy (Middleware)` active.

*(Non-blocking build/test warnings observed: existing `vitest.config.ts` ESM-in-CommonJS notice from Vitest 5; existing Turbopack dynamic `node:fs` tracing notices in `src/core/adapters/local/store.ts` and `src/lib/auth/cognito-server.ts`.)*

### HTTP Smoke Checks (port `3103`, `NODE_ENV=production`, `AUTH_MODE=local`, `ALLOW_DEMO_FALLBACK=true`, ephemeral 32-byte hex `SESSION_SECRET`)
- `GET /sign-in` → **200**, HTML contains `Aarav Mehta`
- `GET /api/public/issues` → **200**, `issues.length === 21`, `stats.totalEvidenceReports === 54`, zero occurrences of `email`, `cognitoSub`, `reporterId`, `internalNote`, or `INTERNAL-TRIAGE-NOTE-ONLY`
- `GET /api/public/issues/dl-rd-001` → **200**, `id === 'dl-rd-001'`
- `GET /dashboard` (unauthenticated) → **307**, `Location: /sign-in?next=%2Fdashboard`
- `PATCH /api/auth/profile` (unauthenticated) → **401**
- `POST /api/auth/persona` (`{ persona: 'resident' }`) → **200**, `Set-Cookie` contains `civiclens-session=` and `HttpOnly`, JSON `redirectTo === '/dashboard'`
- `GET /api/health` → **200**
- Authenticated round-trip (`GET /api/auth/session` + `PATCH /api/auth/profile` `true` → `false`) → **200**, `displayName === 'Aarav Mehta'`, restored to `false`
- Server shutdown & port check → **`PORT_3103_FREE`**

## Files Created/Modified
- `src/lib/i18n/dictionaries.ts` - Added complete EN/HI `auth` dictionary section (`Verified Resident` / `सत्यापित निवासी`, roles, forms, personas, privacy toggle).
- `src/components/providers/AuthSessionProvider.tsx` - Client session context hydrated from SSR props with render-phase sync and `refreshSession()`.
- `src/components/providers/Providers.tsx` - Added optional `initialSession` and `authMode` props wrapping children in `AuthSessionProvider`.
- `src/app/layout.tsx` - Calls `getServerSessionSummary()` alongside `getServerLocale()` and hydrates `Providers`.
- `src/components/layout/UserSessionPill.tsx` - Role-badged session pill with accessible `"Hide Name Publicly"` switch, live preview, workspace link, and Sign Out action.
- `src/components/layout/PublicHeader.tsx` - Displays `UserSessionPill` when signed in (desktop cluster + mobile sheet) and preserves overflow-free `EN | हिं` toggle.
- `src/components/layout/DashboardShell.tsx` - Displays `UserSessionPill` (or subtle `Sign In` link on `sm+`), adds mobile sheet `UserSessionPill`, and adds `data-lenis-prevent` to drawer scroll wrapper.
- `src/components/auth/SignInClient.tsx` - Split-card `/sign-in` client component with Radix tabs, dynamic Cognito flows, and conditional local Demo Persona cards.
- `src/app/sign-in/page.tsx` - Server Component passing `authMode`, non-secret `publicCognitoConfig`, and sanitized `nextPath`.
- `src/components/auth/__tests__/SignInClient.test.tsx` - Unit tests covering local mode persona cards, `POST /api/auth/persona`, cognito mode hiding personas, absent role picker, and missing Cognito config state.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] Added `afterEach(cleanup)` in `src/components/auth/__tests__/SignInClient.test.tsx`**
- **Found during:** Task 3 (`npx vitest run src/components/auth/__tests__/SignInClient.test.tsx`)
- **Issue:** Without Vitest globals auto-cleanup, DOM rendered by the first test remained mounted during tests 2 and 3.
- **Fix:** Added `afterEach(() => cleanup())` in `SignInClient.test.tsx`.
- **Files modified:** `src/components/auth/__tests__/SignInClient.test.tsx`
- **Verification:** `SignInClient.test.tsx` passed 3/3.
- **Committed in:** `b73c69d` (Task 3 commit).

**2. [Rule 1 - Bug] Replaced `useEffect` prop sync in `AuthSessionProvider.tsx` with React 19 render-phase state sync**
- **Found during:** Task 4 (`npm run lint`)
- **Issue:** ESLint `react-hooks/set-state-in-effect` flagged two synchronous `setState` calls inside `useEffect` hooks in `AuthSessionProvider.tsx`.
- **Fix:** Tracked `prevUserKey` (`initialUser ? JSON.stringify(initialUser) : 'null'`) and `prevAuthMode` during render to sync incoming SSR props cleanly without effect-driven cascading renders.
- **Files modified:** `src/components/providers/AuthSessionProvider.tsx`
- **Verification:** `npm run lint`, `npm test`, and `npm run build` all exited 0.
- **Committed in:** `b814d07`.

---

**Total deviations:** 2 auto-fixed (2 Rule 1 bugs)
**Impact on plan:** Both fixes ensured strict React 19 lint compliance and clean test isolation. No scope creep.

## Issues Encountered
None outside the two auto-fixed issues above.

## User Setup Required
None for `AUTH_MODE=local` in development (for `next start` / production local mode, set `ALLOW_DEMO_FALLBACK=true` and a 32+ char `SESSION_SECRET`). For `AUTH_MODE=cognito`, deploy/sandbox Amplify Gen 2 so `amplify_outputs.json` is generated.

## Next Phase Readiness
- Phase 3 (`Authentication and Database`) is fully implemented and verified end-to-end across schema, seed, public DTOs, dual-mode sessions, `AuthzGuard`, `src/proxy.ts`, `/api/auth/*`, `/sign-in`, and `UserSessionPill`.
- Ready to advance to Phase 4 (`Resident Dashboard`).

## Self-Check: PASSED

- All 10 created/modified files exist on disk and are committed cleanly in `a5d7212`, `fd30dfe`, `b73c69d`, and `b814d07`.
- `npm run typecheck`, `npm run typecheck:amplify`, `npm run lint`, `npm test` (24/24 files, 121/121 tests), `npm run build`, and all 8 live HTTP smoke checks passed.
- Port `3103` confirmed free after smoke check cleanup.
- `.planning/STATE.md` and `.planning/ROADMAP.md` were not modified by this executor.
- `.agent/`, `AGENTS.md`, `.local-data/`, `.DS_Store`, and `node_modules/` were not staged.

---
*Phase: 03-authentication-and-database*
*Completed: 2026-12-24*
