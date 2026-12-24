# Phase 4: Resident Dashboard - Discussion Log

> **Audit trail only.** Do not use as input to planning, research, or execution agents.

**Date:** 2026-12-24
**Phase:** 4-Resident Dashboard
**Mode:** Recommended defaults applied directly per user's Phase 3 instruction (*"if you think it's recommended just go, only ask multi select"*).

---

## Summary of Defaults Locked
- **D-01 / D-02:** Reuse `DashboardShell` + `01-UI-SPEC.md` verbatim; welcome row + 4 KPI cards (`Submitted`, `Linked/Confirmed`, `In Progress`, `Resolved`) + quiet mint Civic Impact strip + 8/4 split (`My Reports` | `Followed / Confirmed Issues` bounded `data-lenis-prevent` tables + `Recent Evidence Activity Feed`).
- **D-03 / D-04 / D-05:** Live repository-backed `getResidentDashboardData(userId)` across `local` and `postgres` adapters; deterministic IST (`Asia/Kolkata`) timestamps with Western numerals; authoritative server-side `AuthzGuard` / `getServerSession()`.
- **D-06 / D-07 / D-08:** Instant search/filter/sort + `"Reset Filters"`; intentional `loading.tsx`, `error.tsx`, and empty states; full bilingual `EN | हिं` parity preserving authentic EN/HI/Hinglish titles.

## Deferred Ideas
None.
