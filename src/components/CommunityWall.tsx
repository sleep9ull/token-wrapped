import { useMemo, useState } from 'react';
import type { CommunityWallStats, CommunityWallUser } from '../shared/schema';
import { FONT_MONO, formatCost, formatInt, formatTokens } from '../theme/design';

interface CommunityWallProps {
  stats: CommunityWallStats | null;
  loading?: boolean;
  onSelectUser: (source: 'tokens' | 'tokscale' | 'viberank', username: string, year: number) => void;
}

const SOURCE_LABELS: Record<'tokens' | 'tokscale' | 'viberank' | 'local', string> = {
  tokens: 'tokens.ci',
  tokscale: 'tokscale.ai',
  viberank: 'viberank.app',
  local: 'local',
};

const INITIAL_PALETTE = ['#1A6B78', '#334155', '#3F6212', '#0F766E', '#374151', '#4338CA'];

function hashPaletteColor(username: string): string {
  let h = 0;
  for (let i = 0; i < username.length; i++) {
    h = (h * 31 + username.charCodeAt(i)) >>> 0;
  }
  return INITIAL_PALETTE[h % INITIAL_PALETTE.length];
}

function AvatarVisual({ user, size = 44 }: { user: CommunityWallUser; size?: number }) {
  const [imgFailed, setImgFailed] = useState(false);
  const initial = (user.displayName || user.username || '?').slice(0, 1).toUpperCase();

  if (user.avatarUrl && !imgFailed) {
    return (
      <img
        src={user.avatarUrl}
        alt={`@${user.username}`}
        loading="lazy"
        referrerPolicy="no-referrer"
        onError={() => setImgFailed(true)}
        style={{
          width: size,
          height: size,
          borderRadius: '9999px',
          objectFit: 'cover',
          display: 'block',
          flexShrink: 0,
        }}
      />
    );
  }

  return (
    <span
      style={{
        width: size,
        height: size,
        borderRadius: '9999px',
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        flexShrink: 0,
        background: hashPaletteColor(user.username),
        color: '#F4F4F4',
        fontFamily: FONT_MONO,
        fontSize: Math.round(size * 0.34),
        fontWeight: 600,
      }}
    >
      {initial}
    </span>
  );
}

function AvatarChip({
  user,
  onSelectUser,
}: {
  user: CommunityWallUser;
  onSelectUser: CommunityWallProps['onSelectUser'];
}) {
  const href = `/u/${user.source}/${encodeURIComponent(user.username)}/${user.year || 2026}`;
  const title = `@${user.username} · ${SOURCE_LABELS[user.source]} · ${formatTokens(user.totalTokens)} tokens`;

  return (
    <a
      href={href}
      className="tw-avatar-chip"
      title={title}
      aria-label={title}
      onClick={(e) => {
        if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey && e.button === 0) {
          e.preventDefault();
          onSelectUser(user.source, user.username, user.year || 2026);
        }
      }}
    >
      <AvatarVisual user={user} size={44} />
    </a>
  );
}

function UserWallPill({
  user,
  onSelectUser,
}: {
  user: CommunityWallUser;
  onSelectUser: CommunityWallProps['onSelectUser'];
}) {
  const href = `/u/${user.source}/${encodeURIComponent(user.username)}/${user.year || 2026}`;
  const title = `@${user.username} · ${SOURCE_LABELS[user.source]} · ${formatTokens(user.totalTokens)} tokens`;

  return (
    <a
      href={href}
      className="tw-user-pill"
      title={title}
      aria-label={title}
      onClick={(e) => {
        if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey && e.button === 0) {
          e.preventDefault();
          onSelectUser(user.source, user.username, user.year || 2026);
        }
      }}
    >
      <AvatarVisual user={user} size={34} />
      <span>@{user.username}</span>
      <span className="tw-user-pill-tokens">{formatTokens(user.totalTokens)}</span>
    </a>
  );
}

function buildLoopItems(row: CommunityWallUser[], minItemsPerHalf = 12): CommunityWallUser[] {
  if (row.length === 0) return [];
  const repeatCount = Math.max(2, Math.ceil(minItemsPerHalf / row.length));
  const half: CommunityWallUser[] = [];
  for (let r = 0; r < repeatCount; r++) {
    half.push(...row);
  }
  return [...half, ...half];
}

const MARQUEE_THRESHOLD = 12;

