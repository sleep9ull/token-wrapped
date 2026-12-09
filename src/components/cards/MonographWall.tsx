import type { CSSProperties } from 'react';
import type { CardRenderProps } from './cardRegistry';
import {
  buildYearWallGrid,
  FONT_MONO,
  FONT_SANS,
  formatCost,
  formatDateShort,
  formatDurationHours,
  formatInt,
  formatShortModel,
  formatTokens,
  MONTH_SHORT,
  resolveSafeAvatarSrc,
  typo,
  WEEKDAY_SHORT,
} from '../../theme/design';
import { ArchitecturalAvatar, FrameCrosshairs } from '../PlusMarks';
import { TokenWallSvg } from '../TokenWallSvg';

export const MONOGRAPH_W = 960;
export const MONOGRAPH_H = 600;

export function MonographWall({ report, theme, animate = false }: CardRenderProps) {
  const avatarSrc = resolveSafeAvatarSrc(report.user.avatarUrl, report.source, report.user.username);
  const topModels = report.models.slice(0, 4);
  const maxMonthTokens = Math.max(1, ...report.months.map((m) => m.tokens));
  const peakMonthShort = MONTH_SHORT[(report.peakMonth || 1) - 1] ?? '—';
  const peakDayShort = WEEKDAY_SHORT[report.busiestWeekday] ?? '—';
  const peakDayShare = report.weekdays[report.busiestWeekday]?.share ?? 0;
  const weekCols = Math.max(1, Math.ceil(buildYearWallGrid(report).length / 7));

  const activityTile =
    report.totals.activeTimeMs > 0
      ? {
          label: 'Active Time',
          value: formatDurationHours(report.totals.activeTimeMs),
          sub:
            report.totals.totalMessages > 0
              ? `${formatTokens(report.totals.totalMessages)} msgs`
              : `${formatInt(report.totals.activeDays)} days`,
        }
      : report.totals.totalMessages > 0
      ? {
          label: 'Messages',
          value: formatTokens(report.totals.totalMessages),
          sub: `${formatTokens(report.averages.tokensPerMessage)}/msg`,
        }
      : {
          label: 'Peak Week',
          value: formatTokens(report.busiestWeek.tokens),
          sub: formatDateShort(report.busiestWeek.startDate),
        };

  const statTiles = [
    {
      label: 'Daily Pace',
      value: `${formatTokens(report.averages.tokensPerActiveDay)}/d`,
      sub: `${formatCost(report.averages.costPerActiveDay)}/d`,
      accentValue: false,
    },
    {
      label: 'Record Day',
      value: formatTokens(report.busiestDay.tokens),
      sub: formatDateShort(report.busiestDay.date),
      accentValue: true,
    },
    {
      ...activityTile,
      accentValue: false,
    },
    {
      label: 'Weekend Share',
      value: `${report.weekendShare.toFixed(1)}%`,
      sub:
        report.streaksOverWeek > 0
          ? `${report.streaksOverWeek}× 7d+ streaks`
          : `~${formatTokens(report.scale.equivalentNovels)} novels`,
      accentValue: false,
    },
  ];

  const draftDelay = (ms: number): CSSProperties | undefined =>
    animate ? ({ '--d': `${ms}ms` } as CSSProperties) : undefined;

  return (
    <div
      className={animate ? 'tw-draft-sheet' : undefined}
      style={{
        width: MONOGRAPH_W,
        height: MONOGRAPH_H,
        backgroundColor: theme.bg,
        backgroundImage: `linear-gradient(${
          theme.isDark ? 'rgba(234,234,234,0.03)' : 'rgba(30,30,30,0.022)'
        } 1px, transparent 1px)`,
        backgroundSize: '100% 4px',
        color: theme.ink,
        padding: 24,
        boxSizing: 'border-box',
        position: 'relative',
        fontFamily: FONT_SANS,
      }}
    >
      {/* Inner Drafting Sheet Frame */}
      <div
        style={{
          width: '100%',
          height: '100%',
          background: theme.surface,
          border: `1px solid ${theme.line}`,
          position: 'relative',
          overflow: 'hidden',
          display: 'flex',
          flexDirection: 'column',
        }}
      >
        <FrameCrosshairs color={theme.plus} />
        {animate && (
          <div
            aria-hidden="true"
            className="tw-draft-scanline"
            style={{
              background: theme.accent,
              boxShadow: `0 -14px 24px 2px ${theme.accent}`,
            }}
          />
        )}

        {/* Row 1: Top Telemetry Header (42px) */}
        <div
          className={animate ? 'tw-draft-wipe' : undefined}
          style={{
            height: 42,
            padding: '0 22px',
            borderBottom: `1px solid ${theme.line}`,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 16,
            flexShrink: 0,
            ...draftDelay(40),
          }}
        >
          <div style={{ ...typo.kicker, fontSize: 11, color: theme.muted, whiteSpace: 'nowrap' }}>
            / {report.year} AI TOKEN YEAR WALL
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexShrink: 0 }}>
            <span style={{ ...typo.mono, fontSize: 11, color: theme.muted, whiteSpace: 'nowrap' }}>
              {report.totals.distinctClients} CLIENTS · {report.totals.distinctModels} MODELS
            </span>
            <span
              style={{
                ...typo.mono,
                fontSize: 11,
                fontWeight: 600,
                letterSpacing: '0.08em',
                padding: '5px 12px',
                background: theme.ink,
                color: theme.bg,
                whiteSpace: 'nowrap',
                flexShrink: 0,
              }}
            >
              {report.isDemo ? `${report.year} EDITION` : report.sourceLabel.toUpperCase()}
            </span>
          </div>
        </div>

        {/* Row 2: Identity + 3 KPI Columns (106px) */}
        <div
          style={{
            height: 106,
            borderBottom: `1px solid ${theme.line}`,
            display: 'grid',
            gridTemplateColumns: '1.65fr 1fr 0.9fr 0.9fr',
            flexShrink: 0,
          }}
        >
          {/* Identity */}
          <div
            className={animate ? 'tw-draft-rise' : undefined}
            style={{
              padding: '0 22px',
              borderRight: `1px solid ${theme.line}`,
              display: 'flex',
              alignItems: 'center',
              gap: 14,
              minWidth: 0,
              ...draftDelay(90),
            }}
          >
            {report.isDemo ? (
              <div style={{ minWidth: 0 }}>
                <div
                  style={{
                    fontSize: 26,
                    fontWeight: 500,
                    letterSpacing: '-0.035em',
                    lineHeight: 1.08,
                    color: theme.ink,
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap',
                  }}
                >
                  {report.persona.title}
                </div>
                <div
                  style={{
                    ...typo.mono,
                    fontSize: 10.5,
                    color: theme.accent,
                    marginTop: 6,
                    letterSpacing: '0.06em',
                    whiteSpace: 'nowrap',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                  }}
                >
                  {report.year} PREVIEW · DATA ONLY
                </div>
                <div
                  style={{
                    ...typo.mono,
                    fontSize: 10.5,
                    color: theme.muted,
                    marginTop: 2,
                    letterSpacing: '0.04em',
                    whiteSpace: 'nowrap',
                  }}
                >
                  {report.firstActiveDate} — {report.lastActiveDate}
                </div>
              </div>
            ) : (
              <>
                <ArchitecturalAvatar
                  src={avatarSrc}
                  initials={report.user.username.slice(0, 2).toUpperCase()}
                  size={58}
                  bg={theme.ink}
                  fg={theme.bg}
                  borderColor={theme.lineStrong}
                />
                <div style={{ width: 1, height: 50, background: theme.lineStrong, flexShrink: 0 }} />
                <div style={{ minWidth: 0 }}>
                  <div
                    style={{
                      fontSize: 30,
                      fontWeight: 500,
                      letterSpacing: '-0.035em',
                      lineHeight: 1.05,
                      color: theme.ink,
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    @{report.user.username}
                  </div>
                  <div
                    style={{
                      ...typo.mono,
                      fontSize: 10.5,
                      color: theme.accent,
                      marginTop: 6,
                      letterSpacing: '0.06em',
                      whiteSpace: 'nowrap',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                    }}
                  >
                    {report.persona.title.toUpperCase()}
                  </div>
                  <div
                    style={{
                      ...typo.mono,
                      fontSize: 10.5,
                      color: theme.muted,
                      marginTop: 2,
                      letterSpacing: '0.04em',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {report.firstActiveDate} — {report.lastActiveDate}
                  </div>
                </div>
              </>
            )}
          </div>

          {/* KPI 1: Total Tokens */}
          <div
            className={animate ? 'tw-draft-rise' : undefined}
            style={{
              padding: '16px 20px',
              borderRight: `1px solid ${theme.line}`,
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
              ...draftDelay(130),
            }}
          >
            <div style={{ ...typo.kicker, fontSize: 10, color: theme.muted, whiteSpace: 'nowrap' }}>Total Tokens</div>
            <div
              style={{
                fontSize: 36,
                fontWeight: 600,
                letterSpacing: '-0.04em',
                lineHeight: 1,
                color: theme.ink,
                whiteSpace: 'nowrap',
              }}
            >
              {formatTokens(report.totals.totalTokens)}
            </div>
          </div>

          {/* KPI 2: Est Spend */}
          <div
            className={animate ? 'tw-draft-rise' : undefined}
            style={{
              padding: '16px 20px',
              borderRight: `1px solid ${theme.line}`,
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
              ...draftDelay(170),
            }}
          >
            <div style={{ ...typo.kicker, fontSize: 10, color: theme.muted, whiteSpace: 'nowrap' }}>Est. Spend</div>
            <div
              style={{
                fontSize: 36,
                fontWeight: 600,
                letterSpacing: '-0.04em',
                lineHeight: 1,
                color: theme.ink,
                whiteSpace: 'nowrap',
              }}
            >
              {formatCost(report.totals.totalCost)}
            </div>
          </div>

          {/* KPI 3: Longest Streak */}
          <div
            className={animate ? 'tw-draft-rise' : undefined}
            style={{
              padding: '16px 20px',
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
              ...draftDelay(210),
            }}
          >
            <div style={{ ...typo.kicker, fontSize: 10, color: theme.muted, whiteSpace: 'nowrap' }}>Longest Streak</div>
            <div
              style={{
                fontSize: 36,
                fontWeight: 600,
                letterSpacing: '-0.04em',
                lineHeight: 1,
                color: theme.accent,
                whiteSpace: 'nowrap',
              }}
            >
              {formatInt(report.longestStreak.days)}d
            </div>
          </div>
        </div>

        {/* Row 3: Year Wall Matrix */}
        <div
          style={{
            padding: '13px 22px 13px',
            borderBottom: `1px solid ${theme.line}`,
            display: 'flex',
            flexDirection: 'column',
            gap: 10,
            flexShrink: 0,
          }}
        >
          <div
            className={animate ? 'tw-draft-wipe' : undefined}
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: 12,
              ...draftDelay(180),
            }}
          >
            <span style={{ ...typo.kicker, fontSize: 10, color: theme.muted, whiteSpace: 'nowrap' }}>
              / {weekCols}-Week Activity Matrix ({formatInt(report.totals.activeDays)} Active Days)
            </span>
            <div style={{ display: 'flex', alignItems: 'center', gap: 5, flexShrink: 0 }}>
              <span style={{ ...typo.mono, fontSize: 9.5, color: theme.muted, whiteSpace: 'nowrap' }}>LESS</span>
              {theme.levels.map((lv, i) => (
                <span
                  key={i}
                  style={{
                    width: 10,
                    height: 10,
                    background: lv,
                    border: `1px solid ${theme.line}`,
                    display: 'inline-block',
                  }}
                />
              ))}
              <span style={{ ...typo.mono, fontSize: 9.5, color: theme.muted, whiteSpace: 'nowrap' }}>MORE</span>
            </div>
          </div>

          <TokenWallSvg
            report={report}
            theme={theme}
            width={866}
            gap={2.6}
            animate={animate}
            animateBaseDelayMs={180}
          />
        </div>

        {/* Row 4: 4-Tile Telemetry Strip */}
        <div
          style={{
            height: 70,
            borderBottom: `1px solid ${theme.line}`,
            display: 'grid',
            gridTemplateColumns: 'repeat(4, minmax(0, 1fr))',
            flexShrink: 0,
          }}
        >
          {statTiles.map((tile, idx) => (
            <div
              key={tile.label}
              className={animate ? 'tw-draft-rise' : undefined}
              style={{
                padding: '11px 20px',
                borderRight: idx < statTiles.length - 1 ? `1px solid ${theme.line}` : undefined,
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                minWidth: 0,
                ...draftDelay(420 + idx * 55),
              }}
            >
              <div style={{ ...typo.kicker, fontSize: 10, color: theme.muted, whiteSpace: 'nowrap' }}>
                {tile.label}
              </div>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'baseline',
                  justifyContent: 'space-between',
                  gap: 8,
                  minWidth: 0,
                }}
              >
                <span
                  style={{
                    fontSize: 22,
                    fontWeight: 600,
                    letterSpacing: '-0.03em',
                    lineHeight: 1,
                    color: tile.accentValue ? theme.accent : theme.ink,
                    whiteSpace: 'nowrap',
                  }}
                >
                  {tile.value}
                </span>
                <span
                  style={{
                    ...typo.mono,
                    fontSize: 10.5,
                    color: theme.muted,
                    whiteSpace: 'nowrap',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                  }}
                >
                  {tile.sub}
                </span>
              </div>
            </div>
          ))}
        </div>

        {/* Row 5: Bottom 3-Column Ledger */}
        <div
          style={{
            flex: 1,
            display: 'grid',
            gridTemplateColumns: '1.25fr 1fr 1fr',
            minHeight: 0,
            borderBottom: `1px solid ${theme.line}`,
          }}
        >
          {/* Column 1: Top Models */}
          <div
            style={{
              padding: '13px 22px',
              borderRight: `1px solid ${theme.line}`,
              display: 'flex',
              flexDirection: 'column',
              gap: 10,
            }}
          >
            <div
              className={animate ? 'tw-draft-wipe' : undefined}
              style={{ ...typo.kicker, fontSize: 10, color: theme.muted, whiteSpace: 'nowrap', ...draftDelay(530) }}
            >
              Top Models
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              {topModels.map((m, idx) => (
                <div
                  key={m.model}
                  className={animate ? 'tw-draft-wipe' : undefined}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 10,
                    fontFamily: FONT_MONO,
                    fontSize: 12,
                    lineHeight: 1.35,
                    ...draftDelay(560 + idx * 55),
                  }}
                >
                  <span
                    style={{
                      color: theme.ink,
                      fontWeight: idx === 0 ? 600 : 400,
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {idx + 1}. {formatShortModel(m.model)}
                  </span>
                  <span style={{ color: idx === 0 ? theme.accent : theme.muted, flexShrink: 0, whiteSpace: 'nowrap' }}>
                    {formatTokens(m.tokens)} ({m.share.toFixed(0)}%)
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Column 2: 12-Month Elevation */}
          <div
            style={{
              padding: '13px 20px',
              borderRight: `1px solid ${theme.line}`,
              display: 'flex',
              flexDirection: 'column',
              gap: 10,
            }}
          >
            <div
              className={animate ? 'tw-draft-wipe' : undefined}
              style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, ...draftDelay(560) }}
            >
              <span style={{ ...typo.kicker, fontSize: 10, color: theme.muted, whiteSpace: 'nowrap' }}>Monthly Rhythm</span>
              <span style={{ ...typo.mono, fontSize: 10.5, color: theme.accent, whiteSpace: 'nowrap', flexShrink: 0 }}>
                Peak: {peakMonthShort}
              </span>
            </div>
            <div style={{ display: 'flex', alignItems: 'flex-end', gap: 4, flex: 1, minHeight: 68 }}>
              {report.months.map((m, mIdx) => {
                const h = m.tokens > 0 ? Math.max(4, (m.tokens / maxMonthTokens) * 66) : 3;
                const isPeak = m.month === report.peakMonth;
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
                      gap: 3,
                    }}
                  >
                    <div
                      className={animate ? 'tw-draft-bar-y' : undefined}
                      style={{
                        width: '100%',
                        height: h,
                        background: isPeak ? theme.accent : theme.ink,
                        opacity: isPeak ? 1 : m.tokens > 0 ? 0.35 : 0.1,
                        ...draftDelay(580 + mIdx * 28),
                      }}
                    />
                  </div>
                );
              })}
            </div>
          </div>

          {/* Column 3: Cache & Cadence */}
          <div
            style={{
              padding: '13px 20px',
              display: 'flex',
              flexDirection: 'column',
              gap: 10,
            }}
          >
            <div
              className={animate ? 'tw-draft-wipe' : undefined}
              style={{ ...typo.kicker, fontSize: 10, color: theme.muted, whiteSpace: 'nowrap', ...draftDelay(600) }}
            >
              Cache & Cadence
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6, ...typo.mono, fontSize: 12, lineHeight: 1.35 }}>
              <div
                className={animate ? 'tw-draft-wipe' : undefined}
                style={{ display: 'flex', justifyContent: 'space-between', gap: 8, ...draftDelay(645) }}
              >
                <span style={{ color: theme.muted, whiteSpace: 'nowrap', flexShrink: 0 }}>Cache hit</span>
                <span style={{ color: theme.accent, fontWeight: 600, whiteSpace: 'nowrap', flexShrink: 0 }}>
                  {report.cache.cacheHitRate.toFixed(1)}% ({report.cache.reuseMultiplier.toFixed(1)}×)
                </span>
              </div>
              <div
                className={animate ? 'tw-draft-wipe' : undefined}
                style={{ display: 'flex', justifyContent: 'space-between', gap: 8, ...draftDelay(690) }}
              >
                <span style={{ color: theme.muted, whiteSpace: 'nowrap', flexShrink: 0 }}>Est. saved</span>
                <span style={{ color: theme.ink, whiteSpace: 'nowrap', flexShrink: 0 }}>{formatCost(report.cache.estimatedSavingsUsd)}</span>
              </div>
              <div
                className={animate ? 'tw-draft-wipe' : undefined}
                style={{ display: 'flex', justifyContent: 'space-between', gap: 8, ...draftDelay(735) }}
              >
                <span style={{ color: theme.muted, whiteSpace: 'nowrap', flexShrink: 0 }}>Peak day</span>
                <span style={{ color: theme.ink, whiteSpace: 'nowrap', flexShrink: 0 }}>
                  {peakDayShort} ({peakDayShare.toFixed(0)}%)
                </span>
              </div>
              <div
                className={animate ? 'tw-draft-wipe' : undefined}
                style={{ display: 'flex', justifyContent: 'space-between', gap: 8, ...draftDelay(780) }}
              >
                <span style={{ color: theme.muted, whiteSpace: 'nowrap', flexShrink: 0 }}>Lead client</span>
                <span style={{ color: theme.ink, whiteSpace: 'nowrap', flexShrink: 0 }}>{report.clients[0]?.client ?? '—'}</span>
              </div>
            </div>
          </div>
        </div>

        {/* Row 6: Colophon Footer (34px) */}
        <div
          className={animate ? 'tw-draft-wipe' : undefined}
          style={{
            height: 34,
            padding: '0 22px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 16,
            ...typo.mono,
            fontSize: 10.5,
            color: theme.muted,
            flexShrink: 0,
            ...draftDelay(820),
          }}
        >
          <span style={{ whiteSpace: 'nowrap' }}>
            {report.isDemo
              ? 'token-wrapped.com'
              : `token-wrapped.com/u/${report.source}/${report.user.username}`}
          </span>
          <span style={{ whiteSpace: 'nowrap', flexShrink: 0 }}>UPDATED {report.asOfDate}</span>
        </div>
      </div>
    </div>
  );
}
