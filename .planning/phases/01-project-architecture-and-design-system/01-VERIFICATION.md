---
phase: 01-project-architecture-and-design-system
status: human_needed
score: 6/6
verified_at: 2026-12-24T08:15:30Z
requirements:
  - FND-01
  - FND-02
  - FND-03
  - FND-04
  - FND-05
  - FND-06
human_verification:
  - id: HV-01
    requirements: [FND-01, FND-05]
    title: "Visual Devanagari matra legibility & no clipping"
    instructions: "Open /design-system in a live browser, toggle EN | हिं, and inspect 'कि की कु कू के कै को कौ प्र क्ष ज्ञ' plus wrapped Hindi Display/Heading headlines for unclipped ascenders and descenders."
  - id: HV-02
    requirements: [FND-02, FND-03]
    title: "Live smooth wheel inertia + native nested scrolling"
    instructions: "Scroll / smoothly to verify ~1.1s duration / ~0.9 wheel multiplier inertia with zero jitter. Then open /design-system and wheel-scroll inside the 320px data-lenis-prevent table and inside the preview modal body without scrolling the background page."
  - id: HV-03
    requirements: [FND-02, FND-04]
    title: "GSAP fade/rise, KPI count-up & prefers-reduced-motion toggle"
    instructions: "Reload / with motion enabled to confirm gentle convergence pulse, ScrollTrigger KPI count-up (6, 21, 71%, 6), and step/sample card reveals. Then enable prefers-reduced-motion: reduce in DevTools Rendering, reload /, and verify native scroll and instant final visible states (no pulse/drift/hidden opacity)."
---

# Phase 1 Verification Report: Project Architecture and Design System

**Status:** `human_needed` (automated verification **6/6** passing, **0** blocking gaps; 3 manual browser-rendered checks from `01-VALIDATION.md` pending human sign-off)

## Automated Checks Summary

| Check | Command | Result |
|-------|---------|--------|
| TypeScript strict check | `npm run typecheck` (`tsc --noEmit`) | PASS (exit 0) |
| ESLint 9 flat config | `npm run lint` (`eslint`) | PASS (exit 0) |
| Unit test suite | `npm test` (`vitest run`) | PASS — 5 files, 24/24 tests (387ms) |
| Production build | `npm run build` (`next build`, Next.js `16.5.3` Turbopack) | PASS — 9 routes compiled cleanly |
| Route smoke tests | `ALLOW_DEMO_FALLBACK=true npx next start -p 3111` + `curl` | PASS — all 10 URLs returned HTTP `200`, content checks & `<main>` non-echo checks passed |

### Vitest Breakdown
- `src/core/__tests__/adapters.test.ts` — 10/10 passed
- `src/core/domain/__tests__/metrics.test.ts` — 4/4 passed
- `src/components/providers/__tests__/ModalScrollLockProvider.test.tsx` — 3/3 passed
- `src/components/providers/__tests__/SmoothScrollProvider.test.tsx` — 2/2 passed
- `src/lib/i18n/__tests__/i18n.test.tsx` — 5/5 passed

*(Note: Vitest emits a benign pre-existing ESM configLoader notice for `vitest.config.ts`; exit code is 0.)*

### Production Route Smoke Test Output
- `/` → HTTP `200` (contains `71%` and `Local Demo Mode`)
- `/design-system` → HTTP `200` (contains matra strip `कि की कु कू के कै को कौ प्र क्ष ज्ञ` and row `DL-022`)
- `/map` → HTTP `200`
- `/dashboard` → HTTP `200`
- `/report` → HTTP `200`
- `/issues/dl-rd-001` → HTTP `200` (contains `Rajiv Chowk`)
- `/issues/missing-001` → HTTP `200` (`missing-001` in `<main>`: `false`)
- `/issues/..%2Fbad` → HTTP `200` (`../bad` in `<main>`: `false`, `..%2Fbad` in `<main>`: `false`)
- `/moderator` → HTTP `200`
- `/sign-in` → HTTP `200`

Temp smoke server was terminated cleanly via `trap EXIT`.

---

## Requirement Matrix (`FND-01`–`FND-06`)

