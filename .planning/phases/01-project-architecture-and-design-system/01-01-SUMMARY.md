---
phase: 01-project-architecture-and-design-system
plan: 01
subsystem: infra
tags: [nextjs-16, react-19, typescript-5, tailwind-v4, oklch, shadcn-radix, vitest, eslint-9]

requires: []
provides:
  - "Next.js 16.5.3 + React 19.3.1 + TypeScript 5.9.3 + Tailwind CSS 4.3.5 workspace config"
  - "ESLint 9.39.5 flat config (eslint.config.mjs) with core-web-vitals and typescript"
  - "Wave 0 Vitest 5.1.2 jsdom harness with @ alias, server-only stub, matchMedia and ResizeObserver shims"
  - "16 official shadcn@4.24.1 Radix primitives in src/components/ui/ with data-lenis-prevent on scrollable portals"
  - "CivicLens light-only OKLCH design tokens, Devanagari matra line-height protection, and overflow-x: clip sticky-safety rules in src/app/globals.css"
affects:
  - 01-02
  - 01-03
  - 01-04

tech-stack:
  added:
    - "next@16.5.3"
    - "react@19.3.1"
    - "react-dom@19.3.1"
    - "radix-ui@1.9.1"
    - "class-variance-authority@0.7.1"
    - "clsx@2.1.1"
    - "tailwind-merge@3.7.3"
    - "cn@0.5.2 (added by shadcn@4.24.1 init)"
    - "lucide-react@1.96.0"
    - "sonner@2.0.8"
    - "zod@4.6.7"
    - "server-only@0.0.1"
    - "typescript@5.9.3"
    - "@types/node@22.20.8"
    - "@types/react@19.3.4"
    - "@types/react-dom@19.3.0"
    - "tailwindcss@4.3.5"
    - "@tailwindcss/postcss@4.3.5"
    - "tw-animate-css@1.5.0"
    - "shadcn@4.24.1"
    - "eslint@9.39.5"
    - "eslint-config-next@16.5.3"
    - "vitest@5.1.2"
    - "@vitejs/plugin-react@6.4.0"
    - "vite@8.4.6"
    - "@testing-library/react@16.3.3"
    - "@testing-library/jest-dom@8.0.0"
    - "jsdom@31.3.0"
  patterns:
    - "Light-only OKLCH CSS-first Tailwind v4 @theme inline token system (no .dark overrides)"
    - "Strict 2-weight typography scale (font-normal 400 / font-semibold 600) across shadcn primitives"
    - "Generous D-07 radius scale (--radius: 0.75rem / rounded-xl 12px, rounded-2xl 16px, rounded-full pills)"
    - "Explicit data-lenis-prevent on all scrollable Radix portal content components"
    - "Devanagari matra protection via line-height: 1.5 on html[lang='hi'] headings and [lang='hi']:not(html)"

key-files:
  created:
    - next.config.ts
    - tsconfig.json
    - postcss.config.mjs
    - eslint.config.mjs
    - .gitignore
    - .env.example
    - vitest.config.ts
    - vitest.setup.ts
    - components.json
    - src/lib/utils.ts
    - src/app/globals.css
    - src/components/ui/button.tsx
    - src/components/ui/badge.tsx
    - src/components/ui/card.tsx
    - src/components/ui/input.tsx
    - src/components/ui/textarea.tsx
    - src/components/ui/select.tsx
    - src/components/ui/dialog.tsx
    - src/components/ui/sheet.tsx
    - src/components/ui/popover.tsx
    - src/components/ui/tooltip.tsx
    - src/components/ui/tabs.tsx
    - src/components/ui/separator.tsx
    - src/components/ui/table.tsx
    - src/components/ui/skeleton.tsx
    - src/components/ui/dropdown-menu.tsx
    - src/components/ui/sonner.tsx
  modified:
    - package.json
    - package-lock.json

key-decisions:
  - "Pinned eslint@9.39.5, typescript@5.9.3, and @types/node@22.20.8 while preserving pre-installed gsap@3.15.1, @gsap/react@2.1.2, and lenis@1.3.32 with zero --legacy-peer-deps."
  - "Initialized shadcn@4.24.1 non-interactively with --base radix --preset nova --yes (CLI v4 prompts for preset without --preset)."
  - "Removed auto-installed next-themes dependency added by shadcn sonner template and hardcoded theme='light' on Sonner Toaster to enforce D-08 light-only v1."
  - "Normalized --radius-xl to 0.75rem (12px) and --radius-2xl to 1rem (16px) in @theme inline to match D-07 exact radius contract."

