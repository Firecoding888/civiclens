---
phase: 09-moderator-dashboard
status: human_needed
score: 4/4 automated requirements verified (live AWS & real-device checks pending)
verified_at: 2026-12-25T14:22:00Z
requirements:
  MOD-01: verified_automated
  MOD-02: verified_automated
  MOD-03: verified_automated
  MOD-04: verified_automated
---

# Phase 9: Moderator Dashboard — Verification Report

**Goal:** Equip community moderators with a role-gated triage workspace (`/moderator`) built in the Resident Dashboard visual language supporting transactional, reversible Merge/Unmerge/Split operations, AI overrides, lifecycle stage updates, and advisory resolution-photo checks.

**Overall Status:** `human_needed` — All automated code, RBAC, domain-contract, API-route, repository-parity, UI-component, static-hygiene, TypeScript, Amplify TypeScript, ESLint, Vitest (`51/51` files, `317/317` tests), and Next.js production build gates **PASSED**. Live `ap-south-1` Bedrock closing-photo verification, live Aurora PostgreSQL transactional execution, and real-device mobile (`360–390px`) visual checks remain manual-only per `09-VALIDATION.md`.

---

## Requirement Verification Matrix (`MOD-01`–`MOD-04`)

| Requirement | Automated Status | Evidence Verified Directly in Codebase |
|-------------|------------------|----------------------------------------|
| **MOD-01** | PASS (manual mobile visual check pending) | `src/app/moderator/page.tsx` (`force-dynamic`) checks `getServerSession()` before any repository access, redirects signed-out visitors to `/sign-in?next=%2Fmoderator`, and renders bilingual `<ModeratorAccessDenied />` inside `<DashboardShell>` (no `session` prop) for non-moderators **without** calling `listTriageQueue()`. `ModeratorDashboardClient.tsx` renders 4 KPIs (`tabular-nums`, Western digits) and 5 tabbed `max-h-[480px] overflow-y-auto` `data-lenis-prevent` queues. Seeded stories (`dl-rh-004 ↔ dl-wl-003`, `hr-rd-006`, `dl-cp-004-merged → dl-cp-002`) verified in `src/core/adapters/local/__tests__/moderation.test.ts` and `ModeratorDashboardClient.test.tsx`. `loading.tsx` and bilingual sanitized `error.tsx` verified. |
| **MOD-02** | PASS (live Aurora PG pending) | All 8 `/api/moderator/*` routes enforce `requireRole(['moderators'])` (`401`/`403`), `Cache-Control: private, no-store`, and `SafeIdSchema` path validation. `postgres/index.ts` locks merge pairs in deterministic UUID sort order via atomic CAS `version` updates, guards Drizzle `inArray(...)` clauses for legacy 5-key `issueMerges[0].snapshotJson` compatibility (verified `dl-cp-002` retains all 5 confirmations on unmerge), prevents emptying source issues on Split (`>= 1` remaining → `400 VALIDATION_ERROR`), returns `409 CONFLICT` on stale versions (triggering bilingual toast + auto-refetch in UI), and performs **zero** deletes on `reports`, `evidence_items`, `canonical_issues`, or `ai_inferences` (only guarded `.delete(issueConfirmations)` for transferred confirmations on unmerge). |
| **MOD-03** | PASS (live Aurora PG pending) | Verify/Reject (`report_verified` / `issue_rejected`, mandatory reason `>= 10` chars), non-destructive AI override (`selectOverrideTargetInference` targets `classify_issue` / `report_intake_extract`, writes ONLY `overrideByUserId` + `overrideNote`, never overwrites `outputJson`/`factorsJson`, emits `ai_overridden`), Open311 `status_notes` (`>= 5` chars) + `resolutionNote` set on `resolved` / cleared on `reopened`, and owner-verified EXIF-stripped closing proof photo (`closingPhotoKey` ownership checked in `action/route.ts`; `closingPhotoInferenceId` validated against target `canonicalIssueId` + `taskType === 'closing_photo_check'` in both `local/index.ts` and `postgres/index.ts`). |
| **MOD-04** | PASS (live Bedrock pending) | Attaching a closing proof photo in `IssueTriageSheet.tsx` triggers `POST /api/moderator/issues/[id]/verify-closing-photo` (enforces `requireRole(['moderators'])`, owner check, `W-04` optional port guards for `getObjectBytes` and `verifyClosingPhoto`, `PHOTO_MAX_BYTES` bound, SHA-256 hash). `bedrock/index.ts` runs `ConverseCommand` strict-tool comparison + SHA-256 recycle check (`mode: 'live_aws'`); `local/ai-pipeline.ts` runs deterministic magic-byte/SHA-256/filename heuristic (`mode: 'demo_fallback'`). Both `local/index.ts` and `postgres/index.ts` skip `inf.taskType === 'closing_photo_check'` during unlinked timeline synthesis. `IssueTriageSheet.tsx` renders non-blocking amber warning banner + `AiProvenancePopover` (`showHumanEdits={false}` on all 3 calls); `canSubmitStage` stays enabled regardless of warning flags or check errors. |

