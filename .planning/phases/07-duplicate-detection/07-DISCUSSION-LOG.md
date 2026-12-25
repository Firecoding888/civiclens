# Phase 7: Duplicate Detection - Discussion Log

> **Audit trail only.** Do not use as input to planning, research, or execution agents.
> Decisions are captured in CONTEXT.md — this log preserves the alternatives considered.

**Date:** 2026-12-25
**Phase:** 7-Duplicate Detection
**Areas discussed:** Category radii & scoring weights, 3-band routing & auto-link behavior, Resident duplicate prompt UX, Embedding adapter & model parity

---

## Category radii & scoring weights

| Option | Description | Selected |
|--------|-------------|----------|
| Category-tuned radii + 0.30/0.45/0.15/0.10 weights + 0.45 floor | pothole 80m, streetlight 60m, water_leakage 100m, drainage 120m, garbage 100m; 0.30 geo / 0.45 vector / 0.15 category / 0.10 temporal; 0.45 borderline mod floor | ✓ |
| Uniform 150m radius + equal 0.25 weights | Simpler uniform radius and weights with 0.40 floor | |
| Strict tight radii (50–75m) + vector-heavy weights | 0.20 geo / 0.60 vector / 0.15 category / 0.05 temporal | |

**User's choice:** Category-tuned radii + 0.30/0.45/0.15/0.10 weights + 0.45 borderline floor
**Notes:** Recommended default selected.

---

## 3-band routing & auto-link behavior

| Option | Description | Selected |
|--------|-------------|----------|
| High >= 0.88 same-cat + tight-radius auto-link (reversible) | Reversible audit event + ai_inferences provenance + undo on success screen; Medium 0.60–0.87 prompts; Low < 0.60 creates new issue & queues >= 0.45 pairs | ✓ |
| High >= 0.88 always auto-links without undo | Auto-links across categories with no resident undo CTA | |
| Advisory-only (never auto-link in v1) | Treat >= 0.60 as resident prompt and rely on Moderator for all links | |

**User's choice:** High >= 0.88 same-cat + tight-radius auto-link (reversible)
**Notes:** Recommended default selected.

---

## Resident duplicate prompt UX

| Option | Description | Selected |
|--------|-------------|----------|
| Inline check on Step 3 of /report before creating issue | Shows top 1–3 candidates (photo/SVG, distance in m, status, match factors & %) with "+1 Confirm & Attach My Evidence" or "Submit as Separate Issue" | ✓ |
| Blocking modal dialog after clicking Submit | Opens modal only after Submit click | |
| Dedicated Step 2.5 wizard screen | Always shown between AI Review and Confirm & Submit even when 0 candidates match | |

**User's choice:** Inline check on Step 3 of /report before creating issue
**Notes:** Recommended default selected.

---

## Embedding adapter & model parity

| Option | Description | Selected |
|--------|-------------|----------|
| Cohere Embed Multilingual v3 primary + Titan v2 fallback + strict model guard | InvokeModelCommand, strict embedding_model equality guard, deterministic local-seeded-v1 1024-dim fallback matching delhi-ncr.ts | ✓ |
| Cohere Multilingual v3 only (no Titan fallback) | Return empty candidate list on model mismatch | |
| Always embed raw original HI/Hinglish text | Skip normalized EN summary | |

**User's choice:** Cohere Embed Multilingual v3 primary + Titan v2 fallback + strict model guard
**Notes:** Recommended default selected.

---

## Agent's Discretion

- Exact API route paths (`/api/reports/duplicates/check`, `/api/reports/[reportId]/unlink`, extended `/api/reports/submit`).
- Exact SQL CTE wording respecting `geographyPoint4326` `{ lng, lat }` ordering.
- Exact labeled EN/HI/Hinglish Delhi NCR evaluation fixture (`tests/ai/duplicate-eval.test.ts`).
- Exact `EN | हिं` microcopy for Step 3 duplicate review UX.

## Deferred Ideas

- Full `/issues/[id]` Timeline UI & reopen flow (Phase 8).
- Moderator Merge/Unmerge/Split dashboard UI (Phase 9).
- Live `ap-south-1` Cohere v3 / Titan v2 throughput & Aurora pgvector HNSW tuning (gated on live AWS credentials).
