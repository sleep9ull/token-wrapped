import { useEffect, useRef, useState } from 'react';
import { domToBlob } from 'modern-screenshot';
import { Download } from 'lucide-react';
import { copy } from '../i18n';
import { TOKEN_MILESTONE_LADDER } from '../shared/normalize';
import type { YearWallReport } from '../shared/schema';
import {
  FONT_MONO,
  formatCost,
  formatCostFull,
  formatDateShort,
  formatDurationHours,
  formatInt,
  formatShortModel,
  formatTokens,
  MONTH_NAMES,
  MONTH_SHORT,
  WALL_THEMES,
  WEEKDAY_SHORT,
} from '../theme/design';
import { getEmbeddedFontCss } from '../utils/exportFonts';
import { FrameCrosshairs } from './PlusMarks';
import { TokenWallSvg } from './TokenWallSvg';

interface TelemetryViewProps {
  report: YearWallReport;
}

interface TelemetrySheetContentProps {
  report: YearWallReport;
  selectedMonth: number;
  onSelectMonth: (month: number) => void;
  exportMode?: boolean;
}

function formatMilestoneThreshold(n: number): string {
  if (n >= 1e12) {
    const v = n / 1e12;
    return Number.isInteger(v) ? `${v}T` : `${v.toFixed(1)}T`;
  }
  if (n >= 1e9) {
    const v = n / 1e9;
    return Number.isInteger(v) ? `${v}B` : `${v.toFixed(1)}B`;
  }
  if (n >= 1e6) {
    const v = n / 1e6;
    return Number.isInteger(v) ? `${v}M` : `${v.toFixed(1)}M`;
  }
  return formatTokens(n, 0);
}

