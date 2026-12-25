# Phase 8: Evidence Timeline — Research

**Researched:** 2026-12-25
**Status:** Ready for planning
**Requirements:** `TIME-01`, `TIME-02`, `TIME-03`, `TIME-04`

---

## Executive Summary

Phase 8 replaces the preview placeholder at `src/app/issues/[id]/page.tsx` with the unified, public-readable **Evidence-to-Accountability Timeline** (`TIME-01`–`TIME-04`). The codebase already ships nearly every underlying primitive needed: strict Zod v4 `.strict()` public DTOs (`src/core/domain/public-dto.ts`), `JURISDICTION_SLA_MAP` (`src/core/domain/jurisdictions.ts`), `recomputeCanonicalMetrics()` / `recomputeMetricsFromRows()` (`src/core/domain/metrics.ts`), `formatIstDateTime()` (`src/lib/format-ist.ts`), `AiProvenancePopover` (`src/components/report/AiProvenancePopover.tsx`), `compressAndStripExif()` (`src/components/report/media-utils.ts`), owner-scoped presigned upload routes (`/api/reports/uploads/presign`, `/api/reports/uploads/local/[...key]`), `requireSession()` (`src/lib/auth/authz-guard.ts`), and Radix `Dialog`, `Popover`, `Badge`, `Button`, `Card`, `Skeleton`, and `Textarea` primitives in `src/components/ui/`.

Five concrete codebase findings MUST shape the plan:

1. **Seeded `ai_inferences` lack `payloadJson.aiInferenceId` links and use an object map for `factorsJson`:** Seeded `classify_issue` rows store `factorsJson: { category, jurisdiction, evidenceCount }` (not `factors: string[]`), and seeded timeline events do not reference `aiInferenceId`. Synthesizing a deterministic public `ai_classified` node (when an `ai_inferences` row is unlinked) plus a normalizer `toPublicAiProvenance()` ensures `dl-rd-001` and all seeded issues show live `AI Decisions` counts and working `"Why?"` popovers without breaking existing `public-dto.test.ts`.
2. **Seeded `hr-rd-006` reopen uses `eventType: 'status_changed'` + `statusTo: 'reopened'`:** Highlighting and bucketing logic must check `event.eventType === 'issue_reopened' || event.statusTo === 'reopened'`, not only `eventType === 'issue_reopened'`.
3. **`dl-rd-001` already has 2 confirmation rows while `confirmCount` is `8`:** `resident@civiclens.local` and `meera.seed@civiclens.local` already hold rows in `issue_confirmations`; `analyst@civiclens.local` and `moderator@civiclens.local` do not. Delta-safe confirm/unconfirm updates (`confirmCount ± 1`, floor `0`) must never compute `COUNT(*)` over `issue_confirmations`.
4. **Private uploaded photos MUST stay in `evidence_items.s3Key` (`publicAssetPath: null`):** `/api/reports/uploads/local/[...key]` enforces owner-or-moderator `403` and embeds `ownerEntityId` in the key. Reopen proof photos reuse Phase 6 upload validation, show an instant local `URL.createObjectURL` preview inside the modal, and render a safe non-PII `"Photo evidence attached"` badge on public cards whenever `publicAssetPath === null`.
5. **`/issues/[id]` must call `getPublicIssueById()` (NOT `getIssueById()`), and `MapWorkspaceClient` lacks `?focus=` support:** `getIssueById()` drops `dl-cp-004-merged` because `evidenceCount === 0`, whereas `getPublicIssueById()` returns it with `mergedIntoIssueId: 'dl-cp-002'`. Adding an optional `focusIssueId` prop to `MapWorkspaceClient` (~15 lines) makes `"View on Civic Map"` → `/map?focus=[id]` work end-to-end.

---

## User Constraints

*(Copied verbatim from `.planning/phases/08-evidence-timeline/08-CONTEXT.md`.)*

### Locked Decisions

- **D-01:** Use a **split header + 2-column desktop layout** (`lg:grid-cols-12`, `overflow-x: clip`):
  - **Left/Top Sticky Summary Rail (4 cols on desktop):** Canonical ID badge, Open311 + workflow status pills, category & severity badges, advisory **Delhi NCR Jurisdiction Routing Hint + target SLA window** (`JURISDICTION_SLA_MAP`), distinct KPI tiles (`Evidence Count` vs `Confirmations` vs `Unique Reporters` vs `Priority Index`), primary `"+1 Confirm / Follow"` CTA, Resolution Proof / Reopen panel (when `resolved`), and a compact map/location link (`View on Civic Map` → `/map?focus=[id]` or coordinates).
  - **Right Main Column (8 cols on desktop):** Filter pill bar with live counts (`All`, `Evidence`, `AI Decisions`, `Accountability Actions`), sort toggle (`Oldest first` default | `Newest first`), and unified vertical timeline combining evidence cards, AI decision nodes, confirmations, and accountability status transitions.
- **D-02:** On merged shadow issues (`workflowStatus === 'merged'` and `mergedIntoIssueId` present, e.g., `dl-cp-004-merged`), render a prominent **calm mint redirect banner** at the top linking straight to `/issues/[mergedIntoIssueId]` (while still preserving the read-only history transparently — non-destructive Evidence Graph!).
- **D-03:** On `reopened` issues (e.g., `hr-rd-006`), highlight the reopen accountability event clearly in CivicLens orange accent tokens (`border-[var(--civic-orange-border)] bg-[var(--civic-orange-surface)] text-[var(--civic-orange)]`).
- **D-04:** Multilingual voice and text evidence/timeline cards where `originalText` and `normalizedTextEn` differ render:
  - A **per-card `"Original HI/Hinglish"` | `"Normalized EN"` pill toggle** (`min-h-12` hit target on mobile, defaulting to active UI locale; keeping Devanagari `lang="hi"` + `leading-[1.5]`), AND
  - A **side-by-side 2-column view on wide cards (`@md` / `md:grid-cols-2`)** when both differ, letting reviewers verify translation fidelity immediately without losing the compact mobile toggle!
