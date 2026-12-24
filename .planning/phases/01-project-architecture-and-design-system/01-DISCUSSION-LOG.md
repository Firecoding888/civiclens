# Phase 1: Project Architecture and Design System - Discussion Log

> **Audit trail only.** Do not use as input to planning, research, or execution agents.
> Decisions are captured in CONTEXT.md — this log preserves the alternatives considered.

**Date:** 2026-12-24
**Phase:** 1-Project Architecture and Design System
**Areas discussed:** Landing page layout & narrative, Visual identity & typography pairing, Bilingual EN / हिन्दी toggle behavior, App shell & Phase 1 route links

---

## Landing page layout & narrative

### Q1: Hero section layout at `/`
| Option | Description | Selected |
|--------|-------------|----------|
| Split hero with live convergence preview | Left editorial headline + CTAs, right interactive card showing 3 resident reports (EN/HI) merging into 1 canonical issue | ✓ |
| Centered editorial hero | Full-width headline, dual CTAs, and clean stat strip underneath | |
| Compact dashboard-style hero | Tighter intro leading directly into a live-looking issue feed and Delhi NCR summary strip above the fold | |
| You decide | Let agent decide | |

**User's choice:** Split hero with live convergence preview
**Notes:** Recommended option selected.

### Q2: Section flow following the hero
| Option | Description | Selected |
|--------|-------------|----------|
| Focused 5-section arc | Hero, Live Impact KPI band, How Evidence-to-Accountability works (3-step scroll strip), Sample Delhi NCR Issue preview cards, and clean CTA footer | ✓ |
| Deep editorial walkthrough | Longer scroll narrative adding Before/After duplicate noise comparison, bilingual AI showcase, and persona tabs | |
| Minimal product landing | Just Hero, Impact Stats, and clean 3-column feature grid | |
| You decide | Let agent decide | |

**User's choice:** Focused 5-section arc
**Notes:** Recommended option selected.

### Q3: Primary and secondary hero CTAs
| Option | Description | Selected |
|--------|-------------|----------|
| Explore Intelligence Map + Sign In / Report Issue | Primary blue to map, secondary outline to sign-in/report — public discovery first | ✓ |
| Report an Issue + Explore Map | Primary orange leads with resident action | |
| Open Resident Demo + Explore Map | Optimized for quick evaluator walkthroughs | |
| You decide | Let agent decide | |

**User's choice:** Explore Intelligence Map + Sign In / Report Issue
**Notes:** Recommended option selected.

### Q4: GSAP + ScrollTrigger motion intensity
| Option | Description | Selected |
|--------|-------------|----------|
| Subtle & civic | Smooth fade/rise reveals, gentle hero convergence pulse, animated KPI count-up (auto-disabled on reduced motion) | ✓ |
| Ultra-minimal | Crisp opacity transitions only, static KPI numbers | |
| Expressive editorial | Pinned ScrollTrigger choreography plus parallax accents | |
| You decide | Let agent decide | |

**User's choice:** Subtle & civic
**Notes:** Recommended option selected.

---

## Visual identity & typography pairing

### Q1: Editorial heading + UI body font pairing
| Option | Description | Selected |
|--------|-------------|----------|
| Fraunces + Plus Jakarta Sans + Noto Sans Devanagari | Editorial civic warmth paired with crisp dashboard legibility | ✓ |
| Newsreader + Inter + Noto Sans Devanagari | Authoritative public-journalism feel | |
| Instrument Serif + DM Sans + Noto Sans Devanagari | Modern high-contrast design-studio aesthetic | |
| You decide | Let agent decide | |

**User's choice:** Fraunces + Plus Jakarta Sans + Noto Sans Devanagari
**Notes:** Recommended option selected.

### Q2: Card elevation and surface separation
| Option | Description | Selected |
|--------|-------------|----------|
| Crisp hairline borders + whisper-soft ambient shadow | Clean white cards with subtle 1px slate borders, delicate hover lift, mint-green callout surfaces | ✓ |
| Flat architectural | Zero shadows, purely 1px borders and subtle background tints | |
| Elevated soft-UI | Stronger diffused shadows and borderless floating cards | |
| You decide | Let agent decide | |

**User's choice:** Crisp hairline borders + whisper-soft ambient shadow
**Notes:** Recommended option selected.

### Q3: Corner-radius scale
| Option | Description | Selected |
|--------|-------------|----------|
| Generous modern curves | 16px (`rounded-2xl`) cards, 12px (`rounded-xl`) inputs/buttons, pill badges (`rounded-full`) | ✓ |
| Balanced sharp-soft | 12px (`rounded-xl`) cards, 8px (`rounded-lg`) controls, subtle pill badges | |
| Extra-rounded friendly | 24px (`rounded-3xl`) hero/feature cards, full-pill buttons across app | |
| You decide | Let agent decide | |

**User's choice:** Generous modern curves
**Notes:** Recommended option selected.

### Q4: Theme scope and brand mark
| Option | Description | Selected |
|--------|-------------|----------|
| Light-only v1 + minimal geometric SVG aperture/pin mark | Deep navy wordmark with blue+mint lens-pin icon; avoids half-baked dark mode | ✓ |
| Light default + dark-ready CSS tokens | Same minimal SVG mark, keeps tokens dark-ready without toggle | |
| Include light/dark theme toggle in Phase 1 | Both themes designed and verified across all tokens immediately | |
| You decide | Let agent decide | |

