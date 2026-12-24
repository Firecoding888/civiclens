# Phase 3: Authentication and Database — Research

**Researched:** 2026-12-24
**Domain:** Role-based Auth (AWS Cognito + local HMAC-SHA256 demo personas), Privacy Masking & PII-stripped DTOs, Next.js 16 `proxy.ts`, Drizzle ORM `0.45.4` PostgreSQL Evidence Graph (`geography(Point,4326)`, `vector(1024)`), Deterministic Delhi NCR Seed (22 issues / 54 evidence items)
**Confidence:** HIGH (package versions, peerDependencies, lifecycle scripts, Next.js 16.5.3 `proxy.ts` bundled docs, Drizzle `0.45.4` drivers/vector/customType, and Amplify Gen 2 SSR auth APIs verified live)

## Summary

Phase 3 replaces the Phase 1 stub auth/data seams with real, swappable server-side authentication (`AUTH_MODE=local|cognito`), authoritative RBAC (`AuthzGuard`), privacy masking (`"Hide Name Publicly"` → `"Verified Resident"` / `"सत्यापित निवासी"`), PII-stripped public DTOs (`visibility='public'`), the non-destructive Drizzle PostgreSQL Evidence Graph (`DATA_SOURCE=aws`), and a persistent JSON snapshot local fallback (`.local-data/civiclens-db.json`, `DATA_SOURCE=local`). Both adapters hydrate from **one shared deterministic Delhi NCR seed module** (`src/core/seed/delhi-ncr.ts`: **22 canonical issues**, **54 evidence items**), preserving Phase 1's `dl-rd-001` Rajiv Chowk `3 → 1` highlight.

**Critical findings to prevent planning bugs:**
1. **Drizzle `geometry` ≠ `geography`:** Drizzle's built-in `geometry()` emits `geometry(Point,4326)` (planar **degrees** — `ST_DWithin(..., 50)` matches all of India!). Define a custom `geographyPoint4326` via `customType` returning `'geography(Point,4326)'` + GiST index, AND keep denormalized `lat`/`lng` float columns + explicit `::geography`/`::vector` casts for RDS Data API.
2. **Do NOT statically import `amplify_outputs.json`:** It is gitignored (`.gitignore` line 22) and absent until `npx ampx sandbox` runs; a static import breaks `next build`. Load Cognito config lazily at runtime when `AUTH_MODE=cognito`.
3. **Status model reconciliation:** Store **both** `open311_status` (`'open' | 'closed'`, per `D-09`/`DATA-01`) **and** `workflow_status` (`'reported' | 'in_progress' | 'needs_review' | 'reopened' | 'resolved' | 'merged' | 'rejected'`), mapping cleanly to Phase 1's `IssueStatusSchema`.
4. **Update Phase 1 test expectations deliberately:** `src/core/__tests__/adapters.test.ts` currently asserts `canonicalIssues === 6`, `totalEvidenceReports === 21`, and throws when `DATA_SOURCE=aws` or `AUTH_MODE=cognito`. Update those assertions as Phase 3 binds `aws` data & `cognito` auth (while keeping `AI_MODE=bedrock` and `STORAGE_MODE=s3` explicit throws until Phase 6).
5. **Next.js 16 `proxy.ts`:** Must live at `src/proxy.ts` (matching `src/app/`), export `proxy(request: NextRequest)` (named or default), **never** export `runtime` (Node.js runtime is mandatory and setting `runtime` throws an error), and perform **UX redirects only** — never rely on it for auth/RBAC.

## User Constraints

