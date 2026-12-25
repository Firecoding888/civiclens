# Phase 7: Duplicate Detection - Context

**Gathered:** 2026-12-25
**Status:** Ready for planning

<domain>
## Phase Boundary

Deliver hybrid-confidence duplicate detection (`DEDUP-01`–`DEDUP-04`) connecting incoming resident reports to existing canonical civic issues across Delhi NCR:
- Spatial CTE pre-filter (`geography(Point, 4326)` category-tuned meter radius via `ST_DWithin` + GiST index) plus exact cosine similarity over `vector(1024)` embeddings (`cohere.embed-multilingual-v3` via `InvokeModelCommand` primary, `amazon.titan-embed-text-v2:0` fallback, strict `embedding_model` equality guard) computed from normalized EN summaries — with equivalent Haversine + cosine parity in `DATA_SOURCE=local` / `AI_MODE=mock`.
- Calibrated 3-band confidence routing (`High >= 0.88` same-category tight radius auto-link, `Medium 0.60–0.87` resident prompt, `Low < 0.60` new canonical issue + `>= 0.45` borderline Moderator queue entry) verified against a labeled EN/HI/Hinglish Delhi NCR true-positive + hard-negative evaluation fixture.
- Inline duplicate confirmation panel inside Step 3 (`Confirm & Submit`) of `/report` displaying the top 1–3 nearby canonical issues (photo/SVG preview, distance in meters, status, match factors & %) with `"+1 Confirm & Attach My Evidence"` or `"Submit as Separate Issue"`.
- Automatic canonical metric rollups (`evidenceCount`, `confirmCount`, `uniqueReporters`, `corroborationScore`, `priorityIndex`) via a single shared pure helper reused across local and PostgreSQL paths on every link, confirm, merge, or split operation.

*Out of scope for Phase 7:* Full `/issues/[id]` Timeline UI & HI↔EN toggle / resident reopen flow (Phase 8), Moderator side-by-side Merge/Unmerge/Split dashboard UI (Phase 9), live AWS provisioning/deployment of unconfigured cloud accounts (Phase 2/10).

</domain>

<decisions>
## Implementation Decisions

### Spatial Radii, Weights & Calibration (`DEDUP-01`)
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

### 3-Band Confidence Routing & Reversibility (`DEDUP-02`)
- **D-04:** **High (`>= 0.88`)** auto-links the incoming report/evidence to the top matching canonical issue **ONLY when** `categoryMatch === true` AND `geoDistanceMeters <= tightRadiusMeters`. If `combinedScore >= 0.88` fails either safety gate, downgrade to `Medium` (`confirm_prompt`).
- **D-05:** Every auto-link persists:
  - `duplicate_candidates` row (`confidenceTier: 'auto_link'`, `residentDecision: 'auto_linked'`, `moderatorDecision: 'pending'`),
  - `ai_inferences` row (`taskType: 'duplicate_match'`, model ID, prompt/scorer version, mode `'live_aws' | 'demo_fallback'`, factors breakdown),
  - public `issue_timeline_events` node (`eventType: 'ai_auto_linked'`, `visibility: 'public'`, explainable factors, zero PII),
  - **reversible undo action** on the Step 3 success screen (`"Not the same issue? Submit as Separate Issue"`) so the resident can cleanly split/unlink their just-submitted report if the AI over-linked.
- **D-06:** **Medium (`0.60 <= score < 0.88`)** routes to `confirm_prompt` returning the top 1–3 candidates. **Low (`< 0.60`)** creates a new canonical issue (and queues `>= 0.45` pairs in `duplicate_candidates`).

