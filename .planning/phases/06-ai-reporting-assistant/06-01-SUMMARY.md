---
phase: 06-ai-reporting-assistant
plan: 01
subsystem: domain-contracts
tags: [zod-v4, magic-bytes, xml-sanitizer, bedrock-schema, radix-ui, i18n, hexagonal-ports]

# Dependency graph
requires:
  - phase: 01-project-architecture-and-design-system
    provides: OKLCH design tokens, Radix UI conventions, EN/HI dictionary pattern, hexagonal ports
  - phase: 05-civic-intelligence-map
    provides: delhi-ncr-localities.ts gazetteer and advisory agency conventions
provides:
  - Pure TS + Zod v4 .strict() report intake contracts (src/core/domain/report-intake.ts)
  - Magic-byte sniffer for JPEG, PNG, WebP, WebM, MP4/M4A, WAV, MP3 with MIME verification
  - Kind-isolated scoped storage key builders/validators (photo, audio, job) with traversal defense
  - XML-delimiter prompt-injection sanitizer and Bedrock tool schema builder (minus $schema)
  - Radix Switch and Progress UI primitives styled with CivicLens tokens
  - Complete bilingual EN/HI reportWizard dictionary microcopy (Western numerals 0-9)
  - Backward-compatible optional Phase 6 extensions on ReportRepository, AiPipelinePort, and StoragePort
