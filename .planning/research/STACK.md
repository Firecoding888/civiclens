# Stack Research

**Domain:** AI-powered civic intelligence web app (Next.js App Router + AWS Amplify Gen 2 + Aurora PostgreSQL / PostGIS / pgvector + Bedrock + Transcribe + MapLibre + GSAP/Lenis)
**Researched:** 2026-12-24
**Confidence:** HIGH (versions, peerDependencies, and APIs verified against live npm registry, installed `node_modules`, Context7 MCP, and AWS official docs; regional Bedrock model availability noted as MEDIUM where cross-region inference profiles vary by account/region)

> **Environment baseline (already installed in workspace):**
> Node `v26.8.2` · npm `12.2.3` · `gsap@3.15.1` · `@gsap/react@2.1.2` · `lenis@1.3.32` (with transitive `react@19.3.1`).
> **Do not reinstall or replace** `gsap`, `@gsap/react`, or `lenis` — reuse them directly.

---

## Recommended Stack

### Core Technologies

| Technology | Version | Purpose | Why Recommended | Confidence |
|------------|---------|---------|-----------------|------------|
| **Next.js** (App Router) | `16.5.3` | Full-stack React framework (RSC, Server Actions, Route Handlers, SSR) | Satisfies AWS Amplify Hosting's recommended baseline (`>=16.2`) for full SSR + Node.js-runtime `proxy.ts` support, pairs natively with React 19.3, and ships Turbopack by default. | HIGH |
| **React / React DOM** | `19.3.1` | UI runtime | Already resolved as peer in `node_modules`; full compatibility with Next.js `16.5.3`, `shadcn` v4 components (ref-as-prop, no `forwardRef`), `react-map-gl@8.1.3`, and `recharts@3.11.3`. | HIGH |
| **TypeScript** | `^5.9.3` **(PIN — do NOT install `7.x`)** | Static typing & build checks | `typescript@7.1.2` (Go native compiler) drops the JS Compiler API and violates peer ranges of `eslint-config-next@16.5.3` (`>=4.8.4 <6.1.0`) and `typescript-eslint@8.77.0`. Pinning `5.9.3` gives zero-friction compatibility with Next.js, ESLint, Amplify CDK, and Drizzle Kit. | HIGH |
| **Tailwind CSS** | `4.3.5` + `@tailwindcss/postcss@4.3.5` | Styling & design tokens | CSS-first `@theme inline` tokens map directly to CivicLens's white/navy/blue/mint/orange palette using OKLCH variables; eliminates `tailwind.config.js` overhead and matches `shadcn` v4 natively. | HIGH |
| **shadcn/ui** (CLI v4 + Radix base) | `shadcn@4.24.1` + `radix-ui@1.9.1` + `tw-animate-css@1.5.0` | Accessible UI component primitives | Pass `--base radix` explicitly (CLI v4 defaults to Base UI). Radix delivers battle-tested WAI-ARIA compliance for tables, dialogs, drawers, dropdowns, and forms while maximizing compatibility with community blocks. | HIGH |
| **AWS Amplify Gen 2** | `@aws-amplify/backend@1.25.1`, `@aws-amplify/backend-cli@1.10.1`, `aws-amplify@6.22.3`, `@aws-amplify/adapter-nextjs@1.8.2` | Auth (Cognito groups), Storage (S3), Functions (Lambda), Hosting (SSR CI/CD) | TypeScript code-first backend matching hackathon goal; `@aws-amplify/adapter-nextjs@1.8.2` explicitly supports `next: ">=13.5.0 <17.0.0"`. Provides `defineAuth({ groups })`, `defineStorage({ access })`, `defineFunction`, and `runWithAmplifyServerContext`. | HIGH |
| **PostgreSQL (Aurora Serverless v2) + PostGIS + pgvector** | PostgreSQL 16/17 (RDS/Aurora) | Relational evidence graph, geospatial proximity/clustering (`ST_DWithin`, GiST), vector similarity (`vector(1024)`, HNSW) | Single database unifies canonical issues, resident reports, accountability timelines, spatial indexing, and multilingual embedding deduplication without syncing a separate vector DB. | HIGH |
| **Drizzle ORM + Drizzle Kit** | `drizzle-orm@0.45.4` + `drizzle-kit@0.31.11` | Type-safe SQL schema, migrations, vector & geometry queries | First-class native `vector({ dimensions })` + HNSW `vector_cosine_ops`, PostGIS `geometry({ type: 'point', mode: 'xy', srid: 4326 })` + GiST, **and** native `drizzle-orm/aws-data-api/pg` driver for Aurora Serverless v2 over HTTPS/IAM (zero VPC cold starts or pool exhaustion). | HIGH |
| **Amazon Bedrock Runtime SDK** | `@aws-sdk/client-bedrock-runtime@3.1197.0` | Multimodal issue classification, Hindi↔English normalization, severity scoring, and multilingual embeddings | `ConverseCommand` handles image (`bytes` / `s3Location`) + text + native JSON Schema `outputConfig.textFormat` structured outputs cleanly; `InvokeModelCommand` generates cross-lingual embeddings for duplicate detection. | HIGH (SDK) / MEDIUM (per-region model IDs) |
| **Amazon Transcribe SDK** | `@aws-sdk/client-transcribe@3.1197.0` | Hindi (`hi-IN`) & Indian English (`en-IN`) voice-note transcription | Batch S3 `StartTranscriptionJob` supports `IdentifyMultipleLanguages: true` with `LanguageOptions: ['hi-IN', 'en-IN']` AND natively accepts browser `MediaRecorder` containers (`webm` from Chrome/Android, `mp4` from Safari/iOS). | HIGH |
| **MapLibre GL JS + react-map-gl** | `maplibre-gl@6.23.1` + `react-map-gl@8.1.3` | Interactive Civic Intelligence Map (clusters, hotspots, filters) | Open-source WebGL2 vector map engine with zero mandatory billing key; built-in GeoJSON clustering (`cluster: true`) eliminates standalone `supercluster`. Use subpath import `react-map-gl/maplibre`. | HIGH |
| **GSAP + @gsap/react + Lenis** | `gsap@3.15.1` + `@gsap/react@2.1.2` + `lenis@1.3.32` *(pre-installed)* | Editorial smooth scroll + subtle motion/ScrollTrigger | Already in `package.json`. `lenis@1.3.32` includes native `respectReducedMotion: true` (default), `stopInertiaOnNavigate: true`, and `allowNestedScroll` alongside `data-lenis-prevent`. | HIGH |

