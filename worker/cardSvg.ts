import type { YearWallReport } from '../src/shared/schema';

export type SvgThemeId = 'sheet' | 'carbon';

interface SvgTheme {
  bg: string;
  surface: string;
  ink: string;
  muted: string;
  line: string;
  lineStrong: string;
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
    lineStrong: 'rgba(30,30,30,0.32)',
    accent: '#1A6B78',
    plus: '#1A6B78',
    levels: [
      'rgba(30,30,30,0.08)',
      'rgba(26,107,120,0.28)',
      'rgba(26,107,120,0.52)',
      'rgba(26,107,120,0.78)',
      '#1E1E1E',
    ],
  },
  carbon: {
    bg: '#141618',
    surface: '#1B1E21',
    ink: '#EAEAEA',
    muted: 'rgba(234,234,234,0.58)',
    line: 'rgba(234,234,234,0.16)',
    lineStrong: 'rgba(234,234,234,0.32)',
    accent: '#C4E817',
    plus: '#C4E817',
    levels: [
      'rgba(234,234,234,0.07)',
      'rgba(196,232,23,0.25)',
      'rgba(196,232,23,0.5)',
      'rgba(196,232,23,0.78)',
      '#C4E817',
    ],
  },
};

const MONTH_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const WEEKDAY_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function escXml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function fmtInt(n: number): string {
  return Math.round(n || 0).toLocaleString('en-US');
}

function fmtTok(n: number): string {
  if (!n || n <= 0) return '0';
  if (n >= 1e12) return `${(n / 1e12).toFixed(1)}T`;
  if (n >= 1e9) return `${(n / 1e9).toFixed(1)}B`;
  if (n >= 1e6) return `${(n / 1e6).toFixed(n >= 1e8 ? 0 : 1)}M`;
  if (n >= 1e3) return `${(n / 1e3).toFixed(n >= 1e5 ? 0 : 1)}K`;
  return fmtInt(n);
}

function fmtCost(usd: number): string {
  if (!usd || usd <= 0) return '$0';
  if (usd >= 1e6) return `$${(usd / 1e6).toFixed(1)}M`;
  if (usd >= 1e4) return `$${(usd / 1e3).toFixed(1)}K`;
  if (usd >= 1e3) return `$${(usd / 1e3).toFixed(2).replace(/\.00$/, '')}K`;
  if (usd >= 100) return `$${Math.round(usd).toLocaleString('en-US')}`;
  return `$${usd.toFixed(2)}`;
}

function fmtDateShort(iso: string): string {
  if (!iso || iso.length < 10) return '—';
  const [, m, d] = iso.split('-').map(Number);
  if (!m || !d) return iso;
  return `${MONTH_SHORT[m - 1] ?? '—'} ${d}`;
}

function fmtDurationHours(ms: number): string {
  if (!ms || ms <= 0) return '—';
  const hours = ms / 3600000;
  if (hours >= 100) return `${Math.round(hours).toLocaleString('en-US')}h`;
  return `${hours.toFixed(1)}h`;
}

function fmtModel(m: string): string {
  if (!m) return '—';
  const i = m.indexOf('/');
  const clean = i !== -1 ? m.slice(i + 1) : m;
  return clean.length > 21 ? `${clean.slice(0, 19)}..` : clean;
}

function plusMark(cx: number, cy: number, color: string): string {
  return `<line x1="${cx - 6}" y1="${cy}" x2="${cx + 6}" y2="${cy}" stroke="${color}" stroke-width="1.2"/><line x1="${cx}" y1="${cy - 6}" x2="${cx}" y2="${cy + 6}" stroke="${color}" stroke-width="1.2"/>`;
}

