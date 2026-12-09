import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const tscBin = path.resolve(here, '../../node_modules/.bin/tsc');
const localTsc = fs.existsSync(tscBin) ? tscBin : 'tsc';

execFileSync(localTsc, ['-p', path.join(here, 'tsconfig.json')], { stdio: 'inherit' });

const cliPath = path.join(here, 'dist', 'cli.js');
const raw = fs.readFileSync(cliPath, 'utf8');
if (!raw.startsWith('#!/usr/bin/env node')) {
  fs.writeFileSync(cliPath, `#!/usr/bin/env node\n${raw}`, 'utf8');
}
fs.chmodSync(cliPath, 0o755);
console.log('Built token-wrapped-cli -> dist/cli.js');
