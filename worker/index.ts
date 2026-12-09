import { DurableObject } from 'cloudflare:workers';
import { Resvg, initWasm } from '@resvg/resvg-wasm';
import resvgWasm from '@resvg/resvg-wasm/index_bg.wasm';
import { Hono } from 'hono';
import type {
  CommunityWallStats,
  CommunityWallUser,
  DataSourceId,
  YearWallReport,
} from '../src/shared/schema';
import {
  normalizeTokensWrappedPayload,
  normalizeTokscaleLikePayload,
  normalizeViberankPayload,
} from '../src/shared/normalize';
import { renderYearWallSvg, type SvgThemeId } from './cardSvg';

interface Env {
  ASSETS: Fetcher;
  WALL_DIRECTORY?: DurableObjectNamespace<WallDirectory>;
  ADMIN_RESET_TOKEN?: string;
}

const app = new Hono<{ Bindings: Env }>();

function escapeXml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

app.use('*', async (c, next) => {
  const url = new URL(c.req.url);
  if (url.hostname === 'www.token-wrapped.com') {
    url.hostname = 'token-wrapped.com';
    return c.redirect(url.toString(), 301);
  }
  await next();
});

const VALID_USERNAME = /^[a-zA-Z0-9._-]{1,64}$/;
const VALID_LOCAL_CLIENT_ID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const ALLOWED_AVATAR_HOSTS = new Set([
  'avatars.githubusercontent.com',
  'github.com',
  'tokens.ci',
  'tokscale.ai',
  'viberank.app',
  'www.viberank.app',
]);

type AggRow = {
  totalUsers: number;
  totalTokens: number;
  totalCost: number;
};

type ReqCountRow = {
  totalRequests: number;
};

type SourceCountRow = {
  source: string;
  cnt: number;
};

type LocalCountRow = {
  localUsers: number;
};

type RecentUserRow = {
  source: string;
  username: string;
  displayName: string;
  avatarUrl: string | null;
  totalTokens: number;
  year: number;
  requestCount: number;
  lastWrappedAt: number;
};

export class WallDirectory extends DurableObject<Env> {
  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    ctx.blockConcurrencyWhile(async () => {
      this.ctx.storage.sql.exec(`
        CREATE TABLE IF NOT EXISTS wrapped_users (
          key TEXT PRIMARY KEY,
          source TEXT NOT NULL,
          username TEXT NOT NULL,
          display_name TEXT NOT NULL,
          avatar_url TEXT,
          total_tokens REAL NOT NULL DEFAULT 0,
          total_cost REAL NOT NULL DEFAULT 0,
          year INTEGER NOT NULL DEFAULT 2026,
          request_count INTEGER NOT NULL DEFAULT 1,
          first_wrapped_at INTEGER NOT NULL,
          last_wrapped_at INTEGER NOT NULL
        );
        CREATE INDEX IF NOT EXISTS idx_wrapped_users_recent
          ON wrapped_users (last_wrapped_at DESC);
        CREATE TABLE IF NOT EXISTS global_stats (
          id INTEGER PRIMARY KEY CHECK (id = 1),
          total_requests INTEGER NOT NULL DEFAULT 0
        );
        INSERT OR IGNORE INTO global_stats (id, total_requests) VALUES (1, 0);
        CREATE TABLE IF NOT EXISTS local_anon_users (
          id_hash TEXT PRIMARY KEY,
          request_count INTEGER NOT NULL DEFAULT 1,
          first_wrapped_at INTEGER NOT NULL,
          last_wrapped_at INTEGER NOT NULL
        );
      `);
    });
  }

  async recordWrap(entry: {
    source: 'tokens' | 'tokscale' | 'viberank';
    username: string;
    displayName: string;
    avatarUrl: string | null;
    totalTokens: number;
    totalCost: number;
    year: number;
  }): Promise<void> {
    const now = Date.now();
    const key = `${entry.source}:${entry.username.toLowerCase()}`;

    this.ctx.storage.sql.exec(
      `INSERT INTO global_stats (id, total_requests) VALUES (1, 1)
       ON CONFLICT(id) DO UPDATE SET total_requests = total_requests + 1`
    );

    this.ctx.storage.sql.exec(
      `INSERT INTO wrapped_users (
        key, source, username, display_name, avatar_url,
        total_tokens, total_cost, year, request_count, first_wrapped_at, last_wrapped_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?)
      ON CONFLICT(key) DO UPDATE SET
        username = excluded.username,
        display_name = excluded.display_name,
        avatar_url = COALESCE(excluded.avatar_url, wrapped_users.avatar_url),
        total_tokens = excluded.total_tokens,
        total_cost = excluded.total_cost,
        year = excluded.year,
        request_count = wrapped_users.request_count + 1,
        last_wrapped_at = excluded.last_wrapped_at`,
      key,
      entry.source,
      entry.username,
      entry.displayName,
      entry.avatarUrl,
      entry.totalTokens,
      entry.totalCost,
      entry.year,
      now,
      now
    );
  }

  async recordLocalWrap(idHash: string): Promise<void> {
    const now = Date.now();
    this.ctx.storage.sql.exec(
      `INSERT INTO global_stats (id, total_requests) VALUES (1, 1)
       ON CONFLICT(id) DO UPDATE SET total_requests = total_requests + 1`
    );
    this.ctx.storage.sql.exec(
      `INSERT INTO local_anon_users (id_hash, request_count, first_wrapped_at, last_wrapped_at)
       VALUES (?, 1, ?, ?)
       ON CONFLICT(id_hash) DO UPDATE SET
         request_count = local_anon_users.request_count + 1,
         last_wrapped_at = excluded.last_wrapped_at`,
      idHash,
      now,
      now
    );
  }

  async getSummary(limit = 30): Promise<CommunityWallStats> {
    const safeLimit = Math.min(60, Math.max(1, Math.floor(limit)));
    const aggRows = this.ctx.storage.sql
      .exec<AggRow>(
        `SELECT COUNT(*) AS totalUsers,
                COALESCE(SUM(total_tokens), 0) AS totalTokens,
                COALESCE(SUM(total_cost), 0) AS totalCost
         FROM wrapped_users`
      )
      .toArray();
    const agg = aggRows[0] ?? { totalUsers: 0, totalTokens: 0, totalCost: 0 };

    const reqRows = this.ctx.storage.sql
      .exec<ReqCountRow>(`SELECT total_requests AS totalRequests FROM global_stats WHERE id = 1`)
      .toArray();
    const totalRequests = Number(reqRows[0]?.totalRequests ?? 0);

    const srcRows = this.ctx.storage.sql
      .exec<SourceCountRow>(`SELECT source, COUNT(*) AS cnt FROM wrapped_users GROUP BY source`)
      .toArray();
    const bySource: Record<string, number> = {};
    for (const r of srcRows) {
      bySource[r.source] = Number(r.cnt);
    }

    const localRows = this.ctx.storage.sql
      .exec<LocalCountRow>(`SELECT COUNT(*) AS localUsers FROM local_anon_users`)
      .toArray();
    const localUsers = Number(localRows[0]?.localUsers ?? 0);
    if (localUsers > 0) {
      bySource['local'] = localUsers;
    }

    const recentRows = this.ctx.storage.sql
      .exec<RecentUserRow>(
        `SELECT source, username, display_name AS displayName, avatar_url AS avatarUrl,
                total_tokens AS totalTokens, year, request_count AS requestCount,
                last_wrapped_at AS lastWrappedAt
         FROM wrapped_users
         ORDER BY last_wrapped_at DESC
         LIMIT ?`,
        safeLimit
      )
      .toArray();

    const recent: CommunityWallUser[] = recentRows.map((r) => ({
      source:
        r.source === 'tokscale' || r.source === 'viberank' || r.source === 'tokens'
          ? r.source
          : 'tokens',
      username: r.username,
      displayName: r.displayName,
      avatarUrl: r.avatarUrl ?? null,
      totalTokens: Number(r.totalTokens ?? 0),
      year: Number(r.year ?? 2026),
      requestCount: Number(r.requestCount ?? 1),
      lastWrappedAt: Number(r.lastWrappedAt ?? 0),
    }));

    return {
      totalUsers: Number(agg.totalUsers ?? 0) + localUsers,
      totalRequests,
      totalTokens: Number(agg.totalTokens ?? 0),
      totalCost: Number(agg.totalCost ?? 0),
      bySource,
      recent,
    };
  }

  async resetAll(): Promise<void> {
    this.ctx.storage.sql.exec(`DELETE FROM wrapped_users`);
    this.ctx.storage.sql.exec(`DELETE FROM local_anon_users`);
    this.ctx.storage.sql.exec(`UPDATE global_stats SET total_requests = 0 WHERE id = 1`);
  }
}

