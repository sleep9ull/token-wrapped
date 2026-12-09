import { useEffect, useRef, useState } from 'react';
import { domToBlob } from 'modern-screenshot';
import {
  BarChart3,
  Check,
  Copy,
  Download,
  Layers,
  Play,
  RefreshCw,
} from 'lucide-react';
import { copy } from '../i18n';
import type { YearWallReport } from '../shared/schema';
import {
  FONT_MONO,
  WALL_THEME_LIST,
  type WallThemeId,
} from '../theme/design';
import { CARD_LAYOUTS, type CardLayoutId } from './cards/cardRegistry';
import { StoryPlayer } from './StoryPlayer';
import { TelemetryView } from './TelemetryView';
import { FrameCrosshairs } from './PlusMarks';
import { ResponsiveCardFrame } from './ResponsiveCardFrame';
import { getEmbeddedFontCss } from '../utils/exportFonts';

type WorkspaceMode = 'wall' | 'story' | 'telemetry';
type ShareDestinationId = 'x' | 'threads' | 'bluesky' | 'linkedin' | 'reddit' | 'general';

const SHARE_DESTINATIONS: Array<{ id: ShareDestinationId; label: string }> = [
  { id: 'x', label: 'X' },
  { id: 'linkedin', label: 'LinkedIn' },
  { id: 'threads', label: 'Threads' },
  { id: 'bluesky', label: 'Bluesky' },
  { id: 'reddit', label: 'Reddit' },
  { id: 'general', label: 'Text' },
];

function resolveInitialTheme(): WallThemeId {
  if (typeof window === 'undefined') return 'sheet';
  const raw = new URLSearchParams(window.location.search).get('theme');
  if (raw === 'carbon' || raw === 'sheet') {
    return raw;
  }
  return 'sheet';
}

const CARD_OG_VERSION = '3';

function buildShareSnapshotVersion(report: YearWallReport): string {
  const datePart = (report.asOfDate || report.lastActiveDate || String(report.year))
    .replace(/[^0-9]/g, '')
    .slice(-6);
  const sig = Math.abs(
    Math.round(report.totals.totalTokens / 1e6) * 31 +
      report.longestStreak.days * 17 +
      Math.round(report.totals.totalCost)
  )
    .toString(36)
    .slice(0, 5);
  return `${CARD_OG_VERSION}.${datePart}${sig ? `-${sig}` : ''}`;
}

function buildShareCopy(
  dest: ShareDestinationId,
  report: YearWallReport,
  shareUrl: string,
  isRemote: boolean
): string {
  const homeUrl = 'https://token-wrapped.com';

  switch (dest) {
    case 'x':
      return isRemote
        ? [
            `Just unwrapped my ${report.year} in AI tokens.`,
            'Every late-night prompt, streak, and favorite model — mapped into one wall.',
            '',
            `Wrap yours: ${homeUrl}`,
            '',
            'My wall ↓',
            shareUrl,
          ].join('\n')
        : [
            `Just unwrapped my ${report.year} in AI tokens.`,
            'Every late-night prompt, streak, and favorite model — mapped into one wall.',
            '',
            'Get yours ↓',
            homeUrl,
          ].join('\n');
    case 'linkedin':
      return isRemote
        ? [
            `Wrapped up my ${report.year} AI coding year.`,
            'It’s wild seeing a whole year of prompts, models, and building cadence distilled into a single architectural wall.',
            '',
            `My Year Wall: ${shareUrl}`,
            `Generate yours: ${homeUrl}`,
          ].join('\n')
        : [
            `Wrapped up my ${report.year} AI coding year.`,
            'It’s wild seeing a whole year of prompts, models, and building cadence distilled into a single architectural wall.',
            '',
            'Generate your own Year Wall:',
            homeUrl,
          ].join('\n');
    case 'threads':
      return isRemote
        ? `Unwrapped my ${report.year} in AI tokens — here’s what a full year of building with AI actually looks like.\n\nMy wall: ${shareUrl}\nTry yours: ${homeUrl}`
        : `Unwrapped my ${report.year} in AI tokens — here’s what a full year of building with AI actually looks like.\n\nTry yours: ${homeUrl}`;
    case 'bluesky':
      return isRemote
        ? `My ${report.year} AI coding year, unwrapped. Every prompt, model shift, and streak in one wall.\n\nMy wall: ${shareUrl}\nWrap yours: ${homeUrl}`
        : `My ${report.year} AI coding year, unwrapped. Every prompt, model shift, and streak in one wall.\n\nWrap yours: ${homeUrl}`;
    case 'reddit':
      return isRemote
        ? `Unwrapped my ${report.year} AI coding year into a Year Wall — models, cadence, and daily activity in one snapshot.\n\nMy wall: ${shareUrl}\nGenerate yours: ${homeUrl}`
        : `Unwrapped my ${report.year} AI coding year into a Year Wall — models, cadence, and daily activity in one snapshot.\n\nGenerate yours here: ${homeUrl}`;
    case 'general':
    default:
      return isRemote
        ? `My ${report.year} AI year, unwrapped.\n\nMy wall: ${shareUrl}\nWrap yours: ${homeUrl}`
        : `My ${report.year} AI year, unwrapped — wrap yours:\n${homeUrl}`;
  }
}

