import { useRef, useState } from 'react';
import { Check, Copy, FolderOpen, Lock, Plug, Upload } from 'lucide-react';
import { copy, type Lang } from '../i18n';
import { normalizeLocalInputs } from '../shared/normalize';
import type { YearWallReport } from '../shared/schema';
import { FONT_MONO } from '../theme/design';

interface LocalImportPanelProps {
  lang: Lang;
  year: number;
  usernameHint: string;
  onReportReady: (report: YearWallReport) => void;
}

const MAX_FILES_TO_READ = 400;
const MAX_SINGLE_FILE_BYTES = 15 * 1024 * 1024; // 15 MB per file safety cap

export function LocalImportPanel({
  lang,
  year,
  usernameHint,
  onReportReady,
}: LocalImportPanelProps) {
  const t = copy[lang];
  const [consented, setConsented] = useState(false);
  const [labelName, setLabelName] = useState(usernameHint || 'sleep9ull');
  const [gatewayUrl, setGatewayUrl] = useState('http://127.0.0.1:3425');
  const [gatewayToken, setGatewayToken] = useState('');
  const [pastedText, setPastedText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copiedCmd, setCopiedCmd] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const folderInputRef = useRef<HTMLInputElement>(null);

  const requireConsent = (): boolean => {
    if (!consented) {
      setError(
        lang === 'zh'
          ? '请先勾选上方「同意在本浏览器内读取本地数据」确认隐私授权。'
          : 'Please check the local consent box above before reading files or connecting to Magpie.'
      );
      return false;
    }
    return true;
  };

  const processFileList = async (files: FileList | null, sourceKind: 'local' | 'magpie') => {
    if (!files || files.length === 0) return;
    if (!requireConsent()) return;

    setBusy(true);
    setError(null);
    try {
      const candidates = Array.from(files)
        .filter((f) => f.name.endsWith('.json') || f.name.endsWith('.jsonl'))
        .slice(0, MAX_FILES_TO_READ);

      if (candidates.length === 0) {
        throw new Error(
          lang === 'zh'
            ? '未找到 .json 或 .jsonl 文件。请选择 ccusage 导出文件或 ~/.claude/projects / ~/.codex/sessions 目录。'
            : 'No .json or .jsonl files found. Select a ccusage JSON export or ~/.claude/projects / ~/.codex/sessions folder.'
        );
      }

      const loaded: Array<{ name: string; content: string }> = [];
      for (const f of candidates) {
        if (f.size > MAX_SINGLE_FILE_BYTES) continue;
        const content = await f.text();
        loaded.push({ name: f.name, content });
      }

      const report = normalizeLocalInputs({
        files: loaded,
        username: labelName.trim().replace(/^@/, '') || 'local-builder',
        year,
        sourceKind,
      });
      onReportReady(report);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to parse local files');
    } finally {
      setBusy(false);
    }
  };

  const handleConnectMagpie = async () => {
    if (!requireConsent()) return;
    const base = gatewayUrl.trim().replace(/\/+$/, '');
    if (!base) {
      setError('Enter a local Magpie gateway URL.');
      return;
    }

    setBusy(true);
    setError(null);
    const headers: Record<string, string> = {};
    if (gatewayToken.trim()) {
      headers.Authorization = `Bearer ${gatewayToken.trim()}`;
    }

    const probePaths = ['/api/usage', '/api/stats', '/api/wrapped', '/usage.json', '/api/v1/usage'];
    let lastErr = '';

    try {
      for (const p of probePaths) {
        try {
          const res = await fetch(`${base}${p}`, { headers });
          if (!res.ok) {
            lastErr = `HTTP ${res.status} on ${p}`;
            continue;
          }
          const text = await res.text();
          const report = normalizeLocalInputs({
            files: [{ name: `magpie${p}.json`, content: text }],
            username: labelName.trim().replace(/^@/, '') || 'magpie-user',
            year,
            sourceKind: 'magpie',
          });
          onReportReady(report);
          return;
        } catch (err) {
          lastErr = err instanceof Error ? err.message : 'Connection blocked';
        }
      }
      throw new Error(
        lang === 'zh'
          ? `无法从浏览器直连 ${base}（${lastErr || '可能受浏览器 HTTPS→HTTP 或 CORS 策略限制'}）。建议运行终端导出命令后，直接选择文件或粘贴 JSON 到下方。`
          : `Could not fetch ${base} directly (${lastErr || 'blocked by browser CORS or mixed-content policy'}). Export JSON locally and drop or paste it below.`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Magpie connection failed');
    } finally {
      setBusy(false);
    }
  };

  const handleParsePasted = () => {
    if (!requireConsent()) return;
    if (!pastedText.trim()) {
      setError(lang === 'zh' ? '请先粘贴 JSON 或 JSONL 内容。' : 'Paste JSON or JSONL content first.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const report = normalizeLocalInputs({
        files: [{ name: 'pasted.json', content: pastedText }],
        username: labelName.trim().replace(/^@/, '') || 'local-builder',
        year,
        sourceKind: 'local',
      });
      onReportReady(report);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to parse pasted content');
    } finally {
      setBusy(false);
    }
  };

  const ccCmd = 'npx ccusage daily --json > ccusage-2026.json';

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {/* Privacy & Consent Banner */}
      <div
        style={{
          padding: '12px 14px',
          border: '1px solid var(--line-strong)',
          background: 'var(--surface)',
          display: 'flex',
          flexDirection: 'column',
          gap: 10,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontFamily: FONT_MONO, fontSize: 11.5, color: 'var(--teal)' }}>
          <Lock size={14} />
          <span>{t.localTitle}</span>
        </div>
        <div style={{ fontSize: 13.5, lineHeight: 1.5, color: 'var(--muted)' }}>{t.localSub}</div>
        <label
          style={{
            display: 'flex',
            alignItems: 'flex-start',
            gap: 10,
            cursor: 'pointer',
            padding: '10px 12px',
            background: consented ? 'rgba(196, 232, 23, 0.25)' : 'var(--page)',
            border: `1px solid ${consented ? 'var(--ink)' : 'var(--line)'}`,
          }}
        >
          <input
            type="checkbox"
            checked={consented}
            onChange={(e) => {
              setConsented(e.target.checked);
              setError(null);
            }}
            style={{ marginTop: 3, width: 16, height: 16, accentColor: '#1e1e1e', flexShrink: 0 }}
          />
          <span style={{ fontSize: 13, fontWeight: 500, lineHeight: 1.45, color: 'var(--ink)' }}>
            {t.consentLabel}
          </span>
        </label>
      </div>

      {/* Display Handle Input */}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center' }}>
        <label style={{ fontFamily: FONT_MONO, fontSize: 11, color: 'var(--muted)' }}>
          {lang === 'zh' ? '卡片署名 @handle:' : 'Card handle @:'}
        </label>
        <input
          type="text"
          className="tw-input"
          value={labelName}
          onChange={(e) => setLabelName(e.target.value)}
          placeholder="sleep9ull"
          style={{ height: 38, flex: '1 1 200px', maxWidth: 280 }}
        />
      </div>

      {/* File / Directory Pickers */}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
        <input
          ref={fileInputRef}
          type="file"
          multiple
          accept=".json,.jsonl"
          style={{ display: 'none' }}
          onChange={(e) => processFileList(e.target.files, 'local')}
        />
        <input
          ref={folderInputRef}
          type="file"
          multiple
          // @ts-expect-error webkitdirectory is supported in Chromium/Safari/Firefox
          webkitdirectory=""
          style={{ display: 'none' }}
          onChange={(e) => processFileList(e.target.files, 'local')}
        />

        <button
          type="button"
          className="tw-btn-primary"
          disabled={busy}
          onClick={() => requireConsent() && fileInputRef.current?.click()}
        >
          <Upload size={15} />
          {t.chooseFiles}
        </button>

        <button
          type="button"
          className="tw-btn-ghost"
          style={{ height: 44 }}
          disabled={busy}
          onClick={() => requireConsent() && folderInputRef.current?.click()}
        >
          <FolderOpen size={15} />
          {t.chooseFolder}
        </button>
      </div>

      {/* CLI helper */}
      <div
        style={{
          padding: '10px 12px',
          border: '1px dashed var(--line-strong)',
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 8,
          fontFamily: FONT_MONO,
          fontSize: 11.5,
        }}
      >
        <span>
          <span style={{ color: 'var(--muted)' }}>$ </span>
          {ccCmd}
        </span>
        <button
          type="button"
          className="essay-control essay-control-btn"
          style={{ height: 26, fontSize: 11 }}
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(ccCmd);
              setCopiedCmd(true);
              setTimeout(() => setCopiedCmd(false), 1600);
            } catch {
              // ignore
            }
          }}
        >
          {copiedCmd ? <Check size={12} /> : <Copy size={12} />}
          <span style={{ marginLeft: 5 }}>{copiedCmd ? t.copied : 'Copy'}</span>
        </button>
      </div>

      {/* Magpie Gateway Connector */}
      <div
        style={{
          padding: 14,
          border: '1px solid var(--line)',
          background: 'var(--surface)',
          display: 'flex',
          flexDirection: 'column',
          gap: 10,
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 6 }}>
          <span style={{ fontFamily: FONT_MONO, fontSize: 11, fontWeight: 600, letterSpacing: '0.06em' }}>
            {t.magpieTitle}
          </span>
          <span style={{ fontFamily: FONT_MONO, fontSize: 10.5, color: 'var(--muted)' }}>
            Magpie / BB Gateway
          </span>
        </div>
        <div style={{ fontSize: 12.5, color: 'var(--muted)' }}>{t.magpieHint}</div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          <input
            type="text"
            className="tw-input"
            value={gatewayUrl}
            onChange={(e) => setGatewayUrl(e.target.value)}
            placeholder="http://127.0.0.1:3425"
            style={{ height: 38, flex: '1 1 200px' }}
          />
          <input
            type="password"
            className="tw-input"
            value={gatewayToken}
            onChange={(e) => setGatewayToken(e.target.value)}
            placeholder="Optional API token"
            style={{ height: 38, flex: '0 1 180px' }}
          />
          <button
            type="button"
            className="tw-btn-ghost"
            style={{ height: 38 }}
            disabled={busy}
            onClick={handleConnectMagpie}
          >
            <Plug size={14} />
            {t.connectMagpie}
          </button>
        </div>
      </div>

      {/* Paste Raw JSON / JSONL */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        <textarea
          value={pastedText}
          onChange={(e) => setPastedText(e.target.value)}
          placeholder='Paste ccusage daily --json, Magpie export JSON, or Claude/Codex JSONL lines...'
          rows={4}
          style={{
            width: '100%',
            padding: 12,
            border: '1px solid var(--line-strong)',
            background: 'var(--surface)',
            color: 'var(--ink)',
            fontFamily: FONT_MONO,
            fontSize: 11.5,
            resize: 'vertical',
          }}
        />
        <div>
          <button
            type="button"
            className="tw-btn-ghost"
            disabled={busy}
            onClick={handleParsePasted}
          >
            {t.parsePasted}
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
