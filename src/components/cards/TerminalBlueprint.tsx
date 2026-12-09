import type { CSSProperties } from 'react';
import type { CardRenderProps } from './cardRegistry';
import {
  FONT_MONO,
  FONT_SANS,
  formatCost,
  formatDateShort,
  formatDurationHours,
  formatInt,
  formatShortModel,
  formatTokens,
  MONTH_NAMES,
  resolveSafeAvatarSrc,
  typo,
  WEEKDAY_NAMES,
} from '../../theme/design';
import { ArchitecturalAvatar, FrameCrosshairs } from '../PlusMarks';
import { TokenWallSvg } from '../TokenWallSvg';

export const PORTRAIT_W = 380;
export const PORTRAIT_H = 675;

function SchematicBox({
  label,
  value,
  highlight = false,
  accent,
  ink,
  line,
  isDark,
  surfaceBg,
  animateClass,
  delayMs,
}: {
  label: string;
  value: string;
  highlight?: boolean;
  accent: string;
  ink: string;
  line: string;
  isDark: boolean;
  surfaceBg: string;
  animateClass?: string;
  delayMs?: number;
}) {
  return (
    <div
      className={animateClass}
      style={{
        flex: 1,
        minWidth: 0,
        padding: '8px 10px',
        border: `1px solid ${highlight ? accent : line}`,
        background: highlight ? accent : isDark ? 'rgba(255,255,255,0.03)' : surfaceBg,
        color: highlight ? (isDark ? '#141618' : '#F4F4F4') : ink,
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        height: 58,
        boxSizing: 'border-box',
        ...(delayMs !== undefined ? ({ '--d': `${delayMs}ms` } as CSSProperties) : {}),
      }}
    >
      <span style={{ ...typo.kicker, fontSize: 8.5, opacity: highlight ? 0.84 : 0.68, whiteSpace: 'nowrap' }}>{label}</span>
      <span
        style={{
          fontFamily: FONT_MONO,
          fontSize: value.length > 13 ? 11.5 : 14.5,
          fontWeight: 600,
          overflow: 'hidden',
          textOverflow: 'ellipsis',
          whiteSpace: 'nowrap',
        }}
      >
        {value}
      </span>
    </div>
  );
}

