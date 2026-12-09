# token-wrapped-cli

Scan your local AI coding agent logs and open your architectural **2026 Year Wall** on [token-wrapped.com](https://token-wrapped.com).

## Usage

```bash
npx token-wrapped-cli
```

Override the handle displayed on your card (otherwise resolved from `git config user.name`):

```bash
npx token-wrapped-cli --name your-github-handle
```

## Options

| Flag | Description |
| --- | --- |
| `--name <handle>` | Set display handle & GitHub avatar (default: `git config user.name`) |
| `--year <YYYY>` | Target year (default: current year) |
| `--no-open` | Print the `tw1.` code instead of launching browser |
| `--copy`, `-c` | Copy the `tw1.` code to clipboard |
| `--json` | Output decoded compact JSON payload |
| `--url <origin>` | Open a custom `http://` or `https://` origin (e.g. `http://localhost:5173`) |

## Scanned Local Logs

- **Claude Code**: `~/.claude/projects/**/*.jsonl`
- **Codex CLI**: `~/.codex/sessions/**/*.jsonl`, `~/.codex/archived_sessions/**/*.jsonl[.zst]`
- **Pi**: `~/.pi/**/*.jsonl`
- **OpenCode**: `~/.local/share/opencode/storage/message/**/*.json`
- **Gemini CLI**: `~/.gemini/tmp/**/chats/session-*.json`

## Privacy & Security

- **Zero network requests**: `token-wrapped-cli` makes no outbound HTTP requests and sends no telemetry.
- **No prompt/code/secret access**: Only token counters, timestamps, model names, and client names are aggregated from the log directories listed above. Source code, prompt text, API keys, `~/.config/gh/hosts.yml`, `git config user.email`, and OS login usernames are never read or included.
- **Client-side `#hash` handoff**: Aggregated totals are compressed into a compact URL `#local=tw1...` fragment opened locally in your browser; browsers never send URL fragments to servers in HTTP requests.
- **Optional avatar lookup**: A public GitHub avatar (`https://github.com/<handle>.png`) is loaded by the browser only if your chosen handle matches valid GitHub username syntax (multi-word display names are not looked up).

## License

[MIT](./LICENSE)
