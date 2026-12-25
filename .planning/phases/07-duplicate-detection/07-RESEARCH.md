# Phase 7: Duplicate Detection — Research

**Researched:** 2026-12-25
**Domain:** Hybrid Geospatial + Vector Duplicate Detection (`DEDUP-01`–`DEDUP-04`), AWS Bedrock Embeddings (`InvokeModelCommand`), PostGIS + `pgvector` (Aurora RDS Data API & `node-postgres`), Reversible Auto-Link & Step 3 Confirmation UX
**Confidence:** HIGH (all codebase contracts, Drizzle `0.45.4` driver internals, AWS SDK `3.1197.0` types, and seed cosine math verified directly against the repo)

---

## User Constraints

*(Copied verbatim from `.planning/phases/07-duplicate-detection/07-CONTEXT.md`.)*

### Phase Boundary
Deliver hybrid-confidence duplicate detection (`DEDUP-01`–`DEDUP-04`) connecting incoming resident reports to existing canonical civic issues across Delhi NCR:
- Spatial CTE pre-filter (`geography(Point, 4326)` category-tuned meter radius via `ST_DWithin` + GiST index) plus exact cosine similarity over `vector(1024)` embeddings (`cohere.embed-multilingual-v3` via `InvokeModelCommand` primary, `amazon.titan-embed-text-v2:0` fallback, strict `embedding_model` equality guard) computed from normalized EN summaries — with equivalent Haversine + cosine parity in `DATA_SOURCE=local` / `AI_MODE=mock`.
- Calibrated 3-band confidence routing (`High >= 0.88` same-category tight radius auto-link, `Medium 0.60–0.87` resident prompt, `Low < 0.60` new canonical issue + `>= 0.45` borderline Moderator queue entry) verified against a labeled EN/HI/Hinglish Delhi NCR true-positive + hard-negative evaluation fixture.
- Inline duplicate confirmation panel inside Step 3 (`Confirm & Submit`) of `/report` displaying the top 1–3 nearby canonical issues (photo/SVG preview, distance in meters, status, match factors & %) with `"+1 Confirm & Attach My Evidence"` or `"Submit as Separate Issue"`.
- Automatic canonical metric rollups (`evidenceCount`, `confirmCount`, `uniqueReporters`, `corroborationScore`, `priorityIndex`) via a single shared pure helper reused across local and PostgreSQL paths on every link, confirm, merge, or split operation.

*Out of scope for Phase 7:* Full `/issues/[id]` Timeline UI & HI↔EN toggle / resident reopen flow (Phase 8), Moderator side-by-side Merge/Unmerge/Split dashboard UI (Phase 9), live AWS provisioning/deployment of unconfigured cloud accounts (Phase 2/10).

### Locked Decisions
- **D-01:** Use **category-tuned meter search radii** (with `tightRadius` gating auto-links and `searchRadius` gating spatial pre-filter):
  - `pothole`: `80m` search (tight `<= 40m`)
  - `streetlight`: `60m` search (tight `<= 30m`)
  - `water_leakage`: `100m` search (tight `<= 50m`)
  - `drainage`: `120m` search (tight `<= 60m`)
  - `garbage`: `100m` search (tight `<= 50m`)
  - *Cross-category candidate lookup* (when searching borderline pairs or mismatched categories) uses the wider of the two radii (or category radius) and never qualifies for `High` auto-link.
- **D-02:** Use **hybrid weighted scoring** normalized to `[0, 1]`:
  - `0.30` geospatial proximity decay (smooth falloff inside `searchRadius`)
  - `0.45` embedding cosine similarity (clamped `[0, 1]`)
  - `0.15` category match (`1.0` exact match, `0.0` mismatch)
  - `0.10` temporal recency decay (active open issues inside 14–30 day window)
  - Exclude merged shadow issues (`workflowStatus === 'merged'`) and rejected issues from active duplicate targets. (Resolved/closed issues within the active window may be noted or excluded per calibration; default: target active open issues plus recently resolved `< 7d` only if helpful — planner should verify against the labeled Delhi NCR eval fixture!)
- **D-03:** Borderline moderator review floor is **`0.45`**: `Low` (`< 0.60`) creates a new canonical issue, and any candidate with `0.45 <= combinedScore < 0.60` is persisted in `duplicate_candidates` with `moderatorDecision: 'pending'` for Phase 9 triage.
- **D-04:** **High (`>= 0.88`)** auto-links the incoming report/evidence to the top matching canonical issue **ONLY when** `categoryMatch === true` AND `geoDistanceMeters <= tightRadiusMeters`. If `combinedScore >= 0.88` fails either safety gate, downgrade to `Medium` (`confirm_prompt`).
- **D-05:** Every auto-link persists:
  - `duplicate_candidates` row (`confidenceTier: 'auto_link'`, `residentDecision: 'auto_linked'`, `moderatorDecision: 'pending'`),
  - `ai_inferences` row (`taskType: 'duplicate_match'`, model ID, prompt/scorer version, mode `'live_aws' | 'demo_fallback'`, factors breakdown),
  - public `issue_timeline_events` node (`eventType: 'ai_auto_linked'`, `visibility: 'public'`, explainable factors, zero PII),
  - **reversible undo action** on the Step 3 success screen (`"Not the same issue? Submit as Separate Issue"`) so the resident can cleanly split/unlink their just-submitted report if the AI over-linked.
- **D-06:** **Medium (`0.60 <= score < 0.88`)** routes to `confirm_prompt` returning the top 1–3 candidates. **Low (`< 0.60`)** creates a new canonical issue (and queues `>= 0.45` pairs in `duplicate_candidates`).
- **D-07:** Run an **inline duplicate check on Step 3 (`Confirm & Submit`) of `/report`** before creating a canonical issue (when moving onto Step 3 or via automatic inline fetch with crisp loading state; never blocks manual fallback if check errors).
- **D-08:** When 1–3 `confirm_prompt` candidates exist, render an inline **mint/orange-accented duplicate review card** inside Step 3 showing each candidate's:
  - local SVG or public evidence preview thumbnail,
  - title (`lang="hi"` matra-safe),
  - distance in meters (Western numerals, e.g., `38 m away`),
  - status + category pills,
  - match score % + crisp factor chips (e.g., `Same category`, `38 m`, `82% text match`),
  - primary action **`"+1 Confirm & Attach My Evidence"`** (links evidence + records idempotent `issue_confirmations` row when appropriate while keeping `evidenceCount` distinct from `confirmCount`!),
  - secondary action **`"Submit as Separate Issue"`** (creates new canonical issue, logs `residentDecision: 'rejected_separate'` in `duplicate_candidates` for Phase 9 awareness).
