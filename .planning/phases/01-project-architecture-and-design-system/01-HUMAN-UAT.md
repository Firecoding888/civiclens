---
status: partial
phase: 01-project-architecture-and-design-system
source: [01-VERIFICATION.md]
started: 2026-12-24T08:15:00Z
updated: 2026-12-24T08:15:00Z
---

## Current Test

[awaiting human testing]

## Tests

### 1. Visual Devanagari matra legibility & no clipping
expected: Open `/design-system`, toggle `EN | हिं`, and confirm `कि की कु कू के कै को कौ प्र क्ष ज्ञ` plus wrapped Hindi hero/section headlines render clearly with zero upper or lower matra clipping.
result: [pending]

### 2. Live smooth wheel scroll & native nested scrolling
expected: Run `npm run dev`, scroll `/` smoothly (Lenis `duration: 1.1`, `wheelMultiplier: 0.9`), then open `/design-system` and wheel-scroll inside the `320px` `data-lenis-prevent` table and inside the preview modal (`Open Preview Modal`) without scrolling the background page.
result: [pending]

### 3. Subtle GSAP motion & `prefers-reduced-motion` fallback
expected: View `/` normally to confirm subtle fade/rise reveals, gentle convergence pulse, and KPI count-up; then enable `prefers-reduced-motion: reduce` in browser DevTools Rendering and confirm instant final visible states (`71%`, `opacity: 1`, zero motion drift).
result: [pending]

## Summary

total: 3
passed: 0
issues: 0
pending: 3
skipped: 0
blocked: 0

## Gaps
