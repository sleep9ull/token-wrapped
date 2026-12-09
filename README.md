# token-wrapped

**Your AI year, unwrapped.** — Turn a full year of AI coding tokens, streaks, and favorite models into an architectural **Year Wall**, animated **Story Mode** video, **Full Telemetry** breakdown, and embeddable **GitHub README** badge.

- Live app: **[https://token-wrapped.com](https://token-wrapped.com)**
- Agent / LLM docs: **[https://token-wrapped.com/llms.txt](https://token-wrapped.com/llms.txt)** ([llms-full.txt](https://token-wrapped.com/llms-full.txt))
- Local CLI on npm: **[token-wrapped-cli](https://www.npmjs.com/package/token-wrapped-cli)**

[![@sleep9ull 2026 Token Year Wall](https://token-wrapped.com/api/card.png?source=tokens&username=sleep9ull&year=2026&v=3)](https://token-wrapped.com/u/tokens/sleep9ull)

---

## Supported Data Sources

| Source | Input Method | Notes |
| --- | --- | --- |
| **[Local CLI (`npx token-wrapped-cli`)](https://www.npmjs.com/package/token-wrapped-cli)** | Desktop CLI (zero upload) | Scans local Claude Code, Codex, OpenCode, Pi & Gemini CLI logs and opens your report via `#local=` fragment |
| **[tokens.ci](https://tokens.ci)** | Public handle (`@username`) | Pulls rich wrapped RSC telemetry or `/api/users/:username` |
| **[tokscale.ai](https://tokscale.ai)** | Public handle (`@username`) | Pulls public contribution calendar, spend, models, and clients |
| **[viberank.app](https://www.viberank.app)** | Public handle (`@username`) | Pulls profile totals, tools, and daily breakdown |

Missing a token tracker? [Request a source on GitHub](https://github.com/sleep9ull/token-wrapped/issues).

---

## Local CLI (Privacy-First, Zero Upload)

If you prefer not to upload AI coding usage to a third-party tracker, run the desktop CLI inside any terminal:

```bash
npx token-wrapped-cli
```

Optional flags:

- `--name <handle>` — Custom `@handle` displayed on the Year Wall card (defaults to your Git username or `local`)
- `--year <year>` — Target calendar year (`2026` default)
- `--url <origin>` — Target web app URL (`https://token-wrapped.com` default)

`token-wrapped-cli` reads local token counters from `~/.claude/`, `~/.codex/`, `~/.pi/`, `~/.local/share/opencode/`, and `~/.gemini/`, compresses only aggregated usage stats into a `#local=tw1...` URL fragment, and opens your browser directly. Everything in the URL fragment stays strictly client-side and is never transmitted to any server; opening a local report sends only a zero-PII anonymous counter ping (`POST /api/local-hit` with a hashed random browser UUID — no handle, logs, or token stats) to update the aggregate `SO FAR` counter without listing the user on the public wall.

---

## Features

- **Story Mode (Default Recap Flow)**: Multi-slide animated recap with kinetic counters, API-equivalent cost slide, top 10 models leaderboard, `curated by token-wrapped.com` watermark, and client-side **Download MP4** H.264 video export.
- **2 Year Wall Card Layouts**:
  - `Landscape` (`MonographWall`, `16:10`, `960×600`) — Architectural drafting sheet with header, KPIs, 50-week activity matrix, 4-tile telemetry strip, top models, 12-month rhythm bars, and cache & cadence metrics.
  - `Portrait` (`TerminalBlueprint`, `9:16`, `380×675`) — Mobile-ready blueprint card with hero counter, 10 schematic telemetry tiles, secondary models, and compact activity matrix.
- **2 Surface Palettes (`theme`)**: `sheet` (*Drafting Sheet*) and `carbon` (*Carbon Blueprint*).
- **Architectural Plotter Animation & High-DPI PNG Export**: Cards draft themselves on render and export cleanly to crisp high-DPI PNG via `modern-screenshot` with embedded WOFF2 fonts (`Instrument Sans` & `IBM Plex Mono`).
- **Full Telemetry View**: Interactive daily contribution heatmap (`TokenWallSvg`), composition breakdown, monthly rhythm, weekday cadence, and model/client tables.
- **Direct Multi-Platform Share Strip**: One-click formatted share copy for **X**, **LinkedIn**, **Threads**, **Bluesky**, **Reddit**, and **Text**, paired with dynamic `1200×630` OpenGraph PNG cards (`/api/card.png`).
- **Live Community User Wall**: Tracks wrapped developers and request metrics via a Cloudflare SQLite Durable Object (`WallDirectory`).

---

## Embed in GitHub README

Embed a live SVG badge (or universal PNG) inside any Markdown README or website:

```md
[![@sleep9ull 2026 Token Year Wall](https://token-wrapped.com/api/card.svg?source=tokens&username=sleep9ull&year=2026&theme=sheet)](https://token-wrapped.com/u/tokens/sleep9ull)
```

Supported query parameters:

| Parameter | Values | Default |
| --- | --- | --- |
| `source` | `tokens`, `tokscale`, `viberank` | `tokens` |
| `username` | Public handle on the selected source | `sleep9ull` |
| `year` | `2024`–`2030` | `2026` |
| `theme` | `sheet`, `carbon` | `sheet` |

---

## Architecture & Project Structure

Built as a monorepo on **Cloudflare Workers** (`cf` CLI + `@cloudflare/vite-plugin`), **Hono**, **React 18**, **TypeScript**, and **Framer Motion**.

```text
token-wrapped/
├── cloudflare.config.ts            # Worker config, custom domains, assets, WallDirectory SQLite DO
├── index.html                      # SPA shell, JSON-LD (WebSite, SoftwareApplication, FAQPage), semantic fallback
├── packages/
│   └── cli/                        # npm package `token-wrapped-cli` local agent log scanner
├── public/
│   ├── robots.txt                  # Search & AI crawler rules (OAI-SearchBot, GPTBot, ClaudeBot, PerplexityBot)
│   ├── llms.txt & llms-full.txt    # Agent & LLM-readable site documentation
│   ├── favicon.svg
│   └── fonts/                      # Self-hosted WOFF2 (client PNG) & TTF (server OG PNG)
├── src/
│   ├── App.tsx                     # Routing (/demo, /u/:source/:username, #local=), dynamic title/canonical sync
│   ├── i18n.ts                     # UI copy
│   ├── components/
│   │   ├── LandingGenerator.tsx    # Hero, data source picker, Local CLI panel, Demo preview, About & FAQ
│   │   ├── LocalImportPanel.tsx    # Desktop Local CLI command builder & token paste importer
│   │   ├── StoryPlayer.tsx         # Kinetic Story Mode player + client MP4 export
│   │   ├── ReportWorkspace.tsx     # Year Wall studio, PNG export, Share copy, README embed snippets
│   │   ├── TelemetryView.tsx       # Full telemetry dashboard & interactive heatmap
│   │   ├── CommunityWall.tsx       # Dark community stats banner & marquee
│   │   └── cards/                  # MonographWall (16:10), TerminalBlueprint (9:16)
│   ├── shared/                     # Normalized report schema, local payload codec
│   └── styles/theme.css            # Drafting-sheet CSS tokens, animations, responsive grids
└── worker/
    ├── index.ts                    # Hono API, 301 www->apex redirect, sitemap.xml, HTMLRewriter SEO, WallDirectory DO
    ├── cardSvg.ts                  # 1200×630 drafting-sheet SVG generator
    └── wasm.d.ts                   # @resvg/resvg-wasm typing
```

---

## API & Discovery Endpoints

| Endpoint | Method | Description |
| --- | --- | --- |
| `/robots.txt` | `GET` | Crawler rules allowing Google/Bing plus OAI-SearchBot, GPTBot, ClaudeBot, PerplexityBot |
| `/sitemap.xml` | `GET` | Dynamic XML sitemap including `/`, `/demo`, and wrapped public profiles |
| `/llms.txt`, `/llms-full.txt` | `GET` | LLM and AI agent structured documentation |
| `/api/health` | `GET` | Health check (`{ ok, service, year }`) |
| `/api/wrapped` | `GET` | Fetch & normalize `tokens` / `tokscale` / `viberank` report; cached 15m |
| `/api/card.svg` | `GET` | Render `1200×630` SVG Year Wall card |
| `/api/card.png` | `GET` | Rasterize `1200×630` PNG card via `@resvg/resvg-wasm` |
| `/api/community` | `GET` | Aggregate stats & latest wrapped users |
| `/u/:source/:username` | `GET` | Profile page with dynamic canonical URL, `<title>`, `#root` fallback, and `1200×630` OG card |

---

## Local Development & Self-Hosting

```bash
git clone https://github.com/sleep9ull/token-wrapped.git
cd token-wrapped
npm install
npm run dev
```

Scripts in `package.json`:

- `npm run dev` — Start local Cloudflare Workers + Vite dev server (`cf dev`)
- `npm run typecheck` — Run `tsc --noEmit`
- `npm run build` — Typecheck and bundle client SPA + SSR Worker (`tsc --noEmit && cf build`)
- `npm run deploy` — Build and deploy Worker, static assets, and `WallDirectory` SQLite Durable Object (`cf deploy`)

---

## Privacy, Data Handling & Disclaimer

- **Zero cookies & zero tracking**: The frontend sets no analytics cookies or third-party trackers.
- **Public tracker data (`tokens.ci`, `tokscale.ai`, `viberank.app`)**: Uses only telemetry that developers have already published on public profiles. Public lookups store minimal summary metadata (source, handle, display name, avatar URL, aggregate token/cost totals, timestamp) in `WallDirectory` for the Community Wall and `sitemap.xml`. Want a handle removed from the Community Wall / sitemap? Open an issue on GitHub and it will be removed promptly.
- **Local CLI (`npx token-wrapped-cli`)**: Runs strictly on desktop with zero network requests and never reads prompts, code, API keys, `~/.config/gh/hosts.yml`, `git config user.email`, or OS login usernames. Aggregated token counts are compressed into the client-side `#local=` URL fragment and never uploaded to `token-wrapped.com`.
- **No affiliation**: `token-wrapped` is an independent open-source project and is not affiliated with or endorsed by Anthropic, OpenAI, Google, GitHub, Cloudflare, tokens.ci, tokscale.ai, or viberank.app. All statistics and estimated API-equivalent costs are informational approximations provided as-is.
- **Issues & takedown requests**: Found a bug or want support/removal? Open an issue at [github.com/sleep9ull/token-wrapped/issues](https://github.com/sleep9ull/token-wrapped/issues).

---

## License

Licensed under the [MIT License](LICENSE).