**User's choice:** Light-only v1 + minimal geometric SVG aperture/pin mark
**Notes:** Recommended option selected.

---

## Bilingual EN / हिन्दी toggle behavior

### Q1: Language toggle placement and style
| Option | Description | Selected |
|--------|-------------|----------|
| Compact segmented pill `EN | हिं` in sticky top header | Always reachable on desktop & mobile without dropdown nesting | ✓ |
| Globe dropdown selector | Scales cleanly for future regional languages | |
| Header pill on desktop + drawer/footer toggle on mobile | Keeps narrow mobile headers ultra-clean | |
| You decide | Let agent decide | |

**User's choice:** Compact segmented pill `EN | हिं` in sticky top header
**Notes:** Recommended option selected.

### Q2: Language persistence mechanism
| Option | Description | Selected |
|--------|-------------|----------|
| Cookie + React Context | SSR-consistent, zero URL churn, avoids hydration flash, works cleanly with Amplify SSR | ✓ |
| localStorage + React Context | Client-only state, brief EN default on SSR paint | |
| URL query/path prefix (`/en`, `/hi`) | Shareable localized links, adds App Router/Amplify routing complexity | |
| You decide | Let agent decide | |

**User's choice:** Cookie + React Context
**Notes:** Recommended option selected.

### Q3: Numerals and sample landing card translation
| Option | Description | Selected |
|--------|-------------|----------|
| Western numerals (`0–9`) + translate UI chrome only | Translate chrome/hero/impact labels/categories/statuses; keep sample report titles in authentic EN/HI/Hinglish original text | ✓ |
| Western numerals + translate UI chrome and sample cards | Full Hindi showcase experience on home page | |
| Devanagari numerals (`०–९`) + translate UI chrome and sample cards | Devanagari numerals in Hindi mode | |
| You decide | Let agent decide | |

**User's choice:** Western numerals (`0–9`) + translate UI chrome only
**Notes:** Recommended option selected.

### Q4: Default first-visit language and brand wordmark
| Option | Description | Selected |
|--------|-------------|----------|
| Default English (`EN`) + Latin `CivicLens` wordmark | Clear and predictable for judges and international evaluators | ✓ |
| Auto-detect `Accept-Language` + Latin wordmark | Respects browser Hindi preference | |
| Default English (`EN`) + `CivicLens · सिविकलेंस` subtitle | Shows Devanagari brand subtitle in Hindi mode | |
| You decide | Let agent decide | |

**User's choice:** Default English (`EN`) + Latin `CivicLens` wordmark
**Notes:** Recommended option selected.

---

## App shell & Phase 1 route links

### Q1: Navigation shell structure
| Option | Description | Selected |
|--------|-------------|----------|
| Clean sticky top bar for public pages + reusable Dashboard shell (`sidebar + sticky header`) | Matches Resident Dashboard design reference without cluttering `/` | ✓ |
| Unified left sidebar across whole app | Persistent workspace feel everywhere, narrower landing canvas | |
| Top bar only across all pages | Simpler layout with more horizontal table room | |
| You decide | Let agent decide | |

**User's choice:** Clean sticky top bar for public pages + reusable Dashboard shell (`sidebar + sticky header`)
**Notes:** Recommended option selected.

### Q2: Upcoming route link behavior in Phase 1
| Option | Description | Selected |
|--------|-------------|----------|
| Styled preview placeholder routes | Clickable links land on crisp CivicLens shell pages noting upcoming phase (zero 404s) | ✓ |
| Keep links anchored to `/` sections | Muted pills until each phase ships | |
| Hide unbuilt routes completely | Only show links with full features in Phase 1 | |
| You decide | Let agent decide | |

**User's choice:** Styled preview placeholder routes
**Notes:** Recommended option selected.

### Q3: Local demo fallback mode visibility
| Option | Description | Selected |
|--------|-------------|----------|
| Subtle footer/header status pill (`Local Demo Mode`) | Honest provenance without blocking the hero | ✓ |
| Top warning ribbon across every page | Unmistakable indicator that live AWS is disconnected | |
| Hidden from public UI | Surfaced only in `/api/health` and dev console | |
| You decide | Let agent decide | |

**User's choice:** Subtle footer/header status pill (`Local Demo Mode`)
**Notes:** Recommended option selected.

### Q4: Design system & nested-scroll verification surface
| Option | Description | Selected |
|--------|-------------|----------|
| Lightweight `/design-system` sandbox route | Dev/demo visible page showcasing tokens, shadcn primitives, Hindi matra line-height, modal scroll lock, `data-lenis-prevent` table | ✓ |
| Skip extra route | Exercise inside `/` and placeholder pages only | |
| You decide | Let agent decide | |

**User's choice:** Lightweight `/design-system` sandbox route
**Notes:** Recommended option selected.

---

## the agent's Discretion

- Exact OKLCH token values (meeting WCAG AA contrast)
- Exact EN/HI dictionary micro-copy and 3 sample hero convergence reports
- Internal `src/` folder organization and Zod error envelope conventions for Ports & Adapters
- Exact ESLint flat-config ruleset and `.gitignore` entries

## Deferred Ideas

None — discussion stayed within phase scope.
