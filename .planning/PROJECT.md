# CivicLens

## What This Is

CivicLens is an AI-powered civic intelligence web application built for the AWS Amplify Your Ideas hackathon. It enables Delhi NCR residents to report local infrastructure issues—such as potholes, garbage accumulation, water leakage, damaged streetlights, and blocked drainage—using photo, voice, and text inputs in English and Hindi (plus extensible regional-language pipelines).

Its core innovation is the **Evidence-to-Accountability Engine**, which uses AI to classify reports, detect likely duplicates, connect multiple resident submissions to a single canonical civic issue, and track progress through a transparent, auditable timeline visible to residents, moderators, and civic analysts.

## Core Value

Multiple resident reports converge into one verified, trackable canonical civic issue with a transparent Evidence-to-Accountability timeline—never lost as isolated duplicates.

## Requirements

### Validated

(None yet — ship to validate)

### Active

- [ ] Premium, minimal civic technology design system (clean white surfaces, deep navy typography, blue primary actions, mint-green secondary surfaces, orange accent actions, rounded cards, editorial typography) with Lenis smooth scrolling and subtle GSAP motion, using the Resident Dashboard as the primary reference for all authenticated screens
- [ ] Public showcase landing page and read-only Intelligence Map & canonical issue timelines accessible without sign-in
- [ ] AWS Amplify Gen 2 infrastructure (Auth via Cognito, Storage via S3, Functions, Hosting) paired with PostgreSQL (RDS/Aurora via Drizzle or `pg`) supporting geospatial queries and vector embeddings, plus a local seeded fallback when AWS credentials are inactive
- [ ] Role-based authentication and data model supporting Residents, Community Moderators, and Civic Analysts
- [ ] Seeded realistic Delhi NCR dataset (canonical issues, multi-report evidence clusters, timelines, Hindi & English submissions) for immediate demo wow-factor
- [ ] Authenticated Resident Dashboard with report tracking, status summaries, evidence activity, and nested scrollable tables/dropdowns/modals preserving native scroll
- [ ] Interactive Civic Intelligence Map (MapLibre) with clustering, category/severity filters, hotspot layers, and an integrated Civic Analyst analytics drawer (clusters, hotspots, SLA/trends)
- [ ] AI Reporting Assistant supporting photo, voice, and text submissions in English and Hindi via Amazon Transcribe and Amazon Bedrock for classification, translation/normalization, severity assessment, and structured extraction
- [ ] Hybrid-confidence Duplicate Detection linking reports to canonical issues (auto-flag likely duplicates during submission for resident "+1 confirm & attach evidence", auto-link only at very high confidence, moderator merge/split controls)
- [ ] Transparent Evidence-to-Accountability Timeline aggregating linked resident evidence, AI classification/deduplication provenance, and moderator/agency status transitions
- [ ] Authenticated Moderator Dashboard for triage, verification, duplicate merge/split workflows, and advancing canonical issue timeline stages
- [ ] End-to-end verification (TypeScript checks, automated tests, production build) and AWS Amplify deployment readiness

### Out of Scope

- Separate third authenticated dashboard exclusively for Civic Analysts in v1 — analyst capabilities (clusters, hotspots, SLA/trends) are folded into the Civic Intelligence Map and analytics drawer to stay sharp for the hackathon
- Anonymous (unauthenticated) report submission — public viewing is allowed, but submitting reports, confirming duplicates, and moderating require authentication for accountability and spam control
- Full multi-city tenancy or custom municipal ERP/ticketing integrations — anchored on Delhi NCR for the hackathon demo
- Native mobile apps (iOS/Android) — responsive web-first experience built with Next.js

## Context

- **Hackathon**: Built for the **AWS Amplify Your Ideas** hackathon; must demonstrate a live, compelling end-to-end AWS flow with seeded Delhi NCR demo data immediately ready on first load.
- **Workspace state**: Fresh greenfield setup in `/Users/akarsh/Desktop/Project_2`. `package.json` currently has `@gsap/react` (`^2.1.2`), `gsap` (`^3.15.1`), and `lenis` (`^1.3.32`) pre-installed; Next.js, React, TypeScript, Tailwind CSS, shadcn/ui, MapLibre, and AWS Amplify packages will be scaffolded in Phase 1+.
- **Target users**:
  - **Residents**: Submit multilingual evidence, confirm nearby duplicates, track canonical issue accountability.
  - **Community Moderators**: Verify reports, manage merges/splits, update issue status timelines.
  - **Civic Analysts**: Explore spatial hotspots, cluster density, category breakdowns, and resolution SLA trends via the Intelligence Map + analytics drawer.
