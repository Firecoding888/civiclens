# Phase 8: Evidence Timeline - Discussion Log

> **Audit trail only.** Do not use as input to planning, research, or execution agents.
> Decisions are captured in CONTEXT.md — this log preserves the alternatives considered.

**Date:** 2026-12-25
**Phase:** 8-Evidence Timeline
**Areas discussed:** Timeline layout & filters, Multilingual toggle & "Why?" provenance, Idempotent "+1 Confirm / Follow", Resolution proof & reopen flow

---

## Timeline layout, filters & merged redirect

| Option | Description | Selected |
|--------|-------------|----------|
| Split header + 2-column desktop layout | Summary & metrics sidebar + filtered vertical timeline (stacked on mobile), 4 filter pills with live counts, oldest-first default with newest-first toggle, mint redirect banner on merged issues | ✓ |
| Single-column centered timeline | Centered max-w-3xl with sticky summary bar and newest-first default | |
| Tabbed layout | Separate Evidence, AI Decisions, and Status Log tabs | |

**User's choice:** Split header + 2-column desktop layout
**Notes:** Recommended default selected.

---

## Multilingual toggle & "Why?" provenance

| Option | Description | Selected |
|--------|-------------|----------|
| Per-card HI↔EN toggle + side-by-side on wide cards + expandable "Why?" popover | Exposes modelId, promptVersion, mode, confidence %, factors & human override status (zero PII) | ✓ |
| Single global toggle + inline static badges | No per-card toggle or expandable popover | |
| Stacked languages without toggle | Always show both languages stacked | |

**User's choice:** Per-card HI↔EN toggle + side-by-side on wide cards + expandable "Why?" popover
**Notes:** Recommended default selected.

---

## Idempotent "+1 Confirm / Follow"

| Option | Description | Selected |
|--------|-------------|----------|
| Idempotent toggle with explicit Unfollow + signed-out redirect | Delta-safe confirmCount kept distinct from evidenceCount; signed-out visitors link to `/sign-in?next=...` | ✓ |
| One-way "+1 Confirm / Follow" only | Cannot unconfirm; signed-out button disabled | |
| Anonymous browser-local "+1 Confirm" | No sign-in required | |

**User's choice:** Idempotent toggle with explicit Unfollow + signed-out redirect
**Notes:** Recommended default selected.

---

## Resolution proof & reopen flow

| Option | Description | Selected |
|--------|-------------|----------|
| Authors, confirmers & moderators can reopen | Dialog with required note + optional EXIF-stripped proof photo; sets `reopened` / `open`, adds public timeline event, bumps version | ✓ |
| Only original report author can reopen | Confirmers see read-only card | |
| Any authenticated resident can reopen | No author/confirmer requirement | |

**User's choice:** Authors, confirmers & moderators can reopen
**Notes:** Recommended default selected.

---

## Agent's Discretion

- Exact timeline event type → filter bucket mapping.
- Exact `src/components/issues/` decomposition and bilingual `issueTimeline` dictionary keys.
- Exact route paths (`POST /api/issues/[id]/confirm`, `POST /api/issues/[id]/reopen`).
- Safe local vs seeded photo preview path validation.

## Deferred Ideas

- Moderator triage queue, Merge/Unmerge/Split UI, AI overrides & closing-photo Bedrock check (Phase 9).
- Push/email/WhatsApp notifications (v2 `NOTF-01`).
- Open311 GeoReport v2 API export (v2 `OPEN-01`).