---

## Locked Decision Verification Matrix (`D-01`–`D-11`)

| Decision | Status | Direct Code Evidence |
|----------|--------|----------------------|
| **D-01** | PASS | `ModeratorDashboardClient.tsx`: compact header, 4 KPIs (`moderator-kpi-*`), 5 tabs with `data-lenis-prevent` + `max-h-[480px] overflow-y-auto`, instant filters, seeded stories verified via tests. |
| **D-02** | PASS | `src/app/moderator/page.tsx`: signed-out redirect to `/sign-in?next=%2Fmoderator`, non-moderator bilingual `ModeratorAccessDenied` with zero `listTriageQueue()` call; all 8 `/api/moderator/*` routes call `requireRole(['moderators'])` before body parsing or DB reads with `NO_STORE_HEADERS`. |
| **D-03** | PASS | `MergeIssueDialog.tsx` + `src/app/api/moderator/merges/route.ts` + `postgres/index.ts` (`lockOrder` sorted by UUID, atomic CAS `version`, snapshot persisted, `evidenceCount` distinct from `confirmCount`, paired timeline events, zero evidence deletion). |
| **D-04** | PASS | `UnmergeDialog.tsx` + `merges/[mergeId]/unmerge/route.ts` + `normalizeMergeSnapshot()` legacy 5-key support + guarded `inArray` + `dl-cp-002` keeps 5 confirmations + paired compensating timeline events. |
| **D-05** | PASS | `SplitIssueDialog.tsx` (Radix `Checkbox` list enforcing `selectedCount >= 1 && remainingCount >= 1`) + `issues/[id]/split/route.ts` + server-side `VALIDATION_ERROR` (`400`) + `expectedVersion` (`409`). |
| **D-06** | PASS | Centralized `409 CONFLICT` handler across `ModeratorDashboardClient.tsx`, `IssueTriageSheet.tsx`, `MergeIssueDialog.tsx`, `UnmergeDialog.tsx`, and `SplitIssueDialog.tsx` triggering bilingual warning toast and automatic queue refetch. |
| **D-07** | PASS | Verify/Reject in `IssueTriageSheet.tsx` & `action/route.ts`; mandatory reason on reject, `open311Status = 'closed'`, public `report_verified` / `issue_rejected` events, zero deletion. |
| **D-08** | PASS | `overrideIssueAi()` in `local/index.ts` & `postgres/index.ts` updates ONLY `overrideByUserId` + `overrideNote` on `classify_issue` / `report_intake_extract` (never `outputJson`/`factorsJson`), emits `ai_overridden`. |
| **D-09** | PASS | Stage transitions validated by `canTransitionWorkflowStatus()` & `syncOpen311Status()`; `status_notes` `>= 5` chars; `resolutionNote` separated from `statusNotes`; optional EXIF-stripped photo upload with owner validation. |
| **D-10** | PASS | Auto-triggered `verify-closing-photo` route using `ConverseCommand` strict tool + SHA-256 recycle check (`bedrock/index.ts`) and deterministic local heuristic (`local/ai-pipeline.ts`). |
| **D-11** | PASS | `closing_photo_check` persisted in `ai_inferences`, excluded from unlinked `ai_classified` synthesis in both adapters, non-blocking amber warning banner with `AiProvenancePopover` (`showHumanEdits={false}`), Resolve button remains enabled. |

---

## Hygiene & Anti-Pattern Audit

