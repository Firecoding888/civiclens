# Phase 1: Project Architecture and Design System - Context

**Gathered:** 2026-12-24
**Status:** Ready for planning

<domain>
## Phase Boundary

Establish the Next.js 16 (`16.5.3` App Router) foundation, CivicLens OKLCH design tokens, `Noto Sans Devanagari` + editorial font pairing, single-RAF Lenis + GSAP smooth scrolling (`SmoothScrollProvider`), native nested-scroll guards (`data-lenis-prevent`, ref-counted modal scroll lock, `overflow: clip`), bilingual `EN` / `हिन्दी` UI microcopy toggle, public showcase landing page (`/`), shared app shell and preview routes for upcoming phases, a lightweight `/design-system` sandbox route, and the strict Zod-validated Ports & Adapters seam (`DATA_SOURCE`, `AI_MODE`, `STORAGE_MODE`, `AUTH_MODE`).

Delivers requirements: `FND-01`, `FND-02`, `FND-03`, `FND-04`, `FND-05`, `FND-06`.

*Out of scope for Phase 1:* Live AWS Amplify Gen 2 provisioning (Phase 2), Cognito auth flows & PostgreSQL migrations/full seed (Phase 3), full Resident Dashboard tables/KPIs (Phase 4), live MapLibre map & Analyst drawer (Phase 5), AI reporting flow (Phase 6), duplicate scoring engine (Phase 7), Evidence Timeline (Phase 8), Moderator Dashboard (Phase 9).

</domain>

<decisions>
## Implementation Decisions

### Landing Page Layout & Narrative
- **D-01:** Hero at `/` uses a **split layout with live convergence preview** — left column holds the editorial headline, concise value prop, and CTAs; right column renders an interactive preview card showing 3 resident reports (mixing EN/HI/Hinglish) converging into 1 canonical civic issue.
- **D-02:** Landing page follows a **focused 5-section arc**: (1) Split Hero, (2) Live Impact KPI band (computed duplicate noise-reduction impact stats from repository adapter), (3) How Evidence-to-Accountability Works (3-step scroll strip), (4) Sample Delhi NCR Issue preview cards, and (5) Clean CTA footer.
- **D-03:** Hero CTAs prioritize public discovery first: **Primary (blue):** `Explore Intelligence Map` → `/map`; **Secondary (outline):** `Sign In / Report Issue` → `/sign-in` (or `/report` preview in Phase 1).
- **D-04:** GSAP + ScrollTrigger motion intensity is **subtle & civic** — smooth fade/rise reveals, gentle hero convergence pulse, and animated number count-up on the Live Impact KPI band. Wrap animations in `useGSAP()`, synchronize Lenis via a single `gsap.ticker` loop (`autoRaf: false`, `ScrollTrigger.update`), and disable motion cleanly under `prefers-reduced-motion`.

### Visual Identity & Typography Pairing
- **D-05:** Load typography via `next/font/google`: **`Fraunces`** (editorial serif display headings), **`Plus Jakarta Sans`** (clean UI body & tables), and **`Noto Sans Devanagari`** (Hindi fallback, `latin` + `devanagari` subsets, `line-height >= 1.5` to prevent matra clipping).
- **D-06:** Surface separation uses **crisp hairline borders + whisper-soft ambient shadow** — clean white primary cards with subtle 1px slate borders, delicate lift on hover, and mint-green secondary callout surfaces paired with deep navy typography, blue primary actions, and orange accent actions.
- **D-07:** Corner-radius scale uses **generous modern curves**: `rounded-2xl` (16px) for cards, `rounded-xl` (12px) for inputs and buttons, and `rounded-full` pill badges for categories and statuses.
- **D-08:** Theme scope is **light-only for v1** (no dark mode toggle in Phase 1), paired with a **minimal geometric SVG aperture/pin mark** beside the deep navy `CivicLens` wordmark (blue + mint lens-pin icon).

### Bilingual EN / हिन्दी Toggle Behavior
- **D-09:** Language switcher is a **compact segmented pill (`EN | हिं`)** placed directly in the sticky top header so it remains reachable on both desktop and mobile without nesting inside a dropdown.
- **D-10:** Language state persists via **cookie + React Context** (SSR-consistent, zero URL prefix churn, prevents hydration flash, compatible with Amplify Hosting SSR).
- **D-11:** Always use **Western numerals (`0–9`)** in both languages. In `हिं` mode, translate all UI chrome, navigation, hero copy, impact labels, report submission labels, categories, and status badges; keep sample report titles in their authentic original EN/HI/Hinglish text.
- **D-12:** First-visit default language is always **English (`EN`)**, and the brand wordmark stays in Latin script (`CivicLens`) in both language modes.

### App Shell & Phase 1 Route Links
- **D-13:** Public routes (`/`, `/design-system`, public previews) use a **clean sticky top bar** (`overflow: clip` on sticky ancestors). Also scaffold the reusable **Dashboard shell (`sidebar + sticky header`)** establishing the visual design system for Phases 4–9 authenticated views without cluttering the landing canvas.
- **D-14:** Links to routes implemented in later phases (`/map`, `/dashboard`, `/report`, `/issues/[id]`, `/moderator`, `/sign-in`) resolve to **styled preview placeholder routes** showing which upcoming phase owns the feature — zero 404s and ready to swap cleanly as Phases 3–9 ship.
- **D-15:** When any port runs in fallback/mock mode (`DATA_SOURCE=local`, `AI_MODE=mock`, `STORAGE_MODE=local`, `AUTH_MODE=local`), display a **subtle `Local Demo Mode` status pill** in the footer/header rather than a blocking top warning ribbon.
- **D-16:** Include a **lightweight `/design-system` sandbox route** (visible in dev/demo) showcasing OKLCH color tokens, typography scale (including Hindi matra line-height checks), shadcn/ui Radix primitives, pill badges, a ref-counted modal scroll lock check, and a bounded `data-lenis-prevent` scrollable table/panel.

