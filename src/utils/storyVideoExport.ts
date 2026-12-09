import { ArrayBufferTarget, Muxer } from 'mp4-muxer';
import type { YearWallReport } from '../shared/schema';
import {
  FONT_MONO,
  FONT_SANS,
  formatCostFull,
  formatDateShort,
  formatInt,
  formatShortModel,
  formatTokens,
  MONTH_NAMES,
  MONTH_SHORT,
  resolveSafeAvatarSrc,
  WEEKDAY_NAMES,
  WEEKDAY_SHORT,
} from '../theme/design';

const LOGICAL_W = 520;
const LOGICAL_H = 640;
const EXPORT_SCALE = 1.6;
export const STORY_VIDEO_W = 832; // 520 * 1.6 (divisible by 64)
export const STORY_VIDEO_H = 1024; // 640 * 1.6 (divisible by 64)
const FPS = 30;

interface VideoSlideSpec {
  id: string;
  bg: string;
  fg: string;
  accent: string;
  line: string;
  durationMs: number;
  draw: (
    ctx: CanvasRenderingContext2D,
    report: YearWallReport,
    tMs: number,
    avatarImg: HTMLImageElement | null
  ) => void;
}

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function easeOut(t: number): number {
  const x = clamp01(t);
  return 1 - Math.pow(1 - x, 3.2);
}

function progressSpan(tMs: number, delayMs: number, durationMs: number): number {
  if (tMs <= delayMs) return 0;
  return easeOut((tMs - delayMs) / Math.max(1, durationMs));
}

function truncateText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string {
  if (ctx.measureText(text).width <= maxWidth) return text;
  let end = text.length;
  while (end > 1 && ctx.measureText(`${text.slice(0, end)}…`).width > maxWidth) {
    end--;
  }
  return `${text.slice(0, Math.max(1, end))}…`;
}

function drawCrosshair(ctx: CanvasRenderingContext2D, x: number, y: number, color: string) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(x - 5, y);
  ctx.lineTo(x + 5, y);
  ctx.moveTo(x, y - 5);
  ctx.lineTo(x, y + 5);
  ctx.stroke();
  ctx.restore();
}

function drawAvatar(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement | null,
  initials: string,
  x: number,
  y: number,
  size: number,
  bg: string,
  fg: string,
  border: string
) {
  ctx.save();
  if (img && img.naturalWidth > 0 && img.naturalHeight > 0) {
    const srcRatio = img.naturalWidth / img.naturalHeight;
    let sx = 0;
    let sy = 0;
    let sw = img.naturalWidth;
    let sh = img.naturalHeight;
    if (srcRatio > 1) {
      sw = img.naturalHeight;
      sx = (img.naturalWidth - sw) / 2;
    } else if (srcRatio < 1) {
      sh = img.naturalWidth;
      sy = (img.naturalHeight - sh) / 2;
    }
    ctx.drawImage(img, sx, sy, sw, sh, x, y, size, size);
  } else {
    ctx.fillStyle = bg;
    ctx.fillRect(x, y, size, size);
    ctx.fillStyle = fg;
    ctx.font = `600 ${Math.round(size * 0.36)}px ${FONT_MONO}`;
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'center';
    ctx.fillText(initials, x + size / 2, y + size / 2 + 1);
  }
  ctx.strokeStyle = border;
  ctx.lineWidth = 1;
  ctx.strokeRect(x + 0.5, y + 0.5, size - 1, size - 1);
  ctx.restore();
}

const PAD_X = 24;
const INNER_W = LOGICAL_W - PAD_X * 2;
const WATERMARK_LINE_Y = LOGICAL_H - 36;

