import { useEffect, useState } from 'react';
import { copy } from '../i18n';
import type { DataSourceId, YearWallReport } from '../shared/schema';
import { FONT_MONO, WALL_THEMES } from '../theme/design';
import { LocalImportPanel } from './LocalImportPanel';
import { FrameCrosshairs } from './PlusMarks';
import { ResponsiveCardFrame } from './ResponsiveCardFrame';
import { MONOGRAPH_H, MONOGRAPH_W, MonographWall } from './cards/MonographWall';
import { PORTRAIT_H, PORTRAIT_W, TerminalBlueprint } from './cards/TerminalBlueprint';

interface LandingGeneratorProps {
  demoReport: YearWallReport;
  onGenerateRemote: (source: 'tokens' | 'tokscale' | 'viberank', username: string, year: number) => Promise<void>;
  onReportReady: (report: YearWallReport) => void;
  loading: boolean;
  error: string | null;
}

const REMOTE_SOURCES: Array<{ id: 'tokens' | 'tokscale' | 'viberank'; label: string }> = [
  { id: 'tokens', label: 'tokens.ci' },
  { id: 'tokscale', label: 'tokscale.ai' },
  { id: 'viberank', label: 'viberank.app' },
];

const OVERVIEW_PILLARS = [
  {
    kicker: '01 / LOCAL CLI',
    title: 'Zero-Upload Agent Scan',
    body: 'Run npx token-wrapped-cli on desktop to aggregate Claude Code, Codex, OpenCode, Pi, and Gemini CLI usage strictly inside your browser.',
  },
  {
    kicker: '02 / PUBLIC TRACKERS',
    title: 'Instant Handle Lookup',
    body: 'Connect any public handle from tokens.ci, tokscale.ai, or viberank.app to generate a shareable Year Wall at /u/{source}/{username}.',
  },
  {
    kicker: '03 / EXPORTS & BADGES',
    title: 'PNG, Story MP4 & SVG',
    body: 'Download Landscape (960×600) or Portrait (380×675) cards, export Story Mode MP4 video, or embed live badges in your GitHub README.',
  },
];

const FAQ_ITEMS = [
  {
    q: 'What is Token Wrapped?',
    a: 'Token Wrapped is a free, open-source annual year-in-review generator for AI coding tokens. It visualizes a full calendar year of AI prompts, models, streaks, active days, and estimated API cost as a shareable Year Wall card, animated Story Mode video, and interactive telemetry breakdown.',
  },
  {
    q: 'How do I wrap local Claude Code, Codex, OpenCode, Pi, or Gemini CLI token usage?',
    a: 'On desktop, run npx token-wrapped-cli in your terminal (with optional --name yourhandle or --year 2026). The CLI scans your local coding agent logs and opens your interactive Year Wall directly in your browser.',
  },
  {
    q: 'Are my local AI coding logs uploaded to a server?',
    a: 'No. When using npx token-wrapped-cli, all log parsing happens strictly on your machine. Only aggregated token counters are compressed into a URL #local= hash, which stays client-side and is never uploaded in HTTP requests.',
  },
  {
    q: 'Which public AI token trackers are supported?',
    a: 'Token Wrapped supports public developer handles from tokens.ci, tokscale.ai, and viberank.app. Enter your username on the home page or visit https://token-wrapped.com/u/{source}/{username} directly.',
  },
  {
    q: 'What can I export or embed from my Year Wall?',
    a: 'You can download high-DPI Landscape (960×600) or Portrait (380×675) PNG cards in Drafting Sheet or Carbon Blueprint palettes, export animated Story Mode recaps as MP4 video, or copy Markdown and HTML GitHub README badges powered by /api/card.svg and /api/card.png.',
  },
];

