---
phase: 08-evidence-timeline
status: human_needed
score: 4/4 requirements verified (automated); 2 manual/cloud checks pending
verified_at: 2026-12-25T10:17:00Z
requirements:
  TIME-01: verified
  TIME-02: verified
  TIME-03: verified
  TIME-04: verified
decisions:
  D-01: verified
  D-02: verified
  D-03: verified
  D-04: verified
  D-05: verified
  D-06: verified
  D-07: verified
  D-08: verified
human_verification:
  - id: HV-08-01
    requirement: TIME-01, TIME-02
    item: "Real-device / browser visual audit at 360-390px mobile and desktop (EN & HI) for /issues/dl-rd-001, /issues/dl-cp-004-merged, and /issues/hr-rd-006"
    check: "Confirm zero horizontal overflow, unclipped Devanagari matras (lang=\"hi\" + leading-[1.5]), >= 48px touch hit targets, smooth sticky summary rail (overflow-x: clip), wheel inertia + data-lenis-prevent on AiProvenancePopover and ReopenIssueDialog, and prefers-reduced-motion behavior."
  - id: HV-08-02
    requirement: TIME-03, TIME-04
    item: "End-to-end Aurora PostgreSQL Serverless v2 verification (DATA_SOURCE=aws in ap-south-1)"
    check: "Verify transactional confirm/unfollow (UNIQUE(user_id, canonical_issue_id) onConflictDoNothing), brand-new Cognito actor user_profiles upsert in toggleIssueConfirmation and reopenResolvedIssue, optimistic-lock version bump on reopen with optional EXIF-stripped proof photo stored strictly in s3Key, and PII-free GET /api/public/issues/[id]."
---

# Phase 8: Evidence Timeline — Verification Report

**Phase Goal:** Deliver the unified public/authenticated Evidence-to-Accountability Timeline (`/issues/[id]`) with chronological event filtering, multilingual Original HI↔EN views, non-PII `"Why?"` AI provenance popovers, idempotent community confirmations, resolution proof, and RBAC-gated resident reopening (`TIME-01`–`TIME-04`).

**Status:** `human_needed` — All automated domain, adapter, route, component, static hygiene, TypeScript, ESLint, unit/integration test, and Next.js production build gates passed with zero defects. Two items remain for live cloud (`DATA_SOURCE=aws`) and real-device browser verification per `08-VALIDATION.md`.

---

## Requirement Verification Matrix (`TIME-01`–`TIME-04`)