const VIDEO_SLIDES: VideoSlideSpec[] = [
  {
    id: 'cover',
    bg: '#EAEAEA',
    fg: '#1E1E1E',
    accent: '#1A6B78',
    line: 'rgba(30,30,30,0.16)',
    durationMs: 3200,
    draw: (ctx, report, tMs) => {
      const pKicker = progressSpan(tMs, 0, 360);
      const pYear = progressSpan(tMs, 80, 680);
      const pBar = progressSpan(tMs, 240, 560);
      const pUser = progressSpan(tMs, 300, 480);
      const pSub = progressSpan(tMs, 380, 480);
      const pBottom = progressSpan(tMs, 480, 750);

      // Kicker
      ctx.save();
      ctx.globalAlpha = pKicker;
      ctx.fillStyle = '#1A6B78';
      ctx.font = `500 11px ${FONT_MONO}`;
      ctx.textBaseline = 'top';
      ctx.fillText(
        `/ 01 · ${report.isDemo ? 'PREVIEW DEMO' : `${report.sourceLabel.toUpperCase()} EDITION`}`,
        PAD_X,
        78 + (1 - pKicker) * 8
      );
      ctx.restore();

      // Center block
      ctx.save();
      const yearScale = 0.84 + 0.16 * pYear;
      const baseY = 230 + (1 - pYear) * 26;
      ctx.globalAlpha = pYear;
      ctx.translate(PAD_X, baseY);
      ctx.scale(yearScale, yearScale);
      ctx.fillStyle = '#1E1E1E';
      ctx.font = `500 106px ${FONT_SANS}`;
      ctx.textBaseline = 'top';
      ctx.fillText(String(report.year), 0, 0);
      ctx.restore();

      // Expanding underline
      ctx.save();
      ctx.fillStyle = '#1A6B78';
      ctx.fillRect(PAD_X, 344, 84 * pBar, 3);
      ctx.restore();

      let nextY = 362;
      if (!report.isDemo) {
        ctx.save();
        ctx.globalAlpha = pUser;
        ctx.fillStyle = '#1E1E1E';
        ctx.font = `500 34px ${FONT_SANS}`;
        ctx.textBaseline = 'top';
        ctx.fillText(
          truncateText(ctx, `@${report.user.username}`, INNER_W),
          PAD_X,
          nextY + (1 - pUser) * 14
        );
        ctx.restore();
        nextY += 48;
      }

      ctx.save();
      ctx.globalAlpha = pSub;
      ctx.fillStyle = 'rgba(30,30,30,0.68)';
      ctx.font = `400 15.5px ${FONT_SANS}`;
      ctx.textBaseline = 'top';
      ctx.fillText(
        'Your architectural year wall of AI tokens,',
        PAD_X,
        nextY + (1 - pSub) * 10
      );
      ctx.fillText(
        'streaks, API value, and model stack.',
        PAD_X,
        nextY + 22 + (1 - pSub) * 10
      );
      ctx.restore();

      // Footer strip above watermark
      ctx.save();
      ctx.globalAlpha = pBottom;
      ctx.strokeStyle = 'rgba(30,30,30,0.2)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(PAD_X, 548);
      ctx.lineTo(LOGICAL_W - PAD_X, 548);
      ctx.stroke();

      ctx.fillStyle = '#1E1E1E';
      ctx.font = `500 11px ${FONT_MONO}`;
      ctx.textBaseline = 'top';
      ctx.fillText(`${report.firstActiveDate} → ${report.lastActiveDate}`, PAD_X, 560);
      ctx.textAlign = 'right';
      const activeCount = Math.round(report.totals.activeDays * pBottom);
      ctx.fillText(`${formatInt(activeCount)} ACTIVE DAYS`, LOGICAL_W - PAD_X, 560);
      ctx.restore();
    },
  },
  {
    id: 'volume',
    bg: '#F7F9FB',
    fg: '#111827',
    accent: '#00A7C7',
    line: '#DCE4EC',
    durationMs: 4000,
    draw: (ctx, report, tMs) => {
      const pKicker = progressSpan(tMs, 0, 360);
      const pLead = progressSpan(tMs, 60, 380);
      const pNum = progressSpan(tMs, 140, 1150);
      const pScale = progressSpan(tMs, 140, 620);
      const pSub = progressSpan(tMs, 360, 900);
      const pCards = progressSpan(tMs, 480, 780);

      ctx.save();
      ctx.globalAlpha = pKicker;
      ctx.fillStyle = '#5B6572';
      ctx.font = `500 11px ${FONT_MONO}`;
      ctx.textBaseline = 'top';
      ctx.fillText('/ 02 · TOTAL VOLUME', PAD_X, 78 + (1 - pKicker) * 8);
      ctx.restore();

      ctx.save();
      ctx.globalAlpha = pLead;
      ctx.fillStyle = '#5B6572';
      ctx.font = `400 18px ${FONT_SANS}`;
      ctx.textBaseline = 'top';
      ctx.fillText(`In ${report.year}, you processed`, PAD_X, 200 + (1 - pLead) * 10);
      ctx.restore();

      ctx.save();
      const s = 0.74 + 0.26 * pScale;
      ctx.globalAlpha = pScale;
      ctx.translate(PAD_X, 232 + (1 - pScale) * 18);
      ctx.scale(s, s);
      ctx.fillStyle = '#111827';
      ctx.font = `600 94px ${FONT_SANS}`;
      ctx.textBaseline = 'top';
      ctx.fillText(formatTokens(report.totals.totalTokens * pNum), 0, 0);
      ctx.restore();

      ctx.save();
      ctx.globalAlpha = clamp01(pSub * 1.4);
      ctx.fillStyle = '#00A7C7';
      ctx.font = `500 12.5px ${FONT_MONO}`;
      ctx.textBaseline = 'top';
      const novels = formatInt(report.scale.equivalentNovels * pSub);
      const models = formatInt(report.totals.distinctModels * pSub);
      ctx.fillText(`~${novels} NOVELS OF OUTPUT · ${models} MODELS USED`, PAD_X, 342);
      ctx.restore();

      // Bottom 2 cards
      const cardW = (INNER_W - 10) / 2;
      const cards = [
        {
          label: 'DAILY AVERAGE',
          val: formatTokens(report.averages.tokensPerActiveDay * pCards),
          x: PAD_X,
        },
        {
          label: 'ACTIVE DAYS',
          val: formatInt(report.totals.activeDays * pCards),
          x: PAD_X + cardW + 10,
        },
      ];
      for (const card of cards) {
        ctx.save();
        ctx.globalAlpha = pCards;
        const yOff = 496 + (1 - pCards) * 14;
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(card.x, yOff, cardW, 74);
        ctx.strokeStyle = '#DCE4EC';
        ctx.lineWidth = 1;
        ctx.strokeRect(card.x + 0.5, yOff + 0.5, cardW - 1, 73);
        ctx.fillStyle = '#5B6572';
        ctx.font = `500 10px ${FONT_MONO}`;
        ctx.textBaseline = 'top';
        ctx.fillText(card.label, card.x + 12, yOff + 12);
        ctx.fillStyle = '#111827';
        ctx.font = `600 22px ${FONT_SANS}`;
        ctx.fillText(card.val, card.x + 12, yOff + 32);
        ctx.restore();
      }
    },
  },
  {
    id: 'streak',
    bg: '#141618',
    fg: '#EAEAEA',
    accent: '#C4E817',
    line: 'rgba(234,234,234,0.16)',
    durationMs: 4000,
    draw: (ctx, report, tMs) => {
      const pKicker = progressSpan(tMs, 0, 360);
      const pScale = progressSpan(tMs, 100, 620);
      const pNum = progressSpan(tMs, 120, 1100);
      const pSub = progressSpan(tMs, 240, 420);
      const pDates = progressSpan(tMs, 320, 420);
      const pBottom = progressSpan(tMs, 700, 750);

      ctx.save();
      ctx.globalAlpha = pKicker;
      ctx.fillStyle = '#C4E817';
      ctx.font = `500 11px ${FONT_MONO}`;
      ctx.textBaseline = 'top';
      ctx.fillText('/ 03 · CONSISTENCY', PAD_X, 78 + (1 - pKicker) * 8);
      ctx.restore();

      ctx.save();
      const s = 0.7 + 0.3 * pScale;
      ctx.globalAlpha = pScale;
      ctx.translate(PAD_X, 178 + (1 - pScale) * 20);
      ctx.scale(s, s);
      ctx.fillStyle = '#C4E817';
      ctx.font = `600 106px ${FONT_SANS}`;
      ctx.textBaseline = 'top';
      ctx.fillText(formatInt(report.longestStreak.days * pNum), 0, 0);
      ctx.restore();

      ctx.save();
      ctx.globalAlpha = pSub;
      ctx.fillStyle = '#EAEAEA';
      ctx.font = `500 28px ${FONT_SANS}`;
      ctx.textBaseline = 'top';
      ctx.fillText('consecutive active days', PAD_X, 294 + (1 - pSub) * 10);
      ctx.restore();

      ctx.save();
      ctx.globalAlpha = pDates;
      ctx.fillStyle = 'rgba(234,234,234,0.68)';
      ctx.font = `500 12px ${FONT_MONO}`;
      ctx.textBaseline = 'top';
      ctx.fillText(
        `${formatDateShort(report.longestStreak.startDate)} → ${formatDateShort(report.longestStreak.endDate)}`,
        PAD_X,
        336
      );
      ctx.restore();

      // 14 rhythm bars staggered
      const gap = 5;
      const bw = (INNER_W - gap * 13) / 14;
      for (let i = 0; i < 14; i++) {
        const bp = progressSpan(tMs, 380 + i * 42, 320);
        const h = 16 * bp;
        ctx.save();
        ctx.globalAlpha = 0.3 + 0.7 * bp;
        ctx.fillStyle = i >= 11 ? '#C4E817' : 'rgba(234,234,234,0.22)';
        ctx.fillRect(PAD_X + i * (bw + gap), 372 + (16 - h), bw, h);
        ctx.restore();
      }

      ctx.save();
      ctx.globalAlpha = pBottom;
      ctx.strokeStyle = 'rgba(234,234,234,0.16)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(PAD_X, 548);
      ctx.lineTo(LOGICAL_W - PAD_X, 548);
      ctx.stroke();

      ctx.fillStyle = '#EAEAEA';
      ctx.font = `500 11.5px ${FONT_MONO}`;
      ctx.textBaseline = 'top';
      ctx.fillText('7+ DAY STREAKS', PAD_X, 560);
      ctx.fillStyle = '#C4E817';
      ctx.textAlign = 'right';
      ctx.fillText(`${formatInt(report.streaksOverWeek * pBottom)}×`, LOGICAL_W - PAD_X, 560);
      ctx.restore();
    },
  },
  {
    id: 'rhythm',
    bg: '#EAEAEA',
    fg: '#1E1E1E',
    accent: '#1A6B78',
    line: 'rgba(30,30,30,0.16)',
    durationMs: 4400,
    draw: (ctx, report, tMs) => {
      const pKicker = progressSpan(tMs, 0, 360);
      const pSub = progressSpan(tMs, 80, 400);
      const pBox = progressSpan(tMs, 140, 360);
      const pBottom = progressSpan(tMs, 900, 750);

      const peakIdx = (report.peakMonth || 1) - 1;
      const maxMonth = Math.max(1, ...report.months.map((m) => m.tokens));
      const maxWk = Math.max(1, ...report.weekdays.map((w) => w.share));

      ctx.save();
      ctx.globalAlpha = pKicker;
      ctx.fillStyle = '#1A6B78';
      ctx.font = `500 11px ${FONT_MONO}`;
      ctx.textBaseline = 'top';
      ctx.fillText('/ 04 · MONTHLY & WEEKLY CADENCE', PAD_X, 78 + (1 - pKicker) * 8);
      ctx.restore();

      ctx.save();
      ctx.globalAlpha = pSub;
      ctx.fillStyle = 'rgba(30,30,30,0.68)';
      ctx.font = `400 15px ${FONT_SANS}`;
      ctx.textBaseline = 'top';
      ctx.fillText(
        `Peak month ${MONTH_NAMES[peakIdx]} · Peak weekday ${WEEKDAY_NAMES[report.busiestWeekday]}s`,
        PAD_X,
        132
      );
      ctx.restore();

      // Monthly bar chart container
      ctx.save();
      ctx.globalAlpha = pBox;
      const chartX = PAD_X;
      const chartY = 168;
      const chartW = INNER_W;
      const chartH = 112;
      ctx.fillStyle = '#F4F4F4';
      ctx.fillRect(chartX, chartY, chartW, chartH);
      ctx.strokeStyle = 'rgba(30,30,30,0.16)';
      ctx.strokeRect(chartX + 0.5, chartY + 0.5, chartW - 1, chartH - 1);

      const mGap = 5;
      const mColW = (chartW - 20 - mGap * 11) / 12;
      const barBaseY = chartY + chartH - 22;
      report.months.forEach((m, idx) => {
        const bp = progressSpan(tMs, 180 + idx * 40, 580);
        const targetH = m.tokens > 0 ? Math.max(4, (m.tokens / maxMonth) * 72) : 3;
        const bh = targetH * bp;
        const bx = chartX + 10 + idx * (mColW + mGap);
        ctx.fillStyle = m.month === report.peakMonth ? '#1A6B78' : 'rgba(30,30,30,0.32)';
        ctx.fillRect(bx, barBaseY - bh, mColW, bh);
        ctx.fillStyle = '#1E1E1E';
        ctx.font = `500 8.5px ${FONT_MONO}`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'top';
        ctx.fillText(MONTH_SHORT[m.month - 1][0], bx + mColW / 2, barBaseY + 6);
      });
      ctx.restore();

      // Weekday horizontal bars
      const trackX = PAD_X + 34;
      const trackW = INNER_W - 34 - 44;
      report.weekdays.forEach((w, idx) => {
        const wp = progressSpan(tMs, 560 + idx * 50, 580);
        const ry = 304 + idx * 24;
        ctx.save();
        ctx.fillStyle = '#1E1E1E';
        ctx.font = `500 10.5px ${FONT_MONO}`;
        ctx.textBaseline = 'middle';
        ctx.fillText(WEEKDAY_SHORT[w.weekday], PAD_X, ry + 4);

        ctx.fillStyle = 'rgba(30,30,30,0.1)';
        ctx.fillRect(trackX, ry, trackW, 8);
        ctx.fillStyle = w.weekday === report.busiestWeekday ? '#1A6B78' : 'rgba(30,30,30,0.45)';
        ctx.fillRect(trackX, ry, trackW * (w.share / maxWk) * wp, 8);

        ctx.fillStyle = '#1E1E1E';
        ctx.textAlign = 'right';
        ctx.fillText(`${(w.share * wp).toFixed(0)}%`, LOGICAL_W - PAD_X, ry + 4);
        ctx.restore();
      });

      // Bottom record day strip
      ctx.save();
      ctx.globalAlpha = pBottom;
      const ry = 536 + (1 - pBottom) * 10;
      ctx.fillStyle = '#1E1E1E';
      ctx.fillRect(PAD_X, ry, INNER_W, 34);
      ctx.fillStyle = '#F4F4F4';
      ctx.font = `500 11px ${FONT_MONO}`;
      ctx.textBaseline = 'middle';
      ctx.fillText(`RECORD DAY: ${report.busiestDay.date}`, PAD_X + 12, ry + 17);
      ctx.fillStyle = '#C4E817';
      ctx.textAlign = 'right';
      ctx.fillText(formatTokens(report.busiestDay.tokens * pBottom), LOGICAL_W - PAD_X - 12, ry + 17);
      ctx.restore();
    },
  },
  {
    id: 'cost',
    bg: '#1A6B78',
    fg: '#F4F4F4',
    accent: '#C4E817',
    line: 'rgba(244,244,244,0.22)',
    durationMs: 4200,
    draw: (ctx, report, tMs) => {
      const pKicker = progressSpan(tMs, 0, 360);
      const pLead = progressSpan(tMs, 80, 400);
      const pScale = progressSpan(tMs, 140, 620);
      const pNum = progressSpan(tMs, 160, 1200);
      const pMetrics = progressSpan(tMs, 360, 950);
      const pBottom = progressSpan(tMs, 660, 850);

      const activeMonths = Math.max(
        1,
        report.months.filter((m) => m.tokens > 0 || m.cost > 0).length
      );
      const costPerActiveMonth = report.totals.totalCost / activeMonths;
      const topByCost = [...report.models]
        .filter((m) => m.cost > 0)
        .sort((a, b) => b.cost - a.cost)
        .slice(0, 4);
      const costDenom = Math.max(
        1e-6,
        report.totals.totalCost || topByCost.reduce((sum, m) => sum + m.cost, 0)
      );
      const segmentColors = [
        '#C4E817',
        'rgba(244,244,244,0.85)',
        'rgba(244,244,244,0.52)',
        'rgba(244,244,244,0.28)',
      ];

      ctx.save();
      ctx.globalAlpha = pKicker;
      ctx.fillStyle = '#C4E817';
      ctx.font = `500 11px ${FONT_MONO}`;
      ctx.textBaseline = 'top';
      ctx.fillText('/ 05 · API EQUIVALENT SPEND', PAD_X, 78 + (1 - pKicker) * 8);
      ctx.restore();

      ctx.save();
      ctx.globalAlpha = pLead * 0.86;
      ctx.fillStyle = '#F4F4F4';
      ctx.font = `400 16px ${FONT_SANS}`;
      ctx.textBaseline = 'top';
      ctx.fillText(
        `At standard API pricing, your ${report.year} tokens equal`,
        PAD_X,
        214 + (1 - pLead) * 10
      );
      ctx.restore();

      ctx.save();
      const s = 0.74 + 0.26 * pScale;
      ctx.globalAlpha = pScale;
      ctx.translate(PAD_X, 244 + (1 - pScale) * 18);
      ctx.scale(s, s);
      ctx.fillStyle = '#C4E817';
      ctx.font = `600 84px ${FONT_SANS}`;
      ctx.textBaseline = 'top';
      ctx.fillText(formatCostFull(report.totals.totalCost * pNum), 0, 0);
      ctx.restore();

      // Stacked proportional spend bar
      const barY = 346;
      ctx.save();
      ctx.fillStyle = 'rgba(244,244,244,0.18)';
      ctx.fillRect(PAD_X, barY, INNER_W, 10);
      if (topByCost.length > 0) {
        let curX = PAD_X;
        topByCost.forEach((m, idx) => {
          const sp = progressSpan(tMs, 340 + idx * 75, 650);
          const segW = Math.max(8, (m.cost / costDenom) * INNER_W);
          ctx.fillStyle = segmentColors[idx] ?? 'rgba(244,244,244,0.28)';
          ctx.fillRect(curX, barY, segW * sp, 10);
          curX += segW + 2;
        });
      } else {
        const sp = progressSpan(tMs, 340, 850);
        ctx.fillStyle = '#C4E817';
        ctx.fillRect(PAD_X, barY, INNER_W * sp, 10);
      }
      ctx.restore();

      ctx.save();
      ctx.globalAlpha = pMetrics;
      ctx.fillStyle = '#F4F4F4';
      ctx.font = `500 12.5px ${FONT_MONO}`;
      ctx.textBaseline = 'top';
      const dCost = formatCostFull(report.averages.costPerActiveDay * pMetrics);
      const mCost = formatCostFull(costPerActiveMonth * pMetrics);
      ctx.fillText(`${dCost} / ACTIVE DAY · ${mCost} / ACTIVE MONTH`, PAD_X, 368);
      ctx.restore();

      ctx.save();
      ctx.globalAlpha = pBottom;
      ctx.strokeStyle = 'rgba(244,244,244,0.25)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(PAD_X, 548);
      ctx.lineTo(LOGICAL_W - PAD_X, 548);
      ctx.stroke();

      ctx.fillStyle = '#F4F4F4';
      ctx.font = `500 11.5px ${FONT_MONO}`;
      ctx.textBaseline = 'top';
      if (report.busiestDay.cost > 0) {
        ctx.fillText(`PEAK DAY (${formatDateShort(report.busiestDay.date)})`, PAD_X, 560);
        ctx.fillStyle = '#C4E817';
        ctx.textAlign = 'right';
        ctx.fillText(formatCostFull(report.busiestDay.cost * pBottom), LOGICAL_W - PAD_X, 560);
      } else {
        ctx.fillText('TOTAL VOLUME', PAD_X, 560);
        ctx.fillStyle = '#C4E817';
        ctx.textAlign = 'right';
        ctx.fillText(formatTokens(report.totals.totalTokens * pBottom), LOGICAL_W - PAD_X, 560);
      }
      ctx.restore();
    },
  },
  {
    id: 'stack',
    bg: '#EAEAEA',
    fg: '#1E1E1E',
    accent: '#1A6B78',
    line: 'rgba(30,30,30,0.16)',
    durationMs: 4800,
    draw: (ctx, report, tMs, avatarImg) => {
      const pKicker = progressSpan(tMs, 0, 360);
      const pHead = progressSpan(tMs, 100, 480);
      const pCta = progressSpan(tMs, 820, 460);

      ctx.save();
      ctx.globalAlpha = pKicker;
      ctx.fillStyle = '#1A6B78';
      ctx.font = `500 11px ${FONT_MONO}`;
      ctx.textBaseline = 'top';
      ctx.fillText('/ 06 · STACK & ARCHETYPE', PAD_X, 78 + (1 - pKicker) * 8);
      ctx.restore();

      // Avatar & Persona header
      ctx.save();
      ctx.globalAlpha = pHead;
      let titleX = PAD_X;
      if (!report.isDemo) {
        drawAvatar(
          ctx,
          avatarImg,
          report.user.username.slice(0, 2).toUpperCase(),
          PAD_X,
          106,
          36,
          '#1E1E1E',
          '#EAEAEA',
          'rgba(30,30,30,0.28)'
        );
        titleX = PAD_X + 46;
      }
      ctx.fillStyle = '#1E1E1E';
      ctx.font = `600 19px ${FONT_SANS}`;
      ctx.textBaseline = 'top';
      ctx.fillText(
        truncateText(ctx, report.persona.title, LOGICAL_W - PAD_X - titleX),
        titleX,
        106
      );
      ctx.fillStyle = 'rgba(30,30,30,0.65)';
      ctx.font = `500 10.5px ${FONT_MONO}`;
      const subText = report.modelShift
        ? `${formatShortModel(report.modelShift.fromModel)} → ${formatShortModel(report.modelShift.toModel)}`
        : `${report.totals.distinctModels} models · ${report.totals.distinctClients} clients`;
      ctx.fillText(truncateText(ctx, subText, LOGICAL_W - PAD_X - titleX), titleX, 130);
      ctx.restore();

      // Top 10 models waterfall
      const top10 = report.models.slice(0, 10);
      const maxS = top10[0]?.share || 1;
      top10.forEach((m, idx) => {
        const rp = progressSpan(tMs, 200 + idx * 55, 420);
        const bp = progressSpan(tMs, 240 + idx * 55, 620);
        const rowY = 160 + idx * 35 + (1 - rp) * 6;
        ctx.save();
        ctx.globalAlpha = rp;

        ctx.fillStyle = '#1E1E1E';
        ctx.font = `500 10.5px ${FONT_MONO}`;
        ctx.textBaseline = 'top';

        const metricStr = `${formatTokens(m.tokens * bp)} (${m.share.toFixed(1)}%)`;
        const metricW = ctx.measureText(metricStr).width;
        const label = truncateText(ctx, `${idx + 1}. ${formatShortModel(m.model)}`, INNER_W - metricW - 12);
        ctx.fillText(label, PAD_X, rowY);
        ctx.textAlign = 'right';
        ctx.fillText(metricStr, LOGICAL_W - PAD_X, rowY);

        // Bar
        const barY = rowY + 15;
        ctx.fillStyle = 'rgba(30,30,30,0.1)';
        ctx.fillRect(PAD_X, barY, INNER_W, 5);
        ctx.fillStyle = idx === 0 ? '#1A6B78' : '#1E1E1E';
        ctx.fillRect(PAD_X, barY, INNER_W * (m.share / maxS) * bp, 5);
        ctx.restore();
      });

      // Bottom CTA Banner
      ctx.save();
      ctx.globalAlpha = pCta;
      const ctaY = 532 + (1 - pCta) * 10;
      ctx.fillStyle = '#C4E817';
      ctx.fillRect(PAD_X, ctaY, INNER_W, 34);
      ctx.fillStyle = '#1E1E1E';
      ctx.font = `600 11px ${FONT_MONO}`;
      ctx.textBaseline = 'middle';
      ctx.fillText('READY FOR YOUR YEAR WALL', PAD_X + 12, ctaY + 17);
      const arrowPulse = tMs > 1200 ? Math.sin(((tMs - 1200) / 1400) * Math.PI * 2) * 3 : 0;
      ctx.textAlign = 'right';
      ctx.fillText('OPEN WALL →', LOGICAL_W - PAD_X - 12 + arrowPulse, ctaY + 17);
      ctx.restore();
    },
  },
];