### Resident Duplicate Prompt UX (`DEDUP-03`)
- **D-07:** Run an **inline duplicate check on Step 3 (`Confirm & Submit`) of `/report`** before creating a canonical issue (when moving onto Step 3 or via automatic inline fetch with crisp loading state; never blocks manual fallback if check errors).
- **D-08:** When 1–3 `confirm_prompt` candidates exist, render an inline **mint/orange-accented duplicate review card** inside Step 3 showing each candidate's:
  - local SVG or public evidence preview thumbnail,
  - title (`lang="hi"` matra-safe),
  - distance in meters (Western numerals, e.g., `38 m away`),
  - status + category pills,
  - match score % + crisp factor chips (e.g., `Same category`, `38 m`, `82% text match`),
  - primary action **`"+1 Confirm & Attach My Evidence"`** (links evidence + records idempotent `issue_confirmations` row when appropriate while keeping `evidenceCount` distinct from `confirmCount`!),
  - secondary action **`"Submit as Separate Issue"`** (creates new canonical issue, logs `residentDecision: 'rejected_separate'` in `duplicate_candidates` for Phase 9 awareness).

### Embedding Adapter, Model Guard & Canonical Metric Rollups (`DEDUP-04`)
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

</decisions>

<canonical_refs>
## Canonical References

**Downstream agents MUST read these before planning or implementing.**

### Project Scope & Requirements
- `.planning/REQUIREMENTS.md` — `DEDUP-01`–`DEDUP-04`
- `.planning/ROADMAP.md` — Phase 7 goal, success criteria & calibration research flag
- `.planning/PROJECT.md` — CivicLens core value (`3 → 1` convergence, non-destructive Evidence Graph)

### Prior Phase Foundations
- `.planning/phases/01-project-architecture-and-design-system/01-UI-SPEC.md` — Design tokens (`400`/`600`, `14/16/24/36px`), Devanagari `leading-[1.5]`, `48px` hit targets, `data-lenis-prevent`, `overflow-x: clip`
- `.planning/phases/03-authentication-and-database/03-CONTEXT.md` — `geography(Point, 4326)` + GiST, `vector(1024)` + HNSW + `embedding_model` guard, `issue_confirmations` `UNIQUE(user_id, canonical_issue_id)`
- `.planning/phases/06-ai-reporting-assistant/06-CONTEXT.md` — 3-step `/report` wizard, `submitReport` seam, `ai_inferences` provenance, `AI_MODE: 'mock' | 'bedrock'`
- `.planning/phases/06-ai-reporting-assistant/06-VERIFICATION.md` — `CIVICLENS_LOCAL_STORE_PATH` isolation & `aiInferenceId` note

### Existing Implementation & Research
- `src/db/schema.ts` — `canonical_issues`, `reports`, `evidence_items`, `duplicate_candidates`, `issue_confirmations`, `issue_timeline_events`, `ai_inferences`
- `src/core/domain/metrics.ts` — Existing `computeImpactStats` (extend with `recomputeCanonicalMetrics`)
- `src/core/seed/delhi-ncr.ts` — `createDeterministicEmbedding`, `SEED_EMBEDDING_MODEL`, `computeScores`, seeded `duplicateCandidates`
- `src/core/adapters/local/index.ts` & `src/core/adapters/postgres/index.ts` — `submitReport` seam (`embeddingModel: 'pending-phase-7'`)
- `src/lib/aws/ai-pipeline-core.ts` & `src/core/adapters/bedrock/index.ts` — Existing Bedrock Runtime client wiring
- `src/components/report/StepConfirmSubmit.tsx` & `src/components/report/ReportWizardClient.tsx` — Step 3 duplicate review UX target
- `.planning/research/STACK.md` — `InvokeModelCommand` for `cohere.embed-multilingual-v3` (never `ConverseCommand`)
- `GEMINI.md` — Workspace constraints

</canonical_refs>

<code_context>
## Existing Code Insights

