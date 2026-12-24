---
phase: 4
slug: resident-dashboard
status: draft
nyquist_compliant: true
wave_0_complete: false
created: 2026-12-24
---

# Phase 4 — Validation Strategy

> Per-phase validation contract for feedback sampling during execution.

---

## Test Infrastructure

| Property | Value |
|----------|-------|
| **Framework** | Vitest `5.1.2` + jsdom / `// @vitest-environment node` + `@testing-library/react@16.3.3` |
| **Config file** | `vitest.config.ts` (existing) |
| **Quick run command** | `npx vitest run <test-file>` |
| **Full suite command** | `npm run typecheck && npm run typecheck:amplify && npm run lint && npm test && npm run build` |
| **Estimated runtime** | ~20–30 seconds |

---

## Per-Task Verification Map

| Req ID | Behavior | Test Type | Automated Command | File Exists | Status |
|--------|----------|-----------|-------------------|-------------|--------|
| RES-01 | Authenticated `/dashboard` renders shared `DashboardShell` + `01-UI-SPEC.md` design system with IST (`Asia/Kolkata`) timestamps | unit (node + jsdom) | `npx vitest run src/lib/__tests__/format-ist.test.ts src/components/dashboard/__tests__/ResidentDashboardClient.test.tsx` | ❌ Wave 0 | ⬜ pending |
| RES-02 | Live summary KPIs (`submitted`, `linkedConfirmed`, `inProgress`, `resolved`) + quiet civic impact metrics computed strictly from repository data | unit (node) | `npx vitest run src/core/domain/__tests__/resident-dashboard.test.ts src/app/api/resident/__tests__/dashboard-route.test.ts` | ❌ Wave 0 | ⬜ pending |
| RES-03 | `My Reports` & `Followed / Confirmed Issues` search, category/status/jurisdiction filters, sorting, reset filters, empty states, and `data-lenis-prevent` bounded scroll containers | unit (jsdom) | `npx vitest run src/components/dashboard/__tests__/ResidentDashboardClient.test.tsx` | ❌ Wave 0 | ⬜ pending |
| RES-04 | Recent evidence activity feed, quick `"Report Issue"` CTA → `/report`, canonical timeline links → `/issues/[id]`, plus `401` API auth enforcement | unit (node + jsdom) | `npx vitest run src/app/api/resident/__tests__/dashboard-route.test.ts src/components/dashboard/__tests__/ResidentDashboardClient.test.tsx` | ❌ Wave 0 | ⬜ pending |

---

## Manual-Only Verifications

| Behavior | Requirement | Why Manual | Test Instructions |
|----------|-------------|------------|-------------------|
| Visual layout, Hindi matra spacing, and nested native scroll inside `My Reports` / `Activity` panels | RES-01, RES-03 | Live browser rendering & wheel behavior | Sign in as `Resident` demo persona on `/sign-in`, verify `/dashboard` KPI cards, mint strip, table scrolling (`data-lenis-prevent`), and `EN \| हिं` toggle |

---

## Validation Sign-Off

- [x] All tasks have `<automated>` verify or Wave 0 dependencies
- [x] Sampling continuity: no 3 consecutive tasks without automated verify
- [x] No watch-mode flags
- [x] Feedback latency < 30s
- [x] `nyquist_compliant: true` set in frontmatter

**Approval:** approved 2026-12-24
