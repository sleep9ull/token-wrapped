import { execFileSync } from 'node:child_process';

export interface LocalIdentity {
  username: string;
  displayName: string;
  isGithubLikely: boolean;
  source: '--name' | 'git-name' | 'default';
}

const GITHUB_HANDLE_RE = /^[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,37}[a-zA-Z0-9])?$/;

function slugifyHandle(raw: string): string {
  const cleaned = raw
    .trim()
    .replace(/^@/, '')
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/-{2,}/g, '-')
    .replace(/^-+|-+$/g, '');
  return cleaned.slice(0, 39) || 'local';
}

function runGitConfig(key: string): string | null {
  for (const args of [
    ['config', key],
    ['config', '--global', key],
  ]) {
    try {
      const out = execFileSync('git', args, {
        encoding: 'utf8',
        timeout: 1500,
        stdio: ['ignore', 'pipe', 'ignore'],
      }).trim();
      if (out) return out;
    } catch {
      // git unavailable or config key unset
    }
  }
  return null;
}

/**
 * Resolve display identity for the local Year Wall.
 * Uses only explicit `--name` or `git config user.name`.
 */
export function resolveLocalIdentity(explicitName?: string): LocalIdentity {
  if (explicitName && explicitName.trim()) {
    const clean = explicitName.trim().replace(/^@/, '');
    if (clean) {
      const isGh = GITHUB_HANDLE_RE.test(clean);
      return {
        username: isGh ? clean : slugifyHandle(clean),
        displayName: clean,
        isGithubLikely: isGh,
        source: '--name',
      };
    }
  }

  const gitName = runGitConfig('user.name');
  if (gitName) {
    const trimmed = gitName.replace(/^@/, '').trim();
    if (trimmed) {
      const isGh = GITHUB_HANDLE_RE.test(trimmed);
      return {
        username: isGh ? trimmed : slugifyHandle(trimmed),
        displayName: trimmed,
        isGithubLikely: isGh,
        source: 'git-name',
      };
    }
  }

  return {
    username: 'local',
    displayName: 'Local Developer',
    isGithubLikely: false,
    source: 'default',
  };
}
