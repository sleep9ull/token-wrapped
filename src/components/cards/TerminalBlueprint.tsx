import type { CardRenderProps } from './cardRegistry';
import {
  FONT_MONO,
  FONT_SANS,
  formatCost,
  formatInt,
  formatShortModel,
  formatTokens,
  getStandingBadge,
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
}: {
  label: string;
  value: string;
  highlight?: boolean;
  accent: string;
  ink: string;
  line: string;
  isDark: boolean;
  surfaceBg: string;
}) {
  return (
    <div
      style={{
        flex: 1,
        minWidth: 0,
        padding: '9px 11px',
        border: `1px solid ${highlight ? accent : line}`,
        background: highlight ? accent : isDark ? 'rgba(255,255,255,0.03)' : surfaceBg,
        color: highlight ? (isDark ? '#141618' : '#F4F4F4') : ink,
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        height: 58,
      }}
    >
      <span style={{ ...typo.kicker, fontSize: 8.5, opacity: highlight ? 0.84 : 0.68, whiteSpace: 'nowrap' }}>{label}</span>
      <span
        style={{
          fontFamily: FONT_MONO,
          fontSize: value.length > 13 ? 12.5 : 15,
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

export function TerminalBlueprint({ report, theme }: CardRenderProps) {
  const accent = theme.accent;
  const gridLine = theme.isDark ? 'rgba(234,234,234,0.035)' : 'rgba(30,30,30,0.045)';
  const avatarSrc = resolveSafeAvatarSrc(report.user.avatarUrl, report.source, report.user.username);
  const badge = getStandingBadge(report);

  const bestMonth = MONTH_NAMES[(report.peakMonth || 1) - 1] ?? '—';
  const bestDay = WEEKDAY_NAMES[report.busiestWeekday] ?? '—';
  const leadModel = formatShortModel(report.models[0]?.model ?? '—');
  const secondary = report.models
    .slice(1, 4)
    .map((m) => formatShortModel(m.model).toUpperCase())
    .join(' · ');

  return (
    <div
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
          padding: '16px 18px 14px',
          position: 'relative',
          display: 'flex',
          flexDirection: 'column',
          gap: 12,
        }}
      >
        <FrameCrosshairs color={theme.plus} />

        {/* Header */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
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
                size={30}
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
            // {report.year} · {badge}
          </span>
        </div>

        {/* Hero Statement */}
        <div style={{ paddingTop: 4 }}>
          <div style={{ ...typo.mono, fontSize: 11, color: theme.muted }}>
            THIS YEAR I PROCESSED
          </div>
          <div
            style={{
              fontFamily: FONT_SANS,
              fontSize: 68,
              fontWeight: 600,
              letterSpacing: '-0.05em',
              lineHeight: 0.95,
              color: accent,
              marginTop: 4,
              whiteSpace: 'nowrap',
            }}
          >
            {formatTokens(report.totals.totalTokens)}
          </div>
          <div
            style={{
              fontFamily: FONT_SANS,
              fontSize: 22,
              fontWeight: 500,
              letterSpacing: '-0.025em',
              color: theme.ink,
              marginTop: 6,
              whiteSpace: 'nowrap',
            }}
          >
            tokens across {formatInt(report.totals.activeDays)} days.
          </div>
        </div>

        {/* 3x2 Telemetry Grid */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
          <div style={{ display: 'flex', gap: 7 }}>
            <SchematicBox
              label="Longest Streak"
              value={`${formatInt(report.longestStreak.days)} days`}
              highlight
              accent={accent}
              ink={theme.ink}
              line={theme.line}
              isDark={theme.isDark}
              surfaceBg={theme.bg}
            />
            <SchematicBox
              label="Est. Spend"
              value={formatCost(report.totals.totalCost)}
              accent={accent}
              ink={theme.ink}
              line={theme.line}
              isDark={theme.isDark}
              surfaceBg={theme.bg}
            />
          </div>
          <div style={{ display: 'flex', gap: 7 }}>
            <SchematicBox
              label="Peak Month"
              value={bestMonth}
              accent={accent}
              ink={theme.ink}
              line={theme.line}
              isDark={theme.isDark}
              surfaceBg={theme.bg}
            />
            <SchematicBox
              label="Peak Weekday"
              value={bestDay}
              accent={accent}
              ink={theme.ink}
              line={theme.line}
              isDark={theme.isDark}
              surfaceBg={theme.bg}
            />
          </div>
          <div style={{ display: 'flex', gap: 7 }}>
            <SchematicBox
              label="Lead Model"
              value={leadModel}
              accent={accent}
              ink={theme.ink}
              line={theme.line}
              isDark={theme.isDark}
              surfaceBg={theme.bg}
            />
            <SchematicBox
              label="Persona"
              value={report.persona.title}
              highlight
              accent={accent}
              ink={theme.ink}
              line={theme.line}
              isDark={theme.isDark}
              surfaceBg={theme.bg}
            />
          </div>
        </div>

        {secondary && (
          <div
            style={{
              ...typo.mono,
              fontSize: 9.5,
              color: theme.muted,
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
            }}
          >
            ALSO: {secondary}
          </div>
        )}

        {/* Matrix + Footer */}
        <div style={{ marginTop: 'auto', display: 'flex', flexDirection: 'column', gap: 10 }}>
          <TokenWallSvg report={report} theme={theme} width={310} gap={1.5} />
          <div
            style={{
              borderTop: `1px solid ${theme.line}`,
              paddingTop: 8,
              display: 'flex',
              justifyContent: 'space-between',
              gap: 8,
              ...typo.mono,
              fontSize: 9.5,
              color: theme.muted,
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