*(Copied verbatim from [03-CONTEXT.md](file:///Users/akarsh/Desktop/Project_2/.planning/phases/03-authentication-and-database/03-CONTEXT.md))*

### Locked Implementation Decisions

#### Sign-In UI & Local Demo Personas
- **D-01:** `/sign-in` uses a **split card layout** matching the Phase 1 design system — email/password **Sign In / Sign Up** tabs on the left, and clearly badged one-click **Demo Persona cards** (`Resident`, `Moderator`, `Analyst`) on the right when `AUTH_MODE=local` (completely hidden when `AUTH_MODE=cognito`).
- **D-02:** Post-sign-in redirect is **role-smart**, honoring a validated internal same-origin `?next=` path only (open-redirect guarded): `residents` → `/dashboard`, `moderators` → `/moderator`, `analysts` → `/map`.
- **D-03:** `AUTH_MODE=local` sessions use an **HMAC-SHA256 signed `HttpOnly` cookie** (`SameSite=Lax`, HTTPS-gated `Secure`, fail-closed in production unless `ALLOW_DEMO_FALLBACK=true`), plus a visible signed-in user pill with role badge and **Sign Out** button inside `PublicHeader` and `DashboardShell`.
- **D-04:** `src/proxy.ts` (Next.js 16 Node.js runtime — never `middleware.ts`) handles **UX redirects only**; every write, private read, and moderator endpoint enforces authoritative server-side session + group RBAC via a shared `AuthzGuard`.

#### Privacy Masking & Public DTOs
- **D-05:** `"Hide Name Publicly"` defaults to **opt-in OFF (`false`)** on `user_profiles`, is toggleable in user account/profile settings (and wired for per-report override in Phase 6), keeps the private `userId` linked internally for accountability/spam control, and displays `"Verified Resident"` (EN) / `"सत्यापित निवासी"` (HI) on public DTOs.
- **D-06:** All unauthenticated read endpoints and public RSC loaders return strictly **PII-stripped DTOs** (no email, private `userId`, exact phone, or internal notes) and filter `issue_timeline_events` strictly to `visibility = 'public'`.

#### Local Fallback Persistence *(recommended default applied)*
- **D-07:** Local fallback repository (`DATA_SOURCE=local`) uses a **deterministic seed hydrated into a lightweight JSON snapshot store under `.local-data/civiclens-db.json`** (gitignored, auto-initialized on first read, zero Docker/WASM dependency, resettable via helper/`seed:reset` script) so Phase 4–9 writes persist cleanly across dev reloads.

#### PostgreSQL Schema & Shared Deterministic Delhi NCR Seed *(recommended defaults applied)*
- **D-08:** Use **Drizzle ORM (`drizzle-orm` + `drizzle-kit`)** with `drizzle-orm/aws-data-api/pg` for Aurora Serverless v2 HTTPS/IAM Data API (plus `pg` / `drizzle-orm/node-postgres` support for local Docker Postgres parity and migrations).
- **D-09:** Schema defines the non-destructive Evidence Graph: `user_profiles`, `canonical_issues`, `reports`, `evidence_items`, `duplicate_candidates`, `issue_timeline_events`, `issue_merges`, `ai_inferences`, plus `issue_confirmations` with **`UNIQUE(user_id, canonical_issue_id)`**. Uses `geography(Point, 4326)` + GiST index (plus denormalized `lat`/`lng` and explicit `::geography` casts), `vector(1024)` + HNSW (`vector_cosine_ops`) + `embedding_model` column guard, Open311 macro status (`open` | `closed`), and optimistic-locking `version` column on `canonical_issues`.
- **D-10:** Single shared deterministic Delhi NCR seed module (`src/core/seed/delhi-ncr.ts`) hydrates identically in PostgreSQL and local fallback: **22 canonical issues** and **54 evidence items** across Connaught Place, Lajpat Nagar, Rohini, Dwarka, Sector 62 Noida, and Gurugram, preserving Phase 1's `dl-rd-001` Rajiv Chowk `3 → 1` highlight, mixing EN/HI/Hinglish text, and containing **1 merged cluster**, **1 pending borderline duplicate pair**, and **1 reopened fake-closure story**.
- **D-11:** Seed media attachments use **clean local SVG/CSS civic evidence preview cards** (zero external broken image URLs or unverified stock assets).

### Claude's Discretion
- Exact `aws-amplify@6.22.3` / `@aws-amplify/adapter-nextjs@1.8.2` server context wiring (`runWithAmplifyServerContext`, `fetchAuthSession`) and cookie verification helper details.
- Exact Drizzle migration SQL for custom `geography(Point, 4326)` and `vector(1024)` columns and HNSW iterative scan note.
- Exact `src/core/adapters/postgres/` query implementations and parity test helpers (testing offline against the shared seed DTO contract + mocked driver/SQL checks when no live PG exists).
- Exact copywriting/layout details of `/sign-in` (note: Phase 3 has `UI hint: yes`, so `/gsd-ui-phase 3` can lock `/sign-in` if desired before planning).

### Deferred Ideas
None — discussion stayed within phase scope.

## Project Constraints (from GEMINI.md)

- **Core Value:** Multiple resident reports converge into one verified, trackable canonical civic issue with a transparent Evidence-to-Accountability timeline—never lost as isolated duplicates.
- **Tech stack:** Next.js `16.5.3` (App Router), React `19.3.1`, TypeScript `^5.9.3` (**pinned below `6.1.0`**), Tailwind CSS v4, `shadcn/ui` (`--base radix`), AWS Amplify Gen 2, Aurora PostgreSQL + PostGIS + `pgvector`, GSAP/Lenis.
- **Local fallback & demo resilience:** Keep core UI independently testable without AWS credentials via clean local seeded fallback adapters—never hard-couple UI components to live AWS SDK calls.
- **Design consistency & typography:** `Fraunces` + `Plus Jakarta Sans` + `Noto Sans Devanagari` (`line-height >= 1.5`), Western numerals (`0–9`), light-only OKLCH palette (`#FFFFFF`, `#F8FAFC`, `#0F1E3A`, `#1D4ED8`, `#EAF7F2`/`#115E48`, `#FFF7ED`/`#C2410C`), `rounded-2xl`/`rounded-xl`/`rounded-full`, weights `400` and `600` only.
- **Accessibility & UX:** Respect `prefers-reduced-motion`, `data-lenis-prevent` on nested scrollable areas, `overflow-x: clip` on sticky ancestors.
- **Existing pins (do NOT upgrade):** `typescript@^5.9.3`, `@types/node@^22.20.8`, `eslint@^9.39.5`.
- **No `server-only` in CLI modules:** Keep `src/db/schema.ts`, `src/core/seed/delhi-ncr.ts`, and `scripts/seed.ts` free of `import 'server-only'` so `tsx` executes them cleanly.

## Architectural Responsibility Map

| Component / Path | Runtime Boundary | Responsibility |
|---|---|---|
| `src/db/custom-types.ts` | Shared (no `server-only`) | Custom Drizzle `geographyPoint4326` (`geography(Point,4326)`) with EWKT/EWKB parser and finite-number validator |
| `src/db/schema.ts` | Shared (no `server-only`) | Full 9-table Evidence Graph + GiST, HNSW (`vector_cosine_ops`), composite B-Tree, `UNIQUE` constraints |
| `src/db/index.ts` | `server-only` | Dual-driver Drizzle factory (`aws-data-api/pg` for Aurora Data API, `node-postgres` `pg.Pool` cached on `globalThis` for Docker/local PG) |
| `drizzle.config.ts` | CLI (`drizzle-kit`) | Switches between `driver: 'aws-data-api'` (when Aurora ARNs present) and `DATABASE_URL` (`postgresql`) |
| `drizzle/0000_extensions.sql` + generated migrations | SQL | `CREATE EXTENSION IF NOT EXISTS pgcrypto; postgis; vector;` before table DDL |
| `src/core/seed/delhi-ncr.ts` | Shared (no `server-only`) | Deterministic seed: 3 demo personas, 22 canonical issues, 54 evidence items (local SVG card keys), 1 merged cluster, 1 pending borderline duplicate pair, 1 reopened fake-closure story, `ai_inferences`, `issue_timeline_events`, `issue_confirmations` |
| `scripts/seed.ts` | CLI (`tsx`) | Idempotent upsert (`onConflictDoNothing`/`onConflictDoUpdate`) into PostgreSQL or `.local-data/civiclens-db.json` + `--reset` flag (`npm run seed` / `npm run seed:reset`) |
| `src/core/domain/public-dto.ts` | Shared | Zod `.strict()` PII-stripped public DTOs (`PublicIssueDTO`, `PublicEvidenceDTO`, `PublicTimelineEventDTO`) + `maskAuthorName(profile, reportOverride, locale)` (`"Verified Resident"` / `"सत्यापित निवासी"`) |
| `src/core/domain/auth.ts` | Shared | `UserRole` (`'residents' \| 'moderators' \| 'analysts'`), `SessionUser`, `sanitizeNextPath()`, `getRoleHomePath()` |
| `src/lib/auth/local-session.ts` | `server-only` | HMAC-SHA256 signed `HttpOnly` cookie (`civiclens-session`), SHA-256/`timingSafeEqual` verification, HTTPS-gated `Secure`, fail-closed production secret check |
| `src/lib/auth/cognito-server.ts` | `server-only` | Runtime-safe Amplify `createServerRunner` (no static `amplify_outputs.json` import!) + `runWithAmplifyServerContext` + `fetchAuthSession` from `aws-amplify/auth/server` |
| `src/lib/auth/authz-guard.ts` | `server-only` | Authoritative `requireSession()`, `requireRole(roles)`, `assertOwnerOrRole()` throwing typed `AuthzError` (`401`/`403`) |
| `src/proxy.ts` | Next.js 16 Node.js runtime | **UX redirects only** for `/dashboard`, `/report`, `/moderator` when session cookie is missing (never blocks `/`, `/map`, `/issues/*`, `/design-system`, `/sign-in`, `/api/health`) |
| `src/core/adapters/local/` | `server-only` | Persistent JSON snapshot store (`.local-data/civiclens-db.json`, atomic write-temp+rename, hydrated from `delhi-ncr.ts`) + local `AuthPort` |
| `src/core/adapters/postgres/` | `server-only` | Drizzle `IssueRepository` (filtering `visibility='public'`, PII-stripped DTOs, `open311_status`, `::geography` / `::vector` casts) + `CognitoAuthPort` |
| `src/app/api/auth/*` | Route Handlers | `POST /api/auth/local/sign-in`, `POST /api/auth/sign-out`, `GET /api/auth/session`, `PATCH /api/auth/profile` (updates `hide_name_publicly`), `GET /api/public/issues` & `/api/public/issues/[id]` (PII-stripped read seam) |
| `src/components/auth/*` | Client / RSC | `SignInCard` (split card: left Sign In/Sign Up tabs + Cognito confirm code step; right Demo Persona cards hidden when `AUTH_MODE=cognito`), `UserSessionMenu` (pill + role badge + privacy toggle + Sign Out), wired into `PublicHeader` & `DashboardShell` |

## Standard Stack & Live Verification

**Local toolchain:** Node `v26.8.2` · npm `12.2.3`.
*(Existing workspace pins already installed: `next@^16.5.3`, `react@^19.3.1`, `typescript@^5.9.3`, `@types/node@^22.20.8`, `eslint@^9.39.5`, `@aws-sdk/client-rds-data@3.1197.0`, `zod@^4.6.7`, `vitest@^5.1.2`.)*

### Packages to Install in Phase 3 (verified read-only via `npm view`)

| Package | Version | Save | Verified Peers | Lifecycle Scripts | License |
|---|---|---|---|---|---|
| `drizzle-orm` | `0.45.4` | prod | `pg: >=8`, `@aws-sdk/client-rds-data: >=3` | None (`postinstall`/`install`/`preinstall` absent) | Apache-2.0 |
| `pg` | `8.23.1` | prod | `pg-native: >=3.0.1` (optional) | None | MIT |
| `aws-amplify` | `6.22.3` | prod | None conflicting | None | Apache-2.0 |
| `@aws-amplify/adapter-nextjs` | `1.8.2` | prod | `next: ">=13.5.0 <17.0.0"`, `aws-amplify: "^6.21.0"` | None | Apache-2.0 |
| `drizzle-kit` | `0.31.11` | dev | None conflicting | None | MIT |
| `@types/pg` | `8.23.1` | dev | None | None (`scripts: {}`) | MIT |

```bash
npm install drizzle-orm@0.45.4 pg@8.23.1 aws-amplify@6.22.3 @aws-amplify/adapter-nextjs@1.8.2
npm install -D drizzle-kit@0.31.11 @types/pg@8.23.1
```

*Note:* `@aws-sdk/client-rds-data@3.1197.0` and `tsx@4.23.16` are **already installed** in `package.json`.

## Package Legitimacy Audit

| Package | Published Version | Modified | Maintainers (npm) | `preinstall`/`install`/`postinstall` | Verdict |
|---|---|---|---|---|---|
| `drizzle-orm` | `0.45.4` | `2026-12-12` | `dankochetov`, `sheriman`, `alexblokh`, `kyrylo_usichenko` (Drizzle Team) | None | OK |
| `drizzle-kit` | `0.31.11` | `2026-11-20` | Drizzle Team (same 4 maintainers) | None | OK |
| `pg` | `8.23.1` | `2026-09-30` | `brianc` (Brian Carlson) | None | OK |
| `@types/pg` | `8.23.1` | `2026-10-04` | `types` (`ts-npm-types@microsoft.com`) | None | OK |
| `aws-amplify` | `6.22.3` | `2026-12-16` | `amzn-oss`, `aws-amplify-ops`, Amplify team | None | OK |
| `@aws-amplify/adapter-nextjs` | `1.8.2` | `2026-12-16` | `amzn-oss`, `aws-amplify-ops`, Amplify team | None | OK |

*Slopcheck note:* Dedicated external slopcheck CLI is not installed in this workspace; verified directly via read-only `npm view` metadata, maintainer orgs, licenses, peer ranges, and absence of install lifecycle scripts.

## Verified Patterns & Implementation Guidance

### 1. Drizzle ORM `0.45.4` — Custom `geography(Point, 4326)` + `vector(1024)` + HNSW

Drizzle's built-in `geometry()` produces planar `geometry(Point,4326)`. Use `customType` for spheroid-meter `geography(Point,4326)`:

```ts
// src/db/custom-types.ts
import { customType } from 'drizzle-orm/pg-core';

export interface GeoPoint {
  lng: number;
  lat: number;
}

export const geographyPoint4326 = customType<{
  data: GeoPoint;
  driverData: string;
}>({
  dataType() {
    return 'geography(Point,4326)';
  },
  toDriver(value: GeoPoint): string {
    if (
      !Number.isFinite(value.lng) ||
      !Number.isFinite(value.lat) ||
      value.lng < -180 ||
      value.lng > 180 ||
      value.lat < -90 ||
      value.lat > 90
    ) {
      throw new Error(`Invalid WGS84 coordinate: lng=${value.lng}, lat=${value.lat}`);
    }
    return `SRID=4326;POINT(${value.lng} ${value.lat})`;
  },
  fromDriver(value: string): GeoPoint {
    // Parse EWKT ("SRID=4326;POINT(77.2195 28.6328)" / "POINT(77.2195 28.6328)")
    const wktMatch = /POINT\s*\(\s*([+-]?\d+(?:\.\d+)?)\s+([+-]?\d+(?:\.\d+)?)\s*\)/i.exec(value);
    if (wktMatch) {
      return { lng: Number(wktMatch[1]), lat: Number(wktMatch[2]) };
    }
    // Parse PostGIS EWKB hex (1 byte endianness + 4 byte type [+ 4 byte SRID if 0x20000000] + 8B lng + 8B lat)
    const buf = Buffer.from(value, 'hex');
    if (buf.length >= 21) {
      const littleEndian = buf.readUInt8(0) === 1;
      const geomType = littleEndian ? buf.readUInt32LE(1) : buf.readUInt32BE(1);
      const hasSrid = (geomType & 0x20000000) !== 0;
      const offset = hasSrid ? 9 : 5;
      if (buf.length >= offset + 16) {
        const lng = littleEndian ? buf.readDoubleLE(offset) : buf.readDoubleBE(offset);
        const lat = littleEndian ? buf.readDoubleLE(offset + 8) : buf.readDoubleBE(offset + 8);
        return { lng, lat };
      }
    }
    throw new Error(`Unable to parse PostGIS geography point: ${value.slice(0, 48)}`);
  },
});
```

Native `vector` + HNSW + GiST index definition (verified against Drizzle docs):

```ts
import { index, pgTable, text, uuid, vector } from 'drizzle-orm/pg-core';
import { geographyPoint4326 } from './custom-types';

export const canonicalIssues = pgTable(
  'canonical_issues',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    // ...
    location: geographyPoint4326('location').notNull(),
    embedding: vector('embedding', { dimensions: 1024 }),
    embeddingModel: text('embedding_model').notNull(),
  },
  (table) => [
    index('canonical_issues_location_gist').using('gist', table.location),
    index('canonical_issues_embedding_hnsw').using(
      'hnsw',
      table.embedding.op('vector_cosine_ops'),
    ),
  ],
);
```

- **Generated SQL check:** Verify the generated migration file in `drizzle/` literally contains `geography(Point,4326)`, `USING gist ("location")`, `vector(1024)`, and `USING hnsw ("embedding" vector_cosine_ops)`.
- **Extensions bootstrap (`drizzle/0000_extensions.sql`):** Drizzle Kit does **not** emit `CREATE EXTENSION`. Always run `CREATE EXTENSION IF NOT EXISTS pgcrypto; CREATE EXTENSION IF NOT EXISTS postgis; CREATE EXTENSION IF NOT EXISTS vector;` before applying table migrations (already handled by `scripts/verify-db-extensions.ts` in Phase 2!).
- **RDS Data API casts & HNSW iterative scan:** Always use explicit `::geography` and `::vector` casts in raw `sql` fragments (e.g., `ST_DWithin(${table.location}, ST_SetSRID(ST_MakePoint(${lng}, ${lat}), 4326)::geography, ${radiusM})`). In Phase 7 duplicate queries, execute spatial CTE pre-filter first (100% recall, zero starvation) and note `SET LOCAL hnsw.iterative_scan = 'strict_order'` for >100k scale on `pgvector >= 0.8.0`.

### 2. Dual-Driver Drizzle Client (`src/db/index.ts`) & `drizzle.config.ts`

Verified `drizzle-orm/aws-data-api/pg` signature (Context7):

```ts
// src/db/index.ts
import 'server-only';
import { RDSDataClient } from '@aws-sdk/client-rds-data';
import { drizzle as drizzleDataApi } from 'drizzle-orm/aws-data-api/pg';
import { drizzle as drizzleNodePg } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import { parseAppEnv } from '@/lib/env';
import * as schema from './schema';

const globalForDb = globalThis as unknown as { __civicPgPool?: Pool };

export function createDb() {
  const env = parseAppEnv();
  if (env.AURORA_CLUSTER_ARN && env.AURORA_SECRET_ARN) {
    const rdsClient = new RDSDataClient({ region: env.AWS_REGION });
    return drizzleDataApi({
      client: rdsClient,
      database: env.AURORA_DATABASE_NAME,
      secretArn: env.AURORA_SECRET_ARN,
      resourceArn: env.AURORA_CLUSTER_ARN,
      schema,
    });
  }
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error('PostgreSQL configuration missing: set AURORA_CLUSTER_ARN + AURORA_SECRET_ARN or DATABASE_URL.');
  }
  const pool =
    globalForDb.__civicPgPool ??
    new Pool({
      connectionString,
      max: env.NODE_ENV === 'production' ? 2 : 5,
      idleTimeoutMillis: 10_000,
    });
  globalForDb.__civicPgPool = pool;
  return drizzleNodePg({ client: pool, schema });
}
```

*Note:* Keep `createDb()` lazy so `next build` and `DATA_SOURCE=local` never instantiate `RDSDataClient` or `Pool`!

Verified `drizzle.config.ts`:

```ts
import { defineConfig } from 'drizzle-kit';

const useDataApi = Boolean(
  process.env.AURORA_CLUSTER_ARN && process.env.AURORA_SECRET_ARN,
);

export default defineConfig(
  useDataApi
    ? {
        dialect: 'postgresql',
        schema: './src/db/schema.ts',
        out: './drizzle',
        driver: 'aws-data-api',
        dbCredentials: {
          database: process.env.AURORA_DATABASE_NAME ?? 'civiclens',
          resourceArn: process.env.AURORA_CLUSTER_ARN!,
          secretArn: process.env.AURORA_SECRET_ARN!,
        },
      }
    : {
        dialect: 'postgresql',
        schema: './src/db/schema.ts',
        out: './drizzle',
        dbCredentials: {
          url: process.env.DATABASE_URL ?? 'postgresql://postgres:postgres@127.0.0.1:5432/civiclens',
        },
      },
);
```

### 3. Next.js 16.5.3 `src/proxy.ts` (verified against `node_modules/next/dist/docs/app/api-reference/file-conventions/proxy.md`)

- File path: **`src/proxy.ts`** (at same level as `src/app/` — NEVER `middleware.ts`).
- Export: `export function proxy(request: NextRequest)` (may be `async`).
- **Do NOT export `config.runtime`:** Bundled docs explicitly state setting `runtime` throws an error; Node.js runtime is mandatory.
- **Matcher:** Target **only** authenticated workspaces so public discovery (`/`, `/map`, `/issues/*`, `/design-system`, `/sign-in`, `/api/health`) and static assets are never intercepted:
  ```ts
  export const config = {
    matcher: ['/dashboard/:path*', '/report/:path*', '/moderator/:path*'],
  };
  ```
- **Behavior (UX redirect ONLY):** Check presence of either `civiclens-session` cookie (in `AUTH_MODE=local`) or Cognito `CognitoIdentityServiceProvider.*.idToken` cookie (in `AUTH_MODE=cognito`). If missing, redirect to `/sign-in?next=${encodeURIComponent(pathname + search)}`. Never trust cookie existence alone for authorization — **every** Route Handler, Server Action, and protected RSC calls `AuthzGuard`!
- **Next.js Server Action caveat (from bundled docs):** Server Actions POST to the route where they are mounted; always call `AuthzGuard` inside every Server Action body regardless of `proxy.ts` matcher.

### 4. `aws-amplify@6.22.3` + `@aws-amplify/adapter-nextjs@1.8.2`

- **Cognito Groups:** Exact lowercase plural names from Phase 2 (`amplify/auth/resource.ts`): `'residents' | 'moderators' | 'analysts'`.
- **Safe `amplify_outputs.json` loader:** Never write `import outputs from '@/amplify_outputs.json'`. On the server (`src/lib/auth/cognito-server.ts`), load `path.join(process.cwd(), 'amplify_outputs.json')` lazily via `node:fs` (with `existsSync`), caching `createServerRunner({ config })` only when the file exists — otherwise return a structured `AuthConfigError` when `AUTH_MODE=cognito` is explicitly selected, and stay 100% inert when `AUTH_MODE=local`.
- **Server session extraction:**
  ```ts
  import { cookies } from 'next/headers';
  import { fetchAuthSession } from 'aws-amplify/auth/server';

  const groupsRaw = await runner.runWithAmplifyServerContext({
    nextServerContext: { cookies },
    operation: async (contextSpec) => {
      const session = await fetchAuthSession(contextSpec);
      if (!session.tokens?.accessToken || !session.tokens?.idToken) return null;
      const accessPayload = session.tokens.accessToken.payload;
      const idPayload = session.tokens.idToken.payload;
      const rawGroups = accessPayload['cognito:groups'];
      const groups = Array.isArray(rawGroups)
        ? rawGroups.filter((g): g is string => typeof g === 'string')
        : [];
      return {
        userId: String(accessPayload.sub ?? ''),
        email: typeof idPayload.email === 'string' ? idPayload.email : undefined,
        displayName:
          typeof idPayload.name === 'string'
            ? idPayload.name
            : typeof idPayload.preferred_username === 'string'
              ? idPayload.preferred_username
              : 'Resident',
        groups: groups.length > 0 ? groups : ['residents'], // default lowest-privilege group
      };
    },
  });
  ```
- **Client Auth (`AUTH_MODE=cognito` only):** Pass the non-secret Cognito public config (`userPoolId`, `userPoolClientId`, `region`) from a Server Component prop or `NEXT_PUBLIC_` env to a client `Amplify.configure(..., { ssr: true })` wrapper so tokens live in cookies (SSR-visible!). Use `signIn`, `signUp`, `confirmSignUp`, `signOut`, `fetchAuthSession` from `aws-amplify/auth`. Handle `nextStep.signUpStep === 'CONFIRM_SIGN_UP'` cleanly in the Sign Up tab UI.
- **Role elevation security:** Self-signup **never** lets the user pick `moderators` or `analysts`; default authenticated users with no group claim to `'residents'`.

### 5. Local HMAC-SHA256 Session Cookie (`AUTH_MODE=local`) + `sanitizeNextPath()`

- **Cookie name:** `civiclens-session`
- **Format:** `<base64url(JSON payload)>.<base64url(HMAC-SHA256)>`
- **Payload schema (Zod-validated):** `{ userId, displayName, role, groups, hideNamePublicly?, iat, exp }` (e.g., 7-day TTL, `exp` strictly enforced against `Math.floor(Date.now() / 1000)`).
- **Secret handling (fail-closed):**
  - Read `SESSION_SECRET` from `src/lib/env.ts` (min 32 chars when explicitly provided; **never** pipe `SESSION_SECRET` into `.env.production` in `amplify.yml`!).
  - When `NODE_ENV === 'production'`: throw if `SESSION_SECRET` is missing **or** `< 32` chars (even when `ALLOW_DEMO_FALLBACK=true`!).
  - When `NODE_ENV === 'development' | 'test'` and `SESSION_SECRET` is unset: derive a deterministic-per-process ephemeral dev secret or clearly labeled non-prod dev fallback (never a hardcoded string used in production!).
- **Verification:** Compute expected HMAC-SHA256, then compare SHA-256 digests (or equal-length HMAC buffers) using `node:crypto` `timingSafeEqual`. Reject tampered signatures, expired timestamps, malformed JSON, or unknown roles.
- **Cookie flags:** `HttpOnly; SameSite=Lax; Path=/; Max-Age=604800` + `; Secure` whenever request is HTTPS (`x-forwarded-proto === 'https'` or `url.protocol === 'https:'` or `NODE_ENV === 'production'` on non-localhost).
- **Open-redirect sanitizer (`src/core/domain/auth.ts`):**
  ```ts
  export function sanitizeNextPath(raw: string | null | undefined, fallback: string): string {
    if (!raw) return fallback;
    const trimmed = raw.trim();
    // Reject absolute URLs, protocol-relative //, backslashes, control chars, or encoded slashes/CR/LF
    if (
      !trimmed.startsWith('/') ||
      trimmed.startsWith('//') ||
      trimmed.includes('\\') ||
      /[\u0000-\u001f\u007f]/.test(trimmed) ||
      /%2f|%5c|%0d|%0a/i.test(trimmed)
    ) {
      return fallback;
    }
    return trimmed;
  }
  ```
- **Role-smart default landing (`D-02`):** `moderators` → `/moderator`, `analysts` → `/map`, `residents` → `/dashboard`.
- **AuthzGuard (`src/lib/auth/authz-guard.ts`):** Always called inside Route Handlers, Server Actions, and protected RSCs. `requireSession()` returns verified `SessionUser` or throws `AuthzError('UNAUTHENTICATED', 401)`; `requireRole(allowed: UserRole[])` checks intersection with `session.groups` or throws `AuthzError('FORBIDDEN', 403)`.

### 6. Privacy Masking, PII-Stripped DTOs & Shared Delhi NCR Seed

- **Masking helper (`D-05`):**
  - `user_profiles.hide_name_publicly` defaults to `false` (opt-in OFF).
  - `reports.hide_name_publicly` defaults to `false` (per-report override ready for Phase 6).
  - Public author label rule: `if (profile.hideNamePublicly || report?.hideNamePublicly) return locale === 'hi' ? 'सत्यापित निवासी' : 'Verified Resident'; else return profile.displayName;`.
  - Keep `reporter_id` / `user_id` linked internally in DB for spam control & author reopen checks, **never** serialized in public DTOs.
- **PII-stripped DTO allowlist (`D-06`):** Use Zod `.strict()` schemas in `src/core/domain/public-dto.ts`. Forbidden keys in public responses: `email`, `phone`, `cognitoSub`, `userId`, `reporterId`, `s3Key` (raw private bucket key), `internalNote`, `aiExtractionRawPii`. Filter `issue_timeline_events` strictly to `visibility === 'public'` before returning from unauthenticated RSC loaders or `/api/public/*`.
- **Shared Seed Budget (`D-10`, `D-11`):** `src/core/seed/delhi-ncr.ts` exports deterministic UUIDs, timestamps, coordinates (WGS84 `[lng, lat]`), and 1024-dim deterministic unit vectors (`embedding_model: 'local-seeded-v1'` so Phase 7 cosine matching can filter/guard cleanly without mixing spaces with live Cohere!).
  - **3 demo personas:** `resident-demo` (`Aarav Mehta`, `residents`), `moderator-demo` (`Priya Sharma`, `moderators`), `analyst-demo` (`Rohan Verma`, `analysts`) — all with deterministic `local:<persona>` `cognito_sub` and `hide_name_publicly: false`.
  - **22 canonical issues** across 6 areas:
    - Connaught Place (`NDMC`): 4 issues (includes **`dl-rd-001`**, Rajiv Chowk Metro Gate 4, `evidenceCount: 3`, `confirmCount: 8`, EN/HI/Hinglish snippets preserved verbatim!)
    - Lajpat Nagar (`MCD`): 4 issues (includes **`dl-gb-002`**, Hindi title, `evidenceCount: 5`)
    - Rohini (`DJB`/`MCD`): 4 issues (includes **`dl-wl-003`**, Hinglish title, `evidenceCount: 4`)
    - Dwarka (`DDA`/`PWD`): 3 issues (includes **`dl-sl-004`**, resolved streetlight, `evidenceCount: 2`)
    - Sector 62 Noida (`Noida Authority`): 4 issues (includes **`up-dr-005`**, `needs_review` drain, `evidenceCount: 4`)
    - Gurugram (`GMDA`): 3 issues (includes **`hr-rd-006`**, `reopened` fake-closure story, `evidenceCount: 3`)
  - **54 evidence items exact:** first 6 preserved issues = `3 + 5 + 4 + 2 + 4 + 3 = 21` evidence items; remaining 16 issues = `33` evidence items (`21 + 33 = 54` exact!).
  - **3 mandatory narratives:** (a) **1 merged cluster** (`workflow_status: 'merged'`, `open311_status: 'closed'`, active `issue_merges` row + paired `issue_merged_out`/`issue_merged_in` timeline events), (b) **1 pending borderline duplicate pair** (`duplicate_candidates` row with `confidence_tier: 'confirm_prompt'`, `combined_score` ~`0.74`, `resident_decision: 'pending'`, `moderator_decision: 'pending'`), (c) **1 reopened fake-closure story** (`hr-rd-006` timeline: `reported → in_progress → resolved → reopened`).
  - **Seed media (`D-11`):** Local inline SVG/CSS evidence preview card descriptors (e.g., `/seed-evidence/<key>.svg` or structured `previewCard` metadata — zero external image URLs!). Static SVGs under `public/seed-evidence/` work cleanly across Next.js SSR, MapLibre popups, and local/AWS demos.
- **Local JSON snapshot store (`D-07`):** `.local-data/civiclens-db.json` (already gitignored). Lazy auto-init on first read from `delhi-ncr.ts`, atomic writes via write-temp-then-`renameSync`, resettable via `scripts/seed.ts --reset` (`npm run seed:reset`).
- **UI shell backward compatibility:** Make `sessionUser?: PublicSessionUser | null` optional on `PublicHeader` and `DashboardShell` (or fetch via small server wrapper / `AuthSessionProvider` initialized in `src/app/layout.tsx`) so all existing pages stay clean and display the signed-in pill + role badge + Sign Out button + privacy toggle (`D-03`, `D-05`). Notice `src/app/layout.tsx` already reads server cookie state (`getServerLocale()`) — adding `getServerSessionSummary()` there gives zero-flash SSR user pill across **every** route without editing all 9 page files individually!

## Validation Architecture

### Test Framework & Commands
- **Runner:** Vitest `5.1.2` (`npm test` → `vitest run`)
- **Static checks:** `npm run typecheck`, `npm run lint`, `npm run build`
- **Node env note:** Use `// @vitest-environment node` at top of server crypto/DB/proxy/route tests.

### Wave 0 / Phase 3 Test Matrix

| Req ID | Test File | Coverage |
|---|---|---|
| `AUTH-01` | `src/lib/auth/__tests__/cognito-server.test.ts` | Extracts `cognito:groups` from mocked `fetchAuthSession`, defaults missing groups to `['residents']`, handles missing `amplify_outputs.json` gracefully without static import crash |
| `AUTH-02` | `src/lib/auth/__tests__/authz-guard.test.ts`, `src/core/domain/__tests__/auth.test.ts`, `src/__tests__/proxy.test.ts` | `AuthzGuard` enforces `401`/`403` for anonymous/wrong-group callers; `sanitizeNextPath` rejects `//evil.com`, `https://`, `\`, `%2f`, control chars; `proxy.ts` redirects only protected routes and passes public routes |
| `AUTH-03` | `src/lib/auth/__tests__/local-session.test.ts`, `src/app/api/auth/__tests__/auth-routes.test.ts` | HMAC-SHA256 sign/verify round-trip, tamper rejection, expiry rejection, `timingSafeEqual`, HTTPS-gated `Secure`, fail-closed when `NODE_ENV=production` lacks `SESSION_SECRET` or `ALLOW_DEMO_FALLBACK=true`; persona sign-in blocked when `AUTH_MODE=cognito` |
| `AUTH-04` | `src/core/domain/__tests__/public-dto.test.ts`, `src/app/api/auth/__tests__/auth-routes.test.ts` | `hideNamePublicly` defaults `false`; toggling `true` masks public DTO author to `"Verified Resident"` (EN) / `"सत्यापित निवासी"` (HI) while keeping internal `userId` linked |
| `DATA-01` | `src/db/__tests__/schema.test.ts` | Verifies custom `geographyPoint4326` (`dataType() === 'geography(Point,4326)'`, EWKT/EWKB parse, bounds validation), `vector(1024)` + `embedding_model`, all 9 tables, `UNIQUE(user_id, canonical_issue_id)`, `open311_status` (`open\|closed`), `version`, and generated SQL migration assertions (`USING gist`, `USING hnsw`, `vector_cosine_ops`, `CREATE EXTENSION`) |
| `DATA-02` | `src/core/seed/__tests__/delhi-ncr.test.ts`, `src/core/adapters/__tests__/local-store.test.ts` | Exact **22 canonical issues**, **54 evidence items**, 6 Delhi NCR areas, `dl-rd-001` preserved verbatim, EN/HI/Hinglish mix, 1 merged cluster, 1 pending borderline duplicate, 1 reopened fake-closure story, `.local-data` persistence + reset, zero external HTTP image URLs |
| `DATA-03` | `src/core/domain/__tests__/public-dto.test.ts`, `src/app/api/public/__tests__/public-issues.test.ts` | Strict DTO assertions confirming zero `email`, `phone`, `userId`, `reporterId`, `cognitoSub`, raw `s3Key`, or `visibility='internal'` timeline events leak from unauthenticated endpoints |

## Security Domain (ASVS L1)

| ASVS Area | Risk | Mitigation in Phase 3 |
|---|---|---|
| **V2 Authentication** | Weak/forged local cookies; prod demo bypass | HMAC-SHA256 signed `HttpOnly` `SameSite=Lax` cookie, HTTPS-gated `Secure`, `SESSION_SECRET` ≥32 bytes required in prod, `timingSafeEqual` digest check, explicit `AUTH_MODE=local` guard (404/403 on persona endpoint when `AUTH_MODE=cognito`), fail-closed `env.ts` |
| **V3 Session Management** | Token leakage / cross-request contamination | Per-request `runWithAmplifyServerContext({ nextServerContext: { cookies } })` (never cached global session); client Amplify configured with `{ ssr: true }`; `signOut` clears cookie with `Max-Age=0` and calls Amplify `signOut()` |
| **V4 Access Control** | Privilege escalation / `proxy.ts`-only auth | Self-signup never accepts role param (defaults to `residents`); authoritative `AuthzGuard` on every write, private read, and moderator endpoint; `proxy.ts` is UX-only |
| **V5 Input & Redirect Validation** | Open redirect on `?next=`, malformed IDs | `sanitizeNextPath()` rejects protocol-relative `//`, absolute URLs, backslashes, encoded slashes, CR/LF, control chars; `SafeIdSchema` & Zod `.strict()` on all payloads |
| **V6 Data Protection / Privacy** | PII exposure in public APIs / internal notes leaked | Explicit allowlist `PublicIssueDTO`/`PublicTimelineEventDTO` stripping email/phone/`userId`/`cognitoSub`/raw `s3Key`; `visibility='public'` filter enforced in repository layer; `"Hide Name Publicly"` masking |
| **V14 Secrets Hygiene** | Secrets committed or dumped into `.env.production` | Keep `SESSION_SECRET` and Aurora secret ARNs OUT of `amplify.yml` `.env.production` allowlist; `.local-data/` and `amplify_outputs*.json` remain gitignored |

## Common Pitfalls & Quick Checklist

1. **Never use Drizzle `geometry()`** for meter-radius queries — use custom `geographyPoint4326` returning `geography(Point,4326)`.
2. **Never import `amplify_outputs.json` statically** — load dynamically via `node:fs` only when `AUTH_MODE=cognito`.
3. **Never export `runtime` in `src/proxy.ts`** — Next.js 16 throws an error; Node.js runtime is automatic.
4. **Never add `import 'server-only'`** to `src/db/schema.ts`, `src/db/custom-types.ts`, `src/core/seed/delhi-ncr.ts`, or `scripts/seed.ts`.
5. **Preserve `dl-rd-001`..`hr-rd-006`** IDs, titles, areas, jurisdictions, and snippets in the 22-issue seed so Phase 1 landing cards and `computeImpactStats` stay unbroken.
6. **Keep `AI_MODE=bedrock` and `STORAGE_MODE=s3` throwing explicitly** inside `getPorts()` until Phase 6 binds them (no silent fallback!).
7. **Always use `npm run typecheck && npm run lint && npm test && npm run build`** as the Phase 3 verification gate, and update `src/core/__tests__/adapters.test.ts` expectations cleanly for the 22-issue seed and newly bound `DATA_SOURCE=aws` / `AUTH_MODE=cognito` ports.
