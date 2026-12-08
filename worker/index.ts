import { Hono } from 'hono';
import type { DataSourceId, YearWallReport } from '../src/shared/schema';
import {
  normalizeTokensWrappedPayload,
  normalizeTokscaleLikePayload,
  normalizeViberankPayload,
} from '../src/shared/normalize';
import { renderYearWallSvg, type SvgThemeId } from './cardSvg';

interface Env {
  ASSETS: Fetcher;
}

const app = new Hono<{ Bindings: Env }>();

const VALID_USERNAME = /^[a-zA-Z0-9._-]{1,64}$/;
const ALLOWED_AVATAR_HOSTS = new Set([
  'avatars.githubusercontent.com',
  'tokens.ci',
  'tokscale.ai',
  'viberank.app',
  'www.viberank.app',
]);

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

app.get('/api/card.svg', async (c) => {
  const source = parseSource(c.req.query('source'));
  const rawUser = (c.req.query('username') || 'sleep9ull').trim().replace(/^@/, '');
  const year = Math.min(2030, Math.max(2024, Number(c.req.query('year') || 2026) || 2026));
  const rawTheme = c.req.query('theme');
  const theme: SvgThemeId =
    rawTheme === 'paper' || rawTheme === 'chartreuse' || rawTheme === 'carbon' ? rawTheme : 'sheet';

  if (!VALID_USERNAME.test(rawUser)) {
    return c.text('Invalid username', 400);
  }

  try {
    const report = await getWrappedReport(source, rawUser, year, false);
    const svg = renderYearWallSvg(report, theme);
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

async function serveDynamicOgSpa(
  c: { req: { raw: Request; url: string }; env: Env },
  source: DataSourceId,
  username: string
) {
  const assetUrl = new URL('/index.html', c.req.url);
  if (!c.env?.ASSETS) {
    return fetch(assetUrl.toString());
  }
  const res = await c.env.ASSETS.fetch(new Request(assetUrl.toString()));
  if (!VALID_USERNAME.test(username)) {
    return res;
  }

  const origin = new URL(c.req.url).origin;
  const title = `@${username} — 2026 AI Token Year Wall | token-wrapped.com`;
  const desc = `Explore @${username}'s 2026 AI Token Year Wall from ${source} on token-wrapped.com.`;
  const ogImg = `${origin}/api/card.svg?source=${source}&username=${encodeURIComponent(username)}&year=2026`;
  const pageUrl = `${origin}/u/${source}/${encodeURIComponent(username)}`;

  return new HTMLRewriter()
    .on('title', {
      element(el) {
        el.setInnerContent(title);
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
    .on('meta[property="og:url"]', {
      element(el) {
        el.setAttribute('content', pageUrl);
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
    .transform(res);
}

app.get('/u/:source/:username', async (c) => {
  const source = parseSource(c.req.param('source'));
  const username = c.req.param('username').trim().replace(/^@/, '');
  return serveDynamicOgSpa(c, source, username);
});

app.get('/u/:username', async (c) => {
  const username = c.req.param('username').trim().replace(/^@/, '');
  return serveDynamicOgSpa(c, 'tokens', username);
});

app.all('*', (c) => {
  if (!c.env?.ASSETS) {
    return c.notFound();
  }
  return c.env.ASSETS.fetch(c.req.raw);
});

export default app;