| Req ID | Status | Evidence Verified on Disk |
|--------|--------|---------------------------|
| **FND-01** | PASS (manual matra check pending) | `package.json` pins `next@^16.5.3`, `react@^19.3.1`, `typescript@^5.9.3`, `@types/node@^22.20.8`, `tailwindcss@^4.3.5`, `eslint@^9.39.5`, `shadcn@^4.24.1`, `radix-ui@^1.9.1`, `sonner@^2.0.8`, `zod@^4.6.7`, preserving `gsap`, `@gsap/react`, `lenis`. `components.json` targets `radix-nova` + `src/app/globals.css`. All 16 official primitives exist in `src/components/ui/` (no `toast.tsx`, no `next-themes`). `src/app/globals.css` defines light-only CivicLens OKLCH tokens, shadows, `D-07` radii (`rounded-xl` = `12px`, `rounded-2xl` = `16px`), and Devanagari `line-height: 1.5` protection. `src/app/layout.tsx` loads `Fraunces`, `Plus_Jakarta_Sans`, and `Noto_Sans_Devanagari` (`400`/`600`). |
| **FND-02** | PASS (manual wheel/motion check pending) | `src/components/providers/SmoothScrollProvider.tsx` imports `ReactLenis`/`useLenis` from `lenis/react`, `src/app/layout.tsx` imports `lenis/dist/lenis.css` before `globals.css`. Hoisted `LENIS_OPTIONS` sets `autoRaf: false`, `duration: 1.1`, `wheelMultiplier: 0.9`, `respectReducedMotion: true`, `stopInertiaOnNavigate: true`. Single RAF loop runs via `gsap.ticker.add` + `lagSmoothing(0)` with unmount cleanup. Child `<ScrollTriggerSync />` wires `useLenis(() => ScrollTrigger.update())`. Reduced motion bypasses Lenis/ticker and renders `{children}` natively. Unit tests pass (2/2). |
| **FND-03** | PASS (manual nested-scroll check pending) | Explicit `data-lenis-prevent` verified on `dialog.tsx`, `sheet.tsx`, `select.tsx`, `popover.tsx`, `dropdown-menu.tsx`, `DashboardShell.tsx` sidebar scroll area, and `DesignSystemSandbox.tsx` modal body + 320px 22-row table. `ModalScrollLockProvider.tsx` uses integer ref counting (`0→1` stops, `1→0` starts, clamped at `0`) with lenis-instance transition guard and unmount cleanup (3/3 unit tests pass). `html, body` and sticky ancestors use `overflow-x: clip` (never `overflow-hidden`). |
| **FND-04** | PASS (manual animation check pending) | `src/app/page.tsx` fetches `getImpactStats()`, `getConvergencePreview()`, `listSampleIssues(3)`, and `getActiveAdapterModes()` server-side inside fail-safe `try/catch`. `LandingSections.tsx`, `HeroConvergencePreview.tsx`, and `ImpactKpiBand.tsx` render the 5-section showcase with `useGSAP()` animations bypassed under `prefers-reduced-motion` and SSR-safe final KPI numbers (`6`, `21`, `71%`, `6`). `metrics.test.ts` passes (4/4). |
| **FND-05** | PASS (manual matra check pending) | `src/lib/i18n/config.ts` strict `parseLocale()`, HTTPS-gated `; Secure` cookie (`civiclens-lang`, `SameSite=Lax`), `en-IN` Western numeral formatter. `src/lib/i18n/server.ts` awaits async `cookies()` for SSR `<html lang>`. `dictionaries.ts` has 100%-parity EN/HI copy covering nav, hero, impact, steps, samples, categories, statuses, report labels, footer, previews, and design system. `LanguageToggle.tsx` renders directly in sticky header. `i18n.test.tsx` passes (5/5). |
| **FND-06** | PASS | `src/core/ports/index.ts` defines all 6 ports (`IssueRepository`, `ReportRepository`, `ModerationRepository`, `AiPipelinePort`, `StoragePort`, `AuthPort`) and `CivicPorts`. `src/lib/env.ts` and `src/core/adapters/index.ts` both begin with `import 'server-only';` on line 1. `parseAppEnv()` fails closed in `NODE_ENV=production` unless `ALLOW_DEMO_FALLBACK=true`. `getPorts()` refuses silent fallback when live AWS modes are requested. Strict Zod schemas (`SafeIdSchema`, `SampleIssueSchema`, `ImpactStatsSchema`) validate boundary payloads. `adapters.test.ts` passes (10/10). |

