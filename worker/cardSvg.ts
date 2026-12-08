import type { YearWallReport } from '../src/shared/schema';

export type SvgThemeId = 'sheet' | 'paper' | 'chartreuse' | 'carbon';

interface SvgTheme {
  bg: string;
  surface: string;
  ink: string;
  muted: string;
  line: string;
  accent: string;
  plus: string;
  levels: [string, string, string, string, string];
}

const SVG_THEMES: Record<SvgThemeId, SvgTheme> = {
  sheet: {
    bg: '#EAEAEA',
    surface: '#F4F4F4',
    ink: '#1E1E1E',
    muted: 'rgba(30,30,30,0.58)',
    line: 'rgba(30,30,30,0.16)',
    accent: '#1A6B78',
    plus: '#1A6B78',
    levels: ['rgba(30,30,30,0.08)', 'rgba(26,107,120,0.28)', 'rgba(26,107,120,0.52)', 'rgba(26,107,120,0.78)', '#1E1E1E'],
  },
  paper: {
    bg: '#F7F9FB',
    surface: '#FFFFFF',
    ink: '#111827',
    muted: '#5B6572',
    line: '#DCE4EC',
    accent: '#00A7C7',
    plus: '#1A6B78',
    levels: ['#EEF3F7', 'rgba(0,167,199,0.28)', 'rgba(0,167,199,0.52)', 'rgba(0,167,199,0.82)', '#111827'],
  },
  chartreuse: {
    bg: '#E6E8E6',
    surface: '#F0F1EF',
    ink: '#1E1E1E',
    muted: 'rgba(30,30,30,0.62)',
    line: 'rgba(30,30,30,0.2)',
    accent: '#1E1E1E',
    plus: '#1E1E1E',
    levels: ['rgba(30,30,30,0.08)', 'rgba(196,232,23,0.45)', 'rgba(196,232,23,0.85)', '#1A6B78', '#1E1E1E'],
  },
  carbon: {
    bg: '#141618',
    surface: '#1B1E21',
    ink: '#EAEAEA',
    muted: 'rgba(234,234,234,0.58)',
    line: 'rgba(234,234,234,0.16)',
    accent: '#C4E817',
    plus: '#C4E817',
    levels: ['rgba(234,234,234,0.07)', 'rgba(196,232,23,0.25)', 'rgba(196,232,23,0.5)', 'rgba(196,232,23,0.78)', '#C4E817'],
  },
};

function escXml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function fmtTok(n: number): string {
  if (!n || n <= 0) return '0';
  if (n >= 1e12) return `${(n / 1e12).toFixed(1)}T`;
  if (n >= 1e9) return `${(n / 1e9).toFixed(1)}B`;
  if (n >= 1e6) return `${(n / 1e6).toFixed(n >= 1e8 ? 0 : 1)}M`;
  if (n >= 1e3) return `${(n / 1e3).toFixed(n >= 1e5 ? 0 : 1)}K`;
  return Math.round(n).toLocaleString('en-US');
}

function fmtCost(usd: number): string {
  if (!usd || usd <= 0) return '$0';
  if (usd >= 1e4) return `$${(usd / 1e3).toFixed(1)}K`;
  if (usd >= 1e3) return `$${(usd / 1e3).toFixed(2).replace(/\.00$/, '')}K`;
  return `$${Math.round(usd).toLocaleString('en-US')}`;
}

function fmtModel(m: string): string {
  const i = m.indexOf('/');
  const clean = i !== -1 ? m.slice(i + 1) : m;
  return clean.length > 22 ? `${clean.slice(0, 20)}..` : clean;
}

function plusMark(cx: number, cy: number, color: string): string {
  return `<line x1="${cx - 6}" y1="${cy}" x2="${cx + 6}" y2="${cy}" stroke="${color}" stroke-width="1.2"/><line x1="${cx}" y1="${cy - 6}" x2="${cx}" y2="${cy + 6}" stroke="${color}" stroke-width="1.2"/>`;
}