### Claude's Discretion
- Exact OKLCH numeric values for the white/navy/blue/mint/orange palette tokens as long as contrast meets WCAG AA and matches the CivicLens design direction.
- Exact micro-copy phrasing for the English and Hindi dictionary entries and the 3 sample convergence reports used on `/` before Phase 3's full Delhi NCR seed dataset lands.
- Internal folder layout under `src/` (e.g., `src/core/ports/`, `src/core/adapters/`, `src/lib/i18n/`, `src/components/providers/`, `src/components/layout/`, `src/components/ui/`) and exact Zod schema/error envelope conventions for `FND-06`.
- Exact ESLint flat-config ruleset (`eslint@10` with fallback to `eslint@9.39.5` only if peer warnings occur) and `.gitignore` entries.

</decisions>

<canonical_refs>
## Canonical References

**Downstream agents MUST read these before planning or implementing.**

### Project Scope & Requirements
- `.planning/PROJECT.md` — CivicLens product vision, target users, constraints, and core value
- `.planning/REQUIREMENTS.md` — `FND-01` through `FND-06` exact acceptance requirements
- `.planning/ROADMAP.md` — Phase 1 goal, mode (`mvp`), UI hint, and success criteria

### Architecture, Stack & Pitfall Constraints
- `.planning/research/SUMMARY.md` — Reconciled stack pins, Ports & Adapters env flags, single-RAF Lenis+GSAP rules, Amplify SSR constraints, and phase ordering
- `.planning/research/STACK.md` — Package versions, `typescript@^5.9.3` pin, `shadcn@4.24.1 --base radix`, Tailwind v4 `@theme inline`, `tw-animate-css`, `sonner`
- `.planning/research/ARCHITECTURE.md` — Hexagonal Ports & Adapters contract design and module boundaries
- `.planning/research/PITFALLS.md` — Lenis/GSAP dual-RAF drift, nested scroll traps, `overflow: hidden` breaking `position: sticky`, Hindi matra clipping, Amplify bundle pitfalls
- `GEMINI.md` — Active workspace rules and pinned technical constraints

</canonical_refs>

<code_context>
## Existing Code Insights

### Reusable Assets
- `package.json` — Already contains `@gsap/react` (`^2.1.2`), `gsap` (`^3.15.1`), and `lenis` (`^1.3.32`); preserve these exact dependencies without adding duplicate animation/scroll libraries.
- `node_modules/lenis` — Version `1.3.32` provides `lenis/react` (`ReactLenis`), `lenis/dist/lenis.css`, native `respectReducedMotion: true` default, `stopInertiaOnNavigate: true`, and `allowNestedScroll`.

### Established Patterns
- No `src/`, `app/`, `tsconfig.json`, `next.config.*`, or `.gitignore` exist yet — Phase 1 scaffolds the Next.js 16 project in-place while keeping `.planning/`, `.agent/`, `GEMINI.md`, and pre-installed packages intact.
- Pin `typescript@^5.9.3` (do NOT upgrade to `7.x`) and `@types/node@^22.20.8` to stay compatible with `eslint-config-next@16.5.3` and Amplify Lambda runtime.

### Integration Points
- `src/components/providers/SmoothScrollProvider.tsx` fulfills both `FND-02` and the user's earlier explicit Lenis smooth-scrolling request (`lenis/react`, `lenis/dist/lenis.css`, `duration: ~1.1`, `wheelMultiplier: ~0.9`, single `gsap.ticker` RAF with `autoRaf: false`, `ScrollTrigger.update`, Strict Mode safe, `prefers-reduced-motion`).
- `src/app/layout.tsx` wires `next/font/google` (`Fraunces`, `Plus Jakarta Sans`, `Noto Sans Devanagari`), cookie-backed i18n provider, `SmoothScrollProvider`, and `sonner` `<Toaster />`.
- `src/core/ports/` + `src/core/adapters/` establish the typed Ports & Adapters boundary (`DATA_SOURCE`, `AI_MODE`, `STORAGE_MODE`, `AUTH_MODE`) that Phases 2–9 plug into without changing UI imports.

</code_context>

<specifics>
## Specific Ideas

- Earlier explicit user requirements for `SmoothScrollProvider`:
  - Path: `src/components/providers/SmoothScrollProvider.tsx`
  - Imports: `import { ReactLenis } from "lenis/react"` and `import "lenis/dist/lenis.css"`
  - Tuning: smooth wheel scrolling, `duration` around `1.1` seconds, `wheelMultiplier` around `0.9`
  - Single RAF loop compatible with GSAP `ScrollTrigger` (no duplicate `requestAnimationFrame` loops)
  - Respect `prefers-reduced-motion`, handle Next.js App Router + React Strict Mode cleanly, and preserve native nested scrolling in tables, dropdowns, modals, and dashboard panels.
- Because Phase 1 has `**UI hint**: yes`, consider running `/gsd-ui-phase 1` before or alongside planning if a formal `UI-SPEC.md` contract is desired.

</specifics>

<deferred>
## Deferred Ideas

None — discussion stayed within phase scope.

</deferred>

---

*Phase: 1-Project Architecture and Design System*
*Context gathered: 2026-12-24*