- **D-05:** Extend public DTOs safely with strictly **non-PII `aiProvenance` summaries** (`modelId`, `promptVersion`, `mode: 'live_aws' | 'demo_fallback'`, `confidence`, `factors`, `isHumanOverridden: boolean`, `overrideNote` — **NO** `overrideByUserId`, `email`, or internal actor IDs!) joined from `ai_inferences`, and render an **expandable `"Why?"` provenance popover** reusing Phase 6's `AiProvenancePopover` styling (`data-lenis-prevent`, `min-h-12`, plain React text nodes — zero `dangerouslySetInnerHTML`).
- **D-06:** Authenticated residents/moderators/analysts can click **`"+1 Confirm / Follow"`** calling `POST /api/issues/[id]/confirm` (returning `{ isConfirmed, confirmCount, evidenceCount, uniqueReporters, corroborationScore, priorityIndex }`):
  - Enforces **strict `UNIQUE(user_id, canonical_issue_id)` idempotency** (`onConflictDoNothing().returning()` in Postgres; existence check in local store) and **delta-safe `confirmCount`** (NEVER overwriting seeded `confirmCount`, preserving `dl-rd-001`'s `confirmCount: 8` → `9`!).
  - Supports explicit toggle/unfollow (`action: 'confirm' | 'unconfirm'`, default `'confirm'` idempotent) — clicking `"+1 Confirm / Follow"` adds at most `+1`, and clicking `"Following — Unfollow"` removes `-1` (floor `0`).
  - **Never modifies `evidenceCount`** (keeps `evidenceCount` strictly distinct from `confirmCount`!).
  - Signed-out visitors see a clean `"+1 Confirm / Follow"` link button routing to `/sign-in?next=%2Fissues%2F[encodeURIComponent(id)]`.
  - Compute initial `viewerState` (`isAuthenticated`, `isConfirmed`, `canReopen`) server-side in `/issues/[id]/page.tsx` without polluting the unauthenticated public API (`GET /api/public/issues/[id]` stays strictly public, zero viewer/PII data, cacheable).
- **D-07:** When `workflowStatus === 'resolved'`, render a dedicated **Resolution Proof card** showing `resolutionNote`, resolved IST timestamp, agency/moderator role label (masked/role-safe), and any resolution proof photo (`publicAssetPath` strictly validated to safe local paths or presigned public read URLs — never raw private S3 keys!).
- **D-08:** **`"Not Actually Fixed — Reopen"`** action (`POST /api/issues/[id]/reopen`):
  - **Authoritative server-side authorization (`403 FORBIDDEN` otherwise):** permitted for **report authors** (`reports.reporterId === profile.id`), **confirmers** (`issue_confirmations` row exists for `(profile.id, canonicalIssueId)`), and **moderators** (`session.groups.includes('moderators')`). Signed-out visitors are prompted to sign in.
  - **UI dialog** (Radix `Dialog` with `data-lenis-prevent`, `min-h-12` controls, fluid mobile sizing) requires a non-empty explanation note (`10..1000` chars) and supports an **optional EXIF-stripped proof photo** reusing Phase 6's `compressAndStripExif()` + `/api/reports/uploads/presign` / local upload seam!
  - **Status transition & audit:** checks `workflowStatus === 'resolved'` (`409 CONFLICT` otherwise) and optimistic-lock `expectedVersion` (`409 CONFLICT` if stale); sets `workflowStatus = 'reopened'`, `open311Status = 'open'`, `version += 1`; appends optional `evidence_items` row (`recomputed` `evidenceCount` if photo/new evidence attached, otherwise note-only reopen leaves `evidenceCount` accurate); inserts public `issue_timeline_events` row (`eventType: 'issue_reopened'`, `statusFrom: 'resolved'`, `statusTo: 'reopened'`, `statusNotes: note`, `hideActorName` honored from user profile); and recomputes canonical metrics via `recomputeCanonicalMetrics()`.

### Claude's Discretion

- Exact timeline event type → filter bucket mapping (`Evidence`, `AI Decisions`, `Accountability Actions`) ensuring every seeded & Phase 6/7 event maps cleanly (`report_submitted`, `evidence_added`, `ai_classified`, `ai_auto_linked`, `ai_auto_link_undone`, `report_split_created`, `issue_confirmed`, `issue_merged`, `issue_resolved`, `issue_reopened`, etc.).
- Exact `IssueTimelineClient.tsx` component breakdown under `src/components/issues/` and bilingual `EN | हिं` `issueTimeline` dictionary keys in `src/lib/i18n/dictionaries.ts`.
- Exact route paths (`POST /api/issues/[id]/confirm`, `POST /api/issues/[id]/reopen`, keeping `GET /api/public/issues/[id]` strictly PII-free).
- Exact safe local photo preview support for newly uploaded Phase 6/8 photos under `/api/reports/uploads/local/[...key]` vs seeded `/seed-evidence/*.svg`.

### Deferred Ideas

- Moderator triage queue, Merge/Unmerge/Split UI, AI overrides, and resolution closing-photo Bedrock comparison (Phase 9: `MOD-01`–`MOD-04`).
- Push/email/WhatsApp status-change notifications for confirmed/followed issues (v2 `NOTF-01`).
- Read-only Open311 GeoReport v2 JSON endpoint export (v2 `OPEN-01`).

---

## Project Constraints (from GEMINI.md)

- **Stack & Pinning:** Next.js `16.5.3` App Router, React `19.3.1`, TypeScript `^5.9.3` (do NOT upgrade to 7.x), Tailwind CSS v4 CSS-first `@theme inline` OKLCH tokens, `shadcn/ui` (`--base radix`).
- **Ports & Adapters:** Keep UI decoupled from `@aws-sdk/*` and DB clients. All reads/writes route through `src/core/ports/index.ts` with parity between `src/core/adapters/local/index.ts` and `src/core/adapters/postgres/index.ts`.
- **Design System (`01-UI-SPEC.md`):** Light-only palette, weights `400`/`600` only, sizes `14/16/24/36px`, Western numerals `0–9` (`tabular-nums`), Devanagari `lang="hi"` + `leading-[1.5]`, `min-h-12` mobile touch targets, `overflow-x: clip` (never `overflow: hidden`) on sticky ancestors, `data-lenis-prevent` on dialogs/popovers/nested scroll areas.
- **No Unapproved Runtime Dependencies:** Phase 8 needs **zero new npm packages**. Everything (`zod`, `radix-ui`, `lucide-react`, `sonner`, `vitest`, `@testing-library/react`) is already installed in `package.json`.
- **Proxy Rule:** `src/proxy.ts` matches `['/dashboard/:path*', '/report/:path*', '/moderator/:path*']` only — `/issues/[id]` remains publicly readable without sign-in; every write route enforces authoritative `requireSession()` + RBAC server-side.

---

## Architectural Responsibility Map

| Layer | Files | Responsibility |
|-------|-------|----------------|
| **Pure Domain** | `src/core/domain/issue-timeline.ts` (new), `src/core/domain/public-dto.ts` (extend) | `TimelineFilterBucket`, `classifyTimelineBucket()`, `isReopenedTimelineEvent()`, `PublicAiProvenanceSchema`, `toPublicAiProvenance()`, `IssueViewerStateSchema`, `ConfirmIssueRequest/ResponseSchema`, `ReopenIssueRequest/ResponseSchema`, backwards-compatible `PublicTimelineEventDTOSchema` + `PublicIssueDTOSchema` (`version`). |
| **Ports** | `src/core/ports/index.ts` (extend) | Add `getIssueViewerState(id, session)` on `IssueRepository` (or optional methods to keep test stubs safe), `toggleIssueConfirmation(input)`, and `reopenResolvedIssue(input)`. |
| **Adapters (Local & Postgres)** | `src/core/adapters/local/index.ts`, `src/core/adapters/postgres/index.ts` | Lookup by `publicKey` OR UUID (`SafeIdSchema`), join `ai_inferences` (synthesizing unlinked `classify_issue` node), delta-safe `UNIQUE(user_id, canonical_issue_id)` confirm/unconfirm, transactional `resolved → reopened` transition with optimistic locking (`version`), authorization check (`author | confirmer | moderator`), optional evidence append, `recomputeMetricsFromRows()`. |
| **API Routes** | `src/app/api/public/issues/[id]/route.ts` (existing), `src/app/api/issues/[id]/confirm/route.ts` (new), `src/app/api/issues/[id]/reopen/route.ts` (new) | Keep `GET /api/public/issues/[id]` strictly public & PII-free (`Cache-Control: no-store`). Enforce `requireSession()`, `SafeIdSchema`, `photoKey` ownership, `400`/`401`/`403`/`409` responses, and `Cache-Control: private, no-store` on `/confirm` and `/reopen`. |
| **Shared UI / i18n** | `src/components/report/AiProvenancePopover.tsx` (extend compatibly), `src/lib/i18n/dictionaries.ts` (extend `issueTimeline`) | Optional `overrideInfo` + optional `humanEditedFields` + `showHumanEdits` on `AiProvenancePopover` without altering Phase 6 `StepAiReview.tsx`. Complete EN/HI copy under `t.issueTimeline`. |
| **Feature UI** | `src/components/issues/{IssueTimelineClient,IssueSummaryRail,TimelineFilterBar,TimelineEventCard,ConfirmFollowButton,ResolutionProofCard,ReopenIssueDialog}.tsx` | Split layout (`lg:grid-cols-12`, sticky 4-col rail + 8-col timeline), merged mint banner, orange reopened highlight, EN↔HI toggle + `md:grid-cols-2` side-by-side comparison, `"Why?"` popover, idempotent confirm/unfollow button, resolution proof card, reopen Radix `Dialog` with `compressAndStripExif()`. |
| **App Routes** | `src/app/issues/[id]/{page,loading,error,not-found}.tsx`, `src/app/map/page.tsx` & `src/components/map/MapWorkspaceClient.tsx` | Server-side fetch of `getPublicIssueById()` + `getServerSession()` → `getIssueViewerState()` (no viewer data leaked into public API). Map `?focus=` query param wired via optional `focusIssueId` prop. |

---

## Codebase Audit & Key Findings

### 1. Complete Timeline `eventType` Inventory & Filter Bucket Mapping

Verified directly across `src/core/seed/delhi-ncr.ts`, `src/core/adapters/local/index.ts`, and `src/core/adapters/postgres/index.ts`:

| `eventType` | Source | `visibility` | Filter Bucket | Notes |
|-------------|--------|--------------|---------------|-------|
| `evidence_added` | Seed, Local, Postgres | `public` | `evidence` | Resident photo/audio/text evidence (Phase 3/6/7) |
| `report_submitted` | Local, Postgres | `public` | `evidence` | New canonical issue intake (Phase 6/7) |
| `ai_classified` | Synthesized from `ai_inferences` (Seed `classify_issue`) / Phase 9 | `public` | `ai` | Carries `aiProvenance` for `"Why?"` popover |
| `ai_auto_linked` | Local, Postgres (Phase 7) | `public` | `ai` | Carries `payloadJson.aiInferenceId` → `duplicate_match` |
| `ai_auto_link_undone` | Local, Postgres (Phase 7) | `public` | `ai` | Resident undid high-confidence auto-link |
| `ai_overridden` | Reserved (Phase 9) | `public` | `ai` | Human override logged against `ai_inferences` |
| `status_changed` | Seed (`reported`, `in_progress`, `resolved`, **`reopened`** on `hr-rd-006`) | `public` | `accountability` | Check `statusTo === 'reopened'` for orange highlight! |
| `report_split_created` | Local, Postgres (Phase 7) | `public` | `accountability` | New canonical issue created by split |
| `issue_merged_out` | Seed (`dl-cp-004-merged`) | `public` | `accountability` | Shadow issue merged into target |
| `issue_merged_in` | Seed (`dl-cp-002`) | `public` | `accountability` | Target issue receiving preserved evidence |
| `issue_reopened` | **New (Phase 8)** | `public` | `accountability` | `statusFrom: 'resolved'`, `statusTo: 'reopened'` (orange highlight) |
| `issue_confirmed` | Optional (Phase 8) | `public` | `accountability` | See note below on toggle churn |
| `issue_merged` / `issue_unmerged` / `issue_resolved` / `report_verified` / `report_rejected` | Reserved (Phase 9) | `public` | `accountability` | Forward-compatible mapping |
| `internal_triage_note` | Seed | `internal` | **NEVER EXPOSED** | Filtered out by `visibility === 'public'` |

**Recommended `classifyTimelineBucket(eventType)` rule (zero silent drops):**
```ts
export type TimelineFilterBucket = 'all' | 'evidence' | 'ai' | 'accountability';

export function classifyTimelineBucket(
  eventType: string,
): Exclude<TimelineFilterBucket, 'all'> {
  if (eventType === 'evidence_added' || eventType === 'report_submitted') {
    return 'evidence';
  }
  if (
    eventType.startsWith('ai_') ||
    eventType === 'ai_classified' ||
    eventType === 'ai_auto_linked' ||
    eventType === 'ai_auto_link_undone' ||
    eventType === 'ai_overridden'
  ) {
    return 'ai';
  }
  return 'accountability';
}
```
Every event maps to **exactly one** non-`all` bucket, guaranteeing `counts.all === counts.evidence + counts.ai + counts.accountability`.

**Reopened highlight helper (`D-03`):**
```ts
export function isReopenedTimelineEvent(event: {
  eventType: string;
  statusTo: string | null;
}): boolean {
  return event.eventType === 'issue_reopened' || event.statusTo === 'reopened';
}
```

**Design note on `issue_confirmed` timeline rows:** Because `POST /api/issues/[id]/confirm` supports toggle/unfollow (`confirm` ↔ `unconfirm`), inserting a timeline row on every repeat toggle would spam the public history. Preferred approach: keep confirmations accurately reflected in `confirmCount`, `uniqueReporters`, `corroborationScore`, and `priorityIndex` on the summary rail without duplicating rows on unfollow/re-follow (or optionally insert at most one idempotent `issue_confirmed` row only when no prior confirmation event exists for that actor+issue).

---

### 2. `ai_inferences` Shapes & Non-PII `PublicAiProvenanceSchema`

Observed `ai_inferences` rows in the repo:

| `taskType` | Where Created | `factorsJson` Shape | Linked in `payloadJson.aiInferenceId`? |
|------------|---------------|---------------------|----------------------------------------|
| `classify_issue` | `src/core/seed/delhi-ncr.ts` | `{ category, jurisdiction, evidenceCount }` (**object, no array**) | **No** (not referenced by seed events) |
| `report_intake_extract` | `local/index.ts`, `postgres/index.ts` (Phase 6) | `{ factors: string[], humanEditedFields: string[] }` | **Yes** (`report_submitted` / `evidence_added`) |
| `duplicate_match` | `local/index.ts`, `postgres/index.ts` (Phase 7) | `{ factors: string[], geoDistanceMeters, vectorSimilarity, vectorExcluded, categoryMatch, candidatePublicKey, scorerVersion }` | **Yes** (`ai_auto_linked`) |

**Strict non-PII `PublicAiProvenanceSchema`:**
```ts
export const PublicAiProvenanceSchema = z
  .object({
    taskType: z.string().min(1).max(64).optional(),
    modelId: z.string().min(1).max(160),
    promptVersion: z.string().min(1).max(40),
    mode: z.enum(['live_aws', 'demo_fallback']),
    confidence: z.number().finite().min(0).max(1),
    factors: z.array(z.string().min(1).max(200)).max(8),
    isHumanOverridden: z.boolean(),
    overrideNote: z.string().max(400).nullable(),
  })
  .strict();
```
Explicitly **excluded** (never selected into public DTO or serialized): `overrideByUserId`, `email`, `userId`, `actorUserId`, `reporterId`, `reportId`, `s3Key`, `internalNote`, `outputJson` (could hold raw internals if unvetted).

**Normalizer `toPublicAiProvenance(row)`:**
- `isHumanOverridden`: `Boolean(row.overrideByUserId || row.overrideNote)`. (Do NOT return `overrideByUserId`!)
- `overrideNote`: trimmed string truncated to `400` chars, or `null`.
- `confidence`: clamped finite number in `[0, 1]`.
- `factors`:
  - If `Array.isArray(factorsJson.factors)`: take up to 8 non-empty strings.
  - Else derive concise human-readable strings from allowlisted scalar keys (`category`, `jurisdiction`, `evidenceCount`, `geoDistanceMeters`, `vectorSimilarity` if finite). Never `JSON.stringify` arbitrary objects!

**Joining in `local/index.ts` & `postgres/index.ts`:**
1. Load `ai_inferences` for the canonical issue IDs (selecting ONLY `id`, `taskType`, `modelId`, `promptVersion`, `mode`, `confidence`, `factorsJson`, `overrideByUserId` (only to compute boolean `isHumanOverridden` server-side!), `overrideNote`, `createdAt`).
2. When mapping public timeline events, read `payloadJson.aiInferenceId` (string check). If found in the map, attach `aiProvenance: toPublicAiProvenance(inf)` and add `inf.id` to `linkedInferenceIds`.
3. For any `ai_inferences` row NOT in `linkedInferenceIds` (such as seeded `classify_issue` rows), synthesize a public timeline event:
   - `id: \`ai-inf-${inf.id}\``
   - `eventType: inf.taskType === 'duplicate_match' ? 'ai_auto_linked' : 'ai_classified'`
   - `visibility: 'public'`
   - `actorLabel: 'CivicLens AI'`
   - `summary`: crisp deterministic EN summary (e.g., `'AI classified category, severity, and routing hint.'` or `'AI analyzed duplicate similarity.'`)
   - `createdAtIso`: `inf.createdAtIso`
   - `aiProvenance`: `toPublicAiProvenance(inf)`
4. Re-sort timeline events chronologically ascending by `createdAtIso`.

*(Note: `toPublicIssueDTO` accepts optional `aiProvenance` and optional `evidenceKey`/`mediaType`/`publicAssetPath` on timeline events so all existing tests calling `toPublicIssueDTO(VALID_ISSUE_INPUT)` stay green without edits.)*

---

### 3. Verified Delhi NCR Seed Dataset Facts

Inspected via read-only `npx tsx -e` against `buildDelhiNcrSeed()`:

- **Total issues:** `22` (`21` active + `1` merged shadow cluster).
- **Signature demo issue `dl-rd-001`** (Rajiv Chowk `3 → 1`):
  - `evidenceCount: 3`, `confirmCount: 8`, `uniqueReporters: 3`, `version: 1`, `workflowStatus: 'in_progress'`, `jurisdiction: 'NDMC'` (SLA `24h`).
  - Languages: `rep-rc-001` (`en`, photo `/seed-evidence/pothole-preview.svg`), `rep-rc-002` (`hi`, audio transcript), `rep-rc-003` (`hinglish`, photo `/seed-evidence/pothole-preview.svg`).
  - **Existing `issueConfirmations` rows (2):** `resident@civiclens.local` and `meera.seed@civiclens.local`. Neither `analyst@civiclens.local` nor `moderator@civiclens.local` has confirmed `dl-rd-001`!
    - As **`analyst` / `moderator`**: initial `isConfirmed: false`, clicking confirm transitions `8 → 9`.
    - As **`resident`**: initial `isConfirmed: true`, clicking unfollow transitions `8 → 7`, re-confirming transitions `7 → 8`.
  - **Seeded `aiInferences` (1):** `taskType: 'classify_issue'`, `modelId: 'local-seeded-classifier-v1'`, `promptVersion: 'v1.0.0'`, `mode: 'demo_fallback'`, `confidence: 0.91`, `factorsJson: { category: 'pothole', jurisdiction: 'NDMC', evidenceCount: 3 }`.
- **Merged shadow issue `dl-cp-004-merged`:**
  - `workflowStatus: 'merged'`, `open311Status: 'closed'`, `mergedIntoIssueId: 'dl-cp-002'`, `evidenceCount: 0`, `version: 2`.
  - Public events: `issue_merged_out`.
  - **Critical:** `getIssueById('dl-cp-004-merged')` returns `null` because it filters `evidenceCount < 1`; **`getPublicIssueById('dl-cp-004-merged')` returns it cleanly.** `/issues/[id]/page.tsx` MUST use `getPublicIssueById()`.
- **Reopened fake-closure issue `hr-rd-006`:**
  - `workflowStatus: 'reopened'`, `open311Status: 'open'`, `version: 4`, `confirmCount: 14`, `resolutionNote: null`.
  - 7 public events ending with `{ eventType: 'status_changed', statusFrom: 'resolved', statusTo: 'reopened', createdAtIso: '2026-12-23T21:10:00.000Z' }`.
- **Resolved issues (3 total):** `dl-ln-004`, `dl-sl-004`, `up-no-004`
  - All 3 have `workflowStatus: 'resolved'`, `open311Status: 'closed'`, `version: 1`, non-empty `resolutionNote`, and 2 evidence items (1st has `/seed-evidence/streetlight-preview.svg`, 2nd has `null`).
  - Authorization test matrix on `dl-sl-004`:
    - `resident@civiclens.local`: author **and** confirmer → `canReopen: true` (`200`).
    - `moderator@civiclens.local`: `moderators` group → `canReopen: true` (`200`).
    - `analyst@civiclens.local`: neither author nor confirmer nor moderator → `canReopen: false` (`403 FORBIDDEN`).
    - Unauthenticated visitor: `isAuthenticated: false`, `canReopen: false` (`401 UNAUTHENTICATED`).
- **Assets in `public/seed-evidence/`:**
  - `/seed-evidence/drainage-preview.svg`
  - `/seed-evidence/garbage-preview.svg`
  - `/seed-evidence/pothole-preview.svg`
  - `/seed-evidence/streetlight-preview.svg`
  - `/seed-evidence/water-leak-preview.svg`

---

### 4. `PublicIssueDTOSchema` Strictness & Existing Test Compatibility

Existing tests asserting on `PublicIssueDTO` / `GET /api/public/issues/[id]`:
- `src/core/domain/__tests__/public-dto.test.ts` — calls `toPublicIssueDTO(VALID_ISSUE_INPUT)` without `version` or `aiProvenance`; asserts `dto.timelineEvents` has length `1`, rejects forbidden PII keys under `.strict()`, rejects `http://`/`https://` `publicAssetPath`.
- `src/app/api/public/__tests__/public-issues.test.ts` — asserts `21` active issues, `61%` stats, `dl-cp-004-merged.mergedIntoIssueId === 'dl-cp-002'`, `dl-rd-001` has `evidenceItems.length === 3`, `400` on `../bad`, `404` on `nonexistent-id`, zero keys in `{ email, phone, userId, reporterId, cognitoSub, s3Key, internalNote, actorUserId }`, and no `INTERNAL-TRIAGE-NOTE-ONLY`.
- `src/core/adapters/local/__tests__/report-submit.test.ts` — asserts `publicDto?.timelineEvents[0]?.actorLabel === 'Verified Resident'`.
  - **CRITICAL CATCH:** Because `report-submit.test.ts` checks `timelineEvents[0]?.actorLabel === 'Verified Resident'`, **only synthesize an unlinked `ai_classified` node AFTER `report_submitted` if `aiInference.createdAtIso >= reportSubmitted.createdAtIso`**, OR tie-break equal timestamps by placing `report_submitted` / `evidence_added` **before** synthetic `ai_classified`! That guarantees `timelineEvents[0]` stays `report_submitted` on newly submitted reports even if an AI inference shares the same `nowIso` timestamp!

**Backward-compatible DTO extensions in `src/core/domain/public-dto.ts`:**
- Add `version: z.number().int().min(1).default(1)` to `PublicIssueDTOSchema` (and `version?: number` in `ToPublicIssueInput['issue']`, defaulting to `1`).
- Add optional fields to `PublicTimelineEventDTOSchema`:
  - `aiProvenance: PublicAiProvenanceSchema.nullable().optional()`
  - `mediaType: MediaTypeSchema.nullable().optional()`
  - `publicAssetPath: PublicAssetPathSchema.optional()`
  - `evidenceKey: SafeIdSchema.nullable().optional()`
- Keep `.strict()` on all public schemas so unknown PII fields always fail parsing.
- Add `overrideByUserId` and `overrideNote`? Wait: `overrideNote` IS explicitly allowlisted inside `aiProvenance` (D-05), while `overrideByUserId` MUST be added to forbidden-key test checks!

---

### 5. `[id]` Resolution (`publicKey` vs UUID)

URLs use `publicKey` slugs (e.g., `/issues/dl-rd-001`, `/issues/dl-cp-004-merged`, `/issues/hr-rd-006`, `/issues/usr-rpt-1234abcd`).
- Reuse `SafeIdSchema.safeParse(id)` at the top of `POST /api/issues/[id]/confirm`, `POST /api/issues/[id]/reopen`, and adapter methods (`400` on invalid).
- Local adapter lookup: `store.canonicalIssues.find((i) => i.publicKey === id || i.id === id)`.
- Postgres adapter lookup: `UUID_RE.test(id) ? or(eq(canonicalIssues.id, id), eq(canonicalIssues.publicKey, id)) : eq(canonicalIssues.publicKey, id)`.
- Note: `confirm` / `reopen` should resolve `profile.id` from `session.userId` (`UUID_RE` OR `cognitoSub`), matching `getResidentDashboardData()` and `submitReport()`. If a brand-new Cognito/local user calls `confirm` before having a `user_profiles` row, upsert their `user_profiles` row safely inside the confirm handler/transaction so `issue_confirmations.user_id` FK succeeds cleanly!
- Reject `confirm` on `workflowStatus === 'merged'` or `'rejected'` with `409 CONFLICT` (merged shadow issues direct residents to the canonical target via D-02).

---

### 6. Reopen Proof Photo Upload Safety

- **Existing Phase 6 upload route (`src/app/api/reports/uploads/local/[...key]/route.ts`):**
  - `GET` requires `requireSession()` + `assertOwnerOrRole(keyOwner, ['moderators'], session)` and returns `Cache-Control: private, no-store`.
  - Raw keys match `evidence/raw/{ownerEntityId}/photos/{uuid}.{ext}`.
- **Why NOT put `/api/reports/uploads/local/...` in `publicAssetPath`:**
  1. Leaks `ownerEntityId` into unauthenticated public DTOs.
  2. Fails `401`/`403` for signed-out visitors and other residents.
  3. Violates the S3 bucket separation rule (`evidence/raw/*` private vs `evidence/public/*` public).
- **Safe Phase 8 pattern (matches Phase 6/7 `submitReport()`):**
  - Reopen dialog runs `compressAndStripExif(file)` → `POST /api/reports/uploads/presign` (`{ kind: 'photo', fileName, contentType, sizeBytes }`) → `PUT` compressed bytes directly to `uploadUrl`.
  - Shows owner-side preview inside the dialog via `URL.createObjectURL(compressed.file)` (revoked on clear/unmount).
  - `POST /api/issues/[id]/reopen` validates `photoKey` with `validateScopedStorageKey(photoKey, 'photo')` (`400`) and `extractOwnerFromStorageKey(photoKey) === ownerEntityId` (`403`).
  - Stores `photoKey` ONLY in `evidence_items.s3Key` and sets `evidence_items.publicAssetPath = null`.
  - On public timeline cards: if `publicAssetPath` is non-null (seeded `/seed-evidence/*.svg`), render `<img src={publicAssetPath} />`; if `mediaType === 'photo' && publicAssetPath === null`, render a clean non-PII `"Photo evidence attached"` badge (zero `s3Key`, zero broken `<img>`).

---

### 7. `AiProvenancePopover.tsx` Reuse Strategy

Current signature (`src/components/report/AiProvenancePopover.tsx`):
```ts
export interface AiProvenancePopoverProps {
  provenance: AiProvenance;
  humanEditedFields: readonly EditableExtractionField[];
}
```
Backwards-compatible extension (zero edits required to `StepAiReview.tsx` or `report-wizard.test.tsx`):
- Make `humanEditedFields?: readonly EditableExtractionField[]` (default `[]`).
- Add `showHumanEdits?: boolean` (default `true`).
- Add `overrideInfo?: { isHumanOverridden: boolean; overrideNote: string | null }`.
- When `overrideInfo?.isHumanOverridden` is `true`, render a concise `"Human-reviewed"` / `"मानव द्वारा समीक्षित"` badge and plain-text `overrideNote` inside the popover (never `overrideByUserId`, never `dangerouslySetInnerHTML`).
- Keep `data-lenis-prevent`, `min-h-12` trigger button, `w-[min(92vw,24rem)]`, `max-h-96 overflow-y-auto`, and `break-words [overflow-wrap:anywhere]`.

---

### 8. Map `?focus=[id]` Integration

`src/components/map/MapWorkspaceClient.tsx` currently accepts `{ initialPayload, isDemoMode, forceFallbackList }` and does **not** read `?focus=`.
Minimal safe enhancement (~15 lines):
- In `src/app/map/page.tsx`: accept `searchParams: Promise<{ focus?: string | string[] }>`, parse with `SafeIdSchema.safeParse()`, pass `focusIssueId={parsedFocus.success ? parsedFocus.data : null}`.
- In `src/components/map/MapWorkspaceClient.tsx`: accept optional `focusIssueId?: string | null`; initialize `selectedIssueId` and `flyToTarget` when `focusIssueId` matches a feature in `initialPayload.features` (using `zoom: 14.5`, `nonce: 1`). Existing `MapWorkspaceClient.test.tsx` tests omit `focusIssueId` and remain 100% untouched.

---

### 9. Security Domain (ASVS L1 Threat Model)

| Threat | Control | Status / Verification |
|--------|---------|----------------------|
| **Unauthenticated writes** | `requireSession()` at top of `POST /api/issues/[id]/confirm` and `POST /api/issues/[id]/reopen` → `401 UNAUTHENTICATED` | Unit + route tests |
| **Unauthorized reopen (IDOR / privilege escalation)** | Server checks `reports.reporterId === profile.id \|\| issueConfirmations row exists \|\| session.groups.includes('moderators')` → `403 FORBIDDEN` otherwise | Test `analyst` on `dl-sl-004` returns `403` |
| **Cross-user photo attachment on reopen** | `validateScopedStorageKey(photoKey, 'photo')` (`400`) + `extractOwnerFromStorageKey(photoKey) === sanitizeOwnerEntityId(session.userId)` (`403`) | Route test with foreign owner key |
| **Invalid state / race condition on reopen** | Require `workflowStatus === 'resolved'` (`409`) and `expectedVersion === canonicalIssues.version` (`409`) with atomic conditional `UPDATE ... WHERE version = expectedVersion` in Postgres | Route + adapter tests |
| **PII leakage in public DTO / API** | Keep `GET /api/public/issues/[id]` strictly viewer-free and validated by `.strict()` Zod schema; exclude `overrideByUserId`, `email`, `userId`, `actorUserId`, `reporterId`, `s3Key`, `internalNote` | `findForbiddenKeys` assertion |
| **Response caching on private mutations** | Set `Cache-Control: private, no-store` on `/api/issues/[id]/confirm` and `/api/issues/[id]/reopen`; keep `Cache-Control: no-store` on `GET /api/public/issues/[id]` | Route test header assertions |
| **XSS via multilingual text / override notes / reopen notes** | Plain React text nodes everywhere — zero `dangerouslySetInnerHTML`, zero HTML parsing | Code review + unit test |
| **Path traversal / open redirect** | `SafeIdSchema` on `[id]` and `?focus=`; `encodeURIComponent(id)` on `/sign-in?next=%2Fissues%2F...`; `src/app/sign-in/page.tsx` already runs `sanitizeNextPath()` | Route + component tests |
| **Duplicate confirmation inflation** | `UNIQUE(user_id, canonical_issue_id)` (`onConflictDoNothing().returning()` in Postgres, existence check in local store); delta-safe `±1`, never touching `evidenceCount` | Double-confirm idempotency test |

---

### 10. Available UI Primitives & Bilingual `issueTimeline` Dictionary

**Ready primitives in `src/components/ui/`:** `badge`, `button`, `card`, `dialog`, `dropdown-menu`, `input`, `popover`, `progress`, `select`, `separator`, `sheet`, `skeleton`, `sonner`, `switch`, `table`, `tabs`, `textarea`, `tooltip`.

**New `t.issueTimeline` dictionary section in `src/lib/i18n/dictionaries.ts` (EN & HI parity):**
- Header / Summary Rail: `canonicalIdLabel`, `advisoryRoutingLabel`, `targetSlaTemplate`, `evidenceCountLabel`, `confirmCountLabel`, `uniqueReportersLabel`, `priorityIndexLabel`, `viewOnMapCta`, `open311Open`, `open311Closed`, `statusMerged`, `statusRejected`, `severityTemplate`, `updatedIstLabel`
- Merged Banner: `mergedBannerTitle`, `mergedBannerBody`, `mergedBannerCta`
- Filters & Sort: `filtersHeading`, `filterAll`, `filterEvidence`, `filterAi`, `filterAccountability`, `sortOldest`, `sortNewest`, `emptyFilteredHeading`, `emptyFilteredBody`, `resetFilterCta`, `emptyTimelineHeading`, `emptyTimelineBody`
- Cards / Multilingual / AI: `originalToggleLabel`, `normalizedToggleLabel`, `sideBySideHint`, `photoAttachedBadge`, `audioTranscriptLabel`, `reopenedHighlightBadge`, `aiDecisionLabel`, `humanReviewedBadge`, `overrideNoteLabel`, `statusTransitionTemplate`
- Confirm / Follow: `confirmFollowCta`, `followingUnfollowCta`, `confirmingLabel`, `signInToConfirmCta`, `confirmSuccessToast`, `unconfirmSuccessToast`, `confirmErrorToast`, `confirmUnavailableMerged`
- Resolution Proof & Reopen: `resolutionProofHeading`, `resolutionNoteLabel`, `resolvedAtLabel`, `resolutionVerifiedRoleLabel`, `reopenButtonCta`, `reopenDialogTitle`, `reopenDialogDescription`, `reopenNoteLabel`, `reopenNotePlaceholder`, `reopenNoteHint`, `reopenPhotoLabel`, `reopenPhotoHint`, `reopenSubmitCta`, `reopenSubmittingLabel`, `reopenCancelCta`, `reopenSuccessToast`, `reopenConflictToast`, `reopenForbiddenNotice`, `reopenSignInPrompt`
- Errors / Not Found: `notFoundHeading`, `notFoundBody`, `notFoundCta`, `errorHeading`, `errorBody`, `retryCta`

---

## Validation Architecture

No Playwright is installed locally (`package.json` uses Vitest `5.1.2` + `@testing-library/react` + `jsdom`). All automated verification runs via Vitest, TypeScript, ESLint, and Next.js build:

| Layer | Command | Covers |
|-------|---------|--------|
| **Unit: Domain & DTOs** | `npx vitest run src/core/domain/__tests__/public-dto.test.ts src/core/domain/__tests__/issue-timeline.test.ts` | Bucket mapping (100% coverage, zero silent drops), `isReopenedTimelineEvent`, `toPublicAiProvenance` (seed object + Phase 6/7 arrays), `.strict()` PII rejection (`overrideByUserId`), reopen validation (`10..1000` chars) |
| **Unit: Local Adapter** | `npx vitest run src/core/adapters/local/__tests__/issue-timeline.test.ts src/core/adapters/local/__tests__/report-submit.test.ts` | `dl-rd-001` delta-safe `8 → 9` / idempotency / `unconfirm`, `evidenceCount` untouched, `dl-cp-004-merged` redirect target, `hr-rd-006` reopened events, `dl-sl-004` reopen (`200`/`403`/`409` stale version + already reopened), optional evidence append, `report-submit.test.ts` regression |
| **Unit: API Routes** | `npx vitest run src/app/api/public/__tests__/public-issues.test.ts src/app/api/issues/__tests__/issue-actions.test.ts` | `GET /api/public/issues/[id]` zero PII & `aiProvenance`, `POST /api/issues/[id]/confirm` (`401`/`400`/`404`/`409`/`200`, `private, no-store`), `POST /api/issues/[id]/reopen` (`401`/`403`/`409`/`200`, photo owner check, `private, no-store`) |
| **Component Tests** | `npx vitest run src/components/issues/__tests__/IssueTimelineClient.test.tsx src/components/map/__tests__/MapWorkspaceClient.test.tsx src/components/report/__tests__/report-wizard.test.tsx` | Filter pills + live counts, oldest/newest sort, `dl-cp-004-merged` mint banner, `hr-rd-006` orange highlight, HI↔EN toggle + `md:grid-cols-2`, `"Why?"` popover (zero PII), confirm/unfollow + signed-out `?next=` link, resolution proof + reopen modal, EN/HI switch with Western numerals |
| **Typecheck + Lint + Build** | `npm run typecheck && npm run lint && npm test && npm run build` | Full repo green gate (all existing Phase 1–7 tests + Phase 8 tests) |

*(Note: Live Aurora PostgreSQL tests execute in Phase 10 parity suite once AWS DB credentials are active; Phase 8 Postgres adapter code must mirror local semantics exactly, compile strictly under `tsc --noEmit`, and use explicit conditional `UPDATE ... WHERE version = expectedVersion`.)*

---

## Recommended 4-Plan Split for `gsd-planner`

| Plan | Wave | Scope | Key Files |
|------|------|-------|-----------|
| **08-01** | 1 | Domain contracts (`issue-timeline.ts`), backward-compatible `PublicIssueDTOSchema` / `PublicAiProvenanceSchema` extensions, Ports & Local/Postgres adapter methods (`getIssueViewerState`, `toggleIssueConfirmation`, `reopenResolvedIssue`) + unit tests | `src/core/domain/issue-timeline.ts`, `src/core/domain/public-dto.ts`, `src/core/ports/index.ts`, `src/core/adapters/{local,postgres}/index.ts` |
| **08-02** | 2 | Authenticated write routes (`POST /api/issues/[id]/confirm`, `POST /api/issues/[id]/reopen`), `public-issues.test.ts` parity check & new route security tests (`401`/`403`/`409`/`private, no-store`) | `src/app/api/issues/[id]/confirm/route.ts`, `src/app/api/issues/[id]/reopen/route.ts`, `src/app/api/issues/__tests__/issue-actions.test.ts` |
| **08-03** | 2 | `issueTimeline` EN/HI dictionaries, backwards-compatible `AiProvenancePopover` extension, and full modular `src/components/issues/*` UI (split rail, filter bar, event cards, confirm CTA, resolution proof, reopen dialog) | `src/lib/i18n/dictionaries.ts`, `src/components/report/AiProvenancePopover.tsx`, `src/components/issues/*.tsx` |
| **08-04** | 3 | Live `src/app/issues/[id]/{page,loading,error,not-found}.tsx`, optional `?focus=` support in `src/app/map/page.tsx` + `MapWorkspaceClient.tsx`, comprehensive `IssueTimelineClient.test.tsx`, and full `typecheck`/`lint`/`test`/`build` verification | `src/app/issues/[id]/*.tsx`, `src/app/map/page.tsx`, `src/components/map/MapWorkspaceClient.tsx`, `src/components/issues/__tests__/IssueTimelineClient.test.tsx` |

*(Plans `08-02` and `08-03` touch disjoint files and can execute in parallel in Wave 2 after `08-01` lands.)*