function drawFrameShell(
  ctx: CanvasRenderingContext2D,
  report: YearWallReport,
  slideIdx: number,
  slidePct: number,
  slide: VideoSlideSpec,
  tMs: number,
  avatarImg: HTMLImageElement | null
) {
  ctx.save();
  ctx.scale(EXPORT_SCALE, EXPORT_SCALE);

  // Slide background
  ctx.fillStyle = slide.bg;
  ctx.fillRect(0, 0, LOGICAL_W, LOGICAL_H);

  // Subtle architectural drafting grid (28x28)
  ctx.save();
  ctx.strokeStyle = slide.line;
  ctx.globalAlpha = 0.22;
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let gx = 28; gx < LOGICAL_W; gx += 28) {
    ctx.moveTo(gx + 0.5, 0);
    ctx.lineTo(gx + 0.5, LOGICAL_H);
  }
  for (let gy = 28; gy < LOGICAL_H; gy += 28) {
    ctx.moveTo(0, gy + 0.5);
    ctx.lineTo(LOGICAL_W, gy + 0.5);
  }
  ctx.stroke();
  ctx.restore();

  // Frame border
  ctx.strokeStyle = slide.line;
  ctx.lineWidth = 1;
  ctx.strokeRect(0.5, 0.5, LOGICAL_W - 1, LOGICAL_H - 1);

  // Corner crosshairs
  drawCrosshair(ctx, 10, 10, slide.accent);
  drawCrosshair(ctx, LOGICAL_W - 10, 10, slide.accent);
  drawCrosshair(ctx, 10, LOGICAL_H - 10, slide.accent);
  drawCrosshair(ctx, LOGICAL_W - 10, LOGICAL_H - 10, slide.accent);

  // Top progress segments
  const segGap = 4;
  const segW = (INNER_W - segGap * (VIDEO_SLIDES.length - 1)) / VIDEO_SLIDES.length;
  for (let i = 0; i < VIDEO_SLIDES.length; i++) {
    const sx = PAD_X + i * (segW + segGap);
    ctx.fillStyle = slide.line;
    ctx.fillRect(sx, 22, segW, 3);
    const fillPct = i < slideIdx ? 1 : i === slideIdx ? slidePct : 0;
    if (fillPct > 0) {
      ctx.fillStyle = slide.accent;
      ctx.fillRect(sx, 22, segW * fillPct, 3);
    }
  }

  // Top status row
  ctx.save();
  ctx.fillStyle = slide.fg;
  ctx.globalAlpha = 0.78;
  ctx.font = `500 11px ${FONT_MONO}`;
  ctx.textBaseline = 'top';
  ctx.fillText(`${slideIdx + 1} / ${VIDEO_SLIDES.length}`, PAD_X, 36);
  ctx.textAlign = 'right';
  ctx.fillText(`${report.year} WRAPPED`, LOGICAL_W - PAD_X, 36);
  ctx.restore();

  // Slide body
  slide.draw(ctx, report, tMs, avatarImg);

  // Persistent watermark footer
  ctx.save();
  ctx.strokeStyle = slide.line;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(PAD_X, WATERMARK_LINE_Y);
  ctx.lineTo(LOGICAL_W - PAD_X, WATERMARK_LINE_Y);
  ctx.stroke();

  ctx.fillStyle = slide.fg;
  ctx.globalAlpha = 0.72;
  ctx.font = `500 10.5px ${FONT_MONO}`;
  ctx.textBaseline = 'top';
  ctx.fillText('curated by token-wrapped.com', PAD_X, WATERMARK_LINE_Y + 10);
  ctx.textAlign = 'right';
  ctx.fillText(
    truncateText(
      ctx,
      report.isDemo ? `${report.year} PREVIEW` : `@${report.user.username} · ${report.year}`,
      210
    ),
    LOGICAL_W - PAD_X,
    WATERMARK_LINE_Y + 10
  );
  ctx.restore();

  ctx.restore();
}