function extractNextRscText(html: string): string {
  const regex = /self\.__next_f\.push\(\[1,"((?:\\.|[^"\\])*)"\]\)/g;
  const chunks: string[] = [];
  let match: RegExpExecArray | null;
  while ((match = regex.exec(html)) !== null) {
    try {
      chunks.push(JSON.parse(`"${match[1]}"`));
    } catch {
      chunks.push(match[1]);
    }
  }
  return chunks.join('');
}

function extractBalancedJson(source: string, marker: string): unknown | null {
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
        if (depth === 0) {
          return JSON.parse(source.slice(start, i + 1));
        }
      }
    }
  }
  return null;
}

function extractBalancedArray(source: string, marker: string): unknown[] | null {
  const idx = source.indexOf(marker);
  if (idx === -1) return null;
  const start = source.indexOf('[', idx);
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
      else if (ch === '[') depth++;
      else if (ch === ']') {
        depth--;
        if (depth === 0) {
          return JSON.parse(source.slice(start, i + 1)) as unknown[];
        }
      }
    }
  }
  return null;
}

async function fetchTokensCiReport(username: string, year: number): Promise<YearWallReport> {
  const headers = { 'User-Agent': 'token-wrapped.com/1.0 (+https://token-wrapped.com)' };

  // 1. Try rich RSC wrapped endpoint first
  const wrappedUrl = `https://tokens.ci/u/${encodeURIComponent(username)}/wrapped/${year}`;
  try {
    const wrappedRes = await fetch(wrappedUrl, { headers });
    if (wrappedRes.ok) {
      const html = await wrappedRes.text();
      const rsc = extractNextRscText(html);
      const rawReport = extractBalancedJson(rsc, `"report":{"year":${year}`);
      if (rawReport && typeof rawReport === 'object') {
        const mapped = normalizeTokensWrappedPayload(rawReport);
        if (mapped.totals.totalTokens > 0) {
          return mapped;
        }
      }
    }
  } catch {
    // Fall back to /api/users/<username>
  }

  // 2. Fallback to tokens.ci public JSON API
  const apiUrl = `https://tokens.ci/api/users/${encodeURIComponent(username)}`;
  const apiRes = await fetch(apiUrl, { headers });
  if (apiRes.status === 404) {
    throw new UpstreamNotFoundError(`User "${username}" was not found on tokens.ci.`);
  }
  if (!apiRes.ok) {
    throw new Error(`tokens.ci returned HTTP ${apiRes.status}`);
  }
  const rawJson = await apiRes.json();
  return normalizeTokscaleLikePayload(rawJson, 'tokens', year);
}

