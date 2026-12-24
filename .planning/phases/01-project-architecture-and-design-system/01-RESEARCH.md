# Phase 1: Project Architecture and Design System — Research

**Researched:** 2026-12-24
**Phase:** `01-project-architecture-and-design-system`
**Requirements:** `FND-01`, `FND-02`, `FND-03`, `FND-04`, `FND-05`, `FND-06`
**Mode:** `MVP_MODE=true` | `WALKING_SKELETON=true`
**Domain:** Next.js 16 App Router scaffold, Tailwind CSS v4 OKLCH design tokens, `shadcn/ui` CLI v4 (`--base radix`), single-RAF Lenis + GSAP `useGSAP`, native nested-scroll guards, cookie-backed `EN`/`हिं` i18n, and Zod-validated Ports & Adapters seam.
**Confidence:** HIGH (all package versions, lifecycle scripts, peerDependencies, and `lenis@1.3.32` TypeScript exports verified live against workspace `node_modules`, npm registry, and Context7 docs on 2026-12-24).

## Summary

Phase 1 delivers the thin working vertical slice (walking skeleton) for CivicLens: a Next.js `16.5.3` App Router project scaffolded in-place (preserving `.planning/`, `.agent/`, `GEMINI.md`, and pre-installed `gsap`/`@gsap/react`/`lenis`), light-only OKLCH design tokens mapped in Tailwind v4 `@theme inline`, Radix-based `shadcn@4.24.1` primitives, single-RAF `SmoothScrollProvider` (Lenis driven exclusively by `gsap.ticker` with `ScrollTrigger.update` and `prefers-reduced-motion` support), ref-counted modal scroll locking + explicit `data-lenis-prevent`, cookie-backed `EN` / `हिं` i18n (zero URL-prefix churn, zero hydration flash), Zod-validated Ports & Adapters returning real sample impact KPIs, the 5-section `/` showcase landing page, shared Dashboard Shell, preview placeholder routes for Phases 3–9, `/design-system` sandbox, and a Wave 0 Vitest test harness.

**Primary live discovery impacting Phase 1 planning:** Although `eslint-config-next@16.5.3` itself declares `eslint: ">=9.0.0"`, its bundled transitive dependencies **`eslint-plugin-react@7.37.x` and `eslint-plugin-jsx-a11y@6.10.2` do NOT support ESLint 10** (`^9.7` / `^9` max). **Pin `eslint@9.39.5` in Phase 1** (do NOT install `eslint@10.17.0`) to avoid `ERESOLVE` peer-dependency failures and guarantee clean `npm ci` builds on AWS Amplify Hosting.

---

## User Constraints

