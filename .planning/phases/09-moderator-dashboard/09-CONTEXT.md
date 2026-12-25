# Phase 9: Moderator Dashboard - Context

**Gathered:** 2026-12-25
**Status:** Ready for planning

<domain>
## Phase Boundary

Replace the `/moderator` preview placeholder with the role-gated **Moderator Triage & Accountability Workspace** (`MOD-01`–`MOD-04`), sharing the Resident Dashboard visual language inside `DashboardShell`:
- **Strict moderator-only RBAC:** `moderators` group required on `/moderator` RSC (signed-out → `/sign-in?next=%2Fmoderator`; non-moderator signed-in `residents` / `analysts` → clean bilingual `403 Forbidden` card with return link) and on every `/api/moderator/*` route (`401` unauthenticated, `403` non-moderator, `Cache-Control: private, no-store`).
- **Unified triage workspace:** 4-column KPI strip + 5 tabbed bounded native-scroll queues (`Needs Verification`, `Duplicate Review`, `Reopened`, `High Severity`, `Merged History`) with instant search, category/jurisdiction filters, IST timestamps, and `data-lenis-prevent`.
- **Side-by-side duplicate review & transactional reversible Merge / Unmerge / Split:** Mandatory reason + confirmation modal, `issue_merges` pre-mutation `snapshotJson`, optimistic-lock `version` checks (`409 CONFLICT` toast + auto-refresh), paired compensating public timeline events, automatic canonical metric rollups via `recomputeMetricsFromRows()`, and **zero evidence deletion**.
- **Verify / Reject, AI overrides & stage advancement:** Verify or reject reports (mandatory reason on reject), override AI category/severity **without overwriting original `ai_inferences.outputJson`** (logged via `overrideByUserId` + `overrideNote`, surfacing `isHumanOverridden: true` in Phase 8's `"Why?"` popover!), and advance lifecycle stages with Open311-compatible `status_notes` and optional resolution proof photo.
- **Advisory closing-photo verification:** Automatically triggered on proof-photo attach inside the Resolve dialog (Bedrock `ConverseCommand` strict-tool comparison in `AI_MODE=bedrock`, deterministic local heuristic in `AI_MODE=mock`) flagging blank, recycled/duplicate, or mismatched images with a non-blocking amber warning banner + `"Why?"` provenance — never auto-rejecting closure.

*Out of scope for Phase 9:* End-to-end Playwright suite, adapter contract parity CI suite, live AWS Amplify Hosting production deployment, and hackathon submission package (Phase 10).

</domain>

<decisions>
## Implementation Decisions

### Triage Workspace & Role Gating (`MOD-01`)
- **D-01:** Mirror the Phase 4 Resident Dashboard visual hierarchy inside `DashboardShell`:
  1. Compact Moderator header row (role badge, subtitle, refresh button).
  2. **4-column KPI Row:** `Needs Verification`, `Duplicate Review`, `Reopened`, `High Severity` (`tabular-nums`, hairline borders, `min-w-0 max-w-full`).
  3. **5 Tabbed Bounded Native-Scroll Queues (`data-lenis-prevent`, `max-h-[480px] overflow-y-auto`):**
     - `Needs Verification` (`reported` / `needs_review` issues)
     - `Duplicate Review` (pending `duplicate_candidates` side-by-side comparison cards — immediately showcases seeded `dl-rh-004 ↔ dl-wl-003`!)
     - `Reopened` (`workflowStatus === 'reopened'` — immediately showcases `hr-rd-006`!)
     - `High Severity` (`severity >= 4` open issues)
     - `Merged History` (`issue_merges` records with reversible **Unmerge** button — immediately showcases `dl-cp-004-merged → dl-cp-002`!)
- **D-02:** Enforce **strict server-side moderator-only gating**:
  - `/moderator` RSC redirects unauthenticated visitors to `/sign-in?next=%2Fmoderator`, and renders a clean bilingual `403 Access Denied` panel (inside `DashboardShell`, linking back to `/dashboard` & `/map`) when signed in as `residents` or `analysts`.
  - Every `/api/moderator/*` endpoint calls `requireRole(['moderators'])` (`401` if signed out, `403` if non-moderator), never relying on `src/proxy.ts` alone.

### Transactional Reversible Merge, Unmerge & Split (`MOD-02`)
- **D-03:** **Merge** (from side-by-side duplicate review or issue drawer): requires confirmation modal + mandatory reason (`>= 10` chars) + `sourceExpectedVersion` & `targetExpectedVersion` optimistic locks (`409` on stale/concurrent conflict, preventing self-merge, double-merge, or merging into `merged`/`rejected` targets). Persists full pre-mutation snapshot in `issue_merges.snapshotJson`, sets `source.workflowStatus = 'merged'`, `source.mergedIntoIssueId = target.id`, moves active `reports`/`evidence_items` links (recording original IDs in `snapshotJson`!), transfers confirmations idempotently (keeping `evidenceCount` distinct from `confirmCount`!), updates `duplicate_candidates.moderatorDecision = 'merged'`, recomputes metrics on both records via `recomputeMetricsFromRows()`, bumps both `version`s, and appends paired public timeline events (`issue_merged_out` & `issue_merged_in`) — **zero evidence deletion**.
- **D-04:** **Unmerge** (from `Merged History`): requires confirmation modal + mandatory reason + `expectedTargetVersion` (`409` if already reversed or stale). Restores `source` issue state, original `evidence_items`/`reports` associations, and confirmation delta from `issue_merges.snapshotJson`, sets `isReversed = true`, `reversedAt`, `reversedByUserId`, recomputes metrics on both records, bumps both `version`s, and appends paired public compensating timeline events (`issue_unmerged_restored` & `issue_unmerged_detached`).
- **D-05:** **Split** (from an issue with `>= 2` evidence items): modal lets the moderator check **specific evidence items** to carve out into a new canonical issue (keeping at least `1` item on the original!), with mandatory title/reason + `expectedVersion` (`409` on conflict). Reassigns selected `evidence_items` (and their linked `reports`), preserves `embedding` when valid, recomputes metrics on both records, bumps original `version`, and appends paired public compensating timeline events (`evidence_split_out` & `report_split_created`).
- **D-06:** On any `409 CONFLICT`, show a clear bilingual toast explaining the issue was updated concurrently and automatically refetch queue data so the moderator works from fresh state.

### Verify / Reject, AI Overrides & Lifecycle Stages (`MOD-03`)
- **D-07:** **Verify / Reject report action:** Verifying advances/records a public verification event (`report_verified`); rejecting requires a mandatory reason (`>= 10` chars), sets `workflowStatus = 'rejected'`, `open311Status = 'closed'`, records `statusNotes`, bumps `version`, and emits a public `issue_rejected` timeline node (never deleting the report or evidence!).
- **D-08:** **AI Category / Severity Override:** Updating category or severity requires a mandatory override note (`>= 5` chars), updates `canonical_issues.category` / `severity` (recomputing `priorityIndex` via `recomputeMetricsFromRows()`), and writes `overrideByUserId` + `overrideNote` onto the latest `ai_inferences` row for that issue **WITHOUT overwriting original `outputJson` or `factorsJson`** — automatically surfacing `isHumanOverridden: true` + `overrideNote` in Phase 8's `"Why?"` popover while keeping `overrideByUserId` strictly private!
- **D-09:** **Lifecycle Stage Advancement & Resolution:** Dropdown advances stages cleanly (`reported` → `needs_review` / `in_progress` / `resolved`, `reopened` → `in_progress` / `resolved`, etc.), enforcing mandatory Open311-compatible `status_notes` (`>= 5` chars), syncing `open311Status` (`resolved`/`rejected` → `'closed'`; active states → `'open'`), supporting optional EXIF-stripped closing proof photo (reusing Phase 6's `compressAndStripExif()` + presign PUT upload seam, stored in `evidence_items.s3Key` with `publicAssetPath: null`), bumping `version`, and setting `canonical_issues.resolutionNote`.

### Advisory Closing-Photo Verification (`MOD-04`)
- **D-10:** Inside the Resolve dialog, **attaching a closing proof photo automatically triggers** `POST /api/moderator/issues/[id]/verify-closing-photo`:
  - **`AI_MODE=bedrock`:** Bedrock `ConverseCommand` (forced strict tool schema, XML-delimited issue context, Zod v4 `.strict()`, zero PII) compares the closing photo bytes against the issue's category/summary and original evidence photo (when available in S3) to classify `assessment: 'consistent' | 'warning'`, `flags: ('blank_or_dark' | 'recycled_or_duplicate' | 'location_mismatch' | 'category_mismatch' | 'low_clarity')[]`, `rationale`, `confidence`, and provenance (`modelId`, `promptVersion`, `mode: 'live_aws'`).
  - **`AI_MODE=mock`:** Deterministic local heuristic inspects magic bytes, byte size, SHA-256 hash equality against existing issue evidence bytes (detecting exact recycled/duplicate photo reuse!), and simple filename/flag cues (`blank`, `mismatch`, `tiny`, `duplicate`) returning `mode: 'demo_fallback'`.
- **D-11:** Persist the check result in `ai_inferences` (`taskType: 'closing_photo_check'`, `overrideByUserId: null`). Render a **non-blocking amber advisory warning banner** + expandable `"Why?"` provenance popover on any flag — **the moderator can ALWAYS proceed to Resolve with a note** (zero autonomous AI rejection!).

### Claude's Discretion
- Exact `/api/moderator/*` route structure (`queue`, `issues/[id]/action`, `issues/[id]/override`, `issues/[id]/split`, `issues/[id]/verify-closing-photo`, `merges`, `merges/[mergeId]/unmerge`, `duplicates/[candidateId]/dismiss`).
- Exact `src/components/moderator/*` modular decomposition and `EN | हिं` `moderator` dictionary keys in `src/lib/i18n/dictionaries.ts`.
- Exact IAM scoping check (reuse existing Phase 2 `bedrock:InvokeModel` and `s3:GetObject` permissions — **do NOT modify `amplify/backend.ts` or `amplify/functions/ai-pipeline/resource.ts`**).
- Exact Zod v4 `.strict()` schemas in `src/core/domain/moderation.ts` (zero PII in responses; internal `overrideByUserId` stays strictly inside moderator/server DB only).

</decisions>

<canonical_refs>
## Canonical References

**Downstream agents MUST read these before planning or implementing.**

### Project Scope & Requirements
- `.planning/REQUIREMENTS.md` — `MOD-01`–`MOD-04`
- `.planning/ROADMAP.md` — Phase 9 goal & success criteria
- `.planning/PROJECT.md` — CivicLens core value & human-in-the-loop principle

### Prior Phase Foundations
- `.planning/phases/01-project-architecture-and-design-system/01-UI-SPEC.md` — Design tokens (`400`/`600`, `14/16/24/36px`), Devanagari `leading-[1.5]`, `48px` mobile hit targets, `data-lenis-prevent`, `overflow-x: clip`
- `.planning/phases/03-authentication-and-database/03-CONTEXT.md` — `issue_merges`, `ai_inferences`, `AuthzGuard`, seeded stories (`dl-cp-004-merged`, `dl-rh-004`/`dl-wl-003`, `hr-rd-006`)
- `.planning/phases/04-resident-dashboard/04-CONTEXT.md` — Visual layout reference for authenticated `DashboardShell` pages
- `.planning/phases/06-ai-reporting-assistant/06-CONTEXT.md` — `compressAndStripExif`, presigned PUT upload seam, `ConverseCommand` strict-tool + XML prompt-injection defense, `AiProvenancePopover`
- `.planning/phases/07-duplicate-detection/07-CONTEXT.md` — `recomputeMetricsFromRows()`, delta-safe `confirmCount`, `duplicate_candidates`
- `.planning/phases/08-evidence-timeline/08-CONTEXT.md` — Public `"Why?"` provenance popover honoring `isHumanOverridden` / `overrideNote`

### Existing Implementation
- `src/app/moderator/page.tsx` — Preview placeholder to replace
- `src/core/ports/index.ts` — Existing `ModerationRepository` interface
- `src/core/adapters/local/index.ts` & `src/core/adapters/postgres/index.ts` — Local & Postgres repositories
- `src/db/schema.ts` — `issue_merges`, `duplicate_candidates`, `ai_inferences`, `canonical_issues`, `reports`, `evidence_items`, `issue_timeline_events`, `issue_confirmations`
- `src/core/domain/metrics.ts` — `recomputeMetricsFromRows()`
- `src/lib/auth/authz-guard.ts` — `requireRole(['moderators'])`
- `src/lib/aws/ai-pipeline-core.ts` — Reusable Bedrock `ConverseCommand` & S3 byte-read helpers
- `GEMINI.md` — Workspace constraints

</canonical_refs>

<code_context>
## Existing Code Insights

### Reusable Assets
- `src/components/layout/DashboardShell.tsx` — Authenticated shell (`240px` sidebar + `64px` sticky header).
- `src/components/report/AiProvenancePopover.tsx` — Generalized in Phase 8 to show `overrideInfo` (`isHumanOverridden` + `overrideNote`)!
- `src/components/report/media-utils.ts` — Reusable `compressAndStripExif()` for optional resolution closing photos.
- `src/components/ui/{badge,button,card,checkbox?,dialog,input,popover,select,skeleton,table,tabs,textarea}.tsx` — Ready Radix primitives (check if `checkbox.tsx` exists during planning; native accessible checkbox or Radix `Checkbox` works cleanly).
- `src/lib/auth/authz-guard.ts` — `requireRole(['moderators'])`.
- `src/core/domain/metrics.ts` — `recomputeMetricsFromRows()`.
- `src/lib/format-ist.ts` — Deterministic IST formatting + `hasDevanagari()`.

### Established Patterns
- Strict `server-only` guards on server adapters & auth modules; zero `@aws-sdk/*` in UI.
- Optimistic locking via `canonical_issues.version` (`409 CONFLICT` on mismatch).
- Non-destructive Evidence Graph: never delete reports, evidence, or original AI outputs (`outputJson`).
- Presigned PUT upload seam (`evidence/raw/{owner}/...`) + private `s3Key` / `publicAssetPath: null` for newly uploaded photos.
- `Cache-Control: private, no-store` on all authenticated moderator API routes.

### Integration Points
- New pure domain module `src/core/domain/moderation.ts` (Zod v4 `.strict()` schemas, status transition guard, snapshot schema, closing-photo assessment schema).
- Extend `ModerationRepository` & `AiPipelinePort` (`src/core/ports/index.ts`) and implement full `local` + `postgres` transactional parity.
- Add `verifyClosingPhoto` in `ai-pipeline-core.ts`, `bedrock/index.ts`, and `local/ai-pipeline.ts`.
- Add role-gated `/api/moderator/*` route handlers (`requireRole(['moderators'])`).
- Replace `src/app/moderator/page.tsx` preview with authenticated RSC + `src/components/moderator/*` workspace (`loading.tsx`, `error.tsx`).

</code_context>

<specifics>
## Specific Ideas

- Ensure the 3 signature Phase 3 seeded stories shine immediately when signing in as the **Moderator demo persona**:
  1. **`dl-rh-004 ↔ dl-wl-003`** appears right in the **`Duplicate Review`** tab ready for side-by-side Merge or Dismiss!
  2. **`hr-rd-006`** appears right in the **`Reopened`** tab ready to advance back to `in_progress` or `resolved`!
  3. **`dl-cp-004-merged → dl-cp-002`** appears right in the **`Merged History`** tab ready for reversible **Unmerge**!
- Remember to keep `amplify/backend.ts` and `amplify/functions/ai-pipeline/resource.ts` completely untouched (Phase 2 IAM already covers `s3:GetObject` and `bedrock:InvokeModel`).

</specifics>

<deferred>
## Deferred Ideas

- Adapter contract parity suite & Playwright E2E coverage across resident/moderator/analyst journeys (Phase 10: `TEST-01`, `TEST-02`).
- Production Amplify Hosting deployment & hackathon submission package (Phase 10: `DEP-01`, `DEP-02`).
- Two-moderator approval workflow for merges (post-hackathon governance).

</deferred>

---

*Phase: 9-Moderator Dashboard*
*Context gathered: 2026-12-25*