async function fetchTokscaleReport(username: string, year: number): Promise<YearWallReport> {
  const apiUrl = `https://tokscale.ai/api/users/${encodeURIComponent(username)}`;
  const res = await fetch(apiUrl, {
    headers: { 'User-Agent': 'token-wrapped.com/1.0 (+https://token-wrapped.com)' },
  });
  if (res.status === 404) {
    throw new UpstreamNotFoundError(`User "${username}" was not found on tokscale.ai.`);
  }
  if (!res.ok) {
    throw new Error(`tokscale.ai returned HTTP ${res.status}`);
  }
  const rawJson = await res.json();
  return normalizeTokscaleLikePayload(rawJson, 'tokscale', year);
}

async function fetchViberankReport(username: string, year: number): Promise<YearWallReport> {
  const headers = { 'User-Agent': 'token-wrapped.com/1.0 (+https://token-wrapped.com)' };
  const [profileRes, pageRes] = await Promise.all([
    fetch(`https://www.viberank.app/api/profile/${encodeURIComponent(username)}`, { headers }),
    fetch(`https://www.viberank.app/profile/${encodeURIComponent(username)}`, { headers }),
  ]);

  if (profileRes.status === 404) {
    throw new UpstreamNotFoundError(`User "${username}" was not found on viberank.app.`);
  }
  if (!profileRes.ok) {
    throw new Error(`viberank.app returned HTTP ${profileRes.status}`);
  }

  const profileJson = await profileRes.json();
  let dailyEntries: Array<{ date: string; total: number; byModel?: Record<string, number> }> = [];

  if (pageRes.ok) {
    const html = await pageRes.text();
    const rsc = extractNextRscText(html);
    const extracted = extractBalancedArray(rsc, '"daily":[');
    if (Array.isArray(extracted)) {
      dailyEntries = extracted as Array<{ date: string; total: number; byModel?: Record<string, number> }>;
    }
  }

  return normalizeViberankPayload(profileJson, dailyEntries, year);
}

class UpstreamNotFoundError extends Error {}

async function getWrappedReport(
  source: DataSourceId,
  username: string,
  year: number,
  bypassCache = false
): Promise<YearWallReport> {
  const cacheKeyUrl = `https://cache.token-wrapped.internal/v1/wrapped?source=${source}&u=${encodeURIComponent(
    username.toLowerCase()
  )}&y=${year}`;
  const cacheReq = new Request(cacheKeyUrl);
  const edgeCache =
    typeof caches !== 'undefined' && 'default' in caches
      ? (caches as unknown as { default: Cache }).default
      : null;

  if (!bypassCache && edgeCache) {
    const hit = await edgeCache.match(cacheReq);
    if (hit) {
      return (await hit.json()) as YearWallReport;
    }
  }

  let report: YearWallReport;
  if (source === 'tokscale') {
    report = await fetchTokscaleReport(username, year);
  } else if (source === 'viberank') {
    report = await fetchViberankReport(username, year);
  } else {
    report = await fetchTokensCiReport(username, year);
  }

  if (edgeCache) {
    await edgeCache.put(
      cacheReq,
      new Response(JSON.stringify(report), {
        headers: {
          'Content-Type': 'application/json',
          'Cache-Control': 'public, max-age=900',
        },
      })
    );
  }

  return report;
}

function parseSource(raw: string | undefined): DataSourceId {
  if (raw === 'tokscale' || raw === 'viberank' || raw === 'tokens') return raw;
  return 'tokens';
}

app.get('/api/health', (c) => {
  return c.json({ ok: true, service: 'token-wrapped', year: 2026 });
});

app.get('/sitemap.xml', async (c) => {
  const reqUrl = new URL(c.req.url);
  const origin =
    reqUrl.hostname === '127.0.0.1' || reqUrl.hostname === 'localhost'
      ? reqUrl.origin
      : 'https://token-wrapped.com';
  const todayIso = new Date().toISOString().slice(0, 10);

  const entries: Array<{ loc: string; lastmod: string; changefreq: string; priority: string }> = [
    { loc: `${origin}/`, lastmod: todayIso, changefreq: 'daily', priority: '1.0' },
    { loc: `${origin}/demo`, lastmod: todayIso, changefreq: 'weekly', priority: '0.8' },
  ];

  if (c.env?.WALL_DIRECTORY) {
    try {
      const stub = c.env.WALL_DIRECTORY.getByName('global');
      const summary = await stub.getSummary(60);
      const seen = new Set<string>();
      for (const u of summary.recent) {
        if (!VALID_USERNAME.test(u.username)) continue;
        const loc = `${origin}/u/${u.source}/${encodeURIComponent(u.username)}/${u.year || 2026}`;
        if (seen.has(loc)) continue;
        seen.add(loc);
        const lastmod =
          u.lastWrappedAt > 0
            ? new Date(u.lastWrappedAt).toISOString().slice(0, 10)
            : todayIso;
        entries.push({
          loc,
          lastmod,
          changefreq: 'daily',
          priority: '0.6',
        });
      }
    } catch {
      // Degrade gracefully with core URLs if DO is unavailable
    }
  }

  const xml = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...entries.map(
      (e) =>
        `  <url><loc>${escapeXml(e.loc)}</loc><lastmod>${e.lastmod}</lastmod><changefreq>${e.changefreq}</changefreq><priority>${e.priority}</priority></url>`
    ),
    '</urlset>',
  ].join('\n');

  return new Response(xml, {
    status: 200,
    headers: {
      'Content-Type': 'application/xml; charset=utf-8',
      'Cache-Control': 'public, max-age=1800',
    },
  });
});