| Requirement | Status | Key Evidence Verified in Codebase |
|-------------|--------|-----------------------------------|
| **TIME-01** Unified chronological timeline, 4 live-count filter pills, oldest/newest sort, merged redirect banner, reopened highlight | **PASS** | `src/app/issues/[id]/page.tsx` (`force-dynamic`, `SafeIdSchema`, `ports.issues.getPublicIssueById()` — never `getIssueById()`), `src/components/issues/IssueTimelineClient.tsx` (`lg:grid-cols-12`, `overflow-x-clip`, sticky rail + 8-col timeline, mint redirect banner on `workflowStatus === 'merged' && mergedIntoIssueId`), `src/components/issues/TimelineFilterBar.tsx` (`All`/`Evidence`/`AI Decisions`/`Accountability Actions` with live counts + `Oldest`/`Newest` toggle), `src/components/issues/IssueSummaryRail.tsx` (`/map?focus=${encodeURIComponent(issue.id)}`, `JURISDICTION_SLA_MAP` routing hint), `src/app/map/page.tsx` + `src/components/map/MapWorkspaceClient.tsx` (`SafeIdSchema`-validated `focusIssueId`), `classifyTimelineBucket()` 100% bucket coverage (`src/core/domain/issue-timeline.ts`), `isReopenedTimelineEvent()` (`eventType === 'issue_reopened' || statusTo === 'reopened'`). |
| **TIME-02** Per-card multilingual HI/Hinglish ↔ EN toggle + side-by-side comparison & non-PII `"Why?"` AI provenance popover | **PASS** | `src/components/issues/TimelineEventCard.tsx` (mobile `min-h-12` `"Original HI/Hinglish"` / `"Normalized EN"` toggle + desktop `hidden md:grid md:grid-cols-2`, Devanagari `lang="hi"` + `leading-[1.5]`), `src/core/domain/issue-timeline.ts` (`PublicAiProvenanceSchema.strict()` rejecting `overrideByUserId`, `email`, `userId`, `actorUserId`, `reporterId`, `s3Key`, `outputJson`; `toPublicAiProvenance()` computing `isHumanOverridden` without leaking actor IDs), `src/components/report/AiProvenancePopover.tsx` (`data-lenis-prevent`, `min-h-12`, optional `showHumanEdits` & `overrideInfo`, plain React text nodes). |
| **TIME-03** Authenticated idempotent `"+1 Confirm / Follow"` keeping `evidenceCount` distinct from `confirmCount` | **PASS** | `src/app/api/issues/[id]/confirm/route.ts` (`requireSession()` `401`, `SafeIdSchema` `400`, `Cache-Control: private, no-store` on all responses), `src/core/adapters/postgres/index.ts` (`onConflictDoNothing({ target: [issueConfirmations.userId, issueConfirmations.canonicalIssueId] }).returning()` + `userProfiles` upsert), `src/core/adapters/local/index.ts` (existence check, delta-safe `confirmCount` leaving `evidenceCount` untouched), `src/components/issues/ConfirmFollowButton.tsx` (signed-out link to `/sign-in?next=%2Fissues%2F...`, disabled notice on merged shadow issues, toggle/unfollow UI), `src/app/api/public/issues/[id]/route.ts` + `src/app/api/public/__tests__/public-issues.test.ts` (strictly PII-free, zero `viewerState` or `overrideByUserId`). |
| **TIME-04** Resolution proof panel & RBAC-gated `"Not Actually Fixed — Reopen"` flow with optional EXIF-stripped proof photo | **PASS** | `src/components/issues/ResolutionProofCard.tsx` (mint proof panel on `resolved` issues, `isSafePublicAssetPath()` mirroring `PublicAssetPathSchema` 1:1, safe `"Photo evidence attached"` badge when private photo attached), `src/components/issues/ReopenIssueDialog.tsx` (Radix Dialog with `data-lenis-prevent`, `10..1000` char validation, `compressAndStripExif()`, `URL.createObjectURL` revoked on cleanup, `{ uploadUrl, storageKey }` presign PUT upload), `src/app/api/issues/[id]/reopen/route.ts` (`401`, `SafeIdSchema` `400`, `validateScopedStorageKey(photoKey, 'photo')` `400`, owner match `403`, `Cache-Control: private, no-store`), `src/core/adapters/postgres/index.ts` & `local/index.ts` (author/confirmer/moderator `403`, `workflowStatus === 'resolved'` + `expectedVersion` `409` conditional `UPDATE`, Postgres `userProfiles` upsert on lines 1563–1586, photo stored strictly in `s3Key` with `publicAssetPath: null`, public `issue_reopened` timeline append, `recomputeMetricsFromRows()`). |

---

## Locked Decision Matrix (`D-01`–`D-08`)

