---
phase: 03-authentication-and-database
plan: 01
subsystem: database
tags: [drizzle-orm, postgresql, postgis, pgvector, aws-data-api, migrations, schema]

requires:
  - phase: 02-aws-amplify-infrastructure
    provides: Aurora PostgreSQL Serverless v2 RDS Data API construct, env loader, and Cognito group names (residents, moderators, analysts)
provides:
  - Pinned Phase 3 runtime and CLI packages (drizzle-orm, pg, aws-amplify, @aws-amplify/adapter-nextjs, drizzle-kit, @types/pg)
  - Custom Drizzle geographyPoint4326 type emitting geography(Point,4326) with WGS84 validation and EWKT/EWKB parsing
  - 9-table non-destructive Evidence-to-Accountability PostgreSQL schema with GiST, HNSW vector_cosine_ops, and UNIQUE(user_id, canonical_issue_id)
  - Lazy server-only dual-driver Drizzle factory (Aurora RDS Data API + node-postgres)
  - Journaled SQL migrations (0000_extensions.sql + 0001_evidence_graph.sql) and passing schema unit tests
affects: [03-02, 03-03, 03-04, 04-resident-dashboard, 05-map-intelligence, 06-ai-reporting, 07-deduplication, 08-accountability-timeline, 09-moderator-dashboard]

tech-stack:
  added:
    - "drizzle-orm@0.45.4"
    - "pg@8.23.1"
    - "aws-amplify@6.22.3"
    - "@aws-amplify/adapter-nextjs@1.8.2"
    - "drizzle-kit@0.31.11"
    - "@types/pg@8.23.1"
  patterns:
    - "Custom Drizzle customType for spheroid geography(Point,4326) with strict WGS84 bounds check and EWKT/EWKB parsing"
    - "CLI-safe schema modules (no import 'server-only' in src/db/custom-types.ts or src/db/schema.ts)"
    - "Dual-driver lazy DB factory switching between drizzle-orm/aws-data-api/pg and globalThis-cached pg.Pool"
    - "Ordered Drizzle SQL migrations bootstrapping pgcrypto, postgis, and vector before table DDL"

key-files:
  created:
    - drizzle.config.ts
    - drizzle/0000_extensions.sql
    - drizzle/0001_evidence_graph.sql
    - drizzle/meta/_journal.json
    - drizzle/meta/0000_snapshot.json
    - drizzle/meta/0001_snapshot.json
    - src/db/custom-types.ts
    - src/db/schema.ts
    - src/db/index.ts
    - src/db/__tests__/schema.test.ts
  modified:
    - package.json
    - package-lock.json

key-decisions:
  - "Exact-pinned Phase 3 package versions (removed default npm ^ prefixes) in both package.json and lockfile root entry while preserving typescript@^5.9.3, @types/node@^22.20.8, and eslint@^9.39.5"
  - "Unquoted \"geography(Point,4326)\" to geography(Point,4326) in generated drizzle/0001_evidence_graph.sql so PostgreSQL parses the PostGIS typmod instead of treating it as a quoted identifier"
  - "Added strict hex regex and EWKB point geometry-type mask validation inside geographyPoint4326.fromDriver to prevent decoding arbitrary strings"

patterns-established:
  - "Dual status model on canonical_issues: open311_status ('open'|'closed') alongside granular workflow_status and optimistic-locking version"
  - "Privacy separation at schema level: hide_name_publicly defaults to false on user_profiles and reports; visibility enum ('public'|'internal') on issue_timeline_events; private s3_key and internal_note on dedicated nullable columns"

requirements-completed:
  - DATA-01
  - DATA-02

duration: 4min
completed: 2026-12-24
---

# Phase 03 Plan 01: Dependencies & Evidence Graph Database Schema Summary

**Pinned Drizzle ORM 0.45.4 / Amplify 6.22.3 stack with custom `geography(Point,4326)` type, 9-table non-destructive Evidence Graph PostgreSQL schema (`vector(1024)` HNSW + GiST), dual-driver DB client, and ordered SQL migrations**

## Performance

- **Duration:** ~4 min
- **Started:** 2026-12-24T12:54:57Z
- **Completed:** 2026-12-24T12:58:20Z
- **Tasks:** 3
- **Files modified:** 12

