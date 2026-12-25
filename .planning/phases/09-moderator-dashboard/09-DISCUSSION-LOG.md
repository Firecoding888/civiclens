# Phase 9: Moderator Dashboard - Discussion Log

> **Audit trail only.** Do not use as input to planning, research, or execution agents.
> Decisions are captured in CONTEXT.md — this log preserves the alternatives considered.

**Date:** 2026-12-25
**Phase:** 9-Moderator Dashboard
**Areas discussed:** Triage workspace & role gating, Merge/Unmerge/Split semantics, Verify/Reject & AI overrides & stage transitions, Advisory closing-photo verification

---

## Triage workspace & role gating

| Option | Description | Selected |
|--------|-------------|----------|
| Mirror /dashboard layout + 5 tabbed queues + strict moderator-only | 4-col KPI row + Needs Verification / Duplicate Review / Reopened / High Severity / Merged History; 403 on APIs & clean Forbidden state on /moderator | ✓ |
| Read-only analyst view of /moderator | Analysts can view queues, mutations moderator-only | |
| Single unified table with filter pills | No dedicated tabs | |

**User's choice:** Mirror /dashboard layout + 5 tabbed queues + strict moderator-only
**Notes:** Recommended default selected.

---

## Merge, Unmerge & Split semantics

| Option | Description | Selected |
|--------|-------------|----------|
| Mandatory reason + confirmation modal + snapshotJson + optimistic lock + multi-select Split | Full pre-mutation snapshot, 409 toast + auto-refresh, zero evidence deletion | ✓ |
| One-click Merge/Unmerge without reason prompt | Split moves most recent evidence only | |
| Two-moderator approval required | Adds multi-actor workflow overhead | |

**User's choice:** Mandatory reason + confirmation modal + snapshotJson + optimistic lock + multi-select Split
**Notes:** Recommended default selected.

---

## Verify/Reject, AI overrides & stage transitions

| Option | Description | Selected |
|--------|-------------|----------|
| Mandatory reject reason + non-destructive AI override + Open311 status_notes | Preserves original ai_inferences.outputJson, logs overrideByUserId + overrideNote | ✓ |
| Free-form status change without status_notes | No AI override reason required | |
| Overwrite original ai_inferences.outputJson | Loses original AI provenance | |

**User's choice:** Mandatory reject reason + non-destructive AI override + Open311 status_notes
**Notes:** Recommended default selected.

---

## Advisory closing-photo Bedrock check

| Option | Description | Selected |
|--------|-------------|----------|
| Auto-run on photo attach + non-blocking amber warning + "Why?" popover | Bedrock ConverseCommand in live mode, deterministic local heuristic in mock mode; moderator can always resolve | ✓ |
| Manual "Verify Photo" button only | Doesn't auto-run on attach | |
| Auto-block closure on AI flag | Violates human-in-the-loop principle | |

**User's choice:** Auto-run on photo attach + non-blocking amber warning + "Why?" popover
**Notes:** Recommended default selected.

---

## Agent's Discretion

- Exact `/api/moderator/*` route paths and `src/components/moderator/*` breakdown.
- Exact `EN | हिं` `moderator` dictionary keys.
- Exact Zod v4 `.strict()` schemas in `src/core/domain/moderation.ts`.
- Reuse Phase 2 IAM verbatim (zero changes to `amplify/backend.ts` or `resource.ts`).

## Deferred Ideas

- Playwright E2E & parity CI suite (Phase 10).
- Production Amplify Hosting deploy & submission package (Phase 10).
- Two-moderator approval workflow (post-hackathon).
