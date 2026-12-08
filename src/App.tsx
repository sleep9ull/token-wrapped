import { useCallback, useEffect, useMemo, useState } from 'react';
import demoRaw from './data/demo-sleep9ull.json';
import { copy } from './i18n';
import { normalizeTokensWrappedPayload } from './shared/normalize';
import type { CommunityWallStats, DataSourceId, YearWallReport } from './shared/schema';
import { CommunityWall } from './components/CommunityWall';
import { LandingGenerator } from './components/LandingGenerator';
import { ReportWorkspace } from './components/ReportWorkspace';

function parseRoutePath(pathname: string): {
  source: DataSourceId;
  username: string;
} | null {
  const parts = pathname.split('/').filter(Boolean);
  if (parts[0] === 'u' && parts.length === 2) {
    return { source: 'tokens', username: decodeURIComponent(parts[1]) };
  }
  if (parts[0] === 'u' && parts.length >= 3) {
    const src = parts[1];
    const source: DataSourceId =
      src === 'tokscale' || src === 'viberank' || src === 'tokens' ? src : 'tokens';
    return { source, username: decodeURIComponent(parts[2]) };
  }
  return null;
}

export function App() {
  const demoReport = useMemo<YearWallReport>(() => {
    const normalized = normalizeTokensWrappedPayload(demoRaw);
    return {
      ...normalized,
      isDemo: true,
      sourceUrl: null,
      user: {
        ...normalized.user,
        username: 'demo',
        displayName: 'Preview Demo',
        avatarUrl: null,
      },
    };
  }, []);
  const [activeReport, setActiveReport] = useState<YearWallReport | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [communityStats, setCommunityStats] = useState<CommunityWallStats | null>(null);
  const [communityLoading, setCommunityLoading] = useState(true);

  const t = copy;

  const fetchCommunityStats = useCallback(async (fresh = false) => {
    try {
      const res = await fetch(`/api/community${fresh ? '?fresh=1' : ''}`);
      if (!res.ok) return;
      const data = (await res.json()) as CommunityWallStats;
      if (data && typeof data.totalUsers === 'number') {
        setCommunityStats(data);
      }
    } catch {
      // Non-fatal UI enrichment
    } finally {
      setCommunityLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchCommunityStats(false);
  }, [fetchCommunityStats]);

  const loadRemoteUser = useCallback(
    async (
      source: 'tokens' | 'tokscale' | 'viberank',
      username: string,
      year = 2026,
      pushUrl = true,
      refresh = false
    ) => {
      setLoading(true);
      setError(null);
      try {
        const res = await fetch(
          `/api/wrapped?source=${source}&username=${encodeURIComponent(username)}&year=${year}${
            refresh ? '&refresh=1' : ''
          }`
        );
        const payload = (await res.json()) as YearWallReport & { error?: string };
        if (!res.ok) {
          throw new Error(payload?.error || `HTTP ${res.status}`);
        }
        setActiveReport(payload);
        if (pushUrl) {
          window.history.pushState(null, '', `/u/${source}/${encodeURIComponent(username)}`);
        }
        void fetchCommunityStats(true);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Unable to load user data');
      } finally {
        setLoading(false);
      }
    },
    [fetchCommunityStats]
  );

  // Sync with initial URL (/demo or /u/:source/:username) and popstate
  useEffect(() => {
    const syncFromLocation = () => {
      if (window.location.pathname === '/demo') {
        setActiveReport(demoReport);
        return;
      }
      const route = parseRoutePath(window.location.pathname);
      if (route) {
        const src =
          route.source === 'tokscale' || route.source === 'viberank' ? route.source : 'tokens';
        loadRemoteUser(src, route.username, 2026, false);
      } else {
        setActiveReport(null);
      }
    };

    syncFromLocation();
    window.addEventListener('popstate', syncFromLocation);
    return () => window.removeEventListener('popstate', syncFromLocation);
  }, [demoReport, loadRemoteUser]);

  const handleBackHome = () => {
    setActiveReport(null);
    setError(null);
    window.history.pushState(null, '', '/');
  };

  const handleReportReady = (report: YearWallReport) => {
    setError(null);
    setActiveReport(report);
    if (report.isDemo) {
      window.history.pushState(null, '', '/demo');
    } else if (report.source === 'tokens' || report.source === 'tokscale' || report.source === 'viberank') {
      window.history.pushState(
        null,
        '',
        `/u/${report.source}/${encodeURIComponent(report.user.username)}`
      );
    }
  };

  return (
    <div className="sheet">
      <span className="plus tl" aria-hidden="true" />
      <span className="plus tr" aria-hidden="true" />
      <span className="plus bl" aria-hidden="true" />
      <span className="plus br" aria-hidden="true" />

      {/* Top Architectural Bar */}
      <header className="essay-bar">
        <span className="plus edge left" aria-hidden="true" />
        <span className="plus edge right" aria-hidden="true" />

        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <button
            type="button"
            className="essay-control essay-control-btn"
            onClick={handleBackHome}
          >
            {t.brand}
          </button>
        </div>

        <span
          className="essay-control"
          style={{ padding: '0 0.75rem', background: 'transparent', color: 'var(--muted)' }}
        >
          2026 EDITION
        </span>
      </header>

      <main className="sheet-main">
        {activeReport ? (
          <ReportWorkspace
            report={activeReport}
            onBackHome={handleBackHome}
            refreshing={loading}
            onRefreshRemote={
              !activeReport.isDemo &&
              (activeReport.source === 'tokens' ||
                activeReport.source === 'tokscale' ||
                activeReport.source === 'viberank')
                ? () =>
                    loadRemoteUser(
                      activeReport.source as 'tokens' | 'tokscale' | 'viberank',
                      activeReport.user.username,
                      activeReport.year,
                      false,
                      true
                    )
                : undefined
            }
          />
        ) : (
          <LandingGenerator
            demoReport={demoReport}
            onGenerateRemote={(src, user, yr) => loadRemoteUser(src, user, yr, true)}
            onReportReady={handleReportReady}
            loading={loading}
            error={error}
          />
        )}
      </main>

      {!activeReport && (
        <CommunityWall
          stats={communityStats}
          loading={communityLoading}
          onSelectUser={(src, user, yr) => loadRemoteUser(src, user, yr, true)}
        />
      )}

      <footer className="site-footer">
        <span className="plus top-edge left" aria-hidden="true" />
        <span className="plus top-edge right" aria-hidden="true" />
        <span>{t.footerNote}</span>
        <span>
          <a className="tw-link" href="https://sleep9ull.com" target="_blank" rel="noreferrer">
            sleep9ull.com
          </a>
          {' · '}
          <a
            className="tw-link"
            href="https://github.com/sleep9ull/token-wrapped"
            target="_blank"
            rel="noreferrer"
          >
            GitHub
          </a>
        </span>
      </footer>
    </div>
  );
}

export default App;