async function tokensMatch(expected: string, provided: string): Promise<boolean> {
  const enc = new TextEncoder();
  const [a, b] = await Promise.all([
    crypto.subtle.digest('SHA-256', enc.encode(expected)),
    crypto.subtle.digest('SHA-256', enc.encode(provided)),
  ]);
  const ua = new Uint8Array(a);
  const ub = new Uint8Array(b);
  let diff = 0;
  for (let i = 0; i < ua.length; i++) {
    diff |= ua[i] ^ ub[i];
  }
  return diff === 0;
}

async function sha256Hex(raw: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(raw));
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
}

const EMPTY_COMMUNITY_STATS: CommunityWallStats = {
  totalUsers: 0,
  totalRequests: 0,
  totalTokens: 0,
  totalCost: 0,
  bySource: {},
  recent: [],
};

app.get('/api/community', async (c) => {
  const fresh = c.req.query('fresh') === '1';
  const cacheUrl = 'https://cache.token-wrapped.internal/v1/community?limit=30';
  const cacheReq = new Request(cacheUrl);
  const edgeCache =
    typeof caches !== 'undefined' && 'default' in caches
      ? (caches as unknown as { default: Cache }).default
      : null;

  if (!fresh && edgeCache) {
    const hit = await edgeCache.match(cacheReq);
    if (hit) {
      return c.json((await hit.json()) as CommunityWallStats, 200, {
        'Cache-Control': 'public, max-age=15',
      });
    }
  }

  if (!c.env?.WALL_DIRECTORY) {
    return c.json(EMPTY_COMMUNITY_STATS, 200, { 'Cache-Control': 'no-store' });
  }

  try {
    const stub = c.env.WALL_DIRECTORY.getByName('global');
    const summary = await stub.getSummary(30);
    if (edgeCache) {
      await edgeCache.put(
        cacheReq,
        new Response(JSON.stringify(summary), {
          headers: {
            'Content-Type': 'application/json',
            'Cache-Control': 'public, max-age=15',
          },
        })
      );
    }
    return c.json(summary, 200, {
      'Cache-Control': fresh ? 'no-store' : 'public, max-age=15',
    });
  } catch (err) {
    console.log(
      JSON.stringify({
        event: 'community_fetch_error',
        error: err instanceof Error ? err.message : 'Unable to read community stats',
      })
    );
    return c.json(EMPTY_COMMUNITY_STATS, 200, { 'Cache-Control': 'no-store' });
  }
});

app.post('/api/local-hit', async (c) => {
  let body: { clientId?: unknown } | null = null;
  try {
    body = (await c.req.json()) as { clientId?: unknown };
  } catch {
    body = null;
  }
  const clientId = typeof body?.clientId === 'string' ? body.clientId.trim() : '';
  if (!VALID_LOCAL_CLIENT_ID.test(clientId)) {
    return c.json({ error: 'Invalid clientId' }, 400, { 'Cache-Control': 'no-store' });
  }

  if (!c.env?.WALL_DIRECTORY) {
    return c.json({ ok: false }, 200, { 'Cache-Control': 'no-store' });
  }

  try {
    const idHash = await sha256Hex(`local:${clientId.toLowerCase()}`);
    const stub = c.env.WALL_DIRECTORY.getByName('global');
    await stub.recordLocalWrap(idHash);

    const edgeCache =
      typeof caches !== 'undefined' && 'default' in caches
        ? (caches as unknown as { default: Cache }).default
        : null;
    if (edgeCache) {
      await edgeCache.delete(new Request('https://cache.token-wrapped.internal/v1/community?limit=30'));
    }

    return c.json({ ok: true }, 200, { 'Cache-Control': 'no-store' });
  } catch (err) {
    console.log(
      JSON.stringify({
        event: 'local_hit_error',
        error: err instanceof Error ? err.message : 'Unable to record local hit',
      })
    );
    return c.json({ ok: false }, 500, { 'Cache-Control': 'no-store' });
  }
});

app.post('/api/admin/reset', async (c) => {
  if (!c.env?.ADMIN_RESET_TOKEN) {
    return c.json({ error: 'Not found' }, 404, { 'Cache-Control': 'no-store' });
  }

  const authHeader = c.req.header('Authorization') || '';
  const match = /^Bearer\s+(.+)$/i.exec(authHeader.trim());
  const provided = match ? match[1].trim() : '';
  if (!provided || !(await tokensMatch(c.env.ADMIN_RESET_TOKEN, provided))) {
    return c.json({ error: 'Unauthorized' }, 401, { 'Cache-Control': 'no-store' });
  }

  if (!c.env?.WALL_DIRECTORY) {
    return c.json({ error: 'WALL_DIRECTORY binding unavailable' }, 500, { 'Cache-Control': 'no-store' });
  }

  try {
    const stub = c.env.WALL_DIRECTORY.getByName('global');
    await stub.resetAll();
    const summary = await stub.getSummary(30);

    const edgeCache =
      typeof caches !== 'undefined' && 'default' in caches
        ? (caches as unknown as { default: Cache }).default
        : null;
    if (edgeCache) {
      await edgeCache.delete(new Request('https://cache.token-wrapped.internal/v1/community?limit=30'));
    }

    return c.json({ ok: true, summary }, 200, { 'Cache-Control': 'no-store' });
  } catch (err) {
    return c.json(
      { error: err instanceof Error ? err.message : 'Failed to reset wall directory' },
      500,
      { 'Cache-Control': 'no-store' }
    );
  }
});