### Reusable Assets
- `src/core/seed/delhi-ncr.ts` — Deterministic `1024`-dim embeddings (`SEED_EMBEDDING_MODEL = 'local-seeded-v1'`), `computeScores()` formula, 22 canonical issues (including 1 merged cluster + 1 pending borderline duplicate pair).
- `src/core/domain/report-intake.ts` — Pure relative-import Zod v4 `.strict()` contracts, `inferWardAndJurisdiction`, `SubmitReportRequestSchema`, `SubmitReportResultSchema`.
- `src/core/domain/metrics.ts` — Shared pure metric calculations.
- `src/core/adapters/local/store.ts` — Worker-isolated JSON store (`resolveLocalStorePath()` / `CIVICLENS_LOCAL_STORE_PATH`).
- `src/components/report/StepConfirmSubmit.tsx` — Step 3 confirmation & post-submit success screen ready to host the inline duplicate prompt and auto-link undo CTA.

### Established Patterns
- Strict `server-only` guards on server adapters; pure domain modules use relative imports if shared with `amplify/tsconfig.json`.
- Authoritative `requireSession()` / `AuthzGuard` on every authenticated API route (`401`/`403` IDOR protection, `Cache-Control: private, no-store`).
- `InvokeModelCommand` for embeddings (Cohere v3 / Titan v2); `ConverseCommand` strictly for vision/text classification.
- Non-destructive Evidence Graph: never delete evidence; keep `evidenceCount` distinct from `confirmCount`.
- Fluid responsive cards (`min-w-0 max-w-full`, `break-words [overflow-wrap:anywhere]`, `min-h-12` hit targets, Western numerals `0–9`).

### Integration Points
- New pure domain module `src/core/domain/duplicate-detection.ts` (Haversine distance, cosine similarity, category radii, hybrid scorer, 3-band router, Zod v4 `.strict()` DTOs).
- Extend `src/core/domain/metrics.ts` with `recomputeCanonicalMetrics()`.
- Wire `generateEmbedding` (`InvokeModelCommand` Cohere v3 + Titan v2 fallback in `bedrock/index.ts`, semantic `local-seeded-v1` in `local/ai-pipeline.ts`).
- Wire `findDuplicateCandidates`, `submitReport` duplicate branching (`auto_link` / `confirm_prompt` attach / `separate` / `new_issue` + borderline queueing), and reversible `unlinkAutoLinkedReport` in both `local` and `postgres` adapters.
- Add authenticated `/api/reports/duplicates/check` and `/api/reports/[reportId]/unlink` routes (plus update `/api/reports/submit`).
- Integrate inline duplicate card + auto-link undo button inside `StepConfirmSubmit.tsx` and `ReportWizardClient.tsx`.

</code_context>

<specifics>
## Specific Ideas

- Keep `evidenceCount` **strictly distinct** from `confirmCount` everywhere (a report submission with photo/voice/text adds `1` evidence item; `"+1 Confirm & Attach My Evidence"` adds evidence AND records confirmation idempotently via `UNIQUE(user_id, canonical_issue_id)` without double-counting `confirmCount` on repeated calls).
- Include the minor Phase 6 cleanup opportunity optionally if clean: returning `aiInferenceId: null` on manual-only (no-AI) submissions rather than minting an unused UUID.
- Note calibration research flag from `ROADMAP.md`: build a deterministic EN/HI/Hinglish Delhi NCR duplicate evaluation fixture (`tests/ai/duplicate-eval.test.ts`) proving `High >= 0.88`, `Medium 0.60–0.87`, `Low < 0.60`, `borderline 0.45–0.59`, and hard-negative (e.g., same-category 300m apart, or 20m apart different-category) separation!

</specifics>

<deferred>
## Deferred Ideas

- Full `/issues/[id]` Timeline UI with HI↔EN toggle & resident reopen flow (Phase 8: `TIME-01`–`TIME-04`).
- Moderator side-by-side duplicate triage queue, Merge/Unmerge/Split UI, and closing-photo check (Phase 9: `MOD-01`–`MOD-04`).
- Live `ap-south-1` Bedrock Cohere v3 / Titan v2 throughput & Aurora pgvector HNSW recall tuning (gated on live AWS credentials; offline contract verified via injected SDK mocks).

</deferred>

---

*Phase: 7-Duplicate Detection*
*Context gathered: 2026-12-25*