function TelemetrySheetContent({
  report,
  selectedMonth,
  onSelectMonth,
  exportMode = false,
}: TelemetrySheetContentProps) {
  const theme = WALL_THEMES.sheet;

  const totalTok = report.totals.totalTokens || 1;
  const composition = [
    { label: 'Cache read', value: report.totals.cacheReadTokens, color: '#1A6B78' },
    { label: 'Input', value: report.totals.inputTokens, color: '#1E1E1E' },
    { label: 'Output', value: report.totals.outputTokens, color: '#C4E817' },
    { label: 'Reasoning', value: report.totals.reasoningTokens, color: '#5B6572' },
    { label: 'Cache write', value: report.totals.cacheWriteTokens, color: '#A3A3A3' },
  ];

  const maxMonth = Math.max(1, ...report.months.map((m) => m.tokens));
  const activeMonth = report.months.find((m) => m.month === selectedMonth) ?? report.months[0];
  const maxWeekday = Math.max(1, ...report.weekdays.map((w) => w.share));
  const top10Models = report.models.slice(0, 10);
  const maxModel = top10Models[0]?.tokens || 1;

  const achievedByThreshold = new Map(report.milestones.map((m) => [m.threshold, m]));
  let lastAchievedIdx = -1;
  for (let i = TOKEN_MILESTONE_LADDER.length - 1; i >= 0; i--) {
    if (achievedByThreshold.has(TOKEN_MILESTONE_LADDER[i])) {
      lastAchievedIdx = i;
      break;
    }
  }
  const windowEnd = Math.min(TOKEN_MILESTONE_LADDER.length, Math.max(10, lastAchievedIdx + 2));
  const windowStart = Math.max(0, windowEnd - 10);
  const displayedThresholds = TOKEN_MILESTONE_LADDER.slice(windowStart, windowEnd);
  const reachedCount = displayedThresholds.filter((th) => achievedByThreshold.has(th)).length;
  const nextThreshold = displayedThresholds.find((th) => !achievedByThreshold.has(th)) ?? null;

  const sections = (
    <>
      {exportMode && (
        <header
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            paddingBottom: 12,
            borderBottom: '1px solid var(--line-strong)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'baseline', gap: 12, minWidth: 0 }}>
            <span
              style={{
                fontFamily: FONT_MONO,
                fontSize: 11,
                letterSpacing: '0.1em',
                textTransform: 'uppercase',
                color: 'var(--muted)',
              }}
            >
              / {report.year} FULL TELEMETRY
            </span>
            <span
              style={{
                fontFamily: FONT_MONO,
                fontSize: 14,
                fontWeight: 600,
                color: 'var(--ink)',
              }}
            >
              {report.isDemo ? 'Preview Demo' : `@${report.user.username}`}
            </span>
          </div>
          <span
            style={{
              background: 'var(--ink)',
              color: '#f4f4f4',
              padding: '4px 10px',
              fontFamily: FONT_MONO,
              fontSize: 10.5,
              letterSpacing: '0.08em',
              textTransform: 'uppercase',
              flexShrink: 0,
            }}
          >
            {report.isDemo ? 'DEMO SPECIMEN' : report.sourceLabel.toUpperCase()}
          </span>
        </header>
      )}

      {/* Top 4 KPI Strip */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: exportMode
            ? 'repeat(4, minmax(0, 1fr))'
            : 'repeat(auto-fit, minmax(min(210px, 100%), 1fr))',
          border: '1px solid var(--line-strong)',
          background: 'var(--surface)',
          position: 'relative',
          minWidth: 0,
        }}
      >
        <FrameCrosshairs />
        <div
          className={exportMode ? undefined : 'tw-kpi-cell'}
          style={{
            padding: 18,
            borderRight: '1px solid var(--line)',
            borderBottom: exportMode ? undefined : '1px solid var(--line)',
            minWidth: 0,
          }}
        >
          <div style={{ fontFamily: FONT_MONO, fontSize: 10.5, letterSpacing: '0.1em', color: 'var(--muted)' }}>
            TOTAL TOKENS
          </div>
          <div style={{ fontSize: 34, fontWeight: 600, letterSpacing: '-0.04em', color: 'var(--teal)', marginTop: 6 }}>
            {formatTokens(report.totals.totalTokens)}
          </div>
          <div style={{ fontFamily: FONT_MONO, fontSize: 11, color: 'var(--muted)', marginTop: 4 }}>
            {formatInt(report.totals.totalMessages)} msgs · {formatTokens(report.averages.tokensPerActiveDay)}/day
          </div>
        </div>

        <div
          className={exportMode ? undefined : 'tw-kpi-cell'}
          style={{
            padding: 18,
            borderRight: '1px solid var(--line)',
            borderBottom: exportMode ? undefined : '1px solid var(--line)',
            minWidth: 0,
          }}
        >
          <div style={{ fontFamily: FONT_MONO, fontSize: 10.5, letterSpacing: '0.1em', color: 'var(--muted)' }}>
            ESTIMATED SPEND
          </div>
          <div style={{ fontSize: 34, fontWeight: 600, letterSpacing: '-0.04em', marginTop: 6 }}>
            {formatCostFull(report.totals.totalCost)}
          </div>
          <div style={{ fontFamily: FONT_MONO, fontSize: 11, color: 'var(--teal)', marginTop: 4 }}>
            ~{formatCostFull(report.cache.estimatedSavingsUsd)} saved ({report.cache.reuseMultiplier.toFixed(1)}×)
          </div>
        </div>

        <div
          className={exportMode ? undefined : 'tw-kpi-cell'}
          style={{
            padding: 18,
            borderRight: '1px solid var(--line)',
            borderBottom: exportMode ? undefined : '1px solid var(--line)',
            minWidth: 0,
          }}
        >
          <div style={{ fontFamily: FONT_MONO, fontSize: 10.5, letterSpacing: '0.1em', color: 'var(--muted)' }}>
            LONGEST STREAK
          </div>
          <div style={{ fontSize: 34, fontWeight: 600, letterSpacing: '-0.04em', marginTop: 6 }}>
            {formatInt(report.longestStreak.days)}d
          </div>
          <div style={{ fontFamily: FONT_MONO, fontSize: 11, color: 'var(--muted)', marginTop: 4 }}>
            {formatDateShort(report.longestStreak.startDate)} → {formatDateShort(report.longestStreak.endDate)}
          </div>
        </div>

        <div
          style={{
            padding: 18,
            borderBottom: exportMode ? undefined : '1px solid var(--line)',
            minWidth: 0,
          }}
        >
          <div style={{ fontFamily: FONT_MONO, fontSize: 10.5, letterSpacing: '0.1em', color: 'var(--muted)' }}>
            ACTIVE COVERAGE
          </div>
          <div style={{ fontSize: 34, fontWeight: 600, letterSpacing: '-0.04em', marginTop: 6 }}>
            {formatInt(report.totals.activeDays)} days
          </div>
          <div style={{ fontFamily: FONT_MONO, fontSize: 11, color: 'var(--muted)', marginTop: 4 }}>
            {report.totals.activeTimeMs > 0 ? `${formatDurationHours(report.totals.activeTimeMs)} · ` : ''}
            {report.totals.distinctModels} models · {report.totals.distinctClients} clients
          </div>
        </div>
      </div>

      {/* Interactive Year Wall Matrix */}
      <section style={{ position: 'relative', border: '1px solid var(--line-strong)', background: 'var(--surface)', padding: 20, minWidth: 0 }}>
        <FrameCrosshairs />
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12, flexWrap: 'wrap', gap: 8 }}>
          <span style={{ fontFamily: FONT_MONO, fontSize: 11, letterSpacing: '0.1em', color: 'var(--muted)', textTransform: 'uppercase' }}>
            {exportMode
              ? `/ ${report.year} Activity Matrix (${formatInt(report.totals.activeDays)} active days)`
              : `/ ${report.year} Interactive Activity Matrix`}
          </span>
          <span style={{ fontFamily: FONT_MONO, fontSize: 11, color: 'var(--teal)' }}>
            {report.firstActiveDate} → {report.lastActiveDate}
          </span>
        </div>
        {exportMode ? (
          <TokenWallSvg report={report} theme={theme} width={1022} gap={3.2} interactive={false} fluid={false} />
        ) : (
          <div style={{ overflowX: 'auto', maxWidth: '100%' }}>
            <TokenWallSvg report={report} theme={theme} width={1040} gap={3.2} interactive fluid />
          </div>
        )}
      </section>

      {/* Composition + Persona */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: exportMode
            ? 'repeat(2, minmax(0, 1fr))'
            : 'repeat(auto-fit, minmax(min(300px, 100%), 1fr))',
          gap: 16,
        }}
      >
        <section style={{ border: '1px solid var(--line)', background: 'var(--surface)', padding: 18, minWidth: 0 }}>
          <div style={{ fontFamily: FONT_MONO, fontSize: 11, letterSpacing: '0.1em', color: 'var(--muted)', textTransform: 'uppercase' }}>
            / {report.year} Persona
          </div>
          <div style={{ fontSize: 24, fontWeight: 500, letterSpacing: '-0.03em', marginTop: 8 }}>
            {report.persona.title}
          </div>
          <p style={{ fontSize: 14, lineHeight: 1.6, color: 'var(--muted)', margin: '8px 0 12px' }}>
            {report.persona.summary}
          </p>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            {report.persona.secondaryIds.map((id) => (
              <span
                key={id}
                style={{
                  fontFamily: FONT_MONO,
                  fontSize: 11,
                  padding: '4px 8px',
                  border: '1px solid var(--line-strong)',
                  background: 'var(--page)',
                }}
              >
                + {id}
              </span>
            ))}
          </div>
        </section>

        <section style={{ border: '1px solid var(--line)', background: 'var(--surface)', padding: 18, minWidth: 0 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontFamily: FONT_MONO, fontSize: 11, letterSpacing: '0.1em', color: 'var(--muted)', textTransform: 'uppercase' }}>
              / Token Composition
            </span>
            <span style={{ fontFamily: FONT_MONO, fontSize: 11, color: 'var(--teal)' }}>
              {report.cache.cacheHitRate.toFixed(1)}% cache hit
            </span>
          </div>

          <div style={{ display: 'flex', height: 12, marginTop: 14, gap: 2 }}>
            {composition.map((c) => {
              const pct = (c.value / totalTok) * 100;
              if (pct <= 0) return null;
              return (
                <div
                  key={c.label}
                  title={`${c.label}: ${formatTokens(c.value)}`}
                  style={{ width: `${Math.max(pct, 0.8)}%`, background: c.color }}
                />
              );
            })}
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: exportMode
                ? 'repeat(3, minmax(0, 1fr))'
                : 'repeat(auto-fit, minmax(min(125px, 100%), 1fr))',
              gap: 10,
              marginTop: 14,
            }}
          >
            {composition.map((c) => {
              const pct = (c.value / totalTok) * 100;
              return (
                <div key={c.label} style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <span style={{ width: 9, height: 9, background: c.color, flexShrink: 0, border: '1px solid var(--line)' }} />
                  <div>
                    <div style={{ fontSize: 11.5, color: 'var(--muted)' }}>{c.label}</div>
                    <div style={{ fontFamily: FONT_MONO, fontSize: 12 }}>
                      {formatTokens(c.value)} ({pct.toFixed(1)}%)
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </div>

      {/* Monthly Rhythm + Weekly Cadence */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: exportMode
            ? 'repeat(2, minmax(0, 1fr))'
            : 'repeat(auto-fit, minmax(min(320px, 100%), 1fr))',
          gap: 16,
        }}
      >
        <section style={{ border: '1px solid var(--line)', background: 'var(--surface)', padding: 18, minWidth: 0 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontFamily: FONT_MONO, fontSize: 11, letterSpacing: '0.1em', color: 'var(--muted)', textTransform: 'uppercase' }}>
              / Monthly Rhythm
            </span>
            <span style={{ fontFamily: FONT_MONO, fontSize: 11, color: 'var(--teal)' }}>
              Peak: {MONTH_NAMES[(report.peakMonth || 1) - 1]}
            </span>
          </div>

          <div
            className={exportMode ? undefined : 'tw-month-bars'}
            style={
              exportMode
                ? {
                    display: 'flex',
                    alignItems: 'flex-end',
                    gap: 6,
                    height: 140,
                    marginTop: 16,
                  }
                : undefined
            }
          >
            {report.months.map((m) => {
              const h = m.tokens > 0 ? Math.max(6, (m.tokens / maxMonth) * 116) : 4;
              const isSelected = m.month === selectedMonth;
              const barColor = isSelected
                ? 'var(--teal)'
                : m.month === report.peakMonth
                  ? 'var(--ink)'
                  : 'rgba(30,30,30,0.28)';

              if (exportMode) {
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
                      gap: 5,
                    }}
                  >
                    <div
                      style={{
                        width: '100%',
                        height: h,
                        background: barColor,
                      }}
                    />
                    <span
                      style={{
                        fontFamily: FONT_MONO,
                        fontSize: 9.5,
                        color: isSelected ? 'var(--teal)' : 'var(--muted)',
                      }}
                    >
                      {MONTH_SHORT[m.month - 1]}
                    </span>
                  </div>
                );
              }

              return (
                <button
                  key={m.month}
                  type="button"
                  onClick={() => onSelectMonth(m.month)}
                  style={{
                    flex: 1,
                    height: '100%',
                    border: 0,
                    background: 'transparent',
                    padding: 0,
                    cursor: 'pointer',
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'flex-end',
                    alignItems: 'center',
                    gap: 5,
                  }}
                >
                  <div
                    style={{
                      width: '100%',
                      height: h,
                      background: barColor,
                    }}
                  />
                  <span className="tw-month-label" style={{ color: isSelected ? 'var(--teal)' : 'var(--muted)' }}>
                    {MONTH_SHORT[m.month - 1]}
                  </span>
                </button>
              );
            })}
          </div>

          {activeMonth && (
            <div style={{ marginTop: 12, padding: '8px 10px', border: '1px solid var(--line)', background: 'var(--page)', fontFamily: FONT_MONO, fontSize: 11.5, display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 6 }}>
              <span>{MONTH_NAMES[activeMonth.month - 1]}</span>
              <span>
                {activeMonth.tokens > 0
                  ? `${formatTokens(activeMonth.tokens)} · ${formatCost(activeMonth.cost)} · ${activeMonth.activeDays}d · ${formatShortModel(activeMonth.topModel ?? '')}`
                  : 'No recorded activity'}
              </span>
            </div>
          )}
        </section>

        <section style={{ border: '1px solid var(--line)', background: 'var(--surface)', padding: 18, minWidth: 0 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontFamily: FONT_MONO, fontSize: 11, letterSpacing: '0.1em', color: 'var(--muted)', textTransform: 'uppercase' }}>
              / Weekly Cadence
            </span>
            <span style={{ fontFamily: FONT_MONO, fontSize: 11, color: 'var(--muted)' }}>
              {report.weekendShare.toFixed(1)}% weekend
            </span>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 9, marginTop: 16 }}>
            {report.weekdays.map((w) => {
              const isPeak = w.weekday === report.busiestWeekday;
              return (
                <div key={w.weekday} style={{ display: 'flex', alignItems: 'center', gap: 10, fontFamily: FONT_MONO, fontSize: 11 }}>
                  <span style={{ width: 32, color: isPeak ? 'var(--teal)' : 'var(--muted)' }}>{WEEKDAY_SHORT[w.weekday]}</span>
                  <div style={{ flex: 1, height: 10, background: 'rgba(30,30,30,0.09)' }}>
                    <div
                      style={{
                        width: `${(w.share / maxWeekday) * 100}%`,
                        height: '100%',
                        background: isPeak ? 'var(--teal)' : 'var(--ink)',
                        opacity: isPeak ? 1 : 0.65,
                      }}
                    />
                  </div>
                  <span style={{ width: 64, textAlign: 'right' }}>{formatTokens(w.tokens)}</span>
                  <span style={{ width: 42, textAlign: 'right', color: 'var(--muted)' }}>{w.share.toFixed(0)}%</span>
                </div>
              );
            })}
          </div>
        </section>
      </div>

      {/* Q1 -> Q4 Evolution */}
      <section style={{ border: '1px solid var(--line)', background: 'var(--surface)', padding: 18, minWidth: 0 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14, flexWrap: 'wrap', gap: 8 }}>
          <span style={{ fontFamily: FONT_MONO, fontSize: 11, letterSpacing: '0.1em', color: 'var(--muted)', textTransform: 'uppercase' }}>
            / Quarterly Evolution (Q1 → Q4)
          </span>
          {report.modelShift && (
            <span style={{ fontFamily: FONT_MONO, fontSize: 11.5, color: 'var(--teal)' }}>
              Q{report.modelShift.fromQuarter} {formatShortModel(report.modelShift.fromModel)} → Q
              {report.modelShift.toQuarter} {formatShortModel(report.modelShift.toModel)}
            </span>
          )}
        </div>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: exportMode
              ? 'repeat(4, minmax(0, 1fr))'
              : 'repeat(auto-fit, minmax(min(210px, 100%), 1fr))',
            gap: 10,
          }}
        >
          {report.quarters.map((q) => (
            <div key={q.quarter} style={{ padding: 14, border: '1px solid var(--line)', background: 'var(--page)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontFamily: FONT_MONO, fontSize: 11 }}>
                <span style={{ fontWeight: 600, color: 'var(--teal)' }}>Q{q.quarter}</span>
                <span style={{ color: 'var(--muted)' }}>{q.activeDays}d · {q.distinctModels} models</span>
              </div>
              <div style={{ fontSize: 26, fontWeight: 600, letterSpacing: '-0.035em', marginTop: 6 }}>
                {formatTokens(q.tokens)}
              </div>
              <div style={{ fontFamily: FONT_MONO, fontSize: 11, color: 'var(--muted)', marginTop: 2 }}>
                {formatCostFull(q.cost)}
              </div>
              <div style={{ borderTop: '1px solid var(--line)', marginTop: 10, paddingTop: 8, fontFamily: FONT_MONO, fontSize: 11 }}>
                <div>Model: {q.topModel ? formatShortModel(q.topModel.model) : '—'}</div>
                <div style={{ color: 'var(--muted)', marginTop: 2 }}>Client: {q.topClient?.client ?? '—'}</div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Top 10 Models + Clients & Top Days */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: exportMode
            ? 'repeat(2, minmax(0, 1fr))'
            : 'repeat(auto-fit, minmax(min(320px, 100%), 1fr))',
          gap: 16,
        }}
      >
        <section style={{ border: '1px solid var(--line)', background: 'var(--surface)', padding: 18, minWidth: 0 }}>
          <div style={{ fontFamily: FONT_MONO, fontSize: 11, letterSpacing: '0.1em', color: 'var(--muted)', textTransform: 'uppercase', marginBottom: 12 }}>
            / Top Models ({report.totals.distinctModels})
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 9 }}>
            {top10Models.map((m, idx) => (
              <div key={m.model} style={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontFamily: FONT_MONO, fontSize: 11.5, gap: 8 }}>
                  <span style={{ minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {idx + 1}. {m.model}
                  </span>
                  <span style={{ color: 'var(--muted)', flexShrink: 0 }}>
                    {formatTokens(m.tokens)} · {formatCost(m.cost)}
                  </span>
                </div>
                <div style={{ height: 5, background: 'rgba(30,30,30,0.08)' }}>
                  <div style={{ width: `${(m.tokens / maxModel) * 100}%`, height: '100%', background: idx === 0 ? 'var(--teal)' : 'var(--ink)' }} />
                </div>
              </div>
            ))}
          </div>
        </section>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 16, minWidth: 0 }}>
          <section style={{ border: '1px solid var(--line)', background: 'var(--surface)', padding: 18, minWidth: 0 }}>
            <div style={{ fontFamily: FONT_MONO, fontSize: 11, letterSpacing: '0.1em', color: 'var(--muted)', textTransform: 'uppercase', marginBottom: 10 }}>
              / Clients ({report.totals.distinctClients})
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              {report.clients.map((c) => (
                <div key={c.client} style={{ display: 'flex', justifyContent: 'space-between', fontFamily: FONT_MONO, fontSize: 11.5, padding: '5px 0', borderBottom: '1px solid var(--line)' }}>
                  <span>{c.client}</span>
                  <span>
                    {formatTokens(c.tokens)} <span style={{ color: 'var(--teal)' }}>({c.share.toFixed(1)}%)</span>
                  </span>
                </div>
              ))}
            </div>
          </section>

          <section style={{ border: '1px solid var(--line)', background: 'var(--surface)', padding: 18, minWidth: 0 }}>
            <div style={{ fontFamily: FONT_MONO, fontSize: 11, letterSpacing: '0.1em', color: 'var(--muted)', textTransform: 'uppercase', marginBottom: 10 }}>
              / Top 5 Record Days
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              {report.topDays.map((d, idx) => (
                <div key={d.date} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontFamily: FONT_MONO, fontSize: 11.5, padding: '6px 8px', background: idx === 0 ? 'rgba(196,232,23,0.28)' : 'var(--page)', border: '1px solid var(--line)' }}>
                  <div>
                    <div style={{ fontWeight: 600 }}>#{idx + 1} · {d.date}</div>
                    <div style={{ fontSize: 10.5, color: 'var(--muted)' }}>{formatShortModel(d.topModel)}</div>
                  </div>
                  <div style={{ textAlign: 'right' }}>
                    <div style={{ fontWeight: 600 }}>{formatTokens(d.tokens)}</div>
                    <div style={{ fontSize: 10.5, color: 'var(--muted)' }}>{formatCost(d.cost)}</div>
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>
      </div>

      {/* Milestones */}
      {report.totals.totalTokens > 0 && (
        <section style={{ border: '1px solid var(--line)', background: 'var(--surface)', padding: 18, minWidth: 0 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12, gap: 8 }}>
            <span style={{ fontFamily: FONT_MONO, fontSize: 11, letterSpacing: '0.1em', color: 'var(--muted)', textTransform: 'uppercase' }}>
              / {report.year} Token Milestones
            </span>
            <span style={{ fontFamily: FONT_MONO, fontSize: 11, color: 'var(--teal)' }}>
              {reachedCount}/{displayedThresholds.length} REACHED
            </span>
          </div>
          <div
            className={exportMode ? undefined : 'tw-milestone-grid'}
            style={
              exportMode
                ? {
                    display: 'grid',
                    gridTemplateColumns: 'repeat(5, minmax(0, 1fr))',
                    gap: 10,
                  }
                : undefined
            }
          >
            {displayedThresholds.map((threshold) => {
              const achieved = achievedByThreshold.get(threshold);
              if (achieved) {
                return (
                  <div
                    key={threshold}
                    style={{
                      padding: 12,
                      border: '1px solid var(--line)',
                      background: 'var(--page)',
                      display: 'flex',
                      flexDirection: 'column',
                      justifyContent: 'space-between',
                    }}
                  >
                    <div>
                      <div style={{ fontFamily: FONT_MONO, fontSize: 11, color: 'var(--teal)' }}>{achieved.date}</div>
                      <div style={{ fontSize: 22, fontWeight: 600, marginTop: 4, color: 'var(--ink)' }}>
                        {formatMilestoneThreshold(threshold)}
                      </div>
                    </div>
                    <div style={{ fontFamily: FONT_MONO, fontSize: 10.5, color: 'var(--muted)', marginTop: 6 }}>
                      Cum: {formatTokens(achieved.cumulativeTokens, 1)}
                    </div>
                  </div>
                );
              }

              const isNext = threshold === nextThreshold;
              const rawPct = (report.totals.totalTokens / threshold) * 100;
              const pctLabel =
                rawPct > 0 && rawPct < 1 ? '<1%' : `${Math.min(99, Math.floor(rawPct))}%`;
              const barWidth = Math.min(100, Math.max(0, rawPct));

              return (
                <div
                  key={threshold}
                  style={{
                    padding: 12,
                    border: '1px dashed var(--line-strong)',
                    background: 'transparent',
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'space-between',
                  }}
                >
                  <div>
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        fontFamily: FONT_MONO,
                        fontSize: 10.5,
                      }}
                    >
                      <span
                        style={{
                          color: isNext ? 'var(--teal)' : 'var(--quiet)',
                          letterSpacing: '0.06em',
                        }}
                      >
                        {isNext ? 'NEXT' : 'LOCKED'}
                      </span>
                      <span style={{ color: isNext ? 'var(--teal)' : 'var(--quiet)' }}>
                        {pctLabel}
                      </span>
                    </div>
                    <div
                      style={{
                        fontSize: 22,
                        fontWeight: 600,
                        marginTop: 4,
                        color: isNext ? 'var(--muted)' : 'var(--quiet)',
                      }}
                    >
                      {formatMilestoneThreshold(threshold)}
                    </div>
                  </div>
                  <div style={{ height: 4, background: 'rgba(30,30,30,0.08)', marginTop: 10 }}>
                    <div
                      style={{
                        width: `${barWidth}%`,
                        height: '100%',
                        background: isNext ? 'var(--teal)' : 'rgba(30,30,30,0.28)',
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {exportMode && (
        <footer
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            paddingTop: 10,
            borderTop: '1px solid var(--line)',
            fontFamily: FONT_MONO,
            fontSize: 10.5,
            color: 'var(--muted)',
          }}
        >
          <span>curated by token-wrapped.com</span>
          <span>UPDATED {report.asOfDate}</span>
        </footer>
      )}
    </>
  );

  if (exportMode) {
    return (
      <div
        style={{
          width: 1120,
          padding: 28,
          boxSizing: 'border-box',
          backgroundColor: '#eaeaea',
          backgroundImage: 'linear-gradient(rgb(30 30 30 / 0.018) 1px, transparent 1px)',
          backgroundSize: '100% 4px',
          color: '#1e1e1e',
          fontFamily: "'Instrument Sans', 'PingFang SC', 'Hiragino Sans GB', 'Noto Sans SC', sans-serif",
          display: 'flex',
          flexDirection: 'column',
          gap: 18,
        }}
      >
        {sections}
      </div>
    );
  }

  return sections;
}

export function TelemetryView({ report }: TelemetryViewProps) {
  const [selectedMonth, setSelectedMonth] = useState<number>(report.peakMonth || 11);
  const [exportBusy, setExportBusy] = useState(false);
  const [renderExportNode, setRenderExportNode] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const exportSheetRef = useRef<HTMLDivElement>(null);
  const toastTimerRef = useRef<number | null>(null);

  useEffect(() => {
    setSelectedMonth(report.peakMonth || 11);
  }, [report]);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  const flashToast = (msg: string) => {
    setToast(msg);
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
      toastTimerRef.current = null;
    }, 3200);
  };

  const handleDownloadPng = async () => {
    if (exportBusy) return;
    setExportBusy(true);
    setRenderExportNode(true);
    try {
      await new Promise<void>((resolve) => {
        requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
      });
      const node = exportSheetRef.current;
      if (!node) {
        throw new Error('Export sheet unavailable');
      }

      const width = 1120;
      const height = Math.ceil(node.scrollHeight);
      const scale = width * height * 4 <= 14_000_000 ? 2 : 1.5;

      await document.fonts.ready;
      const fontCss = await getEmbeddedFontCss();

      const blob = await domToBlob(node, {
        width,
        height,
        scale,
        type: 'image/png',
        font: {
          cssText: fontCss,
        },
        features: {
          fixSvgXmlDecode: true,
        },
        style: {
          position: 'static',
          left: '0',
          top: '0',
          opacity: '1',
          transform: 'none',
          margin: '0',
        },
      });
      if (!blob) throw new Error('PNG capture failed');

      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `token-wrapped-${report.isDemo ? 'demo' : report.user.username}-${report.year}-telemetry.png`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 10000);

      flashToast(
        `${Math.round(width * scale)}×${Math.round(height * scale)}px PNG downloaded`
      );
    } catch (err) {
      flashToast(err instanceof Error ? err.message : 'Export failed');
    } finally {
      setRenderExportNode(false);
      setExportBusy(false);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18, minWidth: 0 }}>
      {/* Top Action Toolbar */}
      <div className="tw-telemetry-toolbar">
        <div className="tw-telemetry-toolbar-meta">
          <span
            style={{
              fontFamily: FONT_MONO,
              fontSize: 10.5,
              letterSpacing: '0.08em',
              textTransform: 'uppercase',
              color: 'var(--muted)',
            }}
          >
            / {report.year} FULL TELEMETRY
          </span>
          <span
            style={{
              fontFamily: FONT_MONO,
              fontSize: toast ? 12 : 11.5,
              color: toast ? 'var(--teal)' : 'var(--muted)',
              overflowWrap: 'anywhere',
            }}
          >
            {toast
              ? toast
              : `${formatInt(report.totals.activeDays)} active days · ${report.totals.distinctModels} models · ${report.firstActiveDate} → ${report.lastActiveDate}`}
          </span>
        </div>

        <button
          type="button"
          className="tw-btn-primary tw-telemetry-download-btn"
          disabled={exportBusy}
          onClick={handleDownloadPng}
        >
          <Download size={15} />
          {exportBusy ? 'Rendering PNG...' : copy.exportPng}
        </button>
      </div>

      <TelemetrySheetContent
        report={report}
        selectedMonth={selectedMonth}
        onSelectMonth={setSelectedMonth}
      />

      {renderExportNode && (
        <div
          aria-hidden="true"
          style={{
            position: 'fixed',
            left: -99999,
            top: 0,
            width: 1120,
            pointerEvents: 'none',
          }}
        >
          <div ref={exportSheetRef} style={{ width: 1120 }}>
            <TelemetrySheetContent
              report={report}
              selectedMonth={selectedMonth}
              onSelectMonth={setSelectedMonth}
              exportMode
            />
          </div>
        </div>
      )}
    </div>
  );
}