app.get('/api/wrapped', async (c) => {
  const startedAt = Date.now();
  const source = parseSource(c.req.query('source'));
  const rawUser = (c.req.query('username') || '').trim().replace(/^@/, '');
  const year = Math.min(2030, Math.max(2024, Number(c.req.query('year') || 2026) || 2026));
  const refresh = c.req.query('refresh') === '1';

  if (!VALID_USERNAME.test(rawUser)) {
    return c.json({ error: 'Please provide a valid username (letters, digits, ., _, -).' }, 400);
  }

  try {
    const report = await getWrappedReport(source, rawUser, year, refresh);
    if (
      report.totals.totalTokens > 0 &&
      (source === 'tokens' || source === 'tokscale' || source === 'viberank') &&
      c.env?.WALL_DIRECTORY
    ) {
      const recordPromise = c.env.WALL_DIRECTORY.getByName('global')
        .recordWrap({
          source,
          username: report.user.username || rawUser,
          displayName: report.user.displayName || report.user.username || rawUser,
          avatarUrl: report.user.avatarUrl ?? null,
          totalTokens: report.totals.totalTokens,
          totalCost: report.totals.totalCost,
          year: report.year || year,
        })
        .catch((recordErr) => {
          console.log(
            JSON.stringify({
              event: 'community_record_error',
              source,
              username: rawUser,
              error: recordErr instanceof Error ? recordErr.message : 'Failed to record wrap',
            })
          );
        });
      try {
        c.executionCtx.waitUntil(recordPromise);
      } catch {
        await recordPromise;
      }
    }

    console.log(
      JSON.stringify({
        event: 'wrapped_fetch',
        source,
        username: rawUser,
        year,
        status: 200,
        durationMs: Date.now() - startedAt,
      })
    );
    return c.json(report, 200, {
      'Cache-Control': refresh ? 'no-store' : 'public, max-age=900',
    });
  } catch (err) {
    const status = err instanceof UpstreamNotFoundError ? 404 : 502;
    const message = err instanceof Error ? err.message : 'Failed to fetch upstream data';
    console.log(
      JSON.stringify({
        event: 'wrapped_fetch_error',
        source,
        username: rawUser,
        status,
        error: message,
        durationMs: Date.now() - startedAt,
      })
    );
    return c.json({ error: message }, status);
  }
});

app.get('/api/avatar', async (c) => {
  const rawUrl = c.req.query('url') || '';
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return c.text('Invalid url', 400);
  }
  if (parsed.protocol !== 'https:' || !ALLOWED_AVATAR_HOSTS.has(parsed.hostname)) {
    return c.text('Disallowed avatar host', 403);
  }

  const upstream = await fetch(parsed.toString(), {
    headers: { 'User-Agent': 'token-wrapped.com/1.0' },
  });
  if (!upstream.ok) {
    return c.text('Upstream avatar error', upstream.status as 404);
  }

  return new Response(upstream.body, {
    status: 200,
    headers: {
      'Content-Type': upstream.headers.get('content-type') || 'image/png',
      'Cache-Control': 'public, max-age=86400',
      'Access-Control-Allow-Origin': '*',
    },
  });
});

let wasmInitPromise: Promise<void> | null = null;
function ensureResvgWasm(): Promise<void> {
  if (!wasmInitPromise) {
    wasmInitPromise = initWasm(resvgWasm).catch((err) => {
      wasmInitPromise = null;
      throw err;
    });
  }
  return wasmInitPromise;
}

let ogFontBuffersPromise: Promise<Uint8Array[]> | null = null;
function loadOgFontBuffers(env: Env | undefined, origin: string): Promise<Uint8Array[]> {
  if (!ogFontBuffersPromise) {
    const paths = ['/fonts/og-sans.ttf', '/fonts/og-mono.ttf'];
    ogFontBuffersPromise = Promise.all(
      paths.map(async (p) => {
        const assetReq = new Request(`${origin}${p}`);
        const res = env?.ASSETS ? await env.ASSETS.fetch(assetReq) : await fetch(assetReq);
        if (!res.ok) {
          throw new Error(`Failed to load OG font ${p}: HTTP ${res.status}`);
        }
        return new Uint8Array(await res.arrayBuffer());
      })
    ).catch((err) => {
      ogFontBuffersPromise = null;
      throw err;
    });
  }
  return ogFontBuffersPromise;
}

function parseCardTheme(raw: string | undefined): SvgThemeId {
  return raw === 'carbon' ? 'carbon' : 'sheet';
}

function sanitizeCardVersion(raw: string | null | undefined): string {
  const cleaned = (raw || '').trim();
  return /^[a-zA-Z0-9._-]{1,32}$/.test(cleaned) ? cleaned : '3';
}

function bytesToBase64(bytes: Uint8Array): string {
  let bin = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    bin += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(bin);
}