## Accomplishments
- Installed exact-pinned Phase 3 dependencies (`drizzle-orm@0.45.4`, `pg@8.23.1`, `aws-amplify@6.22.3`, `@aws-amplify/adapter-nextjs@1.8.2`, `drizzle-kit@0.31.11`, `@types/pg@8.23.1`) while preserving existing pins (`typescript@^5.9.3`, `@types/node@^22.20.8`, `eslint@^9.39.5`) and added `db:generate`, `db:migrate`, `seed`, and `seed:reset` scripts.
- Implemented `src/db/custom-types.ts` (`geographyPoint4326` returning `geography(Point,4326)`, WGS84 bounds validation, EWKT + EWKB LE/BE parsing), `src/db/schema.ts` (all 10 enums and 9 Evidence Graph tables with GiST, HNSW `vector_cosine_ops`, `embedding_model`, `open311_status`, `workflow_status`, `version`, `hide_name_publicly` defaulting `false`, and `UNIQUE(user_id, canonical_issue_id)` on `issue_confirmations`), lazy server-only `src/db/index.ts`, and `drizzle.config.ts`.
- Generated ordered Drizzle SQL migrations (`drizzle/0000_extensions.sql` bootstrapping `pgcrypto`, `postgis`, `vector` before `drizzle/0001_evidence_graph.sql`) and verified schema/DDL behavior with 14 passing Vitest unit tests, `typecheck`, and `lint`.

## Task Commits

Each task was committed atomically:

1. **Task 1: Install pinned Phase 3 packages and add database CLI scripts** - `5d01218` (feat)
2. **Task 2: Author custom geographyPoint4326 type, 9-table Evidence Graph schema, dual-driver DB factory, and drizzle.config.ts** - `453043f` (feat)
3. **Task 3: Generate ordered Drizzle SQL migrations (extensions + Evidence Graph DDL) and author schema tests** - `92a9ed9` (feat)

## Verification Results

- **Task 1 pin & lockfile check:** Passed (`drizzle-orm: '0.45.4'`, `pg: '8.23.1'`, `aws-amplify: '6.22.3'`, `@aws-amplify/adapter-nextjs: '1.8.2'`, `drizzle-kit: '0.31.11'`, `@types/pg: '8.23.1'`, `@aws-sdk/client-rds-data: '3.1197.0'`, `tsx: '4.23.16'`, `typescript: '^5.9.3'`, `@types/node: '^22.20.8'`, `eslint: '^9.39.5'`, scripts `db:generate`, `db:migrate`, `seed`, `seed:reset`).
- **Task 2 `npm run typecheck`:** Exited 0.
- **Task 3 `npx vitest run src/db/__tests__/schema.test.ts`:** `1 passed (1)`, `14 passed (14)` in 4ms.
- **Task 3 `npm run typecheck && npm run lint`:** Both exited 0 with zero errors.

## Files Created/Modified
- `package.json` - Added exact-pinned Phase 3 deps and `db:generate`, `db:migrate`, `seed`, `seed:reset` scripts.
- `package-lock.json` - Synced resolved packages and exact root dependency ranges.
- `src/db/custom-types.ts` - Custom Drizzle `geographyPoint4326` type with WGS84 validation and EWKT/EWKB parser.
- `src/db/schema.ts` - Complete 9-table Evidence-to-Accountability PostgreSQL schema (CLI-safe, no `server-only`).
- `src/db/index.ts` - Lazy `server-only` dual-driver Drizzle factory (`aws-data-api/pg` + `node-postgres`).
- `drizzle.config.ts` - Drizzle Kit config switching between `aws-data-api` and `DATABASE_URL`.
- `drizzle/0000_extensions.sql` - Custom bootstrap SQL for `pgcrypto`, `postgis`, and `vector` (+ `hnsw.iterative_scan` Phase 7 note).
- `drizzle/0001_evidence_graph.sql` - Generated DDL for all 10 enums, 9 tables, FKs, GiST, HNSW `vector_cosine_ops`, and unique confirmation index.
- `drizzle/meta/_journal.json`, `drizzle/meta/0000_snapshot.json`, `drizzle/meta/0001_snapshot.json` - Migration metadata ordering `0000_extensions` before `0001_evidence_graph`.
- `src/db/__tests__/schema.test.ts` - 14 unit tests covering `geographyPoint4326`, schema tables/defaults/constraints, CLI safety, and generated SQL/journal checks.