affects:
  - 06-02 (dual-mode AWS/local adapters and ai-pipeline-core)
  - 06-03 (authenticated /api/reports/* route handlers)
  - 06-04 (/report 3-step guided wizard UI)
  - 07 (duplicate-detection seam via SubmitReportResult)

# Tech tracking
tech-stack:
  added: []
  patterns:
    - Relative-import-only domain contracts compatible with amplify/tsconfig.json
    - Zod v4 z.toJSONSchema() with top-level $schema stripped for Bedrock toolSpec
    - Kind-isolated scoped S3/local storage key validation (jobs/*.json rejected for photo/audio)
    - Optional port method expansion preserving Phase 1-5 adapter compatibility

key-files:
  created:
    - src/core/domain/report-intake.ts
    - src/core/domain/__tests__/report-intake.test.ts
    - src/components/ui/switch.tsx
    - src/components/ui/progress.tsx
  modified:
    - src/lib/i18n/dictionaries.ts
    - src/core/ports/index.ts

key-decisions:
  - "Enforced kind isolation in validateScopedStorageKey(key, kind) so evidence/raw/{owner}/jobs/{jobId}.json is rejected when kind is 'photo' or 'audio'."
  - "Kept src/core/domain/report-intake.ts free of @/ aliases and jurisdictions.ts imports so amplify/tsconfig.json compiles cleanly."
  - "Added Phase 6 ReportRepository, AiPipelinePort, and StoragePort methods as optional (?) to preserve Wave 1 compatibility with Phase 1-5 adapters and tests."
  - "Validated MPEG audio frame sync header bits (non-reserved version and layer) alongside ID3 detection to reduce false positives in magic-byte sniffing."

patterns-established:
  - "report-intake.ts serves as single pure source of truth for DTOs, magic-byte validation, key scoping, XML escaping, and Bedrock tool schema generation across Next.js SSR, API routes, and Amplify Lambda."

requirements-completed: [AI-01, AI-04, AI-05]

# Metrics
duration: 3min
completed: 2026-12-25
---

# Phase 6: AI Reporting Assistant — Plan 01 Summary

**Pure Zod v4 `.strict()` report-intake domain contracts with magic-byte sniffing, kind-isolated key scoping, XML prompt-injection defense, Bedrock tool schema builder, Radix `Switch`/`Progress` primitives, bilingual EN/HI `reportWizard` copy, and backward-compatible port extensions.**

## Performance

- **Duration:** ~3 min
- **Started:** 2026-12-25T06:48:28Z
- **Completed:** 2026-12-25T06:51:00Z
- **Tasks:** 3
- **Files modified:** 6 (4 created, 2 modified)

## Accomplishments
- Created pure `src/core/domain/report-intake.ts` with zero `@/`, `server-only`, `node:fs`, or `@aws-sdk/*` imports, verified with 13 passing unit tests.
- Enforced strict kind isolation in `validateScopedStorageKey(key, kind)` so `jobs/*.json` keys are only accepted for `kind === 'job'` and rejected for `'photo'` and `'audio'`.
- Added Radix `src/components/ui/switch.tsx` and `src/components/ui/progress.tsx` styled to CivicLens OKLCH tokens with `motion-reduce:transition-none`.
- Extended `src/lib/i18n/dictionaries.ts` with complete EN and HI `reportWizard` microcopy preserving Western numerals (`0–9`) and Latin `CivicLens` branding.
- Extended `ReportRepository`, `AiPipelinePort`, and `StoragePort` in `src/core/ports/index.ts` with optional (`?`) Phase 6 methods while keeping all Phase 1–5 signatures intact.

## Task Commits

1. **Task 1: Create pure domain intake contracts, magic-byte sniffer, key scoping, XML sanitizer, and unit tests** - `82f6a85` (feat)
2. **Task 2: Add Radix switch.tsx and progress.tsx primitives and extend EN/HI reportWizard dictionaries** - `c9e997d` (feat)
3. **Task 3: Expand hexagonal ports backward-compatibly for Phase 6** - `f40830a` (feat)

## Files Created/Modified
- `src/core/domain/report-intake.ts` - Pure TS + Zod v4 `.strict()` schemas, constants, MIME/magic-byte helpers, kind-isolated storage key guards, XML prompt sanitizer, `buildBedrockToolJsonSchema()`, and `inferWardAndJurisdiction()`
- `src/core/domain/__tests__/report-intake.test.ts` - 13 unit tests covering schemas, `$schema` strip, magic bytes, kind isolation, path traversal, XML breakout defense, Delhi NCR bounds, and ward inference
- `src/components/ui/switch.tsx` - Radix `Switch` primitive styled with CivicLens tokens
- `src/components/ui/progress.tsx` - Radix `Progress` primitive styled with CivicLens tokens
- `src/lib/i18n/dictionaries.ts` - Added `reportWizard` bilingual EN/HI dictionary section
- `src/core/ports/index.ts` - Backward-compatible optional Phase 6 extensions on `ReportRepository`, `AiPipelinePort`, and `StoragePort`

## Verification Output
- `grep -nE "from ['\"]@/|server-only|node:fs|@aws-sdk/|jurisdictions" src/core/domain/report-intake.ts` → `CLEAN: zero forbidden imports`
- `npx vitest run src/core/domain/__tests__/report-intake.test.ts` → `1 passed (1), 13 passed (13)`
- `npm run typecheck` (`tsc --noEmit`) → exit 0, zero errors
- `npm run typecheck:amplify` (`tsc --noEmit -p amplify/tsconfig.json`) → exit 0, zero errors
- `npm run lint` (`eslint`) → exit 0, zero errors
- `npm test` (`vitest run`) → `32 passed (32), 169 passed (169)`

## Decisions Made
- Mapped `inferWardAndJurisdiction()` directly over `DELHI_NCR_LOCALITIES` with a local `LOCALITY_JURISDICTION_MAP` rather than importing `jurisdictions.ts` (which uses `@/core/domain/types`) to preserve Amplify Lambda tsconfig purity.
- Enforced strict kind isolation in `validateScopedStorageKey` (`photo`, `audio`, `job`) so `evidence/raw/{owner}/jobs/{jobId}.json` is never accepted as a photo or audio key.
- Added `extensionForMime` handling for `audio/m4a` and `audio/x-m4a` and treated `audio/m4a` as matching ISO BMFF `ftyp` magic bytes.

## Deviations from Plan

None - plan executed exactly as written (incorporating all 3 checker warnings cleanly).

## Issues Encountered

None.

## Next Phase Readiness
- Ready for Phase 6 Plan 02 (`src/lib/aws/ai-pipeline-core.ts`, dual-mode S3/Bedrock/local/Postgres adapters, `amplify/functions/ai-pipeline/handler.ts`).
- No blockers.

## Self-Check: PASSED

- All 6 target files exist and match plan specifications.
- All 3 atomic task commits (`82f6a85`, `c9e997d`, `f40830a`) succeeded on `main`.
- `typecheck`, `typecheck:amplify`, `lint`, and full `vitest` suite (32 files, 169 tests) passed.

---
*Phase: 06-ai-reporting-assistant*
*Completed: 2026-12-25*
