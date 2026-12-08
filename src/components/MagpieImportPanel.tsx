import { useRef, useState } from 'react';
import { Check, Copy, Lock, Plug, Upload } from 'lucide-react';
import { copy } from '../i18n';
import {
  createMagpieAccumulator,
  normalizeMagpieGatewayData,
  normalizeMagpieText,
} from '../shared/normalize';
import type { YearWallReport } from '../shared/schema';
import { FONT_MONO } from '../theme/design';

interface MagpieImportPanelProps {
  year: number;
  usernameHint: string;
  onReportReady: (report: YearWallReport) => void;
}

const MAX_MAGPIE_FILE_BYTES = 512 * 1024 * 1024; // 512 MB safety cap
const DIRECT_JSON_THRESHOLD_BYTES = 20 * 1024 * 1024; // 20 MB

export function MagpieImportPanel({
  year,
  usernameHint,
  onReportReady,
}: MagpieImportPanelProps) {
  const t = copy;
  const [consented, setConsented] = useState(false);
  const [labelName, setLabelName] = useState(usernameHint || 'sleep9ull');
  const [gatewayUrl, setGatewayUrl] = useState('http://127.0.0.1:3425');
  const [gatewayToken, setGatewayToken] = useState('');
  const [pastedText, setPastedText] = useState('');
  const [busy, setBusy] = useState(false);
  const [progressText, setProgressText] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const currentOrigin =
    typeof window !== 'undefined' && window.location?.origin
      ? window.location.origin
      : 'https://token-wrapped.com';
  const cleanHandle = labelName.trim().replace(/^@/, '') || 'magpie-user';

  const requireConsent = (): boolean => {
    if (!consented) {
      setError(
        'Please check the Magpie consent box above before connecting to Magpie or reading your exported file.'
      );
      return false;
    }
    return true;
  };

  const copyText = async (key: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 1600);
    } catch {
      // Ignore clipboard permission errors
    }
  };

  const handleConnectMagpie = async () => {
    if (!requireConsent()) return;
    const base = gatewayUrl.trim().replace(/\/+$/, '');
    if (!base) {
      setError('Enter your Magpie gateway URL (default http://127.0.0.1:3425).');
      return;
    }

    setBusy(true);
    setProgressText('Connecting to local Magpie gateway...');
    setError(null);

    const headers: Record<string, string> = {};
    if (gatewayToken.trim()) {
      headers.Authorization = `Bearer ${gatewayToken.trim()}`;
    }

    try {
      const res = await fetch(`${base}/v1/magpie/usage/requests?period=all&limit=1`, { headers });

      if (res.ok) {
        setProgressText('Merging daily breakdowns from Magpie...');
        const reqAll = await res.json();

        const [daily30Res, gwAllRes] = await Promise.allSettled([
          fetch(`${base}/v1/magpie/usage/requests?period=30d&limit=1`, { headers }),
          fetch(`${base}/v1/magpie/usage?period=all`, { headers }),
        ]);

        let daily30dPayload: unknown = undefined;
        if (daily30Res.status === 'fulfilled' && daily30Res.value.ok) {
          daily30dPayload = await daily30Res.value.json();
        }

        let gatewayUsagePayload: unknown = undefined;
        if (gwAllRes.status === 'fulfilled' && gwAllRes.value.ok) {
          gatewayUsagePayload = await gwAllRes.value.json();
        }

        const report = normalizeMagpieGatewayData({
          requestsPayload: reqAll,
          daily30dPayload,
          gatewayUsagePayload,
          username: cleanHandle,
          year,
        });
        onReportReady(report);
        return;
      }

      if (res.status === 401) {
        throw new Error(
          'Magpie rejected the gateway key (HTTP 401). Create a read-only key with: magpie gateway-key add token-wrapped --read-only'
        );
      }

      if (res.status === 403 || res.status === 404) {
        // Check if gateway-only /v1/magpie/usage is allowed directly
        try {
          const fallback = await fetch(`${base}/v1/magpie/usage?period=all`, { headers });
          if (fallback.ok) {
            const gatewayUsagePayload = await fallback.json();
            const report = normalizeMagpieGatewayData({
              gatewayUsagePayload,
              username: cleanHandle,
              year,
            });
            onReportReady(report);
            return;
          }
        } catch {
          // Ignore and show primary actionable diagnostic below
        }

        let magpieMessage = `HTTP ${res.status}`;
        try {
          const errBody = (await res.json()) as { error?: { message?: string } };
          if (errBody?.error?.message) {
            magpieMessage = errBody.error.message;
          }
        } catch {
          // Non-JSON response
        }

        throw new Error(
          `Magpie returned ${res.status}: ${magpieMessage}. Setup: (1) Add ${currentOrigin} in Magpie → Settings → Network and sharing → Web pages, and (2) enter a read-only gateway key above.`
        );
      }

      throw new Error(`Magpie returned HTTP ${res.status} on /v1/magpie/usage/requests.`);
    } catch (err) {
      if (err instanceof TypeError) {
        setError(
          `Could not reach ${base} from ${currentOrigin}. Make sure: (1) Magpie is running, (2) ${currentOrigin} is added in Magpie → Settings → Network and sharing → Web pages, and (3) a read-only gateway key is entered above. Or use Option B below (zero config): run "magpie usage --csv all > magpie-2026.csv" and select the file.`
        );
      } else {
        setError(err instanceof Error ? err.message : 'Magpie connection failed');
      }
    } finally {
      setProgressText(null);
      setBusy(false);
    }
  };

  const processMagpieFile = async (file: File | undefined) => {
    if (!file) return;
    if (!requireConsent()) {
      if (fileInputRef.current) fileInputRef.current.value = '';
      return;
    }

    if (file.size > MAX_MAGPIE_FILE_BYTES) {
      setError(`File exceeds 512 MB browser streaming limit (${Math.round(file.size / 1048576)} MB).`);
      if (fileInputRef.current) fileInputRef.current.value = '';
      return;
    }

    setBusy(true);
    setError(null);
    const totalMb = Math.max(1, Math.round(file.size / 1048576));
    setProgressText(`Reading ${file.name} (0 / ${totalMb} MB)...`);

    try {
      const lower = file.name.toLowerCase();
      if (
        file.size <= DIRECT_JSON_THRESHOLD_BYTES &&
        !lower.endsWith('.csv') &&
        !lower.endsWith('.jsonl')
      ) {
        const text = await file.text();
        const report = normalizeMagpieText({
          text,
          username: cleanHandle,
          year,
        });
        onReportReady(report);
        return;
      }

      // Stream large .csv and .jsonl exports line-by-line so 50-500 MB files never exhaust RAM
      const acc = createMagpieAccumulator();
      const reader = file.stream().getReader();
      const decoder = new TextDecoder('utf-8');
      let carry = '';
      let bytesRead = 0;
      let lastUiBytes = 0;
      let fileMode: 'undecided' | 'csv' | 'jsonl' = 'undecided';

      const handleLine = (rawLine: string) => {
        const line = rawLine.endsWith('\r') ? rawLine.slice(0, -1) : rawLine;
        const trimmed = line.trim();
        if (!trimmed) return;

        if (fileMode === 'undecided') {
          if (acc.setCsvHeader(trimmed)) {
            fileMode = 'csv';
            return;
          }
          fileMode = 'jsonl';
        }

        if (fileMode === 'csv') {
          acc.ingestCsvLine(line);
        } else {
          acc.ingestJsonlLine(line);
        }
      };

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        bytesRead += value.byteLength;
        const chunkText = carry + decoder.decode(value, { stream: true });
        let start = 0;
        while (true) {
          const nl = chunkText.indexOf('\n', start);
          if (nl === -1) break;
          handleLine(chunkText.slice(start, nl));
          start = nl + 1;
        }
        carry = chunkText.slice(start);

        if (bytesRead - lastUiBytes >= 10 * 1024 * 1024) {
          lastUiBytes = bytesRead;
          setProgressText(
            `Reading ${file.name} (${Math.round(bytesRead / 1048576)} / ${totalMb} MB)...`
          );
          await new Promise((r) => setTimeout(r, 0));
        }
      }

      const tail = carry + decoder.decode();
      if (tail) {
        for (const line of tail.split(/\r?\n/)) {
          if (line) handleLine(line);
        }
      }

      setProgressText(`Finalizing ${acc.rowCount.toLocaleString('en-US')} Magpie records...`);
      const report = acc.finalize({ username: cleanHandle, year });
      onReportReady(report);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to parse Magpie file');
    } finally {
      setProgressText(null);
      setBusy(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleParsePasted = () => {
    if (!requireConsent()) return;
    if (!pastedText.trim()) {
      setError('Paste Magpie JSON, JSONL, or CSV content first.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const report = normalizeMagpieText({
        text: pastedText,
        username: cleanHandle,
        year,
      });
      onReportReady(report);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to parse pasted Magpie content');
    } finally {
      setBusy(false);
    }
  };

  const keyCmd = 'magpie gateway-key add token-wrapped --read-only';
  const csvCmd = 'magpie usage --csv all > magpie-2026.csv';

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
          <span>{t.magpiePanelTitle}</span>
        </div>
        <div style={{ fontSize: 13.5, lineHeight: 1.5, color: 'var(--muted)' }}>
          {t.magpiePanelSub}
        </div>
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
          Card handle @:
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

      {/* Option A: Connect Local Magpie Gateway */}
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
            {t.magpieGatewayTitle}
          </span>
          <span style={{ fontFamily: FONT_MONO, fontSize: 10.5, color: 'var(--muted)' }}>
            /v1/magpie/usage/requests
          </span>
        </div>

        <div style={{ fontSize: 12.5, lineHeight: 1.5, color: 'var(--muted)' }}>
          {t.magpieGatewayHint}
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          <input
            type="text"
            className="tw-input"
            value={gatewayUrl}
            onChange={(e) => setGatewayUrl(e.target.value)}
            placeholder="http://127.0.0.1:3425"
            aria-label="Magpie gateway URL"
            style={{ height: 40, flex: '1 1 190px' }}
          />
          <input
            type="password"
            className="tw-input"
            value={gatewayToken}
            onChange={(e) => setGatewayToken(e.target.value)}
            placeholder="Read-only gateway key"
            aria-label="Magpie gateway key"
            style={{ height: 40, flex: '1 1 210px' }}
          />
          <button
            type="button"
            className="tw-btn-primary"
            style={{ height: 40 }}
            disabled={busy}
            onClick={handleConnectMagpie}
          >
            <Plug size={14} />
            {t.connectMagpie}
          </button>
        </div>

        {/* One-time browser setup callout */}
        <div
          style={{
            padding: '10px 12px',
            border: '1px dashed var(--line-strong)',
            background: 'var(--page)',
            display: 'flex',
            flexDirection: 'column',
            gap: 6,
            fontFamily: FONT_MONO,
            fontSize: 11,
            color: 'var(--ink)',
          }}
        >
          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
            <span>
              1. Magpie → Settings → Network &amp; sharing → Web pages: add{' '}
              <strong>{currentOrigin}</strong>
            </span>
            <button
              type="button"
              className="essay-control essay-control-btn"
              style={{ height: 24, fontSize: 10.5 }}
              onClick={() => copyText('origin', currentOrigin)}
            >
              {copiedKey === 'origin' ? <Check size={11} /> : <Copy size={11} />}
              <span style={{ marginLeft: 4 }}>{copiedKey === 'origin' ? t.copied : 'Copy URL'}</span>
            </button>
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
            <span>
              2. Terminal: <code>{keyCmd}</code>
            </span>
            <button
              type="button"
              className="essay-control essay-control-btn"
              style={{ height: 24, fontSize: 10.5 }}
              onClick={() => copyText('keyCmd', keyCmd)}
            >
              {copiedKey === 'keyCmd' ? <Check size={11} /> : <Copy size={11} />}
              <span style={{ marginLeft: 4 }}>{copiedKey === 'keyCmd' ? t.copied : 'Copy'}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Option B: Import Magpie Export File */}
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
        <div style={{ fontFamily: FONT_MONO, fontSize: 11.5, fontWeight: 600, letterSpacing: '0.06em' }}>
          {t.magpieFileTitle}
        </div>
        <div style={{ fontSize: 12.5, lineHeight: 1.5, color: 'var(--muted)' }}>
          {t.magpieFileHint}
        </div>

        <div
          style={{
            padding: '8px 10px',
            border: '1px dashed var(--line-strong)',
            background: 'var(--page)',
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 8,
            fontFamily: FONT_MONO,
            fontSize: 11,
          }}
        >
          <span>
            <span style={{ color: 'var(--muted)' }}>$ </span>
            {csvCmd}
          </span>
          <button
            type="button"
            className="essay-control essay-control-btn"
            style={{ height: 24, fontSize: 10.5 }}
            onClick={() => copyText('csvCmd', csvCmd)}
          >
            {copiedKey === 'csvCmd' ? <Check size={11} /> : <Copy size={11} />}
            <span style={{ marginLeft: 4 }}>{copiedKey === 'csvCmd' ? t.copied : 'Copy'}</span>
          </button>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 10 }}>
          <input
            ref={fileInputRef}
            type="file"
            accept=".csv,.jsonl,.json"
            style={{ display: 'none' }}
            onChange={(e) => processMagpieFile(e.target.files?.[0])}
          />
          <button
            type="button"
            className="tw-btn-ghost"
            style={{ height: 42 }}
            disabled={busy}
            onClick={() => requireConsent() && fileInputRef.current?.click()}
          >
            <Upload size={15} />
            {t.chooseMagpieFile}
          </button>
          <span style={{ fontFamily: FONT_MONO, fontSize: 11, color: 'var(--muted)' }}>
            Also accepts ~/.config/magpie/usage.jsonl or{' '}
            <code>curl -s &quot;http://127.0.0.1:3425/v1/magpie/usage/requests?period=all&amp;limit=1&quot; &gt; magpie.json</code>
          </span>
        </div>

        {/* Paste Raw Magpie JSON / CSV / JSONL */}
        <textarea
          value={pastedText}
          onChange={(e) => setPastedText(e.target.value)}
          placeholder="Or paste output from curl http://127.0.0.1:3425/v1/magpie/usage/requests?period=all&limit=1, Magpie CSV, or usage.jsonl lines..."
          rows={3}
          style={{
            width: '100%',
            padding: 10,
            border: '1px solid var(--line-strong)',
            background: 'var(--page)',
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

      {progressText && (
        <div
          role="status"
          style={{
            padding: '10px 12px',
            border: '1px solid var(--line-strong)',
            background: 'var(--page)',
            color: 'var(--teal)',
            fontFamily: FONT_MONO,
            fontSize: 12,
          }}
        >
          {progressText}
        </div>
      )}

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
