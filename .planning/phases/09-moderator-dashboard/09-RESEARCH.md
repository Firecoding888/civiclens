# Phase 9: Moderator Dashboard — Research

**Researched:** 2026-12-25
**Phase Goal:** Build role-gated `/moderator` triage queue, side-by-side duplicate review, transactional reversible Merge/Unmerge/Split controls, AI overrides, lifecycle stage advancement, and advisory closing-photo verification.
**Requirements:** `MOD-01`, `MOD-02`, `MOD-03`, `MOD-04`
**Status:** Ready for planning

---

## Summary

Phase 9 replaces the 13-line placeholder in [src/app/moderator/page.tsx](file:///Users/akarsh/Desktop/Project_2/src/app/moderator/page.tsx) with the full role-gated **Moderator Triage & Accountability Workspace**. Almost every building block already exists in the repository and requires **zero new npm packages** and **zero Amplify IAM/resource changes** (`amplify/backend.ts` and `amplify/functions/ai-pipeline/resource.ts` remain untouched).

Three codebase-specific discoveries prevent subtle bugs during planning and execution:

1. **Seeded `issueMerges[0].snapshotJson` is minimal (`dl-cp-004-merged → dl-cp-002`):** It contains `movedEvidenceKeys` (public keys, not UUIDs), `previousSourceStatus`, and `targetEvidenceCountBefore`, and **omits** `movedEvidenceIds`, `movedReportIds`, `previousSourceOpen311Status`, `previousSourceResolutionNote`, `confirmCountDelta`, and `transferredConfirmUserIds`. Unmerge logic **must** parse both legacy seeded snapshots and new Phase 9 snapshots with safe defaults (notably `confirmCountDelta = 0` so unmerging the seeded record does not subtract 2 confirmations from `dl-cp-002`).
2. **Timeline synthesis guard for `closing_photo_check`:** Both `local/index.ts` and `postgres/index.ts` synthesize unlinked `ai_inferences` rows as `'ai_classified'` with summary `'AI classified category, severity, and routing hint.'`. Either link `closing_photo_check` inferences via `payloadJson.aiInferenceId` or handle `taskType === 'closing_photo_check'` explicitly in the timeline builder so advisory closing-photo checks do not appear as duplicate classification events on `/issues/[id]`.
3. **Override targeting & `checkbox.tsx`:** AI overrides must target the latest `taskType === 'classify_issue'` inference row (not `closing_photo_check` or `duplicate_match`) so Phase 8's `"Why?"` popover flips `isHumanOverridden: true` cleanly while keeping `overrideByUserId` private. `src/components/ui/checkbox.tsx` does not exist yet, and `radix-ui@1.9.1` already exports `Checkbox.Root` / `Checkbox.Indicator` so adding a thin Shadcn-style wrapper requires zero installs.

---

## User Constraints

*Copied verbatim from `.planning/phases/09-moderator-dashboard/09-CONTEXT.md`.*

### Locked Decisions

#### Triage Workspace & Role Gating (`MOD-01`)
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

#### Transactional Reversible Merge, Unmerge & Split (`MOD-02`)
- **D-03:** **Merge** (from side-by-side duplicate review or issue drawer): requires confirmation modal + mandatory reason (`>= 10` chars) + `sourceExpectedVersion` & `targetExpectedVersion` optimistic locks (`409` on stale/concurrent conflict, preventing self-merge, double-merge, or merging into `merged`/`rejected` targets). Persists full pre-mutation snapshot in `issue_merges.snapshotJson`, sets `source.workflowStatus = 'merged'`, `source.mergedIntoIssueId = target.id`, moves active `reports`/`evidence_items` links (recording original IDs in `snapshotJson`!), transfers confirmations idempotently (keeping `evidenceCount` distinct from `confirmCount`!), updates `duplicate_candidates.moderatorDecision = 'merged'`, recomputes metrics on both records via `recomputeMetricsFromRows()`, bumps both `version`s, and appends paired public timeline events (`issue_merged_out` & `issue_merged_in`) — **zero evidence deletion**.
- **D-04:** **Unmerge** (from `Merged History`): requires confirmation modal + mandatory reason + `expectedTargetVersion` (`409` if already reversed or stale). Restores `source` issue state, original `evidence_items`/`reports` associations, and confirmation delta from `issue_merges.snapshotJson`, sets `isReversed = true`, `reversedAt`, `reversedByUserId`, recomputes metrics on both records, bumps both `version`s, and appends paired public compensating timeline events (`issue_unmerged_restored` & `issue_unmerged_detached`).
- **D-05:** **Split** (from an issue with `>= 2` evidence items): modal lets the moderator check **specific evidence items** to carve out into a new canonical issue (keeping at least `1` item on the original!), with mandatory title/reason + `expectedVersion` (`409` on conflict). Reassigns selected `evidence_items` (and their linked `reports`), preserves `embedding` when valid, recomputes metrics on both records, bumps original `version`, and appends paired public compensating timeline events (`evidence_split_out` & `report_split_created`).
- **D-06:** On any `409 CONFLICT`, show a clear bilingual toast explaining the issue was updated concurrently and automatically refetch queue data so the moderator works from fresh state.

#### Verify / Reject, AI Overrides & Lifecycle Stages (`MOD-03`)
- **D-07:** **Verify / Reject report action:** Verifying advances/records a public verification event (`report_verified`); rejecting requires a mandatory reason (`>= 10` chars), sets `workflowStatus = 'rejected'`, `open311Status = 'closed'`, records `statusNotes`, bumps `version`, and emits a public `issue_rejected` timeline node (never deleting the report or evidence!).
- **D-08:** **AI Category / Severity Override:** Updating category or severity requires a mandatory override note (`>= 5` chars), updates `canonical_issues.category` / `severity` (recomputing `priorityIndex` via `recomputeMetricsFromRows()`), and writes `overrideByUserId` + `overrideNote` onto the latest `ai_inferences` row for that issue **WITHOUT overwriting original `outputJson` or `factorsJson`** — automatically surfacing `isHumanOverridden: true` + `overrideNote` in Phase 8's `"Why?"` popover while keeping `overrideByUserId` strictly private!
- **D-09:** **Lifecycle Stage Advancement & Resolution:** Dropdown advances stages cleanly (`reported` → `needs_review` / `in_progress` / `resolved`, `reopened` → `in_progress` / `resolved`, etc.), enforcing mandatory Open311-compatible `status_notes` (`>= 5` chars), syncing `open311Status` (`resolved`/`rejected` → `'closed'`; active states → `'open'`), supporting optional EXIF-stripped closing proof photo (reusing Phase 6's `compressAndStripExif()` + presign PUT upload seam, stored in `evidence_items.s3Key` with `publicAssetPath: null`), bumping `version`, and setting `canonical_issues.resolutionNote`.

#### Advisory Closing-Photo Verification (`MOD-04`)
- **D-10:** Inside the Resolve dialog, **attaching a closing proof photo automatically triggers** `POST /api/moderator/issues/[id]/verify-closing-photo`:
  - **`AI_MODE=bedrock`:** Bedrock `ConverseCommand` (forced strict tool schema, XML-delimited issue context, Zod v4 `.strict()`, zero PII) compares the closing photo bytes against the issue's category/summary and original evidence photo (when available in S3) to classify `assessment: 'consistent' | 'warning'`, `flags: ('blank_or_dark' | 'recycled_or_duplicate' | 'location_mismatch' | 'category_mismatch' | 'low_clarity')[]`, `rationale`, `confidence`, and provenance (`modelId`, `promptVersion`, `mode: 'live_aws'`).
  - **`AI_MODE=mock`:** Deterministic local heuristic inspects magic bytes, byte size, SHA-256 hash equality against existing issue evidence bytes (detecting exact recycled/duplicate photo reuse!), and simple filename/flag cues (`blank`, `mismatch`, `tiny`, `duplicate`) returning `mode: 'demo_fallback'`.
- **D-11:** Persist the check result in `ai_inferences` (`taskType: 'closing_photo_check'`, `overrideByUserId: null`). Render a **non-blocking amber advisory warning banner** + expandable `"Why?"` provenance popover on any flag — **the moderator can ALWAYS proceed to Resolve with a note** (zero autonomous AI rejection!).

### Claude's Discretion
- Exact `/api/moderator/*` route structure (`queue`, `issues/[id]/action`, `issues/[id]/override`, `issues/[id]/split`, `issues/[id]/verify-closing-photo`, `merges`, `merges/[mergeId]/unmerge`, `duplicates/[candidateId]/dismiss`).
- Exact `src/components/moderator/*` modular decomposition and `EN | हिं` `moderator` dictionary keys in `src/lib/i18n/dictionaries.ts`.
- Exact IAM scoping check (reuse existing Phase 2 `bedrock:InvokeModel` and `s3:GetObject` permissions — **do NOT modify `amplify/backend.ts` or `amplify/functions/ai-pipeline/resource.ts`**).
- Exact Zod v4 `.strict()` schemas in `src/core/domain/moderation.ts` (zero PII in responses; internal `overrideByUserId` stays strictly inside moderator/server DB only).

### Deferred Ideas
- Adapter contract parity suite & Playwright E2E coverage across resident/moderator/analyst journeys (Phase 10: `TEST-01`, `TEST-02`).
- Production Amplify Hosting deployment & hackathon submission package (Phase 10: `DEP-01`, `DEP-02`).
- Two-moderator approval workflow for merges (post-hackathon governance).

---

## Project Constraints (from GEMINI.md)

- **Stack:** Next.js `16.5.3` App Router, React `19.3.1`, TypeScript `^5.9.3` (pinned), Tailwind CSS v4, `shadcn/ui` (`--base radix`), Drizzle ORM (`0.45.4`), Zod v4 (`4.6.7`), AWS Bedrock Runtime (`@aws-sdk/client-bedrock-runtime@3.1197.0`), GSAP (`@gsap/react`), Lenis.
- **No direct AWS SDK in UI:** All DB, storage, auth, and AI operations route through Ports & Adapters (`src/core/ports/index.ts`).
- **Demo resilience:** Full parity between `local` and `postgres` repositories and between `AI_MODE=mock` and `AI_MODE=bedrock` so `/moderator` works identically before and after live AWS credentials are active.
- **Design consistency:** Share Resident Dashboard visual language (`01-UI-SPEC.md`: weights `400`/`600` only, sizes `14/16/24/36px`, Western numerals `tabular-nums`, `leading-[1.5]` Devanagari protection, `min-h-12` mobile hit targets, `rounded-2xl` cards / `rounded-xl` controls / `rounded-full` badges).
- **Accessibility & Scroll:** Respect `prefers-reduced-motion`, attach `data-lenis-prevent` on every bounded native-scroll queue/table/dialog, wire `useModalScrollLock()` for modals/drawers, and keep `overflow-x: clip` on sticky header ancestors.
- **Non-destructive Evidence Graph:** Never delete `reports`, `evidence_items`, or original `ai_inferences.outputJson` / `factorsJson`.
- **No Amplify infra edits:** Reuse existing IAM in `amplify/backend.ts` (patch `2e245c0`).

---

## Architectural Responsibility Map

| Layer | Responsibility | Key Files |
|-------|----------------|-----------|
| **Pure Domain** | Zod v4 `.strict()` contracts, status transitions, `syncOpen311Status`, legacy-safe `IssueMergeSnapshotSchema`, closing-photo assessment schema, XML prompt builder, tool JSON schema builder (zero `$schema`, zero `server-only`) | `src/core/domain/moderation.ts` (new), `src/core/domain/issue-timeline.ts`, `src/core/domain/metrics.ts`, `src/core/domain/public-dto.ts` |
| **Ports** | Extend `ModerationRepository` (queue, merge, unmerge, split, dismiss, action, override, recordClosingPhotoCheck) and `AiPipelinePort` (`verifyClosingPhoto?`) | `src/core/ports/index.ts`, `src/core/adapters/index.ts` |
| **Pure AWS Core** | `buildConverseClosingPhotoInput`, `parseConverseClosingPhotoResponse`, `verifyClosingPhotoWithClients` (zero `server-only`, relative imports, `s3:GetObject` only, `bedrock:InvokeModel` via `ConverseCommand`) | `src/lib/aws/ai-pipeline-core.ts` |
| **Adapters (Local + Postgres + Bedrock)** | Transactional reversible local & Drizzle PG implementations of `ModerationRepository`; `verifyClosingPhoto` in `bedrock/index.ts` and deterministic SHA-256/magic-byte heuristic in `local/ai-pipeline.ts` | `src/core/adapters/local/index.ts`, `src/core/adapters/postgres/index.ts`, `src/core/adapters/local/ai-pipeline.ts`, `src/core/adapters/bedrock/index.ts` |
| **Auth & API Routes** | Authoritative `requireRole(['moderators'])` (`401`/`403`), `Cache-Control: private, no-store`, Zod validation, photo owner check, error code → HTTP status mapping | `src/app/api/moderator/**/route.ts` (new) |
| **UI & RSC** | Auth/RBAC `/moderator` Server Component (`redirect` signed-out, bilingual `403` panel for non-moderators), `loading.tsx`, `error.tsx`, modular client workspace, modals, advisory closing-photo check, `EN | हिं` copy | `src/app/moderator/{page,loading,error}.tsx`, `src/components/ui/checkbox.tsx` (new), `src/components/moderator/*` (new), `src/lib/i18n/dictionaries.ts` |

---

## Verified Codebase Findings (All 8 Focus Areas)

### 1. Exact Seeded Data & `issueMerges[0].snapshotJson` Compatibility
Inspected in [src/core/seed/delhi-ncr.ts](file:///Users/akarsh/Desktop/Project_2/src/core/seed/delhi-ncr.ts):

- **Seeded `issueMerges[0]` (`dl-cp-004-merged → dl-cp-002`, lines 1779–1796):**
  ```ts
  {
    id: deterministicUuid('merge:dl-cp-004-into-dl-cp-002'),
    sourceIssueId: mergedSourceId, // dl-cp-004-merged (version: 2, evidenceCount: 0, confirmCount: 2, workflowStatus: 'merged', open311Status: 'closed')
    targetIssueId: mergedTargetId, // dl-cp-002 (version: 1, evidenceCount: 4, confirmCount: 5, workflowStatus: 'in_progress')
    mergedByUserId: DEMO_PERSONA_IDS.moderator.id,
    reason: 'Same Outer Circle carriageway strip verified within 40 meters.',
    snapshotJson: {
      sourcePublicKey: 'dl-cp-004-merged',
      targetPublicKey: 'dl-cp-002',
      previousSourceStatus: 'reported',
      movedEvidenceKeys: ['ev-cp-004a', 'ev-cp-004b'],
      targetEvidenceCountBefore: 2,
    },
    isReversed: false,
    reversedAtIso: null,
    reversedByUserId: null,
    createdAtIso: '2026-12-23T12:00:00.000Z',
  }
  ```
  - **Compatibility requirement:** Unmerge **MUST** handle legacy snapshots where only those 5 keys exist:
    - `movedEvidenceIds`: if missing, resolve `movedEvidenceKeys` against `evidence_items.publicKey` (both `ev-cp-004a` and `ev-cp-004b` exist on `dl-cp-002` with `isOriginalEvidence: false`).
    - `movedReportIds`: if missing, collect unique `reportId`s from the matched `evidence_items` rows.
    - `previousSourceOpen311Status`: if missing, derive from `previousSourceStatus` (`'closed'` only for `'resolved' | 'rejected' | 'merged'`, else `'open'`).
    - `previousSourceResolutionNote`: default to `null` (clears `'Merged into canonical issue dl-cp-002; evidence preserved.'` on restore).
    - `confirmCountDelta`: default to `0` (`dl-cp-002` keeps its `5` confirmations; `dl-cp-004-merged` keeps its `2` confirmations).
    - `transferredConfirmUserIds`: default to `[]`.
    - `duplicateCandidateId` / `previousCandidateModeratorDecision`: default to `null`.
  - After unmerging `dl-cp-004-merged`: `dl-cp-004-merged` becomes `workflowStatus: 'reported'`, `open311Status: 'open'`, `mergedIntoIssueId: null`, `evidenceCount: 2`, `version: 3`; `dl-cp-002` stays `in_progress`, `evidenceCount: 2`, `version: 2`.
- **Seeded `duplicateCandidates[0]` (`dl-rh-004 ↔ dl-wl-003`, lines 1838–1859):**
  - `id`: `deterministicUuid('dup:dl-rh-004:dl-wl-003')`
  - `sourceIssueId`: `dl-rh-004` (`needs_review`, `water_leakage`, `DJB`, `severity: 3`, `evidenceCount: 2`, `confirmCount: 3`, `version: 1`)
  - `candidateIssueId`: `dl-wl-003` (`in_progress`, `water_leakage`, `DJB`, `severity: 4`, `evidenceCount: 4`, `confirmCount: 9`, `version: 1`)
  - `geoDistanceMeters: 59`, `vectorSimilarity: 0.78`, `combinedScore: 0.74`, `confidenceTier: 'confirm_prompt'`, `residentDecision: 'pending'`, `moderatorDecision: 'pending'`.
  - Immediately appears in **Duplicate Review** tab ready for side-by-side Merge or Dismiss!
- **Seeded `hr-rd-006` (lines 1295–1356):**
  - `workflowStatus: 'reopened'`, `open311Status: 'open'`, `severity: 5`, `version: 4`, `evidenceCount: 3`, `confirmCount: 14`, `jurisdiction: 'GMDA'`.
  - Immediately appears in both **Reopened** and **High Severity** tabs!
- **Seeded `aiInferences` rows (lines 1602–1626):**
  - Every canonical issue has 1 seeded `aiInferences` row with `taskType: 'classify_issue'`, `modelId: 'local-seeded-classifier-v1'`, `promptVersion: 'v1.0.0'`, `mode: 'demo_fallback'`, `confidence: 0.91`, `factorsJson: { category, jurisdiction, evidenceCount }`, `outputJson: { category, severity, normalizedTitleEn }`, `overrideByUserId: null`, `overrideNote: null`.
- **Seeded moderator persona:** `DEMO_PERSONA_IDS.moderator` (`id: deterministicUuid('user:moderator-demo')`, `cognitoSub: 'local:moderator-demo'`, `displayName: 'Priya Sharma'`, `role: 'moderators'`).

### 2. Auth Guard & `src/proxy.ts`
- Verified [src/lib/auth/authz-guard.ts](file:///Users/akarsh/Desktop/Project_2/src/lib/auth/authz-guard.ts):
  - Exports `AuthzError` (`code: 'UNAUTHENTICATED' | 'FORBIDDEN'`, `status: 401 | 403`), `requireSession()`, `requireRole(allowedRoles: readonly UserRole[])`, and `assertOwnerOrRole()`.
  - `requireRole(['moderators'])` checks `session.groups.some((group) => allowedRoles.includes(group))` and throws `AuthzError('UNAUTHENTICATED', 401)` when signed out or `AuthzError('FORBIDDEN', 403)` when signed in without `'moderators'`.
- Verified [src/proxy.ts](file:///Users/akarsh/Desktop/Project_2/src/proxy.ts):
  - `matcher: ['/dashboard/:path*', '/report/:path*', '/moderator/:path*']` checks cookie presence **only** for UX redirects to `/sign-in?next=%2Fmoderator`. It does NOT inspect group claims — so `/moderator` RSC and every `/api/moderator/*` route MUST enforce `requireRole(['moderators'])` authoritatively.
  - Note: in `/moderator` RSC, call `getServerSession()` (mirroring [src/app/dashboard/page.tsx](file:///Users/akarsh/Desktop/Project_2/src/app/dashboard/page.tsx)): if `!session`, `redirect('/sign-in?next=%2Fmoderator')`; if `!session.groups.includes('moderators')`, render the clean bilingual `403 Access Denied` panel inside `DashboardShell` linking back to `/dashboard` and `/map` (no redirect loop for signed-in residents/analysts!).

### 3. `src/components/ui/` & `checkbox.tsx`
- Existing UI primitives (18 files): `badge`, `button`, `card`, `dialog`, `dropdown-menu`, `input`, `popover`, `progress`, `select`, `separator`, `sheet`, `skeleton`, `sonner`, `switch`, `table`, `tabs`, `textarea`, `tooltip`.
- **`checkbox.tsx` does NOT exist yet.**
- Verified via Node: `radix-ui@1.9.1` exports `Checkbox` (`Root` and `Indicator` present). Creating `src/components/ui/checkbox.tsx` wrapping `import { Checkbox as CheckboxPrimitive } from 'radix-ui'` (matching `switch.tsx` conventions) provides accessible keyboard/ARIA multi-select checkboxes for the **Split** modal with **zero new installs**.

### 4. `classifyTimelineBucket()` in `src/core/domain/issue-timeline.ts`
Verified [src/core/domain/issue-timeline.ts](file:///Users/akarsh/Desktop/Project_2/src/core/domain/issue-timeline.ts#L140-L157):
- `'evidence_added' || 'report_submitted'` → `'evidence'`
- `eventType.startsWith('ai_') || ... || 'ai_overridden'` → `'ai'`
- Everything else → `'accountability'`

Mapping for all Phase 9 `eventType` values (zero silent drops!):
| `eventType` | Bucket | Notes |
|-------------|--------|-------|
| `report_verified` | `accountability` | Falls cleanly into accountability |
| `issue_rejected` | `accountability` | Sets `statusTo: 'rejected'` |
| `issue_merged_out` | `accountability` | Already used in seed |
| `issue_merged_in` | `accountability` | Already used in seed |
| `issue_unmerged_restored` | `accountability` | Source issue restored |
| `issue_unmerged_detached` | `accountability` | Target issue detached |
| `evidence_split_out` | `accountability` | Source issue split event |
| `report_split_created` | `accountability` | Already used in Phase 7 unlink |
| `issue_resolved` | `accountability` | Sets `statusTo: 'resolved'` (optional `payloadJson.aiInferenceId` linking `closing_photo_check`!) |
| `ai_override` / `ai_overridden` | `ai` | Both match `eventType.startsWith('ai_')`! Recommend using **`ai_overridden`** for consistency with line 153 of `issue-timeline.ts` |
| `ai_closing_photo_check` | `ai` | Optional explicit event type if not attached to `issue_resolved`; **prevent** `local/index.ts` & `postgres/index.ts` from auto-synthesizing `closing_photo_check` as `'ai_classified'`! |

### 5. Bedrock `ConverseCommand` Helper & IAM Patch `2e245c0`
Verified [src/lib/aws/ai-pipeline-core.ts](file:///Users/akarsh/Desktop/Project_2/src/lib/aws/ai-pipeline-core.ts) and commit `2e245c0` (`amplify/backend.ts`):
- **Zero `server-only`**, **relative imports only** (`../../core/domain/...`), so Lambda handlers and Vitest unit tests can import it directly.
- Existing IAM in `amplify/backend.ts` grants:
  - `s3:GetObject`, `s3:PutObject` on `${bucketArn}/evidence/raw/*`, `/audio/uploads/*`, `/transcribe/output/*` (NO `s3:HeadObject` — always use `GetObject` with `readStreamWithLimit`!).
  - `bedrock:InvokeModel` on `amazon.nova-lite-v1:0`, `cohere.embed-multilingual-v3`, `amazon.titan-embed-text-v2:0`, and cross-region `inference-profile/*` (note: AWS evaluates `ConverseCommand` under `bedrock:InvokeModel`!).
- **Do NOT modify `amplify/backend.ts` or `amplify/functions/ai-pipeline/resource.ts`.**
- Reuse the exact `buildConverseExtractInput` / `parseConverseExtractResponse` pattern for closing-photo verification:
  - Tool name: `verify_closing_photo`
  - JSON schema generated via `z.toJSONSchema(ClosingPhotoAssessmentSchema)` with `delete cloned.$schema;`
  - `toolConfig: { tools: [{ toolSpec: { name, description, inputSchema: { json }, strict: input.strictTools !== false } }], toolChoice: { tool: { name } } }`
  - `inferenceConfig: { maxTokens: 512, temperature: 0 }`
  - Untrusted issue title/summary wrapped in escaped XML tags (`escapeXmlText`) with system prompt rule ignoring instructions inside XML tags.
  - Attach up to **2 image blocks** in user message content: closing photo bytes (required) and original evidence photo bytes (when readable from S3 and passes `detectMediaMimeFromBytes`, skipping SVG seed previews since Bedrock Converse accepts `jpeg | png | webp` only!). Note: in `bedrock/index.ts`, also check SHA-256 equality between closing photo bytes and readable original evidence bytes so exact recycled photos are always flagged `recycled_or_duplicate` even before/alongside Bedrock!

### 6. Closing-Photo Upload & Local SHA-256 Recycled-Photo Detection
Verified [src/core/adapters/local/upload-store.ts](file:///Users/akarsh/Desktop/Project_2/src/core/adapters/local/upload-store.ts) and [src/components/report/media-utils.ts](file:///Users/akarsh/Desktop/Project_2/src/components/report/media-utils.ts):
- Reuses existing presigned upload flow:
  1. Client runs `compressAndStripExif(file)` (`src/components/report/media-utils.ts`).
  2. Client calls `POST /api/reports/uploads/presign` (`kind: 'photo'`), then `PUT`s bytes to `uploadUrl` (S3 or `/api/reports/uploads/local/[...key]`).
  3. Server stores the photo under `evidence/raw/{moderatorUserId}/{uuid}.{ext}` (private `s3Key`, `publicAssetPath: null`).
- **Important nuance:** `local/upload-store.ts` hardcodes `LOCAL_UPLOADS_DIR = path.join(process.cwd(), '.local-data', 'uploads')` (it does NOT read `CIVICLENS_LOCAL_STORE_PATH`). Unit tests for `verifyClosingPhotoLocalHeuristic()` should either pass bytes directly into the pure heuristic function or clean up any temp files created.
- **Byte-read & SHA-256 check (`AI_MODE=mock`):**
  1. Route validates `validateScopedStorageKey(photoKey, 'photo')` and checks `extractOwnerFromStorageKey(photoKey) === sanitizeOwnerEntityId(session.userId)` (`403` on mismatch — prevents a moderator from probing another user's private upload!).
  2. Reads closing photo bytes via `storage.getObjectBytes(photoKey, PHOTO_MAX_BYTES)` (zero raw S3 keys returned to browser!).
  3. Computes SHA-256 (`createHash('sha256').update(bytes).digest('hex')` via `node:crypto`).
  4. Compares SHA-256 against all existing `evidence_items` on that issue whose `s3Key` is readable via `storage.getObjectBytes(ev.s3Key, PHOTO_MAX_BYTES)` (ignoring missing/seeded `.svg` keys gracefully — if a readable photo has identical SHA-256, push `'recycled_or_duplicate'`!).
  5. Checks magic bytes (`detectMediaMimeFromBytes`), tiny byte size (`< 1024` bytes → `'blank_or_dark'` / `'low_clarity'`), and filename cues (`blank`/`dark` → `'blank_or_dark'`, `tiny`/`blur` → `'low_clarity'`, `mismatch` → `'category_mismatch'`, `location` → `'location_mismatch'`, `duplicate`/`recycled` → `'recycled_or_duplicate'`).
  6. Persists check result in `ai_inferences` (`taskType: 'closing_photo_check'`, `overrideByUserId: null`) and returns sanitized assessment + provenance (`mode: 'demo_fallback' | 'live_aws'`, zero `s3Key`!).

### 7. `toPublicAiProvenance()` & Non-Destructive Human Override
Verified [src/core/domain/public-dto.ts](file:///Users/akarsh/Desktop/Project_2/src/core/domain/public-dto.ts) and [src/core/domain/issue-timeline.ts](file:///Users/akarsh/Desktop/Project_2/src/core/domain/issue-timeline.ts#L229-L263):
- `toPublicAiProvenance()` reads `overrideByUserId` and `overrideNote` strictly on the server:
  - Sets `isHumanOverridden = Boolean(overrideByUserId?.trim() || trimmedNote !== null)`.
  - Sets `overrideNote = trimmedNote`.
  - Runs `PublicAiProvenanceSchema.parse(...)` which has `.strict()` and **explicitly omits `overrideByUserId`**.
- [src/components/report/AiProvenancePopover.tsx](file:///Users/akarsh/Desktop/Project_2/src/components/report/AiProvenancePopover.tsx) already renders `t.issueTimeline.humanReviewedBadge` (`"Human-reviewed"`) and `overrideNote` when `overrideInfo?.isHumanOverridden` is true!
- When `overrideIssueAi` runs in Phase 9:
  - Update `canonical_issues.category` and/or `severity` + recompute `priorityIndex` via `recomputeMetricsFromRows()` + bump `version`.
  - Select the latest `ai_inferences` row for that issue where `taskType = 'classify_issue'` (falling back to latest row if none has `classify_issue`).
  - Update **ONLY** `overrideByUserId` and `overrideNote` on that row — **NEVER overwrite `outputJson` or `factorsJson`**.
  - Append a public `ai_overridden` timeline event (`payloadJson: { aiInferenceId: targetInference.id, ...changes }`) so `/issues/[id]` highlights the review in the `AI Decisions` filter AND displays `Human-reviewed` + `overrideNote` on the popover.

### 8. Existing Adapter Gaps to Close
- [src/core/adapters/local/index.ts](file:///Users/akarsh/Desktop/Project_2/src/core/adapters/local/index.ts#L2481-L2505): `createLocalModerationRepository()` currently returns `NOT_IMPLEMENTED` for both `listTriageQueue` and `transitionIssueStatus`.
- [src/core/adapters/postgres/index.ts](file:///Users/akarsh/Desktop/Project_2/src/core/adapters/postgres/index.ts): Has **no** `createPostgresModerationRepository()` yet.
- [src/core/adapters/index.ts](file:///Users/akarsh/Desktop/Project_2/src/core/adapters/index.ts#L93): Hardcodes `moderation: createLocalModerationRepository()` instead of branching on `modes.dataSource === 'aws' ? createPostgresModerationRepository() : createLocalModerationRepository()`.
- **Postgres CAS idiom** (verified at lines 1525–1550 of `postgres/index.ts`): Use `db.transaction(async (tx) => ...)` with atomic `UPDATE canonical_issues SET ..., version = version + 1 WHERE id = $1 AND version = $2 RETURNING id`. If `locked.length === 0`, return `{ ok: false, error: { code: 'CONFLICT', ... } }` (note: for **Merge**, lock **both** source and target in deterministic UUID sort order to avoid deadlocks!). Also ensure `user_profiles` row exists for a brand-new Cognito moderator before inserting FK references (`mergedByUserId`, `reversedByUserId`, `overrideByUserId`, `actorUserId`).

---

## Implementation Architecture

### API Route Map (All enforce `requireRole(['moderators'])` + `Cache-Control: private, no-store`)

| Route | Method | Purpose | Error Codes |
|-------|--------|---------|-------------|
| `/api/moderator/queue` | `GET` | Full 4 KPI counts + 5 queue datasets (`needsVerification`, `duplicateReview`, `reopened`, `highSeverity`, `mergedHistory`) | `401`, `403`, `500` |
| `/api/moderator/issues/[id]/action` | `POST` | Verify (`report_verified`), Reject (`issue_rejected`), or Stage Transition (`needs_review` / `in_progress` / `resolved` / `reopened` with optional `closingPhotoKey` & `closingPhotoInferenceId`) | `400`, `401`, `403`, `404`, `409`, `500` |
| `/api/moderator/issues/[id]/override` | `POST` | Override AI `category` and/or `severity` with mandatory `overrideNote` (`>= 5` chars) + `expectedVersion` | `400`, `401`, `403`, `404`, `409`, `500` |
| `/api/moderator/issues/[id]/split` | `POST` | Carve selected `evidenceItemIds` (`>= 1`, leaving `>= 1` on source!) into a new canonical issue with mandatory title/reason + `expectedVersion` | `400`, `401`, `403`, `404`, `409`, `500` |
| `/api/moderator/issues/[id]/verify-closing-photo` | `POST` | Auto-triggered on proof-photo attach; runs Bedrock/mock check + SHA-256 recycle check, persists `ai_inferences` (`closing_photo_check`), returns non-blocking advisory assessment | `400`, `401`, `403`, `404`, `500` |
| `/api/moderator/merges` | `POST` | Transactional Merge (`sourceIssueId`, `targetIssueId`, `sourceExpectedVersion`, `targetExpectedVersion`, `reason >= 10 chars`, optional `duplicateCandidateId`) | `400`, `401`, `403`, `404`, `409`, `500` |
| `/api/moderator/merges/[mergeId]/unmerge` | `POST` | Transactional Unmerge (`expectedTargetVersion`, `reason >= 10 chars`; legacy snapshot safe!) | `400`, `401`, `403`, `404`, `409`, `500` |
| `/api/moderator/duplicates/[candidateId]/dismiss` | `POST` | Mark pending `duplicate_candidates.moderatorDecision = 'dismissed'`, set `resolvedAt` | `400`, `401`, `403`, `404`, `409`, `500` |

### UI Component Tree (`src/components/moderator/`)
- `ModeratorAccessDenied.tsx` — Bilingual `403 Forbidden` card inside `DashboardShell` (links to `/dashboard`, `/map`).
- `ModeratorWorkspaceClient.tsx` — Top header + 4 KPI cards (`tabular-nums`) + instant search / category / jurisdiction filter toolbar + 5 tabbed bounded native-scroll queues (`data-lenis-prevent`, `max-h-[480px] overflow-y-auto`) + optimistic-lock `409` toast & auto-refresh helper.
- `DuplicateReviewCard.tsx` — Side-by-side comparison (`source` vs `target`: photo/category/severity/status/distance/vector similarity/counts) with **Merge** & **Dismiss** actions.
- `MergeIssueDialog.tsx` — Confirmation dialog, direction swap option, mandatory reason (`>= 10` chars), pre-flight conflict warning.
- `UnmergeDialog.tsx` — Confirmation dialog from `Merged History`, shows snapshot summary (`movedEvidenceKeys`/count), mandatory reason (`>= 10` chars).
- `SplitIssueDialog.tsx` — Multi-select `Checkbox` list of issue evidence items (`>= 1` selected AND `>= 1` remaining on source!), mandatory new issue title + reason, `data-lenis-prevent`.
- `IssueTriageSheet.tsx` — Slide-over drawer (`data-lenis-prevent`, `useModalScrollLock`) combining: Verify / Reject controls, AI Category / Severity Override form, Lifecycle Stage / Resolve form (with `compressAndStripExif()` closing-photo attach → auto `verify-closing-photo` → non-blocking amber advisory warning banner + `AiProvenancePopover` `"Why?"`!), and Split/Merge launch buttons.

### Bilingual `EN | हिं` Copy
- Add a cohesive `moderator` namespace to both `en` and `hi` in [src/lib/i18n/dictionaries.ts](file:///Users/akarsh/Desktop/Project_2/src/lib/i18n/dictionaries.ts) covering header, 403 panel, 4 KPIs, 5 tabs, filters, table headers, Merge/Unmerge/Split/Verify/Reject/Override/Resolve dialogs, closing-photo advisory flags, `409 CONFLICT` toast, and empty/error states. Keep Western numerals (`tabular-nums`) and `leading-[1.5]` on Devanagari text.

---

## Security Domain (ASVS L1)

| Threat | Mitigation |
|--------|------------|
| **Broken Access Control (A01)** | Every `/api/moderator/*` handler calls `requireRole(['moderators'])` returning `401` (signed out) or `403` (non-moderator `residents` / `analysts`). `/moderator` RSC checks `getServerSession()` + `session.groups.includes('moderators')` — never relies on `src/proxy.ts` alone. |
| **Private Object / IDOR Photo Probing (A01)** | Both `verify-closing-photo` and `resolve` validate `validateScopedStorageKey(photoKey, 'photo')` AND assert `extractOwnerFromStorageKey(photoKey) === sanitizeOwnerEntityId(session.userId)` (`403` if mismatched). Raw `s3Key` is never returned in API JSON or rendered publicly (`publicAssetPath: null`). |
| **Race Conditions / Lost Updates (A04)** | Optimistic locking via `version` CAS on every mutation (`merge` locks both source + target in deterministic UUID order to prevent deadlocks). Returns `409 CONFLICT` on stale versions, double-unmerge, self-merge, double-merge, or merging into `merged`/`rejected` targets. |
| **Evidence Destruction (A04)** | Zero `DELETE` statements on `reports`, `evidence_items`, `canonical_issues`, or original `ai_inferences.outputJson`. Split rejects removing all evidence (`400`, must leave `>= 1` on source). |
| **Prompt Injection via Issue Context (LLM01)** | `buildConverseClosingPhotoInput` wraps issue title/summary in `escapeXmlText` XML tags, sets forced `toolChoice` + `strict: true` JSON schema (with `$schema` stripped), validates output with Zod v4 `.strict()`, and **never auto-rejects** resolution. |
| **PII Leakage & Caching (A02/A05)** | All `/api/moderator/*` responses set `Cache-Control: private, no-store`. Public DTOs strictly omit `overrideByUserId`, `mergedByUserId`, `reversedByUserId`, `email`, and `s3Key`. Zero `dangerouslySetInnerHTML`. |
| **Malformed / Oversized Input (A03)** | All request bodies parsed via Zod v4 `.strict()` schemas; reason/note min & max lengths enforced server-side; photo byte reads capped at `PHOTO_MAX_BYTES` via `readStreamWithLimit`. |

---

## Validation Architecture

- **Framework:** Vitest `5.1.2` (`jsdom` environment, `vitest.config.ts` already aliases `server-only` to empty stub). **No Playwright installed locally** (deferred to Phase 10).
- **Local Store Isolation:** Every repository/route test MUST set a unique temp `process.env.CIVICLENS_LOCAL_STORE_PATH` in `beforeEach` and restore/delete it in `afterEach` (pattern verified in `src/core/adapters/__tests__/local-store.test.ts`). Note `local/upload-store.ts` does not read `CIVICLENS_LOCAL_STORE_PATH`, so closing-photo heuristic tests should inject a mock `StoragePort` or pass bytes directly / clean up any temp upload key.

| Requirement | Verification Target | Exact Command |
|-------------|---------------------|---------------|
| `MOD-01` | Role-gated queue/401/403 tests + 5-tab UI render (`dl-rh-004 ↔ dl-wl-003`, `hr-rd-006`, `dl-cp-004-merged`) | `npm test -- src/app/api/moderator src/components/moderator` |
| `MOD-02` | Merge → Unmerge round-trip (including seeded legacy `dl-cp-004-merged`!), Split (`>=1` remaining), `409` optimistic locks, self/double-merge guards, non-destructive metric rollups | `npm test -- src/core/domain/__tests__/moderation.test.ts src/core/adapters/__tests__/local-moderation.test.ts` |
| `MOD-03` | Verify/Reject (`report_verified`/`issue_rejected`), AI override preserves `outputJson` & flips `isHumanOverridden: true` without exposing `overrideByUserId`, stage advancement & Open311 sync | `npm test -- src/core/adapters/__tests__/local-moderation.test.ts src/app/api/moderator` |
| `MOD-04` | Bedrock `ConverseCommand` strict-tool input/parser + local SHA-256 recycled-photo / blank / tiny / mismatch heuristic + non-blocking UI banner | `npm test -- src/lib/aws/__tests__/closing-photo-check.test.ts src/components/moderator` |
| Gate | Full static + lint + Amplify TS + test suite | `npm run typecheck && npm run typecheck:amplify && npm run lint && npm test` |

---

## Package Legitimacy Audit

**Zero new packages required for Phase 9.** Every dependency is already installed and locked in `package.json`:
- `next@16.5.3`, `react@19.3.1`, `typescript@^5.9.3`
- `zod@^4.6.7`, `drizzle-orm@0.45.4`, `@aws-sdk/client-bedrock-runtime@3.1197.0`, `@aws-sdk/client-s3@3.1197.0`
- `radix-ui@^1.9.1` (verified `Checkbox.Root` / `Checkbox.Indicator` exported directly!)
- `lucide-react@^1.96.0`, `sonner@^2.0.8`, `gsap@^3.15.1`, `@gsap/react@^2.1.2`, `lenis@^1.3.32`
- `vitest@^5.1.2`, `@testing-library/react@^16.3.3`, `@testing-library/jest-dom@^8.0.0`

*(External slopcheck/registry audit not applicable — no packages added.)*

---

## Recommended 4-Plan Split (3 Waves)

| Wave | Plan | Scope | Key Files |
|------|------|-------|-----------|
| **1** | **09-01: Domain, AI Closing-Photo Check & Adapter Parity** | Pure `moderation.ts` schemas/guards/legacy snapshot parser; extend `ports/index.ts`; `verifyClosingPhoto` in `ai-pipeline-core.ts`, `bedrock/index.ts`, `local/ai-pipeline.ts`; prevent duplicate `'ai_classified'` synthesis for `closing_photo_check`; full `local` & `postgres` `ModerationRepository` + wire `adapters/index.ts`; domain + local + Bedrock core unit tests | `src/core/domain/moderation.ts`, `src/core/ports/index.ts`, `src/lib/aws/ai-pipeline-core.ts`, `src/core/adapters/{index,local/index,local/ai-pipeline,postgres/index,bedrock/index}.ts` |
| **2** *(parallel)* | **09-02: Role-Gated `/api/moderator/*` Route Handlers & Tests** | Implement all 8 `/api/moderator/*` routes with `requireRole(['moderators'])`, `Cache-Control: private, no-store`, Zod `.strict()`, photo ownership guard, and `401`/`403`/`400`/`404`/`409` status mapping + full Vitest route tests | `src/app/api/moderator/**/route.ts`, `src/app/api/moderator/__tests__/moderator-routes.test.ts` |
| **2** *(parallel)* | **09-03: `checkbox.tsx`, Bilingual `moderator` Copy & Modular UI Components** | Add `src/components/ui/checkbox.tsx` (`radix-ui`), add `EN | हिं` `moderator` dictionary namespace, and build `ModeratorAccessDenied`, `DuplicateReviewCard`, `MergeIssueDialog`, `UnmergeDialog`, `SplitIssueDialog`, `IssueTriageSheet` (with auto-triggered closing-photo check + non-blocking amber banner + `"Why?"` popover), and `ModeratorWorkspaceClient` | `src/components/ui/checkbox.tsx`, `src/lib/i18n/dictionaries.ts`, `src/components/moderator/*.tsx` |
| **3** | **09-04: Live `/moderator` Route, Loading/Error Boundaries & Component Verification** | Replace placeholder `src/app/moderator/page.tsx` with role-gated RSC (`redirect` signed-out, bilingual `403` panel for non-moderators), add `loading.tsx` & `error.tsx`, add Vitest component tests covering 5 queues, Split `>=1` guard, `409` auto-refresh, and non-blocking closing-photo warning, then run full `typecheck` / `typecheck:amplify` / `lint` / `test` gate | `src/app/moderator/{page,loading,error}.tsx`, `src/components/moderator/__tests__/ModeratorWorkspace.test.tsx` |

*Parallelism note:* Plans `09-02` and `09-03` touch completely disjoint files once `09-01` locks the `moderation.ts` types and `ModerationRepository` / `AiPipelinePort` contracts!

---

*Phase: 9 — Moderator Dashboard*
*Research complete: 2026-12-25*
