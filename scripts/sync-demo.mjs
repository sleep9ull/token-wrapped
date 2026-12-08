import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');

function extractNextRscText(html) {
  const regex = /self\.__next_f\.push\(\[1,"((?:\\.|[^"\\])*)"\]\)/g;
  const chunks = [];
  let match;
  while ((match = regex.exec(html)) !== null) {
    try {
      chunks.push(JSON.parse('"' + match[1] + '"'));
    } catch {
      chunks.push(match[1]);
    }
  }
  return chunks.join('');
}

function extractBalancedJson(source, marker) {
  const idx = source.indexOf(marker);
  if (idx === -1) return null;
  const start = source.indexOf('{', idx);
  if (start === -1) return null;
  let depth = 0;
  let inStr = false;
  let esc = false;
  for (let i = start; i < source.length; i++) {
    const ch = source[i];
    if (inStr) {
      if (esc) esc = false;
      else if (ch === '\\') esc = true;
      else if (ch === '"') inStr = false;
    } else {
      if (ch === '"') inStr = true;
      else if (ch === '{') depth++;
      else if (ch === '}') {
        depth--;
        if (depth === 0) return JSON.parse(source.slice(start, i + 1));
      }
    }
  }
  return null;
}

async function main() {
  const res = await fetch('https://tokens.ci/u/sleep9ull/wrapped/2026', {
    headers: { 'User-Agent': 'token-wrapped.com/1.0' },
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const html = await res.text();
  const rsc = extractNextRscText(html);
  const raw = extractBalancedJson(rsc, '"report":{"year":2026');
  if (!raw) throw new Error('Could not extract sleep9ull 2026 report');

  const outDir = path.join(rootDir, 'src', 'data');
  fs.mkdirSync(outDir, { recursive: true });
  fs.writeFileSync(path.join(outDir, 'demo-sleep9ull.json'), JSON.stringify(raw, null, 2));
  console.log('Saved src/data/demo-sleep9ull.json');

  if (raw.user?.avatarUrl) {
    const av = await fetch(`${raw.user.avatarUrl}&s=240`);
    if (av.ok) {
      const buf = Buffer.from(await av.arrayBuffer());
      fs.writeFileSync(path.join(rootDir, 'public', 'demo-avatar.png'), buf);
      console.log(`Saved public/demo-avatar.png (${buf.length} bytes)`);
    }
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