- **D-09:** Live AWS embeddings (`AI_MODE=bedrock`) call **`cohere.embed-multilingual-v3`** via **`InvokeModelCommand`** (`1024`-dim, `input_type: 'search_document'` when indexing / `'search_query'` when matching — never `ConverseCommand`!), with **`amazon.titan-embed-text-v2:0`** fallback if Cohere is unavailable/unconfigured. Always compute embeddings from **`normalizedSummaryEn`** (with `normalizedTitleEn` prepended for crisp context).
- **D-10:** Enforce a strict **`embedding_model` equality guard**: only compare vectors whose `embeddingModel` matches the active query `modelId`; skip mismatched rows safely (falling back to geo/category/temporal scoring or logging mismatch without mixing incompatible vector spaces).
- **D-11:** Local fallback (`AI_MODE=mock`) uses a **deterministic `1024`-dim semantic-token hashing embedding (`local-seeded-v1`)** aligned with `src/core/seed/delhi-ncr.ts` so EN/HI/Hinglish normalized summaries sharing Delhi NCR civic terms yield realistic high cosine similarity against seeded issues without external APIs or WASM.
- **D-12:** Define **one pure shared canonical metric rollup helper** (`recomputeCanonicalMetrics` in `src/core/domain/metrics.ts`) computing `evidenceCount`, `confirmCount`, `uniqueReporters`, `corroborationScore`, and `priorityIndex` from evidence/confirmation rows (matching `delhi-ncr.ts` formula parity!). Call it identically on link, confirm, undo-split, and export it for Phase 8 confirms and Phase 9 merges/splits.

### Claude's Discretion
- Exact API route paths (e.g., `POST /api/reports/duplicates/check`, extending `POST /api/reports/submit` with optional `duplicateDecision` + `targetCanonicalIssueId`, and `POST /api/reports/[reportId]/unlink` for the reversible auto-link undo).
- Exact local-store / Postgres `duplicate_candidates` persistence details (preserving `civiclens-db.json` compatibility & `CIVICLENS_LOCAL_STORE_PATH` isolation).
- Exact SQL CTE wording (`ST_DWithin(location, ST_SetSRID(ST_MakePoint($lng, $lat), 4326)::geography, $radius)`, `1 - (embedding <=> $vec::vector)`) respecting `geographyPoint4326` `{ lng, lat }` ordering.
- Exact labeled EN/HI/Hinglish Delhi NCR duplicate evaluation fixture (`tests/ai/duplicate-eval.test.ts`) verifying precision/recall separation across `High`, `Medium`, `Low`, and `hard-negative` pairs.
- Exact `EN | हिं` microcopy for `reportWizard` duplicate prompt strings (Western numerals `0–9`, `leading-[1.5]`, `min-h-12` hit targets, fluid responsive `min-w-0 max-w-full`).

### Deferred Ideas
- Full `/issues/[id]` Timeline UI with HI↔EN toggle & resident reopen flow (Phase 8: `TIME-01`–`TIME-04`).
- Moderator side-by-side duplicate triage queue, Merge/Unmerge/Split UI, and closing-photo check (Phase 9: `MOD-01`–`MOD-04`).
- Live `ap-south-1` Bedrock Cohere v3 / Titan v2 throughput & Aurora pgvector HNSW recall tuning (gated on live AWS credentials; offline contract verified via injected SDK mocks).

---

## Project Constraints (from GEMINI.md)

- **Stack:** Next.js `16.5.3` App Router, React `19.3.1`, TypeScript `^5.9.3` (pinned), Tailwind CSS v4, `shadcn/ui` (`--base radix`), AWS Amplify Gen 2, Aurora PostgreSQL Serverless v2 (RDS Data API) + `postgis` + `pgvector`, Amazon Bedrock Runtime (`@aws-sdk/client-bedrock-runtime@3.1197.0`), Vitest `5.1.2`.
- **Hexagonal seam:** UI components never import `@aws-sdk/*` or `src/lib/env`. All AI, storage, DB, and auth access flows through `src/core/ports/` + `src/core/adapters/`.
- **Demo resilience:** `DATA_SOURCE=local` / `AI_MODE=mock` must run with zero AWS credentials, zero Docker, and zero WASM dependencies.
- **No IAM regressions:** `amplify/backend.ts` **already grants `bedrock:InvokeModel`** to `cohere.embed-multilingual-v3`, `amazon.titan-embed-text-v2:0`, and `amazon.nova-lite-v1:0` (lines 142–163). Do **not** alter `amplify/backend.ts` or `amplify/functions/ai-pipeline/resource.ts` IAM policies in Phase 7.
- **Design system (`01-UI-SPEC.md`):** Exactly 4 sizes (`14/16/24/36px`), 2 weights (`400`/`600` — zero `font-medium`/`font-bold`), Devanagari `leading-[1.5]` (`lang="hi"` on Hindi issue titles), Western numerals `0–9` with `tabular-nums`, `min-h-12` (`48px`) hit targets, `data-lenis-prevent` on scrollable inner panels, `overflow: clip` (never `hidden` on sticky ancestors).
- **`amplify/tsconfig.json` has NO `@/*` alias:** Confirmed in `amplify/tsconfig.json` (only `$amplify/*` is mapped). Keep any new pure domain module that might be imported by `amplify/` free of `@/*`, `server-only`, and `node:*` imports. Note: `src/core/domain/metrics.ts` currently imports `@/core/domain/types` — if `metrics.ts` is ever imported from `amplify/`, switch that single import to `'./types'` (zero risk to Next.js/Vitest).

---

## Executive Summary & Critical Findings

Inspecting the actual codebase surfaced **four high-impact findings** that MUST shape the Phase 7 plans:

