import { useEffect, useRef, useState } from 'react';
import { domToBlob } from 'modern-screenshot';
import {
  BarChart3,
  Check,
  Code2,
  Copy,
  Download,
  ExternalLink,
  Image as ImageIcon,
  Layers,
  Play,
  RefreshCw,
  Share2,
} from 'lucide-react';
import { copy } from '../i18n';
import type { YearWallReport } from '../shared/schema';
import {
  FONT_MONO,
  formatCost,
  formatShortModel,
  formatTokens,
  WALL_THEME_LIST,
  type WallThemeId,
} from '../theme/design';
import { CARD_LAYOUTS, type CardLayoutId } from './cards/cardRegistry';
import { StoryPlayer } from './StoryPlayer';
import { TelemetryView } from './TelemetryView';
import { FrameCrosshairs } from './PlusMarks';
import { getEmbeddedFontCss } from '../utils/exportFonts';

type WorkspaceMode = 'wall' | 'story' | 'telemetry';
type ShareDestinationId = 'x' | 'threads' | 'bluesky' | 'linkedin' | 'reddit' | 'general';

const SHARE_DESTINATIONS: Array<{ id: ShareDestinationId; label: string }> = [
  { id: 'x', label: 'X' },
  { id: 'threads', label: 'Threads' },
  { id: 'bluesky', label: 'Bluesky' },
  { id: 'linkedin', label: 'LinkedIn' },
  { id: 'reddit', label: 'Reddit' },
  { id: 'general', label: 'Plain Text' },
];

function resolveInitialTheme(): WallThemeId {
  if (typeof window === 'undefined') return 'sheet';
  const raw = new URLSearchParams(window.location.search).get('theme');
  if (raw === 'paper' || raw === 'chartreuse' || raw === 'carbon' || raw === 'sheet') {
    return raw;
  }
  return 'sheet';
}

function buildShareCopy(
  dest: ShareDestinationId,
  report: YearWallReport,
  shareUrl: string,
  isRemote: boolean
): string {
  const tokens = formatTokens(report.totals.totalTokens);
  const cost = formatCost(report.totals.totalCost);
  const streak = `${report.longestStreak.days}d streak`;
  const topModel = report.models[0]?.model ? formatShortModel(report.models[0].model) : null;
  const cachePct = `${report.cache.cacheHitRate.toFixed(1)}% cache hit`;
  const modelLine = topModel ? `Top model: ${topModel} · ${cachePct}` : cachePct;
  const targetUrl = isRemote ? shareUrl : 'https://token-wrapped.com';

  switch (dest) {
    case 'x':
      return [
        `My ${report.year} in AI Tokens`,
        '',
        `${tokens} tokens · ${cost} est. spend · ${streak}`,
        modelLine,
        '',
        targetUrl,
      ].join('\n');
    case 'bluesky':
      return `${report.year} in AI Tokens: ${tokens} tokens, ${cost} est. spend, ${streak}${
        topModel ? `, top model ${topModel}` : ''
      }.\n\n${targetUrl}`;
    case 'threads':
      return [
        `My ${report.year} AI Token Year Wall (${report.sourceLabel})`,
        `${tokens} tokens · ${cost} est. spend · ${streak}`,
        modelLine,
        '',
        targetUrl,
      ].join('\n');
    case 'linkedin':
      return [
        `Wrapped my ${report.year} AI coding usage (${report.sourceLabel}):`,
        `• ${tokens} total tokens (${cost} est. spend)`,
        `• ${streak} (${report.totals.activeDays} active days)`,
        `• ${modelLine}`,
        '',
        `See the full Year Wall: ${targetUrl}`,
      ].join('\n');
    case 'reddit':
      return `My ${report.year} AI Token Year Wall (@${report.user.username}): ${tokens} tokens · ${cost} est. spend · ${streak} · ${modelLine}\n\n${targetUrl}`;
    case 'general':
    default:
      return [
        `@${report.user.username} — ${report.year} AI Token Year Wall (${report.sourceLabel})`,
        `${tokens} tokens · ${cost} est. spend · ${streak}`,
        modelLine,
        targetUrl,
      ].join('\n');
  }
}

function buildIntentUrl(dest: ShareDestinationId, text: string, url: string, report: YearWallReport): string | null {
  switch (dest) {
    case 'x':
      return `https://x.com/intent/post?text=${encodeURIComponent(text)}`;
    case 'threads':
      return `https://www.threads.net/intent/post?text=${encodeURIComponent(text)}`;
    case 'bluesky':
      return `https://bsky.app/intent/compose?text=${encodeURIComponent(text)}`;
    case 'linkedin':
      return `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(url)}`;
    case 'reddit': {
      const redditTitle = `My ${report.year} in AI Tokens: ${formatTokens(
        report.totals.totalTokens
      )} tokens, ${report.longestStreak.days}d streak`;
      return `https://www.reddit.com/submit?url=${encodeURIComponent(url)}&title=${encodeURIComponent(
        redditTitle
      )}`;
    }
    default:
      return null;
  }
}