### AWS Infrastructure & AI Model Selection

| Capability | Recommended Choice | Exact Identifier / Driver | Why | Confidence |
|------------|-------------------|---------------------------|-----|------------|
| **Bedrock Multimodal Classifier & Extractor** | **Amazon Nova Lite** (default cost/speed) or **Nova Pro** (complex photos/Hindi nuance) | `amazon.nova-lite-v1:0` / `amazon.nova-pro-v1:0` (or Anthropic Claude 4.5 via cross-region inference profile if enabled in account) | Nova Lite and Nova Pro are natively available in `ap-south-1` (Mumbai), accept image + text via `ConverseCommand`, and support structured JSON outputs without stitching Rekognition/Textract. Keep model ID env-configurable (`BEDROCK_VISION_MODEL_ID`). | MEDIUM (verify active model access & inference profile prefix in target AWS account/region) |
| **Bedrock Multilingual Embeddings (Deduplication)** | **Cohere Embed Multilingual v3** *(preferred for v1)* | `cohere.embed-multilingual-v3` (`1024`-dim, `input_type: 'search_document'` / `'search_query'`) via **`InvokeModelCommand`** | Purpose-built for **cross-lingual** Hindi (`hi`) / Hinglish ↔ English (`en`) vector alignment in a shared 1024-dim space. Available in `ap-south-1`. *(Upgrade option: `cohere.embed-v4:0` via Bedrock inference profile if multimodal text+image embeddings and >512 tokens are needed.)* | MEDIUM (verify exact Bedrock region/profile enablement) |
| **Voice Transcription** | **Amazon Transcribe Batch (S3)** | `@aws-sdk/client-transcribe` `StartTranscriptionJobCommand` | Handles `hi-IN` + `en-IN` multi-language code-switching (`IdentifyMultipleLanguages: true`), accepts Chrome `webm` and Safari `mp4` directly from S3 with zero transcoding/FFmpeg/AudioWorklet complexity. | HIGH |
| **Aurora/RDS Connection (Serverless)** | **Aurora Serverless v2 + RDS Data API** | `drizzle-orm/aws-data-api/pg` + `@aws-sdk/client-rds-data@3.1197.0` | HTTPS + IAM auth from Amplify SSR & Gen 2 Lambdas — avoids VPC ENI cold-start latency, NAT gateway cost, and TCP connection exhaustion. Use `drizzle-orm/node-postgres` + `pg@8.23.1` only when targeting standard RDS Postgres, RDS Proxy, or local Docker Postgres. | HIGH |
| **Map Tile Provider** | **OpenFreeMap (`positron` / `liberty`)** | `https://tiles.openfreemap.org/styles/positron` | Zero API key, zero credit card, zero account, no usage tracking; Positron matches CivicLens's clean minimal light palette. Add optional Protomaps `.pmtiles` (`pmtiles@4.5.0`) on S3 if offline/guaranteed hackathon uptime is desired. | HIGH |
| **Local Fallback (No AWS / No Docker)** | **Zero-dependency seeded repository adapter** | `CivicRepository` interface + typed Delhi NCR seed module + pure-JS Haversine & cosine similarity | Keeps UI, map, dashboards, duplicate-flagging UX, and timelines 100% testable with **0 extra binary/WASM dependencies** and **0 Amplify SSR bundle bloat**. Optional Docker Compose Postgres (`pgvector` + `postgis`) covers full-SQL migration parity. | HIGH |