1. **Seed vector trap (`createDeterministicEmbedding`):** `src/core/seed/delhi-ncr.ts` currently puts ~88% of vector energy inside a 128-dim topic block (`baseSignal = 0.65 + 0.25 * rand()`). ANY two same-category issues yield **`cos ≈ 0.93`** regardless of text! Under `D-02` weights (`0.30/0.45/0.15/0.10`), a hard-negative unrelated pothole `20m` away scores **`0.8935` (`>= 0.88` FALSE auto-link!)**. `src/core/seed/__tests__/delhi-ncr.test.ts` only asserts `length === 1024`, `unit norm`, and `embeddingModel === 'local-seeded-v1'` — **not** exact element values. Updating `local-seeded-v1` to a shared **blended EN/HI/Hinglish semantic-token + moderate topic unit vector** in both `delhi-ncr.ts` and `local/ai-pipeline.ts` fixes false auto-links cleanly while keeping `delhi-ncr.test.ts` passing verbatim.
2. **Seed `confirmCount` vs `issueConfirmations` row discrepancy:** `src/core/seed/delhi-ncr.ts` (lines 1773–1796) stores `raw.confirmCount` (e.g., `8` for `dl-rd-001`, `14` for `hr-rd-006`) directly on `canonicalIssues`, while inserting only **1–3** rows into `issueConfirmations`! **Critical trap:** if `recomputeCanonicalMetrics()` blindly overwrites `confirmCount` with `SELECT COUNT(*) FROM issue_confirmations`, the first `"+1 Confirm"` on `dl-rd-001` would drop `confirmCount` from **`8` → `3`**! Fix: compute `confirmCount` delta-safely (`storedConfirmCount + delta`, where `delta` is `+1` only when `issueConfirmations` insert actually conflicted = false / inserted new row, and `-1` only when undoing a confirmation created by the unlinked report), while computing `evidenceCount` and `uniqueReporters` directly from `evidence_items` rows.
3. **Drizzle `0.45.4` + Aurora RDS Data API parameter serialization:** Confirmed inside `node_modules/drizzle-orm/aws-data-api/common/index.js` (`toValueParam`) and `node_modules/drizzle-orm/sql/functions/vector.js` (`cosineDistance`). RDS Data API **throws** on raw JS arrays (`Unknown type for ...`), and Drizzle's built-in `cosineDistance()` omits `::vector` casting! You **must** serialize the validated `1024`-dim `number[]` to JSON string (`JSON.stringify(vec)`) and explicitly cast `${vectorLiteral}::vector` in raw SQL (`1 - (${canonicalIssues.embedding} <=> ${vectorLiteral}::vector)`). Both `aws-data-api/pg` and `node-postgres` return `{ rows }` from `db.execute(sql\`...\`)`.
4. **Existing Phase 6 test & hardcoded score mismatch:**
   - `src/core/adapters/local/__tests__/report-submit.test.ts:78` asserts `expect(issue?.embeddingModel).toBe('pending-phase-7')` — Phase 7 MUST update this assertion to `SEED_EMBEDDING_MODEL` (`'local-seeded-v1'`).
   - Phase 6 hardcoded `corroborationScore: 1` and `priorityIndex: data.severity * 20` in both `local/index.ts:657-658` and `postgres/index.ts:1123-1124`. Replacing with `recomputeCanonicalMetrics()` restores exact `delhi-ncr.ts` `computeScores()` parity (`0.23` corroboration and `severity * 14 + 4` priority for a fresh 1-evidence, 1-reporter, 0-confirm issue).

---

## Architectural Responsibility Map

| Concern | Module / Owner | Layer | Notes |
|---------|----------------|-------|-------|
| Pure duplicate math, radii, weights, 3-band router, Zod v4 DTOs, `createSemanticEmbedding` | `src/core/domain/duplicate-detection.ts` *(new)* | Domain (pure, zero `@/` or `server-only`) | Shared by local adapter, postgres adapter, API routes, eval tests, and UI types |
| Canonical metric rollups (`recomputeCanonicalMetrics`) | `src/core/domain/metrics.ts` *(extend)* | Domain (pure) | Single source of truth matching `delhi-ncr.ts` `computeScores()`; reused in Phase 7/8/9 |
| Deterministic Delhi NCR seed alignment | `src/core/seed/delhi-ncr.ts` *(update)* | Seed | Reuse `recomputeCanonicalMetrics` + `createSemanticEmbedding` (`local-seeded-v1`) |
| Embedding payload & response parsing (Cohere v3 / Titan v2) | `src/lib/aws/health-probe-core.ts` *(extend)* | Shared AWS helper | Add optional `inputType: 'search_document' \| 'search_query'` param (backward compatible) |
| Port signatures (`findDuplicateCandidates`, `unlinkAutoLinkedReport`, extended `submitReport`) | `src/core/ports/index.ts` *(extend)* | Ports | Add `'FORBIDDEN' \| 'CONFLICT'` to `PortErrorCode` in `src/core/domain/types.ts` |
| Live AWS Bedrock embeddings (`InvokeModelCommand` + Titan v2 fallback) | `src/core/adapters/bedrock/index.ts` *(extend)* | Adapter (`server-only`) | Strictly `InvokeModelCommand`, **never** `ConverseCommand` |
| Local deterministic `local-seeded-v1` embeddings | `src/core/adapters/local/ai-pipeline.ts` *(extend)* | Adapter (`server-only`) | Calls `createSemanticEmbedding(text, category?)` |
| Local duplicate search, 3-band submit branching, undo-unlink | `src/core/adapters/local/index.ts` *(extend)* | Adapter (`server-only`) | Haversine + cosine parity, `embeddingModel` guard, `issueConfirmations` dedup |
| Postgres GiST CTE + `pgvector` `<=>` duplicate search, transactional submit branching, optimistic-locked undo-unlink | `src/core/adapters/postgres/index.ts` *(extend)* | Adapter (`server-only`) | Explicit `::geography` + `::vector` casts, `onConflictDoNothing`, `version` check |
| Authenticated API endpoints | `src/app/api/reports/duplicates/check/route.ts` *(new)*, `src/app/api/reports/submit/route.ts` *(extend)*, `src/app/api/reports/[reportId]/unlink/route.ts` *(new)* | HTTP boundary | `requireSession()`, IDOR `403`, `Cache-Control: private, no-store`, Zod `.strict()` |
| Inline Step 3 duplicate review card & auto-link undo CTA | `src/components/report/DuplicateCandidatesCard.tsx` *(new)*, `StepConfirmSubmit.tsx`, `ReportWizardClient.tsx` | Client UI | Fail-open inline check, `min-h-12`, `lang="hi"`, Western numerals `0–9` |
| Bilingual EN/HI microcopy | `src/lib/i18n/dictionaries.ts` *(extend)* | i18n | New `reportWizard` duplicate review & undo keys |

---

## Standard Stack & Existing SDK Verification

All required packages are **already installed** in `package.json` — zero new npm installs are needed for Phase 7!

| Package | Installed Version | Verified Usage in Phase 7 |
|---------|-------------------|---------------------------|
| `@aws-sdk/client-bedrock-runtime` | `3.1197.0` | `InvokeModelCommand` (`InvokeModelCommandInput`, `InvokeModelCommandOutput`) |
| `drizzle-orm` | `0.45.4` | `sql` tagged template, `onConflictDoNothing`, `eq`, `and`, `notInArray`, `db.transaction` |
| `@aws-sdk/client-rds-data` | `3.1197.0` | Backing client for `drizzle-orm/aws-data-api/pg` |
| `pg` | `8.23.1` | Backing pool for `drizzle-orm/node-postgres` |
| `zod` | `^4.6.7` | Strict runtime contracts (`.strict()`) |
| `vitest` | `5.1.2` | Unit, API route, component, and EN/HI/Hinglish duplicate-eval suite |