patterns-established:
  - "server-only aliased to node_modules/server-only/empty.js in vitest.config.ts so Wave 2 adapter factory tests run cleanly."
  - "All Radix overlay portals carry data-lenis-prevent in shared src/components/ui/ primitives."

requirements-completed:
  - FND-01
  - FND-03

duration: 3min
completed: 2026-12-24
---

# Phase 01 Plan 01: Foundation Scaffold & Design System Tokens Summary

**Next.js 16.5.3 + Tailwind v4 light-only OKLCH design tokens, 16 Radix-base shadcn@4.24.1 primitives patched with `data-lenis-prevent`, and Wave 0 Vitest 5.1.2 harness**

## Performance

- **Duration:** ~3 min
- **Started:** 2026-12-24T08:02:47Z
- **Completed:** 2026-12-24T08:05:41Z
- **Tasks:** 2
- **Files modified:** 29

## Accomplishments
- Installed pinned Phase 1 runtime and dev dependencies (`next@16.5.3`, `react@19.3.1`, `typescript@5.9.3`, `@types/node@22.20.8`, `eslint@9.39.5`, `tailwindcss@4.3.5`, `shadcn@4.24.1`, `vitest@5.1.2`, etc.) cleanly with zero `ERESOLVE` errors, zero vulnerabilities, and zero `--legacy-peer-deps`, preserving pre-installed `gsap`, `@gsap/react`, and `lenis`.
- Scaffolded Next.js 16 config (`next.config.ts`, `tsconfig.json`, `postcss.config.mjs`, `eslint.config.mjs`), `.gitignore`, `.env.example` (non-secret local/mock adapter flags only), and Wave 0 Vitest config (`vitest.config.ts` with `server-only` alias to `node_modules/server-only/empty.js` and `vitest.setup.ts` with `matchMedia` / `ResizeObserver` shims).
- Initialized `shadcn@4.24.1` with `--base radix` (`style: "radix-nova"`), added all 16 official primitives under `src/components/ui/`, attached `data-lenis-prevent` to all 5 scrollable overlay portals (`dialog`, `sheet`, `select`, `popover`, `dropdown-menu`), aligned corner radii to `D-07`, normalized typography weights to `400`/`600`, removed `next-themes`, and wrote CivicLens light-only OKLCH tokens + Devanagari matra protection + `overflow-x: clip` into `src/app/globals.css`.

## Task Commits

Each task was committed atomically:

1. **Task 1: Install pinned Phase 1 deps and scaffold core Next.js 16 + Vitest Wave 0 config** - `1757cf1` (`feat`)
2. **Task 2: Initialize shadcn/ui CLI v4 (--base radix), add 16 primitives with data-lenis-prevent, and write CivicLens OKLCH globals.css** - `a09f388` (`feat`)

## Files Created/Modified
- `package.json`, `package-lock.json` - Pinned Phase 1 dependencies and npm scripts (`dev`, `build`, `start`, `lint`, `typecheck`, `test`, `test:watch`)
- `next.config.ts` - Strict Next.js 16 config (`reactStrictMode: true`, `images.unoptimized: false`)
- `tsconfig.json` - Strict TypeScript 5.9.3 config with `@/* -> ./src/*` alias
- `postcss.config.mjs` - `@tailwindcss/postcss` plugin config
- `eslint.config.mjs` - ESLint 9 flat config with `core-web-vitals` + `typescript` and workspace ignores
- `.gitignore` - Ignores build outputs, `.local-data/`, `.env*` (allowlisting `!.env.example`), `.DS_Store`, `coverage`, `next-env.d.ts`
- `.env.example` - Local/mock fallback mode flags with production fail-closed note
- `vitest.config.ts`, `vitest.setup.ts` - Wave 0 jsdom test harness with `server-only` stub and DOM shims
- `components.json`, `src/lib/utils.ts` - shadcn/ui CLI v4 Radix-base configuration and `cn` export
- `src/app/globals.css` - Light-only CivicLens OKLCH design tokens, `@theme inline` font/color/radius/shadow mappings, `overflow-x: clip`, Devanagari matra `line-height: 1.5` rules, and `.civic-card` utility
- `src/components/ui/{button,badge,card,input,textarea,select,dialog,sheet,popover,tooltip,tabs,separator,table,skeleton,dropdown-menu,sonner}.tsx` - 16 official Radix primitives patched with `data-lenis-prevent`, `D-07` radii, `400`/`600` weights, and light-only Sonner Toaster