### Supporting Libraries

| Library | Version | Purpose | When to Use |
|---------|---------|---------|-------------|
| `aws-cdk-lib` | `^2.279.0` | Required peer for Amplify Gen 2 backend & custom IAM/VPC/RDS constructs | Amplify backend (`amplify/`) — add Bedrock/Transcribe IAM policies via `addToRolePolicy` |
| `constructs` | `^10.8.1` | Required peer for `@aws-amplify/backend` | Amplify backend (`amplify/`) |
| `@aws-sdk/client-rds-data` | `3.1197.0` | Aurora Serverless v2 HTTPS/IAM Data API client | Server-only DB adapter when `DB_DRIVER=data-api` |
| `pg` + `@types/pg` | `8.23.1` / `8.23.1` | Standard PostgreSQL TCP driver | Local Docker Postgres, standard RDS/RDS Proxy, and Drizzle Kit migrations |
| `@aws-sdk/client-s3` + `@aws-sdk/s3-request-presigner` | `3.1197.0` | Server-side S3 reads/presigned URLs for evidence images & audio | AI Lambda / Route Handlers reading uploaded media for Bedrock/Transcribe |
| `zod` | `4.6.7` | Runtime validation for API payloads, AI structured outputs, env vars | Everywhere across boundaries (matches Bedrock JSON Schema extraction contract) |
| `react-hook-form` + `@hookform/resolvers` | `7.94.0` + `7.0.27` | Accessible form state + Zod v4 resolver | AI Reporting Assistant, moderator actions, auth forms (`@hookform/resolvers@7` supports `zod@^4.0.0`) |
| `lucide-react` | `1.96.0` | Clean civic iconography | Default icon set matching shadcn/ui |
| `recharts` | `3.11.3` | Analytics charts (SLA trends, category breakdown, cluster density) | Integrated Civic Analyst analytics drawer inside Intelligence Map (React 19 supported) |
| `sonner` | `2.0.8` | Toast notifications | Status transitions, "+1 confirm duplicate", report submission feedback (replaces deprecated shadcn `toast`) |
| `date-fns` | `4.4.0` | Lightweight date formatting & relative times | Evidence-to-Accountability timeline timestamps & SLA calculations |
| `clsx`, `tailwind-merge`, `class-variance-authority` | `2.1.1`, `3.7.3`, `0.7.1` | shadcn/ui class merging & component variants | Installed by `shadcn` CLI init |
| `pmtiles` *(optional)* | `4.5.0` | Serverless single-file vector tiles from S3 | Only if self-hosting Delhi NCR `.pmtiles` extract on S3 for guaranteed zero-third-party-outage hackathon demo |
| `next-intl` *(optional)* | `4.17.5` | Full i18n formatting (dates/numbers/plurals in `en` & `hi`) | Only if choosing library-managed i18n; for v1 EN/HI UI toggle, a lightweight typed dictionary + React context avoids locale URL-routing churn with Amplify SSR |

### Development Tools

| Tool | Version | Purpose | Notes |
|------|---------|---------|-------|
| `typescript` | `^5.9.3` | Type checking (`tsc --noEmit`) | **Pinned below `6.1.0`** to satisfy `eslint-config-next@16.5.3` & `typescript-eslint@8.77.0`. |
| `eslint` + `eslint-config-next` | `10.17.0` + `16.5.3` *(fallback: `eslint@9.39.5`)* | Flat-config linting (`eslint.config.mjs`) | ESLint 10 dropped `.eslintrc.*` completely; `eslint-config-next@16.5.3` declares `eslint: ">=9.0.0"`. Pin `eslint@9.39.5` only if a transitive plugin raises peer warnings. |
| `vitest` + `@vitejs/plugin-react` + `vite` | `5.1.2` + `6.4.0` + `^8.0.0` | Unit & integration tests (dedup scoring, validators, adapters, React components) | Fast ESM-native runner; Node `>=22.12.0` required (local is `v26.8.2`). |
| `@testing-library/react` + `@testing-library/jest-dom` + `jsdom` | `16.3.3` + `8.0.0` + `31.3.0` | Component & interaction tests | `@testing-library/jest-dom@8.0.0` explicitly targets `vitest: ">=5 <6"`. |
| `@playwright/test` | `1.66.1` | End-to-end tests (landing → map → resident → AI submit → dedup → moderator) | Satisfies Next.js `16.5.3` peerDep (`^1.51.1`). Keep out of SSR bundle. |
| `tsx` | `4.23.16` | Run TypeScript seed/migration scripts (`npx tsx db/seed.ts`) | Fast zero-config TS script execution for Delhi NCR seed pipeline. |
| `@types/node` | `^22.20.8` | Node typings aligned to Amplify Lambda runtime | Avoid `@types/node@26` so Lambda/SSR code doesn't accidentally rely on Node 26-only APIs; satisfies `vitest@5` (`^22.0.0 \|\| >=24.0.0`). |
| `@types/react` / `@types/react-dom` | `19.3.4` / `19.3.0` | React 19 typings | Matches installed `react@19.3.1`. |