async function loadAvatarImage(report: YearWallReport): Promise<HTMLImageElement | null> {
  if (report.isDemo) return null;
  const src = resolveSafeAvatarSrc(report.user.avatarUrl, report.source, report.user.username);
  if (!src) return null;
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    const timer = setTimeout(() => resolve(null), 2500);
    img.onload = () => {
      clearTimeout(timer);
      resolve(img);
    };
    img.onerror = () => {
      clearTimeout(timer);
      resolve(null);
    };
    img.src = src;
  });
}

async function pickSupportedVideoEncoderConfig(): Promise<VideoEncoderConfig | null> {
  if (typeof VideoEncoder === 'undefined' || typeof VideoFrame === 'undefined') {
    return null;
  }
  const codecs = ['avc1.640028', 'avc1.4d0028', 'avc1.42001f'];
  const accels: HardwareAcceleration[] = ['prefer-hardware', 'no-preference'];

  for (const codec of codecs) {
    for (const hardwareAcceleration of accels) {
      const cfg: VideoEncoderConfig = {
        codec,
        width: STORY_VIDEO_W,
        height: STORY_VIDEO_H,
        bitrate: 3_500_000,
        framerate: FPS,
        hardwareAcceleration,
      };
      try {
        const res = await VideoEncoder.isConfigSupported(cfg);
        if (res.supported) return res.config ?? cfg;
      } catch {
        // Continue trying fallback codec profiles
      }
    }
  }
  return null;
}

