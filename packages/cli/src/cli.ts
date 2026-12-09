import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { resolveLocalIdentity } from './identity.js';
import { buildPayloadObject, encodeLocalPayload } from './payload.js';
import { scanLocalLogs } from './scanners.js';

interface CliOptions {
  name?: string;
  year: number;
  url: string;
  noOpen: boolean;
  copy: boolean;
  json: boolean;
  help: boolean;
  version: boolean;
}

function readPackageVersion(): string {
  try {
    const here = path.dirname(fileURLToPath(import.meta.url));
    const pkgPath = path.resolve(here, '../package.json');
    const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8')) as { version?: string };
    return pkg.version || '0.1.0';
  } catch {
    return '0.1.0';
  }
}

function normalizeCliUrl(raw: string | undefined): string {
  const trimmed = (raw || '').trim();
  if (!/^https?:\/\//i.test(trimmed)) {
    throw new Error('--url must start with http:// or https://');
  }
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new Error(`Invalid --url value: ${trimmed}`);
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error('--url must use http:// or https://');
  }
  return trimmed.replace(/\/+$/, '');
}

function parseArgs(argv: string[]): CliOptions {
  const opts: CliOptions = {
    year: new Date().getFullYear(),
    url: 'https://token-wrapped.com',
    noOpen: false,
    copy: false,
    json: false,
    help: false,
    version: false,
  };

  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '-h' || a === '--help') {
      opts.help = true;
    } else if (a === '-v' || a === '--version') {
      opts.version = true;
    } else if (a === '--no-open') {
      opts.noOpen = true;
    } else if (a === '--copy' || a === '-c') {
      opts.copy = true;
    } else if (a === '--json') {
      opts.json = true;
    } else if (a === '--name' || a === '-n') {
      opts.name = argv[++i];
    } else if (a.startsWith('--name=')) {
      opts.name = a.slice('--name='.length);
    } else if (a === '--year' || a === '-y') {
      const parsed = Number(argv[++i]);
      if (Number.isInteger(parsed) && parsed >= 2024 && parsed <= 2030) {
        opts.year = parsed;
      }
    } else if (a.startsWith('--year=')) {
      const parsed = Number(a.slice('--year='.length));
      if (Number.isInteger(parsed) && parsed >= 2024 && parsed <= 2030) {
        opts.year = parsed;
      }
    } else if (a === '--url') {
      opts.url = normalizeCliUrl(argv[++i]);
    } else if (a.startsWith('--url=')) {
      opts.url = normalizeCliUrl(a.slice('--url='.length));
    }
  }

  return opts;
}

function formatCompactTokens(n: number): string {
  if (n >= 1e12) return `${(n / 1e12).toFixed(2)}T`;
  if (n >= 1e9) return `${(n / 1e9).toFixed(2)}B`;
  if (n >= 1e6) return `${(n / 1e6).toFixed(1)}M`;
  if (n >= 1e3) return `${(n / 1e3).toFixed(1)}K`;
  return String(Math.round(n));
}

function formatUsd(usd: number): string {
  if (usd >= 1000) return `$${(usd / 1000).toFixed(2)}K`;
  return `$${usd.toFixed(2)}`;
}

function copyToClipboard(text: string): boolean {
  try {
    if (process.platform === 'darwin') {
      const r = spawnSync('pbcopy', { input: text, stdio: ['pipe', 'ignore', 'ignore'] });
      return r.status === 0;
    }
    if (process.platform === 'win32') {
      const r = spawnSync('clip', { input: text, stdio: ['pipe', 'ignore', 'ignore'] });
      return r.status === 0;
    }
    for (const [cmd, args] of [
      ['wl-copy', []],
      ['xclip', ['-selection', 'clipboard']],
      ['xsel', ['--clipboard', '--input']],
    ] as const) {
      const r = spawnSync(cmd, args, { input: text, stdio: ['pipe', 'ignore', 'ignore'] });
      if (r.status === 0) return true;
    }
  } catch {
    // Ignore clipboard failure
  }
  return false;
}

function openBrowser(targetUrl: string): boolean {
  try {
    if (process.platform === 'darwin') {
      const child = spawn('open', [targetUrl], { detached: true, stdio: 'ignore' });
      child.unref();
      return true;
    }
    if (process.platform === 'win32') {
      const child = spawn('cmd', ['/c', 'start', '', targetUrl], {
        detached: true,
        stdio: 'ignore',
      });
      child.unref();
      return true;
    }
    const child = spawn('xdg-open', [targetUrl], { detached: true, stdio: 'ignore' });
    child.unref();
    return true;
  } catch {
    return false;
  }
}