---

## Installation

> **Important:** `gsap`, `@gsap/react`, and `lenis` are already in `package.json`. Install the remaining dependencies without upgrading/replacing those three. Commit `package-lock.json` and verify builds with `npm ci` before deploying to Amplify Hosting.

```bash
# 1. Core framework, styling & UI foundation
npm install next@16.5.3 react@19.3.1 react-dom@19.3.1 \
  lucide-react@1.96.0 clsx@2.1.1 tailwind-merge@3.7.3 class-variance-authority@0.7.1 \
  sonner@2.0.8 date-fns@4.4.0 zod@4.6.7 react-hook-form@7.94.0 @hookform/resolvers@7.0.27 \
  radix-ui@1.9.1

# 2. Maps & Analyst Drawer Charts
npm install maplibre-gl@6.23.1 react-map-gl@8.1.3 recharts@3.11.3

# 3. Database ORM (Aurora Data API + standard pg/RDS/Docker)
npm install drizzle-orm@0.45.4 pg@8.23.1 @aws-sdk/client-rds-data@3.1197.0

# 4. AWS Amplify Gen 2 client & server runtime + AI/Media SDKs
npm install aws-amplify@6.22.3 @aws-amplify/adapter-nextjs@1.8.2 \
  @aws-sdk/client-bedrock-runtime@3.1197.0 @aws-sdk/client-transcribe@3.1197.0 \
  @aws-sdk/client-s3@3.1197.0 @aws-sdk/s3-request-presigner@3.1197.0

# 5. Dev dependencies (NOTE pinned typescript@5.9.3 and @types/node@22!)
npm install -D typescript@5.9.3 @types/node@^22.20.8 @types/react@19.3.4 @types/react-dom@19.3.0 @types/pg@8.23.1 \
  tailwindcss@4.3.5 @tailwindcss/postcss@4.3.5 tw-animate-css@1.5.0 \
  @aws-amplify/backend@1.25.1 @aws-amplify/backend-cli@1.10.1 aws-cdk-lib@^2.279.0 constructs@^10.8.1 \
  drizzle-kit@0.31.11 tsx@4.23.16 \
  eslint@10.17.0 eslint-config-next@16.5.3 \
  vitest@5.1.2 @vitejs/plugin-react@6.4.0 vite@^8.0.0 \
  @testing-library/react@16.3.3 @testing-library/jest-dom@8.0.0 jsdom@31.3.0 \
  @playwright/test@1.66.1

# 6. Initialize shadcn/ui (explicitly pass --base radix for CLI v4!)
npx shadcn@4.24.1 init --base radix

# Optional: only if self-hosting Delhi NCR PMTiles on S3
# npm install pmtiles@4.5.0
```

---

## Alternatives Considered

