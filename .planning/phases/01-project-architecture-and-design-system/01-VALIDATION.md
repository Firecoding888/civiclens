---
phase: 1
slug: project-architecture-and-design-system
status: draft
nyquist_compliant: true
wave_0_complete: false
created: 2026-12-24
---

# Phase 1 — Validation Strategy

> Per-phase validation contract for feedback sampling during execution.

---

## Test Infrastructure

| Property | Value |
|----------|-------|
| **Framework** | Vitest `5.1.2` + `@vitejs/plugin-react@6.4.0` + `jsdom@31.3.0` + `@testing-library/react@16.3.3` + `@testing-library/jest-dom@8.0.0` |
| **Config file** | `vitest.config.ts` + `vitest.setup.ts` (none yet — Wave 0 creates both) |
| **Quick run command** | `npm test -- --run` (or `npx vitest run <file>`) |
| **Full suite command** | `npm run typecheck && npm run lint && npm test && npm run build` |
| **Estimated runtime** | ~15–25 seconds (unit suite < 5s) |

---

## Sampling Rate

- **After every task commit:** Run `npx vitest run <related-test-file>` (or `npm run typecheck` for config/UI-only steps)
- **After every plan wave:** Run `npm run typecheck && npm run lint && npm test`
- **Before `/gsd-verify-work`:** Full suite green (`typecheck` + `lint` + `test` + `build`) plus HTTP 200 smoke checks across all Phase 1 routes
- **Max feedback latency:** 25 seconds

---

## Per-Task Verification Map

| Req ID | Behavior | Test Type | Automated Command | File Exists | Status |
|--------|----------|-----------|-------------------|-------------|--------|
| FND-01 | Next.js 16 + TS 5.9.3 + Tailwind v4 OKLCH tokens + shadcn Radix primitives compile cleanly | build / static | `npm run typecheck && npm run lint && npm run build` | ❌ Wave 0 | ⬜ pending |
| FND-02 | Single-RAF `SmoothScrollProvider` (`autoRaf: false`, `duration: 1.1`, `wheelMultiplier: 0.9`, `gsap.ticker` cleanup, `prefers-reduced-motion`) | unit (jsdom) | `npx vitest run src/components/providers/__tests__/SmoothScrollProvider.test.tsx` | ❌ Wave 0 | ⬜ pending |
| FND-03 | Ref-counted `ModalScrollLockProvider` (`0→1` stop, `1→2→1` hold, `1→0` start, clamp `0`) + `data-lenis-prevent` on overlays/panels | unit (jsdom) | `npx vitest run src/components/providers/__tests__/ModalScrollLockProvider.test.tsx` | ❌ Wave 0 | ⬜ pending |
| FND-04 | `computeImpactStats` accuracy + 0-issue guard; `/` + `/design-system` + preview routes render HTTP 200 | unit + smoke | `npx vitest run src/core/domain/__tests__/metrics.test.ts` | ❌ Wave 0 | ⬜ pending |
| FND-05 | `parseLocale` fallback, 100% EN/HI dictionary parity, `LanguageToggle` flips `html[lang]` + cookie, Western numerals, Latin `CivicLens` wordmark | unit (jsdom) | `npx vitest run src/lib/i18n/__tests__/i18n.test.tsx` | ❌ Wave 0 | ⬜ pending |
| FND-06 | `parseAppEnv` fail-closed guard (`NODE_ENV=production` + fallback without `ALLOW_DEMO_FALLBACK=true`), Zod DTO validation, local adapter factory | unit (node/jsdom) | `npx vitest run src/core/__tests__/adapters.test.ts` | ❌ Wave 0 | ⬜ pending |

*Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky*

---

## Wave 0 Requirements

- [ ] `vitest.config.ts` — jsdom env, `@` alias, `server-only` alias stub, `setupFiles`
- [ ] `vitest.setup.ts` — `@testing-library/jest-dom/vitest`, `window.matchMedia`, and `ResizeObserver` stubs
- [ ] `src/components/providers/__tests__/SmoothScrollProvider.test.tsx` — covers `FND-02`
- [ ] `src/components/providers/__tests__/ModalScrollLockProvider.test.tsx` — covers `FND-03`
- [ ] `src/core/domain/__tests__/metrics.test.ts` — covers `FND-04`
- [ ] `src/lib/i18n/__tests__/i18n.test.tsx` — covers `FND-05`
- [ ] `src/core/__tests__/adapters.test.ts` — covers `FND-06`
- [ ] Framework install: `vitest@5.1.2 @vitejs/plugin-react@6.4.0 vite@8.4.6 @testing-library/react@16.3.3 @testing-library/jest-dom@8.0.0 jsdom@31.3.0`

---

## Manual-Only Verifications

| Behavior | Requirement | Why Manual | Test Instructions |
|----------|-------------|------------|-------------------|
| Visual Devanagari matra legibility & no clipping | FND-01, FND-05 | Subpixel font glyph rendering cannot be asserted reliably in jsdom | Open `/design-system`, toggle `EN | हिं`, inspect `कि की कु कू के कै को कौ प्र क्ष ज्ञ` and wrapped Hindi hero headline |
| Live smooth wheel scroll + native nested scrolling inside table/modal | FND-02, FND-03 | Real wheel inertia & browser compositor behavior require a live browser | Scroll `/` smoothly, open `/design-system`, wheel-scroll inside the `320px` `data-lenis-prevent` table and inside the preview modal without moving the background page |
| Subtle GSAP fade/rise & KPI count-up + reduced-motion disable | FND-04, FND-02 | Real animation timing & OS media preference toggle | View `/` normally, then enable `prefers-reduced-motion: reduce` in DevTools Rendering and verify instant final states |

---

## Validation Sign-Off

- [x] All tasks have `<automated>` verify or Wave 0 dependencies
- [x] Sampling continuity: no 3 consecutive tasks without automated verify
- [x] Wave 0 covers all MISSING references
- [x] No watch-mode flags
- [x] Feedback latency < 25s
- [x] `nyquist_compliant: true` set in frontmatter

**Approval:** approved 2026-12-24
