import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import demoRaw from './data/demo-sleep9ull.json';
import { copy } from './i18n';
import { decodeLocalPayloadToken, isLikelyGithubHandle } from './shared/localPayload';
import { normalizeTokensWrappedPayload } from './shared/normalize';
import type { CommunityWallStats, DataSourceId, YearWallReport } from './shared/schema';
import { CommunityWall } from './components/CommunityWall';
import { LandingAboutFaq, LandingGenerator } from './components/LandingGenerator';
import { ReportWorkspace } from './components/ReportWorkspace';

function parseRoutePath(pathname: string): {
  source: DataSourceId;
  username: string;
  year: number;
} | null {
  const parts = pathname.split('/').filter(Boolean);
  if (parts[0] === 'u' && parts.length === 2) {
    return { source: 'tokens', username: decodeURIComponent(parts[1]), year: 2026 };
  }
  if (parts[0] === 'u' && parts.length >= 3) {
    const src = parts[1];
    const source: DataSourceId =
      src === 'tokscale' || src === 'viberank' || src === 'tokens' ? src : 'tokens';
    const rawYear = parts[3] ? Number.parseInt(parts[3], 10) : NaN;
    const year = Number.isFinite(rawYear) && rawYear >= 2024 && rawYear <= 2030 ? rawYear : 2026;
    return { source, username: decodeURIComponent(parts[2]), year };
  }
  return null;
}

const LOCAL_ANON_ID_KEY = 'tw_local_client_id';

