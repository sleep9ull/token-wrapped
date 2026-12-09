import { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Download } from 'lucide-react';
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
import { ArchitecturalAvatar, FrameCrosshairs } from './PlusMarks';

interface StoryPlayerProps {
  report: YearWallReport;
  onFinish: () => void;
}

const EASE_OUT: [number, number, number, number] = [0.16, 1, 0.3, 1];

const SLIDE_VARIANTS = {
  enter: (dir: number) => ({ opacity: 0, x: dir * 24 }),
  center: { opacity: 1, x: 0 },
  exit: (dir: number) => ({ opacity: 0, x: dir * -18 }),
};

function CountUp({
  value,
  format,
  durationMs = 1100,
  delayMs = 0,
}: {
  value: number;
  format: (n: number) => string;
  durationMs?: number;
  delayMs?: number;
}) {
  const [display, setDisplay] = useState(() => format(0));
  const formatRef = useRef(format);
  formatRef.current = format;

  useEffect(() => {
    if (!Number.isFinite(value) || value <= 0) {
      setDisplay(formatRef.current(value));
      return;
    }
    let raf = 0;
    const startAt = performance.now() + delayMs;
    const tick = (now: number) => {
      if (now < startAt) {
        setDisplay(formatRef.current(0));
        raf = requestAnimationFrame(tick);
        return;
      }
      const raw = Math.min(1, (now - startAt) / durationMs);
      const eased = 1 - Math.pow(1 - raw, 3.2);
      setDisplay(formatRef.current(value * eased));
      if (raw < 1) {
        raf = requestAnimationFrame(tick);
      } else {
        setDisplay(formatRef.current(value));
      }
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value, durationMs, delayMs]);

  return <span style={{ fontVariantNumeric: 'tabular-nums' }}>{display}</span>;
}

interface SlideSpec {
  id: string;
  bg: string;
  fg: string;
  accent: string;
  line: string;
  durationMs: number;
  render: (report: YearWallReport) => React.ReactNode;
}

const SLIDES: SlideSpec[] = [
  {
    id: 'cover',
    bg: '#EAEAEA',
    fg: '#1E1E1E',
    accent: '#1A6B78',
    line: 'rgba(30,30,30,0.16)',
    durationMs: 4600,
    render: (report) => (
      <div style={{ height: '100%', display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, ease: EASE_OUT }}
          style={{ fontFamily: FONT_MONO, fontSize: 11, letterSpacing: '0.12em', color: '#1A6B78' }}
        >
          / 01 · {report.isDemo ? 'PREVIEW DEMO' : `${report.sourceLabel.toUpperCase()} EDITION`}
        </motion.div>

        <div>
          <motion.div
            initial={{ opacity: 0, scale: 0.84, y: 30 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            transition={{ duration: 0.72, delay: 0.1, ease: EASE_OUT }}
            style={{
              fontFamily: FONT_SANS,
              fontSize: 'clamp(4.5rem, 11vw, 7rem)',
              fontWeight: 500,
              letterSpacing: '-0.05em',
              lineHeight: 0.95,
              transformOrigin: 'left center',
            }}
          >
            {report.year}
          </motion.div>

          <motion.div
            initial={{ scaleX: 0 }}
            animate={{ scaleX: 1 }}
            transition={{ duration: 0.65, delay: 0.28, ease: EASE_OUT }}
            style={{
              width: 84,
              height: 3,
              background: '#1A6B78',
              marginTop: 12,
              transformOrigin: 'left',
            }}
          />

          {!report.isDemo && (
            <motion.div
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.34, ease: EASE_OUT }}
              style={{
                fontFamily: FONT_SANS,
                fontSize: 'clamp(1.6rem, 4vw, 2.4rem)',
                fontWeight: 500,
                letterSpacing: '-0.03em',
                marginTop: 14,
              }}
            >
              @{report.user.username}
            </motion.div>
          )}

          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.44, ease: EASE_OUT }}
            style={{ fontSize: 16, color: 'rgba(30,30,30,0.68)', marginTop: 10 }}
          >
            Your architectural year wall of AI tokens, streaks, API value, and model stack.
          </motion.div>
        </div>

        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, delay: 0.56, ease: EASE_OUT }}
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            gap: 6,
            justifyContent: 'space-between',
            borderTop: '1px solid rgba(30,30,30,0.2)',
            paddingTop: 12,
            fontFamily: FONT_MONO,
            fontSize: 11,
          }}
        >
          <span>{report.firstActiveDate} → {report.lastActiveDate}</span>
          <span>
            <CountUp value={report.totals.activeDays} format={formatInt} durationMs={900} delayMs={520} /> ACTIVE DAYS
          </span>
        </motion.div>
      </div>
    ),
  },
  {
    id: 'volume',
    bg: '#F7F9FB',
    fg: '#111827',
    accent: '#00A7C7',
    line: '#DCE4EC',
    durationMs: 5800,
    render: (report) => (
      <div style={{ height: '100%', display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, ease: EASE_OUT }}
          style={{ fontFamily: FONT_MONO, fontSize: 11, letterSpacing: '0.12em', color: '#5B6572' }}
        >
          / 02 · TOTAL VOLUME
        </motion.div>

        <div>
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, delay: 0.08, ease: EASE_OUT }}
            style={{ fontSize: 18, color: '#5B6572' }}
          >
            In {report.year}, you processed
          </motion.div>

          <motion.div
            initial={{ opacity: 0, scale: 0.72, y: 22 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            transition={{ duration: 0.7, delay: 0.16, ease: EASE_OUT }}
            style={{
              fontFamily: FONT_SANS,
              fontSize: 'clamp(4rem, 10vw, 6.2rem)',
              fontWeight: 600,
              letterSpacing: '-0.05em',
              lineHeight: 0.95,
              color: '#111827',
              marginTop: 8,
              transformOrigin: 'left center',
              whiteSpace: 'nowrap',
              fontVariantNumeric: 'tabular-nums',
            }}
          >
            <CountUp value={report.totals.totalTokens} format={formatTokens} durationMs={1350} delayMs={160} />
          </motion.div>

          <motion.div
            className="tw-story-inline-meta"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, delay: 0.42, ease: EASE_OUT }}
            style={{ fontFamily: FONT_MONO, fontSize: 13, color: '#00A7C7', marginTop: 10 }}
          >
            <span className="tw-story-inline-item">
              ~<CountUp value={report.scale.equivalentNovels} format={formatInt} durationMs={1200} delayMs={420} /> NOVELS OF OUTPUT
            </span>
            <span className="tw-story-inline-sep" aria-hidden="true">·</span>
            <span className="tw-story-inline-item">
              <CountUp value={report.totals.distinctModels} format={formatInt} durationMs={900} delayMs={460} /> MODELS USED
            </span>
          </motion.div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
          <motion.div
            initial={{ opacity: 0, y: 18, scale: 0.94 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ duration: 0.48, delay: 0.56, ease: EASE_OUT }}
            style={{ padding: 12, border: '1px solid #DCE4EC', background: '#FFFFFF' }}
          >
            <div style={{ fontFamily: FONT_MONO, fontSize: 10, color: '#5B6572' }}>DAILY AVERAGE</div>
            <div style={{ fontSize: 22, fontWeight: 600, marginTop: 4 }}>
              <CountUp value={report.averages.tokensPerActiveDay} format={formatTokens} durationMs={950} delayMs={620} />
            </div>
          </motion.div>
          <motion.div
            initial={{ opacity: 0, y: 18, scale: 0.94 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ duration: 0.48, delay: 0.68, ease: EASE_OUT }}
            style={{ padding: 12, border: '1px solid #DCE4EC', background: '#FFFFFF' }}
          >
            <div style={{ fontFamily: FONT_MONO, fontSize: 10, color: '#5B6572' }}>ACTIVE DAYS</div>
            <div style={{ fontSize: 22, fontWeight: 600, marginTop: 4 }}>
              <CountUp value={report.totals.activeDays} format={formatInt} durationMs={950} delayMs={720} />
            </div>
          </motion.div>
        </div>
      </div>
    ),
  },
  {
    id: 'streak',
    bg: '#141618',
    fg: '#EAEAEA',
    accent: '#C4E817',
    line: 'rgba(234,234,234,0.16)',
    durationMs: 5800,
    render: (report) => (
      <div style={{ height: '100%', display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, ease: EASE_OUT }}
          style={{ fontFamily: FONT_MONO, fontSize: 11, letterSpacing: '0.12em', color: '#C4E817' }}
        >
          / 03 · CONSISTENCY
        </motion.div>

        <div>
          <motion.div
            initial={{ opacity: 0, scale: 0.68, y: 24 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            transition={{ duration: 0.7, delay: 0.12, ease: EASE_OUT }}
            style={{
              fontFamily: FONT_SANS,
              fontSize: 'clamp(4.5rem, 11vw, 7rem)',
              fontWeight: 600,
              letterSpacing: '-0.05em',
              lineHeight: 0.92,
              color: '#C4E817',
              transformOrigin: 'left center',
            }}
          >
            <CountUp value={report.longestStreak.days} format={formatInt} durationMs={1250} delayMs={140} />
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, delay: 0.28, ease: EASE_OUT }}
            style={{ fontSize: 28, fontWeight: 500, letterSpacing: '-0.025em', marginTop: 8 }}
          >
            consecutive active days
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, delay: 0.36, ease: EASE_OUT }}
            style={{ fontFamily: FONT_MONO, fontSize: 12, color: 'rgba(234,234,234,0.68)', marginTop: 10 }}
          >
            {formatDateShort(report.longestStreak.startDate)} → {formatDateShort(report.longestStreak.endDate)}
          </motion.div>

          <div style={{ display: 'flex', gap: 5, marginTop: 22 }}>
            {Array.from({ length: 14 }, (_, i) => (
              <motion.div
                key={i}
                initial={{ scaleY: 0, opacity: 0.3 }}
                animate={{ scaleY: 1, opacity: 1 }}
                transition={{ duration: 0.35, delay: 0.42 + i * 0.045, ease: EASE_OUT }}
                style={{
                  flex: 1,
                  height: 16,
                  transformOrigin: 'bottom',
                  background: i >= 11 ? '#C4E817' : 'rgba(234,234,234,0.22)',
                }}
              />
            ))}
          </div>
        </div>

        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, delay: 0.78, ease: EASE_OUT }}
          style={{
            borderTop: '1px solid rgba(234,234,234,0.16)',
            paddingTop: 12,
            fontFamily: FONT_MONO,
            fontSize: 11.5,
            display: 'flex',
            justifyContent: 'space-between',
          }}
        >
          <span>7+ DAY STREAKS</span>
          <span style={{ color: '#C4E817' }}>
            <CountUp value={report.streaksOverWeek} format={formatInt} durationMs={850} delayMs={800} />×
          </span>
        </motion.div>
      </div>
    ),
  },
  {
    id: 'rhythm',
    bg: '#EAEAEA',
    fg: '#1E1E1E',
    accent: '#1A6B78',
    line: 'rgba(30,30,30,0.16)',
    durationMs: 6200,
    render: (report) => {
      const peakIdx = (report.peakMonth || 1) - 1;
      const maxMonth = Math.max(1, ...report.months.map((m) => m.tokens));
      const maxWk = Math.max(1, ...report.weekdays.map((w) => w.share));
      return (
        <div style={{ height: '100%', display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, ease: EASE_OUT }}
            style={{ fontFamily: FONT_MONO, fontSize: 11, letterSpacing: '0.12em', color: '#1A6B78' }}
          >
            / 04 · MONTHLY & WEEKLY CADENCE
          </motion.div>

          <div>
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, delay: 0.08, ease: EASE_OUT }}
              style={{ fontSize: 15, color: 'rgba(30,30,30,0.68)' }}
            >
              Peak month {MONTH_NAMES[peakIdx]} · Peak weekday {WEEKDAY_NAMES[report.busiestWeekday]}s
            </motion.div>

            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4, delay: 0.14, ease: EASE_OUT }}
              style={{
                display: 'flex',
                alignItems: 'flex-end',
                gap: 5,
                height: 100,
                marginTop: 16,
                padding: '10px',
                border: '1px solid rgba(30,30,30,0.16)',
                background: '#F4F4F4',
              }}
            >
              {report.months.map((m, idx) => {
                const barHeight = m.tokens > 0 ? Math.max(4, (m.tokens / maxMonth) * 68) : 3;
                return (
                  <div
                    key={m.month}
                    style={{
                      flex: 1,
                      height: '100%',
                      display: 'flex',
                      flexDirection: 'column',
                      justifyContent: 'flex-end',
                      alignItems: 'center',
                      gap: 4,
                    }}
                  >
                    <motion.div
                      initial={{ scaleY: 0 }}
                      animate={{ scaleY: 1 }}
                      transition={{ duration: 0.65, delay: 0.2 + idx * 0.045, ease: EASE_OUT }}
                      style={{
                        width: '100%',
                        height: barHeight,
                        transformOrigin: 'bottom',
                        background: m.month === report.peakMonth ? '#1A6B78' : 'rgba(30,30,30,0.32)',
                      }}
                    />
                    <span style={{ fontFamily: FONT_MONO, fontSize: 8.5 }}>{MONTH_SHORT[m.month - 1][0]}</span>
                  </div>
                );
              })}
            </motion.div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 5, marginTop: 14 }}>
              {report.weekdays.map((w, idx) => (
                <div
                  key={w.weekday}
                  style={{ display: 'flex', alignItems: 'center', gap: 8, fontFamily: FONT_MONO, fontSize: 10.5 }}
                >
                  <span style={{ width: 28 }}>{WEEKDAY_SHORT[w.weekday]}</span>
                  <div style={{ flex: 1, height: 8, background: 'rgba(30,30,30,0.1)', overflow: 'hidden' }}>
                    <motion.div
                      initial={{ scaleX: 0 }}
                      animate={{ scaleX: 1 }}
                      transition={{ duration: 0.65, delay: 0.62 + idx * 0.055, ease: EASE_OUT }}
                      style={{
                        width: `${(w.share / maxWk) * 100}%`,
                        height: '100%',
                        transformOrigin: 'left',
                        background: w.weekday === report.busiestWeekday ? '#1A6B78' : 'rgba(30,30,30,0.45)',
                      }}
                    />
                  </div>
                  <span style={{ width: 38, textAlign: 'right' }}>
                    <CountUp value={w.share} format={(n) => `${n.toFixed(0)}%`} durationMs={700} delayMs={620 + idx * 55} />
                  </span>
                </div>
              ))}
            </div>
          </div>

          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, delay: 0.98, ease: EASE_OUT }}
            style={{
              padding: '10px 12px',
              background: '#1E1E1E',
              color: '#F4F4F4',
              fontFamily: FONT_MONO,
              fontSize: 11,
              display: 'flex',
              justifyContent: 'space-between',
            }}
          >
            <span>RECORD DAY: {report.busiestDay.date}</span>
            <span style={{ color: '#C4E817' }}>
              <CountUp value={report.busiestDay.tokens} format={formatTokens} durationMs={900} delayMs={1020} />
            </span>
          </motion.div>
        </div>
      );
    },
  },
  {
    id: 'cost',
    bg: '#1A6B78',
    fg: '#F4F4F4',
    accent: '#C4E817',
    line: 'rgba(244,244,244,0.22)',
    durationMs: 6000,
    render: (report) => {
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

      return (
        <div style={{ height: '100%', display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, ease: EASE_OUT }}
            style={{ fontFamily: FONT_MONO, fontSize: 11, letterSpacing: '0.12em', color: '#C4E817' }}
          >
            / 05 · API EQUIVALENT SPEND
          </motion.div>

          <div>
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, delay: 0.08, ease: EASE_OUT }}
              style={{ fontSize: 16, opacity: 0.84 }}
            >
              At standard API pricing, your {report.year} tokens equal
            </motion.div>

            <motion.div
              initial={{ opacity: 0, scale: 0.72, y: 22 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              transition={{ duration: 0.68, delay: 0.16, ease: EASE_OUT }}
              style={{
                fontFamily: FONT_SANS,
                fontSize: 'clamp(3.6rem, 9vw, 5.4rem)',
                fontWeight: 600,
                letterSpacing: '-0.045em',
                color: '#C4E817',
                marginTop: 8,
                transformOrigin: 'left center',
                whiteSpace: 'nowrap',
                fontVariantNumeric: 'tabular-nums',
              }}
            >
              <CountUp
                value={report.totals.totalCost}
                format={formatCostFull}
                durationMs={1350}
                delayMs={180}
              />
            </motion.div>

            {/* Animated API Cost Split Bar */}
            <div style={{ marginTop: 18 }}>
              <div
                style={{
                  height: 10,
                  background: 'rgba(244,244,244,0.18)',
                  overflow: 'hidden',
                  display: 'flex',
                  gap: 2,
                }}
              >
                {topByCost.length > 0 ? (
                  topByCost.map((m, idx) => (
                    <motion.div
                      key={m.model}
                      initial={{ scaleX: 0 }}
                      animate={{ scaleX: 1 }}
                      transition={{ duration: 0.72, delay: 0.36 + idx * 0.08, ease: EASE_OUT }}
                      style={{
                        width: `${Math.max(2, (m.cost / costDenom) * 100)}%`,
                        height: '100%',
                        background: segmentColors[idx] ?? 'rgba(244,244,244,0.28)',
                        transformOrigin: 'left',
                      }}
                    />
                  ))
                ) : (
                  <motion.div
                    initial={{ scaleX: 0 }}
                    animate={{ scaleX: 1 }}
                    transition={{ duration: 1.0, delay: 0.36, ease: EASE_OUT }}
                    style={{
                      width: '100%',
                      height: '100%',
                      background: '#C4E817',
                      transformOrigin: 'left',
                    }}
                  />
                )}
              </div>

              <motion.div
                className="tw-story-inline-meta"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.45, delay: 0.5, ease: EASE_OUT }}
                style={{ fontFamily: FONT_MONO, fontSize: 13, marginTop: 10 }}
              >
                <span className="tw-story-inline-item">
                  <CountUp value={report.averages.costPerActiveDay} format={formatCostFull} durationMs={1050} delayMs={380} /> / ACTIVE DAY
                </span>
                <span className="tw-story-inline-sep" aria-hidden="true">·</span>
                <span className="tw-story-inline-item">
                  <CountUp value={costPerActiveMonth} format={formatCostFull} durationMs={1050} delayMs={420} /> / ACTIVE MONTH
                </span>
              </motion.div>
            </div>
          </div>

          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, delay: 0.72, ease: EASE_OUT }}
            style={{
              borderTop: '1px solid rgba(244,244,244,0.25)',
              paddingTop: 12,
              fontFamily: FONT_MONO,
              fontSize: 11.5,
              display: 'flex',
              justifyContent: 'space-between',
            }}
          >
            {report.busiestDay.cost > 0 ? (
              <>
                <span>PEAK DAY ({formatDateShort(report.busiestDay.date)})</span>
                <span style={{ color: '#C4E817' }}>
                  <CountUp value={report.busiestDay.cost} format={formatCostFull} durationMs={950} delayMs={720} />
                </span>
              </>
            ) : (
              <>
                <span>TOTAL VOLUME</span>
                <span style={{ color: '#C4E817' }}>
                  <CountUp value={report.totals.totalTokens} format={formatTokens} durationMs={950} delayMs={720} />
                </span>
              </>
            )}
          </motion.div>
        </div>
      );
    },
  },
  {
    id: 'stack',
    bg: '#EAEAEA',
    fg: '#1E1E1E',
    accent: '#1A6B78',
    line: 'rgba(30,30,30,0.16)',
    durationMs: 7200,
    render: (report) => {
      const top10 = report.models.slice(0, 10);
      const maxS = top10[0]?.share || 1;
      const avatarSrc = resolveSafeAvatarSrc(report.user.avatarUrl, report.source, report.user.username);
      return (
        <div style={{ height: '100%', display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, ease: EASE_OUT }}
            style={{ fontFamily: FONT_MONO, fontSize: 11, letterSpacing: '0.12em', color: '#1A6B78' }}
          >
            / 06 · STACK & ARCHETYPE
          </motion.div>

          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              {!report.isDemo && (
                <motion.div
                  initial={{ opacity: 0, scale: 0.7 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ duration: 0.5, delay: 0.12, ease: EASE_OUT }}
                >
                  <ArchitecturalAvatar
                    src={avatarSrc}
                    initials={report.user.username.slice(0, 2).toUpperCase()}
                    size={36}
                    bg="#1E1E1E"
                    fg="#EAEAEA"
                    borderColor="rgba(30,30,30,0.28)"
                  />
                </motion.div>
              )}
              <motion.div
                initial={{ opacity: 0, x: -12 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.5, delay: 0.18, ease: EASE_OUT }}
                style={{ minWidth: 0 }}
              >
                <div
                  style={{
                    fontSize: 19,
                    fontWeight: 600,
                    letterSpacing: '-0.03em',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap',
                  }}
                >
                  {report.persona.title}
                </div>
                <div style={{ fontFamily: FONT_MONO, fontSize: 10.5, color: 'rgba(30,30,30,0.65)' }}>
                  {report.modelShift
                    ? `${formatShortModel(report.modelShift.fromModel)} → ${formatShortModel(report.modelShift.toModel)}`
                    : `${report.totals.distinctModels} models · ${report.totals.distinctClients} clients`}
                </div>
              </motion.div>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 5, marginTop: 10 }}>
              {top10.map((m, idx) => (
                <motion.div
                  key={m.model}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.36, delay: 0.22 + idx * 0.055, ease: EASE_OUT }}
                  style={{ display: 'flex', flexDirection: 'column', gap: 2 }}
                >
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      gap: 8,
                      fontFamily: FONT_MONO,
                      fontSize: 10.5,
                      lineHeight: 1.15,
                    }}
                  >
                    <span style={{ minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {idx + 1}. {formatShortModel(m.model)}
                    </span>
                    <span style={{ flexShrink: 0, fontVariantNumeric: 'tabular-nums' }}>
                      <CountUp value={m.tokens} format={formatTokens} durationMs={850} delayMs={260 + idx * 55} /> (
                      {m.share.toFixed(1)}%)
                    </span>
                  </div>
                  <div style={{ height: 5, background: 'rgba(30,30,30,0.1)', overflow: 'hidden' }}>
                    <motion.div
                      initial={{ scaleX: 0 }}
                      animate={{ scaleX: 1 }}
                      transition={{ duration: 0.62, delay: 0.26 + idx * 0.055, ease: EASE_OUT }}
                      style={{
                        width: `${(m.share / maxS) * 100}%`,
                        height: '100%',
                        transformOrigin: 'left',
                        background: idx === 0 ? '#1A6B78' : '#1E1E1E',
                      }}
                    />
                  </div>
                </motion.div>
              ))}
            </div>
          </div>

          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.86, ease: EASE_OUT }}
            style={{
              padding: '10px 12px',
              background: '#C4E817',
              color: '#1E1E1E',
              fontFamily: FONT_MONO,
              fontSize: 11,
              fontWeight: 600,
              display: 'flex',
              justifyContent: 'space-between',
            }}
          >
            <span>READY FOR YOUR YEAR WALL</span>
            <motion.span
              animate={{ x: [0, 4, 0] }}
              transition={{ duration: 1.4, repeat: Infinity, ease: 'easeInOut', delay: 1.2 }}
            >
              OPEN WALL →
            </motion.span>
          </motion.div>
        </div>
      );
    },
  },
];

