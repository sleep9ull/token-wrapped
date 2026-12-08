import { useState } from 'react';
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
import { FrameCrosshairs } from './PlusMarks';
import { TokenWallSvg } from './TokenWallSvg';

interface TelemetryViewProps {
  report: YearWallReport;
}

export function TelemetryView({ report }: TelemetryViewProps) {
  const [selectedMonth, setSelectedMonth] = useState<number>(report.peakMonth || 11);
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

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18, minWidth: 0 }}>
      {/* Top 4 KPI Strip */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(min(210px, 100%), 1fr))',
          border: '1px solid var(--line-strong)',
          background: 'var(--surface)',
          position: 'relative',
          minWidth: 0,
        }}
      >
        <FrameCrosshairs />
        <div className="tw-kpi-cell" style={{ padding: 18, borderRight: '1px solid var(--line)', borderBottom: '1px solid var(--line)', minWidth: 0 }}>
          <div style={{ fontFamily: FONT_MONO, fontSize: 10.5, letterSpacing: '0.1em', color: 'var(--muted)' }}>
            TOTAL TOKENS
          </div>
          <div style={{ fontSize: 34, fontWeight: 600, letterSpacing: '-0.04em', marginTop: 6 }}>
            {formatTokens(report.totals.totalTokens)}
          </div>
          <div style={{ fontFamily: FONT_MONO, fontSize: 11, color: 'var(--muted)', marginTop: 4 }}>
            {formatInt(report.totals.totalMessages)} msgs · {formatTokens(report.averages.tokensPerActiveDay)}/day
          </div>
        </div>

        <div className="tw-kpi-cell" style={{ padding: 18, borderRight: '1px solid var(--line)', borderBottom: '1px solid var(--line)', minWidth: 0 }}>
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

        <div className="tw-kpi-cell" style={{ padding: 18, borderRight: '1px solid var(--line)', borderBottom: '1px solid var(--line)', minWidth: 0 }}>
          <div style={{ fontFamily: FONT_MONO, fontSize: 10.5, letterSpacing: '0.1em', color: 'var(--muted)' }}>
            LONGEST STREAK
          </div>
          <div style={{ fontSize: 34, fontWeight: 600, letterSpacing: '-0.04em', color: 'var(--teal)', marginTop: 6 }}>
            {formatInt(report.longestStreak.days)}d
          </div>
          <div style={{ fontFamily: FONT_MONO, fontSize: 11, color: 'var(--muted)', marginTop: 4 }}>
            {formatDateShort(report.longestStreak.startDate)} → {formatDateShort(report.longestStreak.endDate)}
          </div>
        </div>

        <div style={{ padding: 18, borderBottom: '1px solid var(--line)' }}>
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
            / {report.year} Interactive Activity Matrix
          </span>
          <span style={{ fontFamily: FONT_MONO, fontSize: 11, color: 'var(--teal)' }}>
            {report.firstActiveDate} → {report.lastActiveDate}
          </span>
        </div>
        <div style={{ overflowX: 'auto', maxWidth: '100%' }}>
          <TokenWallSvg report={report} theme={theme} width={1040} gap={3.2} interactive fluid />
        </div>
      </section>

      {/* Composition + Persona */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(300px, 100%), 1fr))', gap: 16 }}>
        <section style={{ border: '1px solid var(--line)', background: 'var(--surface)', padding: 18, minWidth: 0 }}>
          <div style={{ fontFamily: FONT_MONO, fontSize: 11, letterSpacing: '0.1em', color: 'var(--muted)', textTransform: 'uppercase' }}>
            / 2026 Persona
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

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(125px, 100%), 1fr))', gap: 10, marginTop: 14 }}>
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
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(320px, 100%), 1fr))', gap: 16 }}>
        <section style={{ border: '1px solid var(--line)', background: 'var(--surface)', padding: 18, minWidth: 0 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontFamily: FONT_MONO, fontSize: 11, letterSpacing: '0.1em', color: 'var(--muted)', textTransform: 'uppercase' }}>
              / Monthly Rhythm
            </span>
            <span style={{ fontFamily: FONT_MONO, fontSize: 11, color: 'var(--teal)' }}>
              Peak: {MONTH_NAMES[(report.peakMonth || 1) - 1]}
            </span>
          </div>

          <div className="tw-month-bars">
            {report.months.map((m) => {
              const h = m.tokens > 0 ? Math.max(6, (m.tokens / maxMonth) * 116) : 4;
              const isSelected = m.month === selectedMonth;
              return (
                <button
                  key={m.month}
                  type="button"
                  onClick={() => setSelectedMonth(m.month)}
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
                      background: isSelected ? 'var(--teal)' : m.month === report.peakMonth ? 'var(--ink)' : 'rgba(30,30,30,0.28)',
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

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(210px, 100%), 1fr))', gap: 10 }}>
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
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(320px, 100%), 1fr))', gap: 16 }}>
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
      {report.milestones.length > 0 && (
        <section style={{ border: '1px solid var(--line)', background: 'var(--surface)', padding: 18, minWidth: 0 }}>
          <div style={{ fontFamily: FONT_MONO, fontSize: 11, letterSpacing: '0.1em', color: 'var(--muted)', textTransform: 'uppercase', marginBottom: 12 }}>
            / {report.year} Token Milestones
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(180px, 100%), 1fr))', gap: 10 }}>
            {report.milestones.map((m) => (
              <div key={m.threshold} style={{ padding: 12, border: '1px solid var(--line)', background: 'var(--page)' }}>
                <div style={{ fontFamily: FONT_MONO, fontSize: 11, color: 'var(--teal)' }}>{m.date}</div>
                <div style={{ fontSize: 22, fontWeight: 600, marginTop: 4 }}>{formatTokens(m.threshold, 0)}</div>
                <div style={{ fontFamily: FONT_MONO, fontSize: 10.5, color: 'var(--muted)', marginTop: 2 }}>
                  Cum: {formatTokens(m.cumulativeTokens, 1)}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