function getOrCreateLocalAnonId(): string {
  try {
    const existing = window.localStorage.getItem(LOCAL_ANON_ID_KEY);
    if (
      existing &&
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(existing)
    ) {
      return existing;
    }
    const next =
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID()
        : (() => {
            const bytes = new Uint8Array(16);
            crypto.getRandomValues(bytes);
            bytes[6] = (bytes[6] & 0x0f) | 0x40;
            bytes[8] = (bytes[8] & 0x3f) | 0x80;
            const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
            return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
          })();
    window.localStorage.setItem(LOCAL_ANON_ID_KEY, next);
    return next;
  } catch {
    return typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID()
      : '00000000-0000-4000-8000-000000000000';
  }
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
  const [reportKey, setReportKey] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [communityStats, setCommunityStats] = useState<CommunityWallStats | null>(null);
  const [communityLoading, setCommunityLoading] = useState(true);
  const recordedLocalHashesRef = useRef<Set<string>>(new Set());
  const mainRef = useRef<HTMLElement>(null);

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
        if (!refresh) {
          setReportKey((k) => k + 1);
        }
        if (pushUrl) {
          window.history.pushState(null, '', `/u/${source}/${encodeURIComponent(username)}/${year}`);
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

  // Sync with initial URL (/demo, /u/:source/:username, #local=tw1...) and popstate / hashchange
  useEffect(() => {
    const decodeHashIfPresent = async (): Promise<boolean> => {
      const hash = window.location.hash;
      if (!hash.startsWith('#local=')) return false;
      setLoading(true);
      setError(null);
      try {
        const report = await decodeLocalPayloadToken(hash);
        setActiveReport(report);
        setReportKey((k) => k + 1);
        window.history.replaceState(null, '', '/');
        if (!recordedLocalHashesRef.current.has(hash)) {
          recordedLocalHashesRef.current.add(hash);
          void fetch('/api/local-hit', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ clientId: getOrCreateLocalAnonId() }),
            keepalive: true,
          })
            .then(() => fetchCommunityStats(true))
            .catch(() => {
              // Non-blocking anonymous wrap counter
            });
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Unable to decode local report');
        setActiveReport(null);
      } finally {
        setLoading(false);
      }
      return true;
    };

    const syncFromLocation = async () => {
      if (await decodeHashIfPresent()) return;
      if (window.location.pathname === '/new' || window.location.pathname.startsWith('/s/')) {
        setActiveReport(null);
        window.history.replaceState(null, '', '/');
        return;
      }
      if (window.location.pathname === '/demo') {
        setActiveReport(demoReport);
        setReportKey((k) => k + 1);
        return;
      }
      const route = parseRoutePath(window.location.pathname);
      if (route) {
        const src =
          route.source === 'tokscale' || route.source === 'viberank' ? route.source : 'tokens';
        loadRemoteUser(src, route.username, route.year, false);
      } else {
        setActiveReport(null);
      }
    };

    void syncFromLocation();
    const onPopOrHash = () => {
      void syncFromLocation();
    };
    window.addEventListener('popstate', onPopOrHash);
    window.addEventListener('hashchange', onPopOrHash);
    return () => {
      window.removeEventListener('popstate', onPopOrHash);
      window.removeEventListener('hashchange', onPopOrHash);
    };
  }, [demoReport, loadRemoteUser]);

  const handleBackHome = () => {
    setActiveReport(null);
    setError(null);
    window.history.pushState(null, '', '/');
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  const hasActiveReport = activeReport !== null;

  useEffect(() => {
    if (!hasActiveReport) return;
    const isMobile = window.matchMedia('(max-width: 760px)').matches;
    const rafId = window.requestAnimationFrame(() => {
      if (isMobile && mainRef.current) {
        const rect = mainRef.current.getBoundingClientRect();
        const targetTop = Math.max(0, window.scrollY + rect.top - 8);
        window.scrollTo({ top: targetTop, behavior: 'auto' });
      } else {
        window.scrollTo({ top: 0, behavior: 'auto' });
      }
    });
    return () => window.cancelAnimationFrame(rafId);
  }, [hasActiveReport, reportKey]);

  useEffect(() => {
    const origin = 'https://token-wrapped.com';
    let nextTitle = 'Token Wrapped — 2026 AI Coding Token Year Wall & Annual Recap';
    let nextCanonical = `${origin}/`;

    if (activeReport) {
      if (activeReport.isDemo) {
        nextTitle = '2026 AI Token Year Wall Live Demo — Token Wrapped';
        nextCanonical = `${origin}/demo`;
      } else if (
        activeReport.source === 'tokens' ||
        activeReport.source === 'tokscale' ||
        activeReport.source === 'viberank'
      ) {
        nextTitle = `@${activeReport.user.username}'s ${activeReport.year} AI Token Year Wall — Token Wrapped`;
        nextCanonical = `${origin}/u/${activeReport.source}/${encodeURIComponent(
          activeReport.user.username
        )}/${activeReport.year}`;
      } else {
        nextTitle = `@${activeReport.user.username}'s ${activeReport.year} Local AI Token Year Wall — Token Wrapped`;
      }
    }

    document.title = nextTitle;
    const canonicalEl = document.querySelector('link[rel="canonical"]');
    if (canonicalEl) {
      canonicalEl.setAttribute('href', nextCanonical);
    }
  }, [activeReport]);

  const handleReportReady = (report: YearWallReport) => {
    setError(null);
    setActiveReport(report);
    setReportKey((k) => k + 1);
    if (report.isDemo) {
      window.history.pushState(null, '', '/demo');
    } else if (report.source === 'tokens' || report.source === 'tokscale' || report.source === 'viberank') {
      window.history.pushState(
        null,
        '',
        `/u/${report.source}/${encodeURIComponent(report.user.username)}/${report.year}`
      );
    }
  };

  const handleUpdateLocalHandle = useCallback((nextHandle: string) => {
    const clean = nextHandle.trim().replace(/^@/, '') || 'local';
    const useGithub = isLikelyGithubHandle(clean);
    setActiveReport((prev) => {
      if (!prev || prev.source !== 'local') return prev;
      return {
        ...prev,
        user: {
          ...prev.user,
          username: clean,
          displayName: clean,
          avatarUrl: useGithub
            ? `https://github.com/${encodeURIComponent(clean)}.png?size=240`
            : null,
        },
      };
    });
  }, []);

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

      <main ref={mainRef} className="sheet-main">
        {activeReport ? (
          <ReportWorkspace
            key={reportKey}
            report={activeReport}
            onBackHome={handleBackHome}
            refreshing={loading}
            onUpdateLocalHandle={
              activeReport.source === 'local' && !activeReport.isDemo
                ? handleUpdateLocalHandle
                : undefined
            }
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
        <>
          <CommunityWall
            stats={communityStats}
            loading={communityLoading}
            onSelectUser={(src, user, yr) => loadRemoteUser(src, user, yr, true)}
          />
          <LandingAboutFaq />
        </>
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
