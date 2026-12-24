---
phase: 3
slug: authentication-and-database
status: draft
nyquist_compliant: true
wave_0_complete: false
created: 2026-12-24
---

# Phase 3 — Validation Strategy

> Per-phase validation contract for feedback sampling during execution.

---

## Test Infrastructure

| Property | Value |
|----------|-------|
| **Framework** | Vitest `5.1.2` + jsdom / `// @vitest-environment node` |
| **Config file** | `vitest.config.ts` (existing) |
| **Quick run command** | `npx vitest run <test-file>` |
| **Full suite command** | `npm run typecheck && npm run typecheck:amplify && npm run lint && npm test && npm run build` |
| **Estimated runtime** | ~25–35 seconds (zero live AWS creds, zero Docker required) |

---

## Sampling Rate

- **After every task commit:** Run targeted Vitest file(s) + `npm run typecheck`
- **After every plan wave:** Run `npm run typecheck && npm run lint && npm test`
- **Before `/gsd-verify-work`:** Full suite green (`typecheck` + `typecheck:amplify` + `lint` + `test` + `build`) plus HTTP smoke check on `/sign-in`, `/api/public/issues`, and `/proxy` redirects
- **Max feedback latency:** 35 seconds

---

## Per-Task Verification Map

| Req ID | Behavior | Test Type | Automated Command | File Exists | Status |
|--------|----------|-----------|-------------------|-------------|--------|
| DATA-01 | Drizzle Evidence Graph schema (`geographyPoint4326`, `vector(1024)` + `embedding_model`, 9 tables, `UNIQUE(user_id, canonical_issue_id)`, `open311_status`, `version`) & generated SQL (`CREATE EXTENSION`, `USING gist`, `USING hnsw`) | unit (node) | `npx vitest run src/db/__tests__/schema.test.ts` | ❌ Wave 0 | ⬜ pending |
| DATA-02 | Shared Delhi NCR seed (22 issues, 54 evidence items, 6 hubs, `dl-rd-001` preserved, merged cluster, borderline duplicate, reopened fake-closure, zero external image URLs) & `.local-data` store persistence + reset | unit (node) | `npx vitest run src/core/seed/__tests__/delhi-ncr.test.ts src/core/adapters/__tests__/local-store.test.ts` | ❌ Wave 0 | ⬜ pending |
| DATA-03 | Strictly PII-stripped `PublicIssueDTO` / `PublicTimelineEventDTO` (`visibility='public'` only, zero `email`/`phone`/`userId`/`reporterId`/`cognitoSub`/raw `s3Key`) | unit (node) | `npx vitest run src/core/domain/__tests__/public-dto.test.ts src/app/api/public/__tests__/public-issues.test.ts` | ❌ Wave 0 | ⬜ pending |
| AUTH-01 | Cognito server session extracts `cognito:groups`, defaults empty claims to `['residents']`, handles missing `amplify_outputs.json` gracefully | unit (node) | `npx vitest run src/lib/auth/__tests__/cognito-server.test.ts` | ❌ Wave 0 | ⬜ pending |
| AUTH-02 | `AuthzGuard` enforces `401`/`403`; `sanitizeNextPath` blocks open redirects; `src/proxy.ts` UX-redirects protected routes only | unit (node) | `npx vitest run src/lib/auth/__tests__/authz-guard.test.ts src/core/domain/__tests__/auth.test.ts src/__tests__/proxy.test.ts` | ❌ Wave 0 | ⬜ pending |
| AUTH-03 | HMAC-SHA256 `civiclens-session` round-trip, tamper/expiry rejection, HTTPS-gated `Secure`, fail-closed `SESSION_SECRET` in prod; persona endpoint disabled in `cognito` mode | unit (node) | `npx vitest run src/lib/auth/__tests__/local-session.test.ts src/app/api/auth/__tests__/auth-routes.test.ts` | ❌ Wave 0 | ⬜ pending |
| AUTH-04 | `"Hide Name Publicly"` defaults `false`, masks public author to `"Verified Resident"` / `"सत्यापित निवासी"` while keeping internal `userId` linked | unit (node) | `npx vitest run src/core/domain/__tests__/public-dto.test.ts src/app/api/auth/__tests__/auth-routes.test.ts` | ❌ Wave 0 | ⬜ pending |

---

## Wave 0 Requirements

- [ ] `src/db/__tests__/schema.test.ts` (`DATA-01`)
- [ ] `src/core/seed/__tests__/delhi-ncr.test.ts` (`DATA-02`)
- [ ] `src/core/adapters/__tests__/local-store.test.ts` (`DATA-02`)
- [ ] `src/core/domain/__tests__/public-dto.test.ts` (`AUTH-04`, `DATA-03`)
- [ ] `src/app/api/public/__tests__/public-issues.test.ts` (`DATA-03`)
- [ ] `src/core/domain/__tests__/auth.test.ts` (`AUTH-02`)
- [ ] `src/lib/auth/__tests__/local-session.test.ts` (`AUTH-03`)
- [ ] `src/lib/auth/__tests__/cognito-server.test.ts` (`AUTH-01`)
- [ ] `src/lib/auth/__tests__/authz-guard.test.ts` (`AUTH-02`)
- [ ] `src/__tests__/proxy.test.ts` (`AUTH-02`)
- [ ] `src/app/api/auth/__tests__/auth-routes.test.ts` (`AUTH-03`, `AUTH-04`)

---

## Manual-Only / Post-Credential Verifications

| Behavior | Requirement | Why Manual | Test Instructions |
|----------|-------------|------------|-------------------|
| Live Cognito email/password signup, confirmation, refresh, and sign-out | AUTH-01 | Requires deployed `ap-south-1` Cognito User Pool & `amplify_outputs.json` | Run `npx ampx sandbox`, set `AUTH_MODE=cognito`, test Sign Up → Confirm → Sign In → Refresh → Sign Out on `/sign-in` |
| Live Aurora PG migration & `seed:reset` execution | DATA-01, DATA-02 | Requires live Aurora cluster ARN/secret ARN (or local Docker Postgres) | Run `npx drizzle-kit migrate` + `npm run seed:reset` against Postgres and verify 22 canonical issues + 54 evidence items |
| Browser check: `/sign-in` split card, Hindi toggle, user pill, privacy toggle | AUTH-03, AUTH-04 | Visual layout & cookie reload UX | Open `/sign-in`, click Resident demo persona, confirm redirect to `/dashboard`, toggle `Hide Name Publicly`, toggle `EN \| हिं`, sign out |

---

## Validation Sign-Off

- [x] All tasks have `<automated>` verify or Wave 0 dependencies
- [x] Sampling continuity: no 3 consecutive tasks without automated verify
- [x] Wave 0 covers all MISSING references
- [x] No watch-mode flags
- [x] Feedback latency < 35s
- [x] `nyquist_compliant: true` set in frontmatter

**Approval:** approved 2026-12-24
