# token-wrapped

**Your 2026 in Token** — Turn your AI coding token telemetry into an architectural Year Wall card, interactive story recap, full telemetry breakdown, and embeddable GitHub README badge.

Live app: **[https://token-wrapped.com](https://token-wrapped.com)**

[![@sleep9ull 2026 Token Year Wall](https://token-wrapped.com/api/card.png?source=tokens&username=sleep9ull&year=2026)](https://token-wrapped.com/u/tokens/sleep9ull)

---

## Supported Data Sources

| Source | Input Method | Notes |
| --- | --- | --- |
| **[tokens.ci](https://tokens.ci)** | Public handle (`@username`) | Pulls rich wrapped RSC telemetry or `/api/users/:username` |
| **[tokscale.ai](https://tokscale.ai)** | Public handle (`@username`) | Pulls public contribution calendar, spend, models, and clients |
| **[viberank.app](https://www.viberank.app)** | Public handle (`@username`) | Pulls profile totals, tools, and daily breakdown |
| **[Magpie](https://github.com/yetone/magpie)** | Local gateway (`127.0.0.1:3425`) or browser file stream | Runs strictly in-browser with zero server upload (see below) |

Missing a token tracker? [Request a source on GitHub](https://github.com/sleep9ull/token-wrapped/issues).

---

## Using Magpie (Local-First)

`token-wrapped` supports Magpie (`yetone/magpie`) completely inside your browser tab without uploading usage logs or transcripts to any server:

- **Option A — Connect Local Magpie Gateway**
  1. In Magpie Desktop/Web: open **Settings → Network and sharing → Web pages** and add `https://token-wrapped.com`.
  2. In your terminal, create a read-only gateway key:
     ```bash
     magpie gateway-key add token-wrapped --read-only
     ```
  3. Paste the key in the **Magpie** tab and click **Connect Magpie →**.
     `token-wrapped` queries `/v1/magpie/usage/requests?period=all&limit=1`, merges exact 30-day daily buckets (`/v1/magpie/usage/requests?period=30d&limit=1`), and falls back to `/v1/magpie/usage?period=all` when needed.

- **Option B — Stream Export Files (Zero-Config)**
  1. Export your full history (recommended, includes exact daily timestamps and cost):
     ```bash
     magpie usage --csv all > magpie-2026.csv
     ```
  2. Select `magpie-2026.csv` (or `~/.config/magpie/usage.jsonl` / saved gateway JSON). Files up to 512 MB are streamed line-by-line in the browser using `ReadableStream` without exhausting memory.

---

## Features

- **3 Interactive Modes**:
  - **Year Wall** — Customizable share card studio.
  - **Story Mode** — Animated slide-by-slide recap of totals, streaks, model shifts, cache efficiency, and persona.
  - **Full Telemetry** — Interactive daily activity matrix (`TokenWallSvg`), token composition bar, monthly rhythm, weekday cadence, quarter evolution, and top models/clients/providers tables.
- **4 Card Layouts**:
  - `Monograph Wall` (`16:10`, `960×600`)
  - `Specimen 9:16` (`9:16`, `420×748`)
  - `Dossier Grid` (`9:16`, `420×748`)
  - `Blueprint Dark` (`9:16`, `420×748`)
- **4 Surface Palettes** (`theme`): `sheet` (*Drafting Sheet*), `paper` (*Pure Paper*), `chartreuse` (*Chartreuse Press*), `carbon` (*Carbon Blueprint*).
- **High-DPI PNG Export & Clipboard Copy**: Client-side capture via `modern-screenshot` with self-hosted embedded WOFF2 fonts (`Instrument Sans` & `IBM Plex Mono`).
- **Multi-Destination Share Panel**: Tailored copy + compose intent workflows for **X**, **Threads**, **Bluesky**, **LinkedIn**, **Reddit**, and **Plain Text**, paired with dynamic server-rendered `1200×630` PNG Twitter/OpenGraph cards (`/api/card.png`) so pasting a link on X automatically attaches your Year Wall card preview.
- **Live Community User Wall**: Tracks wrapped developers, request volume, total tokens, and recent clickable avatar marquee via a Cloudflare SQLite Durable Object (`WallDirectory`).

---

## Embed in GitHub README

Embed a live badge using either `/api/card.svg` (lightweight vector) or `/api/card.png` (universal PNG):

```md
[![@sleep9ull 2026 Token Year Wall](https://token-wrapped.com/api/card.svg?source=tokens&username=sleep9ull&year=2026&theme=sheet)](https://token-wrapped.com/u/tokens/sleep9ull)
```

Supported query parameters:

| Parameter | Values | Default |
| --- | --- | --- |
| `source` | `tokens`, `tokscale`, `viberank` | `tokens` |
| `username` | Public handle on the selected source | `sleep9ull` |
| `year` | `2024`–`2030` | `2026` |
| `theme` | `sheet`, `paper`, `chartreuse`, `carbon` | `sheet` |

---

## Architecture & Project Structure

Built as a full-stack edge application on **Cloudflare Workers** (`cf` CLI + `@cloudflare/vite-plugin`), **Hono**, **React 18**, **TypeScript**, and **Framer Motion**.

```text
token-wrapped/
├── cloudflare.config.ts          # Worker config, domains, assets, WallDirectory SQLite DO
├── index.html                    # SPA shell & default OpenGraph / Twitter Card tags
├── package.json                  # Scripts: dev, build, deploy, typecheck, sync:demo
├── public/
│   ├── demo-avatar.png
│   ├── favicon.svg
│   └── fonts/                    # Self-hosted WOFF2 (client PNG) & TTF (server OG PNG)
├── scripts/
│   └── sync-demo.mjs             # Refreshes src/data/demo-sleep9ull.json specimen
├── src/
│   ├── App.tsx                   # Routing (/u/:source/:username), report loading, community wall
│   ├── i18n.ts                   # UI copy
│   ├── components/
│   │   ├── LandingGenerator.tsx  # Hero, data source picker, handle form, demo preview
│   │   ├── MagpieImportPanel.tsx # Consent-gated Magpie gateway & streaming file importer
│   │   ├── ReportWorkspace.tsx   # Studio toolbar, PNG export/copy, multi-platform Share panel
│   │   ├── StoryPlayer.tsx       # Step-by-step animated 2026 story slides
│   │   ├── TelemetryView.tsx     # Full telemetry dashboard & interactive heatmap
│   │   ├── CommunityWall.tsx     # Dark community stats banner & dual avatar marquee
│   │   ├── TokenWallSvg.tsx      # Activity matrix renderer (trimmed to actual asOfDate)
│   │   ├── PlusMarks.tsx         # Drafting crosshair marks & architectural avatars
│   │   └── cards/                # MonographWall, SpecimenCard, DossierGrid, TerminalBlueprint
│   ├── shared/
│   │   ├── schema.ts             # Unified YearWallReport & CommunityWallStats types
│   │   └── normalize.ts          # Normalizers for tokens.ci, tokscale, viberank, Magpie streams
│   ├── styles/theme.css          # Drafting-sheet CSS tokens, controls, marquee animations
│   ├── theme/design.ts           # Wall palettes, formatters, trimmed activity grid builder
│   └── utils/exportFonts.ts      # Base64 WOFF2 CSS builder for crisp client-side PNG capture
└── worker/
    ├── index.ts                  # Hono API, HTMLRewriter dynamic OG, WallDirectory SQLite DO
    ├── cardSvg.ts                # 1200×630 drafting-sheet SVG generator
    └── wasm.d.ts                 # WASM module typing for @resvg/resvg-wasm
```

---

## API Reference

| Endpoint | Method | Description |
| --- | --- | --- |
| `/api/health` | `GET` | Health check (`{ ok, service, year }`) |
| `/api/wrapped` | `GET` | Fetch & normalize `tokens` / `tokscale` / `viberank` report (`?source=&username=&year=&refresh=1`); cached 15m and recorded to `WallDirectory` |
| `/api/card.svg` | `GET` | Render `1200×630` SVG Year Wall card (`?source=&username=&year=&theme=`) |
| `/api/card.png` | `GET` | Rasterize `1200×630` PNG card via `@resvg/resvg-wasm` with embedded TTF fonts |
| `/api/community` | `GET` | Return aggregate stats & latest 30 wrapped users (`?fresh=1` bypasses 15s cache) |
| `/api/avatar` | `GET` | Allowlisted CORS avatar proxy for clean client PNG export |
| `/u/:source/:username` | `GET` | Serves SPA with `HTMLRewriter`-injected dynamic stats title, description, and `1200×630` PNG `og:image` / `twitter:image` |

---

## Local Development & Self-Hosting

### Prerequisites

- Node.js `>= 22.18` (tested on Node `24.14.0`)
- Cloudflare account & `cf` authentication (`CLOUDFLARE_API_TOKEN` or `npx cf auth login`) for deployment

### Setup & Run Locally

```bash
git clone https://github.com/sleep9ull/token-wrapped.git
cd token-wrapped
npm install
npm run dev
```

Available scripts in `package.json`:

- `npm run dev` — Start local Cloudflare Workers + Vite dev server (`cf dev`)
- `npm run typecheck` — Run `tsc --noEmit`
- `npm run build` — Typecheck and bundle client SPA + SSR Worker (`tsc --noEmit && cf build`)
- `npm run deploy` — Build and deploy Worker, static assets, and `WallDirectory` SQLite Durable Object (`cf deploy`)
- `npm run sync:demo` — Refresh `src/data/demo-sleep9ull.json`

### Deploy Your Own Instance

Update `accountId`, `worker.name`, and `worker.domains` inside [cloudflare.config.ts](cloudflare.config.ts), then deploy:

```bash
npx cf deploy
```

No external database provisioning is required — `WallDirectory` uses a SQLite-backed Durable Object declared directly in `cloudflare.config.ts`.

---

## Privacy

- Public data (`tokens.ci`, `tokscale.ai`, `viberank.app`) uses only telemetry already published on each user's public profile page.
- Generating cards from **Magpie** requires explicit checkbox consent and parses gateway responses / `.csv` / `.jsonl` / `.json` files **100% locally inside your browser tab**. Prompts, conversation logs, and Magpie metrics are never uploaded to `token-wrapped.com` or recorded in the Community User Wall.
- README badge fetches (`/api/card.svg` and `/api/card.png`) are excluded from Community User Wall counters.

---

## Issues & Requests

Found a bug or want support for another AI coding telemetry platform?
Open an issue at [github.com/sleep9ull/token-wrapped/issues](https://github.com/sleep9ull/token-wrapped/issues).
