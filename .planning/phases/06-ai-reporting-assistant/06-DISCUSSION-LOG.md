# Phase 6: AI Reporting Assistant - Discussion Log

> **Audit trail only.** Do not use as input to planning, research, or execution agents.
> Decisions are captured in CONTEXT.md — this log preserves the alternatives considered.

**Date:** 2026-12-25
**Phase:** 6-AI Reporting Assistant
**Areas discussed:** /report flow & capture UX, Async upload & AI fallback UX, Voice transcript review, Editable pre-fill & "Why?" provenance

---

## /report flow & capture UX

| Option | Description | Selected |
|--------|-------------|----------|
| 3-step guided wizard | Capture (photo/voice/text + pin) → AI Review (editable pre-fill + Why?) → Confirm & Submit (privacy toggle + summary) | ✓ |
| Single progressive scrolling form | All sections stacked vertically with inline Analyze button above editable fields | |
| 2-step split flow | Capture & Pin on step 1, combined AI Review + Submit on step 2 | |

**User's choice:** 3-step guided wizard
**Notes:** Recommended default selected.

---

## Async upload & AI fallback UX

| Option | Description | Selected |
|--------|-------------|----------|
| Dual-mode presigned PUT + async job polling | Direct S3 PUT + Lambda/polling in aws mode; local filesystem upload + instant async job parity in local mode (AI_MODE=local/bedrock, STORAGE_MODE=local/s3 both cleanly wired) | ✓ |
| Always proxy through Next.js API in local mode, S3 PUT only when STORAGE_MODE=s3 | Simpler local path, slight contract divergence | |
| Synchronous inline analyze in both modes | Simpler UX, but risks Amplify 30s timeout for live Transcribe Batch | |

**User's choice:** Dual-mode presigned PUT + async job polling
**Notes:** Recommended default selected. Preserves identical client state machine across local and AWS modes and honors Amplify SSR payload/timeout constraints.

---

## Voice transcript review

| Option | Description | Selected |
|--------|-------------|----------|
| Default Auto (hi-IN + en-IN) with explicit Hindi / English toggle + editable transcript gate before Bedrock extraction (with Re-analyze button) | Allows fixing misheard street names/landmarks before classification | ✓ |
| Default Hindi (hi-IN) since Delhi NCR voice reports often code-switch, with Auto / English switches and editable transcript | | |
| Auto-chain Transcribe → Bedrock immediately, letting user edit transcript later and tap Re-analyze if wrong | | |

**User's choice:** Default Auto (hi-IN + en-IN) with explicit Hindi / English toggle + editable transcript gate before Bedrock extraction (with Re-analyze button)
**Notes:** Recommended default selected. Strictly respects Transcribe Batch constraint omitting PII redaction and custom LM when `IdentifyMultipleLanguages: true`.

---

## Editable pre-fill & "Why?" provenance

| Option | Description | Selected |
|--------|-------------|----------|
| Core fields editable (title, summary, category, severity, agency hint, language) + advisory-only rationale/landmarks/actionability + amber mismatch banner & expandable "Why?" popover | Keeps structured AI rationale intact while letting residents correct core fields | ✓ |
| All fields editable including urgency rationale & landmarks, with compact inline badge only (no expandable popover) | | |
| Minimal review — edit category, severity & description only; show AI normalized EN summary read-only | | |

**User's choice:** Core fields editable (title, summary, category, severity, agency hint, language) + advisory-only rationale/landmarks/actionability + amber mismatch banner & expandable "Why?" popover
**Notes:** Recommended default selected.

---

## Agent's Discretion

- Exact wizard step indicator & responsive mobile layout respecting `01-UI-SPEC.md`.
- Exact Zod schemas and expanded `ReportRepository` / `AiPipelinePort` / `StoragePort` signatures (backward-compatible with Phases 1–5 tests).
- Exact deterministic mock heuristics in `AI_MODE=local` for EN/HI/Hinglish photo/voice/text reports.
- Exact API route paths under `src/app/api/reports/`.

## Deferred Ideas

- Duplicate detection scoring & resident confirmation UI (Phase 7).
- Full `/issues/[id]` Timeline UI with HI↔EN toggle & reopen flow (Phase 8).
- Streaming Transcribe captioning, EXIF GPS check, and offline IndexedDB drafts (v2).
