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

function RuledStat({
  label,
  value,
  theme,
  last = false,
  accentValue = false,
}: {
  label: string;
  value: string;
  theme: CardRenderProps['theme'];
  last?: boolean;
  accentValue?: boolean;
}) {
  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'baseline',
        justifyContent: 'space-between',
        gap: 10,
        padding: '11px 0',
        borderBottom: last ? 'none' : `1px solid ${theme.lineStrong}`,
      }}
    >
      <span style={{ ...typo.kicker, fontSize: 10, color: theme.muted, whiteSpace: 'nowrap' }}>{label}</span>
      <span
        style={{
          fontFamily: FONT_SANS,
          fontSize: 38,
          fontWeight: 600,
          letterSpacing: '-0.04em',
          lineHeight: 0.96,
          color: accentValue ? theme.accent : theme.ink,
          whiteSpace: 'nowrap',
        }}
      >
        {value}
      </span>
    </div>
  );
}

export function SpecimenCard({ report, theme }: CardRenderProps) {
  const avatarSrc = resolveSafeAvatarSrc(report.user.avatarUrl, report.source, report.user.username);
  const badge = getStandingBadge(report);
  const topModels = report.models.slice(0, 4);
  const bestMonth = MONTH_NAMES[(report.peakMonth || 1) - 1] ?? '—';
  const bestDay = WEEKDAY_NAMES[report.busiestWeekday] ?? '—';
  const leadClient = report.clients[0]?.client ?? '—';

  return (
    <div
      style={{
        width: PORTRAIT_W,
        height: PORTRAIT_H,
        backgroundColor: theme.bg,
        backgroundImage: `linear-gradient(${
          theme.isDark ? 'rgba(234,234,234,0.03)' : 'rgba(30,30,30,0.022)'
        } 1px, transparent 1px)`,
        backgroundSize: '100% 4px',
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
          background: theme.surface,
          border: `1px solid ${theme.line}`,
          padding: '18px 18px 14px',
          position: 'relative',
          display: 'flex',
          flexDirection: 'column',
          gap: 14,
        }}
      >
        <FrameCrosshairs color={theme.plus} />

        {/* Top Kicker Row */}
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            borderBottom: `1px solid ${theme.line}`,
            paddingBottom: 10,
          }}
        >
          <span style={{ ...typo.kicker, fontSize: 10, color: theme.muted, whiteSpace: 'nowrap' }}>
            / SPECIMEN {report.year}
          </span>
          <span
            style={{
              ...typo.mono,
              fontSize: 10,
              fontWeight: 600,
              padding: '4px 9px',
              background: theme.ink,
              color: theme.bg,
              letterSpacing: '0.06em',
              whiteSpace: 'nowrap',
              flexShrink: 0,
            }}
          >
            {badge}
          </span>
        </div>

        {/* Identity Row */}
        {report.isDemo ? (
          <div style={{ minWidth: 0 }}>
            <div
              style={{
                fontSize: 22,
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
            <div style={{ ...typo.mono, fontSize: 10, color: theme.accent, marginTop: 4, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
              {report.firstActiveDate} — {report.lastActiveDate}
            </div>
          </div>
        ) : (
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <ArchitecturalAvatar
              src={avatarSrc}
              initials={report.user.username.slice(0, 2).toUpperCase()}
              size={54}
              bg={theme.ink}
              fg={theme.bg}
              borderColor={theme.lineStrong}
            />
            <div style={{ width: 1, height: 46, background: theme.lineStrong, flexShrink: 0 }} />
            <div style={{ minWidth: 0 }}>
              <div
                style={{
                  fontSize: 24,
                  fontWeight: 500,
                  letterSpacing: '-0.035em',
                  lineHeight: 1.08,
                  color: theme.ink,
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                }}
              >
                @{report.user.username}
              </div>
              <div style={{ ...typo.mono, fontSize: 10, color: theme.accent, marginTop: 4, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                {report.persona.title.toUpperCase()}
              </div>
            </div>
          </div>
        )}

        {/* Heatmap Matrix */}
        <div style={{ padding: '10px 0', borderTop: `1px solid ${theme.line}`, borderBottom: `1px solid ${theme.line}` }}>
          <TokenWallSvg report={report} theme={theme} width={310} gap={1.5} />
        </div>

        {/* 2-Column Editorial Split */}
        <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 0.8fr', gap: 14 }}>
          <div style={{ minWidth: 0, display: 'flex', flexDirection: 'column', gap: 4 }}>
            <div style={{ ...typo.kicker, fontSize: 9.5, color: theme.muted, marginBottom: 2 }}>
              Top Models
            </div>
            {topModels.map((m, idx) => (
              <div
                key={m.model}
                style={{
                  fontFamily: FONT_MONO,
                  fontSize: 11.5,
                  color: theme.ink,
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                }}
              >
                <span style={{ color: theme.muted }}>{idx + 1}. </span>
                {formatShortModel(m.model)}
              </div>
            ))}
          </div>

          <div style={{ minWidth: 0, display: 'flex', flexDirection: 'column', gap: 6 }}>
            <div style={{ ...typo.kicker, fontSize: 9.5, color: theme.muted }}>Peak Rhythm</div>
            <div>
              <div style={{ fontSize: 13.5, fontWeight: 600, color: theme.ink }}>{bestMonth}</div>
              <div style={{ ...typo.mono, fontSize: 9.5, color: theme.muted }}>Peak month</div>
            </div>
            <div>
              <div style={{ fontSize: 13.5, fontWeight: 600, color: theme.ink }}>{bestDay}s</div>
              <div style={{ ...typo.mono, fontSize: 9.5, color: theme.muted }}>Peak weekday</div>
            </div>
            <div>
              <div style={{ fontSize: 13.5, fontWeight: 600, color: theme.accent }}>{leadClient}</div>
              <div style={{ ...typo.mono, fontSize: 9.5, color: theme.muted }}>Lead client</div>
            </div>
          </div>
        </div>

        {/* Ruled Mega-Stats */}
        <div style={{ borderTop: `1px solid ${theme.lineStrong}`, marginTop: 'auto' }}>
          <RuledStat label="Total Tokens" value={formatTokens(report.totals.totalTokens)} theme={theme} />
          <RuledStat label="Day Streak" value={formatInt(report.longestStreak.days)} theme={theme} accentValue />
          <RuledStat label="Est. Spend" value={formatCost(report.totals.totalCost)} theme={theme} last />
        </div>

        {/* Footer */}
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
  );
}
