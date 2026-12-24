# Phase 3: Authentication and Database - Context

**Gathered:** 2026-12-24
**Status:** Ready for planning

<domain>
## Phase Boundary

Deliver role-based authentication (`residents`, `moderators`, `analysts` via AWS Cognito email/password + clearly badged `AUTH_MODE=local` demo persona accounts), `"Hide Name Publicly"` privacy masking, the non-destructive Evidence-to-Accountability PostgreSQL schema (Drizzle ORM with `geography(Point, 4326)` + GiST, `vector(1024)` + HNSW + `embedding_model` guard, Open311 macro status), PII-stripped public DTOs (`visibility='public'` only), `src/proxy.ts` UX-only route gating + authoritative server-side RBAC, bilingual `/sign-in` UI, and a single deterministic Delhi NCR seed dataset (22 canonical issues, 54 evidence items) shared across PostgreSQL and the local fallback adapter.

Delivers requirements: `AUTH-01`, `AUTH-02`, `AUTH-03`, `AUTH-04`, `DATA-01`, `DATA-02`, `DATA-03`.

*Out of scope for Phase 3:* Full Resident Dashboard KPIs/tables (Phase 4), MapLibre map & Analyst drawer (Phase 5), AI reporting upload/Transcribe/Bedrock flow (Phase 6), live embedding duplicate scoring (Phase 7), full `/issues/[id]` Timeline UI (Phase 8), Moderator triage/merge/split dashboard UI (Phase 9).

</domain>

<decisions>
## Implementation Decisions

### Sign-In UI & Local Demo Personas
- **D-01:** `/sign-in` uses a **split card layout** matching the Phase 1 design system — email/password **Sign In / Sign Up** tabs on the left, and clearly badged one-click **Demo Persona cards** (`Resident`, `Moderator`, `Analyst`) on the right when `AUTH_MODE=local` (completely hidden when `AUTH_MODE=cognito`).
- **D-02:** Post-sign-in redirect is **role-smart**, honoring a validated internal same-origin `?next=` path only (open-redirect guarded): `residents` → `/dashboard`, `moderators` → `/moderator`, `analysts` → `/map`.
- **D-03:** `AUTH_MODE=local` sessions use an **HMAC-SHA256 signed `HttpOnly` cookie** (`SameSite=Lax`, HTTPS-gated `Secure`, fail-closed in production unless `ALLOW_DEMO_FALLBACK=true`), plus a visible signed-in user pill with role badge and **Sign Out** button inside `PublicHeader` and `DashboardShell`.
- **D-04:** `src/proxy.ts` (Next.js 16 Node.js runtime — never `middleware.ts`) handles **UX redirects only**; every write, private read, and moderator endpoint enforces authoritative server-side session + group RBAC via a shared `AuthzGuard`.

### Privacy Masking & Public DTOs
- **D-05:** `"Hide Name Publicly"` defaults to **opt-in OFF (`false`)** on `user_profiles`, is toggleable in user account/profile settings (and wired for per-report override in Phase 6), keeps the private `userId` linked internally for accountability/spam control, and displays `"Verified Resident"` (EN) / `"सत्यापित निवासी"` (HI) on public DTOs.
- **D-06:** All unauthenticated read endpoints and public RSC loaders return strictly **PII-stripped DTOs** (no email, private `userId`, exact phone, or internal notes) and filter `issue_timeline_events` strictly to `visibility = 'public'`.

### Local Fallback Persistence *(recommended default applied)*
- **D-07:** Local fallback repository (`DATA_SOURCE=local`) uses a **deterministic seed hydrated into a lightweight JSON snapshot store under `.local-data/civiclens-db.json`** (gitignored, auto-initialized on first read, zero Docker/WASM dependency, resettable via helper/`seed:reset` script) so Phase 4–9 writes persist cleanly across dev reloads.

### PostgreSQL Schema & Shared Deterministic Delhi NCR Seed *(recommended defaults applied)*
- **D-08:** Use **Drizzle ORM (`drizzle-orm` + `drizzle-kit`)** with `drizzle-orm/aws-data-api/pg` for Aurora Serverless v2 HTTPS/IAM Data API (plus `pg` / `drizzle-orm/node-postgres` support for local Docker Postgres parity and migrations).
- **D-09:** Schema defines the non-destructive Evidence Graph: `user_profiles`, `canonical_issues`, `reports`, `evidence_items`, `duplicate_candidates`, `issue_timeline_events`, `issue_merges`, `ai_inferences`, plus `issue_confirmations` with **`UNIQUE(user_id, canonical_issue_id)`**. Uses `geography(Point, 4326)` + GiST index (plus denormalized `lat`/`lng` and explicit `::geography` casts), `vector(1024)` + HNSW (`vector_cosine_ops`) + `embedding_model` column guard, Open311 macro status (`open` | `closed`), and optimistic-locking `version` column on `canonical_issues`.
- **D-10:** Single shared deterministic Delhi NCR seed module (`src/core/seed/delhi-ncr.ts`) hydrates identically in PostgreSQL and local fallback: **22 canonical issues** and **54 evidence items** across Connaught Place, Lajpat Nagar, Rohini, Dwarka, Sector 62 Noida, and Gurugram, preserving Phase 1's `dl-rd-001` Rajiv Chowk `3 → 1` highlight, mixing EN/HI/Hinglish text, and containing **1 merged cluster**, **1 pending borderline duplicate pair**, and **1 reopened fake-closure story**.
- **D-11:** Seed media attachments use **clean local SVG/CSS civic evidence preview cards** (zero external broken image URLs or unverified stock assets).

