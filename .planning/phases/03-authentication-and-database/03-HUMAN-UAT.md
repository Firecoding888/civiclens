---
status: partial
phase: 03-authentication-and-database
source: [03-VERIFICATION.md]
started: 2026-12-24T13:13:00Z
updated: 2026-12-24T13:13:00Z
---

## Current Test

[awaiting browser visual check & live AWS post-credential checks]

## Tests

### 1. Live Cognito email/password auth cycle (`AUTH-01`)
expected: Once `npx ampx sandbox` provisions Cognito and `amplify_outputs.json` exists, set `AUTH_MODE=cognito` and confirm Sign Up → Email Confirm → Sign In → Refresh → Sign Out on `/sign-in` (demo persona cards stay hidden).
result: [pending]

### 2. Live Aurora PostgreSQL migration & seed (`DATA-01`, `DATA-02`)
expected: Run `npx drizzle-kit migrate` and `npm run seed:reset -- --postgres` against deployed Aurora PG (or local Docker PG) and confirm 22 canonical issues (incl. self-referencing `merged_into_issue_id`) and 54 evidence items hydrate cleanly.
result: [pending]

### 3. Browser check: `/sign-in` split card, `EN | हिं`, and privacy toggle (`AUTH-03`, `AUTH-04`)
expected: Open `/sign-in`, click the Resident demo persona, confirm redirect to `/dashboard`, toggle `"Hide Name Publicly"` inside `UserSessionPill` and confirm it persists across reload, toggle `EN | हिं` for clean Devanagari rendering, and click `Sign Out`.
result: [pending]

## Summary

total: 3
passed: 0
issues: 0
pending: 3
skipped: 0
blocked: 0

## Gaps