async function loadAvatarDataUri(
  env: Env | undefined,
  origin: string,
  report: YearWallReport
): Promise<string | null> {
  try {
    if (report.source === 'tokens' && report.user.username.toLowerCase() === 'sleep9ull') {
      const assetReq = new Request(`${origin}/demo-avatar.png`);
      const res = env?.ASSETS ? await env.ASSETS.fetch(assetReq) : await fetch(assetReq);
      if (!res.ok) return null;
      const bytes = new Uint8Array(await res.arrayBuffer());
      if (bytes.length === 0 || bytes.length > 512 * 1024) return null;
      return `data:image/png;base64,${bytesToBase64(bytes)}`;
    }

    const rawUrl = report.user.avatarUrl;
    if (!rawUrl || !rawUrl.startsWith('https://')) return null;
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'https:' || !ALLOWED_AVATAR_HOSTS.has(parsed.hostname)) {
      return null;
    }
    if (
      parsed.hostname === 'avatars.githubusercontent.com' &&
      !parsed.searchParams.has('s') &&
      !parsed.searchParams.has('size')
    ) {
      parsed.searchParams.set('s', '200');
    }

    const res = await fetch(parsed.toString(), {
      headers: { 'User-Agent': 'token-wrapped.com/1.0' },
      signal: AbortSignal.timeout(2500),
    });
    if (!res.ok) return null;

    const ct = (res.headers.get('content-type') || 'image/png').split(';')[0].trim().toLowerCase();
    if (!/^image\/(png|jpeg|jpg|webp)$/.test(ct)) return null;

    const bytes = new Uint8Array(await res.arrayBuffer());
    if (bytes.length === 0 || bytes.length > 512 * 1024) return null;
    return `data:${ct};base64,${bytesToBase64(bytes)}`;
  } catch {
    return null;
  }
}

app.get('/api/card.svg', async (c) => {
  const source = parseSource(c.req.query('source'));
  const rawUser = (c.req.query('username') || 'sleep9ull').trim().replace(/^@/, '');
  const year = Math.min(2030, Math.max(2024, Number(c.req.query('year') || 2026) || 2026));
  const theme = parseCardTheme(c.req.query('theme'));
  const isDemo = c.req.query('demo') === '1';

  if (!VALID_USERNAME.test(rawUser)) {
    return c.text('Invalid username', 400);
  }

  try {
    const report = await getWrappedReport(source, rawUser, year, false);
    const renderReport = isDemo ? { ...report, isDemo: true } : report;
    const svg = renderYearWallSvg(renderReport, theme);
    return new Response(svg, {
      status: 200,
      headers: {
        'Content-Type': 'image/svg+xml; charset=utf-8',
        'Cache-Control': 'public, max-age=1800',
        'Access-Control-Allow-Origin': '*',
      },
    });
  } catch (err) {
    const status = err instanceof UpstreamNotFoundError ? 404 : 502;
    return c.text(err instanceof Error ? err.message : 'Unable to generate card', status);
  }
});

app.get('/api/card.png', async (c) => {
  const source = parseSource(c.req.query('source'));
  const rawUser = (c.req.query('username') || 'sleep9ull').trim().replace(/^@/, '');
  const year = Math.min(2030, Math.max(2024, Number(c.req.query('year') || 2026) || 2026));
  const theme = parseCardTheme(c.req.query('theme'));
  const safeVer = sanitizeCardVersion(c.req.query('v'));
  const isDemo = c.req.query('demo') === '1';

  if (!VALID_USERNAME.test(rawUser)) {
    return c.text('Invalid username', 400);
  }

  const origin = new URL(c.req.url).origin;
  const cacheUrl = `https://cache.token-wrapped.internal/v4/card.png?source=${source}&u=${encodeURIComponent(
    rawUser.toLowerCase()
  )}&y=${year}&theme=${theme}&demo=${isDemo ? '1' : '0'}&v=${encodeURIComponent(safeVer)}`;
  const cacheReq = new Request(cacheUrl);
  const edgeCache =
    typeof caches !== 'undefined' && 'default' in caches
      ? (caches as unknown as { default: Cache }).default
      : null;

  if (edgeCache) {
    const hit = await edgeCache.match(cacheReq);
    if (hit) {
      const hitLen = hit.headers.get('content-length');
      return new Response(hit.body, {
        status: 200,
        headers: {
          'Content-Type': 'image/png',
          'Cache-Control': 'public, max-age=1800',
          'Access-Control-Allow-Origin': '*',
          ...(hitLen ? { 'Content-Length': hitLen } : {}),
        },
      });
    }
  }

  try {
    const [report, fontBuffers] = await Promise.all([
      getWrappedReport(source, rawUser, year, false),
      loadOgFontBuffers(c.env, origin),
      ensureResvgWasm(),
    ]);
    const renderReport = isDemo ? { ...report, isDemo: true } : report;
    const avatarDataUri = isDemo ? null : await loadAvatarDataUri(c.env, origin, report);
    const svg = renderYearWallSvg(renderReport, theme, avatarDataUri);

    const resvg = new Resvg(svg, {
      fitTo: { mode: 'width', value: 1200 },
      font: {
        fontBuffers,
        loadSystemFonts: false,
        defaultFontFamily: 'Instrument Sans',
        sansSerifFamily: 'Instrument Sans',
        monospaceFamily: 'IBM Plex Mono',
      },
    });
    let pngCopy: Uint8Array;
    const rendered = resvg.render();
    try {
      pngCopy = new Uint8Array(rendered.asPng());
    } finally {
      rendered.free();
      resvg.free();
    }

    const resHeaders: Record<string, string> = {
      'Content-Type': 'image/png',
      'Cache-Control': 'public, max-age=1800',
      'Access-Control-Allow-Origin': '*',
      'Content-Length': String(pngCopy.byteLength),
    };

    if (edgeCache) {
      const cacheRes = new Response(pngCopy.slice(), { status: 200, headers: resHeaders });
      try {
        c.executionCtx.waitUntil(edgeCache.put(cacheReq, cacheRes));
      } catch {
        await edgeCache.put(cacheReq, cacheRes);
      }
    }

    return new Response(pngCopy.slice(), { status: 200, headers: resHeaders });
  } catch (err) {
    const status = err instanceof UpstreamNotFoundError ? 404 : 502;
    console.log(
      JSON.stringify({
        event: 'card_png_error',
        source,
        username: rawUser,
        error: err instanceof Error ? err.message : 'Unable to render PNG',
      })
    );
    return c.text(err instanceof Error ? err.message : 'Unable to generate PNG card', status);
  }
});

