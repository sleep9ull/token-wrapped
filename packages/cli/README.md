# token-wrapped-cli

Scan your local AI coding agent logs and open your architectural **2026 Year Wall** on [token-wrapped.com](https://token-wrapped.com).

100% local privacy: raw logs never leave your machine. Only a compact daily+model summary is compressed into the browser URL `#hash` fragment (which HTTP never sends to any server) and rendered client-side.

## Usage

```bash
npx token-wrapped-cli
```

Override the handle displayed on your card (otherwise resolved from `gh` / `git config`):

```bash
npx token-wrapped-cli --name your-github-handle
```

## Options

| Flag | Description |
| --- | --- |
| `--name <handle>` | Set display handle & GitHub avatar |
| `--year <YYYY>` | Target year (default: current year) |
| `--no-open` | Print the `tw1.` code instead of launching browser |
| `--copy`, `-c` | Copy the `tw1.` code to clipboard |
| `--json` | Output decoded compact JSON payload |
| `--url <origin>` | Open a custom origin (e.g. `http://localhost:5173`) |

## Scanned Local Logs

- **Claude Code**: `~/.claude/projects/**/*.jsonl`
- **Codex CLI**: `~/.codex/sessions/**/*.jsonl`, `~/.codex/archived_sessions/**/*.jsonl[.zst]`
- **Pi**: `~/.pi/**/*.jsonl`
- **OpenCode**: `~/.local/share/opencode/storage/message/**/*.json`
- **Gemini CLI**: `~/.gemini/tmp/**/chats/session-*.json`