export function renderYearWallSvg(
  report: YearWallReport,
  themeId: SvgThemeId = 'sheet',
  avatarDataUri?: string | null
): string {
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

  // Row 3 Activity Matrix geometry inside 1200x630 (y: 202..354, x: 48..1152)
  const gx = 48;
  const gy = 202;
  const gw = 1104;
  const gh = 152;
  const gap = 3.2;
  const maxCellW = (gw - (weekCols - 1) * gap) / weekCols;
  const maxCellH = (gh - 6 * gap) / 7;
  const cell = Math.min(maxCellW, maxCellH, 19.2);
  const rects: string[] = [];
  for (let idx = 0; idx < totalSlots; idx++) {
    if (idx < startOffset || idx > lastSlot) continue;
    const col = Math.floor(idx / 7);
    const row = idx % 7;
    const x = (gx + col * (cell + gap)).toFixed(2);
    const y = (gy + row * (cell + gap)).toFixed(2);
    const fill = t.levels[gridLevels[idx]] ?? t.levels[0];
    rects.push(
      `<rect x="${x}" y="${y}" width="${cell.toFixed(2)}" height="${cell.toFixed(2)}" fill="${fill}"/>`
    );
  }

  const sourceBadge = report.isDemo ? `${year} EDITION` : report.sourceLabel.toUpperCase();
  const badgeW = Math.max(96, Math.round(sourceBadge.length * 9.5 + 28));
  const badgeX = 1152 - badgeW;

  const handleText = `@${report.user.username}`;
  const handleFontSize = handleText.length > 20 ? 22 : handleText.length > 15 ? 26 : 31;
  const initials = report.user.username.slice(0, 2).toUpperCase();
  const footerLeft = report.isDemo
    ? 'token-wrapped.com'
    : `token-wrapped.com/u/${report.source}/${report.user.username}`;

  // Row 4: 4-Tile Telemetry Strip (matches MonographWall exactly)
  const activityTile =
    report.totals.activeTimeMs > 0
      ? {
          label: 'ACTIVE TIME',
          value: fmtDurationHours(report.totals.activeTimeMs),
          sub:
            report.totals.totalMessages > 0
              ? `${fmtTok(report.totals.totalMessages)} msgs`
              : `${fmtInt(report.totals.activeDays)} days`,
        }
      : report.totals.totalMessages > 0
      ? {
          label: 'MESSAGES',
          value: fmtTok(report.totals.totalMessages),
          sub: `${fmtTok(report.averages.tokensPerMessage)}/msg`,
        }
      : {
          label: 'PEAK WEEK',
          value: fmtTok(report.busiestWeek.tokens),
          sub: fmtDateShort(report.busiestWeek.startDate),
        };

  const statTiles = [
    {
      label: 'DAILY PACE',
      value: `${fmtTok(report.averages.tokensPerActiveDay)}/d`,
      sub: `${fmtCost(report.averages.costPerActiveDay)}/d`,
      accent: false,
    },
    {
      label: 'RECORD DAY',
      value: fmtTok(report.busiestDay.tokens),
      sub: fmtDateShort(report.busiestDay.date),
      accent: true,
    },
    {
      ...activityTile,
      accent: false,
    },
    {
      label: 'WEEKEND SHARE',
      value: `${report.weekendShare.toFixed(1)}%`,
      sub:
        report.streaksOverWeek > 0
          ? `${report.streaksOverWeek}× 7d+ streaks`
          : `~${fmtTok(report.scale.equivalentNovels)} novels`,
      accent: false,
    },
  ];

  const tileBlocks = statTiles
    .map((tile, idx) => {
      const tx = 24 + idx * 288;
      const divider =
        idx < 3
          ? `<line x1="${tx + 288}" y1="366" x2="${tx + 288}" y2="436" stroke="${t.line}" stroke-width="1"/>`
          : '';
      return [
        divider,
        `<text x="${tx + 24}" y="390" fill="${t.muted}" font-family="'IBM Plex Mono', ui-monospace, monospace" font-size="11" letter-spacing="1.2">${escXml(tile.label)}</text>`,
        `<text x="${tx + 24}" y="422" fill="${tile.accent ? t.accent : t.ink}" font-family="'Instrument Sans', sans-serif" font-size="25" font-weight="600" letter-spacing="-0.8">${escXml(tile.value)}</text>`,
        `<text x="${tx + 264}" y="422" text-anchor="end" fill="${t.muted}" font-family="'IBM Plex Mono', ui-monospace, monospace" font-size="12">${escXml(tile.sub)}</text>`,
      ].join('');
    })
    .join('');

  // Row 5 Col 1: Top 4 Models
  const topModels = report.models.slice(0, 4);
  const modelRows = topModels
    .map((m, idx) => {
      const y = 486 + idx * 22;
      const label = `${idx + 1}. ${fmtModel(m.model)}`;
      const stat = `${fmtTok(m.tokens)} (${m.share.toFixed(0)}%)`;
      return [
        `<text x="48" y="${y}" fill="${t.ink}" font-family="'IBM Plex Mono', ui-monospace, monospace" font-size="13.5" font-weight="${idx === 0 ? 600 : 400}">${escXml(label)}</text>`,
        `<text x="443" y="${y}" text-anchor="end" fill="${idx === 0 ? t.accent : t.muted}" font-family="'IBM Plex Mono', ui-monospace, monospace" font-size="13.5">${escXml(stat)}</text>`,
      ].join('');
    })
    .join('');

  // Row 5 Col 2: 12-Month Elevation Bars (x: 491..798 -> width 307px, 12 bars @ 21px + 5px gap)
  const maxMonthTokens = Math.max(1, ...report.months.map((m) => m.tokens));
  const peakMonthShort = MONTH_SHORT[(report.peakMonth || 1) - 1] ?? '—';
  const monthBars = Array.from({ length: 12 }, (_, idx) => {
    const m = report.months[idx];
    const tok = m?.tokens ?? 0;
    const isPeak = (m?.month ?? idx + 1) === report.peakMonth;
    const h = tok > 0 ? Math.max(5, (tok / maxMonthTokens) * 74) : 4;
    const bx = 491 + idx * 26;
    const by = (556 - h).toFixed(2);
    const opacity = isPeak ? 1 : tok > 0 ? 0.35 : 0.1;
    const fill = isPeak ? t.accent : t.ink;
    return `<rect x="${bx}" y="${by}" width="21" height="${h.toFixed(2)}" fill="${fill}" fill-opacity="${opacity}"/>`;
  }).join('');

  // Row 5 Col 3: Cache & Cadence
  const peakDayShort = WEEKDAY_SHORT[report.busiestWeekday] ?? '—';
  const peakDayShare = report.weekdays[report.busiestWeekday]?.share ?? 0;
  const leadClient = report.clients[0]?.client ?? '—';
  const cacheRows = [
    {
      label: 'Cache hit',
      value: `${report.cache.cacheHitRate.toFixed(1)}% (${report.cache.reuseMultiplier.toFixed(1)}×)`,
      accent: true,
    },
    {
      label: 'Est. saved',
      value: fmtCost(report.cache.estimatedSavingsUsd),
      accent: false,
    },
    {
      label: 'Peak day',
      value: `${peakDayShort} (${peakDayShare.toFixed(0)}%)`,
      accent: false,
    },
    {
      label: 'Lead client',
      value: leadClient.length > 18 ? `${leadClient.slice(0, 16)}..` : leadClient,
      accent: false,
    },
  ]
    .map((row, idx) => {
      const y = 486 + idx * 22;
      return [
        `<text x="846" y="${y}" fill="${t.muted}" font-family="'IBM Plex Mono', ui-monospace, monospace" font-size="13.5">${escXml(row.label)}</text>`,
        `<text x="1152" y="${y}" text-anchor="end" fill="${row.accent ? t.accent : t.ink}" font-family="'IBM Plex Mono', ui-monospace, monospace" font-size="13.5" font-weight="${row.accent ? 600 : 400}">${escXml(row.value)}</text>`,
      ].join('');
    })
    .join('');

  const legendSquares = t.levels
    .map(
      (lv, idx) =>
        `<rect x="${1035 + idx * 15}" y="182" width="11" height="11" fill="${lv}" stroke="${t.line}" stroke-width="0.8"/>`
    )
    .join('');

  const avatarEl = avatarDataUri
    ? `<image href="${escXml(avatarDataUri)}" x="49" y="85" width="62" height="62" preserveAspectRatio="xMidYMid slice" clip-path="url(#tw-av-clip)"/><rect x="48" y="84" width="64" height="64" fill="none" stroke="${t.lineStrong}" stroke-width="1"/>`
    : `<rect x="48" y="84" width="64" height="64" fill="${t.ink}" stroke="${t.lineStrong}" stroke-width="1"/><text x="80" y="123" text-anchor="middle" fill="${t.bg}" font-family="'IBM Plex Mono', ui-monospace, monospace" font-size="22" font-weight="600">${escXml(initials)}</text>`;

  const personaText =
    report.persona.title.length > 20
      ? `${report.persona.title.slice(0, 19)}…`
      : report.persona.title;

  const identityBlock = report.isDemo
    ? [
        `<text x="48" y="108" fill="${t.ink}" font-family="'Instrument Sans', sans-serif" font-size="31" font-weight="500" letter-spacing="-1">${escXml(personaText)}</text>`,
        `<text x="48" y="129" fill="${t.accent}" font-family="'IBM Plex Mono', ui-monospace, monospace" font-size="11.5" letter-spacing="0.8">${year} PREVIEW · DATA ONLY</text>`,
        `<text x="48" y="147" fill="${t.muted}" font-family="'IBM Plex Mono', ui-monospace, monospace" font-size="11.5" letter-spacing="0.5">${escXml(report.firstActiveDate)} — ${escXml(report.lastActiveDate)}</text>`,
      ].join('')
    : [
        avatarEl,
        `<line x1="128" y1="88" x2="128" y2="144" stroke="${t.lineStrong}" stroke-width="1"/>`,
        `<text x="144" y="108" fill="${t.ink}" font-family="'Instrument Sans', sans-serif" font-size="${handleFontSize}" font-weight="500" letter-spacing="-1">${escXml(handleText)}</text>`,
        `<text x="144" y="129" fill="${t.accent}" font-family="'IBM Plex Mono', ui-monospace, monospace" font-size="11.5" letter-spacing="0.8">${escXml(personaText.toUpperCase())}</text>`,
        `<text x="144" y="147" fill="${t.muted}" font-family="'IBM Plex Mono', ui-monospace, monospace" font-size="11.5" letter-spacing="0.5">${escXml(report.firstActiveDate)} — ${escXml(report.lastActiveDate)}</text>`,
      ].join('');

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630" fill="none">
  <defs>
    <pattern id="scan" width="8" height="4" patternUnits="userSpaceOnUse">
      <line x1="0" y1="0" x2="8" y2="0" stroke="${t.ink}" stroke-opacity="0.025" stroke-width="1"/>
    </pattern>
    <clipPath id="tw-av-clip">
      <rect x="49" y="85" width="62" height="62"/>
    </clipPath>
  </defs>

  <rect width="1200" height="630" fill="${t.bg}"/>
  <rect width="1200" height="630" fill="url(#scan)"/>

  <!-- Inner Drafting Sheet Frame (24,22 -> 1176,608) -->
  <rect x="24" y="22" width="1152" height="586" fill="${t.surface}" stroke="${t.line}" stroke-width="1"/>
  <line x1="24" y1="64" x2="1176" y2="64" stroke="${t.line}" stroke-width="1"/>
  <line x1="24" y1="168" x2="1176" y2="168" stroke="${t.line}" stroke-width="1"/>
  <line x1="24" y1="366" x2="1176" y2="366" stroke="${t.line}" stroke-width="1"/>
  <line x1="24" y1="436" x2="1176" y2="436" stroke="${t.line}" stroke-width="1"/>
  <line x1="24" y1="574" x2="1176" y2="574" stroke="${t.line}" stroke-width="1"/>

  <!-- Frame Corner Crosshairs -->
  ${plusMark(24, 22, t.plus)}
  ${plusMark(1176, 22, t.plus)}
  ${plusMark(24, 608, t.plus)}
  ${plusMark(1176, 608, t.plus)}

  <!-- Row 1: Top Telemetry Header -->
  <text x="48" y="47" fill="${t.muted}" font-family="'IBM Plex Mono', ui-monospace, monospace" font-size="12" letter-spacing="1.4">/ ${year} AI TOKEN YEAR WALL</text>
  <text x="${badgeX - 12}" y="47" text-anchor="end" fill="${t.muted}" font-family="'IBM Plex Mono', ui-monospace, monospace" font-size="12" letter-spacing="0.8">${fmtInt(report.totals.distinctClients)} CLIENTS · ${fmtInt(report.totals.distinctModels)} MODELS</text>
  <rect x="${badgeX}" y="30" width="${badgeW}" height="26" fill="${t.ink}"/>
  <text x="${badgeX + badgeW / 2}" y="47" text-anchor="middle" fill="${t.bg}" font-family="'IBM Plex Mono', ui-monospace, monospace" font-size="12" font-weight="600" letter-spacing="1">${escXml(sourceBadge)}</text>

  <!-- Row 2: Identity + 3 KPI Columns -->
  ${identityBlock}

  <line x1="452" y1="64" x2="452" y2="168" stroke="${t.line}" stroke-width="1"/>
  <text x="476" y="96" fill="${t.muted}" font-family="'IBM Plex Mono', ui-monospace, monospace" font-size="11.5" letter-spacing="1.2">TOTAL TOKENS</text>
  <text x="476" y="147" fill="${t.accent}" font-family="'Instrument Sans', sans-serif" font-size="42" font-weight="600" letter-spacing="-1.6">${escXml(fmtTok(report.totals.totalTokens))}</text>

  <line x1="711" y1="64" x2="711" y2="168" stroke="${t.line}" stroke-width="1"/>
  <text x="735" y="96" fill="${t.muted}" font-family="'IBM Plex Mono', ui-monospace, monospace" font-size="11.5" letter-spacing="1.2">EST. SPEND</text>
  <text x="735" y="147" fill="${t.ink}" font-family="'Instrument Sans', sans-serif" font-size="42" font-weight="600" letter-spacing="-1.6">${escXml(fmtCost(report.totals.totalCost))}</text>

  <line x1="944" y1="64" x2="944" y2="168" stroke="${t.line}" stroke-width="1"/>
  <text x="968" y="96" fill="${t.muted}" font-family="'IBM Plex Mono', ui-monospace, monospace" font-size="11.5" letter-spacing="1.2">LONGEST STREAK</text>
  <text x="968" y="147" fill="${t.ink}" font-family="'Instrument Sans', sans-serif" font-size="42" font-weight="600" letter-spacing="-1.6">${fmtInt(report.longestStreak.days)}d</text>

  <!-- Row 3: Year Wall Matrix -->
  <text x="48" y="191" fill="${t.muted}" font-family="'IBM Plex Mono', ui-monospace, monospace" font-size="11" letter-spacing="1.2">/ ${weekCols}-WEEK ACTIVITY MATRIX (${fmtInt(report.totals.activeDays)} ACTIVE DAYS)</text>
  <text x="1028" y="191" text-anchor="end" fill="${t.muted}" font-family="'IBM Plex Mono', ui-monospace, monospace" font-size="10.5" letter-spacing="0.8">LESS</text>
  ${legendSquares}
  <text x="1152" y="191" text-anchor="end" fill="${t.muted}" font-family="'IBM Plex Mono', ui-monospace, monospace" font-size="10.5" letter-spacing="0.8">MORE</text>
  ${rects.join('')}

  <!-- Row 4: 4-Tile Telemetry Strip -->
  ${tileBlocks}

  <!-- Row 5: Bottom 3-Column Ledger -->
  <text x="48" y="460" fill="${t.muted}" font-family="'IBM Plex Mono', ui-monospace, monospace" font-size="11" letter-spacing="1.2">TOP MODELS</text>
  ${modelRows}

  <line x1="467" y1="436" x2="467" y2="574" stroke="${t.line}" stroke-width="1"/>
  <text x="491" y="460" fill="${t.muted}" font-family="'IBM Plex Mono', ui-monospace, monospace" font-size="11" letter-spacing="1.2">MONTHLY RHYTHM</text>
  <text x="798" y="460" text-anchor="end" fill="${t.accent}" font-family="'IBM Plex Mono', ui-monospace, monospace" font-size="12">Peak: ${escXml(peakMonthShort)}</text>
  ${monthBars}

  <line x1="822" y1="436" x2="822" y2="574" stroke="${t.line}" stroke-width="1"/>
  <text x="846" y="460" fill="${t.muted}" font-family="'IBM Plex Mono', ui-monospace, monospace" font-size="11" letter-spacing="1.2">CACHE &amp; CADENCE</text>
  ${cacheRows}

  <!-- Row 6: Colophon Footer -->
  <text x="48" y="595" fill="${t.muted}" font-family="'IBM Plex Mono', ui-monospace, monospace" font-size="12" letter-spacing="0.6">${escXml(footerLeft)}</text>
  <text x="1152" y="595" text-anchor="end" fill="${t.muted}" font-family="'IBM Plex Mono', ui-monospace, monospace" font-size="12" letter-spacing="0.6">UPDATED ${escXml(report.asOfDate)}</text>
</svg>`;
}
