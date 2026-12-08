import { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import type { Lang } from '../i18n';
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
  lang: Lang;
  onFinish: () => void;
}

interface SlideSpec {
  id: string;
  bg: string;
  fg: string;
  accent: string;
  line: string;
  durationMs: number;
  render: (report: YearWallReport, lang: Lang) => React.ReactNode;
}

const SLIDES: SlideSpec[] = [
  {
    id: 'cover',
    bg: '#EAEAEA',
    fg: '#1E1E1E',
    accent: '#1A6B78',
    line: 'rgba(30,30,30,0.16)',
    durationMs: 4200,
    render: (report, lang) => (
      <div style={{ height: '100%', display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
        <div style={{ fontFamily: FONT_MONO, fontSize: 11, letterSpacing: '0.12em', color: '#1A6B78' }}>
          / 01 · {report.sourceLabel.toUpperCase()} EDITION
        </div>
        <div>
          <div style={{ fontFamily: FONT_SANS, fontSize: 'clamp(4.5rem, 11vw, 7rem)', fontWeight: 500, letterSpacing: '-0.05em', lineHeight: 0.95 }}>
            {report.year}
          </div>
          <div style={{ fontFamily: FONT_SANS, fontSize: 'clamp(1.6rem, 4vw, 2.4rem)', fontWeight: 500, letterSpacing: '-0.03em', marginTop: 12 }}>
            @{report.user.username}
          </div>
          <div style={{ fontSize: 16, color: 'rgba(30,30,30,0.68)', marginTop: 8 }}>
            {lang === 'zh'
              ? '你的年度 AI Token 消耗、模型演化与效率报告。'
              : 'Your architectural year wall of AI tokens, streaks, and context efficiency.'}
          </div>
        </div>
        <div style={{ display: 'flex', justifyContent: 'space-between', borderTop: '1px solid rgba(30,30,30,0.2)', paddingTop: 12, fontFamily: FONT_MONO, fontSize: 11 }}>
          <span>{report.firstActiveDate} → {report.lastActiveDate}</span>
          <span>{formatInt(report.totals.activeDays)} ACTIVE DAYS</span>
        </div>
      </div>
    ),
  },
  {
    id: 'volume',
    bg: '#F7F9FB',
    fg: '#111827',
    accent: '#00A7C7',
    line: '#DCE4EC',
    durationMs: 5200,
    render: (report, lang) => (
      <div style={{ height: '100%', display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
        <div style={{ fontFamily: FONT_MONO, fontSize: 11, letterSpacing: '0.12em', color: '#5B6572' }}>
          / 02 · TOTAL VOLUME
        </div>
        <div>
          <div style={{ fontSize: 18, color: '#5B6572' }}>
            {lang === 'zh' ? `在 ${report.year} 年，你一共吞吐了` : `In ${report.year}, you processed`}
          </div>
          <div style={{ fontFamily: FONT_SANS, fontSize: 'clamp(4rem, 10vw, 6.2rem)', fontWeight: 600, letterSpacing: '-0.05em', lineHeight: 0.95, color: '#111827', marginTop: 8 }}>
            {formatTokens(report.totals.totalTokens)}
          </div>
          <div style={{ fontFamily: FONT_MONO, fontSize: 13, color: '#00A7C7', marginTop: 10 }}>
            EST. VALUE {formatCostFull(report.totals.totalCost)} · ~{formatInt(report.scale.equivalentNovels)} NOVELS OF OUTPUT
          </div>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
          <div style={{ padding: 12, border: '1px solid #DCE4EC', background: '#FFFFFF' }}>
            <div style={{ fontFamily: FONT_MONO, fontSize: 10, color: '#5B6572' }}>DAILY AVERAGE</div>
            <div style={{ fontSize: 22, fontWeight: 600, marginTop: 4 }}>{formatTokens(report.averages.tokensPerActiveDay)}</div>
          </div>
          <div style={{ padding: 12, border: '1px solid #DCE4EC', background: '#FFFFFF' }}>
            <div style={{ fontFamily: FONT_MONO, fontSize: 10, color: '#5B6572' }}>ACTIVE DAYS</div>
            <div style={{ fontSize: 22, fontWeight: 600, marginTop: 4 }}>{formatInt(report.totals.activeDays)}</div>
          </div>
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
    durationMs: 5200,
    render: (report, lang) => (
      <div style={{ height: '100%', display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
        <div style={{ fontFamily: FONT_MONO, fontSize: 11, letterSpacing: '0.12em', color: '#C4E817' }}>
          / 03 · CONSISTENCY
        </div>
        <div>
          <div style={{ fontFamily: FONT_SANS, fontSize: 'clamp(4.5rem, 11vw, 7rem)', fontWeight: 600, letterSpacing: '-0.05em', lineHeight: 0.92, color: '#C4E817' }}>
            {formatInt(report.longestStreak.days)}
          </div>
          <div style={{ fontSize: 28, fontWeight: 500, letterSpacing: '-0.025em', marginTop: 8 }}>
            {lang === 'zh' ? '天连续输出未中断' : 'consecutive active days'}
          </div>
          <div style={{ fontFamily: FONT_MONO, fontSize: 12, color: 'rgba(234,234,234,0.68)', marginTop: 10 }}>
            {formatDateShort(report.longestStreak.startDate)} → {formatDateShort(report.longestStreak.endDate)}
          </div>
          <div style={{ display: 'flex', gap: 5, marginTop: 22 }}>
            {Array.from({ length: 14 }, (_, i) => (
              <div
                key={i}
                style={{
                  flex: 1,
                  height: 16,
                  background: i >= 11 ? '#C4E817' : 'rgba(234,234,234,0.22)',
                }}
              />
            ))}
          </div>
        </div>
        <div style={{ borderTop: '1px solid rgba(234,234,234,0.16)', paddingTop: 12, fontFamily: FONT_MONO, fontSize: 11.5, display: 'flex', justifyContent: 'space-between' }}>
          <span>7+ DAY STREAKS</span>
          <span style={{ color: '#C4E817' }}>{report.streaksOverWeek}×</span>
        </div>
      </div>
    ),
  },
  {
    id: 'rhythm',
    bg: '#EAEAEA',
    fg: '#1E1E1E',
    accent: '#1A6B78',
    line: 'rgba(30,30,30,0.16)',
    durationMs: 5400,
    render: (report, lang) => {
      const peakIdx = (report.peakMonth || 1) - 1;
      const maxMonth = Math.max(1, ...report.months.map((m) => m.tokens));
      const maxWk = Math.max(1, ...report.weekdays.map((w) => w.share));
      return (
        <div style={{ height: '100%', display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
          <div style={{ fontFamily: FONT_MONO, fontSize: 11, letterSpacing: '0.12em', color: '#1A6B78' }}>
            / 04 · MONTHLY & WEEKLY CADENCE
          </div>
          <div>
            <div style={{ fontSize: 15, color: 'rgba(30,30,30,0.68)' }}>
              {lang === 'zh'
                ? `峰值月份 ${MONTH_NAMES[peakIdx]} · 最活跃周${WEEKDAY_NAMES[report.busiestWeekday].slice(0, 3)}`
                : `Peak month ${MONTH_NAMES[peakIdx]} · Peak weekday ${WEEKDAY_NAMES[report.busiestWeekday]}s`}
            </div>
            <div style={{ display: 'flex', alignItems: 'flex-end', gap: 5, height: 100, marginTop: 16, padding: '10px', border: '1px solid rgba(30,30,30,0.16)', background: '#F4F4F4' }}>
              {report.months.map((m) => (
                <div key={m.month} style={{ flex: 1, height: '100%', display: 'flex', flexDirection: 'column', justifyContent: 'flex-end', alignItems: 'center', gap: 4 }}>
                  <div
                    style={{
                      width: '100%',
                      height: m.tokens > 0 ? Math.max(4, (m.tokens / maxMonth) * 68) : 3,
                      background: m.month === report.peakMonth ? '#1A6B78' : 'rgba(30,30,30,0.32)',
                    }}
                  />
                  <span style={{ fontFamily: FONT_MONO, fontSize: 8.5 }}>{MONTH_SHORT[m.month - 1][0]}</span>
                </div>
              ))}
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 5, marginTop: 14 }}>
              {report.weekdays.map((w) => (
                <div key={w.weekday} style={{ display: 'flex', alignItems: 'center', gap: 8, fontFamily: FONT_MONO, fontSize: 10.5 }}>
                  <span style={{ width: 28 }}>{WEEKDAY_SHORT[w.weekday]}</span>
                  <div style={{ flex: 1, height: 8, background: 'rgba(30,30,30,0.1)' }}>
                    <div
                      style={{
                        width: `${(w.share / maxWk) * 100}%`,
                        height: '100%',
                        background: w.weekday === report.busiestWeekday ? '#1A6B78' : 'rgba(30,30,30,0.45)',
                      }}
                    />
                  </div>
                  <span style={{ width: 38, textAlign: 'right' }}>{w.share.toFixed(0)}%</span>
                </div>
              ))}
            </div>
          </div>

          <div style={{ padding: '10px 12px', background: '#1E1E1E', color: '#F4F4F4', fontFamily: FONT_MONO, fontSize: 11, display: 'flex', justifyContent: 'space-between' }}>
            <span>RECORD DAY: {report.busiestDay.date}</span>
            <span style={{ color: '#C4E817' }}>{formatTokens(report.busiestDay.tokens)}</span>
          </div>
        </div>
      );
    },
  },
  {
    id: 'cache',
    bg: '#1A6B78',
    fg: '#F4F4F4',
    accent: '#C4E817',
    line: 'rgba(244,244,244,0.22)',
    durationMs: 5200,
    render: (report, lang) => (
      <div style={{ height: '100%', display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
        <div style={{ fontFamily: FONT_MONO, fontSize: 11, letterSpacing: '0.12em', color: '#C4E817' }}>
          / 05 · PROMPT CACHE EFFICIENCY
        </div>
        <div>
          <div style={{ fontSize: 16, opacity: 0.84 }}>
            {lang === 'zh' ? 'Prompt Caching 估算为你节省了' : 'Prompt caching saved approximately'}
          </div>
          <div style={{ fontFamily: FONT_SANS, fontSize: 'clamp(3.6rem, 9vw, 5.4rem)', fontWeight: 600, letterSpacing: '-0.045em', color: '#C4E817', marginTop: 8 }}>
            ~{formatCostFull(report.cache.estimatedSavingsUsd)}
          </div>
          <div style={{ fontFamily: FONT_MONO, fontSize: 13, marginTop: 10 }}>
            {report.cache.cacheHitRate.toFixed(1)}% HIT RATE · {report.cache.reuseMultiplier.toFixed(1)}× CONTEXT REUSE
          </div>
        </div>
        <div style={{ borderTop: '1px solid rgba(244,244,244,0.25)', paddingTop: 12, fontFamily: FONT_MONO, fontSize: 11.5 }}>
          {formatTokens(report.cache.cacheReadTokens)} CACHED TOKENS READ
        </div>
      </div>
    ),
  },
  {
    id: 'stack',
    bg: '#EAEAEA',
    fg: '#1E1E1E',
    accent: '#1A6B78',
    line: 'rgba(30,30,30,0.16)',
    durationMs: 5600,
    render: (report, lang) => {
      const top5 = report.models.slice(0, 5);
      const maxS = top5[0]?.share || 1;
      const avatarSrc = resolveSafeAvatarSrc(report.user.avatarUrl, report.source, report.user.username);
      return (
        <div style={{ height: '100%', display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
          <div style={{ fontFamily: FONT_MONO, fontSize: 11, letterSpacing: '0.12em', color: '#1A6B78' }}>
            / 06 · STACK & ARCHETYPE
          </div>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <ArchitecturalAvatar
                src={avatarSrc}
                initials={report.user.username.slice(0, 2).toUpperCase()}
                size={46}
                bg="#1E1E1E"
                fg="#EAEAEA"
                borderColor="rgba(30,30,30,0.28)"
              />
              <div>
                <div style={{ fontSize: 22, fontWeight: 600, letterSpacing: '-0.03em' }}>
                  {lang === 'zh' ? `${report.persona.title} (${report.persona.zhTitle})` : report.persona.title}
                </div>
                <div style={{ fontFamily: FONT_MONO, fontSize: 11, color: 'rgba(30,30,30,0.65)' }}>
                  {report.modelShift
                    ? `${formatShortModel(report.modelShift.fromModel)} → ${formatShortModel(report.modelShift.toModel)}`
                    : `${report.totals.distinctModels} models · ${report.totals.distinctClients} clients`}
                </div>
              </div>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 20 }}>
              {top5.map((m, idx) => (
                <div key={m.model} style={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontFamily: FONT_MONO, fontSize: 11 }}>
                    <span>{idx + 1}. {formatShortModel(m.model)}</span>
                    <span>{formatTokens(m.tokens)} ({m.share.toFixed(1)}%)</span>
                  </div>
                  <div style={{ height: 7, background: 'rgba(30,30,30,0.1)' }}>
                    <div style={{ width: `${(m.share / maxS) * 100}%`, height: '100%', background: idx === 0 ? '#1A6B78' : '#1E1E1E' }} />
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div style={{ padding: '10px 12px', background: '#C4E817', color: '#1E1E1E', fontFamily: FONT_MONO, fontSize: 11, fontWeight: 600, display: 'flex', justifyContent: 'space-between' }}>
            <span>READY FOR YOUR YEAR WALL</span>
            <span>OPEN WALL →</span>
          </div>
        </div>
      );
    },
  },
];

export function StoryPlayer({ report, lang, onFinish }: StoryPlayerProps) {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [progress, setProgress] = useState(0);
  const elapsedRef = useRef(0);
  const lastTickRef = useRef<number | null>(null);

  const current = SLIDES[index];

  const goNext = useCallback(() => {
    if (index + 1 >= SLIDES.length) {
      onFinish();
    } else {
      elapsedRef.current = 0;
      setProgress(0);
      setIndex((i) => i + 1);
    }
  }, [index, onFinish]);

  const goPrev = useCallback(() => {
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
    <div style={{ display: 'flex', justifyContent: 'center' }}>
      <div
        onPointerDown={() => setPaused(true)}
        onPointerUp={() => setPaused(false)}
        onPointerCancel={() => setPaused(false)}
        style={{
          position: 'relative',
          width: '100%',
          maxWidth: 520,
          height: 640,
          background: current.bg,
          color: current.fg,
          border: `1px solid ${current.line}`,
          padding: '22px 24px 24px',
          display: 'flex',
          flexDirection: 'column',
          gap: 18,
          transition: 'background-color 0.32s ease',
          userSelect: 'none',
        }}
      >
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
              {lang === 'zh' ? '跳过看年度墙 →' : 'Skip to Year Wall →'}
            </button>
          </div>
        </div>

        {/* Left/Right Click Navigation */}
        <div
          onClick={goPrev}
          style={{ position: 'absolute', left: 0, top: 68, bottom: 0, width: '32%', zIndex: 6, cursor: 'pointer' }}
        />
        <div
          onClick={goNext}
          style={{ position: 'absolute', right: 0, top: 68, bottom: 0, width: '68%', zIndex: 6, cursor: 'pointer' }}
        />

        <AnimatePresence mode="wait">
          <motion.div
            key={current.id}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.22 }}
            style={{ flex: 1, minHeight: 0, position: 'relative', zIndex: 4 }}
          >
            {current.render(report, lang)}
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  );
}