function printHelp(version: string) {
  console.log(`token-wrapped-cli v${version}

Scan local AI coding agent logs and draft a Year Wall on token-wrapped.com.
Nothing is uploaded — your compact summary is passed client-side in the URL #hash.

USAGE
  npx token-wrapped-cli [options]

OPTIONS
  --name <handle>   Set card handle & GitHub avatar (default: git config user.name)
  --year <YYYY>     Target year (default: current year)
  --no-open         Do not launch browser; print the tw1. code instead
  --copy, -c        Copy the tw1. code to your clipboard
  --json            Print the decoded payload JSON to stdout
  --url <origin>    Custom frontend origin (default: https://token-wrapped.com)
  -h, --help        Show help
  -v, --version     Show version

SCANNED DIRECTORIES
  Claude Code   ~/.claude/projects/**/*.jsonl
  Codex CLI     ~/.codex/{sessions,archived_sessions}/**/*.jsonl[.zst]
  Pi            ~/.pi/**/*.jsonl
  OpenCode      ~/.local/share/opencode/storage/message/**/*.json
  Gemini CLI    ~/.gemini/tmp/**/chats/session-*.json`);
}

async function main() {
  const version = readPackageVersion();
  const opts = parseArgs(process.argv.slice(2));

  if (opts.help) {
    printHelp(version);
    return;
  }
  if (opts.version) {
    console.log(version);
    return;
  }

  const identity = resolveLocalIdentity(opts.name);
  const scan = await scanLocalLogs({ targetYear: opts.year });

  if (scan.days.length === 0) {
    console.error(
      `No AI coding token usage logs found for ${opts.year}.\n` +
        `Checked ~/.claude/projects, ~/.codex/{sessions,archived_sessions}, ~/.pi, OpenCode, and Gemini CLI.`
    );
    process.exitCode = 1;
    return;
  }

  const payload = buildPayloadObject({
    year: scan.year,
    identity,
    days: scan.days,
  });

  if (opts.json) {
    console.log(JSON.stringify(payload));
    return;
  }

  const token = encodeLocalPayload(payload);
  const targetUrl = `${opts.url}/#local=${token}`;

  const totalTokens = scan.days.reduce((sum, d) => sum + d.tokens, 0);
  const totalCost = scan.days.reduce((sum, d) => sum + d.cost, 0);

  console.log('');
  console.log(`  token-wrapped-cli · ${scan.year} Local Scan`);
  console.log(`  ───────────────────────────────────────────`);
  console.log(`  Profile    @${identity.username} (via ${identity.source})`);
  console.log(`  Agents     ${scan.agentsDetected.join(', ')}`);
  console.log(
    `  Volume     ${formatCompactTokens(totalTokens)} tokens · ~${formatUsd(totalCost)} · ${scan.days.length} active days`
  );
  console.log(
    `  Scanned    ${scan.filesScanned.toLocaleString('en-US')} files (${scan.recordsParsed.toLocaleString('en-US')} records) in ${(
      scan.elapsedMs / 1000
    ).toFixed(2)}s`
  );
  console.log(
    `  Payload    ${(token.length / 1024).toFixed(1)} KB (client-side #hash only, zero server upload)`
  );

  for (const w of scan.warnings) {
    console.log(`  Warning    ${w}`);
  }

  if (opts.copy) {
    const copied = copyToClipboard(token);
    console.log(
      copied
        ? '  Clipboard  Copied tw1. code to clipboard'
        : '  Clipboard  Could not access system clipboard'
    );
  }

  let opened = false;
  if (!opts.noOpen) {
    opened = openBrowser(targetUrl);
    if (opened) {
      console.log(`  Browser    Opening ${opts.url} ...`);
    }
  }

  if (opts.noOpen || !opened) {
    console.log('');
    console.log('  Local code (paste into token-wrapped.com -> Local):');
    console.log('');
    console.log(token);
  }
  console.log('');
}

main().catch((err) => {
  console.error('token-wrapped-cli error:', err instanceof Error ? err.message : err);
  process.exitCode = 1;
});
