# FOLIO // 2026 — A Living Engineering Archive & Cryptographic Time Capsule

> Built for the **DEV New Year Challenge — Build Your 2026 Archive** (`#devchallenge`, `#newyearchallenge`).
> **100% client-side · $0 hosting · Zero external CDNs · Zero API key walls · WCAG 2.1 AAA (>= 7.5:1) · Pure ES Modules**

## What Is FOLIO // 2026?

**FOLIO // 2026** turns a developer's 2026 into an inspectable, magazine-grade digital monograph that **any visitor can immediately personalize for their own year**:

1. **Interactive 2026 Commit Constellation & Orbital Cadence (`src/js/constellation.mjs`):**
   - Plots artifacts across 12 monthly meridians (`Jan–Dec 2026`) and 5 engineering disciplines (*AppSec & MCP*, *Solana & Ledgers*, *Voice & Agentic AI*, *Interactive Labs*, *Compliance & Infra*) with deterministic 2D label collision avoidance.
   - Fully keyboard-accessible (`Tab`, `ArrowLeft`/`ArrowRight`, `Enter`/`Space`) and synchronized with a Specimen Inspector Card, discipline filters, keyword search, and twin Language Spectrum + Monthly Cadence SVG charts.
2. **Live "Make It Yours" GitHub 2026 Importer (`src/js/github-loader.mjs`):**
   - Queries the public GitHub REST API directly in the browser for any handle (`@NGrey9` verified archive loaded by default).
   - Graceful HTTP 403 rate-limit & offline fallback, 3 instant offline sample editions, personal non-GitHub milestone composer, portable JSON import/export (with prototype-pollution & 256 KB guards), and **OWASP CWE-1236 formula-safe CSV export**.
3. **2026 → 2027 Time Capsule + Solana SPL Memo v2 Cryptographic Seal (`src/js/solana-capsule.mjs`):**
   - Computes a deterministic Web Crypto **SHA-256** canonical fingerprint of the active 2026 archive and sealed 2027 intentions.
   - Encodes and decodes a zero-dependency binary **Solana Legacy Wire Message** targeting the **SPL Memo v2 Program (`MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr`)**.
   - Connects live (`$0` cost, zero private keys requested) to **Solana Devnet JSON-RPC (`https://api.devnet.solana.com`)** to bind real slots/blockhashes, verify any Devnet SPL Memo transaction signature against the archive SHA-256 digest, or fold a public Solana address's 2026 on-chain transaction history into the Constellation.
4. **Deterministic Local Curator + Optional BYOK Google AI (`src/js/curator.mjs`):**
   - Ships with an instant offline curatorial monograph engine (zero API key wall).
   - Optional expandable **Google AI Studio (`gemini-2.5-flash`)** synthesizer with transparent prompt inspection and ephemeral memory-only key handling via the `x-goog-api-key` request header (never persisted to storage or URLs).
5. **Generative 1200 × 1600 Museum Broadsheet Poster Exporter (`src/js/poster.mjs`):**
   - Exports a crisp, print-ready standalone **`.svg`** or retina **`1200 × 1600` `.png`** keepsake poster across 3 WCAG 2.1 AAA print palettes (*Archival Cotton*, *Observatory Blueprint*, *Botanical Monograph*) — zero watermarks, zero telemetry.

## Quick Start (Zero Dependencies — Node.js 20+)

```bash
# 1. Sync canonical src/ -> docs/ mirror (GitHub Pages main /docs ready)
npm run sync

# 2. Run the full automated test suite (21 tests: security, WCAG AAA, GitHub parser, Solana wire codec, SVG escaping, parity)
npm test

# 3. Serve docs/ locally with any static HTTP server (e.g. Python or Node)
python -m http.server 8080 --directory docs
# Open http://127.0.0.1:8080/
```

## Architecture

```
src/
├── index.html             # Strict-CSP semantic HTML5 editorial shell
├── styles.css             # Archival Linen & Observatory Slate themes (WCAG 2.1 AAA >= 7.5:1)
└── js/
    ├── security.mjs       # esc(), escSvg(), safeUrl(), OWASP CWE-1236 CSV, JSON guard, exact 0.04045 WCAG math
    ├── data-default.mjs   # Verified 2026 archive (@NGrey9) + 2 offline sample personas
    ├── github-loader.mjs  # Public GitHub 2026 importer + graceful 403/offline fallback
    ├── solana-capsule.mjs # Pure Base58/Base64 codec, SHA-256 digest, SPL Memo v2 wire builder, Devnet JSON-RPC verifier
    ├── curator.mjs        # Deterministic offline curator + optional BYOK Gemini 2.5 Flash client
    ├── constellation.mjs  # Accessible orbital constellation SVG (2D label collision avoidance) + cadence strip
    ├── poster.mjs         # Generative 1200x1600 broadsheet poster SVG + offscreen canvas PNG exporter
    └── app.mjs            # Zero-dependency UI controller
docs/                      # Byte-identical GitHub Pages deployment mirror (branch: main, folder: /docs)
tests/archive.test.mjs     # 21 automated node --test invariants
scripts/
├── sync-docs.mjs          # Pure UTF-8 LF sync + < 150 KB client budget check
└── verify-playwright.mjs  # Headless Chromium verification (1440px desktop & 390px mobile)
```

## Security & Accessibility Guarantees

- **Strict CSP:** No inline scripts, no `'unsafe-eval'`, zero external script/font/CSS CDNs.
- **XSS & Injection Hardening:** Strict `esc()` / `escSvg()` escaping across every DOM and SVG sink, `safeUrl()` protocol allowlist (`http:`/`https:` only), prototype-pollution key stripping (`__proto__`, `constructor`, `prototype`), and OWASP CWE-1236 CSV formula neutralization.
- **WCAG 2.1 AAA Contrast:** Every foreground/background pairing across Light mode, Dark mode, and all 3 Poster Print Palettes is mathematically verified `>= 7.0:1` using the exact `0.04045` sRGB linearization threshold in `tests/archive.test.mjs`.
- **Reduced Motion:** Honors OS `prefers-reduced-motion` automatically and provides an explicit masthead toggle.

## License

MIT License — see [LICENSE](./LICENSE).