### Verified `src/lib/env.ts` Flag
`src/lib/env.ts:57` **already defines**:
```ts
BEDROCK_EMBED_MODEL_ID: z.string().trim().min(1).default('cohere.embed-multilingual-v3'),
```
And `amplify/backend.ts:13-14` defines:
```ts
const DEFAULT_EMBED_MODEL_ID = 'cohere.embed-multilingual-v3';
const FALLBACK_EMBED_MODEL_ID = 'amazon.titan-embed-text-v2:0';
```
No new required env vars are needed.

---

## Deep-Dive Research Findings

### 1. Bedrock `InvokeModelCommand` Shapes (`@aws-sdk/client-bedrock-runtime@3.1197.0`)

`src/lib/aws/health-probe-core.ts` (lines 114–169) already implements `buildEmbeddingPayload(modelId, text)` and `extractEmbeddingVector(family, rawJson)` with `EXPECTED_EMBEDDING_DIMENSIONS = 1024`. Extend `buildEmbeddingPayload` with an optional 3rd parameter `inputType: 'search_document' | 'search_query' = 'search_query'` so indexing uses `'search_document'` and matching uses `'search_query'`.

| Model Family | Model ID | Request JSON Body | Response JSON Body |
|--------------|----------|-------------------|--------------------|
| **Cohere Embed Multilingual v3** *(primary)* | `cohere.embed-multilingual-v3` | `{ "texts": ["<title>. <summary>"], "input_type": "search_document" \| "search_query", "truncate": "END" }` | `{ "embeddings": [[number × 1024]] }` |
| **Amazon Titan Embed Text v2** *(fallback)* | `amazon.titan-embed-text-v2:0` | `{ "inputText": "<title>. <summary>", "dimensions": 1024, "normalize": true }` | `{ "embedding": [number × 1024] }` |