## Decisions Made
- Removed default `^` prefixes added by `npm install` on the 6 newly installed Phase 3 packages so `package.json` and the `package-lock.json` root entry reflect exact audited pins.
- Tightened `geographyPoint4326.fromDriver` to require even-length hex strings matching `/^[0-9a-fA-F]+$/`, valid EWKB byte order (`0`/`1`), `EWKB_POINT_TYPE === 1`, and finite WGS84 bounds on parsed outputs.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] Unquoted PostGIS `geography(Point,4326)` typmod in generated SQL migration**
- **Found during:** Task 3 (`drizzle-kit generate --name=evidence_graph`)
- **Issue:** Drizzle Kit double-quoted custom type output as `"location" "geography(Point,4326)" NOT NULL` on `canonical_issues` and `reports`. In PostgreSQL DDL, double quotes make it a quoted type identifier and fail against PostGIS with `type "geography(Point,4326)" does not exist`.
- **Fix:** Removed the surrounding double quotes in `drizzle/0001_evidence_graph.sql` so both columns emit `"location" geography(Point,4326) NOT NULL`, and added an explicit regression assertion (`expect(sql).not.toContain('"geography(Point,4326)"')`) in `src/db/__tests__/schema.test.ts`.
- **Files modified:** `drizzle/0001_evidence_graph.sql`, `src/db/__tests__/schema.test.ts`
- **Verification:** `npx vitest run src/db/__tests__/schema.test.ts` passed (14/14).
- **Committed in:** `92a9ed9` (Task 3 commit)

**2. [Rule 3 - Blocking] Synced `package-lock.json` root ranges locally due to npm `EALLOWREMOTE` guard**
- **Found during:** Task 1 (exact-pin verification)
- **Issue:** `npm install` saved `^` ranges in `package.json` and `package-lock.json`; after stripping `^` in `package.json`, `npm install --package-lock-only` failed with `EALLOWREMOTE` trying to verify an unrelated `@aws-cdk/cloud-assembly-api` tarball.
- **Fix:** Directly updated the 6 matching range strings in `package-lock.json`'s root `packages[""]` block and verified every resolved `node_modules/<pkg>.version` matched the exact pinned version.
- **Files modified:** `package.json`, `package-lock.json`
- **Verification:** Node assertion script verified both `package.json` pins and `package-lock.json` resolved versions exited 0.
- **Committed in:** `5d01218` (Task 1 commit)

---

**Total deviations:** 2 auto-fixed (1 bug, 1 blocking)
**Impact on plan:** Both fixes are necessary for live PostgreSQL DDL validity and exact pin hygiene. No scope creep.

## Issues Encountered
- Note: `npm install` emitted non-blocking `npm warn install-scripts` messages for blocked lifecycle scripts (existing workspace policy) and `glob@10` / `@esbuild-kit/*` deprecation warnings; no install scripts were approved or executed.

## User Setup Required
None - no external service configuration required for Plan 03-01. Live Aurora/Docker migration execution happens after credentials/DB are active (`npx drizzle-kit migrate`).

## Next Phase Readiness
- Schema contract (`src/db/schema.ts`), custom geography type (`src/db/custom-types.ts`), dual-driver DB client (`src/db/index.ts`), and ordered migrations (`drizzle/`) are locked and ready for Plan 03-02's deterministic Delhi NCR seed (`src/core/seed/delhi-ncr.ts`), `scripts/seed.ts`, and dual repositories.

## Self-Check: PASSED

- All 12 created/modified files exist on disk and are committed cleanly in `5d01218`, `453043f`, and `92a9ed9`.
- `npm run typecheck`, `npm run lint`, and `npx vitest run src/db/__tests__/schema.test.ts` all passed.
- `.planning/STATE.md` and `.planning/ROADMAP.md` were not modified by this plan executor.

---
*Phase: 03-authentication-and-database*
*Completed: 2026-12-24*