| Check | Result | Details |
|-------|--------|---------|
| `src/core/domain/moderation.ts` imports | PASS | Only `zod`, `./report-intake`, `./types` (zero `@/`, `server-only`, `next/`, `@aws-sdk/*`). |
| `src/lib/aws/ai-pipeline-core.ts` imports | PASS | Zero `@/`, `server-only`, `next/`, or `node:` imports. |
| `src/components/moderator/`, `src/app/moderator/`, `src/components/ui/checkbox.tsx` anti-patterns | PASS | Zero matches for `font-medium`, `font-bold`, `dangerouslySetInnerHTML`, `@aws-sdk`, `@/lib/env`, or `dark:`. |
| `data-lenis-prevent` coverage | PASS | Present on dialogs, sheet, tabs strip, select portals, split checklist, and bounded queue scroll containers (16 occurrences). |
| `overflow-hidden` on sticky ancestors | PASS | Only 3 occurrences: 2 image frame thumbnails and 1 flex sheet drawer container (none wrap `position: sticky`). |
| `amplify/` untouched across Phase 9 | PASS | `git diff --name-only amplify/` empty AND `git log --name-only 4e51566^..HEAD -- amplify/` empty. |
| `DATA_SOURCE=aws` adapter wiring | PASS | `src/core/adapters/index.ts` binds `createPostgresModerationRepository()` when `modes.dataSource === 'aws'`. |
| Non-destructive DB deletes | PASS | `postgres/index.ts` has only 3 `.delete(issueConfirmations)` calls (guarded); zero deletes on `reports`, `evidence_items`, `canonical_issues`, or `ai_inferences`. |
| `showHumanEdits={false}` in `IssueTriageSheet.tsx` | PASS | Explicitly set on all 3 `AiProvenancePopover` instances (classification, consistent closing-photo, warning closing-photo). |

### Minor Non-Blocking Observation
- In `src/components/moderator/SplitIssueDialog.tsx` and `src/components/moderator/UnmergeDialog.tsx`, non-`409` `!response.ok` error handlers read `payload.error` (the machine code like `VALIDATION_ERROR`) instead of `payload.message` (the sanitized human-readable message returned by API routes). Does not affect security, RBAC, or data integrity; safe to polish in a future UI pass.

---

## Automated Verification Command Outputs

- **`npm run typecheck` (`tsc --noEmit`):** exit `0`
- **`npm run typecheck:amplify` (`tsc --noEmit -p amplify/tsconfig.json`):** exit `0`
- **`npm run lint` (`eslint`):** exit `0` (0 errors, 0 warnings)
- **`npm test` (`vitest run`):** exit `0` — **`51` test files passed (`51`), `317` tests passed (`317`)** in `3.78s`
- **`npm run build` (`next build`, Next.js `16.5.3` Turbopack):** exit `0` — `/moderator` and all 8 `/api/moderator/*` routes compiled as dynamic `ƒ`. (6 pre-existing Turbopack dynamic-fs warnings strictly inside `src/core/adapters/local/upload-store.ts` and `src/lib/auth/cognito-server.ts`; zero new warnings from Phase 9 files.)

---

## `human_verification` (Remaining Manual Checks)

1. **Live `ap-south-1` Bedrock `ConverseCommand` Closing-Photo Check (`MOD-04`):** With `AI_MODE=bedrock` and live AWS credentials, attach a mismatched/blank/recycled closing photo inside the Resolve dialog on `/moderator`; confirm non-blocking amber warning banner, `ai_inferences` row with `taskType = 'closing_photo_check'` and `mode = 'live_aws'`, and ability to proceed to Resolve with a note.
2. **Live Aurora PostgreSQL Transactional Round-Trip (`MOD-02`, `MOD-03`):** With `DATA_SOURCE=aws` against deployed Aurora Serverless v2 in `ap-south-1`, exercise Merge (`dl-rh-004 → dl-wl-003`), Unmerge (`dl-cp-004-merged → dl-cp-002`, confirming `dl-cp-002` retains 5 confirmations), Split (`>= 1` remaining), AI Override (confirming `/issues/[id]` `"Why?"` popover shows `isHumanOverridden: true` + `overrideNote` without leaking `overrideByUserId`), and stale-version `409 CONFLICT` auto-refresh.
3. **Real-Device Mobile (`360–390px`) Visual & Devanagari Audit (`MOD-01`):** Inspect `/moderator` in both `EN` and `हिं` modes on a real mobile viewport; confirm KPI strip, scrollable tabs, side-by-side duplicate cards, dialogs/sheet, Devanagari matra clearance (`leading-[1.5]`), and `>= 48px` hit targets.