- **Languages**: English and Hindi tailored to Delhi NCR (with Amazon Transcribe + Amazon Bedrock translation/normalization designed so additional Indian regional languages can be added cleanly).
- **Preferred build sequence**:
  1. Project architecture and design system
  2. AWS Amplify infrastructure
  3. Authentication and database
  4. Resident dashboard
  5. Civic intelligence map
  6. AI reporting assistant
  7. Duplicate detection
  8. Evidence timeline
  9. Moderator dashboard
  10. Testing and deployment
- **Smooth scrolling & motion requirements**: Global Lenis `SmoothScrollProvider` using `lenis/react` and `lenis/dist/lenis.css`, tuned smoothly (`duration: ~1.1`, `wheelMultiplier: ~0.9`), respecting `prefers-reduced-motion`, preserving native scrolling for nested containers (tables, dropdowns, modals, dashboard panels), and avoiding duplicate RAF loops for clean GSAP ScrollTrigger compatibility.

## Constraints

- **Tech stack**: Next.js (App Router), React, TypeScript, Tailwind CSS, shadcn/ui, AWS Amplify Gen 2, PostgreSQL, Amazon S3, Amazon Bedrock, Amazon Transcribe, MapLibre, GSAP (`@gsap/react`), Lenis
- **Architecture**: Hybrid Amplify Gen 2 (Auth, Storage, Functions, Hosting) + PostgreSQL (RDS/Aurora via Drizzle or `pg` with PostGIS/geo & vector embeddings)
- **Developer experience & demo resilience**: Keep the core design system and UI independently testable even before AWS credentials are active via a clean local seeded DB/AI fallback adapter layer—never hard-couple UI components to live AWS SDK calls
- **Workflow**: Build in independently testable phases; research, plan, and verify each phase before advancing
- **Design consistency**: Resident Dashboard establishes the visual language and layout system shared across all authenticated views
- **Accessibility & UX**: Respect `prefers-reduced-motion` and preserve native nested scrolling inside tables, dropdowns, modals, and dashboard panels

## Key Decisions

| Decision | Rationale | Outcome |
|----------|-----------|---------|
| Hybrid AWS Amplify Gen 2 + PostgreSQL (RDS/Aurora via Drizzle or `pg`) | Gives native Amplify Auth/S3/Functions/Hosting while unlocking PostGIS geospatial queries, relational evidence graphs, and pgvector embeddings for duplicate detection | — Pending |
| Live end-to-end AWS flow + seeded Delhi NCR demo dataset + local fallback | Ensures instant demo wow-factor on first load, reliable offline/unauthenticated local development, and real AWS execution for hackathon judges | — Pending |
| Hybrid-confidence duplicate linking | Auto-flagging lets residents "+1 confirm & attach evidence", very high confidence reduces triage noise, and moderator merge/split preserves accountability and error recovery | — Pending |
| Public landing + read-only map/timelines; auth required for writes | Maximizes hackathon discoverability and civic transparency while preventing spam on submissions and moderation | — Pending |
| Delhi NCR with English + Hindi multilingual flow | Concrete regional anchor for map data, voice transcription (Amazon Transcribe), and Bedrock normalization | — Pending |
| Analyst insights folded into Intelligence Map + analytics drawer in v1 | Delivers value to all three user personas without diluting v1 polish across three separate full dashboards | — Pending |
| Pre-installed `lenis`, `gsap`, `@gsap/react` reused directly | Already installed in `package.json`; avoid redundant animation libraries or duplicate RAF loops | — Pending |

## Evolution

This document evolves at phase transitions and milestone boundaries.

**After each phase transition** (via `/gsd-transition`):
1. Requirements invalidated? → Move to Out of Scope with reason
2. Requirements validated? → Move to Validated with phase reference
3. New requirements emerged? → Add to Active
4. Decisions to log? → Add to Key Decisions
5. "What This Is" still accurate? → Update if drifted

**After each milestone** (via `/gsd-complete-milestone`):
1. Full review of all sections
2. Core Value check — still the right priority?
3. Audit Out of Scope — reasons still valid?
4. Update Context with current state

---
*Last updated: 2026-12-24 after initialization*
