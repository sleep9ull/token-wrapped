import type { CardRenderProps } from './cardRegistry';
import {
  FONT_MONO,
  FONT_SANS,
  formatCost,
  formatInt,
  formatShortModel,
  formatTokens,
  getStandingBadge,
  MONTH_SHORT,
  resolveSafeAvatarSrc,
  typo,
  WEEKDAY_SHORT,
} from '../../theme/design';
import { ArchitecturalAvatar, FrameCrosshairs } from '../PlusMarks';
import { TokenWallSvg } from '../TokenWallSvg';
import { PORTRAIT_H, PORTRAIT_W } from './SpecimenCard';

export function DossierGrid({ report, theme }: CardRenderProps) {
  const avatarSrc = resolveSafeAvatarSrc(report.user.avatarUrl, report.source, report.user.username);
  const badge = getStandingBadge(report);
  const maxMonth = Math.max(1, ...report.months.map((m) => m.tokens));
  const peakMonthShort = MONTH_SHORT[(report.peakMonth || 1) - 1] ?? '—';
  const peakDayShort = WEEKDAY_SHORT[report.busiestWeekday] ?? '—';
  const top3 = report.models.slice(0, 3);

  return (
    <div
      style={{
        width: PORTRAIT_W,
        height: PORTRAIT_H,
        background: theme.bg,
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
          border: `1px solid ${theme.lineStrong}`,
          position: 'relative',
          display: 'flex',
          flexDirection: 'column',
        }}
      >
        <FrameCrosshairs color={theme.plus} />

        {/* Cell 1: Header */}
        <div
          style={{
            padding: '14px 16px',
            borderBottom: `1px solid ${theme.lineStrong}`,
            display: 'flex',
            alignItems: 'center',
            gap: 12,
          }}
        >
          {!report.isDemo && (
            <ArchitecturalAvatar
              src={avatarSrc}
              initials={report.user.username.slice(0, 2).toUpperCase()}
              size={56}
              bg={theme.ink}
              fg={theme.bg}
              borderColor={theme.lineStrong}
            />
          )}
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontSize: 23, fontWeight: 600, letterSpacing: '-0.03em', lineHeight: 1.05 }}>
              My {report.year}
            </div>
            <div
              style={{
                ...typo.mono,
                fontSize: 11,
                color: theme.muted,
                marginTop: 4,
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
              }}
            >
              {report.isDemo ? report.persona.title.toUpperCase() : `@${report.user.username}`}
            </div>
          </div>
          <div
            style={{
              ...typo.mono,
              fontSize: 10,
              fontWeight: 600,
              padding: '5px 9px',
              background: theme.highlight,
              color: '#1E1E1E',
              border: `1px solid ${theme.lineStrong}`,
              flexShrink: 0,
              whiteSpace: 'nowrap',
            }}
          >
            {badge}
          </div>
        </div>

        {/* Cell Row 2: Tokens + Streak */}
        <div
          style={{
            height: 152,
            borderBottom: `1px solid ${theme.lineStrong}`,
            display: 'grid',
            gridTemplateColumns: '1.35fr 1fr',
          }}
        >
          <div
            style={{
              padding: '12px 14px',
              borderRight: `1px solid ${theme.lineStrong}`,
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
              <span style={{ ...typo.kicker, fontSize: 9.5, color: theme.muted, whiteSpace: 'nowrap' }}>Tokens</span>
              <span style={{ ...typo.mono, fontSize: 9.5, color: theme.accent, whiteSpace: 'nowrap' }}>
                {formatCost(report.totals.totalCost)}
              </span>
            </div>
            <div style={{ fontSize: 38, fontWeight: 600, letterSpacing: '-0.04em', lineHeight: 0.95, whiteSpace: 'nowrap' }}>
              {formatTokens(report.totals.totalTokens)}
            </div>
            <div style={{ display: 'flex', gap: 2, alignItems: 'flex-end', height: 28 }}>
              {report.months.map((m) => (
                <div
                  key={m.month}
                  style={{
                    flex: 1,
                    height: m.tokens > 0 ? Math.max(3, (m.tokens / maxMonth) * 28) : 3,
                    background: m.month === report.peakMonth ? theme.accent : theme.ink,
                    opacity: m.month === report.peakMonth ? 1 : m.tokens > 0 ? 0.32 : 0.1,
                  }}
                />
              ))}
            </div>
          </div>

          <div
            style={{
              padding: '12px 14px',
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
            }}
          >
            <span style={{ ...typo.kicker, fontSize: 9.5, color: theme.muted }}>Streak</span>
            <div>
              <div
                style={{
                  fontSize: 40,
                  fontWeight: 600,
                  letterSpacing: '-0.04em',
                  lineHeight: 0.95,
                  color: theme.accent,
                  whiteSpace: 'nowrap',
                }}
              >
                {formatInt(report.longestStreak.days)}
              </div>
              <div style={{ ...typo.mono, fontSize: 10.5, color: theme.ink, marginTop: 4, whiteSpace: 'nowrap' }}>
                days in a row
              </div>
            </div>
            <div style={{ display: 'flex', gap: 3 }}>
              {Array.from({ length: 7 }, (_, i) => (
                <div
                  key={i}
                  style={{
                    width: 10,
                    height: 10,
                    background: i === 6 ? theme.accent : theme.ink,
                    opacity: i === 6 ? 1 : 0.72,
                  }}
                />
              ))}
            </div>
          </div>
        </div>

        {/* Cell Row 3: Best Month / Best Day / Saved */}
        <div
          style={{
            height: 92,
            borderBottom: `1px solid ${theme.lineStrong}`,
            display: 'grid',
            gridTemplateColumns: '1fr 1fr 1.15fr',
          }}
        >
          <div
            style={{
              padding: '10px 12px',
              borderRight: `1px solid ${theme.lineStrong}`,
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
            }}
          >
            <span style={{ ...typo.kicker, fontSize: 9, color: theme.muted }}>Peak Mo</span>
            <div style={{ fontSize: 22, fontWeight: 600, letterSpacing: '-0.03em' }}>
              {peakMonthShort}
            </div>
          </div>

          <div
            style={{
              padding: '10px 12px',
              borderRight: `1px solid ${theme.lineStrong}`,
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
            }}
          >
            <span style={{ ...typo.kicker, fontSize: 9, color: theme.muted }}>Peak Day</span>
            <div style={{ fontSize: 22, fontWeight: 600, letterSpacing: '-0.03em' }}>
              {peakDayShort}
            </div>
          </div>

          <div
            style={{
              padding: '10px 12px',
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
            }}
          >
            <span style={{ ...typo.kicker, fontSize: 9, color: theme.muted }}>Saved</span>
            <div>
              <div style={{ fontSize: 20, fontWeight: 600, letterSpacing: '-0.03em', color: theme.accent }}>
                {formatCost(report.cache.estimatedSavingsUsd)}
              </div>
              <div style={{ ...typo.mono, fontSize: 9, color: theme.muted }}>
                {report.cache.cacheHitRate.toFixed(0)}% cache
              </div>
            </div>
          </div>
        </div>

        {/* Cell Row 4: Top Models + Persona */}
        <div
          style={{
            height: 122,
            borderBottom: `1px solid ${theme.lineStrong}`,
            display: 'grid',
            gridTemplateColumns: '1.35fr 1fr',
          }}
        >
          <div
            style={{
              padding: '11px 14px',
              borderRight: `1px solid ${theme.lineStrong}`,
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
              minWidth: 0,
            }}
          >
            <span style={{ ...typo.kicker, fontSize: 9.5, color: theme.muted, whiteSpace: 'nowrap' }}>Top Models</span>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
              {top3.map((m, idx) => (
                <div
                  key={m.model}
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    gap: 6,
                    fontFamily: FONT_MONO,
                    fontSize: 10.5,
                  }}
                >
                  <span
                    style={{
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap',
                      fontWeight: idx === 0 ? 600 : 400,
                    }}
                  >
                    {formatShortModel(m.model)}
                  </span>
                  <span style={{ color: theme.muted, flexShrink: 0, whiteSpace: 'nowrap' }}>{m.share.toFixed(0)}%</span>
                </div>
              ))}
            </div>
          </div>

          <div
            style={{
              padding: '11px 12px',
              background: theme.surfaceSoft,
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
            }}
          >
            <span style={{ ...typo.kicker, fontSize: 9.5, color: theme.muted, whiteSpace: 'nowrap' }}>Persona</span>
            <div>
              <div style={{ fontSize: 16, fontWeight: 600, letterSpacing: '-0.02em', lineHeight: 1.15 }}>
                {report.persona.title}
              </div>
              <div style={{ ...typo.mono, fontSize: 9.5, color: theme.accent, marginTop: 4, whiteSpace: 'nowrap' }}>
                {report.cache.reuseMultiplier.toFixed(1)}× reuse
              </div>
            </div>
          </div>
        </div>

        {/* Cell Row 5: Year Wall Matrix + Colophon */}
        <div
          style={{
            flex: 1,
            padding: '12px 14px 10px',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
          }}
        >
          <TokenWallSvg report={report} theme={theme} width={318} gap={1.5} />
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              gap: 8,
              ...typo.mono,
              fontSize: 9.5,
              color: theme.muted,
              borderTop: `1px solid ${theme.line}`,
              paddingTop: 7,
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
