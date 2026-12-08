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
  WALL_THEMES,
  WEEKDAY_NAMES,
} from '../../theme/design';
import { ArchitecturalAvatar, FrameCrosshairs } from '../PlusMarks';
import { TokenWallSvg } from '../TokenWallSvg';
import { PORTRAIT_H, PORTRAIT_W } from './SpecimenCard';

function SchematicBox({
  label,
  value,
  highlight = false,
  accent,
  ink,
  line,
}: {
  label: string;
  value: string;
  highlight?: boolean;
  accent: string;
  ink: string;
  line: string;
}) {
  return (
    <div
      style={{
        flex: 1,
        minWidth: 0,
        padding: '9px 11px',
        border: `1px solid ${highlight ? accent : line}`,
        background: highlight ? accent : 'rgba(255,255,255,0.03)',
        color: highlight ? '#141618' : ink,
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        height: 58,
      }}
    >
      <span style={{ ...typo.kicker, fontSize: 8.5, opacity: highlight ? 0.78 : 0.62, whiteSpace: 'nowrap' }}>{label}</span>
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
  // Terminal Blueprint uses Carbon palette unless user picks Chartreuse/Sheet, staying dark schematic
  const darkTheme = theme.isDark ? theme : WALL_THEMES.carbon;
  const accent = theme.id === 'paper' ? '#38BDF8' : theme.id === 'sheet' ? '#C4E817' : darkTheme.accent;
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
        backgroundColor: '#111315',
        backgroundImage:
          'linear-gradient(rgba(234,234,234,0.035) 1px, transparent 1px), linear-gradient(90deg, rgba(234,234,234,0.035) 1px, transparent 1px)',
        backgroundSize: '20px 20px',
        color: '#EAEAEA',
        padding: 16,
        boxSizing: 'border-box',
        fontFamily: FONT_SANS,
      }}
    >
      <div
        style={{
          width: '100%',
          height: '100%',
          background: 'rgba(20, 22, 24, 0.92)',
          border: '1px solid rgba(234,234,234,0.18)',
          padding: '16px 18px 14px',
          position: 'relative',
          display: 'flex',
          flexDirection: 'column',
          gap: 12,
        }}
      >
        <FrameCrosshairs color={accent} />

        {/* Header */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          {report.isDemo ? (
            <span
              style={{
                ...typo.mono,
                fontSize: 11.5,
                color: '#EAEAEA',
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
                fg="#141618"
                borderColor="rgba(234,234,234,0.22)"
              />
              <span
                style={{
                  ...typo.mono,
                  fontSize: 11.5,
                  color: '#EAEAEA',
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
          <div style={{ ...typo.mono, fontSize: 11, color: 'rgba(234,234,234,0.62)' }}>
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
              color: '#EAEAEA',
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
              ink="#EAEAEA"
              line="rgba(234,234,234,0.18)"
            />
            <SchematicBox
              label="Est. Spend"
              value={formatCost(report.totals.totalCost)}
              accent={accent}
              ink="#EAEAEA"
              line="rgba(234,234,234,0.18)"
            />
          </div>
          <div style={{ display: 'flex', gap: 7 }}>
            <SchematicBox
              label="Peak Month"
              value={bestMonth}
              accent={accent}
              ink="#EAEAEA"
              line="rgba(234,234,234,0.18)"
            />
            <SchematicBox
              label="Peak Weekday"
              value={bestDay}
              accent={accent}
              ink="#EAEAEA"
              line="rgba(234,234,234,0.18)"
            />
          </div>
          <div style={{ display: 'flex', gap: 7 }}>
            <SchematicBox
              label="Lead Model"
              value={leadModel}
              accent={accent}
              ink="#EAEAEA"
              line="rgba(234,234,234,0.18)"
            />
            <SchematicBox
              label="Persona"
              value={report.persona.title}
              highlight
              accent={accent}
              ink="#EAEAEA"
              line="rgba(234,234,234,0.18)"
            />
          </div>
        </div>

        {secondary && (
          <div
            style={{
              ...typo.mono,
              fontSize: 9.5,
              color: 'rgba(234,234,234,0.62)',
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
          <TokenWallSvg report={report} theme={darkTheme} width={310} gap={1.5} />
          <div
            style={{
              borderTop: '1px solid rgba(234,234,234,0.16)',
              paddingTop: 8,
              display: 'flex',
              justifyContent: 'space-between',
              gap: 8,
              ...typo.mono,
              fontSize: 9.5,
              color: 'rgba(234,234,234,0.58)',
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
