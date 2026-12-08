import { useRef, useState } from 'react';
import { domToBlob } from 'modern-screenshot';
import { BarChart3, Check, Code2, Copy, Download, Layers, Play, RefreshCw } from 'lucide-react';
import { copy, type Lang } from '../i18n';
import type { YearWallReport } from '../shared/schema';
import { FONT_MONO, WALL_THEME_LIST, type WallThemeId } from '../theme/design';
import { CARD_LAYOUTS, type CardLayoutId } from './cards/cardRegistry';
import { StoryPlayer } from './StoryPlayer';
import { TelemetryView } from './TelemetryView';
import { FrameCrosshairs } from './PlusMarks';
import { getEmbeddedFontCss } from '../utils/exportFonts';

type WorkspaceMode = 'wall' | 'story' | 'telemetry';

interface ReportWorkspaceProps {
  report: YearWallReport;
  lang: Lang;
  onBackHome: () => void;
  onRefreshRemote?: () => Promise<void>;
  refreshing?: boolean;
}

export function ReportWorkspace({
  report,
  lang,
  onBackHome,
  onRefreshRemote,
  refreshing = false,
}: ReportWorkspaceProps) {
  const t = copy[lang];
  const [mode, setMode] = useState<WorkspaceMode>('wall');
  const [layoutId, setLayoutId] = useState<CardLayoutId>('monograph');
  const [themeId, setThemeId] = useState<WallThemeId>('sheet');
  const [exportBusy, setExportBusy] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [copiedFlag, setCopiedFlag] = useState<'url' | 'md' | 'html' | null>(null);

  const exportCardRef = useRef<HTMLDivElement>(null);

  const activeLayout = CARD_LAYOUTS.find((l) => l.id === layoutId) ?? CARD_LAYOUTS[0];
  const activeTheme = WALL_THEME_LIST.find((th) => th.id === themeId) ?? WALL_THEME_LIST[0];
  const CardComp = activeLayout.Component;

  const isRemote = report.source === 'tokens' || report.source === 'tokscale' || report.source === 'viberank';
  const origin = typeof window !== 'undefined' ? window.location.origin : 'https://token-wrapped.com';
  const shareUrl = isRemote
    ? `${origin}/u/${report.source}/${encodeURIComponent(report.user.username)}`
    : origin;
  const svgUrl = `${origin}/api/card.svg?source=${report.source}&username=${encodeURIComponent(
    report.user.username
  )}&year=${report.year}&theme=${activeTheme.id}`;
  const mdSnippet = `[![@${report.user.username} ${report.year} Token Year Wall](${svgUrl})](${shareUrl})`;
  const htmlSnippet = `<a href="${shareUrl}"><img alt="@${report.user.username} ${report.year} Token Year Wall" src="${svgUrl}" /></a>`;

  const flashToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 2600);
  };

  const handleDownloadPng = async () => {
    if (exportBusy || !exportCardRef.current) return;
    setExportBusy(true);
    try {
      await document.fonts.ready;
      const fontCss = await getEmbeddedFontCss();
      const scale = activeLayout.id === 'monograph' ? 2 : 3;
      const blob = await domToBlob(exportCardRef.current, {
        width: activeLayout.width,
        height: activeLayout.height,
        scale,
        type: 'image/png',
        font: {
          cssText: fontCss,
        },
        features: {
          fixSvgXmlDecode: true,
        },
        style: {
          position: 'static',
          left: '0',
          top: '0',
          opacity: '1',
          transform: 'none',
          margin: '0',
        },
      });
      if (!blob) throw new Error('PNG capture failed');
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `token-wrapped-${report.user.username}-${report.year}-${activeLayout.id}-${activeTheme.id}.png`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 10000);
      flashToast(
        `${activeLayout.width * scale}×${activeLayout.height * scale}px PNG downloaded`
      );
    } catch (err) {
      flashToast(err instanceof Error ? err.message : 'Export failed');
    } finally {
      setExportBusy(false);
    }
  };

  const handleCopy = async (kind: 'url' | 'md' | 'html', value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedFlag(kind);
      setTimeout(() => setCopiedFlag(null), 1600);
    } catch {
      flashToast('Clipboard blocked');
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      {/* Workspace Action & Mode Strip */}
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: 12,
          paddingBottom: 14,
          borderBottom: '1px solid var(--line)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          <button
            type="button"
            className="essay-control essay-control-btn"
            onClick={onBackHome}
          >
            {t.newHandle}
          </button>

          <span style={{ fontFamily: FONT_MONO, fontSize: 12, color: 'var(--ink)' }}>
            @{report.user.username}
            <span style={{ color: 'var(--muted)' }}> · {report.sourceLabel} · {report.year}</span>
          </span>

          {isRemote && onRefreshRemote && (
            <button
              type="button"
              className="essay-control essay-control-btn"
              onClick={onRefreshRemote}
              disabled={refreshing}
              title="Refresh live data"
            >
              <RefreshCw size={12} />
              <span style={{ marginLeft: 5 }}>{refreshing ? '...' : 'Refresh'}</span>
            </button>
          )}
        </div>

        {/* Mode Segmented Control */}
        <div className="essay-seg-group" role="tablist" aria-label="View mode">
          <button
            type="button"
            role="tab"
            aria-pressed={mode === 'wall'}
            className="essay-seg"
            onClick={() => setMode('wall')}
          >
            <Layers size={12} />
            {t.modeWall}
          </button>
          <button
            type="button"
            role="tab"
            aria-pressed={mode === 'story'}
            className="essay-seg"
            onClick={() => setMode('story')}
          >
            <Play size={12} />
            {t.modeStory}
          </button>
          <button
            type="button"
            role="tab"
            aria-pressed={mode === 'telemetry'}
            className="essay-seg"
            onClick={() => setMode('telemetry')}
          >
            <BarChart3 size={12} />
            {t.modeTelemetry}
          </button>
        </div>
      </div>

      {/* Mode Content */}
      {mode === 'story' ? (
        <StoryPlayer report={report} lang={lang} onFinish={() => setMode('wall')} />
      ) : mode === 'telemetry' ? (
        <TelemetryView report={report} lang={lang} />
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
          {/* Layout & Theme Toolbar */}
          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: 14,
              padding: '12px 14px',
              border: '1px solid var(--line)',
              background: 'var(--surface)',
            }}
          >
            {/* Layout selector */}
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <span style={{ fontFamily: FONT_MONO, fontSize: 10.5, letterSpacing: '0.08em', color: 'var(--muted)', textTransform: 'uppercase' }}>
                {t.layoutLabel}:
              </span>
              <div className="essay-seg-group">
                {CARD_LAYOUTS.map((l) => (
                  <button
                    key={l.id}
                    type="button"
                    aria-pressed={l.id === layoutId}
                    className="essay-seg"
                    onClick={() => setLayoutId(l.id)}
                  >
                    {lang === 'zh' ? l.zhLabel : l.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Theme swatches */}
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
              <span style={{ fontFamily: FONT_MONO, fontSize: 10.5, letterSpacing: '0.08em', color: 'var(--muted)', textTransform: 'uppercase' }}>
                {t.themeLabel}:
              </span>
              <div style={{ display: 'flex', gap: 8 }}>
                {WALL_THEME_LIST.map((th) => {
                  const active = th.id === themeId;
                  return (
                    <button
                      key={th.id}
                      type="button"
                      aria-pressed={active}
                      title={lang === 'zh' ? th.zhName : th.name}
                      onClick={() => setThemeId(th.id)}
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 6,
                        height: 28,
                        padding: '0 9px',
                        border: `1px solid ${active ? 'var(--ink)' : 'var(--line-strong)'}`,
                        background: active ? 'var(--ink)' : 'var(--page)',
                        color: active ? '#F4F4F4' : 'var(--ink)',
                        fontFamily: FONT_MONO,
                        fontSize: 10.5,
                        cursor: 'pointer',
                      }}
                    >
                      <span
                        style={{
                          width: 10,
                          height: 10,
                          background: th.swatch,
                          border: '1px solid rgba(0,0,0,0.28)',
                          display: 'inline-block',
                        }}
                      />
                      <span>{lang === 'zh' ? th.zhName : th.name}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Interactive Wall Stage */}
          <div
            style={{
              width: '100%',
              overflowX: 'auto',
              border: '1px solid var(--line-strong)',
              background: 'var(--surface-soft)',
              padding: 'clamp(14px, 3vw, 28px)',
              display: 'flex',
              justifyContent: 'center',
            }}
          >
            <div style={{ boxShadow: '0 22px 60px rgba(17, 24, 39, 0.14)', flexShrink: 0 }}>
              <CardComp report={report} theme={activeTheme} />
            </div>
          </div>

          {/* Action Buttons Bar */}
          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
              <button
                type="button"
                className="tw-btn-primary"
                disabled={exportBusy}
                onClick={handleDownloadPng}
              >
                <Download size={15} />
                {exportBusy ? 'Rendering PNG...' : t.exportPng}
              </button>

              {isRemote && (
                <button
                  type="button"
                  className="tw-btn-ghost"
                  style={{ height: 44 }}
                  onClick={() => handleCopy('url', shareUrl)}
                >
                  {copiedFlag === 'url' ? <Check size={14} /> : <Copy size={14} />}
                  {copiedFlag === 'url' ? t.copied : t.copyLink}
                </button>
              )}
            </div>

            {toast && (
              <span style={{ fontFamily: FONT_MONO, fontSize: 12, color: 'var(--teal)' }}>
                {toast}
              </span>
            )}
          </div>

          {/* Embeddable Live SVG Badge Panel (for README & sleep9ull.com) */}
          <section
            style={{
              position: 'relative',
              border: '1px solid var(--line)',
              background: 'var(--surface)',
              padding: 18,
              display: 'flex',
              flexDirection: 'column',
              gap: 12,
            }}
          >
            <FrameCrosshairs />
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontFamily: FONT_MONO, fontSize: 11, letterSpacing: '0.1em', color: 'var(--muted)' }}>
              <Code2 size={14} />
              <span>{t.embedKicker}</span>
            </div>

            {isRemote ? (
              <>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                  <button
                    type="button"
                    className="essay-control essay-control-btn"
                    onClick={() => handleCopy('md', mdSnippet)}
                  >
                    {copiedFlag === 'md' ? <Check size={12} /> : <Copy size={12} />}
                    <span style={{ marginLeft: 5 }}>{copiedFlag === 'md' ? t.copied : t.copyMd}</span>
                  </button>
                  <button
                    type="button"
                    className="essay-control essay-control-btn"
                    onClick={() => handleCopy('html', htmlSnippet)}
                  >
                    {copiedFlag === 'html' ? <Check size={12} /> : <Copy size={12} />}
                    <span style={{ marginLeft: 5 }}>{copiedFlag === 'html' ? t.copied : t.copyHtml}</span>
                  </button>
                </div>

                <pre
                  style={{
                    margin: 0,
                    padding: 10,
                    border: '1px solid var(--line)',
                    background: 'var(--page)',
                    fontFamily: FONT_MONO,
                    fontSize: 11,
                    overflowX: 'auto',
                    color: 'var(--ink)',
                  }}
                >
                  {mdSnippet}
                </pre>
              </>
            ) : (
              <div style={{ fontSize: 13.5, color: 'var(--muted)' }}>{t.localNoEmbed}</div>
            )}
          </section>

          {/* Offscreen full-scale capture node for crisp PNG export */}
          <div
            aria-hidden="true"
            style={{
              position: 'fixed',
              left: -99999,
              top: 0,
              width: activeLayout.width,
              height: activeLayout.height,
              pointerEvents: 'none',
            }}
          >
            <div ref={exportCardRef} style={{ width: activeLayout.width, height: activeLayout.height }}>
              <CardComp report={report} theme={activeTheme} />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