---

## Locked Decision Matrix (`D-01`–`D-16`)

| Decision | Summary | Status | Verified Location |
|----------|---------|--------|-------------------|
| **D-01** | Split hero at `/` with interactive 3→1 EN/HI/Hinglish convergence preview | PASS | `src/components/landing/LandingSections.tsx`, `HeroConvergencePreview.tsx`, `src/core/adapters/local/fixture.ts` (`dl-rd-001`) |
| **D-02** | Focused 5-section arc (Hero, KPI band, 3-step strip, Sample cards, CTA footer) | PASS | `src/app/page.tsx`, `LandingSections.tsx`, `ImpactKpiBand.tsx`, `PublicFooter.tsx` |
| **D-03** | Hero CTAs: primary blue `/map`, secondary outline `/sign-in` | PASS | `src/components/landing/LandingSections.tsx` |
| **D-04** | Subtle civic GSAP + ScrollTrigger (`useGSAP`), single `gsap.ticker` Lenis sync, reduced motion | PASS | `SmoothScrollProvider.tsx`, `HeroConvergencePreview.tsx`, `ImpactKpiBand.tsx`, `LandingSections.tsx` |
| **D-05** | `next/font/google`: `Fraunces`, `Plus Jakarta Sans`, `Noto Sans Devanagari` (`line-height >= 1.5`) | PASS | `src/app/layout.tsx`, `src/app/globals.css` |
| **D-06** | Hairline borders + whisper-soft shadow + mint secondary surfaces + navy/blue/orange palette | PASS | `src/app/globals.css` (`.civic-card`, `--shadow-card`, OKLCH tokens) |
| **D-07** | Generous radii (`rounded-2xl` 16px cards, `rounded-xl` 12px inputs/buttons, `rounded-full` pills) | PASS | `src/app/globals.css` (`--radius-xl: var(--radius)`, `--radius-2xl: 1rem`) + UI primitives |
| **D-08** | Light-only v1 + minimal geometric SVG aperture/pin mark beside `CivicLens` wordmark | PASS | `src/app/globals.css` (no `.dark`), `src/components/ui/sonner.tsx`, `src/components/layout/BrandMark.tsx` |
| **D-09** | Compact segmented pill `EN \| हिं` directly in sticky top header (desktop & mobile) | PASS | `src/components/layout/LanguageToggle.tsx`, `PublicHeader.tsx`, `DashboardShell.tsx` |
| **D-10** | Cookie + React Context SSR-consistent persistence (`civiclens-lang`) | PASS | `src/lib/i18n/config.ts`, `server.ts`, `I18nProvider.tsx`, `src/app/layout.tsx` |
| **D-11** | Western numerals (`0–9`) in both languages; authentic EN/HI/Hinglish sample text preserved | PASS | `formatWesternNumber` (`en-IN`), `tabular-nums`, `fixture.ts`, `lang="hi"` snippets |
| **D-12** | First-visit default `EN`; Latin `CivicLens` wordmark in both modes | PASS | `DEFAULT_LOCALE = 'en'`, `parseLocale()`, `BrandMark.tsx` |
| **D-13** | Clean sticky public top bar (`overflow-x: clip`) + reusable `DashboardShell` (240px sidebar + 64px header) | PASS | `PublicHeader.tsx`, `DashboardShell.tsx`, `src/app/{dashboard,report,moderator}/page.tsx` |
| **D-14** | Styled preview placeholder routes for `/map`, `/dashboard`, `/report`, `/issues/[id]`, `/moderator`, `/sign-in` (zero 404s) | PASS | All 6 route pages + `PhasePreviewCard.tsx` verified HTTP `200` |
| **D-15** | Subtle `Local Demo Mode` pill in footer/sidebar when any port runs in fallback/mock mode | PASS | `LocalDemoPill.tsx`, `PublicFooter.tsx`, `DashboardShell.tsx`, `isDemoMode` from `getActiveAdapterModes()` |
| **D-16** | `/design-system` sandbox with OKLCH swatches, type scale + matra strip, Radix primitives, pills, modal lock, 320px table | PASS | `src/app/design-system/page.tsx`, `DesignSystemSandbox.tsx` |

