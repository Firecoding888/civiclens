# Phase 3: Authentication and Database - Discussion Log

> **Audit trail only.** Do not use as input to planning, research, or execution agents.
> Decisions are captured in CONTEXT.md — this log preserves the alternatives considered.

**Date:** 2026-12-24
**Phase:** 3-Authentication and Database
**Areas discussed:** Sign-in UI & local demo personas (plus user requested proceeding directly with recommended defaults for remaining areas)

---

## Sign-in UI & local demo personas

### Q1: `/sign-in` layout
| Option | Description | Selected |
|--------|-------------|----------|
| Split card layout | Email/password Sign In & Sign Up tabs on left; badged one-click Demo Persona cards (Resident, Moderator, Analyst) on right when `AUTH_MODE=local` | ✓ |
| Stacked single column | Email/password form first, persona buttons below | |
| Separate `/sign-in` and `/sign-up` routes | Dedicated pages per auth mode | |
| You decide | Let agent decide | |

**User's choice:** Split card layout

### Q2: Post-sign-in redirects
| Option | Description | Selected |
|--------|-------------|----------|
| Role-smart default redirect (honoring `?next=` internal path only) | Residents → `/dashboard`, Moderators → `/moderator`, Analysts → `/map` | ✓ |
| Everyone lands on `/dashboard` | Single entry point | |
| Always return to `/` unless `?next=` | Landing return | |
| You decide | Let agent decide | |

**User's choice:** Role-smart default redirect (honoring `?next=` internal path only)

### Q3: Local demo session cookie & shell auth state
| Option | Description | Selected |
|--------|-------------|----------|
| HMAC-signed `HttpOnly` cookie + user pill with Sign Out & role badge | SameSite=Lax, HTTPS-gated Secure, visible active role | ✓ |
| Simple unsigned JSON cookie | Lower boilerplate for local demo only | |
| You decide | Let agent decide | |

**User's choice:** HMAC-signed `HttpOnly` cookie + user pill with Sign Out & role badge

---

## Remaining Areas (Recommended Defaults Applied per User Request)

User instructed: *"bro don't ask for everything, if you think it's recommanded just go, only ask multi select"*.

Applied recommended defaults documented in `03-CONTEXT.md`:
- **D-05 / D-06 (Privacy Masking & Public DTOs):** `"Hide Name Publicly"` defaults opt-in OFF (`false`), toggleable in profile settings; public DTOs mask as `"Verified Resident"` / `"सत्यापित निवासी"`; unauthenticated reads return PII-stripped DTOs and `visibility='public'` timeline events only.
- **D-07 (Local Fallback Persistence):** Lightweight JSON snapshot store at `.local-data/civiclens-db.json` (gitignored, auto-seeded, resettable via `seed:reset`).
- **D-08 / D-09 (PostgreSQL Schema):** Drizzle ORM (`aws-data-api/pg` + `pg`), all 8 Evidence Graph tables + `issue_confirmations` (`UNIQUE(user_id, canonical_issue_id)`), `geography(Point, 4326)` + GiST, `vector(1024)` + HNSW + `embedding_model`, Open311 `open`/`closed`, optimistic locking `version`.
- **D-10 / D-11 (Delhi NCR Seed & Media):** 22 canonical issues, 54 evidence items across 6 Delhi NCR hubs preserving `dl-rd-001`, 1 merged cluster, 1 pending borderline duplicate pair, 1 reopened fake-closure story, clean local SVG/CSS preview cards.

## Deferred Ideas

None — discussion stayed within phase scope.