| Recommended | Alternative | When to Use Alternative |
|-------------|-------------|-------------------------|
| **Next.js `16.5.3`** | `next@15.5.31` | If any unanticipated third-party package breaks on Next.js 16 (`proxy.ts`/Turbopack). Both are supported on Amplify Hosting (`>=15.5.15`), though `16.2+` is AWS's explicit recommendation. |
| **shadcn `--base radix`** | shadcn `--base base` (Base UI default in CLI v4) | If you want Base UI's newer render-prop/hook API for heavily customized primitives and don't depend on copy-pasting existing Radix-based shadcn blocks. |
| **Drizzle ORM (`0.45.4`)** | Prisma ORM or raw `pg` | Use Prisma only if the team already standardizes on Prisma migrations and doesn't need lightweight serverless Data API support; use raw `pg` only for ultra-minimal SQL scripts (loses end-to-end typed schema & `drizzle-kit` diffs). |
| **Aurora Data API (`@aws-sdk/client-rds-data`)** | Standard `pg` Pool + RDS Proxy / VPC Lambda | Use `pg` + RDS Proxy when query latency (<5ms intra-VPC) or very high sustained QPS matters more than zero-VPC cold-start simplicity and cost-to-zero idle scaling. |
| **Zero-dependency seeded repository adapter (+ optional Docker Postgres)** | `@electric-sql/pglite@0.6.4` + `@electric-sql/pglite-pgvector@0.2.0` | Use PGlite + `pgvector` **strictly as a devDependency** in Vitest integration tests if you want real SQL `pgvector` execution without Docker (still avoid `pglite-postgis` in app runtime). |
| **Cohere Embed Multilingual v3 (`cohere.embed-multilingual-v3`)** | Amazon Titan Embed Text v2 (`amazon.titan-embed-text-v2:0`) | Choose Titan v2 if embedding **only English-normalized text** (after Bedrock translation), if documents exceed 512 tokens (Titan v2 supports 8K tokens), or if maximizing AWS-native cost savings. |
| **Amazon Transcribe Batch (S3)** | Amazon Transcribe Streaming (`@aws-sdk/client-transcribe-streaming@3.1197.0`) | Choose Streaming only when live word-by-word captions during recording are required **and** you are willing to build a Web Audio API `AudioWorklet` 16-bit signed LE PCM encoder (since `MediaRecorder` WebM is rejected). |
| **OpenFreeMap (`positron`)** | Protomaps `.pmtiles` on S3 / CARTO Basemaps | Use **Protomaps `.pmtiles`** on your own S3 bucket for zero third-party runtime dependency on demo day. Use **CARTO** (free key, no card, 1M commercial / 5M non-commercial req/mo) if enterprise SLA/cartography polish is preferred. |
| **`react-map-gl@8.1.3` (`react-map-gl/maplibre`)** | Direct imperative `maplibre-gl` React wrapper | Use a custom `useRef` + `new maplibregl.Map(...)` wrapper only if you want zero wrapper abstraction for ultra-heavy custom WebGL layers/deck.gl overlays. For React-managed filters, popups, and GeoJSON layers, `react-map-gl/maplibre` cuts boilerplate dramatically. |
| **Lightweight EN/HI dictionary + React Context** | `next-intl@4.17.5` | Use `next-intl` if adding 4+ Indian regional languages with locale-prefixed URL routing (`/hi/...`), RTL handling, or ICU pluralization rules. |

---

## What NOT to Use

| Avoid | Why | Use Instead |
|-------|-----|-------------|
| **`typescript@7.1.2` (unpinned `latest`)** | Go native rewrite ships without the JS Compiler API; violates peer ranges of `eslint-config-next@16.5.3` and `typescript-eslint@8.77.0` (`<6.1.0`), breaking lint/IDE/CDK workflows. | `typescript@^5.9.3` |
| **`.eslintrc.json` / `.eslintrc.js`** | Completely removed in ESLint 10 (causes fatal config load errors). | `eslint.config.mjs` (Flat Config with `defineConfig`) |
| **`tailwindcss-animate`** | Deprecated by shadcn/ui for Tailwind v4. | `tw-animate-css@1.5.0` (`@import "tw-animate-css";`) |
| **shadcn `toast` component** | Deprecated by shadcn/ui. | `sonner@2.0.8` |
| **Default import `import maplibregl from 'maplibre-gl'`** | MapLibre GL JS v6 is **ESM-only** (dropped CJS/UMD) and requires namespace imports + WebGL2. | `import * as maplibregl from 'maplibre-gl'` (and `import { Map, Source, Layer } from 'react-map-gl/maplibre'`) |
| **Root import `from 'react-map-gl'`** | Targets Mapbox GL by default or fails module resolution in v8. | `from 'react-map-gl/maplibre'` |
| **`@electric-sql/pglite-postgis` inside app/SSR dependencies** | Explicitly **experimental** and bundles GEOS/PROJ/GDAL WASM (~30–50+ MB uncompressed), risking AWS Amplify Hosting's ~220 MB SSR compute bundle limit and slow Lambda cold starts. | Seeded `CivicRepository` fallback for zero-Docker dev + Aurora/Docker Postgres for PostGIS |
| **Bedrock `ConverseCommand` for embeddings** | Embedding models (`cohere.embed-*`, `amazon.titan-embed-*`) do **not** support the Converse API and will error. | `InvokeModelCommand` for embeddings; `ConverseCommand` for vision/text classification & structured output |
| **Sending `MediaRecorder` `audio/webm` straight to Transcribe Streaming** | Transcribe Streaming only accepts raw signed 16-bit LE `pcm`, `ogg-opus`, or `flac`; browser `audio/webm` (Matroska container) throws `Unsupported audio format`. | Batch S3 `StartTranscriptionJobCommand` (`MediaFormat: 'webm'` / `'mp4'`, `IdentifyMultipleLanguages: true`) |
| **Standalone `supercluster` package** | Redundant for GeoJSON point clustering — MapLibre GL JS already embeds supercluster natively via `cluster: true` on `<Source type="geojson">`. | MapLibre native GeoJSON source clustering + `getClusterExpansionZoom()` |
| **Dual RAF loops (`autoRaf: true` + `gsap.ticker`)** | Causes ScrollTrigger drift, jitter, and wasted frame budget. | `<ReactLenis root options={{ autoRaf: false, ... }}>` driven solely by `gsap.ticker.add` |
| **Native binaries (`ffmpeg`, Playwright, canvas) in Next.js SSR routes** | Blows past Amplify Hosting's ~220 MB SSR deployment package limit. | Offload heavy media work to dedicated Lambda/Layer or avoid transcoding by using Transcribe Batch |
| **`middleware.ts` in Next.js 16** | Deprecated filename in Next.js 16 (renamed to `proxy.ts`, Node.js runtime). Also never rely on `proxy.ts` alone for auth — always verify session & `cognito:groups` in Server Components / Route Handlers. | `proxy.ts` (for lightweight route gating) + server-side `fetchAuthSession` checks in handlers/RSC |