| Decision | Summary | Status | Verified Location |
|----------|---------|--------|-------------------|
| **D-01** | Split header + 2-col desktop layout (`lg:grid-cols-12`, `overflow-x: clip`), sticky 4-col rail, 8-col timeline with 4 live-count filter pills, oldest/newest sort, `/map?focus=` | **PASS** | `src/components/issues/IssueTimelineClient.tsx`, `IssueSummaryRail.tsx`, `TimelineFilterBar.tsx`, `src/app/map/page.tsx` |
| **D-02** | Calm mint redirect banner on merged shadow issues (`dl-cp-004-merged` → `/issues/dl-cp-002`) preserving read-only history | **PASS** | `src/app/issues/[id]/page.tsx` (`getPublicIssueById()`), `IssueTimelineClient.tsx`, `local/__tests__/issue-timeline.test.ts`, `IssueTimelineClient.test.tsx` |
| **D-03** | Orange highlight tokens on reopened accountability event (`hr-rd-006`) | **PASS** | `src/core/domain/issue-timeline.ts` (`isReopenedTimelineEvent`), `TimelineEventCard.tsx`, `IssueTimelineClient.test.tsx` |
| **D-04** | Per-card `"Original HI/Hinglish"` ↔ `"Normalized EN"` toggle + `md:grid-cols-2` side-by-side when texts differ, `lang="hi"` + `leading-[1.5]` | **PASS** | `src/components/issues/TimelineEventCard.tsx`, `IssueTimelineClient.test.tsx` |
| **D-05** | Non-PII `PublicAiProvenanceSchema` + reused `AiProvenancePopover` (`data-lenis-prevent`, `min-h-12`, zero `dangerouslySetInnerHTML`) | **PASS** | `src/core/domain/issue-timeline.ts`, `src/core/domain/public-dto.ts`, `src/components/report/AiProvenancePopover.tsx` |
| **D-06** | Idempotent delta-safe `POST /api/issues/[id]/confirm` (`UNIQUE(user_id, canonical_issue_id)`, `dl-rd-001` `8→9→9→8` / `8→7→8`, `evidenceCount` untouched), signed-out `/sign-in?next=%2Fissues%2F...`, server-side `viewerState` only | **PASS** | `src/app/api/issues/[id]/confirm/route.ts`, `ConfirmFollowButton.tsx`, `src/app/issues/[id]/page.tsx`, `issue-action-routes.test.ts` |
| **D-07** | Resolution Proof card on `resolved` issues with safe `isSafePublicAssetPath()` image guard and no raw S3 keys | **PASS** | `src/components/issues/ResolutionProofCard.tsx`, `IssueTimelineClient.tsx` (`resolvedMeta` derived from latest `statusTo === 'resolved'` public event) |
| **D-08** | `"Not Actually Fixed — Reopen"` modal + `POST /api/issues/[id]/reopen` (`401`/`403`/`409`, `compressAndStripExif`, presign PUT `{ uploadUrl, storageKey }`, private `s3Key` + `publicAssetPath: null`, `user_profiles` upsert) | **PASS** | `src/components/issues/ReopenIssueDialog.tsx`, `src/app/api/issues/[id]/reopen/route.ts`, `postgres/index.ts`, `local/index.ts` |

---

## Hygiene & Security Checks

| Check | Result |
|-------|--------|
| `dangerouslySetInnerHTML`, `font-medium`, `font-bold`, `getIssueById(`, `@aws-sdk/`, `@/lib/env`, `NEXT_PUBLIC_` secrets in `src/components/issues/`, `src/app/issues/`, `src/components/report/AiProvenancePopover.tsx` | **CLEAN** (0 matches) |
| `font-medium` / `font-bold` in `src/components/ui/` | **CLEAN** (0 matches) |
| `src/middleware.ts` absent (`proxy.ts` convention) & `.eslintrc.*` absent (flat config) | **CLEAN** |
| `viewerState`, `overrideByUserId`, `actorUserId`, `reporterId`, `s3Key`, `outputJson` in `src/app/api/public/issues/` and `src/core/domain/public-dto.ts` | **CLEAN** (0 matches) |
| `s3Key` in client components (`src/components/issues/`, `src/app/issues/`) | **CLEAN** (only negative assertion in `IssueTimelineClient.test.tsx:512`) |
| `overflow-hidden` on sticky ancestors in `src/components/issues/`, `src/app/issues/` | **CLEAN** (only on image frames inside `ResolutionProofCard.tsx:100` and `TimelineEventCard.tsx:329`; layout uses `overflow-x-clip`) |
| `max(1.5` anti-pattern in `src/components/issues/`, `src/app/issues/` | **CLEAN** (0 matches) |
| `isSafePublicAssetPath()` parity with `PublicAssetPathSchema` | **VERIFIED** (exact 1:1 rule match) |
| `import 'server-only'` on `src/core/adapters/postgres/index.ts` | **VERIFIED** (line 1) |
| `user_profiles` upsert in Postgres `reopenResolvedIssue` & `toggleIssueConfirmation` | **VERIFIED** (`postgres/index.ts:1227-1242`, `1563-1586`) |