export function LandingGenerator({
  demoReport,
  onGenerateRemote,
  onReportReady,
  loading,
  error,
}: LandingGeneratorProps) {
  const t = copy;
  const [source, setSource] = useState<DataSourceId>('tokens');
  const [username, setUsername] = useState('');
  const [year, setYear] = useState(2026);
  const [localError, setLocalError] = useState<string | null>(null);
  const [isMobile, setIsMobile] = useState(() =>
    typeof window !== 'undefined' ? window.matchMedia('(max-width: 640px)').matches : false
  );

  useEffect(() => {
    const mq = window.matchMedia('(max-width: 640px)');
    const onChange = (e: MediaQueryListEvent) => setIsMobile(e.matches);
    setIsMobile(mq.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  const isTouchMobileUa =
    typeof navigator !== 'undefined' &&
    /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent);
  const localDisabled = isMobile || isTouchMobileUa;

  useEffect(() => {
    if (localDisabled && source === 'local') {
      setSource('tokens');
    }
  }, [localDisabled, source]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (source === 'local') return;
    const clean = username.trim().replace(/^@/, '');
    if (!clean) {
      setLocalError('Please enter a username.');
      return;
    }
    setLocalError(null);
    await onGenerateRemote(source, clean, year);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '2.25rem' }}>
      {/* Editorial Hero matching sleep9ull.com / stripe.dev */}
      <section style={{ maxWidth: '60rem' }}>
        <p
          style={{
            fontFamily: FONT_MONO,
            fontSize: '0.72rem',
            fontWeight: 500,
            letterSpacing: '0.12em',
            textTransform: 'uppercase',
            color: 'var(--muted)',
            margin: '0 0 0.85rem',
          }}
        >
          {t.heroKicker}
        </p>

        <div className="tw-hero-row">
          <img src="/favicon.svg?v=2" alt="" className="tw-hero-icon" />
          <span aria-hidden="true" className="tw-hero-divider" />
          <h1 className="tw-hero-title">
            <span className="tw-hero-line">Your AI year,</span>
            <span className="tw-hero-line tw-hero-line-accent">unwrapped.</span>
          </h1>
        </div>

        <p
          style={{
            margin: 0,
            fontSize: '1.02rem',
            lineHeight: 1.65,
            color: 'var(--muted)',
            maxWidth: '44rem',
          }}
        >
          {t.heroSub}
        </p>
      </section>

      {/* Multi-Source Drafting Frame */}
      <section
        style={{
          position: 'relative',
          border: '1px solid var(--line-strong)',
          background: 'var(--surface)',
          padding: 'clamp(1.1rem, 3vw, 1.85rem)',
          display: 'flex',
          flexDirection: 'column',
          gap: '1.35rem',
        }}
      >
        <FrameCrosshairs />

        {/* Step 01: Source Picker */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div style={{ fontFamily: FONT_MONO, fontSize: '0.72rem', letterSpacing: '0.1em', color: 'var(--muted)', textTransform: 'uppercase' }}>
            {t.sourceLabel}
          </div>

          <div className="tw-source-grid">
            {REMOTE_SOURCES.map((s) => {
              const active = source === s.id;
              return (
                <button
                  key={s.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => {
                    setSource(s.id);
                    setLocalError(null);
                  }}
                  className="tw-source-btn"
                  style={{
                    border: `1px solid ${active ? 'var(--ink)' : 'var(--line-strong)'}`,
                    background: active ? 'var(--ink)' : 'var(--page)',
                    color: active ? '#F4F4F4' : 'var(--ink)',
                  }}
                >
                  {s.label}
                </button>
              );
            })}

            <button
              type="button"
              disabled={localDisabled}
              aria-pressed={!localDisabled && source === 'local'}
              title={localDisabled ? 'Local CLI scan is available on desktop only' : undefined}
              onClick={() => {
                if (localDisabled) return;
                setSource('local');
                setLocalError(null);
              }}
              className="tw-source-btn"
              style={
                localDisabled
                  ? {
                      border: '1px solid var(--line)',
                      background: 'var(--page)',
                      color: 'var(--muted)',
                    }
                  : {
                      border: `1px solid ${source === 'local' ? 'var(--ink)' : 'var(--line-strong)'}`,
                      background: source === 'local' ? 'var(--ink)' : 'var(--page)',
                      color: source === 'local' ? '#C4E817' : 'var(--ink)',
                    }
              }
            >
              <span>Local</span>
              {localDisabled && <span className="tw-source-note">(desktop)</span>}
            </button>
          </div>

          <div style={{ fontFamily: FONT_MONO, fontSize: 11.5, color: 'var(--muted)', lineHeight: 1.55 }}>
            Missing your token tracker?
            <br className="tw-mobile-br" />{' '}
            <a
              className="tw-link"
              href="https://github.com/sleep9ull/token-wrapped/issues"
              target="_blank"
              rel="noreferrer"
              style={{ whiteSpace: 'nowrap' }}
            >
              Request a source on GitHub →
            </a>
          </div>
        </div>

        {/* Step 02: Remote Handle OR Desktop Local CLI */}
        {source === 'local' && !localDisabled ? (
          <LocalImportPanel
            year={year}
            usernameHint={username}
            onReportReady={onReportReady}
          />
        ) : (
          <form onSubmit={handleSubmit} autoComplete="off" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div style={{ fontFamily: FONT_MONO, fontSize: '0.72rem', letterSpacing: '0.1em', color: 'var(--muted)', textTransform: 'uppercase' }}>
              {t.handleLabel}
            </div>

            <div className="tw-handle-row">
              <div className="tw-handle-input-group">
                <span
                  style={{
                    height: 44,
                    padding: '0 12px',
                    border: '1px solid var(--line-strong)',
                    borderRight: 'none',
                    background: 'var(--page)',
                    display: 'flex',
                    alignItems: 'center',
                    fontFamily: FONT_MONO,
                    fontSize: 14,
                    color: 'var(--muted)',
                  }}
                >
                  @
                </span>
                <input
                  type="search"
                  name="tw_handle_query"
                  className="tw-input"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder={t.usernamePlaceholder}
                  autoComplete="off"
                  autoCapitalize="off"
                  autoCorrect="off"
                  spellCheck={false}
                  enterKeyHint="go"
                  data-1p-ignore="true"
                  data-lpignore="true"
                  data-bwignore="true"
                  data-form-type="other"
                  style={{ flex: 1, minWidth: 0 }}
                />
              </div>

              <div className="tw-form-actions">
                <select
                  value={year}
                  onChange={(e) => setYear(Number(e.target.value))}
                  aria-label="Year"
                  className="tw-input tw-select tw-year-select"
                >
                  <option value={2026}>2026</option>
                  <option value={2025}>2025</option>
                </select>

                <button type="submit" className="tw-btn-primary" disabled={loading}>
                  {loading ? t.loadingBtn : t.generateBtn}
                </button>
              </div>
            </div>

            {/* Quick sample handles */}
            <div
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                alignItems: 'center',
                gap: 8,
                fontFamily: FONT_MONO,
                fontSize: 11.5,
                color: 'var(--muted)',
              }}
            >
              <span>{t.quickSamples}</span>
              <button
                type="button"
                className="essay-control essay-control-btn"
                style={{ height: 26, fontSize: 11 }}
                onClick={() => onReportReady(demoReport)}
              >
                Get a preview demo
              </button>
            </div>

            {(localError || error) && (
              <div
                role="alert"
                style={{
                  padding: '10px 12px',
                  border: '1px solid #B91C1C',
                  background: 'rgba(185, 28, 28, 0.08)',
                  color: '#991B1B',
                  fontFamily: FONT_MONO,
                  fontSize: 12,
                }}
              >
                {localError || error}
              </div>
            )}
          </form>
        )}
      </section>

      {/* Live Specimen Preview */}
      <section style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            justifyContent: 'space-between',
            alignItems: 'baseline',
            gap: 10,
            borderTop: '1px solid var(--line)',
            paddingTop: '1.25rem',
          }}
        >
          <div>
            <div style={{ fontFamily: FONT_MONO, fontSize: '0.72rem', letterSpacing: '0.12em', color: 'var(--muted)', textTransform: 'uppercase' }}>
              {t.demoKicker}
            </div>
            <div style={{ fontSize: '1.15rem', fontWeight: 500, marginTop: 4 }}>{t.demoTitle}</div>
          </div>
          <button
            type="button"
            className="tw-link"
            style={{ background: 'none', border: 0, padding: 0, cursor: 'pointer', fontFamily: FONT_MONO, fontSize: 12.5 }}
            onClick={() => onReportReady(demoReport)}
          >
            {t.demoCta}
          </button>
        </div>

        {/* Scaled Year Wall preview: Specimen (9:16 portrait) on mobile, Monograph (16:10) on desktop */}
        <div
          onClick={() => onReportReady(demoReport)}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => e.key === 'Enter' && onReportReady(demoReport)}
          aria-label="Open 2026 Year Wall preview demo"
          style={{ width: '100%', cursor: 'pointer' }}
        >
          <ResponsiveCardFrame
            width={isMobile ? PORTRAIT_W : MONOGRAPH_W}
            height={isMobile ? PORTRAIT_H : MONOGRAPH_H}
            background={WALL_THEMES.sheet.bg}
          >
            {isMobile ? (
              <TerminalBlueprint report={demoReport} theme={WALL_THEMES.sheet} animate />
            ) : (
              <MonographWall report={demoReport} theme={WALL_THEMES.sheet} animate />
            )}
          </ResponsiveCardFrame>
        </div>
      </section>

      {/* Architectural Overview & Collapsible FAQ */}
      <section className="tw-seo-section" aria-labelledby="tw-about-heading">
        <div className="tw-seo-head">
          <div style={{ fontFamily: FONT_MONO, fontSize: '0.72rem', letterSpacing: '0.12em', color: 'var(--muted)', textTransform: 'uppercase' }}>
            / About & FAQ
          </div>
          <h2 id="tw-about-heading" className="tw-seo-title">
            How Token Wrapped works
          </h2>
        </div>

        <div className="tw-seo-grid">
          {OVERVIEW_PILLARS.map((pillar) => (
            <div key={pillar.kicker} className="tw-seo-card">
              <div className="tw-seo-card-kicker">{pillar.kicker}</div>
              <h3 className="tw-seo-card-title">{pillar.title}</h3>
              <p className="tw-seo-card-body">{pillar.body}</p>
            </div>
          ))}
        </div>

        <div className="tw-faq-list">
          {FAQ_ITEMS.map((item) => (
            <details key={item.q} className="tw-faq-item">
              <summary>{item.q}</summary>
              <div className="tw-faq-body">{item.a}</div>
            </details>
          ))}
        </div>
      </section>
    </div>
  );
}