> Copied verbatim from [`01-CONTEXT.md`](file:///Users/akarsh/Desktop/Project_2/.planning/phases/01-project-architecture-and-design-system/01-CONTEXT.md) — planner MUST treat all locked decisions as non-negotiable.

### Locked Decisions

#### Landing Page Layout & Narrative
- **D-01:** Hero at `/` uses a **split layout with live convergence preview** — left column holds the editorial headline, concise value prop, and CTAs; right column renders an interactive preview card showing 3 resident reports (mixing EN/HI/Hinglish) converging into 1 canonical civic issue.
- **D-02:** Landing page follows a **focused 5-section arc**: (1) Split Hero, (2) Live Impact KPI band (computed duplicate noise-reduction impact stats from repository adapter), (3) How Evidence-to-Accountability Works (3-step scroll strip), (4) Sample Delhi NCR Issue preview cards, and (5) Clean CTA footer.
- **D-03:** Hero CTAs prioritize public discovery first: **Primary (blue):** `Explore Intelligence Map` → `/map`; **Secondary (outline):** `Sign In / Report Issue` → `/sign-in` (or `/report` preview in Phase 1).
- **D-04:** GSAP + ScrollTrigger motion intensity is **subtle & civic** — smooth fade/rise reveals, gentle hero convergence pulse, and animated number count-up on the Live Impact KPI band. Wrap animations in `useGSAP()`, synchronize Lenis via a single `gsap.ticker` loop (`autoRaf: false`, `ScrollTrigger.update`), and disable motion cleanly under `prefers-reduced-motion`.

#### Visual Identity & Typography Pairing
- **D-05:** Load typography via `next/font/google`: **`Fraunces`** (editorial serif display headings), **`Plus Jakarta Sans`** (clean UI body & tables), and **`Noto Sans Devanagari`** (Hindi fallback, `latin` + `devanagari` subsets, `line-height >= 1.5` to prevent matra clipping).
- **D-06:** Surface separation uses **crisp hairline borders + whisper-soft ambient shadow** — clean white primary cards with subtle 1px slate borders, delicate lift on hover, and mint-green secondary callout surfaces paired with deep navy typography, blue primary actions, and orange accent actions.
- **D-07:** Corner-radius scale uses **generous modern curves**: `rounded-2xl` (16px) for cards, `rounded-xl` (12px) for inputs and buttons, and `rounded-full` pill badges for categories and statuses.
- **D-08:** Theme scope is **light-only for v1** (no dark mode toggle in Phase 1), paired with a **minimal geometric SVG aperture/pin mark** beside the deep navy `CivicLens` wordmark (blue + mint lens-pin icon).

#### Bilingual EN / हिन्दी Toggle Behavior
- **D-09:** Language switcher is a **compact segmented pill (`EN | हिं`)** placed directly in the sticky top header so it remains reachable on both desktop and mobile without nesting inside a dropdown.
- **D-10:** Language state persists via **cookie + React Context** (SSR-consistent, zero URL prefix churn, prevents hydration flash, compatible with Amplify Hosting SSR).
- **D-11:** Always use **Western numerals (`0–9`)** in both languages. In `हिं` mode, translate all UI chrome, navigation, hero copy, impact labels, report submission labels, categories, and status badges; keep sample report titles in their authentic original EN/HI/Hinglish text.
- **D-12:** First-visit default language is always **English (`EN`)**, and the brand wordmark stays in Latin script (`CivicLens`) in both language modes.

#### App Shell & Phase 1 Route Links
- **D-13:** Public routes (`/`, `/design-system`, public previews) use a **clean sticky top bar** (`overflow: clip` on sticky ancestors). Also scaffold the reusable **Dashboard shell (`sidebar + sticky header`)** establishing the visual design system for Phases 4–9 authenticated views without cluttering the landing canvas.
- **D-14:** Links to routes implemented in later phases (`/map`, `/dashboard`, `/report`, `/issues/[id]`, `/moderator`, `/sign-in`) resolve to **styled preview placeholder routes** showing which upcoming phase owns the feature — zero 404s and ready to swap cleanly as Phases 3–9 ship.
- **D-15:** When any port runs in fallback/mock mode (`DATA_SOURCE=local`, `AI_MODE=mock`, `STORAGE_MODE=local`, `AUTH_MODE=local`), display a **subtle `Local Demo Mode` status pill** in the footer/header rather than a blocking top warning ribbon.
- **D-16:** Include a **lightweight `/design-system` sandbox route** (visible in dev/demo) showcasing OKLCH color tokens, typography scale (including Hindi matra line-height checks), shadcn/ui Radix primitives, pill badges, a ref-counted modal scroll lock check, and a bounded `data-lenis-prevent` scrollable table/panel.

### Claude's Discretion
- Exact OKLCH numeric values for the white/navy/blue/mint/orange palette tokens as long as contrast meets WCAG AA and matches the CivicLens design direction *(now locked in `01-UI-SPEC.md`)*.
- Exact micro-copy phrasing for the English and Hindi dictionary entries and the 3 sample convergence reports used on `/` before Phase 3's full Delhi NCR seed dataset lands *(locked key strings in `01-UI-SPEC.md`)*.
- Internal folder layout under `src/` (e.g., `src/core/ports/`, `src/core/adapters/`, `src/lib/i18n/`, `src/components/providers/`, `src/components/layout/`, `src/components/ui/`) and exact Zod schema/error envelope conventions for `FND-06`.
- Exact ESLint flat-config ruleset (`eslint@10` with fallback to `eslint@9.39.5` only if peer warnings occur) and `.gitignore` entries *(live peer check confirms `eslint@9.39.5` is required)*.

### Deferred Ideas
None — discussion stayed within phase scope.

---

## Project Constraints (from GEMINI.md)

- **Core stack:** Next.js `16.5.3` (App Router), React `19.3.1`, TypeScript `^5.9.3` **(PIN — do NOT install `7.x`)**, Tailwind CSS `4.3.5` + `@tailwindcss/postcss@4.3.5`, `shadcn@4.24.1 --base radix` + `radix-ui@1.9.1` + `tw-animate-css@1.5.0`, `sonner@2.0.8` (replaces deprecated `toast`).
- **Pre-installed packages (preserve — do NOT replace):** `gsap@3.15.1`, `@gsap/react@2.1.2`, `lenis@1.3.32`.
- **Node typings:** Pin `@types/node@^22.20.8` (aligns with Amplify Lambda Node 22 runtime; avoids relying on Node 26-only APIs).
- **Decoupled UI rule:** Never hard-couple UI components to live AWS SDK calls; keep design system and UI independently testable via the local seeded fallback adapter layer.
- **Scroll & accessibility rule:** Single RAF loop (`autoRaf: false` driven solely by `gsap.ticker`), `useGSAP()` for React 19 Strict Mode cleanup, `data-lenis-prevent` on nested scroll containers, `overflow: clip` on sticky ancestors, and respect `prefers-reduced-motion`.
- **No `middleware.ts`:** Next.js 16 renames it to `proxy.ts` (Node.js runtime). Phase 1 does not need auth middleware yet (added in Phase 3).
- **No `.eslintrc.*`:** Use ESLint flat config (`eslint.config.mjs`).
- **No `tailwindcss-animate`:** Use `tw-animate-css@1.5.0`.
- **Design consistency:** Reusable Dashboard Shell establishes the visual language shared across Phases 4–9 authenticated views.
- **Amplify SSR bundle hygiene:** Keep native binaries and dev/test tools out of runtime SSR routes; keep `package-lock.json` strictly synced (`npm ci`).

---

## Architectural Responsibility Map

| Layer / Module | Location (Recommended) | Owns | Must NOT Own |
|---|---|---|---|
| **Env & Runtime Guard** | `src/lib/env.ts` | Zod-parsed `DATA_SOURCE`, `AI_MODE`, `STORAGE_MODE`, `AUTH_MODE`, `ALLOW_DEMO_FALLBACK`, fail-closed production guard, `isDemoFallbackActive()` | Direct React imports, client-exposed secrets (`NEXT_PUBLIC_*`) |
| **Domain Contracts & Zod DTOs** | `src/core/domain/` | Enums (`IssueCategory`, `IssueStatus`, `Severity`), canonical issue & sample report DTO schemas, `ImpactStats` computation (`computeImpactStats`) | Next.js request objects, AWS SDK imports, UI copy |
| **Port Interfaces** | `src/core/ports/` | `IssueRepository`, `ReportRepository`, `ModerationRepository`, `AiPipelinePort`, `StoragePort`, `AuthPort`, `Result`/error envelope types | Adapter implementation details |
| **Local Fallback Adapters** | `src/core/adapters/local/` | Deterministic Phase 1 Delhi NCR sample fixture (for `/` convergence + KPI band + sample cards) + stub/not-implemented guards for Phase 3–9 write methods | Live DB connections, AWS SDK calls, hardcoded JSX |
| **Adapter Factory (`server-only`)** | `src/core/adapters/index.ts` | Memoized env-flag dispatch returning typed ports (`getPorts()`, `getActiveAdapterModes()`); throws explicitly if `aws`/`bedrock`/`s3`/`cognito` selected before Phases 2–3 | Client Component imports (`import 'server-only'` guard) |
| **i18n Dictionary & Context** | `src/lib/i18n/` | Cookie name/constants (`civiclens-lang`), typed `en`/`hi` dictionary, cookie parse/serialize helper, `I18nProvider` + `useI18n()` hook | URL-prefix routing (`/hi/...`), Devanagari numerals (`०-९`) |
| **Scroll & Modal Lock Providers** | `src/components/providers/` | `SmoothScrollProvider.tsx` (single-RAF Lenis + GSAP `ScrollTrigger`), `ModalScrollLockProvider.tsx` (ref-counted `lenis.stop()`/`start()`), `Providers.tsx` client root | Dual RAF loops, global DOM mutation hacks |
| **Shared UI Primitives** | `src/components/ui/` | Official `shadcn@4.24.1 --base radix` primitives patched with `data-lenis-prevent` on scrollable portals (`DialogContent`, `SheetContent`, `SelectContent`, `DropdownMenuContent`, `PopoverContent`) | Business logic, direct adapter calls |
| **Layout Shells & Brand** | `src/components/layout/` | `BrandMark` (geometric aperture/pin SVG), `LanguageToggle` (`EN \| हिं`), `LocalDemoPill`, `PublicHeader`, `PublicFooter`, `DashboardShell` (`sidebar + sticky header`) | Auth enforcement (Phase 3) |
| **App Routes** | `src/app/` | `/` (5-section showcase RSC + animated client islands), `/design-system` (sandbox), preview placeholder routes (`/map`, `/dashboard`, `/report`, `/issues/[id]`, `/moderator`, `/sign-in`) | Live AWS provisioning (Phase 2), Cognito/PG (Phase 3), MapLibre (Phase 5) |

---

## Environment & Live Package Verification

Verified directly in `/Users/akarsh/Desktop/Project_2` on 2026-12-24:

- **Node.js:** `v26.8.2`
- **npm:** `12.2.3`
- **Pre-installed workspace dependencies (`package.json`):**
  - `gsap`: `3.15.1` (`^3.15.1`)
  - `@gsap/react`: `2.1.2` (`^2.1.2`)
  - `lenis`: `1.3.32` (`^1.3.32`)
  - `react` (transitive peer already in `node_modules`): `19.3.1`
- **Existing files:** Only `.agent/`, `.git/`, `.planning/`, `GEMINI.md`, `node_modules/`, `package-lock.json`, `package.json`, `.DS_Store`. No `src/`, `next.config.*`, `tsconfig.json`, `components.json`, `eslint.config.mjs`, or `.gitignore` exist yet.

### Live ESLint Compatibility Finding (HIGH Impact)

Checking live transitive `peerDependencies` of `eslint-config-next@16.5.3`:
- `eslint-config-next@16.5.3` declares `eslint: ">=9.0.0"`, `typescript: ">=4.8.4 <6.1.0"`.
- `eslint-plugin-react-hooks@7.1.0` supports `eslint: "^10.0.0"`.
- **HOWEVER**, `eslint-plugin-react@7.37.5` declares `eslint: "^3 || ... || ^9.7"` and `eslint-plugin-jsx-a11y@6.10.2` declares `eslint: "^3 || ... || ^9"`.
- **Decision:** Install **`eslint@9.39.5`** (exact latest 9.x verified on npm) in Phase 1 rather than `eslint@10.17.0` so `npm install` and Amplify Hosting `npm ci` succeed cleanly with zero `--legacy-peer-deps` workaround.

---

## Package Legitimacy Audit

Checked read-only via `npm view <pkg> version scripts engines peerDependencies --json` (2026-12-24). Note: `slopcheck` CLI is not installed in this environment; legitimacy verified directly against official npm metadata, exact version matches with `STACK.md`, peerDependencies, and lifecycle script inspection.

| Package | Live npm Version | STACK.md Match | Lifecycle Scripts (`pre`/`inst`/`post`) | Node Engines | Notes |
|---|---:|---|---|---|---|
| `next` | `16.5.3` | Exact | None | `>=20.9.0` | Peers: `react ^19`, `react-dom ^19` |
| `react-dom` | `19.3.1` | Exact | None | — | Matches pre-installed `react@19.3.1` |
| `typescript` (`@5.9`) | `5.9.3` (latest `7.1.2`!) | **PINNED** | None | `>=14.17` | **Must pin `5.9.3`** (`7.1.2` breaks ESLint `<6.1.0`) |
| `@types/node` (`@22`) | `22.20.8` (latest `26.6.12`) | **PINNED** | None | — | Aligned to Lambda Node 22 runtime |
| `@types/react` | `19.3.4` | Exact | None | — | Matches `react@19.3.1` |
| `@types/react-dom` | `19.3.0` | Exact | None | — | Matches `react-dom@19.3.1` |
| `tailwindcss` | `4.3.5` | Exact | None | — | CSS-first `@theme inline` |
| `@tailwindcss/postcss` | `4.3.5` | Exact | None | — | PostCSS v4 plugin |
| `tw-animate-css` | `1.5.0` | Exact | None | — | Replaces deprecated `tailwindcss-animate` |
| `shadcn` | `4.24.1` | Exact | None | `>=20.18.1` | Provides `shadcn/tailwind.css` + CLI v4 |
| `radix-ui` | `1.9.1` | Exact | None | — | Unified Radix primitives (`--base radix`) |
| `clsx` | `2.1.1` | Exact | None | `>=6` | `cn()` helper |
| `tailwind-merge` | `3.7.3` | Exact | None | — | `cn()` helper |
| `class-variance-authority` | `0.7.1` | Exact | None | — | shadcn variants |
| `lucide-react` | `1.96.0` | Exact | None | — | Clean civic icons |
| `sonner` | `2.0.8` | Exact | None | — | Replaces deprecated shadcn `toast` |
| `zod` | `4.6.7` | Exact | None | — | Runtime env/DTO/port validation |
| `server-only` | `0.0.1` | Added | None | — | Compile-time guard against client AWS/adapter leaks |
| `eslint` (`@9`) | `9.39.5` (latest `10.17.0`) | **PINNED** | None | `>=18.18.0` | Avoids `eslint-plugin-react` / `jsx-a11y` peer clash |
| `eslint-config-next` | `16.5.3` | Exact | None | — | Flat config (`core-web-vitals`, `typescript`) |
| `vitest` | `5.1.2` | Exact | None | `^22.12 \|\| ^24 \|\| >=26` | ESM-native test runner |
| `@vitejs/plugin-react` | `6.4.0` | Exact | None | `^20.19 \|\| >=22.12` | Peer: `vite ^8.0.0` |
| `vite` | `8.4.6` | Exact (`^8.0.0`) | None | `^20.19 \|\| >=22.12` | Satisfies `@vitejs/plugin-react@6.4.0` |
| `@testing-library/react` | `16.3.3` | Exact | None | `>=18` | React 19 compatible |
| `@testing-library/jest-dom` | `8.0.0` | Exact | None | `>=22` | Peer: `vitest >=5 <6` |
| `jsdom` | `31.3.0` | Exact | None | `^22.22.2 \|\| ^24.15 \|\| >=26` | Matches local Node `v26.8.2` |

*All 26 packages inspected: 0 lifecycle install scripts (`preinstall`/`install`/`postinstall`), 0 version discrepancies with `STACK.md`.*

---

## Standard Stack & Phase 1 Install Commands

Install **only Phase 1 dependencies** now (defer AWS SDKs, Drizzle, MapLibre, and Recharts to Phases 2/3/5 to keep Phase 1 fast and minimal). Do **not** reinstall or upgrade `gsap`, `@gsap/react`, or `lenis`.

```bash
# 1. Runtime dependencies (Phase 1 only)
npm install next@16.5.3 react@19.3.1 react-dom@19.3.1 \
  radix-ui@1.9.1 class-variance-authority@0.7.1 clsx@2.1.1 tailwind-merge@3.7.3 \
  lucide-react@1.96.0 sonner@2.0.8 zod@4.6.7 server-only@0.0.1

# 2. Dev dependencies (NOTE pinned typescript@5.9.3, @types/node@22.20.8, eslint@9.39.5!)
npm install -D typescript@5.9.3 @types/node@22.20.8 @types/react@19.3.4 @types/react-dom@19.3.0 \
  tailwindcss@4.3.5 @tailwindcss/postcss@4.3.5 tw-animate-css@1.5.0 shadcn@4.24.1 \
  eslint@9.39.5 eslint-config-next@16.5.3 \
  vitest@5.1.2 @vitejs/plugin-react@6.4.0 vite@8.4.6 \
  @testing-library/react@16.3.3 @testing-library/jest-dom@8.0.0 jsdom@31.3.0

# 3. Initialize shadcn/ui CLI v4 explicitly with Radix base (after tsconfig.json + globals.css exist)
npx shadcn@4.24.1 init --base radix --yes

# 4. Add official Phase 1 UI primitives (per 01-UI-SPEC.md Registry Safety)
npx shadcn@4.24.1 add button badge card input textarea select dialog sheet popover tooltip tabs separator table skeleton dropdown-menu sonner --yes
```

> **Note:** Check what `shadcn@4.24.1 init --base radix` writes to `src/app/globals.css` and `src/lib/utils.ts` — immediately overwrite/merge CivicLens OKLCH light-only tokens into `src/app/globals.css` and patch `data-lenis-prevent` + `ModalScrollLock` hooks onto portal/overlay primitives (`dialog`, `sheet`, `select`, `popover`, `dropdown-menu`). Also verify `shadcn` is present in `devDependencies` so `@import "shadcn/tailwind.css";` resolves cleanly during `next build` and Amplify `npm ci`.

---

## Architecture Patterns & Concrete Blueprints

### 1. Next.js 16 `src/` Configuration Files

**`next.config.ts`:**
```ts
import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  reactStrictMode: true,
  images: {
    unoptimized: false,
  },
};

export default nextConfig;
```

**`postcss.config.mjs`:**
```js
const config = {
  plugins: {
    '@tailwindcss/postcss': {},
  },
};

export default config;
```

**`eslint.config.mjs`** (Next.js 16 flat config, verified via Context7 `/vercel/next.js`):
```js
import { defineConfig, globalIgnores } from 'eslint/config';
import nextVitals from 'eslint-config-next/core-web-vitals';
import nextTs from 'eslint-config-next/typescript';

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  globalIgnores([
    '.next/**',
    'out/**',
    'build/**',
    'next-env.d.ts',
    '.local-data/**',
    '.planning/**',
    '.agent/**',
  ]),
]);

export default eslintConfig;
```
*Note:* Including `.planning/**` and `.agent/**` prevents ESLint from scanning markdown/tooling JS scripts under those folders.

**`tsconfig.json`:**
```json
{
  "compilerOptions": {
    "target": "ES2022",
    "lib": ["dom", "dom.iterable", "esnext"],
    "allowJs": true,
    "skipLibCheck": true,
    "strict": true,
    "noEmit": true,
    "esModuleInterop": true,
    "module": "esnext",
    "moduleResolution": "bundler",
    "resolveJsonModule": true,
    "isolatedModules": true,
    "jsx": "react-jsx",
    "incremental": true,
    "plugins": [{ "name": "next" }],
    "paths": {
      "@/*": ["./src/*"]
    }
  },
  "include": ["next-env.d.ts", "**/*.ts", "**/*.tsx", ".next/types/**/*.ts"],
  "exclude": ["node_modules", ".planning", ".agent"]
}
```
*Note:* `"jsx": "react-jsx"` matches React 19 + Next.js 16 defaults (`next build` may normalize `include` with `.next/dev/types/**/*.ts` — allow that).

### 2. Typography (`next/font/google`) + Tailwind v4 `@theme inline`

In `src/app/layout.tsx`:
```tsx
import { Fraunces, Plus_Jakarta_Sans, Noto_Sans_Devanagari } from 'next/font/google';

const fraunces = Fraunces({
  subsets: ['latin'],
  weight: ['400', '600'],
  variable: '--font-fraunces',
  display: 'swap',
});

const plusJakartaSans = Plus_Jakarta_Sans({
  subsets: ['latin'],
  weight: ['400', '600'],
  variable: '--font-plus-jakarta-sans',
  display: 'swap',
});

const notoSansDevanagari = Noto_Sans_Devanagari({
  subsets: ['devanagari', 'latin'],
  weight: ['400', '600'],
  variable: '--font-noto-devanagari',
  display: 'swap',
});
```
Attach all three variables to `<html>`:
```tsx
<html
  lang={locale}
  className={`${fraunces.variable} ${plusJakartaSans.variable} ${notoSansDevanagari.variable}`}
>
```

In `src/app/globals.css`:
- Import `"tailwindcss"`, `"tw-animate-css"`, `"shadcn/tailwind.css"`, and `"lenis/dist/lenis.css"` (or import `"lenis/dist/lenis.css"` once in `layout.tsx` before `./globals.css` — keeping it in `layout.tsx` satisfies `FND-02` and guarantees import order even if `globals.css` is re-ordered).
- Map light-only CivicLens OKLCH tokens from [`01-UI-SPEC.md`](file:///Users/akarsh/Desktop/Project_2/.planning/phases/01-project-architecture-and-design-system/01-UI-SPEC.md) inside `:root` and expose them via `@theme inline` (including `--font-display`, `--font-sans`, `--font-devanagari`, `--color-mint`, `--color-mint-border`, `--color-mint-ink`, `--color-civic-orange`, `--color-civic-orange-surface`, `--color-civic-orange-border`, `--shadow-card`, `--shadow-card-hover`).
- **Devanagari matra protection (`D-05`, `FND-01`):**
  ```css
  html[lang="hi"] h1,
  html[lang="hi"] h2,
  html[lang="hi"] h3,
  html[lang="hi"] .font-display {
    line-height: 1.5;
  }
  ```
- **Sticky safety (`FND-03`, `D-13`):** Set `overflow-x: clip;` (never `overflow: hidden`) on `html`, `body`, and page/shell wrappers that contain `position: sticky` headers or sidebars.
- **Shadow/radius contract (`D-06`, `D-07`):** Default `--radius: 0.75rem` (`12px` buttons/inputs), cards explicitly `rounded-2xl` (`16px`), pills `rounded-full`.

*Do NOT include `.dark` variable overrides or dark-mode toggle in Phase 1 (`D-08` light-only v1).*

### 3. Exact `lenis@1.3.32` API & Single-RAF `SmoothScrollProvider`

Verified directly from workspace files:
- `node_modules/lenis/dist/lenis-react.d.ts`:
  - Exports: `ReactLenis` (also aliased `Lenis`, `default`), `LenisContext`, `useLenis`, `LenisProps`, `LenisRef`, `LenisContextValue`.
  - `LenisRef`: `{ wrapper: HTMLDivElement | null; content: HTMLDivElement | null; lenis?: Lenis }`.
  - `LenisProps`: `root?: boolean | 'asChild'`, `options?: LenisOptions`, `autoRaf?: boolean` (deprecated top-level prop; defaults to `true` inside `ReactLenis` implementation!).
- `node_modules/lenis/dist/lenis-react.mjs` *(CRITICAL implementation detail verified line 56–70)*:
  - Uses `autoRaf: options?.autoRaf ?? autoRaf`, so passing **`options={{ autoRaf: false, ... }}`** disables Lenis's internal RAF loop cleanly.
  - Re-instantiates `new Lenis(...)` whenever `JSON.stringify({ ...options, wrapper: null, content: null })` changes — **always hoist `LENIS_OPTIONS` to module scope** so parent re-renders never destroy/recreate Lenis!
  - Calls `setLenis(lenis)` inside `useEffect` after mount, so `lenisRef.current?.lenis` is `undefined` on the very first render pass. Subscribe `ScrollTrigger.update` using a child component `<ScrollTriggerSync />` with **`useLenis(ScrollTrigger.update)`** (which waits for `lenis` from context and cleans up automatically on unmount/Strict Mode remount!).
- `node_modules/lenis/dist/lenis.d.ts`:
  - `respectReducedMotion?: boolean` (**`@default true`** — sets `lerp` to `1` for 1:1 native tracking and instant programmatic scrolls when `prefers-reduced-motion: reduce` matches, while keeping scroll on main thread).
  - `stopInertiaOnNavigate?: boolean` (`@default false` — set `true` so internal Next.js `<Link>` clicks kill momentum).
  - `allowNestedScroll?: boolean | 'smooth'` (`@default false` — leave `false` and use explicit `data-lenis-prevent` per `01-UI-SPEC.md` so there is zero global DOM-walking overhead).
  - `duration?: number` (`1.1`), `wheelMultiplier?: number` (`0.9`).
  - `autoToggle?: boolean` (`@default false` — pairs with `lenis.css` `.lenis.lenis-autoToggle` discrete `overflow` transition).
  - Methods: `lenis.raf(timeMs)`, `lenis.stop()`, `lenis.start()`, `lenis.reset()`, `lenis.scrollTo(0, { immediate: true })`, `lenis.resize()`, `lenis.destroy()`.
- `node_modules/lenis/dist/lenis.css`:
  - Already applies `overflow: clip;` on `.lenis:not(.lenis-autoToggle).lenis-stopped` and `overscroll-behavior: contain;` on `[data-lenis-prevent]` (and `-wheel`/`-touch`/`-keyboard`/`-vertical`/`-horizontal`).

**Accurate `src/components/providers/SmoothScrollProvider.tsx`:**
```tsx
'use client';

import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { ReactLenis, useLenis, type LenisRef } from 'lenis/react';
import 'lenis/dist/lenis.css';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';

gsap.registerPlugin(ScrollTrigger);

// Hoisted to module scope: lenis-react compares JSON.stringify(options)
const LENIS_OPTIONS = {
  autoRaf: false,
  duration: 1.1,
  wheelMultiplier: 0.9,
  respectReducedMotion: true,
  stopInertiaOnNavigate: true,
} as const;

function ScrollTriggerSync() {
  useLenis(() => {
    ScrollTrigger.update();
  });
  return null;
}

export function SmoothScrollProvider({ children }: { children: React.ReactNode }) {
  const lenisRef = useRef<LenisRef>(null);
  const pathname = usePathname();
  const [reducedMotion, setReducedMotion] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const sync = () => setReducedMotion(mq.matches);
    sync();
    mq.addEventListener('change', sync);
    return () => mq.removeEventListener('change', sync);
  }, []);

  // Single RAF loop driven exclusively by GSAP ticker
  useEffect(() => {
    if (reducedMotion) return;
    const update = (time: number) => {
      lenisRef.current?.lenis?.raf(time * 1000);
    };
    gsap.ticker.add(update);
    gsap.ticker.lagSmoothing(0);
    return () => {
      gsap.ticker.remove(update);
    };
  }, [reducedMotion]);

  // Reset scroll cleanly across App Router navigations
  useEffect(() => {
    const lenis = lenisRef.current?.lenis;
    if (lenis) {
      lenis.reset();
      lenis.scrollTo(0, { immediate: true });
    }
    ScrollTrigger.refresh();
  }, [pathname]);

  if (reducedMotion) {
    return <>{children}</>;
  }

  return (
    <ReactLenis root ref={lenisRef} options={LENIS_OPTIONS}>
      <ScrollTriggerSync />
      {children}
    </ReactLenis>
  );
}
```
*Note on `/map`:* In Phase 1, `/map` is a styled preview placeholder page that scrolls normally. In Phase 5, when the full-viewport MapLibre canvas lands, pause Lenis via `useLenis()` or wrap the map canvas with `data-lenis-prevent`.
*Note on Strict Mode:* Double-mount cleanly unmounts old Lenis (`lenis.destroy()`), removes `gsap.ticker` callback, and detaches `ScrollTrigger.update`.
*Note on `useGSAP`:* All page-level GSAP animations (hero convergence pulse, ScrollTrigger fade/rise reveals, KPI count-up) must use `useGSAP(..., { scope: containerRef })` from `@gsap/react` with `gsap.matchMedia()` or the reduced-motion check so animations snap cleanly to final visible state (`opacity: 1`, target numbers) when `prefers-reduced-motion: reduce`.

### 4. Ref-Counted Modal Scroll Lock (`FND-03`)

Create `src/components/providers/ModalScrollLockProvider.tsx`:
- Maintains a `useRef<number>(0)` integer lock counter (never boolean state!) + `useLenis()`.
- `lock()` increments `count`; only on `0 → 1` calls `lenis?.stop()`.
- `unlock()` decrements `count` clamped to `>= 0`; only on `1 → 0` calls `lenis?.start()`.
- Expose `useModalScrollLock(isOpen: boolean)` hook (using `useEffect` returning cleanup `() => unlock()` so unexpected unmounts or Strict Mode double-invokes never leak a stuck lock!).
- **Safe fallback when `reducedMotion` unmounts `<ReactLenis>`:** `lenis` is `undefined` — Radix Dialog/Sheet already locks `body` scroll natively, so `ModalScrollLockProvider` stays a clean no-op without throwing.
- Also keep `data-lenis-prevent` explicitly on `DialogContent`, `SheetContent`, `SelectContent`, `DropdownMenuContent`, `PopoverContent`, and bounded table/panel scroll containers (`max-h-[320px] overflow-y-auto data-lenis-prevent`).

### 5. Cookie-Backed Bilingual `EN` / `हिं` i18n (`FND-05`, `D-09`–`D-12`)

- **Cookie constant:** `LOCALE_COOKIE_NAME = 'civiclens-lang'` (`'en' | 'hi'`, default `'en'`).
- **Validation helper:** `parseLocale(value: string | undefined): Locale` returns `'hi'` only for exact `'hi'`; everything else safely falls back to `'en'`.
- **SSR reading (Next.js 16 async `cookies()`):**
  ```ts
  import { cookies } from 'next/headers';
  import { LOCALE_COOKIE_NAME, parseLocale, type Locale } from '@/lib/i18n/config';

  export async function getServerLocale(): Promise<Locale> {
    const cookieStore = await cookies();
    return parseLocale(cookieStore.get(LOCALE_COOKIE_NAME)?.value);
  }
  ```
  *Note:* Calling `await cookies()` in `src/app/layout.tsx` opts routes into dynamic rendering — intentional here so SSR HTML matches the user's cookie (`<html lang="hi">`) with **zero hydration flash** and full Amplify Hosting SSR compatibility.
- **Client update (`I18nProvider`):**
  - Accepts `initialLocale: Locale` from RSC `RootLayout`.
  - On toggle (`setLocale(next)`): updates React state immediately, updates `document.documentElement.lang = next`, sets cookie `document.cookie = \`civiclens-lang=${next}; Path=/; Max-Age=31536000; SameSite=Lax${isHttps ? '; Secure' : ''}\`` (append `Secure` when `window.location.protocol === 'https:'` so local HTTP `localhost:3000` still persists cookies properly!).
  - Optionally calls `router.refresh()` so any RSC-rendered labels re-render in sync while client labels flip instantaneously.
- **Dictionary:** `src/lib/i18n/dictionaries.ts` containing strongly-typed `en` and `hi` objects covering nav, hero, KPI band, 3-step strip, sample issue chrome, categories, status badges, preview placeholders, footer, `Local Demo Mode` pill, empty/error states, `/design-system` labels, and report-submission form labels (ready for Phase 6).
- **Numerals & script rules (`D-11`, `D-12`):** Always format counts/KPIs with Western digits (`new Intl.NumberFormat('en-IN')` or `'en-US'`, never `hi-IN-u-nu-deva`), keep `CivicLens` brand wordmark in Latin script, and keep authentic sample report snippets in their original EN/HI/Hinglish text wrapped in `lang="hi"` where Devanagari appears inside `EN` mode.

### 6. Zod Ports & Adapters Seam (`FND-06`)

**Environment schema (`src/lib/env.ts`):**
```ts
import { z } from 'zod';

const EnvSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  DATA_SOURCE: z.enum(['local', 'aws']).default('local'),
  AI_MODE: z.enum(['mock', 'bedrock']).default('mock'),
  STORAGE_MODE: z.enum(['local', 's3']).default('local'),
  AUTH_MODE: z.enum(['local', 'cognito']).default('local'),
  ALLOW_DEMO_FALLBACK: z
    .enum(['true', 'false'])
    .optional()
    .transform((v) => v === 'true'),
});

export type AppEnv = z.infer<typeof EnvSchema>;

export function parseAppEnv(raw: Record<string, string | undefined> = process.env): AppEnv {
  const env = EnvSchema.parse(raw);
  const usingFallback =
    env.DATA_SOURCE === 'local' ||
    env.AI_MODE === 'mock' ||
    env.STORAGE_MODE === 'local' ||
    env.AUTH_MODE === 'local';

  // Fail closed in production unless explicitly permitted
  if (env.NODE_ENV === 'production' && usingFallback && !env.ALLOW_DEMO_FALLBACK) {
    throw new Error(
      'Fail-closed guard: local/mock adapter modes are forbidden in production unless ALLOW_DEMO_FALLBACK=true.',
    );
  }
  return env;
}
```
*Important build-time note:* Do **not** throw during `next build` static analysis if someone builds locally with `NODE_ENV=production` without AWS env vars — validate lazily inside `getPorts()` (at request time) or pass `ALLOW_DEMO_FALLBACK=true` in `.env.local`/build script, and document clearly in `.env.example`! Calling `parseAppEnv()` lazily inside `getPorts()` (and unit-testing it directly with `NODE_ENV='production'`) keeps both safety and DX crisp.

**Ports (`src/core/ports/index.ts`):** All 6 required interfaces per `FND-06`:
1. `IssueRepository` (`getImpactStats`, `listSampleIssues`, `getIssueById`)
2. `ReportRepository` (contract for Phase 3/6 submission & reporter listings)
3. `ModerationRepository` (contract for Phase 9 triage/merge/split/status)
4. `AiPipelinePort` (contract for Phase 6/7 transcribe/classify/embed)
5. `StoragePort` (contract for Phase 2/6 presign/read)
6. `AuthPort` (contract for Phase 3 session/RBAC)

Use a small `AdapterModes` helper returning `{ dataSource, aiMode, storageMode, authMode, isDemoMode: boolean }` so the footer `LocalDemoPill` (`D-15`) renders whenever *any* port runs in `local`/`mock` mode.

**Noise-reduction KPI formula (pure function in `src/core/domain/metrics.ts`):**
```ts
export function computeImpactStats(issues: readonly { evidenceCount: number; wardZone: string }[]): ImpactStats {
  const canonicalIssues = issues.length;
  const totalEvidenceReports = issues.reduce((sum, i) => sum + i.evidenceCount, 0);
  const duplicatesConsolidated = Math.max(0, totalEvidenceReports - canonicalIssues);
  const noiseReductionPercent =
    totalEvidenceReports > 0
      ? Math.round((duplicatesConsolidated / totalEvidenceReports) * 100)
      : 0;
  const activeWards = new Set(issues.map((i) => i.wardZone)).size;
  return {
    canonicalIssues,
    totalEvidenceReports,
    duplicatesConsolidated,
    noiseReductionPercent,
    activeWards,
  };
}
```
Seed Phase 1 with a realistic small Delhi NCR fixture (e.g., 6 sample canonical issues totaling 19–22 evidence reports across Connaught Place, Lajpat Nagar, Rohini, Dwarka, Sector 62 Noida, and Gurugram — yielding ~68–73% noise reduction, including the exact Hero Rajiv Chowk convergence cluster from `01-UI-SPEC.md`). Validate both inputs and returned DTOs with Zod so `FND-06` is provably enforced.

---

## Common Pitfalls & What to Avoid

1. **Installing `eslint@10` with `eslint-config-next@16.5.3`:** Causes peer conflict with `eslint-plugin-react@7.37.5` and `eslint-plugin-jsx-a11y@6.10.2`. **Use `eslint@9.39.5`.**
2. **Installing unpinned `typescript` or `@types/node`:** Resolves `7.1.2` / `26.6.12`. **Pin `typescript@5.9.3` and `@types/node@22.20.8`.**
3. **Passing inline `options={{ ... }}` object literal to `<ReactLenis>`:** `lenis-react.mjs` compares `JSON.stringify(options)` and destroys/recreates the entire Lenis instance on re-render if key ordering or values change. **Hoist `LENIS_OPTIONS` to module scope.**
4. **Dual RAF loops:** Leaving top-level `autoRaf` default (`true`) or omitting `options.autoRaf: false` while running `gsap.ticker` advances scroll twice per frame and causes `ScrollTrigger` drift.
5. **Subscribing `lenis.on('scroll')` inside `SmoothScrollProvider`'s initial `useEffect(..., [])`:** `lenisRef.current?.lenis` is `undefined` on first mount! **Use `<ScrollTriggerSync />` with `useLenis()` inside `<ReactLenis>`.**
6. **`overflow: hidden` on sticky ancestors:** Silently breaks `position: sticky` headers and sidebars. **Always use `overflow-x: clip`.**
7. **Forgetting `data-lenis-prevent` on Radix portals:** `DialogContent`, `SelectContent`, `PopoverContent`, `DropdownMenuContent`, and `SheetContent` portal to `document.body`; attach `data-lenis-prevent` inside the shared `src/components/ui/*.tsx` primitives so every consumer inherits native scrolling automatically.
8. **Devanagari matra clipping:** Wrapping Hindi text in `leading-tight` / `leading-none` clips upper/lower matras (`ि`, `ी`, `ु`, `ू`, `े`, `ै`, `ो`, `ौ`). **Enforce `line-height >= 1.5` for Label/Body and `html[lang="hi"]` Heading/Display.**
9. **Running `shadcn init` after customizing `globals.css`:** CLI v4 overwrites CSS tokens. **Run `init` first, then apply CivicLens OKLCH tokens.**
10. **Boolean modal scroll lock:** Opening a nested Sheet/Popover inside a Dialog and closing the inner overlay re-enables page scrolling behind the outer modal. **Use the ref-counted integer lock in `ModalScrollLockProvider`.**
11. **Forgetting `server-only` on `src/core/adapters/index.ts`:** A Client Component accidentally importing `getPorts()` breaks builds later when AWS SDKs arrive in Phase 2/3. Add `import 'server-only';` on day 1.
12. **Secure cookie on `http://localhost:3000`:** Setting `; Secure` unconditionally prevents the `civiclens-lang` cookie from persisting over HTTP in local dev/E2E. Gate `; Secure` on `window.location.protocol === 'https:'`.
13. **Hydration mismatch on KPI count-up or `reducedMotion`:** Initialize `reducedMotion` as `false` (matching SSR), sync in `useEffect`, and render real SSR KPI numbers in the HTML (animate *from* 0 only after hydration inside `useGSAP()` when motion is allowed, so non-JS/reduced-motion users always see exact real values).

---

## Validation Architecture

`nyquist_validation: true` — establish a fast, zero-AWS Wave 0 Vitest setup in Phase 1 covering `FND-01`–`FND-06`.

### Wave 0 Test Setup

**`vitest.config.ts`:**
```ts
import react from '@vitejs/plugin-react';
import path from 'node:path';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  test: {
    environment: 'jsdom',
    setupFiles: ['./vitest.setup.ts'],
    clearMocks: true,
    restoreMocks: true,
    include: ['src/**/*.test.{ts,tsx}', 'tests/**/*.test.{ts,tsx}'],
    exclude: ['node_modules', '.next', 'e2e'],
  },
});
```

**`vitest.setup.ts`:**
```ts
import '@testing-library/jest-dom/vitest';
import { vi } from 'vitest';

// Stub matchMedia for jsdom (Lenis / SmoothScrollProvider reduced-motion tests)
if (typeof window !== 'undefined' && !window.matchMedia) {
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    value: vi.fn().mockImplementation((query: string) => ({
      matches: false,
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    })),
  });
}

// Stub ResizeObserver for Radix UI / Lenis components in jsdom
if (typeof globalThis.ResizeObserver === 'undefined') {
  globalThis.ResizeObserver = class ResizeObserver {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
}
```
*Note on `server-only` in Vitest:* In unit tests importing `src/core/adapters/index.ts`, mock `server-only` via `vi.mock('server-only', () => ({}))` or a Vitest alias to a tiny empty stub (`resolve.alias['server-only'] = ...`) so server-only factory tests run cleanly under Vitest.

### Phase 1 Test Matrix (`FND-01..06`)

| Req | Verification Layer | Test File / Command | What It Asserts |
|---|---|---|---|
| **FND-01** | Build + Static | `npx tsc --noEmit && npm run lint && npm run build` | Next.js 16 + TS 5.9.3 strict + Tailwind v4 `@theme inline` + `globals.css` tokens + `shadcn` Radix primitives compile cleanly |
| **FND-02** | Unit (jsdom) | `src/components/providers/__tests__/SmoothScrollProvider.test.tsx` | Single `gsap.ticker` add/remove cleanup across Strict Mode remount; respects `prefers-reduced-motion: reduce` by falling back to native rendering; passes `autoRaf: false`, `duration: 1.1`, `wheelMultiplier: 0.9` |
| **FND-03** | Unit (jsdom) | `src/components/providers/__tests__/ModalScrollLockProvider.test.tsx` | Ref-counted lock calls `stop()` only on `0→1`, stays locked on `1→2→1`, calls `start()` only on `1→0`, clamps at `0`; `data-lenis-prevent` present on Radix overlay primitives / sandbox panel |
| **FND-04** | Unit + Smoke | `src/core/domain/__tests__/metrics.test.ts` + HTTP/SSR check | `computeImpactStats` computes exact `canonicalIssues`, `totalEvidenceReports`, `duplicatesConsolidated`, `noiseReductionPercent`, `activeWards` (including 0-issue guard); `/` & `/design-system` + placeholder routes return HTTP 200 |
| **FND-05** | Unit (jsdom) | `src/lib/i18n/__tests__/i18n.test.tsx` | `parseLocale` defaults unknown/missing values to `'en'`; dictionary keys have 100% EN/HI parity; `LanguageToggle` flips `EN ↔ हिं`, updates `document.documentElement.lang`, persists `civiclens-lang` cookie, keeps Western digits & `CivicLens` Latin wordmark |
| **FND-06** | Unit (node/jsdom) | `src/core/__tests__/adapters.test.ts` | `parseAppEnv` validates enums, fails closed when `NODE_ENV=production` + fallback active + `ALLOW_DEMO_FALLBACK` false/absent, allows when `ALLOW_DEMO_FALLBACK=true`; Zod rejects malformed sample issue/stat payloads; `getPorts()` returns local implementations in demo mode |

### Recommended `package.json` Scripts
```json
{
  "scripts": {
    "dev": "next dev",
    "build": "next build",
    "start": "next start",
    "lint": "eslint",
    "typecheck": "tsc --noEmit",
    "test": "vitest run",
    "test:watch": "vitest"
  }
}
```

### Quick Runtime Verification Checklist (Plan Final Task)
- `npm run typecheck && npm run lint && npm test && npm run build` all pass with 0 errors.
- Smoke-check `GET /`, `/design-system`, `/map`, `/dashboard`, `/report`, `/issues/dl-rd-001`, `/moderator`, `/sign-in` return HTTP `200` (zero 404s or SSR errors).
- Visual check: `EN | हिं` switcher updates UI cleanly without matra clipping; `Local Demo Mode` pill appears in footer; nested scroll table and dialog lock work on `/design-system`.

---

## Security Domain (ASVS L1)

| Control Area | Requirement / Threat | Phase 1 Mitigation |
|---|---|---|
| **Fail-closed fallback guard (V14 / V2)** | Accidental production deployment serving mock auth/data | `parseAppEnv()` in `src/lib/env.ts` throws whenever `NODE_ENV === 'production'` and any of `DATA_SOURCE=local`, `AI_MODE=mock`, `STORAGE_MODE=local`, `AUTH_MODE=local` is active unless `ALLOW_DEMO_FALLBACK=true`. |
| **Secret exposure hygiene (V2 / V14)** | Server secrets or AWS ARNs leaking to browser bundle | Phase 1 defines **zero** `NEXT_PUBLIC_*` secrets; `src/core/adapters/index.ts` and `src/lib/env.ts` stay server-only (`import 'server-only'`). Commit `.env.example` only; `.gitignore` ignores `.env*` (except `.env.example`) and `.local-data/`. |
| **Cookie hygiene (V3)** | Cross-site cookie misuse / invalid locale injection | `civiclens-lang` holds only non-sensitive enum `'en' | 'hi'`, validated strictly via `parseLocale()` (allowlist). Set `Path=/; SameSite=Lax; Max-Age=31536000` (and `; Secure` when HTTPS). Not `HttpOnly` because client-side toggle writes it immediately; **never** store auth or role claims in this cookie. |
| **Input & boundary validation (V5)** | Malformed DTOs, unexpected shapes crossing port boundary | All env vars, port inputs, and DTO responses (`ImpactStats`, `SampleIssue`) pass through Zod v4 schemas (`strict()` where appropriate). |
| **XSS & SVG hygiene (V5 / V14)** | Unsafe HTML/SVG injection via sample text or icon mark | Brand mark is a tiny static inline `<svg>` with hardcoded paths (`aria-hidden="true"`). Render all copy, authentic EN/HI/Hinglish snippets, and preview route params via standard React text nodes — **zero** `dangerouslySetInnerHTML`. |
| **Dynamic route param safety (V5)** | `/issues/[id]` accepting arbitrary strings into lookup/DOM | Validate `id` against a strict safe slug/ID Zod schema (`^[a-zA-Z0-9_-]{1,64}$`) before passing to repository lookup; render escaped text only. |
| **Phase 1 non-goals** | Auth/RBAC, CSRF tokens, rate limiting, S3 presigning | Deferred cleanly to Phases 2–3 (Cognito + S3) and Phase 6+ — Phase 1 contains zero state-mutating backend endpoints. |

---

## Sources

### Live Workspace & Registry Verification (HIGH)
- `node --version` (`v26.8.2`), `npm --version` (`12.2.3`), `package.json`, `node_modules/{react,gsap,@gsap/react,lenis}/package.json`
- `node_modules/lenis/dist/{lenis-react.d.ts,lenis-react.mjs,lenis.d.ts,lenis.css}`
- `npm view` live metadata, `scripts`, `engines`, and `peerDependencies` for all 26 Phase 1 packages + `eslint-config-next@16.5.3` transitive plugin peers (`eslint-plugin-react@7.37.5`, `eslint-plugin-jsx-a11y@6.10.2`)

### Context7 Documentation (HIGH)
- `/vercel/next.js` (v16) — `eslint.config.mjs` flat config (`defineConfig`, `globalIgnores`, `eslint-config-next/core-web-vitals`, `eslint-config-next/typescript`), async `cookies()` in RSC, `next/font/google` CSS variables with Tailwind v4 `@theme inline`
- `/shadcn-ui/ui` — CLI v4 `npx shadcn@latest init --base radix`, `RADIX_STYLE` (`radix-ui` unified package + `tw-animate-css` + `shadcn/tailwind.css`)
- `/vitest-dev/vitest` — `vitest.config.ts` with `@vitejs/plugin-react`, `jsdom`, `setupFiles`, `clearMocks`/`restoreMocks`

### Project Canonical Artifacts
- [`01-CONTEXT.md`](file:///Users/akarsh/Desktop/Project_2/.planning/phases/01-project-architecture-and-design-system/01-CONTEXT.md)
- [`01-UI-SPEC.md`](file:///Users/akarsh/Desktop/Project_2/.planning/phases/01-project-architecture-and-design-system/01-UI-SPEC.md)
- [`REQUIREMENTS.md`](file:///Users/akarsh/Desktop/Project_2/.planning/REQUIREMENTS.md)
- [`STACK.md`](file:///Users/akarsh/Desktop/Project_2/.planning/research/STACK.md)
- [`ARCHITECTURE.md`](file:///Users/akarsh/Desktop/Project_2/.planning/research/ARCHITECTURE.md)
- [`GEMINI.md`](file:///Users/akarsh/Desktop/Project_2/GEMINI.md)

---
*Phase 1 research completed: 2026-12-24*