async function encodeWithWebCodecs(
  canvas: HTMLCanvasElement,
  ctx: CanvasRenderingContext2D,
  report: YearWallReport,
  avatarImg: HTMLImageElement | null,
  config: VideoEncoderConfig,
  onProgress?: (pct: number) => void
): Promise<Blob> {
  const target = new ArrayBufferTarget();
  const muxer = new Muxer({
    target,
    video: {
      codec: 'avc',
      width: STORY_VIDEO_W,
      height: STORY_VIDEO_H,
    },
    fastStart: 'in-memory',
    firstTimestampBehavior: 'offset',
  });

  let fatalErr: Error | null = null;
  const encoder = new VideoEncoder({
    output: (chunk, meta) => {
      muxer.addVideoChunk(chunk, meta);
    },
    error: (err) => {
      fatalErr = err instanceof Error ? err : new Error(String(err));
    },
  });
  encoder.configure(config);

  const totalDurationMs = VIDEO_SLIDES.reduce((sum, s) => sum + s.durationMs, 0);
  const totalFrames = Math.ceil((totalDurationMs / 1000) * FPS);
  const frameDurationUs = Math.round(1_000_000 / FPS);

  for (let frameIdx = 0; frameIdx < totalFrames; frameIdx++) {
    if (fatalErr) throw fatalErr;
    const globalMs = (frameIdx / FPS) * 1000;

    let accMs = 0;
    let slideIdx = VIDEO_SLIDES.length - 1;
    let localMs = 0;
    for (let i = 0; i < VIDEO_SLIDES.length; i++) {
      const dur = VIDEO_SLIDES[i].durationMs;
      if (globalMs < accMs + dur || i === VIDEO_SLIDES.length - 1) {
        slideIdx = i;
        localMs = Math.min(dur, Math.max(0, globalMs - accMs));
        break;
      }
      accMs += dur;
    }

    const slide = VIDEO_SLIDES[slideIdx];
    drawFrameShell(ctx, report, slideIdx, clamp01(localMs / slide.durationMs), slide, localMs, avatarImg);

    while (encoder.encodeQueueSize > 8) {
      await new Promise((r) => setTimeout(r, 6));
      if (fatalErr) throw fatalErr;
    }

    const vf = new VideoFrame(canvas, {
      timestamp: Math.round(frameIdx * frameDurationUs),
      duration: frameDurationUs,
    });
    try {
      encoder.encode(vf, { keyFrame: frameIdx % 60 === 0 });
    } finally {
      vf.close();
    }

    if (frameIdx % 10 === 0) {
      onProgress?.(clamp01((frameIdx + 1) / totalFrames));
      await new Promise((r) => setTimeout(r, 0));
    }
  }

  await encoder.flush();
  if (fatalErr) throw fatalErr;
  encoder.close();
  muxer.finalize();
  onProgress?.(1);

  return new Blob([target.buffer], { type: 'video/mp4' });
}