**Critical rules:**
- **NEVER** call `ConverseCommand` for embeddings — Bedrock rejects embedding models on the Converse API.
- Send `contentType: 'application/json'`, `accept: 'application/json'`, `body: new TextEncoder().encode(JSON.stringify(body))`.
- Decode `response.body` (`Uint8Array`) via `new TextDecoder().decode(response.body)` and validate with `extractEmbeddingVector()` (finite numbers, exact length `1024`).
- **Fallback behavior (`D-09`):** In `bedrock/index.ts`, try `env.BEDROCK_EMBED_MODEL_ID` first (`cohere.embed-multilingual-v3`). On model-access / validation / unavailable error (`AccessDeniedException`, `ResourceNotFoundException`, `ValidationException`), fall back to `amazon.titan-embed-text-v2:0` **unless** primary is already Titan v2 — and return the **actual** `modelId` that succeeded so `embedding_model` equality guard (`D-10`) never mixes vector spaces!
- **Input text normalization (`D-09`):** Format as `${normalizedTitleEn.trim()}. ${normalizedSummaryEn.trim()}` (clipped safely to Cohere's 512-token limit / `<= 1500` chars).
- **Do NOT silently fall back to `local-seeded-v1` when `AI_MODE=bedrock`!** If both Cohere and Titan fail, return `{ ok: false, error: { code: 'UNAVAILABLE', ... } }` so callers degrade safely to geo/category/temporal scoring (capped below `0.88`) instead of mixing mock vectors into Aurora.

### 2. Canonical Metrics Parity (`D-12`) & Seed `confirmCount` Catch

Exact formula from `src/core/seed/delhi-ncr.ts:1408-1421`:
```ts
export function recomputeCanonicalMetrics(input: {
  severity: number;
  evidenceCount: number;
  uniqueReporters: number;
  confirmCount: number;
}): {
  evidenceCount: number;
  confirmCount: number;
  uniqueReporters: number;
  corroborationScore: number;
  priorityIndex: number;
} {
  const evidenceCount = Math.max(0, Math.trunc(input.evidenceCount));
  const confirmCount = Math.max(0, Math.trunc(input.confirmCount));
  const uniqueReporters = Math.max(0, Math.trunc(input.uniqueReporters));
  const severity = Math.min(5, Math.max(1, Math.trunc(input.severity)));

  const corroborationScore = Number(
    Math.min(1, uniqueReporters * 0.18 + confirmCount * 0.03 + evidenceCount * 0.05).toFixed(2),
  );
  const priorityIndex = Number(
    Math.min(100, severity * 14 + evidenceCount * 4 + confirmCount * 1.5).toFixed(1),
  );

  return {
    evidenceCount,
    confirmCount,
    uniqueReporters,
    corroborationScore,
    priorityIndex,
  };
}
```
Also export a convenience wrapper `recomputeMetricsFromRows()` accepting `severity`, `evidenceRows` (for `evidenceCount` + `uniqueReporters = new Set(rows.map(r => r.reporterId)).size`), and explicit `confirmCount`.

**Seed discrepancy verified (`src/core/seed/delhi-ncr.ts:1773-1796`):**
- Seeded `dl-rd-001` has `confirmCount: 8` on `canonicalIssues`, yet only `2` rows in `issueConfirmations` (`resident`, `meera`).
- Therefore, on `"+1 Confirm & Attach My Evidence"`:
  - **Postgres:** run `tx.insert(issueConfirmations).values({ userId: profileId, canonicalIssueId }).onConflictDoNothing({ target: [issueConfirmations.userId, issueConfirmations.canonicalIssueId] }).returning({ id: issueConfirmations.id })`. `const didAddConfirmation = inserted.length > 0;` → `nextConfirmCount = target.confirmCount + (didAddConfirmation ? 1 : 0)`.
  - **Local:** check `store.issueConfirmations.some((c) => c.userId === profile.id && c.canonicalIssueId === target.id)`. If absent, push confirmation row and set `didAddConfirmation = true`; otherwise leave `confirmCount` untouched!
  - **Evidence:** ALWAYS insert the new `reports` + `evidence_items` rows (`evidenceCount` strictly increments by `+1` even if the user had already confirmed!). Record `didAddConfirmation` inside `duplicate_candidates.rationaleJson` (and/or `issueTimelineEvents.payloadJson`) so `unlinkAutoLinkedReport` only decrements `confirmCount` by `1` (and deletes the `issue_confirmations` row) if **that submission** actually created it!

### 3. Drizzle `0.45.4` Spatial CTE + `pgvector` `<=>` Query (Dual Driver Safe)

Verified directly in `node_modules/drizzle-orm/aws-data-api/pg/session.js` and `aws-data-api/common/index.js`:
- **Never** pass a JS `number[]` directly into `sql\`...\`` — RDS Data API's `toValueParam()` throws `Unknown type for ...`.
- **Never** rely on Drizzle's `cosineDistance()` helper — it omits `::vector` casting.
- Validate `vector.length === 1024 && vector.every(Number.isFinite)` before formatting `const vectorLiteral = JSON.stringify(vector)` (guarantees zero SQL injection surface even if parameterized).
- Respect **`geographyPoint4326` `{ lng, lat }` ordering**: `ST_MakePoint(lng, lat)` (`x = lng`, `y = lat`).
- Single spatial CTE using `MAX_SEARCH_RADIUS_METERS = 120` hits the GiST index (`canonical_issues_location_gist`), then per-row JS (or SQL `CASE`) filters against `effectiveSearchRadius = Math.max(CATEGORY_RADII[queryCategory].searchMeters, CATEGORY_RADII[row.category].searchMeters)` (`D-01`).

```ts
// Safe across BOTH drizzle-orm/aws-data-api/pg AND drizzle-orm/node-postgres
const result = await db.execute(sql`
  WITH spatial_candidates AS (
    SELECT
      ci.id,
      ci.public_key,
      ci.title,
      ci.summary_en,
      ci.language,
      ci.category,
      ci.open311_status,
      ci.workflow_status,
      ci.severity,
      ci.ward_zone,
      ci.area_label,
      ci.jurisdiction,
      ci.lat,
      ci.lng,
      ci.embedding_model,
      ci.evidence_count,
      ci.confirm_count,
      ci.updated_at,
      ST_Distance(
        ci.location,
        ST_SetSRID(ST_MakePoint(${lng}, ${lat}), 4326)::geography
      ) AS geo_distance_meters,
      CASE
        WHEN ${hasValidVector}
          AND ci.embedding IS NOT NULL
          AND ci.embedding_model = ${activeEmbeddingModel}
        THEN GREATEST(0, LEAST(1, 1 - (ci.embedding <=> ${vectorLiteral}::vector)))
        ELSE NULL
      END AS vector_similarity,
      (
        SELECT ei.public_asset_path
        FROM evidence_items ei
        WHERE ei.canonical_issue_id = ci.id
          AND ei.public_asset_path IS NOT NULL
        ORDER BY ei.created_at ASC
        LIMIT 1
      ) AS preview_asset_path
    FROM canonical_issues ci
    WHERE ci.workflow_status NOT IN ('merged', 'rejected')
      AND (
        ci.workflow_status <> 'resolved'
        OR ci.updated_at >= (${nowIso}::timestamptz - interval '7 days')
      )
      AND ST_DWithin(
        ci.location,
        ST_SetSRID(ST_MakePoint(${lng}, ${lat}), 4326)::geography,
        ${maxRadiusMeters}
      )
    ORDER BY geo_distance_meters ASC
    LIMIT 25
  )
  SELECT * FROM spatial_candidates
`);
```
**pgvector `hnsw.iterative_scan` note:** `drizzle/0000_extensions.sql:3` already documents that on pgvector >= 0.8 at >100k rows, pair spatial pre-filtering with `SET LOCAL hnsw.iterative_scan = 'strict_order';` inside a transaction. Since our GiST spatial CTE pre-filters to at most ~25 nearby active issues within `<= 120m`, exact cosine evaluation inside the CTE has **100% recall** without HNSW under-fetch at Delhi NCR v1 scale!

**Column type note on RDS Data API:** Data API may return `numeric`/`double` values as strings or numbers, and `updated_at` as a timestamp string without `Z` (`"2026-12-24 06:45:00"`). Normalize with `Number(row.geo_distance_meters)` and parse timestamps defensively (`value instanceof Date ? value : new Date(value.includes('T') ? value : value.replace(' ', 'T') + 'Z')`).

### 4. Calibration Math & Edge-Case Analysis (`D-01`–`D-04`)

Category radii (`D-01`):
| Category | `searchMeters` | `tightMeters` |
|----------|----------------|---------------|
| `pothole` | `80` | `40` |
| `streetlight` | `60` | `30` |
| `water_leakage` | `100` | `50` |
| `drainage` | `120` | `60` |
| `garbage` | `100` | `50` |

Scoring formula (`D-02`):
- `geoScore = clamp01(1 - geoDistanceMeters / effectiveSearchRadius)` *(linear smooth falloff; note alternative below)*
- `vectorScore = vectorMatchesModel ? clamp01(cosineSimilarity) : 0`
- `categoryScore = categoryMatch ? 1 : 0`
- `temporalScore`: `ageDays <= 14 ? 1 : ageDays >= 30 ? 0 : 1 - (ageDays - 14) / 16` *(use injectable `now?: Date` so tests never drift!)*
- Normal path (`vectorMatchesModel === true`):
  `combinedScore = 0.30 * geoScore + 0.45 * vectorScore + 0.15 * categoryScore + 0.10 * temporalScore`
- Mismatched/missing `embeddingModel` path (`D-10`, `vectorMatchesModel === false`):
  renormalize non-vector weights `(0.30 * geoScore + 0.15 * categoryScore + 0.10 * temporalScore) / 0.55` **capped at `0.85`** (never auto-links without verified vector agreement!).

Verified score table (computed via `tsx -e` against repo values):

| Scenario | Dist / Radius | Cosine | Cat Match | Age | Combined | Routed Tier |
|----------|---------------|--------|-----------|-----|----------|-------------|
| TP exact pothole (EN) | `12m / 80m` | `0.92` | `true` | `2d` | **`0.9190`** | `auto_link` |
| TP HI pothole (tight edge) | `25m / 80m` | `0.88` | `true` | `2d` | `0.8522` | `confirm_prompt` *(see note)* |
| TP Hinglish pothole | `38m / 80m` | `0.85` | `true` | `2d` | `0.7900` | `confirm_prompt` |
| TP tight boundary | `40m / 80m` | `0.88` | `true` | `2d` | `0.7960` | `confirm_prompt` |
| Medium pothole | `55m / 80m` | `0.82` | `true` | `2d` | `0.7127` | `confirm_prompt` |
| **HN same-cat diff-text (OLD topic-only!)** | `20m / 80m` | **`0.93`** | `true` | `2d` | **`0.8935`** | **FALSE `auto_link`!!** |
| HN same-cat diff-text (semantic hashing) | `20m / 80m` | `0.40` | `true` | `2d` | `0.6550` | `confirm_prompt` (safe) |
| HN diff-cat close (`high` cosine edge) | `10m / 80m` | `0.85` | `false` | `2d` | `0.7450` | `confirm_prompt` (`D-04` gate blocks auto-link) |
| HN diff-cat close (realistic cosine) | `10m / 80m` | `0.10` | `false` | `2d` | `0.4075` | `new_issue` (below `0.45` floor) |
| HN same-cat outside `searchRadius` | `90m / 80m` | `0.95` | `true` | `2d` | excluded | excluded by spatial pre-filter |
| Borderline stale low match | `70m / 80m` | `0.55` | `true` | `28d` | `0.4475` | `new_issue` (borderline queue if `>= 0.45`) |
| Seed `dl-rh-004` ↔ `dl-wl-003` (`water_leakage`) | `59.1m / 100m` | `0.938` | `true` | `1d` | `0.7948` | `confirm_prompt` (matches seed!) |

**Calibration recommendations for planner:**
1. **Linear geo decay (`1 - d/R`)** is conservative and clean (prevents auto-linking `40m` GPS drift across a street). If you want `25m` true duplicates with `cos >= 0.88` to clear `0.88`, compare `1 - (d/R)^1.5` in `tests/ai/duplicate-eval.test.ts` — at `25m/80m`, `1 - 0.3125^1.5 = 0.825` → `0.30*0.825 + 0.45*0.88 + 0.15 + 0.10 = 0.8935` (`auto_link`), while `40m/80m` stays `0.84` (`confirm_prompt`). Lock **one** formula in `duplicate-detection.ts` and assert all true-positive + hard-negative rows against it!
2. **`resolved` issue safety gate:** Recently resolved (`< 7d`) issues stay searchable so residents see them in `confirm_prompt` (or `borderline`), **never** `auto_link` (`workflowStatus === 'resolved'` forces downgrade from `auto_link` → `confirm_prompt`).
3. **`local-seeded-v1` semantic-token embedding design (`D-11`):**
   - Keep `EMBEDDING_DIMENSIONS = 1024`, `SEED_EMBEDDING_MODEL = 'local-seeded-v1'`, unit norm (`||v|| = 1`).
   - Blend two complementary components before L2 normalization:
     - **Moderate topic anchor** (dims `topicIndex*128 .. +127`, weight `~0.35`, matching `TOPIC_INDEX_MAP` in `delhi-ncr.ts`) so same-category cross-lingual issues align cleanly even with terse text.
     - **Canonicalized EN/HI/Hinglish token feature hashing** (FNV-1a signed projection across all `1024` dims, weight `~0.85`): lowercase strip punctuation, map high-frequency Hindi/Hinglish civic synonyms to shared EN canonical tokens (`gaddha`/`गड्ढा`/`pothole` → `pothole`, `paani`/`पानी`/`water` → `water`, `risav`/`रिसाव`/`leak` → `leak`, `kachra`/`कचरा`/`कूड़ा`/`garbage` → `garbage`, `batti`/`लाइट`/`streetlight` → `streetlight`, `naali`/`नाली`/`drain` → `drain`, `jalbharav`/`जलभराव`/`waterlog` → `waterlog`, `sadak`/`सड़क`/`road` → `road`, `rajiv`/`राजीव`, `chowk`/`चौक`, `gate`/`गेट`, `lajpat`/`लाजपत`, `nagar`/`नगर`, `rohini`/`रोहिणी`, `dwarka`/`द्वारका`), plus unigrams + bigrams with stopword filtering!
   - When `delhi-ncr.ts` passes `${raw.title} ${raw.summaryEn}` (and optional evidence text) into `createSemanticEmbedding`, exact/near-duplicate EN/HI/Hinglish reports land at `cos ≈ 0.85–0.98`, while **different-street same-category** reports drop to `cos ≈ 0.25–0.45` (zero false auto-link!).

### 5. End-to-End Integration Flow (`/report` Step 3 + APIs)

```
Step 2 ("Next") ──► Step 3 mounts ──► POST /api/reports/duplicates/check (fail-open!)
                                          │
      ┌───────────────────────────────────┴───────────────────────────────────┐
      ▼                                   ▼                                   ▼
   auto_link                        confirm_prompt                       new_issue
(top score >= 0.88,             (1–3 candidates 0.60–0.87           (no match >= 0.60;
 same-cat, <= tightRadius,       or downgraded >= 0.88)              >= 0.45 queued in
 non-resolved, valid vector)              │                          duplicate_candidates)
      │                                   │                                   │
      │ (shows mint notice +              │ (renders inline mint/orange       │ (normal Step 3
      │  allows "Submit as Separate"      │  DuplicateCandidatesCard:         │  submit flow)
      │  override OR auto-link on submit) │  "+1 Confirm & Attach My Evidence"│
      ▼                                   │  OR "Submit as Separate Issue")   ▼
POST /api/reports/submit ◄────────────────┴───────────────────────────────────┘
  - duplicateDecision: 'auto_check' | 'attach_existing' | 'separate_new'
  - targetCanonicalIssueId?: uuid (validated exists, not merged/rejected!)
  - rejectedCandidateIds?: uuid[] (persisted as residentDecision='rejected_separate')
      │
      ├─ If auto-linked (`routingBand === 'auto_link'`):
      │    persists `duplicate_candidates` ('auto_link'/'auto_linked'/'pending'),
      │    `ai_inferences` (`taskType: 'duplicate_match'`),
      │    `issue_timeline_events` (`eventType: 'ai_auto_linked'`, visibility='public'),
      │    recomputes canonical metrics, returns `{ wasAutoLinked: true, linkedCanonicalIssueId, ... }`
      │    Step 3 success screen renders:
      │    "Not the same issue? Submit as Separate Issue" ──► POST /api/reports/[reportId]/unlink
      │       (optimistic lock on canonical_issues.version -> 409 CONFLICT,
      │        IDOR check -> 403 FORBIDDEN, creates new canonical issue,
      │        moves ONLY this report's evidence & reverses its confirm if added,
      │        marks duplicate_candidates.residentDecision = 'undone_separate',
      │        emits paired public compensating timeline events,
      │        recomputes metrics on BOTH source & new canonical issues!)
```

**Fail-open rule (`D-07`):** If `POST /api/reports/duplicates/check` errors or times out on Step 3 mount, log/display a subtle non-blocking inline note and keep `"Submit Civic Report"` fully enabled (the server-side `POST /api/reports/submit` still runs `duplicateDecision: 'auto_check'` atomically when submitting, or safely creates a new issue if embedding generation fails).

**Zero PII in duplicate candidate previews:**
`DuplicateCandidatePreviewSchema` exposes ONLY:
- `canonicalIssueId`, `publicKey`, `title`, `category`, `workflowStatus`, `open311Status`, `severity`, `wardZone`, `areaLabel`, `jurisdiction`, `evidenceCount`, `confirmCount`, `previewAssetPath` (local `/seed-evidence/*.svg` only or `null` — never raw S3 private keys!), `geoDistanceMeters`, `vectorSimilarity`, `combinedScore`, `categoryMatch`, `confidenceTier`, `embeddingModel`, `vectorExcluded`, `factors` (string chips), `updatedAtIso`.
No reporter `userId`, `email`, `displayName`, or `internal` timeline notes!

### 6. Security Domain (ASVS L1)

| Threat | Mitigation |
|--------|------------|
| Unauthenticated duplicate probing / submission / unlink | `requireSession()` at top of `/api/reports/duplicates/check`, `/api/reports/submit`, and `/api/reports/[reportId]/unlink` → `401 UNAUTHENTICATED` |
| IDOR: user A unlinks user B's auto-linked report | `unlink` verifies `report.reporterId === profile.id` (matching `session.userId` / `cognitoSub`); returns `403 FORBIDDEN` otherwise |
| IDOR: cross-user `targetCanonicalIssueId` or merging into shadow/rejected issue | Verify target canonical issue exists (`404`) and `workflowStatus NOT IN ('merged', 'rejected')` (`409 CONFLICT`) |
| Optimistic-lock race on double undo-unlink | Check `expectedVersion` (or `report.canonicalIssueId === originalTargetId` + `version` bump) inside transaction / store update → `409 CONFLICT` if already unlinked or concurrently modified |
| Double-counting `confirmCount` on repeated `"+1 Confirm"` | `UNIQUE(user_id, canonical_issue_id)` (`onConflictDoNothing` in Postgres, existence check in local store); `didAddConfirmation` gates `+1` / `-1` delta |
| Spoofed `ai_inferences` mode/scores from client | Server recomputes duplicate scores, `confidenceTier`, and clamps `mode` to active `AI_MODE` (`live_aws` vs `demo_fallback`) |
| SQL / vector injection | Validate `1024`-dim finite floats before `JSON.stringify(vec)` + parameterized Drizzle `sql` tagged templates |
| Malformed/extra request fields | Zod v4 `.strict()` on all request & response schemas |
| PII leak or caching | Zero reporter PII in candidate DTOs; `Cache-Control: private, no-store` on all three API routes; zero `dangerouslySetInnerHTML` |
| `pending-phase-7` or broken local test isolation | Update `report-submit.test.ts:78`; rely on `vitest.setup.ts` `CIVICLENS_LOCAL_STORE_PATH` isolation |

### 7. Exact New EN / HI i18n Keys (`src/lib/i18n/dictionaries.ts` → `reportWizard`)

Add these keys to both `en.reportWizard` and `hi.reportWizard` (keep Western numerals `0–9`, Devanagari `leading-[1.5]`, `400`/`600` weights):

| Key | English (`en`) | Hindi (`hi`) |
|-----|----------------|--------------|
| `dupCheckingLabel` | `Checking for nearby duplicate issues...` | `पास की समान समस्याओं की जांच हो रही है...` |
| `dupCheckUnavailable` | `Nearby duplicate check is temporarily unavailable. You can still submit your report.` | `समान समस्याओं की जांच अभी उपलब्ध नहीं है। आप फिर भी अपनी रिपोर्ट जमा कर सकते हैं।` |
| `dupPromptHeading` | `Similar nearby issue found` | `पास में मिलती-जुलती समस्या मिली` |
| `dupPromptSubheading` | `Confirm and attach your evidence to strengthen one canonical record, or submit separately.` | `एक मुख्य रिकॉर्ड मजबूत करने के लिए पुष्टि कर अपना साक्ष्य जोड़ें, या अलग से दर्ज करें।` |
| `dupAutoLinkNoticeTitle` | `Likely exact match detected` | `सटीक समान समस्या मिली` |
| `dupAutoLinkNoticeBody` | `Submitting will automatically link your evidence to this nearby record. You can undo after submitting.` | `जमा करने पर आपका साक्ष्य इस नजदीकी रिकॉर्ड से स्वतः जुड़ जाएगा। आप बाद में इसे अलग कर सकते हैं।` |
| `dupDistanceTemplate` | `{meters} m away` | `{meters} m दूर` |
| `dupMatchScoreTemplate` | `{percent}% match` | `{percent}% मिलान` |
| `dupFactorSameCategory` | `Same category` | `एक ही श्रेणी` |
| `dupFactorTextMatchTemplate` | `{percent}% text match` | `{percent}% टेक्स्ट मिलान` |
| `dupFactorGeoFallback` | `Location & category match` | `स्थान व श्रेणी मिलान` |
| `dupConfirmAttachCta` | `+1 Confirm & Attach My Evidence` | `+1 पुष्टि करें और साक्ष्य जोड़ें` |
| `dupSubmitSeparateCta` | `Submit as Separate Issue` | `अलग समस्या के रूप में जमा करें` |
| `dupAutoLinkedSuccessHeading` | `Evidence linked to an existing canonical issue` | `साक्ष्य मौजूदा मुख्य समस्या से जुड़ गया` |
| `dupAutoLinkedSuccessBody` | `Your evidence strengthened the verified record below. No duplicate ticket was created.` | `आपके साक्ष्य ने नीचे दिए गए सत्यापित रिकॉर्ड को मजबूत किया है। कोई डुप्लिकेट टिकट नहीं बना।` |
| `dupAttachedSuccessHeading` | `Confirmed & evidence attached` | `पुष्टि हुई और साक्ष्य जुड़ गया` |
| `dupUndoPrompt` | `Not the same issue? Submit as Separate Issue` | `यह अलग समस्या है? अलग से जमा करें` |
| `dupUndoingLabel` | `Splitting into separate issue...` | `अलग समस्या के रूप में सहेजा जा रहा है...` |
| `dupUndoSuccess` | `Moved your evidence to a new separate issue.` | `आपका साक्ष्य नई अलग समस्या में स्थानांतरित कर दिया गया।` |

*(Reuse existing `t.categories`, `t.statuses`, `t.reportWizard.viewIssueTimelineCta`, `t.reportWizard.goToDashboardCta`, and `t.reportWizard.reportAnotherCta`.)*

---

## Validation Architecture

### Test Framework & Environment
- **Runner:** Vitest `5.1.2` (`npm test` → `vitest run`)
- **Isolation:** **Confirmed** in `vitest.setup.ts:10-29` — every Vitest worker receives an isolated temp `CIVICLENS_LOCAL_STORE_PATH` under `os.tmpdir()` and cleans it up on exit. `.local-data/civiclens-db.json` is never mutated by tests.
- **No Playwright locally:** Do not schedule Playwright commands in Phase 7 (Playwright E2E is Phase 10).

### Verification Commands
| Check | Command |
|-------|---------|
| TypeScript (App) | `npm run typecheck` |
| TypeScript (Amplify) | `npm run typecheck:amplify` |
| ESLint (flat config) | `npm run lint` |
| Unit + Eval + Route + UI | `npm test` |
| Targeted Phase 7 tests | `npx vitest run tests/ai/duplicate-eval.test.ts src/core/domain/__tests__/duplicate-detection.test.ts src/core/adapters/local/__tests__/duplicate-detection.test.ts src/app/api/reports/__tests__/duplicate-routes.test.ts src/components/report/__tests__/report-wizard.test.tsx` |
| Production build | `npm run build` |

### Existing Tests Affected
1. `src/core/adapters/local/__tests__/report-submit.test.ts:78` — update `'pending-phase-7'` → `SEED_EMBEDDING_MODEL` (`'local-seeded-v1'`).
2. `src/core/seed/__tests__/delhi-ncr.test.ts` — keep green verbatim (already checks 1024-dim unit norm + `local-seeded-v1` + 61% noise reduction).
3. `src/components/report/__tests__/report-wizard.test.tsx` — mock `POST /api/reports/duplicates/check` cleanly (empty `new_issue` payload for existing happy-path test) + add tests for `confirm_prompt`, `auto_link` + undo, and fail-open behavior.

---

## Recommended 4-Plan Split for `gsd-planner`

Keep each plan small, cohesive, and independently verifiable:

| Plan | Title | Scope / Files | Key Verification |
|------|-------|---------------|------------------|
| **07-01** | **Domain Math, Metrics Helper, Seed Alignment & Eval Fixture** | `src/core/domain/types.ts` (`'FORBIDDEN' \| 'CONFLICT'`), `src/core/domain/metrics.ts` (`recomputeCanonicalMetrics`, relative `./types` import), `src/core/domain/duplicate-detection.ts` (radii, hybrid scorer, 3-band router, `createSemanticEmbedding`, Zod v4 `.strict()` DTOs), `src/core/seed/delhi-ncr.ts` (use shared helper + semantic embeddings), `src/lib/aws/health-probe-core.ts` (`inputType` param), `tests/ai/duplicate-eval.test.ts` (labeled EN/HI/Hinglish TP + HN fixture) | `duplicate-eval.test.ts`, `delhi-ncr.test.ts`, `typecheck`, `typecheck:amplify` |
| **07-02** | **Ports & Embedding Adapters (Bedrock Cohere v3 / Titan v2 + Local Parity)** | `src/core/ports/index.ts` (add `findDuplicateCandidates`, `unlinkAutoLinkedReport`, extend `submitReport` & `generateEmbedding` `inputType`), `src/core/adapters/bedrock/index.ts` (`InvokeModelCommand` Cohere v3 primary + Titan v2 fallback, actual `modelId` returned, no silent mock fallback), `src/core/adapters/local/ai-pipeline.ts` (`local-seeded-v1` semantic embedding) | Injected SDK mock unit tests for Cohere v3, Titan v2 fallback, `search_document` vs `search_query`, `embedding_model` guard |
| **07-03** | **Local & Postgres Duplicate Repositories + Authenticated API Routes** | `src/core/adapters/local/index.ts`, `src/core/adapters/postgres/index.ts` (GiST spatial CTE + `::vector` cast + `embedding_model` guard + `onConflictDoNothing` + optimistic lock `version` + compensating timeline events + `recomputeCanonicalMetrics`), `src/app/api/reports/duplicates/check/route.ts`, `src/app/api/reports/submit/route.ts` (update + optional `aiInferenceId: null` cleanup), `src/app/api/reports/[reportId]/unlink/route.ts`, update `report-submit.test.ts:78` | Adapter parity tests (auto-link, confirm_prompt attach, idempotent `+1`, separate + borderline `0.45–0.59`, undo-unlink + `403`/`409`), API route tests (`401`/`403`/`409`, zero PII, `no-store`) |
| **07-04** | **Step 3 Inline Duplicate Review Card, Auto-Link Undo UI & EN/HI Copy** | `src/lib/i18n/dictionaries.ts`, `src/components/report/DuplicateCandidatesCard.tsx`, `src/components/report/StepConfirmSubmit.tsx`, `src/components/report/ReportWizardClient.tsx`, extend `src/components/report/__tests__/report-wizard.test.tsx` | Component tests (`confirm_prompt`, `"+1 Confirm & Attach My Evidence"`, `"Submit as Separate Issue"`, `auto_link` + undo, fail-open, `lang="hi"`, `min-h-12`, zero `dangerouslySetInnerHTML`), `npm run typecheck && npm run lint && npm test && npm run build` |

---

## Sources & Verified Files

- `.planning/phases/07-duplicate-detection/07-CONTEXT.md` (locked decisions `D-01`–`D-12`)
- `.planning/REQUIREMENTS.md` (`DEDUP-01`–`DEDUP-04`)
- `.planning/phases/01-project-architecture-and-design-system/01-UI-SPEC.md`
- `.planning/phases/06-ai-reporting-assistant/06-VERIFICATION.md`
- `src/db/schema.ts`, `src/db/custom-types.ts`, `src/db/index.ts`, `drizzle/0000_extensions.sql`
- `node_modules/drizzle-orm/aws-data-api/pg/session.js`, `node_modules/drizzle-orm/aws-data-api/common/index.js`, `node_modules/drizzle-orm/pg-core/columns/vector_extension/vector.js`, `node_modules/drizzle-orm/sql/functions/vector.js`
- `src/lib/aws/health-probe-core.ts`, `src/lib/env.ts`, `amplify/backend.ts`, `amplify/tsconfig.json`
- `src/core/domain/metrics.ts`, `src/core/domain/report-intake.ts`, `src/core/domain/types.ts`
- `src/core/seed/delhi-ncr.ts`, `src/core/seed/__tests__/delhi-ncr.test.ts`
- `src/core/ports/index.ts`, `src/core/adapters/index.ts`, `src/core/adapters/local/index.ts`, `src/core/adapters/local/ai-pipeline.ts`, `src/core/adapters/local/store.ts`, `src/core/adapters/bedrock/index.ts`, `src/core/adapters/postgres/index.ts`
- `src/core/adapters/local/__tests__/report-submit.test.ts`
- `src/app/api/reports/submit/route.ts`, `src/components/report/StepConfirmSubmit.tsx`, `src/components/report/ReportWizardClient.tsx`, `src/components/report/__tests__/report-wizard.test.tsx`
- `src/lib/i18n/dictionaries.ts`, `vitest.setup.ts`, `package.json`, `public/seed-evidence/`

---

*Research completed: 2026-12-25*
