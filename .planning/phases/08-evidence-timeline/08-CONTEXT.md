# Phase 8: Evidence Timeline - Context

**Gathered:** 2026-12-25
**Status:** Ready for planning

<domain>
## Phase Boundary

Replace the `/issues/[id]` preview placeholder with the unified, public-readable **Evidence-to-Accountability Timeline** (`TIME-01`–`TIME-04`):
- Split editorial header + responsive 2-column desktop layout (sticky Issue Summary & Accountability Metrics rail + filtered vertical timeline, stacked cleanly on mobile `320px–1440px`) under `PublicHeader`/`PublicFooter` — accessible to unauthenticated visitors using strictly PII-stripped DTOs (`visibility === 'public'` only).
- Unified chronological timeline combining resident evidence submissions, AI classification/deduplication nodes, community confirmations, and moderator/agency stage transitions — filterable via 4 pills with live counts (`All`, `Evidence`, `AI Decisions`, `Accountability Actions`), defaulting to chronological oldest-first with a newest-first toggle, plus a calm mint redirect banner on merged shadow issues (`mergedIntoIssueId` → canonical issue).
- Per-card multilingual `"Original HI/Hinglish"` vs `"Normalized EN"` toggle (plus side-by-side layout on wide viewports when texts differ, defaulting to active UI locale) and expandable **`"Why?"` AI provenance popover** (reusing/generalizing Phase 6's `AiProvenancePopover`, zero PII).
- Authenticated idempotent **`"+1 Confirm / Follow"`** action (`POST /api/issues/[id]/confirm`, `UNIQUE(user_id, canonical_issue_id)`, explicit toggle/unfollow support, delta-safe `confirmCount` kept strictly distinct from `evidenceCount`) with signed-out redirect CTA to `/sign-in?next=%2Fissues%2F[id]`.
- Resolution Proof panel displaying moderator resolution notes and proof photos on `resolved` issues, plus **`"Not Actually Fixed — Reopen"`** modal (`POST /api/issues/[id]/reopen`) gated server-side to authors, confirmers, and moderators (required note + optional EXIF-stripped proof photo via Phase 6's upload seam), transitioning `workflowStatus` → `'reopened'`, `open311Status` → `'open'`, appending a public timeline event (+ optional evidence row), recomputing metrics, and bumping optimistic-lock `version`.

*Out of scope for Phase 8:* Moderator triage queue, side-by-side duplicate review, transactional Merge/Unmerge/Split UI, AI overrides, and resolution closing-photo Bedrock verification (Phase 9).

</domain>

<decisions>
## Implementation Decisions

### Layout, Filters, Ordering & Merged Banner (`TIME-01`)
- **D-01:** Use a **split header + 2-column desktop layout** (`lg:grid-cols-12`, `overflow-x: clip`):
  - **Left/Top Sticky Summary Rail (4 cols on desktop):** Canonical ID badge, Open311 + workflow status pills, category & severity badges, advisory **Delhi NCR Jurisdiction Routing Hint + target SLA window** (`JURISDICTION_SLA_MAP`), distinct KPI tiles (`Evidence Count` vs `Confirmations` vs `Unique Reporters` vs `Priority Index`), primary `"+1 Confirm / Follow"` CTA, Resolution Proof / Reopen panel (when `resolved`), and a compact map/location link (`View on Civic Map` → `/map?focus=[id]` or coordinates).
  - **Right Main Column (8 cols on desktop):** Filter pill bar with live counts (`All`, `Evidence`, `AI Decisions`, `Accountability Actions`), sort toggle (`Oldest first` default | `Newest first`), and unified vertical timeline combining evidence cards, AI decision nodes, confirmations, and accountability status transitions.
- **D-02:** On merged shadow issues (`workflowStatus === 'merged'` and `mergedIntoIssueId` present, e.g., `dl-cp-004-merged`), render a prominent **calm mint redirect banner** at the top linking straight to `/issues/[mergedIntoIssueId]` (while still preserving the read-only history transparently — non-destructive Evidence Graph!).
- **D-03:** On `reopened` issues (e.g., `hr-rd-006`), highlight the reopen accountability event clearly in CivicLens orange accent tokens (`border-[var(--civic-orange-border)] bg-[var(--civic-orange-surface)] text-[var(--civic-orange)]`).

### Multilingual Toggle & `"Why?"` AI Provenance (`TIME-02`)
- **D-04:** Multilingual voice and text evidence/timeline cards where `originalText` and `normalizedTextEn` differ render:
  - A **per-card `"Original HI/Hinglish"` | `"Normalized EN"` pill toggle** (`min-h-12` hit target on mobile, defaulting to active UI locale; keeping Devanagari `lang="hi"` + `leading-[1.5]`), AND
  - A **side-by-side 2-column view on wide cards (`@md` / `md:grid-cols-2`)** when both differ, letting reviewers verify translation fidelity immediately without losing the compact mobile toggle!
- **D-05:** Extend public DTOs safely with strictly **non-PII `aiProvenance` summaries** (`modelId`, `promptVersion`, `mode: 'live_aws' | 'demo_fallback'`, `confidence`, `factors`, `isHumanOverridden: boolean`, `overrideNote` — **NO** `overrideByUserId`, `email`, or internal actor IDs!) joined from `ai_inferences`, and render an **expandable `"Why?"` provenance popover** reusing Phase 6's `AiProvenancePopover` styling (`data-lenis-prevent`, `min-h-12`, plain React text nodes — zero `dangerouslySetInnerHTML`).

### Idempotent `"+1 Confirm / Follow"` (`TIME-03`)
- **D-06:** Authenticated residents/moderators/analysts can click **`"+1 Confirm / Follow"`** calling `POST /api/issues/[id]/confirm` (returning `{ isConfirmed, confirmCount, evidenceCount, uniqueReporters, corroborationScore, priorityIndex }`):
  - Enforces **strict `UNIQUE(user_id, canonical_issue_id)` idempotency** (`onConflictDoNothing().returning()` in Postgres; existence check in local store) and **delta-safe `confirmCount`** (NEVER overwriting seeded `confirmCount`, preserving `dl-rd-001`'s `confirmCount: 8` → `9`!).
  - Supports explicit toggle/unfollow (`action: 'confirm' | 'unconfirm'`, default `'confirm'` idempotent) — clicking `"+1 Confirm / Follow"` adds at most `+1`, and clicking `"Following — Unfollow"` removes `-1` (floor `0`).
  - **Never modifies `evidenceCount`** (keeps `evidenceCount` strictly distinct from `confirmCount`!).
  - Signed-out visitors see a clean `"+1 Confirm / Follow"` link button routing to `/sign-in?next=%2Fissues%2F[encodeURIComponent(id)]`.
  - Compute initial `viewerState` (`isAuthenticated`, `isConfirmed`, `canReopen`) server-side in `/issues/[id]/page.tsx` without polluting the unauthenticated public API (`GET /api/public/issues/[id]` stays strictly public, zero viewer/PII data, cacheable).

### Resolution Proof & `"Not Actually Fixed — Reopen"` (`TIME-04`)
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

</decisions>

<canonical_refs>
## Canonical References

**Downstream agents MUST read these before planning or implementing.**

### Project Scope & Requirements
- `.planning/REQUIREMENTS.md` — `TIME-01`–`TIME-04`
- `.planning/ROADMAP.md` — Phase 8 goal & success criteria
- `.planning/PROJECT.md` — CivicLens core value (Evidence-to-Accountability Timeline)

### Prior Phase Foundations
- `.planning/phases/01-project-architecture-and-design-system/01-UI-SPEC.md` — Design tokens (`400`/`600`, `14/16/24/36px`, mint/navy/blue/orange surfaces), Devanagari `leading-[1.5]`, `48px` mobile hit targets, `data-lenis-prevent`, `overflow-x: clip`
- `.planning/phases/03-authentication-and-database/03-CONTEXT.md` — PII stripping, `visibility='public'`, `"Verified Resident"` / `"सत्यापित निवासी"` masking, `issue_confirmations` `UNIQUE` constraint
- `.planning/phases/05-civic-intelligence-map/05-CONTEXT.md` — `JURISDICTION_SLA_MAP` routing hints & SLA formatting
- `.planning/phases/06-ai-reporting-assistant/06-CONTEXT.md` — `AiProvenancePopover`, `compressAndStripExif`, presigned PUT upload seam
- `.planning/phases/07-duplicate-detection/07-CONTEXT.md` — Delta-safe `confirmCount`, `recomputeCanonicalMetrics()`, `ai_auto_linked` / `ai_auto_link_undone` timeline events

### Existing Implementation
- `src/app/issues/[id]/page.tsx` — Current preview page to replace
- `src/app/api/public/issues/[id]/route.ts` — Existing public issue endpoint (keep PII-free)
- `src/core/domain/public-dto.ts` — `PublicIssueDTO`, `PublicEvidenceDTO`, `PublicTimelineEventDTO`, `maskAuthorName`
- `src/core/domain/metrics.ts` — `recomputeCanonicalMetrics()`, `recomputeMetricsFromRows()`
- `src/core/domain/jurisdictions.ts` — `getJurisdictionRoutingHint()`, `formatSlaWindow()`
- `src/components/report/AiProvenancePopover.tsx` — Reusable `"Why?"` popover pattern
- `src/components/report/media-utils.ts` — Reusable `compressAndStripExif()`
- `src/lib/format-ist.ts` — `formatIstDateTime()`, `hasDevanagari()`
- `src/db/schema.ts` — `canonical_issues`, `evidence_items`, `issue_timeline_events`, `ai_inferences`, `issue_confirmations`, `reports`
- `GEMINI.md` — Workspace constraints

</canonical_refs>

<code_context>
## Existing Code Insights

### Reusable Assets
- `src/core/domain/public-dto.ts` — `PublicIssueDTOSchema` (strict Zod v4), `filterPublicTimelineEvents()`, `maskAuthorName()`.
- `src/core/domain/jurisdictions.ts` — 7-agency Delhi NCR routing hints + SLA window formatter.
- `src/core/domain/metrics.ts` — `recomputeCanonicalMetrics()` & `recomputeMetricsFromRows()`.
- `src/components/report/AiProvenancePopover.tsx` & `src/components/report/media-utils.ts` — Phase 6 `"Why?"` UI and EXIF-stripping photo compressor.
- `src/components/ui/{badge,button,card,dialog,popover,skeleton,textarea}.tsx` — Ready Radix primitives with `data-lenis-prevent`.
- `src/lib/format-ist.ts` — Deterministic `Asia/Kolkata` IST formatting & Devanagari detector.

### Established Patterns
- Strict `server-only` guards on server adapters; pure Zod v4 `.strict()` DTOs.
- Authoritative `requireSession()` / `getServerSession()` RBAC (`401`/`403`/`409`) and `Cache-Control: private, no-store` on authenticated write routes.
- Delta-safe `confirmCount` (`onConflictDoNothing().returning()` in Postgres; existence check in local store) kept strictly distinct from `evidenceCount`.
- Fluid responsive layout (`min-w-0 max-w-full`, `break-words [overflow-wrap:anywhere]`, `min-h-12`, Western numerals `0–9`, `lang="hi"` + `leading-[1.5]`).

### Integration Points
- Extend `src/core/domain/public-dto.ts` with non-PII `PublicAiProvenanceSchema` and attach optional `aiProvenance` to `PublicTimelineEventDTOSchema`, plus `viewerState` domain schema (`IssueViewerStateSchema`).
- Extend `src/core/ports/index.ts`, `src/core/adapters/local/index.ts`, and `src/core/adapters/postgres/index.ts` with `getIssueViewerState`, `toggleIssueConfirmation`, and `reopenResolvedIssue`.
- Add `POST /api/issues/[id]/confirm` and `POST /api/issues/[id]/reopen` route handlers.
- Replace `src/app/issues/[id]/page.tsx` preview with the live RSC + `src/components/issues/` client workspace (plus `loading.tsx` / `error.tsx` / `not-found.tsx` polish).

</code_context>

<specifics>
## Specific Ideas

- Ensure the 3 signature Delhi NCR demo stories shine on `/issues/[id]`:
  1. **`dl-rd-001`** (Rajiv Chowk `3 → 1`): EN + HI + Hinglish cards demonstrating side-by-side / toggled `"Original HI/Hinglish"` ↔ `"Normalized EN"`, distinct `evidenceCount` vs `confirmCount`, and `"Why?"` provenance.
  2. **`dl-cp-004-merged`**: Calm mint redirect banner pointing straight to its canonical target.
  3. **`hr-rd-006`**: Reopened fake-closure story highlighting the resolution → reopen accountability trail in orange tokens.
- Add `Cache-Control: private, no-store` on `/api/issues/[id]/confirm` and `/api/issues/[id]/reopen`; keep `GET /api/public/issues/[id]` strictly public & PII-free.

</specifics>

<deferred>
## Deferred Ideas

- Moderator triage queue, Merge/Unmerge/Split UI, AI overrides, and resolution closing-photo Bedrock comparison (Phase 9: `MOD-01`–`MOD-04`).
- Push/email/WhatsApp status-change notifications for confirmed/followed issues (v2 `NOTF-01`).
- Read-only Open311 GeoReport v2 JSON endpoint export (v2 `OPEN-01`).

</deferred>

---

*Phase: 8-Evidence Timeline*
*Context gathered: 2026-12-25*