function parseRouteYear(raw: string | undefined): number {
  const parsed = raw ? Number.parseInt(raw, 10) : NaN;
  if (!Number.isFinite(parsed)) return 2026;
  return Math.min(2030, Math.max(2024, parsed));
}

async function serveDynamicOgSpa(
  c: { req: { raw: Request; url: string }; env: Env },
  source: DataSourceId,
  username: string,
  year = 2026,
  mode: 'wall' | 'share' = 'wall'
) {
  const assetUrl = new URL('/index.html', c.req.url);
  if (!c.env?.ASSETS) {
    return fetch(assetUrl.toString());
  }
  const res = await c.env.ASSETS.fetch(new Request(assetUrl.toString()));
  if (!VALID_USERNAME.test(username)) {
    return res;
  }

  const reqUrl = new URL(c.req.url);
  const isLocal = reqUrl.hostname === '127.0.0.1' || reqUrl.hostname === 'localhost';
  const assetOrigin = isLocal ? reqUrl.origin : 'https://token-wrapped.com';
  const rawTheme = reqUrl.searchParams.get('theme') ?? undefined;
  const theme = parseCardTheme(rawTheme);
  const themeSuffix = theme !== 'sheet' ? `&theme=${theme}` : '';

  const pageTitle = `@${username}'s ${year} AI Token Year Wall — Token Wrapped`;
  const ogTitle =
    mode === 'share'
      ? `@${username}'s ${year} AI Token Year Wall · Wrap yours`
      : `@${username}'s ${year} AI Token Year Wall`;
  const desc =
    mode === 'share'
      ? `Every prompt, model, and coding streak from ${year} — wrap your own AI Token Year Wall at token-wrapped.com.`
      : `Every prompt, model, and coding streak from ${year} — @${username}'s architectural AI Token Year Wall.`;

  const ogImg = `${assetOrigin}/api/card.png?source=${source}&username=${encodeURIComponent(
    username
  )}&year=${year}${themeSuffix}&v=3`;
  const canonicalUrl = `${assetOrigin}/u/${source}/${encodeURIComponent(username)}/${year}`;
  const ogPageUrl =
    mode === 'share'
      ? `${assetOrigin}/s/${source}/${encodeURIComponent(username)}/${year}${
          theme !== 'sheet' ? `?theme=${theme}` : ''
        }`
      : theme !== 'sheet'
      ? `${canonicalUrl}?theme=${theme}`
      : canonicalUrl;
  const altText = `@${username}'s ${year} AI Token Year Wall`;
  const safeSource = escapeXml(source);
  const safeImg = escapeXml(ogImg);
  const fallbackHtml = [
    '<div style="max-width:760px;margin:48px auto;padding:0 20px;font-family:system-ui,-apple-system,sans-serif;color:#1E1E1E;line-height:1.6;">',
    `<p style="font-family:ui-monospace,monospace;font-size:12px;letter-spacing:0.1em;text-transform:uppercase;color:#6E6D6A;">/ ${year} AI TOKEN YEAR WALL · ${safeSource}</p>`,
    `<h1>${escapeXml(ogTitle)}</h1>`,
    `<p>${escapeXml(desc)}</p>`,
    `<p><img src="${safeImg}" alt="${escapeXml(altText)}" style="max-width:100%;height:auto;border:1px solid #C8C7C3;" /></p>`,
    `<p><a href="${assetOrigin}/">Generate your own ${year} AI Token Year Wall</a> · <a href="${assetOrigin}/llms.txt">Agent Documentation</a></p>`,
    '</div>',
  ].join('');

  const transformed = new HTMLRewriter()
    .on('title', {
      element(el) {
        el.setInnerContent(pageTitle);
      },
    })
    .on('link[rel="canonical"]', {
      element(el) {
        if (mode === 'share') {
          el.remove();
        } else {
          el.setAttribute('href', canonicalUrl);
        }
      },
    })
    .on('meta[name="robots"]', {
      element(el) {
        if (mode === 'share') {
          el.setAttribute('content', 'noindex, nofollow');
        }
      },
    })
    .on('meta[property="og:title"]', {
      element(el) {
        el.setAttribute('content', ogTitle);
      },
    })
    .on('meta[name="twitter:title"]', {
      element(el) {
        el.setAttribute('content', ogTitle);
      },
    })
    .on('meta[name="description"]', {
      element(el) {
        el.setAttribute('content', desc);
      },
    })
    .on('meta[property="og:description"]', {
      element(el) {
        el.setAttribute('content', desc);
      },
    })
    .on('meta[name="twitter:description"]', {
      element(el) {
        el.setAttribute('content', desc);
      },
    })
    .on('meta[property="og:url"]', {
      element(el) {
        el.setAttribute('content', ogPageUrl);
      },
    })
    .on('meta[property="og:image"]', {
      element(el) {
        el.setAttribute('content', ogImg);
      },
    })
    .on('meta[name="twitter:image"]', {
      element(el) {
        el.setAttribute('content', ogImg);
      },
    })
    .on('meta[name="twitter:image:alt"]', {
      element(el) {
        el.setAttribute('content', altText);
      },
    })
    .on('script#tw-ld-faq', {
      element(el) {
        el.remove();
      },
    })
    .on('div#root', {
      element(el) {
        el.setInnerContent(fallbackHtml, { html: true });
      },
    })
    .transform(res);

  const headers = new Headers(transformed.headers);
  headers.set('Link', '<https://token-wrapped.com/llms.txt>; rel="alternate"; type="text/plain"');
  if (mode === 'share') {
    headers.set('X-Robots-Tag', 'noindex, nofollow');
  }
  return new Response(transformed.body, {
    status: transformed.status,
    statusText: transformed.statusText,
    headers,
  });
}

