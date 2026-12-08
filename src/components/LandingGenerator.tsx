import { useState } from 'react';
import { copy, type Lang } from '../i18n';
import type { DataSourceId, YearWallReport } from '../shared/schema';
import { FONT_MONO, WALL_THEMES } from '../theme/design';
import { LocalImportPanel } from './LocalImportPanel';
import { FrameCrosshairs } from './PlusMarks';
import { MONOGRAPH_W, MonographWall } from './cards/MonographWall';

interface LandingGeneratorProps {
  lang: Lang;
  demoReport: YearWallReport;
  onGenerateRemote: (source: 'tokens' | 'tokscale' | 'viberank', username: string, year: number) => Promise<void>;
  onReportReady: (report: YearWallReport) => void;
  loading: boolean;
  error: string | null;
}

const REMOTE_SOURCES: Array<{ id: 'tokens' | 'tokscale' | 'viberank'; label: string; hint: string }> = [
  { id: 'tokens', label: 'tokens.ci', hint: 'Tokens Tracker & Leaderboard' },
  { id: 'tokscale', label: 'tokscale.ai', hint: 'Tokscale Global Scale' },
  { id: 'viberank', label: 'viberank.app', hint: 'Viberank Public Profile' },
];

export function LandingGenerator({
  lang,
  demoReport,
  onGenerateRemote,
  onReportReady,
  loading,
  error,
}: LandingGeneratorProps) {
  const t = copy[lang];
  const [source, setSource] = useState<DataSourceId>('tokens');
  const [username, setUsername] = useState('sleep9ull');
  const [year, setYear] = useState(2026);
  const [localError, setLocalError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (source === 'local' || source === 'magpie') return;
    const clean = username.trim().replace(/^@/, '');
    if (!clean) {
      setLocalError(lang === 'zh' ? '请输入用户名。' : 'Please enter a username.');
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
      <section style={{ maxWidth: '48rem' }}>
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

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.9rem', marginBottom: '1rem' }}>
          <img src="/favicon.svg" width={54} height={54} alt="" style={{ flexShrink: 0 }} />
          <span
            aria-hidden="true"
            style={{ width: 1, height: 48, background: 'var(--line-strong)', flexShrink: 0 }}
          />
          <h1
            style={{
              margin: 0,
              fontSize: 'clamp(1.75rem, 3.6vw, 2.75rem)',
              fontWeight: 400,
              letterSpacing: '-0.035em',
              lineHeight: 1.08,
              color: 'var(--ink)',
            }}
          >
            {t.heroTitle}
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

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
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
                  style={{
                    flex: '1 1 170px',
                    padding: '10px 14px',
                    textAlign: 'left',
                    border: `1px solid ${active ? 'var(--ink)' : 'var(--line-strong)'}`,
                    background: active ? 'var(--ink)' : 'var(--page)',
                    color: active ? '#F4F4F4' : 'var(--ink)',
                    cursor: 'pointer',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 3,
                  }}
                >
                  <span style={{ fontFamily: FONT_MONO, fontSize: 13, fontWeight: 600 }}>{s.label}</span>
                  <span style={{ fontSize: 11.5, opacity: active ? 0.78 : 0.65 }}>{s.hint}</span>
                </button>
              );
            })}

            <button
              type="button"
              aria-pressed={source === 'local' || source === 'magpie'}
              onClick={() => {
                setSource('local');
                setLocalError(null);
              }}
              style={{
                flex: '1 1 190px',
                padding: '10px 14px',
                textAlign: 'left',
                border: `1px solid ${source === 'local' || source === 'magpie' ? 'var(--ink)' : 'var(--line-strong)'}`,
                background: source === 'local' || source === 'magpie' ? 'var(--ink)' : 'var(--page)',
                color: source === 'local' || source === 'magpie' ? '#C4E817' : 'var(--ink)',
                cursor: 'pointer',
                display: 'flex',
                flexDirection: 'column',
                gap: 3,
              }}
            >
              <span style={{ fontFamily: FONT_MONO, fontSize: 13, fontWeight: 600 }}>
                Local / Magpie
              </span>
              <span
                style={{
                  fontSize: 11.5,
                  color: source === 'local' || source === 'magpie' ? 'rgba(244,244,244,0.82)' : 'var(--muted)',
                }}
              >
                ccusage · Claude · Codex · Magpie
              </span>
            </button>
          </div>
        </div>

        {/* Step 02: Remote Handle OR Local Importer */}
        {source === 'local' || source === 'magpie' ? (
          <LocalImportPanel
            lang={lang}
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

              <select
                value={year}
                onChange={(e) => setYear(Number(e.target.value))}
                aria-label="Year"
                className="tw-input"
                style={{ width: 100 }}
              >
                <option value={2026}>2026</option>
                <option value={2025}>2025</option>
              </select>

              <button type="submit" className="tw-btn-primary" disabled={loading}>
                {loading ? t.loadingBtn : t.generateBtn}
              </button>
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

        {/* Scaled MonographWall preview */}
        <div
          onClick={() => onReportReady(demoReport)}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => e.key === 'Enter' && onReportReady(demoReport)}
          aria-label="Open @sleep9ull 2026 Year Wall"
          style={{
            width: '100%',
            overflowX: 'auto',
            cursor: 'pointer',
            border: '1px solid var(--line-strong)',
            background: WALL_THEMES.sheet.bg,
          }}
        >
          <div style={{ minWidth: MONOGRAPH_W, display: 'flex', justifyContent: 'center' }}>
            <MonographWall report={demoReport} theme={WALL_THEMES.sheet} />
          </div>
        </div>
      </section>
    </div>
  );
}
