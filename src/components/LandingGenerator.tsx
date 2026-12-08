import { useEffect, useState } from 'react';
import { copy } from '../i18n';
import type { DataSourceId, YearWallReport } from '../shared/schema';
import { FONT_MONO, WALL_THEMES } from '../theme/design';
import { MagpieImportPanel } from './MagpieImportPanel';
import { FrameCrosshairs } from './PlusMarks';
import { ResponsiveCardFrame } from './ResponsiveCardFrame';
import { MONOGRAPH_H, MONOGRAPH_W, MonographWall } from './cards/MonographWall';
import { PORTRAIT_H, PORTRAIT_W, SpecimenCard } from './cards/SpecimenCard';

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
  const magpieDisabled = isMobile || isTouchMobileUa;

  useEffect(() => {
    if (magpieDisabled && source === 'magpie') {
      setSource('tokens');
    }
  }, [magpieDisabled, source]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (source === 'magpie') return;
    const clean = username.trim().replace(/^@/, '');
    if (!clean) {
      setLocalError('Please enter a username.');
      return;
    }
    setLocalError(null);
    await onGenerateRemote(source, clean, year);
  };

  const quickTry = async (src: 'tokens' | 'tokscale' | 'viberank', handle: string) => {
    setSource(src);
    setUsername(handle);
    setLocalError(null);
    await onGenerateRemote(src, handle, year);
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
          <img src="/favicon.svg" alt="" className="tw-hero-icon" />
          <span aria-hidden="true" className="tw-hero-divider" />
          <h1 className="tw-hero-title">
            Your 2026
            <br className="tw-mobile-br" /> in Token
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
              disabled={magpieDisabled}
              aria-pressed={!magpieDisabled && source === 'magpie'}
              title={magpieDisabled ? 'Magpie local import is available on desktop only' : undefined}
              onClick={() => {
                if (magpieDisabled) return;
                setSource('magpie');
                setLocalError(null);
              }}
              className="tw-source-btn"
              style={
                magpieDisabled
                  ? {
                      border: '1px solid var(--line)',
                      background: 'var(--page)',
                      color: 'var(--muted)',
                    }
                  : {
                      border: `1px solid ${source === 'magpie' ? 'var(--ink)' : 'var(--line-strong)'}`,
                      background: source === 'magpie' ? 'var(--ink)' : 'var(--page)',
                      color: source === 'magpie' ? '#C4E817' : 'var(--ink)',
                    }
              }
            >
              <span>Magpie</span>
              {magpieDisabled && <span className="tw-source-note">(desktop only)</span>}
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

        {/* Step 02: Remote Handle OR Magpie Importer */}
        {source === 'magpie' && !magpieDisabled ? (
          <MagpieImportPanel
            year={year}
            usernameHint={username}
            onReportReady={onReportReady}
          />
        ) : (
          <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div style={{ fontFamily: FONT_MONO, fontSize: '0.72rem', letterSpacing: '0.1em', color: 'var(--muted)', textTransform: 'uppercase' }}>
              {t.handleLabel}
            </div>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
              <div style={{ display: 'flex', flex: '1 1 260px', minWidth: 0 }}>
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
                  type="text"
                  className="tw-input"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder={t.usernamePlaceholder}
                  autoCapitalize="off"
                  autoCorrect="off"
                  spellCheck={false}
                  style={{ flex: 1, minWidth: 0 }}
                />
              </div>

              <div className="tw-form-actions">
                <select
                  value={year}
                  onChange={(e) => setYear(Number(e.target.value))}
                  aria-label="Year"
                  className="tw-input tw-select"
                  style={{ width: 108 }}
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
                onClick={() => quickTry('tokens', 'sleep9ull')}
              >
                tokens.ci/@sleep9ull
              </button>
              <button
                type="button"
                className="essay-control essay-control-btn"
                style={{ height: 26, fontSize: 11 }}
                onClick={() => quickTry('tokscale', '19h')}
              >
                tokscale.ai/@19h
              </button>
              <button
                type="button"
                className="essay-control essay-control-btn"
                style={{ height: 26, fontSize: 11 }}
                onClick={() => quickTry('viberank', 'metalcorpe')}
              >
                viberank.app/@metalcorpe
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
          aria-label="Open @sleep9ull 2026 Year Wall"
          style={{ width: '100%', cursor: 'pointer' }}
        >
          <ResponsiveCardFrame
            width={isMobile ? PORTRAIT_W : MONOGRAPH_W}
            height={isMobile ? PORTRAIT_H : MONOGRAPH_H}
            background={WALL_THEMES.sheet.bg}
          >
            {isMobile ? (
              <SpecimenCard report={demoReport} theme={WALL_THEMES.sheet} />
            ) : (
              <MonographWall report={demoReport} theme={WALL_THEMES.sheet} />
            )}
          </ResponsiveCardFrame>
        </div>
      </section>
    </div>
  );
}