app.get('/', async (c) => {
  if (!c.env?.ASSETS) {
    return c.notFound();
  }
  const assetUrl = new URL('/index.html', c.req.url);
  const res = await c.env.ASSETS.fetch(new Request(assetUrl.toString()));
  const headers = new Headers(res.headers);
  headers.set('Link', '<https://token-wrapped.com/llms.txt>; rel="alternate"; type="text/plain"');
  return new Response(res.body, {
    status: res.status,
    statusText: res.statusText,
    headers,
  });
});

app.get('/new', async (c) => {
  const assetUrl = new URL('/index.html', c.req.url);
  if (!c.env?.ASSETS) {
    return fetch(assetUrl.toString());
  }
  const res = await c.env.ASSETS.fetch(new Request(assetUrl.toString()));
  const transformed = new HTMLRewriter()
    .on('meta', {
      element(el) {
        const prop = el.getAttribute('property') || '';
        const name = el.getAttribute('name') || '';
        if (prop.startsWith('og:') || name.startsWith('twitter:')) {
          el.remove();
          return;
        }
        if (name === 'robots') {
          el.setAttribute('content', 'noindex, nofollow');
        }
      },
    })
    .on('link[rel="canonical"]', {
      element(el) {
        el.remove();
      },
    })
    .on('script#tw-ld-faq', {
      element(el) {
        el.remove();
      },
    })
    .transform(res);

  const headers = new Headers(transformed.headers);
  headers.set('X-Robots-Tag', 'noindex, nofollow');
  return new Response(transformed.body, {
    status: transformed.status,
    statusText: transformed.statusText,
    headers,
  });
});

app.get('/demo', async (c) => {
  const assetUrl = new URL('/index.html', c.req.url);
  if (!c.env?.ASSETS) {
    return fetch(assetUrl.toString());
  }
  const res = await c.env.ASSETS.fetch(new Request(assetUrl.toString()));
  const reqUrl = new URL(c.req.url);
  const isLocal = reqUrl.hostname === '127.0.0.1' || reqUrl.hostname === 'localhost';
  const origin = isLocal ? reqUrl.origin : 'https://token-wrapped.com';
  const pageUrl = `${origin}/demo`;
  const title = '2026 AI Token Year Wall Live Demo — Token Wrapped';
  const desc =
    'Interactive 2026 AI Token Year Wall preview showcasing Story Mode MP4 recaps, Drafting Sheet and Carbon Blueprint cards, and Full Telemetry.';

  const transformed = new HTMLRewriter()
    .on('title', {
      element(el) {
        el.setInnerContent(title);
      },
    })
    .on('link[rel="canonical"]', {
      element(el) {
        el.setAttribute('href', pageUrl);
      },
    })
    .on('meta[property="og:url"]', {
      element(el) {
        el.setAttribute('content', pageUrl);
      },
    })
    .on('meta[property="og:title"]', {
      element(el) {
        el.setAttribute('content', title);
      },
    })
    .on('meta[name="twitter:title"]', {
      element(el) {
        el.setAttribute('content', title);
      },
    })
    .on('meta[name="description"]', {
      element(el) {
        el.setAttribute('content', desc);
      },
    })
    .on('meta[property="og:description"]', {
      element(el) {
        el.setAttribute('content', desc);
      },
    })
    .on('meta[name="twitter:description"]', {
      element(el) {
        el.setAttribute('content', desc);
      },
    })
    .on('script#tw-ld-faq', {
      element(el) {
        el.remove();
      },
    })
    .transform(res);

  const headers = new Headers(transformed.headers);
  headers.set('Link', '<https://token-wrapped.com/llms.txt>; rel="alternate"; type="text/plain"');
  return new Response(transformed.body, {
    status: transformed.status,
    statusText: transformed.statusText,
    headers,
  });
});

app.get('/s/:source/:username/:year', async (c) => {
  const source = parseSource(c.req.param('source'));
  const username = c.req.param('username').trim().replace(/^@/, '');
  const year = parseRouteYear(c.req.param('year'));
  return serveDynamicOgSpa(c, source, username, year, 'share');
});

app.get('/s/:source/:username', async (c) => {
  const source = parseSource(c.req.param('source'));
  const username = c.req.param('username').trim().replace(/^@/, '');
  return serveDynamicOgSpa(c, source, username, 2026, 'share');
});

app.get('/s/:username', async (c) => {
  const username = c.req.param('username').trim().replace(/^@/, '');
  return serveDynamicOgSpa(c, 'tokens', username, 2026, 'share');
});

app.get('/u/:source/:username/:year', async (c) => {
  const source = parseSource(c.req.param('source'));
  const username = c.req.param('username').trim().replace(/^@/, '');
  const year = parseRouteYear(c.req.param('year'));
  return serveDynamicOgSpa(c, source, username, year);
});

app.get('/u/:source/:username', async (c) => {
  const source = parseSource(c.req.param('source'));
  const username = c.req.param('username').trim().replace(/^@/, '');
  return serveDynamicOgSpa(c, source, username, 2026);
});

app.get('/u/:username', async (c) => {
  const username = c.req.param('username').trim().replace(/^@/, '');
  return serveDynamicOgSpa(c, 'tokens', username, 2026);
});

app.all('*', (c) => {
  if (!c.env?.ASSETS) {
    return c.notFound();
  }
  return c.env.ASSETS.fetch(c.req.raw);
});

export default app;