*Note (non-blocking observation):* `src/core/adapters/local/index.ts` omits `import 'server-only'` consistent with repository convention so Vitest runs it directly without stubbing `server-only`.

---

## Independent Verification Commands

| Command | Result |
|---------|--------|
| `npm run typecheck && npm run typecheck:amplify && npm run lint` | **PASS** (exit 0, 0 errors, 0 warnings) |
| `npm test` | **PASS** (46/46 test files, 285/285 tests passed in 3.49s) |
| `npm run build` | **PASS** (Next.js 16.5.3 Turbopack; `/issues/[id]`, `/api/issues/[id]/confirm`, `/api/issues/[id]/reopen`, `/map` built as dynamic `ƒ` routes; 6 pre-existing dynamic `fs` trace warnings in `upload-store.ts` / `cognito-server.ts`) |

### Key Phase 8 Test Files Verified
- `src/core/domain/__tests__/issue-timeline.test.ts` — 9 tests (bucket coverage, reopen detection, provenance normalization, PII rejection, equal-timestamp tie-break, reopen note validation)
- `src/core/domain/__tests__/public-dto.test.ts` — 6 tests (`version` default, `aiProvenance`, `.strict()` PII rejection incl. `overrideByUserId`, external URL rejection)
- `src/core/adapters/local/__tests__/issue-timeline.test.ts` — 5 tests (`dl-rd-001` hydration & `8→9→9→8`/`8→7→8`, `dl-cp-004-merged`, `hr-rd-006`, `dl-sl-004` / `dl-ln-004` RBAC, optimistic lock, private `s3Key`)
- `src/app/api/issues/__tests__/issue-action-routes.test.ts` — 9 tests (`401`/`400`/`403`/`404`/`409`/`200`, `Cache-Control: private, no-store`, idempotency, owner-scoped `photoKey`, zero `s3Key` leak)
- `src/app/api/public/__tests__/public-issues.test.ts` — 3 tests (zero PII, zero `viewerState`/`overrideByUserId`, safe `aiProvenance` on `dl-rd-001`)
- `src/components/issues/__tests__/IssueTimelineClient.test.tsx` — 8 tests (`dl-rd-001`, `dl-cp-004-merged`, `hr-rd-006`, `dl-sl-004`, private photo badge privacy, Hindi Western numerals)

---

## Remaining Human / Cloud Checks (`human_needed`)

1. **HV-08-01 (`TIME-01`, `TIME-02`) — Mobile & Desktop Browser Visual Audit:** Render `/issues/dl-rd-001`, `/issues/dl-cp-004-merged`, and `/issues/hr-rd-006` at `360–390px` and desktop in both `EN` and `हिं` modes; inspect Devanagari matra clearance, zero horizontal overflow, `>= 48px` tap targets, wheel inertia & `data-lenis-prevent` scrolling inside `AiProvenancePopover` / `ReopenIssueDialog`, and `prefers-reduced-motion`.
2. **HV-08-02 (`TIME-03`, `TIME-04`) — Live Aurora PostgreSQL Verification:** Against deployed Aurora Serverless v2 (`DATA_SOURCE=aws`, `ap-south-1`), confirm idempotent confirm/unfollow (`UNIQUE(user_id, canonical_issue_id)`), brand-new Cognito actor `user_profiles` upsert, optimistic-locked reopen with optional proof photo (`s3Key` private, `publicAssetPath: null`), and non-PII `GET /api/public/issues/[id]`.

---

*Verified: 2026-12-25*