export function TerminalBlueprint({ report, theme, animate = false }: CardRenderProps) {
  const accent = theme.accent;
  const gridLine = theme.isDark ? 'rgba(234,234,234,0.035)' : 'rgba(30,30,30,0.045)';
  const avatarSrc = resolveSafeAvatarSrc(report.user.avatarUrl, report.source, report.user.username);
  const draftDelay = (ms: number): CSSProperties | undefined =>
    animate ? ({ '--d': `${ms}ms` } as CSSProperties) : undefined;

  const bestMonth = MONTH_NAMES[(report.peakMonth || 1) - 1] ?? '—';
  const bestDay = WEEKDAY_NAMES[report.busiestWeekday] ?? '—';
  const leadModel = formatShortModel(report.models[0]?.model ?? '—');
  const dailyPace = `${formatTokens(report.averages.tokensPerActiveDay)}/d`;
  const recordDay = `${formatTokens(report.busiestDay.tokens)} · ${formatDateShort(report.busiestDay.date)}`;
  const cacheHit =
    report.cache.estimatedSavingsUsd > 0
      ? `${report.cache.cacheHitRate.toFixed(1)}% · ${formatCost(report.cache.estimatedSavingsUsd)}`
      : `${report.cache.cacheHitRate.toFixed(1)}%`;

  const activityTile =
    report.totals.activeTimeMs > 0
      ? { label: 'Active Time', value: formatDurationHours(report.totals.activeTimeMs) }
      : report.totals.totalMessages > 0
      ? { label: 'Messages', value: formatTokens(report.totals.totalMessages) }
      : report.clients[0]?.client
      ? { label: 'Lead Client', value: report.clients[0].client }
      : { label: 'Weekend Share', value: `${report.weekendShare.toFixed(1)}%` };

  const tiles: Array<{ label: string; value: string; highlight?: boolean }> = [
    { label: 'Longest Streak', value: `${formatInt(report.longestStreak.days)} days`, highlight: true },
    { label: 'Est. Spend', value: formatCost(report.totals.totalCost) },
    { label: 'Peak Month', value: bestMonth },
    { label: 'Peak Weekday', value: bestDay },
    { label: 'Daily Pace', value: dailyPace },
    { label: 'Record Day', value: recordDay },
    { label: 'Cache Hit', value: cacheHit },
    activityTile,
    { label: 'Lead Model', value: leadModel },
    { label: 'Persona', value: report.persona.title, highlight: true },
  ];

  const secondary = report.models
    .slice(1, 4)
    .map((m) => formatShortModel(m.model).toUpperCase())
    .join(' · ');

  return (
    <div
      className={animate ? 'tw-draft-sheet' : undefined}
      style={{
        width: PORTRAIT_W,
        height: PORTRAIT_H,
        backgroundColor: theme.isDark ? '#111315' : theme.bg,
        backgroundImage: `linear-gradient(${gridLine} 1px, transparent 1px), linear-gradient(90deg, ${gridLine} 1px, transparent 1px)`,
        backgroundSize: '20px 20px',
        color: theme.ink,
        padding: 16,
        boxSizing: 'border-box',
        fontFamily: FONT_SANS,
      }}
    >
      <div
        style={{
          width: '100%',
          height: '100%',
          background: theme.isDark ? 'rgba(20, 22, 24, 0.92)' : theme.surface,
          border: `1px solid ${theme.lineStrong}`,
          padding: '15px 16px 13px',
          boxSizing: 'border-box',
          position: 'relative',
          overflow: 'hidden',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          gap: 8,
        }}
      >
        <FrameCrosshairs color={theme.plus} />
        {animate && (
          <div
            aria-hidden="true"
            className="tw-draft-scanline"
            style={{
              background: accent,
              boxShadow: `0 -14px 24px 2px ${accent}`,
            }}
          />
        )}

        {/* Header */}
        <div
          className={animate ? 'tw-draft-wipe' : undefined}
          style={{
            minHeight: 28,
            paddingBottom: 9,
            borderBottom: `1px solid ${theme.line}`,
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            ...draftDelay(40),
          }}
        >
          {report.isDemo ? (
            <span
              style={{
                ...typo.mono,
                fontSize: 11.5,
                color: theme.ink,
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
              }}
            >
              {report.persona.title.toUpperCase()}
            </span>
          ) : (
            <div style={{ display: 'flex', alignItems: 'center', gap: 9, minWidth: 0 }}>
              <ArchitecturalAvatar
                src={avatarSrc}
                initials={report.user.username.slice(0, 2).toUpperCase()}
                size={28}
                bg={accent}
                fg={theme.isDark ? '#141618' : '#F4F4F4'}
                borderColor={theme.lineStrong}
              />
              <span
                style={{
                  ...typo.mono,
                  fontSize: 11.5,
                  color: theme.ink,
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                }}
              >
                @{report.user.username}
              </span>
            </div>
          )}
          <span style={{ ...typo.mono, fontSize: 10.5, color: accent, whiteSpace: 'nowrap', flexShrink: 0 }}>
            // {report.year} WRAPPED
          </span>
        </div>

        {/* Hero Statement */}
        <div>
          <div
            className={animate ? 'tw-draft-wipe' : undefined}
            style={{ ...typo.mono, fontSize: 10.5, lineHeight: 1.2, color: theme.muted, ...draftDelay(80) }}
          >
            THIS YEAR I PROCESSED
          </div>
          <div
            className={animate ? 'tw-draft-rise' : undefined}
            style={{
              fontFamily: FONT_SANS,
              fontSize: 60,
              fontWeight: 600,
              letterSpacing: '-0.05em',
              lineHeight: 0.94,
              color: accent,
              marginTop: 4,
              whiteSpace: 'nowrap',
              ...draftDelay(120),
            }}
          >
            {formatTokens(report.totals.totalTokens)}
          </div>
          <div
            className={animate ? 'tw-draft-wipe' : undefined}
            style={{
              fontFamily: FONT_SANS,
              fontSize: 19,
              fontWeight: 500,
              letterSpacing: '-0.025em',
              lineHeight: 1.2,
              color: theme.ink,
              marginTop: 5,
              whiteSpace: 'nowrap',
              ...draftDelay(175),
            }}
          >
            tokens across {formatInt(report.totals.activeDays)} days.
          </div>
        </div>

        {/* 5x2 Telemetry Grid + Secondary Models */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 8 }}>
            {tiles.map((tile, idx) => (
              <SchematicBox
                key={tile.label}
                label={tile.label}
                value={tile.value}
                highlight={tile.highlight}
                accent={accent}
                ink={theme.ink}
                line={theme.line}
                isDark={theme.isDark}
                surfaceBg={theme.bg}
                animateClass={animate ? 'tw-draft-rise' : undefined}
                delayMs={animate ? 230 + idx * 35 : undefined}
              />
            ))}
          </div>

          {secondary && (
            <div
              className={animate ? 'tw-draft-wipe' : undefined}
              style={{
                ...typo.mono,
                fontSize: 9.5,
                lineHeight: 1.25,
                color: theme.muted,
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
                ...draftDelay(545),
              }}
            >
              ALSO: {secondary}
            </div>
          )}
        </div>

        {/* Matrix + Footer */}
        <div
          style={{
            borderTop: `1px solid ${theme.line}`,
            paddingTop: 9,
            display: 'flex',
            flexDirection: 'column',
            gap: 8,
          }}
        >
          <div
            className={animate ? 'tw-draft-wipe' : undefined}
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: 8,
              ...draftDelay(520),
            }}
          >
            <span style={{ ...typo.kicker, fontSize: 8.5, color: theme.muted, whiteSpace: 'nowrap' }}>
              / {report.year} ACTIVITY MATRIX
            </span>
            <div style={{ display: 'flex', alignItems: 'center', gap: 3, flexShrink: 0 }}>
              <span style={{ ...typo.mono, fontSize: 8, color: theme.muted, whiteSpace: 'nowrap' }}>LESS</span>
              {theme.levels.map((lv, i) => (
                <span
                  key={i}
                  style={{
                    width: 7,
                    height: 7,
                    background: lv,
                    border: `1px solid ${theme.line}`,
                    display: 'inline-block',
                  }}
                />
              ))}
              <span style={{ ...typo.mono, fontSize: 8, color: theme.muted, whiteSpace: 'nowrap' }}>MORE</span>
            </div>
          </div>
          <TokenWallSvg
            report={report}
            theme={theme}
            width={314}
            gap={1.5}
            animate={animate}
            animateBaseDelayMs={520}
          />
          <div
            className={animate ? 'tw-draft-wipe' : undefined}
            style={{
              borderTop: `1px solid ${theme.line}`,
              paddingTop: 7,
              lineHeight: 1.2,
              display: 'flex',
              justifyContent: 'space-between',
              gap: 8,
              ...typo.mono,
              fontSize: 9.5,
              color: theme.muted,
              ...draftDelay(840),
            }}
          >
            <span style={{ whiteSpace: 'nowrap' }}>token-wrapped.com</span>
            <span style={{ whiteSpace: 'nowrap' }}>{report.sourceLabel} · {report.year}</span>
          </div>
        </div>
      </div>
    </div>
  );
}