### Claude's Discretion
- Exact `aws-amplify@6.22.3` / `@aws-amplify/adapter-nextjs@1.8.2` server context wiring (`runWithAmplifyServerContext`, `fetchAuthSession`) and cookie verification helper details.
- Exact Drizzle migration SQL for custom `geography(Point, 4326)` and `vector(1024)` columns and HNSW iterative scan note.
- Exact `src/core/adapters/postgres/` query implementations and parity test helpers (testing offline against the shared seed DTO contract + mocked driver/SQL checks when no live PG exists).
- Exact copywriting/layout details of `/sign-in` (note: Phase 3 has `UI hint: yes`, so `/gsd-ui-phase 3` can lock `/sign-in` if desired before planning).

</decisions>

<canonical_refs>
## Canonical References

**Downstream agents MUST read these before planning or implementing.**

### Project Scope & Requirements
- `.planning/PROJECT.md` — CivicLens vision, role model, and constraints
- `.planning/REQUIREMENTS.md` — `AUTH-01`–`AUTH-04`, `DATA-01`–`DATA-03`
- `.planning/ROADMAP.md` — Phase 3 goal and success criteria

### Prior Phase Foundations
- `.planning/phases/01-project-architecture-and-design-system/01-SKELETON.md` — Hexagonal Ports & Adapters contract
- `.planning/phases/01-project-architecture-and-design-system/01-UI-SPEC.md` — Visual design tokens, typography (`Fraunces` + `Plus Jakarta Sans` + `Noto Sans Devanagari`), spacing, radius, and `EN | हिं` rules
- `.planning/phases/02-aws-amplify-infrastructure/02-VERIFICATION.md` — Cognito groups (`residents`, `moderators`, `analysts`), Aurora PG Data API construct, and env configuration

### Reconciled Architecture & Stack Research
- `.planning/research/SUMMARY.md` — `geography(Point, 4326)`, `vector(1024)` + `embedding_model` guard, Open311 `open`/`closed`, non-destructive Evidence Graph, `proxy.ts` UX-only rule
- `.planning/research/STACK.md` — `drizzle-orm@0.45.4`, `drizzle-kit@0.31.11`, `aws-amplify@6.22.3`, `@aws-amplify/adapter-nextjs@1.8.2`, `pg@8.23.1`
- `.planning/research/ARCHITECTURE.md` — AuthzGuard, DTO stripping, and adapter boundaries
- `GEMINI.md` — Workspace constraints

</canonical_refs>

<code_context>
## Existing Code Insights

### Reusable Assets
- `src/core/ports/index.ts` — All 6 Port interfaces (`IssueRepository`, `ReportRepository`, `ModerationRepository`, `AiPipelinePort`, `StoragePort`, `AuthPort`).
- `src/core/domain/types.ts` — Zod v4 schemas (`IssueCategorySchema`, `IssueStatusSchema`, `JurisdictionSchema`, `SafeIdSchema`, `SampleIssueSchema`, `ImpactStatsSchema`).
- `src/core/adapters/index.ts` — `server-only` adapter factory controlled by `DATA_SOURCE`, `AI_MODE`, `STORAGE_MODE`, `AUTH_MODE`.
- `src/lib/env.ts` — `server-only` Zod env loader with `ALLOW_DEMO_FALLBACK` fail-closed guard and AWS Aurora ARNs.
- `src/components/layout/PublicHeader.tsx`, `src/components/layout/DashboardShell.tsx` — Phase 1 shells ready to display the signed-in user pill + Sign Out control.
- `src/app/sign-in/page.tsx` — Phase 1 preview placeholder route ready to replace with the real split-card `/sign-in` view.

### Established Patterns
- Strict `server-only` guards on server env/auth/adapter modules; framework-free core modules for `tsx` CLI scripts (`scripts/seed.ts`).
- `EN | हिं` cookie+context i18n with Western numerals and `line-height >= 1.5` Devanagari protection.
- Pinned `typescript@5.9.3`, `@types/node@22.20.8`, `eslint@9.39.5`.

### Integration Points
- `src/db/schema.ts` + `src/db/index.ts` + `drizzle/` migrations (PostgreSQL Evidence Graph).
- `src/core/seed/delhi-ncr.ts` (single deterministic seed shared by local adapter and `scripts/seed.ts`).
- `src/lib/auth/` (Cognito + local HMAC session + `AuthzGuard` RBAC + open-redirect sanitizer).
- `src/proxy.ts` (UX redirects only for protected routes).
- `src/app/api/auth/` (local persona sign-in, sign-out, session/privacy profile endpoints).

</code_context>

<specifics>
## Specific Ideas

- User preference noted during Phase 3 discussion: move briskly using recommended engineering defaults rather than excessive single-question prompts; save interactive questions for multi-select preference checks only.
- Preserve `dl-rd-001` (Rajiv Chowk `3 → 1` EN/HI/Hinglish cluster, `Connaught Place · NDMC`) as a stable ID in the full 22-issue Delhi NCR seed so Phase 1 landing cards and tests continue working seamlessly.

</specifics>

<deferred>
## Deferred Ideas

None — discussion stayed within phase scope.

</deferred>

---

*Phase: 3-Authentication and Database*
*Context gathered: 2026-12-24*
