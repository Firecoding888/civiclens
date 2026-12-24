---
status: partial
phase: 04-resident-dashboard
source: [04-VERIFICATION.md]
started: 2026-12-24T13:41:00Z
updated: 2026-12-24T13:41:00Z
---

## Current Test

[awaiting browser visual check]

## Tests

### 1. Visual layout, Hindi matra spacing, and `EN | हिं` toggle (`RES-01`)
expected: Sign in as the Resident demo persona on `/sign-in` (`Aarav Mehta`), land on `/dashboard`, confirm 4 KPI cards (`20 / 21 / 7 / 3`), quiet mint Civic Impact strip (`63%`), clean white cards with hairline borders, toggle `EN | हिं`, and verify Devanagari labels/titles render cleanly with zero matra clipping.
result: [pending]

### 2. Nested native scroll & sticky `<thead>` (`RES-03`)
expected: Wheel-scroll inside `My Reports` / `Followed / Confirmed Issues` (`max-h-[420px]`) and inside `Recent Evidence Activity Feed` without moving the background page, and confirm the table header stays pinned at the top while rows scroll underneath.
result: [pending]

### 3. GSAP entrance & `prefers-reduced-motion` (`RES-01`)
expected: Subtle entrance fade plays on load, and switching DevTools Rendering to `prefers-reduced-motion: reduce` yields instant visible state with zero motion drift.
result: [pending]

### 4. Mobile `375px–390px` touch targets & overflow (`RES-01`, `RES-03`)
expected: Zero horizontal page overflow; filter controls, tabs, and mobile menu trigger meet `48px` hit targets cleanly.
result: [pending]

## Summary

total: 4
passed: 0
issues: 0
pending: 4
skipped: 0
blocked: 0

## Gaps
