import type { CSSProperties } from 'react';
import type { YearWallReport } from '../shared/schema';

export type WallThemeId = 'sheet' | 'paper' | 'chartreuse' | 'carbon';

export interface WallTheme {
  id: WallThemeId;
  name: string;
  swatch: string;
  bg: string;
  surface: string;
  surfaceSoft: string;
  ink: string;
  muted: string;
  quiet: string;
  line: string;
  lineStrong: string;
  accent: string;
  highlight: string;
  plus: string;
  levels: [string, string, string, string, string];
  isDark: boolean;
}

export const WALL_THEMES: Record<WallThemeId, WallTheme> = {
  sheet: {
    id: 'sheet',
    name: 'Drafting Sheet',
    swatch: '#EAEAEA',
    bg: '#EAEAEA',
    surface: '#F4F4F4',
    surfaceSoft: '#DFE1E2',
    ink: '#1E1E1E',
    muted: 'rgba(30, 30, 30, 0.58)',
    quiet: 'rgba(30, 30, 30, 0.42)',
    line: 'rgba(30, 30, 30, 0.14)',
    lineStrong: 'rgba(30, 30, 30, 0.28)',
    accent: '#1A6B78',
    highlight: '#C4E817',
    plus: '#1A6B78',
    levels: [
      'rgba(30, 30, 30, 0.08)',
      'rgba(26, 107, 120, 0.28)',
      'rgba(26, 107, 120, 0.52)',
      'rgba(26, 107, 120, 0.78)',
      '#1E1E1E',
    ],
    isDark: false,
  },
  paper: {
    id: 'paper',
    name: 'Pure Paper',
    swatch: '#FFFFFF',
    bg: '#F7F9FB',
    surface: '#FFFFFF',
    surfaceSoft: '#EEF3F7',
    ink: '#111827',
    muted: '#5B6572',
    quiet: '#8B95A1',
    line: '#DCE4EC',
    lineStrong: '#C6D2DE',
    accent: '#00A7C7',
    highlight: '#C4E817',
    plus: '#1A6B78',
    levels: [
      '#EEF3F7',
      'rgba(0, 167, 199, 0.28)',
      'rgba(0, 167, 199, 0.54)',
      'rgba(0, 167, 199, 0.82)',
      '#111827',
    ],
    isDark: false,
  },
  chartreuse: {
    id: 'chartreuse',
    name: 'Chartreuse Press',
    swatch: '#C4E817',
    bg: '#E6E8E6',
    surface: '#F2F3F1',
    surfaceSoft: '#D5D7DA',
    ink: '#1E1E1E',
    muted: 'rgba(30, 30, 30, 0.62)',
    quiet: 'rgba(30, 30, 30, 0.44)',
    line: 'rgba(30, 30, 30, 0.20)',
    lineStrong: 'rgba(30, 30, 30, 0.36)',
    accent: '#1E1E1E',
    highlight: '#C4E817',
    plus: '#1E1E1E',
    levels: [
      'rgba(30, 30, 30, 0.09)',
      'rgba(196, 232, 23, 0.55)',
      '#C4E817',
      '#1A6B78',
      '#1E1E1E',
    ],
    isDark: false,
  },
  carbon: {
    id: 'carbon',
    name: 'Carbon Blueprint',
    swatch: '#141618',
    bg: '#141618',
    surface: '#1B1E21',
    surfaceSoft: '#24282C',
    ink: '#EAEAEA',
    muted: 'rgba(234, 234, 234, 0.58)',
    quiet: 'rgba(234, 234, 234, 0.40)',
    line: 'rgba(234, 234, 234, 0.14)',
    lineStrong: 'rgba(234, 234, 234, 0.28)',
    accent: '#C4E817',
    highlight: '#38BDF8',
    plus: '#C4E817',
    levels: [
      'rgba(234, 234, 234, 0.08)',
      'rgba(196, 232, 23, 0.28)',
      'rgba(196, 232, 23, 0.52)',
      'rgba(196, 232, 23, 0.78)',
      '#C4E817',
    ],
    isDark: true,
  },
};

export const WALL_THEME_LIST: WallTheme[] = [
  WALL_THEMES.sheet,
  WALL_THEMES.paper,
  WALL_THEMES.chartreuse,
  WALL_THEMES.carbon,
];

export const FONT_SANS =
  '"Instrument Sans", "PingFang SC", "Hiragino Sans GB", "Noto Sans SC", -apple-system, BlinkMacSystemFont, sans-serif';
export const FONT_MONO = '"IBM Plex Mono", ui-monospace, SFMono-Regular, Menlo, monospace';

export const typo = {
  sans: { fontFamily: FONT_SANS },
  mono: { fontFamily: FONT_MONO, fontVariantNumeric: 'tabular-nums' } satisfies CSSProperties,
  kicker: {
    fontFamily: FONT_MONO,
    fontSize: 11,
    fontWeight: 500,
    letterSpacing: '0.12em',
    textTransform: 'uppercase' as const,
    lineHeight: 1.2,
  } satisfies CSSProperties,
};