export function renderYearWallSvg(report: YearWallReport, themeId: SvgThemeId = 'sheet'): string {
  const t = SVG_THEMES[themeId] ?? SVG_THEMES.sheet;
  const year = report.year || 2026;
  const jan1 = new Date(Date.UTC(year, 0, 1));
  const startOffset = jan1.getUTCDay();
  const isLeap = (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
  const yearDays = isLeap ? 366 : 365;

  const endCandidates = [report.asOfDate, report.lastActiveDate]
    .filter(
      (d): d is string =>
        typeof d === 'string' && d.startsWith(`${year}-`) && /^\d{4}-\d{2}-\d{2}$/.test(d)
    )
    .sort();
  const endIso = endCandidates[endCandidates.length - 1] ?? `${year}-12-31`;
  const endMs = Date.parse(`${endIso}T00:00:00Z`);
  const totalDays = Number.isFinite(endMs)
    ? Math.max(1, Math.min(yearDays, Math.floor((endMs - jan1.getTime()) / 86400000) + 1))
    : yearDays;

  const lastSlot = startOffset + totalDays - 1;
  const weekCols = Math.max(1, Math.floor(lastSlot / 7) + 1);
  const totalSlots = weekCols * 7;

  const mapByDate = new Map(report.dailyCalendar.map((d) => [d.date, d]));
  const gridLevels: number[] = Array(totalSlots).fill(0);
  for (let i = 0; i < totalDays; i++) {
    const slot = startOffset + i;
    if (slot >= totalSlots) break;
    const d = new Date(Date.UTC(year, 0, 1 + i));
    const iso = d.toISOString().slice(0, 10);
    const hit = mapByDate.get(iso);
    if (hit && hit.tokens > 0) {
      gridLevels[slot] = Math.min(4, Math.max(1, hit.level || 1));
    }
  }

  // Heatmap matrix geometry inside 1200x630
  const gx = 64;
  const gy = 258;
  const gw = 1072;
  const gap = 3.5;
  const maxCell = ((gw - 52 * gap) / 53) * 1.2;
  const cell = Math.min((gw - (weekCols - 1) * gap) / weekCols, maxCell);
  const rects: string[] = [];
  for (let idx = 0; idx < totalSlots; idx++) {
    if (idx < startOffset || idx > lastSlot) continue;
    const col = Math.floor(idx / 7);
    const row = idx % 7;
    const x = (gx + col * (cell + gap)).toFixed(2);
    const y = (gy + row * (cell + gap)).toFixed(2);
    const fill = t.levels[gridLevels[idx]] ?? t.levels[0];
    rects.push(`<rect x="${x}" y="${y}" width="${cell.toFixed(2)}" height="${cell.toFixed(2)}" fill="${fill}"/>`);
  }

  const rankBadge = report.user.topPercent
    ? `TOP ${report.user.topPercent}%`
    : report.user.rank
    ? `RANK #${report.user.rank}`
    : report.sourceLabel.toUpperCase();

  const monthNames = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
  const peakMonthLabel = monthNames[(report.peakMonth || 1) - 1] ?? '—';
  const topModel = report.models[0] ? fmtModel(report.models[0].model) : '—';
  const secondModel = report.models[1] ? fmtModel(report.models[1].model) : '';

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630" fill="none">
  <defs>
    <pattern id="scan" width="8" height="4" patternUnits="userSpaceOnUse">
      <line x1="0" y1="0" x2="8" y2="0" stroke="${t.ink}" stroke-opacity="0.025" stroke-width="1"/>
    </pattern>
  </defs>

  <rect width="1200" height="630" fill="${t.bg}"/>
  <rect width="1200" height="630" fill="url(#scan)"/>

  <!-- Drafting Sheet Outer Frame -->
  <rect x="28" y="28" width="1144" height="574" fill="${t.surface}" stroke="${t.line}" stroke-width="1"/>
  <line x1="28" y1="88" x2="1172" y2="88" stroke="${t.line}" stroke-width="1"/>
  <line x1="28" y1="226" x2="1172" y2="226" stroke="${t.line}" stroke-width="1"/>
  <line x1="28" y1="468" x2="1172" y2="468" stroke="${t.line}" stroke-width="1"/>
  <line x1="28" y1="552" x2="1172" y2="552" stroke="${t.line}" stroke-width="1"/>

  <!-- Crosshair Registration Marks -->
  ${plusMark(28, 28, t.plus)}
  ${plusMark(1172, 28, t.plus)}
  ${plusMark(28, 602, t.plus)}
  ${plusMark(1172, 602, t.plus)}
  ${plusMark(28, 88, t.plus)}
  ${plusMark(1172, 88, t.plus)}
  ${plusMark(28, 552, t.plus)}
  ${plusMark(1172, 552, t.plus)}

  <!-- Top Bar -->
  <text x="64" y="64" fill="${t.muted}" font-family="'IBM Plex Mono', ui-monospace, monospace" font-size="13" font-weight="500" letter-spacing="1.6">/ ${year} AI TOKEN YEAR WALL · ${escXml(report.sourceLabel.toUpperCase())}</text>
  <rect x="980" y="43" width="156" height="30" fill="${t.ink}"/>
  <text x="1058" y="63" text-anchor="middle" fill="${t.bg}" font-family="'IBM Plex Mono', ui-monospace, monospace" font-size="13" font-weight="600" letter-spacing="1.2">${escXml(rankBadge)}</text>

  <!-- Hero Identity & Headline Numbers -->
  <text x="64" y="142" fill="${t.ink}" font-family="'Instrument Sans', -apple-system, BlinkMacSystemFont, sans-serif" font-size="40" font-weight="500" letter-spacing="-1.2">@${escXml(report.user.username)}</text>
  <text x="64" y="182" fill="${t.muted}" font-family="'IBM Plex Mono', ui-monospace, monospace" font-size="14" letter-spacing="0.6">${escXml(report.persona.title.toUpperCase())} · ${escXml(report.firstActiveDate)} — ${escXml(report.lastActiveDate)}</text>

  <!-- 3 Right KPI Columns -->
  <line x1="520" y1="88" x2="520" y2="226" stroke="${t.line}" stroke-width="1"/>
  <text x="548" y="122" fill="${t.muted}" font-family="'IBM Plex Mono', ui-monospace, monospace" font-size="12" letter-spacing="1.4">TOTAL TOKENS</text>
  <text x="548" y="182" fill="${t.ink}" font-family="'Instrument Sans', sans-serif" font-size="48" font-weight="600" letter-spacing="-1.6">${escXml(fmtTok(report.totals.totalTokens))}</text>

  <line x1="744" y1="88" x2="744" y2="226" stroke="${t.line}" stroke-width="1"/>
  <text x="772" y="122" fill="${t.muted}" font-family="'IBM Plex Mono', ui-monospace, monospace" font-size="12" letter-spacing="1.4">EST. SPEND</text>
  <text x="772" y="182" fill="${t.ink}" font-family="'Instrument Sans', sans-serif" font-size="48" font-weight="600" letter-spacing="-1.6">${escXml(fmtCost(report.totals.totalCost))}</text>

  <line x1="964" y1="88" x2="964" y2="226" stroke="${t.line}" stroke-width="1"/>
  <text x="992" y="122" fill="${t.muted}" font-family="'IBM Plex Mono', ui-monospace, monospace" font-size="12" letter-spacing="1.4">STREAK / DAYS</text>
  <text x="992" y="182" fill="${t.accent}" font-family="'Instrument Sans', sans-serif" font-size="48" font-weight="600" letter-spacing="-1.6">${report.longestStreak.days}d</text>

  <!-- Year Wall Matrix Section -->
  <text x="64" y="246" fill="${t.muted}" font-family="'IBM Plex Mono', ui-monospace, monospace" font-size="11" letter-spacing="1.5">${weekCols}-WEEK ACTIVITY MATRIX (${report.totals.activeDays} ACTIVE DAYS)</text>
  ${rects.join('')}

  <!-- Bottom Metrics Strip -->
  <text x="64" y="498" fill="${t.muted}" font-family="'IBM Plex Mono', ui-monospace, monospace" font-size="11" letter-spacing="1.3">TOP MODEL</text>
  <text x="64" y="528" fill="${t.ink}" font-family="'IBM Plex Mono', ui-monospace, monospace" font-size="18" font-weight="600">${escXml(topModel)}</text>
  ${secondModel ? `<text x="315" y="528" fill="${t.muted}" font-family="'IBM Plex Mono', ui-monospace, monospace" font-size="14">+ ${escXml(secondModel)}</text>` : ''}

  <line x1="560" y1="468" x2="560" y2="552" stroke="${t.line}" stroke-width="1"/>
  <text x="588" y="498" fill="${t.muted}" font-family="'IBM Plex Mono', ui-monospace, monospace" font-size="11" letter-spacing="1.3">PEAK MONTH</text>
  <text x="588" y="528" fill="${t.ink}" font-family="'IBM Plex Mono', ui-monospace, monospace" font-size="18" font-weight="600">${escXml(peakMonthLabel)} · ${escXml(fmtTok(report.months[(report.peakMonth || 1) - 1]?.tokens ?? 0))}</text>

  <line x1="870" y1="468" x2="870" y2="552" stroke="${t.line}" stroke-width="1"/>
  <text x="898" y="498" fill="${t.muted}" font-family="'IBM Plex Mono', ui-monospace, monospace" font-size="11" letter-spacing="1.3">CACHE HIT RATE</text>
  <text x="898" y="528" fill="${t.accent}" font-family="'IBM Plex Mono', ui-monospace, monospace" font-size="18" font-weight="600">${report.cache.cacheHitRate.toFixed(1)}% · ${report.cache.reuseMultiplier.toFixed(1)}×</text>

  <!-- Colophon -->
  <text x="64" y="582" fill="${t.muted}" font-family="'IBM Plex Mono', ui-monospace, monospace" font-size="12" letter-spacing="0.8">token-wrapped.com/u/${escXml(report.source)}/${escXml(report.user.username)}</text>
  <text x="1136" y="582" text-anchor="end" fill="${t.muted}" font-family="'IBM Plex Mono', ui-monospace, monospace" font-size="12" letter-spacing="0.8">GENERATED ${escXml(report.asOfDate)}</text>
</svg>`;
}