export function StoryPlayer({ report, onFinish }: StoryPlayerProps) {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [progress, setProgress] = useState(0);
  const [exporting, setExporting] = useState(false);
  const [exportProgress, setExportProgress] = useState(0);
  const [exportNote, setExportNote] = useState<string | null>(null);
  const elapsedRef = useRef(0);
  const lastTickRef = useRef<number | null>(null);
  const dirRef = useRef(1);

  const current = SLIDES[index];

  const handleExportVideo = useCallback(async () => {
    if (exporting) return;
    setPaused(true);
    setExporting(true);
    setExportProgress(0);
    setExportNote(null);
    try {
      const { exportStoryVideo } = await import('../utils/storyVideoExport');
      const result = await exportStoryVideo(report, setExportProgress);
      const url = URL.createObjectURL(result.blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `token-wrapped-${report.isDemo ? 'demo' : report.user.username}-${report.year}-story.${result.ext}`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 10000);
      setExportNote(`${result.width}×${result.height} ${result.ext.toUpperCase()} downloaded`);
    } catch (err) {
      setExportNote(err instanceof Error ? err.message : 'Video export failed');
    } finally {
      setExporting(false);
    }
  }, [exporting, report]);

  const goNext = useCallback(() => {
    if (index + 1 >= SLIDES.length) {
      onFinish();
    } else {
      dirRef.current = 1;
      elapsedRef.current = 0;
      setProgress(0);
      setIndex((i) => i + 1);
    }
  }, [index, onFinish]);

  const goPrev = useCallback(() => {
    dirRef.current = -1;
    elapsedRef.current = 0;
    setProgress(0);
    setIndex((i) => Math.max(0, i - 1));
  }, []);

  useEffect(() => {
    if (paused) {
      lastTickRef.current = null;
      return;
    }
    let raf = 0;
    const step = (now: number) => {
      if (lastTickRef.current !== null) {
        elapsedRef.current += now - lastTickRef.current;
      }
      lastTickRef.current = now;
      const pct = Math.min(1, elapsedRef.current / current.durationMs);
      setProgress(pct);
      if (pct >= 1) {
        goNext();
        return;
      }
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [paused, current.durationMs, goNext]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) {
        return;
      }
      if (e.key === 'ArrowRight') goNext();
      else if (e.key === 'ArrowLeft') goPrev();
      else if (e.key === ' ') {
        e.preventDefault();
        setPaused((p) => !p);
      } else if (e.key === 'Escape') {
        onFinish();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [goNext, goPrev, onFinish]);

  return (
    <div className="tw-story-wrap">
      <div
        onPointerDown={() => setPaused(true)}
        onPointerUp={() => setPaused(false)}
        onPointerCancel={() => setPaused(false)}
        className="tw-story-card"
        style={{
          background: current.bg,
          color: current.fg,
          border: `1px solid ${current.line}`,
        }}
      >
        <div
          aria-hidden="true"
          style={{
            position: 'absolute',
            inset: 0,
            pointerEvents: 'none',
            backgroundImage: `linear-gradient(${current.line} 1px, transparent 1px), linear-gradient(90deg, ${current.line} 1px, transparent 1px)`,
            backgroundSize: '28px 28px',
            opacity: 0.22,
            zIndex: 1,
          }}
        />
        <FrameCrosshairs color={current.accent} />

        {/* Segmented Progress Bar */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10, position: 'relative', zIndex: 10 }}>
          <div style={{ display: 'flex', gap: 4 }}>
            {SLIDES.map((s, idx) => (
              <div
                key={s.id}
                style={{
                  flex: 1,
                  height: 3,
                  background: current.line,
                  overflow: 'hidden',
                }}
              >
                <div
                  style={{
                    width: `${idx < index ? 100 : idx === index ? progress * 100 : 0}%`,
                    height: '100%',
                    background: current.accent,
                  }}
                />
              </div>
            ))}
          </div>

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontFamily: FONT_MONO, fontSize: 11, opacity: 0.78 }}>
              {index + 1} / {SLIDES.length} {paused ? '· PAUSED' : ''}
            </span>
            <button
              type="button"
              onPointerDown={(e) => e.stopPropagation()}
              onClick={(e) => {
                e.stopPropagation();
                onFinish();
              }}
              style={{
                border: `1px solid ${current.line}`,
                background: 'transparent',
                color: current.fg,
                padding: '4px 10px',
                fontFamily: FONT_MONO,
                fontSize: 10.5,
                cursor: 'pointer',
              }}
            >
              Skip to Year Wall →
            </button>
          </div>
        </div>

        {/* Left/Right Click Navigation */}
        <div
          onClick={goPrev}
          style={{ position: 'absolute', left: 0, top: 68, bottom: 36, width: '32%', zIndex: 6, cursor: 'pointer' }}
        />
        <div
          onClick={goNext}
          style={{ position: 'absolute', right: 0, top: 68, bottom: 36, width: '68%', zIndex: 6, cursor: 'pointer' }}
        />

        <AnimatePresence mode="wait" custom={dirRef.current}>
          <motion.div
            key={current.id}
            custom={dirRef.current}
            variants={SLIDE_VARIANTS}
            initial="enter"
            animate="center"
            exit="exit"
            transition={{ duration: 0.28, ease: EASE_OUT }}
            style={{ flex: 1, minHeight: 0, position: 'relative', zIndex: 4 }}
          >
            {current.render(report)}
          </motion.div>
        </AnimatePresence>

        {/* Persistent Curated Watermark Footer */}
        <div
          style={{
            borderTop: `1px solid ${current.line}`,
            paddingTop: 8,
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 8,
            fontFamily: FONT_MONO,
            fontSize: 10.5,
            opacity: 0.72,
            position: 'relative',
            zIndex: 4,
            flexShrink: 0,
          }}
        >
          <span style={{ whiteSpace: 'nowrap' }}>curated by token-wrapped.com</span>
          <span style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
            {report.isDemo ? `${report.year} PREVIEW` : `@${report.user.username} · ${report.year}`}
          </span>
        </div>
      </div>

      {/* Story Export Bar */}
      <div className="tw-story-actions">
        <button
          type="button"
          className="tw-btn-primary"
          disabled={exporting}
          onClick={handleExportVideo}
        >
          <Download size={15} />
          {exporting
            ? `Rendering MP4 ${Math.round(exportProgress * 100)}%`
            : 'Download MP4'}
        </button>

        <span
          style={{
            fontFamily: FONT_MONO,
            fontSize: 11,
            color: exportNote ? 'var(--teal)' : 'var(--muted)',
          }}
        >
          {exportNote ?? 'Tap / ← → · Hold to pause'}
        </span>
      </div>
    </div>
  );
}