export function CommunityWall({ stats, loading = false, onSelectUser }: CommunityWallProps) {
  const recent = stats?.recent ?? [];
  const useMarquee = recent.length >= MARQUEE_THRESHOLD;

  const pillLoopItems = useMemo(() => {
    if (recent.length === 0 || useMarquee) return [];
    return buildLoopItems(recent, 10);
  }, [recent, useMarquee]);

  const { rowA, rowB } = useMemo(() => {
    if (!useMarquee) return { rowA: [], rowB: [] };
    const a: CommunityWallUser[] = [];
    const b: CommunityWallUser[] = [];
    recent.forEach((user, idx) => {
      if (idx % 2 === 0) a.push(user);
      else b.push(user);
    });
    const finalA = buildLoopItems(a, 22);
    const finalB = buildLoopItems(b.length > 0 ? b : a, 22);
    return { rowA: finalA, rowB: finalB };
  }, [recent, useMarquee]);

  const sourceEntries = (['tokens', 'tokscale', 'viberank', 'local'] as const)
    .map((key) => ({ key, label: SOURCE_LABELS[key], count: stats?.bySource?.[key] ?? 0 }))
    .filter((entry) => entry.count > 0);

  return (
    <section
      aria-label="Community User Wall"
      style={{
        position: 'relative',
        background: '#111213',
        borderTop: '1px solid var(--line)',
        padding: '2.75rem clamp(1.15rem, 4vw, 3rem) 2.25rem',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: '1.65rem',
        color: '#F4F4F4',
      }}
    >
      <span className="plus top-edge left" aria-hidden="true" />
      <span className="plus top-edge right" aria-hidden="true" />

      {/* Centered Counter & Aggregate Summary */}
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          textAlign: 'center',
          gap: 8,
          maxWidth: '46rem',
        }}
      >
        <span
          style={{
            fontFamily: FONT_MONO,
            fontSize: 11,
            fontWeight: 600,
            letterSpacing: '0.14em',
            color: '#C4E817',
            textTransform: 'uppercase',
          }}
        >
          SO FAR
        </span>

        <div
          style={{
            fontSize: 'clamp(2.4rem, 5.5vw, 4rem)',
            fontWeight: 700,
            letterSpacing: '-0.04em',
            fontVariantNumeric: 'tabular-nums',
            color: '#F4F4F4',
            lineHeight: 1.02,
          }}
        >
          {stats
            ? `${formatInt(stats.totalUsers)}${stats.totalUsers >= 100 ? '+' : ''}`
            : loading
            ? '—'
            : '0'}
        </div>

        <p
          style={{
            margin: 0,
            fontSize: '0.95rem',
            fontWeight: 500,
            color: 'rgba(244, 244, 244, 0.86)',
          }}
        >
          developers wrapped their year in tokens
        </p>

        {stats && (stats.totalRequests > 0 || stats.totalTokens > 0) && (
          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              justifyContent: 'center',
              gap: 8,
              marginTop: 8,
            }}
          >
            <span
              style={{
                fontFamily: FONT_MONO,
                fontSize: 11,
                letterSpacing: '0.06em',
                padding: '4px 10px',
                background: 'rgba(255, 255, 255, 0.06)',
                border: '1px solid rgba(255, 255, 255, 0.12)',
                color: '#F4F4F4',
              }}
            >
              {formatInt(stats.totalRequests)} REQUESTS
            </span>
            {stats.totalTokens > 0 && (
              <span
                style={{
                  fontFamily: FONT_MONO,
                  fontSize: 11,
                  letterSpacing: '0.06em',
                  padding: '4px 10px',
                  background: 'rgba(255, 255, 255, 0.06)',
                  border: '1px solid rgba(255, 255, 255, 0.12)',
                  color: '#F4F4F4',
                }}
              >
                {formatTokens(stats.totalTokens)} TOKENS WRAPPED
              </span>
            )}
            {stats.totalCost > 0 && (
              <span
                style={{
                  fontFamily: FONT_MONO,
                  fontSize: 11,
                  letterSpacing: '0.06em',
                  padding: '4px 10px',
                  background: 'rgba(255, 255, 255, 0.06)',
                  border: '1px solid rgba(255, 255, 255, 0.12)',
                  color: 'rgba(244, 244, 244, 0.82)',
                }}
              >
                {formatCost(stats.totalCost)} TRACKED
              </span>
            )}
            {sourceEntries.length > 0 && (
              <span
                style={{
                  fontFamily: FONT_MONO,
                  fontSize: 11,
                  letterSpacing: '0.06em',
                  padding: '4px 10px',
                  background: 'rgba(255, 255, 255, 0.06)',
                  border: '1px solid rgba(255, 255, 255, 0.12)',
                  color: 'rgba(244, 244, 244, 0.72)',
                }}
              >
                {sourceEntries.map((s) => `${s.label}: ${formatInt(s.count)}`).join(' · ')}
              </span>
            )}
          </div>
        )}
      </div>

      {/* Single Pill Marquee (small-N) OR Two Opposing Avatar Marquee Rows (>= 12 real users) */}
      {recent.length > 0 && !useMarquee && (
        <div style={{ width: '100%', padding: '4px 0' }}>
          <div className="tw-marquee-viewport">
            <div className="tw-marquee-track tw-marquee-track-pills">
              {pillLoopItems.map((u, i) => (
                <UserWallPill
                  key={`p-${u.source}-${u.username}-${i}`}
                  user={u}
                  onSelectUser={onSelectUser}
                />
              ))}
            </div>
          </div>
        </div>
      )}

      {useMarquee && (
        <div
          style={{
            width: '100%',
            display: 'flex',
            flexDirection: 'column',
            gap: 10,
            padding: '4px 0',
          }}
        >
          <div className="tw-marquee-viewport">
            <div className="tw-marquee-track tw-marquee-track-left">
              {rowA.map((u, i) => (
                <AvatarChip
                  key={`a-${u.source}-${u.username}-${i}`}
                  user={u}
                  onSelectUser={onSelectUser}
                />
              ))}
            </div>
          </div>

          <div className="tw-marquee-viewport">
            <div className="tw-marquee-track tw-marquee-track-right">
              {rowB.map((u, i) => (
                <AvatarChip
                  key={`b-${u.source}-${u.username}-${i}`}
                  user={u}
                  onSelectUser={onSelectUser}
                />
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Footer Caption */}
      <div
        style={{
          fontFamily: FONT_MONO,
          fontSize: 10.5,
          letterSpacing: '0.14em',
          color: 'rgba(244, 244, 244, 0.45)',
          textAlign: 'center',
          textTransform: 'uppercase',
        }}
      >
        {recent.length > 0
          ? `THE LATEST ${Math.min(30, recent.length)} · TAP ONE TO OPEN THEIR YEAR WALL`
          : 'BE THE FIRST TO WRAP YOUR 2026 TOKENS'}
      </div>
    </section>
  );
}