---

## Stack Patterns by Variant

**1. AWS Amplify Hosting + Next.js `16.5.3` (`amplify.yml`):**
- Always force Node 24 (matching Amplify Hosting's SSR compute runtime) or Node 22 in `preBuild` (`nvm install 24 && nvm use 24`), run **`npm ci`** (never `npm install` — keep `package-lock.json` strictly synced), and configure environment variables in Amplify Console.
- Note the **stale docs contradiction**: some Amplify doc snapshots (including older Context7 snippets) still say `>=13.5.0 <16.0.0`, while **`@aws-amplify/adapter-nextjs@1.8.2`'s live npm peerDependencies state `>=13.5.0 <17.0.0`** and live AWS Amplify Hosting docs explicitly state **`>=15.5.15`, `16.2+` recommended** (16.0/16.1 emit warnings and require Edge runtime middleware; 16.2+ supports Node.js runtime `proxy.ts`).

**2. Lenis `1.3.32` + GSAP `3.15.1` + `@gsap/react@2.1.2` (`SmoothScrollProvider`):**
- Import `'lenis/dist/lenis.css'` once in `app/layout.tsx` or `globals.css`.
- Drive Lenis with a **single** RAF loop via GSAP's ticker:
  ```tsx
  'use client';
  import { ReactLenis, type LenisRef } from 'lenis/react';
  import gsap from 'gsap';
  import { ScrollTrigger } from 'gsap/ScrollTrigger';
  import { useEffect, useRef } from 'react';

  gsap.registerPlugin(ScrollTrigger);

  // Hoist options outside component because lenis-react compares JSON.stringify(options)
  const LENIS_OPTIONS = {
    autoRaf: false,
    duration: 1.1,
    wheelMultiplier: 0.9,
    respectReducedMotion: true, // default in 1.3.32: disables smoothing 1:1 when reduced motion is preferred
    stopInertiaOnNavigate: true,
    allowNestedScroll: true,
  } as const;

  export function SmoothScrollProvider({ children }: { children: React.ReactNode }) {
    const lenisRef = useRef<LenisRef>(null);

    useEffect(() => {
      const update = (time: number) => lenisRef.current?.lenis?.raf(time * 1000);
      gsap.ticker.add(update);
      gsap.ticker.lagSmoothing(0);
      return () => { gsap.ticker.remove(update); };
    }, []);

    useEffect(() => {
      const lenis = lenisRef.current?.lenis;
      if (!lenis) return;
      lenis.on('scroll', ScrollTrigger.update);
      return () => { lenis.off('scroll', ScrollTrigger.update); };
    });

    return <ReactLenis root ref={lenisRef} options={LENIS_OPTIONS}>{children}</ReactLenis>;
  }
  ```
- Add **`data-lenis-prevent`** explicitly on nested scrollable tables, dropdown menus, dialogs/modals, slide-over drawers, and the MapLibre map canvas (cheaper than relying only on `allowNestedScroll`'s DOM walk, and prevents wheel zoom on the map from scrolling the page).
- Wrap all component-level GSAP/ScrollTrigger animations in **`useGSAP()`** from `@gsap/react` for automatic React 19 Strict Mode cleanup.
- Use **`overflow: clip`** (never `overflow: hidden`) on ancestors of `position: sticky` headers/sidebars.

**3. Dual-Mode Data & AI Adapter Pattern (`USE_LOCAL_FALLBACK`):**
- Define `CivicRepository` (DB reads/writes, geo radius query, vector similarity search, timeline appends) and `AiPipeline` (image/text classification, transcription, embedding generation).
- When `CIVIC_DATA_MODE=local` (or AWS env vars absent), bind the **in-memory/file-backed seeded Delhi NCR repository** + deterministic mock AI/embedding adapter — UI, tests, Playwright E2E, and first-load demos work immediately with zero credentials.
- When `CIVIC_DATA_MODE=aws`, bind **Drizzle (`aws-data-api/pg` or `node-postgres`)** + **Bedrock Runtime** + **Transcribe Batch** + **S3**. UI components never import `@aws-sdk/*` directly.

**4. MapLibre in Next.js App Router:**
- Always load the map client component with `dynamic(() => import('@/components/map/civic-map'), { ssr: false })` because MapLibre v6 requires `window` and **WebGL2**.
- Import `'maplibre-gl/dist/maplibre-gl.css'` inside the map client component.

**5. Amplify Gen 2 Auth Roles + Functions:**
- `defineAuth({ loginWith: { email: true }, groups: ['RESIDENT', 'MODERATOR', 'ANALYST'] })`.
- Default `defineFunction` runtime in `@aws-amplify/backend` resolves to **Node 22**; explicitly set `timeoutSeconds: 60` (or higher for Transcribe polling) and grant least-privilege `bedrock:InvokeModel`, `bedrock:Converse`, `transcribe:StartTranscriptionJob`, `transcribe:GetTranscriptionJob`, and S3 bucket read permissions via `addToRolePolicy` in `backend.ts`.
- Read roles server-side via `runWithAmplifyServerContext` + `fetchAuthSession(contextSpec)` → `session.tokens?.accessToken.payload['cognito:groups']`.

**6. Drizzle ORM Schema (PostGIS + pgvector):**
- Use Drizzle's built-in `vector('embedding', { dimensions: 1024 })` with `index(...).using('hnsw', table.embedding.op('vector_cosine_ops'))` (matches Cohere Embed Multilingual v3).
- Use `geometry('location', { type: 'point', mode: 'xy', srid: 4326 })` with `index(...).using('gist', table.location)`.
- Run `CREATE EXTENSION IF NOT EXISTS postgis;` and `CREATE EXTENSION IF NOT EXISTS vector;` in the initial SQL migration.

---

## Version Compatibility

| Package A | Compatible With | Notes |
|-----------|-----------------|-------|
| `next@16.5.3` | `react@19.3.1`, `react-dom@19.3.1` | Verified peerDependency: `^18.2.0 \|\| ^19.0.0`, `node >=20.9.0`. |
| `next@16.5.3` | `@aws-amplify/adapter-nextjs@1.8.2` | Verified peerDependency: `next: ">=13.5.0 <17.0.0"`, `aws-amplify: "^6.21.0"`. |
| `next@16.5.3` | AWS Amplify Hosting SSR | Supported `>=15.5.15`, **recommended `16.2+`**. Runs SSR compute on Node.js 24. |
| `eslint-config-next@16.5.3` | `typescript@5.9.3`, `eslint@10.17.0` | Verified peerDependency: `typescript: ">=4.8.4 <6.1.0"`, `eslint: ">=9.0.0"`. **Incompatible with `typescript@7.1.2`.** |
| `typescript-eslint@8.77.0` | `typescript@5.9.3`, `eslint@9 \|\| 10` | Verified peerDependency: `typescript: ">=4.8.4 <6.1.0"`, `eslint: "^8.57.0 \|\| ^9.0.0 \|\| ^10.0.0"`. |
| `@aws-amplify/backend@1.25.1` | `aws-cdk-lib@^2.279.0`, `constructs@^10.8.1` | Verified peerDeps: `aws-cdk-lib: "^2.257.0"`, `constructs: "^10.6.0"`. |
| `@aws-amplify/backend-cli@1.10.1` | Node `>=22` (local `v26.8.2`) | Verified engines: `"^18.19.0 \|\| ^20.6.0 \|\| >=22"`. |
| `drizzle-orm@0.45.4` | `pg@8.23.1`, `@aws-sdk/client-rds-data@3.1197.0` | Verified peerDeps: `pg: ">=8"`, `@aws-sdk/client-rds-data: ">=3"`. |
| `maplibre-gl@6.23.1` | `react-map-gl@8.1.3` | Verified peerDep: `maplibre-gl: ">=1.13.0"`. Requires ES2022/ESM bundler + WebGL2. |
| `@hookform/resolvers@7.0.27` | `zod@4.6.7`, `react-hook-form@7.94.0` | Verified peerDeps: `zod: "^3.25.0 \|\| ^4.0.0"`, `react-hook-form: "^7.55.0"`. |
| `recharts@3.11.3` | `react@19.3.1` | Verified peerDep: `react: "^19.0.0"`. |
| `gsap@3.15.1` | `@gsap/react@2.1.2`, `react@19.3.1` | Already installed; verified peerDeps: `gsap: "^3.12.5"`, `react: ">=17"`. |
| `lenis@1.3.32` | `react@19.3.1` | Already installed; verified peerDep: `react: ">=17.0.0"`. Exports `./react` and `./dist/lenis.css`. |
| `vitest@5.1.2` | `@vitejs/plugin-react@6.4.0`, `vite@^8.0.0`, `@testing-library/jest-dom@8.0.0` | Verified engines: Node `^22.12.0 \|\| ^24.0.0 \|\| >=26.0.0`; `jest-dom@8` requires `vitest: ">=5 <6"`. |
| `@playwright/test@1.66.1` | `next@16.5.3` | Satisfies Next.js peerDep `^1.51.1`. |
| `shadcn@4.24.1` | `tailwindcss@4.3.5`, `tw-animate-css@1.5.0`, `radix-ui@1.9.1` | Verified engines: Node `>=20.18.1`. |

---

## Sources

### Context7 MCP (HIGH Confidence)
- `/aws-amplify/docs` — `defineAuth` groups, `runWithAmplifyServerContext`, `fetchAuthSession` `cognito:groups` (note: flagged stale `<16.0.0` callout vs live AWS docs & npm peerDeps)
- `/aws-amplify/amplify-backend` — `defineStorage` access builders, `defineFunction` default runtime (`22`) & `addToRolePolicy`
- `/vercel/next.js` — Next.js 16 `proxy.ts` rename (Node.js runtime), async `params`/`searchParams`
- `/drizzle-team/drizzle-orm-docs` — `vector({ dimensions })` + HNSW `vector_cosine_ops`, PostGIS `geometry({ type: 'point', mode: 'xy', srid })` + GiST
- `/shadcn-ui/ui` — Tailwind v4 `@theme inline`, OKLCH tokens, `tw-animate-css`, `sonner`, `data-slot`, CLI v4
- `/visgl/react-map-gl` — `react-map-gl/maplibre` `Source`, `Layer`, GeoJSON clustering & `getClusterExpansionZoom`
- `/darkroomengineering/lenis` — GSAP `ScrollTrigger` single-ticker integration, `lagSmoothing(0)`, `allowNestedScroll`, `data-lenis-prevent`
- `/electric-sql/pglite` — `pglite-pgvector` and `pglite-postgis` (explicitly marked experimental)
- `/websites/aws_amazon_awsjavascriptsdk_v3` — `ConverseCommand` image (`bytes` / `s3Location`) and `outputConfig`

### Direct Workspace & Live npm Registry Verification (HIGH Confidence)
- `node_modules/lenis/dist/lenis.d.ts`, `lenis-react.d.ts`, `lenis-react.mjs`, `lenis.css` — verified `1.3.32` APIs (`respectReducedMotion`, `allowNestedScroll`, `stopInertiaOnNavigate`, `JSON.stringify(options)` effect behavior)
- `node_modules/@gsap/react/package.json` — verified `2.1.2` peers
- `npm view` (2026-12-24) — exact versions, `peerDependencies`, and `engines` for all packages listed above

### Official Docs / Web Verification (HIGH–MEDIUM Confidence)
- AWS Amplify Hosting Next.js SSR supported versions (`>=15.5.15`, `16.2+` recommended, Node.js 24 SSR runtime, `npm ci`, ~220 MB SSR bundle limit) — `docs.aws.amazon.com` + `aws-amplify/amplify-js#14600` + `aws-amplify/amplify-hosting#4074` (HIGH)
- Amazon Bedrock `ConverseCommand` structured outputs & `InvokeModelCommand` requirement for embeddings, Nova Lite/Pro + Cohere Embed Multilingual v3 in `ap-south-1`, Cohere Embed v4 specs — `docs.aws.amazon.com` / Cohere docs (MEDIUM — verify exact account model enablement & inference profile prefix before Phase 6)
- Amazon Transcribe Batch `StartTranscriptionJob` (`webm`/`mp4`, `IdentifyMultipleLanguages`, `hi-IN`/`en-IN`) vs Streaming (`pcm`/`ogg-opus`/`flac` only) — `docs.aws.amazon.com` (HIGH)
- MapLibre GL JS v6 breaking changes (ESM-only, WebGL2 required, namespace import) — release documentation (HIGH)
- OpenFreeMap style URLs (`https://tiles.openfreemap.org/styles/positron`, `liberty`, `bright`) — `openfreemap.org` (HIGH)
- Protomaps PMTiles & CARTO free tier limits (5M non-commercial / 1M commercial req/month) — `protomaps.com`, `carto.com` (HIGH)
- TypeScript 7 vs `typescript-eslint` / `eslint-config-next` compatibility — npm peerDeps + release guidance (HIGH)
- shadcn/ui CLI v4 `--base base` (Base UI default) vs `--base radix` — `ui.shadcn.com` (HIGH)
- PGlite / `pglite-postgis` WASM package footprint (~30–50+ MB uncompressed) — npm / GitHub (MEDIUM)

---
*Stack research for: CivicLens*
*Researched: 2026-12-24*