export const MONTH_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];
export const WEEKDAY_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
export const WEEKDAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export function formatInt(n: number): string {
  return Math.round(n || 0).toLocaleString('en-US');
}

export function formatTokens(n: number, decimals = 1): string {
  if (!Number.isFinite(n) || n <= 0) return '0';
  if (n >= 1e12) return `${(n / 1e12).toFixed(decimals)}T`;
  if (n >= 1e9) return `${(n / 1e9).toFixed(decimals)}B`;
  if (n >= 1e6) return `${(n / 1e6).toFixed(n >= 1e8 ? 0 : decimals)}M`;
  if (n >= 1e3) return `${(n / 1e3).toFixed(n >= 1e5 ? 0 : decimals)}K`;
  return formatInt(n);
}

export function formatCost(usd: number): string {
  if (!Number.isFinite(usd) || usd <= 0) return '$0';
  if (usd >= 1e6) return `$${(usd / 1e6).toFixed(1)}M`;
  if (usd >= 1e4) return `$${(usd / 1e3).toFixed(1)}K`;
  if (usd >= 1e3) return `$${(usd / 1e3).toFixed(2).replace(/\.00$/, '')}K`;
  if (usd >= 100) return `$${Math.round(usd).toLocaleString('en-US')}`;
  return `$${usd.toFixed(2)}`;
}

export function formatCostFull(usd: number): string {
  if (!Number.isFinite(usd) || usd <= 0) return '$0';
  return `$${Math.round(usd).toLocaleString('en-US')}`;
}

export function formatShortModel(name: string): string {
  if (!name) return '—';
  const slash = name.indexOf('/');
  return slash !== -1 ? name.slice(slash + 1) : name;
}

export function formatDateShort(iso: string): string {
  if (!iso || iso.length < 10) return '—';
  const [, m, d] = iso.split('-').map(Number);
  if (!m || !d) return iso;
  return `${MONTH_SHORT[m - 1]} ${d}`;
}

export function formatDurationHours(ms: number): string {
  if (!ms || ms <= 0) return '—';
  const hours = ms / 3600000;
  if (hours >= 100) return `${Math.round(hours).toLocaleString('en-US')}h`;
  return `${hours.toFixed(1)}h`;
}

export function getStandingBadge(report: YearWallReport): string {
  if (report.user.topPercent) return `TOP ${report.user.topPercent}%`;
  if (report.user.rank) return `RANK #${report.user.rank}`;
  return report.sourceLabel.toUpperCase();
}

export function resolveSafeAvatarSrc(avatarUrl: string | null, source: string, username: string): string | null {
  if (source === 'tokens' && username.toLowerCase() === 'sleep9ull') {
    return '/demo-avatar.png';
  }
  if (!avatarUrl) return null;
  if (avatarUrl.startsWith('/') || avatarUrl.startsWith('data:')) return avatarUrl;
  return `/api/avatar?url=${encodeURIComponent(avatarUrl)}`;
}

export interface WallCell {
  date: string;
  tokens: number;
  cost: number;
  messages: number;
  topModel: string;
  level: 0 | 1 | 2 | 3 | 4;
}

export function buildYearWallGrid(report: YearWallReport): WallCell[] {
  const byDate = new Map(report.dailyCalendar.map((d) => [d.date, d]));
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

  const cells: WallCell[] = Array.from({ length: totalSlots }, () => ({
    date: '',
    tokens: 0,
    cost: 0,
    messages: 0,
    topModel: '',
    level: 0,
  }));

  for (let i = 0; i < totalDays; i++) {
    const slot = startOffset + i;
    if (slot >= totalSlots) break;
    const d = new Date(Date.UTC(year, 0, 1 + i));
    const iso = d.toISOString().slice(0, 10);
    const hit = byDate.get(iso);
    if (hit && hit.tokens > 0) {
      cells[slot] = {
        date: iso,
        tokens: hit.tokens,
        cost: hit.cost,
        messages: hit.messages,
        topModel: hit.topModel,
        level: (Math.min(4, Math.max(1, hit.level || 1)) as 1 | 2 | 3 | 4),
      };
    } else {
      cells[slot] = { date: iso, tokens: 0, cost: 0, messages: 0, topModel: '', level: 0 };
    }
  }
  return cells;
}

export interface ExportFormatSpec {
  id: 'wide' | 'square' | 'story';
  label: string;
  ratio: string;
  w: number;
  h: number;
}

export const EXPORT_FORMATS: ExportFormatSpec[] = [
  { id: 'wide', label: 'Year Wall Wide', ratio: '16:10', w: 1920, h: 1200 },
  { id: 'square', label: 'Square', ratio: '1:1', w: 1200, h: 1200 },
  { id: 'story', label: 'Vertical Story', ratio: '9:16', w: 1080, h: 1920 },
];