interface ReportWorkspaceProps {
  report: YearWallReport;
  onBackHome: () => void;
  onRefreshRemote?: () => Promise<void>;
  onUpdateLocalHandle?: (handle: string) => void;
  refreshing?: boolean;
}

export function ReportWorkspace({
  report,
  onBackHome,
  onRefreshRemote,
  onUpdateLocalHandle,
  refreshing = false,
}: ReportWorkspaceProps) {
  const t = copy;
  const [mode, setMode] = useState<WorkspaceMode>('story');
  const [layoutId, setLayoutId] = useState<CardLayoutId>(() =>
    typeof window !== 'undefined' && window.matchMedia('(max-width: 640px)').matches
      ? 'portrait'
      : 'landscape'
  );
  const [themeId, setThemeId] = useState<WallThemeId>(resolveInitialTheme);
  const [exportBusy, setExportBusy] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [copiedFlag, setCopiedFlag] = useState<ShareDestinationId | 'md' | 'html' | null>(null);
  const [editingHandle, setEditingHandle] = useState(false);
  const [handleDraft, setHandleDraft] = useState(report.user.username);

  const exportCardRef = useRef<HTMLDivElement>(null);
  const [draftTick, setDraftTick] = useState(0);
  const prevReportRef = useRef(report);
  const prevRefreshingRef = useRef(refreshing);

  useEffect(() => {
    const wasRefreshing = prevRefreshingRef.current;
    prevRefreshingRef.current = refreshing;
    const reportChanged = prevReportRef.current !== report;
    prevReportRef.current = report;

    if (reportChanged || (wasRefreshing && !refreshing)) {
      setDraftTick((tick) => tick + 1);
    }
  }, [report, refreshing]);

  const activeLayout = CARD_LAYOUTS.find((l) => l.id === layoutId) ?? CARD_LAYOUTS[0];
  const activeTheme = WALL_THEME_LIST.find((th) => th.id === themeId) ?? WALL_THEME_LIST[0];
  const CardComp = activeLayout.Component;

  const isRemote =
    !report.isDemo &&
    (report.source === 'tokens' || report.source === 'tokscale' || report.source === 'viberank');
  const origin = typeof window !== 'undefined' ? window.location.origin : 'https://token-wrapped.com';
  const themeQuery = activeTheme.id !== 'sheet' ? `?theme=${activeTheme.id}` : '';
  const canonicalShareUrl = isRemote
    ? `${origin}/u/${report.source}/${encodeURIComponent(report.user.username)}${themeQuery}`
    : origin;
  const shareParams = new URLSearchParams();
  if (activeTheme.id !== 'sheet') {
    shareParams.set('theme', activeTheme.id);
  }
  shareParams.set('v', buildShareSnapshotVersion(report));
  const shareUrl = isRemote
    ? `${origin}/u/${report.source}/${encodeURIComponent(report.user.username)}?${shareParams.toString()}`
    : origin;
  const svgUrl = `${origin}/api/card.svg?source=${report.source}&username=${encodeURIComponent(
    report.user.username
  )}&year=${report.year}&theme=${activeTheme.id}`;
  const mdSnippet = `[![@${report.user.username} ${report.year} Token Year Wall](${svgUrl})](${canonicalShareUrl})`;
  const htmlSnippet = `<a href="${canonicalShareUrl}"><img alt="@${report.user.username} ${report.year} Token Year Wall" src="${svgUrl}" /></a>`;

  const flashToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3200);
  };

  const renderExportPngBlob = async (): Promise<{ blob: Blob; scale: number }> => {
    if (!exportCardRef.current) {
      throw new Error('Export card unavailable');
    }
    await document.fonts.ready;
    const fontCss = await getEmbeddedFontCss();
    const scale = activeLayout.id === 'landscape' ? 2 : 3;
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
    return { blob, scale };
  };

  const handleDownloadPng = async () => {
    if (exportBusy || !exportCardRef.current) return;
    setExportBusy(true);
    try {
      const { blob, scale } = await renderExportPngBlob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `token-wrapped-${report.isDemo ? 'demo' : report.user.username}-${report.year}-${activeLayout.id}-${activeTheme.id}.png`;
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

  const handleCopy = async (
    kind: ShareDestinationId | 'md' | 'html',
    value: string,
    customToast?: string
  ) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedFlag(kind);
      setTimeout(() => setCopiedFlag(null), 1800);
      if (customToast) flashToast(customToast);
    } catch {
      flashToast('Clipboard blocked');
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      {/* Workspace Action & Mode Strip */}
      <div className="tw-ws-topbar">
        <div className="tw-ws-meta">
          <button
            type="button"
            className="essay-control essay-control-btn"
            onClick={onBackHome}
          >
            {t.newHandle}
          </button>

          <span className="tw-ws-user-tag">
            {report.isDemo ? (
              <>
                Preview Demo
                <span style={{ color: 'var(--muted)' }}> · {report.year} · Data Only</span>
              </>
            ) : (
              <>
                @{report.user.username}
                <span style={{ color: 'var(--muted)' }}> · {report.sourceLabel} · {report.year}</span>
              </>
            )}
          </span>

          {report.source === 'local' && !report.isDemo && onUpdateLocalHandle && (
            editingHandle ? (
              <form
                autoComplete="off"
                onSubmit={(e) => {
                  e.preventDefault();
                  onUpdateLocalHandle(handleDraft);
                  setEditingHandle(false);
                }}
                style={{ display: 'inline-flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}
              >
                <input
                  type="search"
                  name="tw_edit_handle_query"
                  className="tw-input"
                  value={handleDraft}
                  onChange={(e) => setHandleDraft(e.target.value)}
                  placeholder="handle"
                  autoFocus
                  autoComplete="off"
                  autoCapitalize="off"
                  autoCorrect="off"
                  spellCheck={false}
                  data-1p-ignore="true"
                  data-lpignore="true"
                  data-bwignore="true"
                  data-form-type="other"
                  style={{ height: 30, width: 148, padding: '0 8px', fontSize: 12 }}
                />
                <button type="submit" className="essay-control essay-control-btn">
                  Apply
                </button>
                <button
                  type="button"
                  className="essay-control essay-control-btn"
                  onClick={() => setEditingHandle(false)}
                >
                  Cancel
                </button>
              </form>
            ) : (
              <button
                type="button"
                className="essay-control essay-control-btn"
                onClick={() => {
                  setHandleDraft(report.user.username);
                  setEditingHandle(true);
                }}
              >
                Edit @handle
              </button>
            )
          )}

          {isRemote && onRefreshRemote && (
            <button
              type="button"
              className="tw-ws-refresh-btn"
              onClick={onRefreshRemote}
              disabled={refreshing}
              title="Refresh live data"
            >
              <RefreshCw size={12} />
              <span>{refreshing ? '...' : 'Refresh'}</span>
            </button>
          )}
        </div>

        {/* Mode Controls: standalone borderless Story button + Year Wall / Full Telemetry switcher */}
        <div className="tw-ws-mode-controls">
          <button
            type="button"
            aria-pressed={mode === 'story'}
            className={`tw-story-text-btn${mode === 'story' ? ' is-active' : ''}`}
            onClick={() => setMode('story')}
          >
            <Play
              size={12}
              fill={mode === 'story' ? 'currentColor' : 'none'}
              className="tw-story-text-icon"
            />
            <span>{t.modeStory}</span>
          </button>

          <div className="tw-ws-modes" role="tablist" aria-label="View mode">
            <button
              type="button"
              role="tab"
              aria-pressed={mode === 'wall'}
              className="essay-seg"
              onClick={() => setMode('wall')}
            >
              <Layers size={12} className="tw-seg-icon" />
              {t.modeWall}
            </button>
            <button
              type="button"
              role="tab"
              aria-pressed={mode === 'telemetry'}
              className="essay-seg"
              onClick={() => setMode('telemetry')}
            >
              <BarChart3 size={12} className="tw-seg-icon" />
              {t.modeTelemetry}
            </button>
          </div>
        </div>
      </div>

      {/* Mode Content */}
      {mode === 'story' ? (
        <StoryPlayer report={report} onFinish={() => setMode('wall')} />
      ) : mode === 'telemetry' ? (
        <TelemetryView report={report} />
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 20, minWidth: 0 }}>
          {/* Layout & Theme Toolbar */}
          <div className="tw-ws-toolbar">
            {/* Layout selector */}
            <div className="tw-ws-toolbar-group">
              <span style={{ fontFamily: FONT_MONO, fontSize: 10.5, letterSpacing: '0.08em', color: 'var(--muted)', textTransform: 'uppercase' }}>
                {t.layoutLabel}:
              </span>
              <div className="tw-layout-seg-group">
                {CARD_LAYOUTS.map((l) => (
                  <button
                    key={l.id}
                    type="button"
                    aria-pressed={l.id === layoutId}
                    className="essay-seg"
                    onClick={() => setLayoutId(l.id)}
                  >
                    {l.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Theme swatches */}
            <div className="tw-ws-toolbar-group">
              <span style={{ fontFamily: FONT_MONO, fontSize: 10.5, letterSpacing: '0.08em', color: 'var(--muted)', textTransform: 'uppercase' }}>
                {t.themeLabel}:
              </span>
              <div className="tw-layout-seg-group">
                {WALL_THEME_LIST.map((th) => {
                  const active = th.id === themeId;
                  return (
                    <button
                      key={th.id}
                      type="button"
                      aria-pressed={active}
                      title={th.name}
                      onClick={() => setThemeId(th.id)}
                      className="essay-seg"
                    >
                      <span
                        className="tw-theme-swatch"
                        style={{
                          background: th.swatch,
                          borderColor: active ? 'rgba(255,255,255,0.38)' : 'rgba(0,0,0,0.28)',
                        }}
                      />
                      <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>{th.name}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Interactive Wall Stage */}
          <ResponsiveCardFrame
            width={activeLayout.width}
            height={activeLayout.height}
            background={activeTheme.bg}
          >
            <CardComp
              key={`${layoutId}-${themeId}-${draftTick}`}
              report={report}
              theme={activeTheme}
              animate
            />
          </ResponsiveCardFrame>

          {/* Action & Direct Share Bar */}
          <div className="tw-ws-action-bar">
            <div className="tw-ws-actions">
              <button
                type="button"
                className="tw-btn-primary"
                disabled={exportBusy}
                onClick={handleDownloadPng}
              >
                <Download size={15} />
                {exportBusy ? 'Rendering PNG...' : t.exportPng}
              </button>

              <div className="tw-share-strip" role="group" aria-label="Copy share post">
                <span className="tw-share-label">Share:</span>
                <div className="tw-share-buttons">
                  {SHARE_DESTINATIONS.map((dest) => {
                    const active = copiedFlag === dest.id;
                    return (
                      <button
                        key={dest.id}
                        type="button"
                        className="tw-btn-ghost tw-share-btn"
                        style={
                          active
                            ? {
                                background: 'var(--ink)',
                                borderColor: 'var(--ink)',
                                color: '#C4E817',
                              }
                            : undefined
                        }
                        onClick={() =>
                          handleCopy(
                            dest.id,
                            buildShareCopy(dest.id, report, shareUrl, isRemote),
                            `Copied for ${dest.label}`
                          )
                        }
                      >
                        {active ? <Check size={13} /> : <Copy size={13} />}
                        <span>{active ? t.copied : dest.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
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
              minWidth: 0,
              maxWidth: '100%',
            }}
          >
            <FrameCrosshairs />
            <div
              style={{
                fontFamily: FONT_MONO,
                fontSize: 10.5,
                letterSpacing: '0.08em',
                textTransform: 'uppercase',
                color: 'var(--muted)',
                whiteSpace: 'nowrap',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
              }}
            >
              {t.embedKicker}
            </div>

            {isRemote ? (
              <div className="tw-embed-actions">
                <button
                  type="button"
                  className="essay-control essay-control-btn"
                  onClick={() => handleCopy('md', mdSnippet, 'Markdown embed copied')}
                >
                  {copiedFlag === 'md' ? <Check size={12} /> : <Copy size={12} />}
                  <span style={{ marginLeft: 5 }}>{copiedFlag === 'md' ? t.copied : t.copyMd}</span>
                </button>
                <button
                  type="button"
                  className="essay-control essay-control-btn"
                  onClick={() => handleCopy('html', htmlSnippet, 'HTML embed copied')}
                >
                  {copiedFlag === 'html' ? <Check size={12} /> : <Copy size={12} />}
                  <span style={{ marginLeft: 5 }}>{copiedFlag === 'html' ? t.copied : t.copyHtml}</span>
                </button>
              </div>
            ) : (
              <div style={{ fontSize: 13.5, color: 'var(--muted)' }}>
                {report.isDemo
                  ? 'Preview demo shows sample data only — wrap your own handle to get a live share link & embeddable SVG badge.'
                  : t.localNoEmbed}
              </div>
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