---

## Anti-Pattern & Security Hygiene Checks

| Check | Result | Notes |
|-------|--------|-------|
| `max(1.5` invalid CSS | CLEAN (`NONE`) | Uses explicit `line-height: 1.5` on `html[lang="hi"]` headings and `[lang="hi"]:not(html)` |
| `font-medium` / `font-bold` in `src/components/ui/` | CLEAN (`NONE`) | Also `NONE` across all of `src/` — strictly adheres to 2-weight (`400` / `600`) scale |
| `overflow-hidden` on sticky ancestors | CLEAN | Zero sticky ancestors use `overflow-hidden`; only `card.tsx`, `badge.tsx`, `dropdown-menu.tsx` (closed/sub-content), and leaf color-swatch cards in `DesignSystemSandbox.tsx:199` |
| `NEXT_PUBLIC_` secrets | CLEAN (`NONE`) | Zero `NEXT_PUBLIC_*` variables in `src/` or `.env.example` |
| Deprecated `middleware.ts` | CLEAN (`NONE`) | No `middleware.*` file exists |
| Deprecated `.eslintrc.*` | CLEAN (`NONE`) | Uses flat `eslint.config.mjs` with `eslint@9.39.5` |
| `dangerouslySetInnerHTML` | CLEAN (`NONE`) | Zero occurrences across `src/` |
| `next-themes` / `tailwindcss-animate` / `toast.tsx` | CLEAN (`NONE`) | All absent from `src/` and `package.json` |
| `.dark` / `@custom-variant dark` in `globals.css` | CLEAN (`NONE`) | Strictly light-only v1 |
| `server-only` line-1 guards | PASS | Verified on line 1 of `src/lib/env.ts` and `src/core/adapters/index.ts` |
| `data-lenis-prevent` coverage | PASS | Present on `popover`, `sheet`, `dialog`, `dropdown-menu` (`DropdownMenuContent`), `select`, `DashboardShell` sidebar scroll area, modal scroll body, and 320px table |

### Non-Blocking Observations
1. `src/components/ui/badge.tsx:7` retains an inert default shadcn `dark:aria-invalid:ring-destructive/40` class (no effect without `.dark`).
2. `src/components/ui/dropdown-menu.tsx:247` (`DropdownMenuSubContent`) does not carry `data-lenis-prevent` (not currently used or scrollable; revisit only if scrollable nested submenus are added in later phases).
3. `vitest.config.ts` triggers a benign Vite native configLoader ESM notice; consider `.mts` or setting `"type": "module"` in a future cleanup if desired.

---

## Human Verification Required (`01-VALIDATION.md`)

1. **HV-01 — Visual Devanagari matra legibility & no clipping (`FND-01`, `FND-05`):** Open `/design-system`, toggle `EN | हिं`, inspect `कि की कु कू के कै को कौ प्र क्ष ज्ञ` and wrapped Hindi headlines.
2. **HV-02 — Live smooth wheel inertia + native nested scrolling (`FND-02`, `FND-03`):** Scroll `/` smoothly, then open `/design-system` and wheel-scroll inside the `320px` `data-lenis-prevent` table and inside the preview modal without moving the background page.
3. **HV-03 — GSAP fade/rise, KPI count-up & reduced-motion disable (`FND-04`, `FND-02`):** View `/` with normal motion, then enable `prefers-reduced-motion: reduce` in DevTools Rendering and verify instant final states and native scroll.

---

## Conclusion

Phase 1 meets **100% of automated acceptance criteria, all 6 requirements (`FND-01`–`FND-06`), and all 16 locked decisions (`D-01`–`D-16`)** with zero code defects, zero security regressions, green `typecheck`/`lint`/`test`/`build`, and HTTP `200` across every route. Status is **`human_needed`** solely for the 3 browser-rendered manual checks documented in `01-VALIDATION.md`.
