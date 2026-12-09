import { useState } from 'react';
import { Check, Copy, Lock, Terminal } from 'lucide-react';
import { copy } from '../i18n';
import { decodeLocalPayloadToken } from '../shared/localPayload';
import type { YearWallReport } from '../shared/schema';
import { FONT_MONO } from '../theme/design';

interface LocalImportPanelProps {
  year: number;
  usernameHint: string;
  onReportReady: (report: YearWallReport) => void;
}

export function LocalImportPanel({
  year,
  usernameHint,
  onReportReady,
}: LocalImportPanelProps) {
  const t = copy;
  const [labelName, setLabelName] = useState(usernameHint || '');
  const [pasteInput, setPasteInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copiedCmd, setCopiedCmd] = useState(false);

  const cleanHandle = labelName.trim().replace(/^@/, '');
  const origin =
    typeof window !== 'undefined' && window.location?.origin
      ? window.location.origin
      : 'https://token-wrapped.com';
  const isLocalOrigin =
    typeof window !== 'undefined' &&
    (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1');

  const cmdParts = ['npx', 'token-wrapped-cli'];
  if (cleanHandle) {
    cmdParts.push('--name', /\s/.test(cleanHandle) ? JSON.stringify(cleanHandle) : cleanHandle);
  }
  if (year !== 2026) {
    cmdParts.push('--year', String(year));
  }
  if (isLocalOrigin) {
    cmdParts.push('--url', origin);
  }
  const command = cmdParts.join(' ');

  const handleCopyCmd = async () => {
    try {
      await navigator.clipboard.writeText(command);
      setCopiedCmd(true);
      setTimeout(() => setCopiedCmd(false), 1600);
    } catch {
      // Ignore clipboard restrictions
    }
  };

  const handleDecodePaste = async () => {
    setBusy(true);
    setError(null);
    try {
      const report = await decodeLocalPayloadToken(pasteInput);
      onReportReady(report);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to decode local payload');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      {/* Privacy Guarantee Banner */}
      <div
        style={{
          padding: '12px 14px',
          border: '1px solid var(--line-strong)',
          background: 'var(--page)',
          display: 'flex',
          flexDirection: 'column',
          gap: 6,
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 8,
            fontFamily: FONT_MONO,
            fontSize: 11.5,
            color: 'var(--teal)',
          }}
        >
          <Lock size={14} />
          <span>{t.localPanelTitle}</span>
        </div>
        <div style={{ fontSize: 13.5, lineHeight: 1.5, color: 'var(--muted)' }}>
          {t.localPanelSub}
        </div>
      </div>

      {/* Optional Handle Override */}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center' }}>
        <label
          htmlFor="tw-local-handle"
          style={{ fontFamily: FONT_MONO, fontSize: 11, color: 'var(--muted)', letterSpacing: '0.04em' }}
        >
          Card handle @ (optional):
        </label>
        <input
          id="tw-local-handle"
          type="search"
          name="tw_local_handle_query"
          className="tw-input"
          value={labelName}
          onChange={(e) => setLabelName(e.target.value)}
          placeholder="auto from git"
          autoComplete="off"
          autoCapitalize="off"
          autoCorrect="off"
          spellCheck={false}
          data-1p-ignore="true"
          data-lpignore="true"
          data-bwignore="true"
          data-form-type="other"
          style={{ height: 38, flex: '1 1 200px', maxWidth: 280 }}
        />
      </div>

      {/* Primary One-Line CLI Command */}
      <div
        style={{
          padding: 14,
          border: '1px solid var(--line-strong)',
          background: 'var(--surface)',
          display: 'flex',
          flexDirection: 'column',
          gap: 10,
        }}
      >
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: 6,
          }}
        >
          <span style={{ fontFamily: FONT_MONO, fontSize: 11.5, fontWeight: 600, letterSpacing: '0.06em' }}>
            RUN IN DESKTOP TERMINAL
          </span>
          <span style={{ fontFamily: FONT_MONO, fontSize: 10.5, color: 'var(--muted)' }}>
            Claude Code · Codex · Pi · OpenCode · Gemini CLI
          </span>
        </div>

        <div
          style={{
            padding: '10px 12px',
            border: '1px solid var(--ink)',
            background: '#141618',
            color: '#F4F4F4',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 10,
            fontFamily: FONT_MONO,
            fontSize: 13,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0, overflowX: 'auto' }}>
            <Terminal size={14} color="#C4E817" style={{ flexShrink: 0 }} />
            <code style={{ whiteSpace: 'nowrap', color: '#F4F4F4' }}>{command}</code>
          </div>
          <button
            type="button"
            className="essay-control essay-control-btn"
            style={{
              height: 28,
              fontSize: 11,
              flexShrink: 0,
              background: copiedCmd ? '#C4E817' : '#F4F4F4',
              color: '#141618',
              borderColor: '#F4F4F4',
            }}
            onClick={handleCopyCmd}
          >
            {copiedCmd ? <Check size={12} /> : <Copy size={12} />}
            <span style={{ marginLeft: 5 }}>{copiedCmd ? t.copied : 'Copy'}</span>
          </button>
        </div>

        <div style={{ fontFamily: FONT_MONO, fontSize: 11, color: 'var(--muted)', lineHeight: 1.5 }}>
          Detects handle from <code>--name</code>, <code>gh</code>, or <code>git config</code> (never OS username). You can also edit it after the wall opens.
        </div>
      </div>

      {/* Paste Code / Hash Fallback (for multiple browser profiles / --no-open / --copy) */}
      <div
        style={{
          padding: 12,
          border: '1px dashed var(--line-strong)',
          background: 'var(--page)',
          display: 'flex',
          flexDirection: 'column',
          gap: 8,
        }}
      >
        <div style={{ fontFamily: FONT_MONO, fontSize: 11, color: 'var(--muted)' }}>
          Already ran with <code>--no-open</code> or <code>--copy</code>? Paste the <code>tw1.…</code> code or URL:
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          <input
            type="text"
            className="tw-input"
            value={pasteInput}
            onChange={(e) => setPasteInput(e.target.value)}
            placeholder="tw1.… or https://token-wrapped.com/#local=tw1.…"
            style={{ height: 40, flex: '1 1 280px', fontFamily: FONT_MONO, fontSize: 12 }}
          />
          <button
            type="button"
            className="tw-btn-ghost"
            style={{ height: 40 }}
            disabled={busy || !pasteInput.trim()}
            onClick={handleDecodePaste}
          >
            {busy ? 'Decoding...' : 'Open Wall →'}
          </button>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          style={{
            padding: '10px 12px',
            border: '1px solid #B91C1C',
            background: 'rgba(185, 28, 28, 0.08)',
            color: '#991B1B',
            fontFamily: FONT_MONO,
            fontSize: 12,
            lineHeight: 1.45,
          }}
        >
          {error}
        </div>
      )}
    </div>
  );
}