async function encodeWithMediaRecorder(
  canvas: HTMLCanvasElement,
  ctx: CanvasRenderingContext2D,
  report: YearWallReport,
  avatarImg: HTMLImageElement | null,
  onProgress?: (pct: number) => void
): Promise<{ blob: Blob; ext: 'mp4' | 'webm' }> {
  if (typeof MediaRecorder === 'undefined' || typeof canvas.captureStream !== 'function') {
    throw new Error('Video export requires WebCodecs or MediaRecorder in a modern desktop/mobile browser.');
  }

  const candidates = [
    { mime: 'video/mp4;codecs=avc1.42E01E', ext: 'mp4' as const },
    { mime: 'video/mp4', ext: 'mp4' as const },
    { mime: 'video/webm;codecs=vp9', ext: 'webm' as const },
    { mime: 'video/webm', ext: 'webm' as const },
  ];
  const picked = candidates.find((c) => MediaRecorder.isTypeSupported(c.mime)) ?? {
    mime: '',
    ext: 'webm' as const,
  };

  const stream = canvas.captureStream(FPS);
  const recorder = picked.mime
    ? new MediaRecorder(stream, { mimeType: picked.mime, videoBitsPerSecond: 3_500_000 })
    : new MediaRecorder(stream);

  const chunks: Blob[] = [];
  recorder.ondataavailable = (ev) => {
    if (ev.data && ev.data.size > 0) chunks.push(ev.data);
  };

  const donePromise = new Promise<Blob>((resolve, reject) => {
    recorder.onstop = () => resolve(new Blob(chunks, { type: picked.mime || 'video/webm' }));
    recorder.onerror = () => reject(new Error('MediaRecorder encoding failed'));
  });

  const totalDurationMs = VIDEO_SLIDES.reduce((sum, s) => sum + s.durationMs, 0);
  recorder.start(250);
  const startedAt = performance.now();

  await new Promise<void>((resolve) => {
    const tick = (now: number) => {
      const elapsed = Math.min(totalDurationMs, now - startedAt);
      let accMs = 0;
      let slideIdx = VIDEO_SLIDES.length - 1;
      let localMs = 0;
      for (let i = 0; i < VIDEO_SLIDES.length; i++) {
        const dur = VIDEO_SLIDES[i].durationMs;
        if (elapsed < accMs + dur || i === VIDEO_SLIDES.length - 1) {
          slideIdx = i;
          localMs = Math.min(dur, Math.max(0, elapsed - accMs));
          break;
        }
        accMs += dur;
      }
      const slide = VIDEO_SLIDES[slideIdx];
      drawFrameShell(ctx, report, slideIdx, clamp01(localMs / slide.durationMs), slide, localMs, avatarImg);
      onProgress?.(clamp01(elapsed / totalDurationMs));

      if (elapsed >= totalDurationMs) {
        resolve();
        return;
      }
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });

  recorder.stop();
  const blob = await donePromise;
  return { blob, ext: picked.ext };
}

export async function exportStoryVideo(
  report: YearWallReport,
  onProgress?: (pct: number) => void
): Promise<{
  blob: Blob;
  ext: 'mp4' | 'webm';
  width: number;
  height: number;
  durationSec: number;
}> {
  await document.fonts.ready;
  const avatarImg = await loadAvatarImage(report);

  const canvas = document.createElement('canvas');
  canvas.width = STORY_VIDEO_W;
  canvas.height = STORY_VIDEO_H;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('2D canvas context unavailable');
  }

  const totalDurationSec = VIDEO_SLIDES.reduce((s, x) => s + x.durationMs, 0) / 1000;
  const encoderConfig = await pickSupportedVideoEncoderConfig();

  if (encoderConfig) {
    try {
      const blob = await encodeWithWebCodecs(canvas, ctx, report, avatarImg, encoderConfig, onProgress);
      return {
        blob,
        ext: 'mp4',
        width: STORY_VIDEO_W,
        height: STORY_VIDEO_H,
        durationSec: totalDurationSec,
      };
    } catch {
      // Fall back to MediaRecorder if hardware/software WebCodecs encoding fails
    }
  }

  const fallback = await encodeWithMediaRecorder(canvas, ctx, report, avatarImg, onProgress);
  return {
    blob: fallback.blob,
    ext: fallback.ext,
    width: STORY_VIDEO_W,
    height: STORY_VIDEO_H,
    durationSec: totalDurationSec,
  };
}