## Verification Output
- Task 1 check: `pins ok` + `npm run typecheck` (`tsc --noEmit`) — exit 0
- Task 2 check: all 16 primitives exist, `toast.tsx` absent, 5/5 overlay portals contain `data-lenis-prevent`, `overflow-x: clip` present, `oklch(48.8% 0.217 264.4)` present, `line-height: 1.5` present, no `max(1.5`, `[lang="hi"]:not(html)` present, no `.dark` block, no `font-medium`/`font-bold` in `src/components/ui/`, no `next-themes` in `src/`, no `tailwindcss-animate` in `package.json` or `src/`, `npm run typecheck` exit 0, `npm run lint` exit 0.

## Decisions Made
None beyond those documented in the plan and deviations below.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] Passed `--preset nova` to `shadcn@4.24.1 init --base radix --yes`**
- **Found during:** Task 2 (shadcn initialization)
- **Issue:** `npx shadcn@4.24.1 init --base radix --yes` still opened an interactive preset selection prompt (`Nova / Vega / Maia / ...`).
- **Fix:** Re-ran with `npx shadcn@4.24.1 init --base radix --preset nova --yes`, generating `components.json` with `"style": "radix-nova"` cleanly and non-interactively.
- **Files modified:** `components.json`, `src/lib/utils.ts`, `src/app/globals.css`
- **Verification:** `components.json` targets `"style": "radix-nova"` and `"css": "src/app/globals.css"`.
- **Committed in:** `a09f388`

**2. [Rule 2 - Missing Critical / Hygiene] Uninstalled `next-themes` pulled in by `shadcn add sonner`**
- **Found during:** Task 2 (adding 16 shadcn primitives)
- **Issue:** `shadcn@4.24.1 add sonner` automatically installed `next-themes@^0.4.6` into `package.json` and imported `useTheme` inside `src/components/ui/sonner.tsx`.
- **Fix:** Replaced `useTheme` with hardcoded `theme="light"` in `src/components/ui/sonner.tsx` and ran `npm uninstall next-themes`.
- **Files modified:** `src/components/ui/sonner.tsx`, `package.json`, `package-lock.json`
- **Verification:** `grep -rn "next-themes" src/` returns empty; `package.json` no longer lists `next-themes`.
- **Committed in:** `a09f388`

**3. [Rule 1 - Bug] Aligned `--radius-xl` and `--radius-2xl` in `@theme inline` with `D-07`**
- **Found during:** Task 2 (`globals.css` authoring)
- **Issue:** shadcn's default `@theme inline` computes `--radius-xl` as `calc(var(--radius) * 1.4)` (`16.8px` when `--radius: 0.75rem`), conflicting with `01-UI-SPEC.md` `D-07` (`rounded-xl` = `12px`, `rounded-2xl` = `16px`).
- **Fix:** Explicitly mapped `--radius-xl: var(--radius)` (`0.75rem` / `12px`) and `--radius-2xl: 1rem` (`16px`).
- **Files modified:** `src/app/globals.css`
- **Verification:** Matches `01-UI-SPEC.md` radius table (`12px` inputs/buttons, `16px` cards).
- **Committed in:** `a09f388`

---

**Total deviations:** 3 auto-fixed (1 blocking, 1 hygiene, 1 token bug)
**Impact on plan:** All auto-fixes strictly preserve plan intent and UI-SPEC contracts with zero scope creep.

## Issues Encountered
- `shadcn@4.24.1 init` installed helper package `cn@^0.5.2` and generated `src/lib/utils.ts` as `export { cn } from "cn"`; kept as generated so shadcn v4 internal imports stay consistent.

## User Setup Required
None - no external service configuration required.

## Next Phase Readiness
- Wave 2 parallel plans (`01-02` core domain/env/ports/i18n and `01-03` layout/providers/routes) are unblocked immediately.
- Note: `src/app/layout.tsx` was intentionally left untouched (owned by `01-03`).

## Self-Check: PASSED
- All 27 created files verified present on disk.
- Both task commits (`1757cf1`, `a09f388`) verified in git history.
- `STATE.md` and `ROADMAP.md` were not modified by this plan executor.
- `npm run typecheck` and `npm run lint` passed with exit code 0.

---
*Phase: 01-project-architecture-and-design-system*
*Completed: 2026-12-24*
