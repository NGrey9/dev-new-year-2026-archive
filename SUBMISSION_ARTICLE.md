---
title: "FOLIO // 2026: A Zero-CDN Living Engineering Archive, Solana Memo Time Capsule & Broadsheet Poster Studio"
published: false
tags: devchallenge, newyearchallenge, solana, webdev
---

<!--
  DEV.to Pre-Publish Checklist (for author before toggling published: true):
  1. AI Disclosure selector in DEV.to editor: select "Some AI (AI-assisted)".
  2. Upload the Playwright screenshots (desktop hero, constellation, time capsule, poster, dark mode, mobile) via DEV.to's image uploader and replace the image URL placeholders in the Demo section below.
  3. Confirm GitHub Pages (branch: main, folder: /docs) is live at the Demo URL before publishing.
-->

*This is a submission for the [DEV New Year Challenge: Build Your 2026 Archive](https://dev.to/challenges/new-year-2026-12-30)*

## What I Built

**FOLIO // 2026** is a zero-dependency, offline-capable living engineering archive and digital time capsule built as a museum-style editorial broadsheet instead of a dark-glass dashboard.

When I sat down to archive my 2026, I realized a static "here are some links I made" page misses the point of an archive. A good archive should do two things:

1. **Tell an honest story of what actually happened this year** — not just repo titles, but what broke, what surprised me, and which engineering constraints stuck.
2. **Remain readable and useful years from now — for anyone visiting.** If you open FOLIO // 2026 today, you can explore my curated 2026 archive (`@NGrey9`) *or* type your own public GitHub username (or drop a local JSON file, or add non-GitHub life milestones) to generate your own interactive constellation, SHA-256 + Solana Devnet time-capsule seal, and print-ready 1200 x 1600 exhibition poster in seconds — completely client-side with zero sign-up and zero API key wall.

### How I Decided What Belonged in My 2026 Archive

Across 2026 I pushed **65 original public repositories** on GitHub and expanded my independent studio catalog (`nhannt-studio`) to **81 self-contained browser labs**. Putting all 65 repos on one screen would turn the year into noise, so I curated **16 representative Exhibition Plates** organized across five engineering tracks that genuinely defined my year:

- **AppSec & MCP:** `pinfence` (Node.js 24 scanner for stealth Unicode Tag-Block & MCP tool-poisoning payloads), `webhook-doctor` (CLI red-teaming Polar/Svix/Stripe/GitHub webhooks against 6 real attacks), `mcp-firewall-check` (offline MCP 2025 auditor emitting SARIF 2.1.0), `rowfence` (PostgreSQL/Supabase Row-Level Security migration auditor), and `openapi-auth-auditor` (offline OWASP API Top 10:2023 spec auditor).
- **Solana & Ledgers:** `SolScope` (`superteam-solana-build`, a pure-JS Solana Token-2022 extension auditor and binary wire transaction firewall), `anchorpulse` (Anchor IDL diffing and 8-rule static scanner), and `taoguard-subnet-kit` (Yuma Consensus simulator).
- **Voice & Agentic AI:** `relayguard-voice` (real-time Twilio ConversationRelay security guard) and `agent-trust-desk` (14-rule deterministic manifest & MCP conformance workbench).
- **Interactive Labs:** `nhannt-studio` (81 zero-backend interactive browser labs), `veristack-security-sandbox` (5 static browser AppSec engines, 38 OWASP/CWE rules), and `typhoonpulse-ai4sdgs` (multi-hazard typhoon and flood early-warning workbench tailored to Central Vietnam).
- **Compliance & Infrastructure:** `euflow-einvoice` (EN 16931 XRechnung 3.0.2 & ZUGFeRD 2.3 generator), `craguard` (zero-dependency Rust CLI for EU CRA Article 14), and `certcliff-2027` (47-day TLS certificate cliff readiness toolkit).

Every single plate carries an honest **Field Note ("What Broke & What I Learned")** — because the bugs that humbled me (Express parsing `req.body` before HMAC verification, floating-point VAT drift before switching to integer minor units, invisible `U+E0000` Unicode smuggling in tool manifests) are the parts worth remembering in 2030.

## Demo

- **Live Deployed App (GitHub Pages `main /docs`):** `https://ngrey9.github.io/dev-new-year-2026-archive/`
- **Zero-Cost, Zero-Login Experience:** Opens immediately on desktop and mobile (`143.95 KB` total uncompressed client bundle, `0` external CDNs, `0` tracking requests).

### Highlights in Action

1. **Exhibition Cover & Live GitHub Importer (Archival Linen & Observatory Slate themes):** Switch seamlessly between warm museum-paper Linen mode and high-contrast Observatory Slate dark mode, toggle reduced motion, load any public GitHub username, try offline presets, or export portable JSON / OWASP-safe CSV.
   *(Attach screenshot: `folio-desktop-hero.png` & `folio-desktop-dark.png`)*
2. **Plate I — Interactive 2026 Commit Constellation & Orbital Cadence:** Keyboard-navigable SVG star chart (`Tab`, `ArrowLeft`/`ArrowRight`, `Enter`) with deterministic 2D label collision avoidance, Bezier discipline filaments, synchronized Specimen Inspector Card, and twin Language Spectrum + Monthly Cadence charts.
   *(Attach screenshot: `folio-desktop-constellation.png`)*
3. **Plate III — 2027 Sealed Intentions, Solana SPL Memo v2 Proof & Curatorial Notes:** Edit 2027 commitments, pick an unlock date (`2027-12-31`, `2028-01-01`, `2030-01-01`), watch the canonical Web Crypto `SHA-256` digest and binary Solana Legacy wire message update live, query Solana Devnet slots or verify on-chain Devnet Memo signatures, and read the instant offline curatorial note (with optional BYOK Gemini 2.5 Flash synthesis).
   *(Attach screenshot: `folio-desktop-capsule.png`)*
4. **Plate IV — Generative 1200 x 1600 Broadsheet Poster Studio:** Customize across three WCAG 2.1 AAA print palettes (*Archival Cotton*, *Observatory Blueprint*, *Botanical Monograph*), toggle catalog density and the 2027 cryptographic seal stamp, and download a watermark-free standalone `.svg` or `1200 x 1600` `.png`.
   *(Attach screenshot: `folio-desktop-poster.png` & `folio-mobile-390.png`)*

## Code

- **Public GitHub Repository (MIT License):** `https://github.com/NGrey9/dev-new-year-2026-archive`

The repository has **zero runtime dependencies and zero build bundler**:

- `src/index.html` & `src/styles.css` — Strict-CSP semantic HTML5 shell and WCAG 2.1 AAA (`>= 7.5:1`) editorial typography and grid system.
- `src/js/constellation.mjs` — Orbital SVG constellation with deterministic 2D bounding-box label collision avoidance + `paint-order="stroke"` halos and cadence strip.
- `src/js/solana-capsule.mjs` — Zero-dependency Base58/Base64 codecs, strict 32-byte/64-byte key validation, Web Crypto `SHA-256` canonical snapshot hashing, binary Solana Legacy wire message encoder/decoder targeting `SPL Memo v2`, and live Devnet JSON-RPC verifier.
- `src/js/github-loader.mjs` — Browser GitHub REST API importer with discipline classification and graceful `403` rate-limit / offline fallback.
- `src/js/curator.mjs` — Instant deterministic offline curatorial essay generator + optional BYOK Google AI Studio (`gemini-2.5-flash`) enhancer.
- `src/js/poster.mjs` — Generative `1200 x 1600` museum broadsheet SVG poster builder + native offscreen `<canvas>` PNG exporter.
- `src/js/security.mjs` — `esc()`, `escSvg()`, `safeUrl()`, prototype-pollution guards, OWASP CWE-1236 formula-safe CSV serializer, and exact `0.04045` sRGB WCAG 2.1 luminance math.
- `tests/archive.test.mjs` — 21 automated `node --test` invariants (`npm test`, all passing).
- `docs/` — Byte-identical GitHub Pages mirror synced and verified via `npm run sync`.

## How I Built It

### 1. Why Zero External CDNs & Zero Frameworks?

Too many personal archives from five years ago are broken today because a font CDN changed, a free backend expired, or a build tool rotted. I built **FOLIO // 2026** in native ES Modules (`src/js/*.mjs`), pure CSS custom properties, and inline SVG so the entire site is `143.95 KB` uncompressed, works directly from static GitHub Pages (`$0` hosting), enforces a strict Content-Security-Policy with zero inline scripts, and runs offline after first load.

### 2. Solving SVG Data-Viz Collisions Deterministically

Early iterations of the Commit Constellation looked great on my sparse early-2026 months, then immediately collided in November and December when I shipped five security tools back to back. Instead of hardcoding manual coordinates (which breaks the moment a visitor loads their own GitHub handle!), `constellation.mjs` runs:

- **Orbital slot staggering** when multiple artifacts share a `(discipline, month)` cell.
- **A deterministic 2D bounding-box label placer** testing 6 offset candidates around each star against both other nodes and previously placed text boxes, giving the currently selected node highest placement priority.
- **SVG `paint-order="stroke"` surface halos** so text never gets struck through by horizontal track meridians.

### 3. Security, Accessibility & Automated Verification

Because 2026 was my year of building security tools, I held this archive to the same standard:

- **Every untrusted string** (GitHub bios, repo names, imported JSON files, user-added milestones, Gemini outputs) passes through `esc()` for HTML or `escSvg()` for XML/SVG, and every external link passes through `safeUrl()` allowing only `http:` and `https:`.
- **Imported archive JSON** enforces a `256 KB` ceiling and strips `__proto__`, `constructor`, and `prototype` keys before mapping fields.
- **CSV export** applies OWASP CWE-1236 formula neutralization (`=`, `+`, `-`, `@`, `\t`, `\r` prefixed cleanly and CRLFs normalized).
- **Exact WCAG 2.1 AAA Contrast:** Every foreground/background pair across Archival Linen, Observatory Slate, and all three Poster Print Palettes is mathematically verified `>= 7.0:1` (actually `>= 8.0:1`) in `tests/archive.test.mjs` using the exact `0.04045` sRGB threshold.
- **Headless Chromium Verification:** `scripts/verify-playwright.mjs` checks `1440 x 900` desktop and `390 x 844` mobile for `0` console errors, `0` page errors, `0` external network requests on load, and `0px` horizontal overflow.

### 4. Honest Note on AI Assistance

I used AI coding assistance during architecture brainstorming, test-vector generation, and visual polish passes — while designing the zero-dependency architecture, writing and verifying every security invariant, inspecting Playwright screenshots pixel-by-pixel, and writing my own honest 2026 field notes and 2027 commitments.

## Prize Categories

I am submitting **FOLIO // 2026** to the overall **Build Your 2026 Archive** prompt as well as two optional prize categories where the technologies directly strengthen the time-capsule concept without adding any paywall or key gate:

### Best use of Solana

A digital time capsule is far more meaningful when you can cryptographically prove years later that your 2026 record and 2027 commitments were sealed at the end of 2026.

- **Pure Zero-Dependency Solana Binary Wire Codec (`src/js/solana-capsule.mjs`):** Rather than shipping a multi-megabyte bundled SDK, I implemented a pure Base58/Base64 codec, compact-u16 wire serializer, strict 32-byte PublicKey and 64-byte Signature validators, and a Legacy Solana Wire Message encoder/decoder targeting the official **SPL Memo v2 Program (`MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr`)**.
- **Deterministic Canonical SHA-256 Attestation:** Every edit to your archive or 2027 intentions recalculates a Web Crypto `SHA-256` digest and packs it into `FOLIO2026|v1|@<handle>|plates=<n>|unlock=<date>|sha256=<24hex>`.
- **Live `$0` Solana Devnet JSON-RPC 2.0 Integration:** Directly from the browser (zero private keys ever requested), visitors can:
  1. Query live **Solana Devnet** (`getLatestBlockhash` + `getEpochInfo`) to bind the unsigned SPL Memo wire payload to a real confirmed slot.
  2. Copy a shell-sanitized 1-line `solana transfer --url devnet --with-memo ...` CLI command (or detect a browser Solana wallet) to anchor their archive hash at `$0` real cost.
  3. Paste any Devnet transaction signature to run live `getTransaction` verification comparing the on-chain SPL Memo against the active archive's `SHA-256`.
  4. Inspect any public Solana address's 2026 on-chain transaction history via `getSignaturesForAddress` (Devnet or Mainnet) and fold that milestone directly into their 2026 Commit Constellation.

### Best use of Google AI

- **Zero-Key-Wall Curatorial Synthesis (`src/js/curator.mjs`):** Every visitor gets an immediate, honest curatorial monograph note computed deterministically offline with zero API key required.
- **Optional BYOK Gemini 2.5 Flash Enhancer:** Visitors who bring a free Google AI Studio key can open the expandable curator drawer, inspect the exact structured JSON prompt before sending, and invoke `v1beta/models/gemini-2.5-flash:generateContent` with `responseMimeType: "application/json"`. For strict key hygiene, the key is held strictly in memory, transmitted only via the `x-goog-api-key` header (never in query parameters or `localStorage`), cleared immediately after use, and all model output is sanitized before rendering.
