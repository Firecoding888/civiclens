---
phase: 12
slug: editorial-assets-landing-and-sign-in
milestone: v1.1
title: Editorial Assets, Landing (/) & Sign-In (/sign-in)
status: planned_awaiting_approval
requirements:
  - POL-ASSET-01
  - POL-LAND-01
  - POL-LAND-02
  - POL-AUTH-01
---

# Phase 12 Plan — Editorial Assets, Landing (`/`) & Sign-In (`/sign-in`)

> **Status:** Drafted for review. **No application files modified yet.**  
> **Scope guard:** Visual assets, landing/sign-in presentation, and `ImpactKpiBand` EN↔HI tween-stability fix only. Zero changes to APIs, DB schemas, seeds, auth/RBAC logic, `amplify/`, or `SmoothScrollProvider`.

---

## Objective

Upgrade CivicLens's first-impression surfaces (`/`, `/sign-in`) and all 5 shared seed evidence SVG previews (`public/seed-evidence/*.svg`) into a cohesive, editorial civic-intelligence presentation while honoring `01-UI-SPEC.md` and the single approved `lg+` landing hero `<h1>` exception (`40–44px`).

---

## Locked Constraints Honored

- **Typography lock & single exception:** Keep `14/16/24/36px` and weights `400/600` app-wide. **Approved exception (used here only):** Landing desktop hero `<h1>` at `42px` on `lg+` (`text-[36px] lg:text-[42px] leading-[1.2]`), staying responsive on mobile (`320px+`) with zero horizontal/vertical overflow in both `EN` and `हिं` (`html[lang="hi"]` maintains `line-height: 1.5`).
- **Card overflow safety (Refinement #1):** Never add `overflow-clip` to the shared `Card` primitive; only explicit media/SVG frames clip rounded corners.
- **Animation performance (Refinement #3):** Prefer CSS transitions (`transform`/`opacity`/`border-color`/`box-shadow`, `motion-safe:` guarded), preserve single Lenis/GSAP RAF loop, zero new animation libraries. *(Note: Centralizing `gsap.registerPlugin` and pausing off-screen hero pulse remain scoped to Phase 15 `POL-MOT-01`/`POL-MOT-02`.)*
- **Western numerals & Devanagari safety:** Preserve `0–9` numerals with `tabular-nums` and `leading-[1.5]` for Hindi text.
- **External SVG compatibility:** Files loaded via `<img src="/seed-evidence/*.svg">` cannot inherit document CSS custom properties, so SVG files use the exact palette hex equivalents matching `src/app/globals.css`.

---

## Execution Plan (4 Focused Tasks)

### Task 1 — Upgrade All 5 Seed Evidence SVG Illustrations (`POL-ASSET-01`)

**Files (keep exact filenames so seed/DTO paths never change):**
- `public/seed-evidence/pothole-preview.svg`
- `public/seed-evidence/drainage-preview.svg`
- `public/seed-evidence/garbage-preview.svg`
- `public/seed-evidence/streetlight-preview.svg`
- `public/seed-evidence/water-leak-preview.svg`

**Design direction:**
- Full-bleed `viewBox="0 0 480 300"` architectural editorial civic illustrations (remove outer nested card frame, `system-ui` caption bar, tiny baked-in badge pills, and wireframe `"Local Preview"` footer text so SVGs render cleanly inside any thumbnail or preview frame without fighting surrounding UI chrome).
- Consistent light editorial grid/perspective motifs, layered linear gradients, soft geometric shadows, and crisp linework mapped strictly to CivicLens's palette:
  - Canvas/highlights: `#F8FAFC`, `#FFFFFF`, `#E2E8F0`
  - Navy structure: `#0F1E3A`, `#334155`, `#64748B`
  - Mint secondary: `#EAF7F2`, `#CBE9DE`, `#115E48`
  - Primary blue (water/drainage): `#EFF6FF`, `#BFDBFE`, `#1D4ED8`
  - Civic orange accent (urgency/fault cues): `#FFF7ED`, `#FED7AA`, `#C2410C`
- Preserve `<title>` and `role="img" aria-label="..."` on every SVG for accessibility.
- Verify valid XML/SVG syntax (and confirm no external URLs, scripts, or embedded fonts).

---

### Task 2 — Landing Hero Backdrop, Eyebrow & `lg+` `42px` Exception (`POL-LAND-01`)

**Files:**
- Modify `src/app/globals.css`:
  - Add pure-CSS `.civic-hero-backdrop` helper class: subtle radial mint + soft primary-blue wash overlaid on a faint hairline architectural grid fading cleanly into `--background` (pure CSS gradients, zero JS/assets).
- Modify `src/lib/i18n/dictionaries.ts`:
  - Add `hero.eyebrow` (`EN`: `'Delhi NCR · Evidence-to-Accountability'`, `HI`: `'दिल्ली एनसीआर · साक्ष्य से जवाबदेही'`).
- Modify `src/components/landing/LandingSections.tsx`:
  - Apply `.civic-hero-backdrop` on Section 1 (`<section>` with `relative overflow-x-clip border-b border-border/60`).
  - Render concise eyebrow pill above `<h1>` (`rounded-full border border-[var(--mint-border)] bg-[var(--mint)]/85 px-3 py-1 text-[14px] leading-[1.5] font-semibold text-[var(--mint-ink)]`).
  - Apply approved desktop hero `<h1>` exception: `text-[36px] lg:text-[42px] leading-[1.2] font-semibold tracking-tight text-foreground break-words` *(keeps responsive `36px` below `lg`; Hindi mode inherits `leading-[1.5]` from `globals.css`)*.
  - Refine Section 3 (`steps`) and Section 4 (`sampleIssues`) card cadence:
    - Ensure uniform `flex h-full flex-col` + `mt-auto` footer alignment.
    - Quiet neutral category/jurisdiction pills (`bg-muted/60 text-muted-foreground border-border`) so semantic `Status` pills stand out immediately.
    - Subtle CSS hover transitions (`transition-[border-color,box-shadow,transform] motion-safe:hover:-translate-y-0.5` on interactive cards only — zero extra GSAP).

---

### Task 3 — Convergence Connector Spine & `ImpactKpiBand` EN↔HI Fix (`POL-LAND-02`)

**Files:**
- Modify `src/components/landing/HeroConvergencePreview.tsx`:
  - Add crisp visual convergence rail connecting the 3 incoming multilingual snippets into the canonical mint issue card (left hairline rail + active snippet indicator + clean funnel connector SVG/CSS lines with CSS color transitions).
  - Keep `EN` / `हिं · HI` / `Hinglish` original snippets untouched (`01-UI-SPEC.md` `D-11`).
  - Refine mobile wrapping on card header/footer badges so `320px–390px` viewports stay uncluttered.
  - Keep `.convergence-pulse-dot` intact for Phase 15 (`POL-MOT-02`).
- Modify `src/components/landing/ImpactKpiBand.tsx`:
  - **Fix EN↔HI count-up reset:** Store `formatNumber` in a ref (`formatNumberRef.current = formatNumber`) and track whether a given stats snapshot already animated via a ref (`animatedStatsKeyRef`), removing `formatNumber` from `useGSAP` `dependencies`. Toggling `EN ↔ हिं` updates displayed text immediately without resetting counters to `0` or re-running the tween.
  - Reuse `CALLOUT_BANNER_STYLES.error` from `@/lib/civic-styles` for the error state banner.
  - Upgrade KPI cards with `shadow-[var(--shadow-card)]` and clean hairline framing (`border-[var(--mint-border)] bg-card`).
- Create `src/components/landing/__tests__/landing-polish.test.tsx`:
  - Verify `LandingSections` renders `hero.eyebrow`, approved `lg:text-[42px]` hero `<h1>`, and step/sample cards in EN & HI.
  - Verify `ImpactKpiBand` preserves final values and does **not** re-trigger `gsap.to` when switching `EN ↔ हिं`.
  - Verify `HeroConvergencePreview` updates active snippet state cleanly on selection.

---

### Task 4 — Sign-In (`/sign-in`) Split-Card Editorial Polish (`POL-AUTH-01`)

**Files:**
- Modify `src/app/sign-in/page.tsx`:
  - Apply subtle `.civic-hero-backdrop` on `<main>` wrapper so `/sign-in` connects visually to `/` with zero layout change (`id="main-content" tabIndex={-1}` preserved).
- Modify `src/components/auth/SignInClient.tsx`:
  - Elevate auth card surface (`shadow-[var(--shadow-card-hover)]` with subtle top visual header rhythm) and refine local demo personas panel with soft mint gradient wash (`bg-gradient-to-b from-[var(--mint)]/85 to-[var(--mint)]/45 border-[var(--mint-border)]`).
  - Clarify disabled-Cognito vs instant-persona framing in local mode (subtle muted visual tone on disabled credential fields so evaluators immediately read the active demo persona cards without confusion).
  - Add restrained CSS hover polish on persona cards (`transition-[border-color,box-shadow,transform] motion-safe:hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-[var(--shadow-card)]`), preserving `min-h-12` tap target and keyboard focus rings.
  - Preserve **100%** of Cognito sign-in/up/confirm, `/api/auth/persona`, `sanitizeNextPath`, error messages, and `data-testid` attributes.

---

## Verification Criteria (Phase 12 Exit Gate)

Before marking Phase 12 complete and pausing for user review:
1. All 5 `public/seed-evidence/*.svg` parse cleanly as valid SVG, contain `<title>` + `aria-label`, and contain zero `"Local Preview"` wireframe footer text or external links.
2. Landing hero `<h1>` uses `text-[36px] lg:text-[42px]` (the single approved v1.1 exception) with no other font-size drift anywhere in the repo.
3. `ImpactKpiBand` passes test confirming `EN ↔ हिं` toggle does not reset values to `0` or re-run the GSAP count-up tween.
4. `git diff --name-only amplify/ src/app/api/ src/core/ports/ src/core/adapters/ src/core/domain/` is **empty**.
5. All checks pass cleanly:
   - `npm run typecheck`
   - `npm run typecheck:amplify`
   - `npm run lint`
   - `npm test`
   - `npm run build`
6. Create `12-VERIFICATION.md`, commit strictly scoped Phase 12 files, and **stop for user review and approval before Phase 13**.

---

## Risks & Mitigations

| Risk | Mitigation |
|---|---|
| `42px` hero `<h1>` wraps awkwardly or causes horizontal overflow in Hindi (`हिं`) or narrow laptops (`1024px`) | Keep `36px` below `lg` (`1024px`), cap line length with balanced column width, keep `leading-[1.5]` on `html[lang="hi"]`, add `break-words`. Verified in Chromium in Phase 15 (`POL-VER-03`). |
| SVG evidence previews look cropped inside `h-28`/`h-36`/`h-44` `object-cover` containers on `/map`, `/moderator`, `/issues/[id]` | Compose all 5 SVGs with centered focal geometry inside `480×300` safe margins (`x: 60–420`, `y: 40–260`) so even `object-cover` crops stay balanced until Phase 14 refines SVG framing (`object-contain`). |
| `ImpactKpiBand` test depends on mocking `gsap` / `ScrollTrigger` | Keep `vi.mock('gsap', ...)` cleanly isolated inside `landing-polish.test.tsx` without mutating global Vitest config. |
| Existing `SignInClient.test.tsx` queries text/roles/testids | Preserve every existing label, `role`, `data-testid`, and submit handler verbatim. |
