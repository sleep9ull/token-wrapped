import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

export interface LocalIdentity {
  username: string;
  displayName: string;
  isGithubLikely: boolean;
  source: '--name' | 'gh' | 'git-email' | 'git-name' | 'default';
}

const GITHUB_HANDLE_RE = /^[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,37}[a-zA-Z0-9])?$/;
const NOREPLY_EMAIL_RE = /^(?:\d+\+)?([a-zA-Z0-9-]+)@users\.noreply\.github\.com$/i;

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

function readGhCliHandle(): string | null {
  try {
    const hostsPath = path.join(os.homedir(), '.config', 'gh', 'hosts.yml');
    if (!fs.existsSync(hostsPath)) return null;
    const raw = fs.readFileSync(hostsPath, 'utf8');
    const lines = raw.split(/\r?\n/);
    let inGithubBlock = false;
    for (const line of lines) {
      if (!line.trim() || line.trim().startsWith('#')) continue;
      if (/^github\.com\s*:/.test(line)) {
        inGithubBlock = true;
        continue;
      }
      if (/^\S/.test(line)) {
        inGithubBlock = false;
        continue;
      }
      if (inGithubBlock) {
        const m = line.match(/^\s+user:\s*["']?([^\s"'#]+)["']?/);
        if (m && GITHUB_HANDLE_RE.test(m[1])) {
          return m[1];
        }
      }
    }
  } catch {
    // Ignore gh config read failures
  }
  return null;
}

/**
 * Resolve display identity for the local Year Wall.
 * Deliberately never falls back to os.userInfo().username for privacy.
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

  const ghHandle = readGhCliHandle();
  if (ghHandle) {
    return {
      username: ghHandle,
      displayName: ghHandle,
      isGithubLikely: true,
      source: 'gh',
    };
  }

  const gitEmail = runGitConfig('user.email');
  if (gitEmail) {
    const m = gitEmail.match(NOREPLY_EMAIL_RE);
    if (m && GITHUB_HANDLE_RE.test(m[1])) {
      return {
        username: m[1],
        displayName: m[1],
        isGithubLikely: true,
        source: 'git-email',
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