interface ReportWorkspaceProps {
  report: YearWallReport;
  onBackHome: () => void;
  onRefreshRemote?: () => Promise<void>;
  refreshing?: boolean;
}

export function ReportWorkspace({
  report,
  onBackHome,
  onRefreshRemote,
  refreshing = false,
}: ReportWorkspaceProps) {
  const t = copy;
  const [mode, setMode] = useState<WorkspaceMode>('wall');
  const [layoutId, setLayoutId] = useState<CardLayoutId>('monograph');
  const [themeId, setThemeId] = useState<WallThemeId>(resolveInitialTheme);
  const [exportBusy, setExportBusy] = useState(false);
  const [copyPngBusy, setCopyPngBusy] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [shareDest, setShareDest] = useState<ShareDestinationId>('x');
  const [toast, setToast] = useState<string | null>(null);
  const [copiedFlag, setCopiedFlag] = useState<'url' | 'post' | 'png' | 'md' | 'html' | null>(null);

  const exportCardRef = useRef<HTMLDivElement>(null);

  const activeLayout = CARD_LAYOUTS.find((l) => l.id === layoutId) ?? CARD_LAYOUTS[0];
  const activeTheme = WALL_THEME_LIST.find((th) => th.id === themeId) ?? WALL_THEME_LIST[0];
  const CardComp = activeLayout.Component;

  const isRemote = report.source === 'tokens' || report.source === 'tokscale' || report.source === 'viberank';
  const origin = typeof window !== 'undefined' ? window.location.origin : 'https://token-wrapped.com';
  const themeQuery = activeTheme.id !== 'sheet' ? `?theme=${activeTheme.id}` : '';
  const shareUrl = isRemote
    ? `${origin}/u/${report.source}/${encodeURIComponent(report.user.username)}${themeQuery}`
    : origin;
  const svgUrl = `${origin}/api/card.svg?source=${report.source}&username=${encodeURIComponent(
    report.user.username
  )}&year=${report.year}&theme=${activeTheme.id}`;
  const mdSnippet = `[![@${report.user.username} ${report.year} Token Year Wall](${svgUrl})](${shareUrl})`;
  const htmlSnippet = `<a href="${shareUrl}"><img alt="@${report.user.username} ${report.year} Token Year Wall" src="${svgUrl}" /></a>`;

  const [shareText, setShareText] = useState(() =>
    buildShareCopy('x', report, shareUrl, isRemote)
  );

  useEffect(() => {
    setShareText(buildShareCopy(shareDest, report, shareUrl, isRemote));
  }, [shareDest, report, shareUrl, isRemote]);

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

  const handleCopyPng = async () => {
    if (copyPngBusy || !exportCardRef.current) return;
    if (typeof ClipboardItem === 'undefined' || !navigator.clipboard?.write) {
      flashToast('Browser blocked image clipboard — use Download PNG');
      return;
    }
    setCopyPngBusy(true);
    try {
      const { blob } = await renderExportPngBlob();
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
      setCopiedFlag('png');
      setTimeout(() => setCopiedFlag(null), 1800);
      flashToast('Card PNG copied to clipboard');
    } catch {
      flashToast('Clipboard image blocked — use Download PNG');
    } finally {
      setCopyPngBusy(false);
    }
  };

  const handleCopy = async (
    kind: 'url' | 'post' | 'md' | 'html',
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
        <StoryPlayer report={report} onFinish={() => setMode('wall')} />
      ) : mode === 'telemetry' ? (
        <TelemetryView report={report} />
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
                    {l.label}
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
                      title={th.name}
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
                      <span>{th.name}</span>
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

              <button
                type="button"
                className="tw-btn-ghost"
                aria-expanded={shareOpen}
                style={{
                  height: 44,
                  ...(shareOpen
                    ? { background: 'var(--ink)', borderColor: 'var(--ink)', color: '#F4F4F4' }
                    : {}),
                }}
                onClick={() => setShareOpen((prev) => !prev)}
              >
                <Share2 size={15} />
                {t.shareBtn}
              </button>

              <button
                type="button"
                className="tw-btn-ghost"
                style={{ height: 44 }}
                disabled={copyPngBusy}
                onClick={handleCopyPng}
              >
                {copiedFlag === 'png' ? <Check size={14} /> : <ImageIcon size={14} />}
                {copyPngBusy ? 'Copying PNG...' : copiedFlag === 'png' ? t.copied : t.copyImage}
              </button>
            </div>

            {toast && (
              <span style={{ fontFamily: FONT_MONO, fontSize: 12, color: 'var(--teal)' }}>
                {toast}
              </span>
            )}
          </div>

          {/* Interactive Share Panel */}
          {shareOpen && (
            <section
              aria-label="Share Year Wall"
              style={{
                position: 'relative',
                border: '1px solid var(--line-strong)',
                background: 'var(--surface)',
                padding: 18,
                display: 'flex',
                flexDirection: 'column',
                gap: 14,
              }}
            >
              <FrameCrosshairs />

              <div
                style={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 10,
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 8,
                    fontFamily: FONT_MONO,
                    fontSize: 11,
                    letterSpacing: '0.1em',
                    color: 'var(--muted)',
                  }}
                >
                  <Share2 size={14} />
                  <span>{t.shareKicker}</span>
                </div>

                {/* Destination chips */}
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                  {SHARE_DESTINATIONS.map((dest) => {
                    const active = dest.id === shareDest;
                    return (
                      <button
                        key={dest.id}
                        type="button"
                        aria-pressed={active}
                        onClick={() => setShareDest(dest.id)}
                        style={{
                          height: 28,
                          padding: '0 10px',
                          border: `1px solid ${active ? 'var(--ink)' : 'var(--line-strong)'}`,
                          background: active ? 'var(--ink)' : 'var(--page)',
                          color: active ? '#C4E817' : 'var(--ink)',
                          fontFamily: FONT_MONO,
                          fontSize: 11,
                          fontWeight: active ? 600 : 500,
                          cursor: 'pointer',
                        }}
                      >
                        {dest.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <textarea
                value={shareText}
                onChange={(e) => setShareText(e.target.value)}
                rows={6}
                aria-label="Editable share post copy"
                style={{
                  width: '100%',
                  padding: 12,
                  border: '1px solid var(--line-strong)',
                  background: 'var(--page)',
                  color: 'var(--ink)',
                  fontFamily: FONT_MONO,
                  fontSize: 12,
                  lineHeight: 1.55,
                  resize: 'vertical',
                }}
              />

              <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 10 }}>
                {(() => {
                  const activeDest =
                    SHARE_DESTINATIONS.find((d) => d.id === shareDest) ?? SHARE_DESTINATIONS[0];
                  const intentHref = buildIntentUrl(shareDest, shareText, shareUrl, report);
                  return (
                    <>
                      <button
                        type="button"
                        className="tw-btn-primary"
                        onClick={() =>
                          handleCopy(
                            'post',
                            shareText,
                            `Copied for ${activeDest.label} — paste to post with your Year Wall card image & link`
                          )
                        }
                      >
                        {copiedFlag === 'post' ? <Check size={14} /> : <Copy size={14} />}
                        {copiedFlag === 'post'
                          ? t.copied
                          : `Copy Post for ${activeDest.label}`}
                      </button>

                      {intentHref && (
                        <button
                          type="button"
                          className="tw-btn-ghost"
                          style={{ height: 44 }}
                          onClick={async () => {
                            await handleCopy(
                              'post',
                              shareText,
                              `Copied & opening ${activeDest.label}`
                            );
                            window.open(intentHref, '_blank', 'noopener,noreferrer');
                          }}
                        >
                          <ExternalLink size={14} />
                          Copy &amp; Open {activeDest.label}
                        </button>
                      )}
                    </>
                  );
                })()}

                {isRemote && (
                  <button
                    type="button"
                    className="tw-btn-ghost"
                    style={{ height: 44 }}
                    onClick={() => handleCopy('url', shareUrl, 'Share URL copied')}
                  >
                    {copiedFlag === 'url' ? <Check size={14} /> : <Copy size={14} />}
                    {copiedFlag === 'url' ? t.copied : t.copyLinkOnly}
                  </button>
                )}

                <button
                  type="button"
                  className="tw-btn-ghost"
                  style={{ height: 44 }}
                  disabled={copyPngBusy}
                  onClick={handleCopyPng}
                >
                  {copiedFlag === 'png' ? <Check size={14} /> : <ImageIcon size={14} />}
                  {copiedFlag === 'png' ? t.copied : t.copyImage}
                </button>
              </div>

              <div
                style={{
                  fontFamily: FONT_MONO,
                  fontSize: 11,
                  lineHeight: 1.5,
                  color: 'var(--muted)',
                }}
              >
                {isRemote
                  ? 'Link embeds a live 1200×630 PNG Year Wall card (twitter:card = summary_large_image) — pasting on X attaches the image & link automatically.'
                  : 'Magpie reports stay private in your browser — click Copy PNG or Download PNG to attach the image with your post.'}
              </div>
            </section>
          )}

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
              <div style={{ fontSize: 13.5, color: 'var(--muted)' }}>{t.magpieNoEmbed}</div>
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
