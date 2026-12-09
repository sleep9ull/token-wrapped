import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { Readable } from 'node:stream';
import zlib from 'node:zlib';
import { estimateModelCost } from './pricing.js';

export interface CounterBucket {
  tokens: number;
  cost: number;
  cacheRead: number;
  messages: number;
}

export interface DailyAggregate {
  date: string;
  tokens: number;
  cost: number;
  inputTokens: number;
  outputTokens: number;
  cacheReadTokens: number;
  cacheWriteTokens: number;
  reasoningTokens: number;
  messages: number;
  models: Map<string, CounterBucket>;
  clients: Map<string, CounterBucket>;
}

export interface ScanResult {
  year: number;
  days: DailyAggregate[];
  agentsDetected: string[];
  filesScanned: number;
  recordsParsed: number;
  warnings: string[];
  elapsedMs: number;
}

interface ParsedEntry {
  date: string;
  tokens: number;
  cost: number;
  inputTokens: number;
  outputTokens: number;
  cacheReadTokens: number;
  cacheWriteTokens: number;
  reasoningTokens: number;
  model: string;
  client: string;
}

const B_USAGE = Buffer.from('"usage"');
const B_OUTPUT_TOKENS = Buffer.from('"output_tokens"');
const B_TURN_CONTEXT = Buffer.from('"turn_context"');
const B_SESSION_META = Buffer.from('"session_meta"');
const B_TOKEN_COUNT = Buffer.from('"token_count"');

function toLocalDateKey(ts: unknown): string | null {
  if (typeof ts === 'string') {
    const trimmed = ts.trim();
    if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return trimmed;
    const d = new Date(trimmed);
    if (Number.isNaN(d.getTime())) return null;
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }
  if (typeof ts === 'number' && Number.isFinite(ts) && ts > 0) {
    const ms = ts < 1e12 ? ts * 1000 : ts;
    const d = new Date(ms);
    if (Number.isNaN(d.getTime())) return null;
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }
  return null;
}

async function collectFiles(
  roots: string[],
  predicate: (fileName: string, fullPath: string) => boolean
): Promise<string[]> {
  const out: string[] = [];
  const seenRoots = new Set<string>();

  const walk = async (dir: string) => {
    let entries: fs.Dirent[];
    try {
      entries = await fs.promises.readdir(dir, { withFileTypes: true });
    } catch {
      return;
    }
    for (const ent of entries) {
      if (ent.name === 'node_modules' || ent.name === '.git') continue;
      const full = path.join(dir, ent.name);
      if (ent.isDirectory()) {
        await walk(full);
      } else if (ent.isFile() && predicate(ent.name, full)) {
        out.push(full);
      }
    }
  };

  for (const root of roots) {
    if (!root) continue;
    const resolved = path.resolve(root);
    if (seenRoots.has(resolved)) continue;
    seenRoots.add(resolved);
    await walk(resolved);
  }
  return out;
}

async function streamLineBuffers(
  stream: Readable,
  onLine: (line: Buffer) => void,
  maxLineBytes = 4 * 1024 * 1024
): Promise<void> {
  let parts: Buffer[] = [];
  let partsLen = 0;
  let oversized = false;

  const flushLine = (tail: Buffer) => {
    if (oversized) {
      parts = [];
      partsLen = 0;
      oversized = false;
      return;
    }
    if (parts.length === 0) {
      const end =
        tail.length > 0 && tail[tail.length - 1] === 0x0d ? tail.length - 1 : tail.length;
      if (end > 0) onLine(tail.subarray(0, end));
      return;
    }
    if (tail.length > 0) {
      if (partsLen + tail.length > maxLineBytes) {
        parts = [];
        partsLen = 0;
        return;
      }
      parts.push(tail);
      partsLen += tail.length;
    }
    const full = Buffer.concat(parts, partsLen);
    parts = [];
    partsLen = 0;
    const end = full.length > 0 && full[full.length - 1] === 0x0d ? full.length - 1 : full.length;
    if (end > 0) onLine(full.subarray(0, end));
  };

  for await (const rawChunk of stream) {
    const chunk: Buffer = Buffer.isBuffer(rawChunk) ? rawChunk : Buffer.from(rawChunk);
    let start = 0;
    while (true) {
      const nl = chunk.indexOf(0x0a, start);
      if (nl === -1) break;
      flushLine(chunk.subarray(start, nl));
      start = nl + 1;
    }
    if (start < chunk.length) {
      if (!oversized) {
        const rem = chunk.subarray(start);
        if (partsLen + rem.length > maxLineBytes) {
          parts = [];
          partsLen = 0;
          oversized = true;
        } else {
          parts.push(Buffer.from(rem));
          partsLen += rem.length;
        }
      }
    }
  }

  if (partsLen > 0 || oversized) {
    flushLine(Buffer.alloc(0));
  }
}

async function runWithConcurrency<T>(
  items: T[],
  limit: number,
  worker: (item: T) => Promise<void>
): Promise<void> {
  if (items.length === 0) return;
  let idx = 0;
  const count = Math.min(limit, items.length);
  await Promise.all(
    Array.from({ length: count }, async () => {
      while (true) {
        const cur = idx++;
        if (cur >= items.length) return;
        await worker(items[cur]);
      }
    })
  );
}

let zstdBinAvailable: boolean | null = null;
function hasZstdBinary(): boolean {
  if (zstdBinAvailable !== null) return zstdBinAvailable;
  const dirs = (process.env.PATH || '').split(path.delimiter);
  zstdBinAvailable = dirs.some((d) => {
    try {
      return fs.existsSync(path.join(d, process.platform === 'win32' ? 'zstd.exe' : 'zstd'));
    } catch {
      return false;
    }
  });
  return zstdBinAvailable;
}

async function streamCodexFile(
  filePath: string,
  onLine: (line: Buffer) => void
): Promise<boolean> {
  if (!filePath.endsWith('.zst')) {
    const rs = fs.createReadStream(filePath, { highWaterMark: 512 * 1024 });
    await streamLineBuffers(rs, onLine, 512 * 1024);
    return true;
  }

  const createZstd = (zlib as unknown as { createZstdDecompress?: () => NodeJS.ReadWriteStream })
    .createZstdDecompress;

  if (typeof createZstd === 'function') {
    const rs = fs.createReadStream(filePath, { highWaterMark: 512 * 1024 });
    const zs = createZstd();
    rs.on('error', (err) => {
      (zs as unknown as { destroy: (e?: Error) => void }).destroy(err);
    });
    rs.pipe(zs);
    await streamLineBuffers(zs as unknown as Readable, onLine, 512 * 1024);
    return true;
  }

  if (!hasZstdBinary()) {
    return false;
  }

  const proc = spawn('zstd', ['-dc', '--', filePath], {
    stdio: ['ignore', 'pipe', 'ignore'],
  });
  await streamLineBuffers(proc.stdout, onLine, 512 * 1024);
  return true;
}

export async function scanLocalLogs(options?: { targetYear?: number }): Promise<ScanResult> {
  const t0 = Date.now();
  const home = os.homedir();
  const desiredYear = options?.targetYear ?? new Date().getFullYear();

  const dailyAll = new Map<string, DailyAggregate>();
  const agentCounts = new Map<string, number>();
  const warnings: string[] = [];
  let filesScanned = 0;
  let recordsParsed = 0;

  const addEntry = (entry: ParsedEntry) => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(entry.date)) return;
    if (!Number.isFinite(entry.tokens) || entry.tokens <= 0) return;

    recordsParsed++;
    agentCounts.set(entry.client, (agentCounts.get(entry.client) ?? 0) + 1);

    let day = dailyAll.get(entry.date);
    if (!day) {
      day = {
        date: entry.date,
        tokens: 0,
        cost: 0,
        inputTokens: 0,
        outputTokens: 0,
        cacheReadTokens: 0,
        cacheWriteTokens: 0,
        reasoningTokens: 0,
        messages: 0,
        models: new Map(),
        clients: new Map(),
      };
      dailyAll.set(entry.date, day);
    }

    day.tokens += entry.tokens;
    day.cost += entry.cost;
    day.inputTokens += entry.inputTokens;
    day.outputTokens += entry.outputTokens;
    day.cacheReadTokens += entry.cacheReadTokens;
    day.cacheWriteTokens += entry.cacheWriteTokens;
    day.reasoningTokens += entry.reasoningTokens;
    day.messages += 1;

    const modelKey = entry.model.trim() || 'unknown';
    const prevM = day.models.get(modelKey) ?? { tokens: 0, cost: 0, cacheRead: 0, messages: 0 };
    day.models.set(modelKey, {
      tokens: prevM.tokens + entry.tokens,
      cost: prevM.cost + entry.cost,
      cacheRead: prevM.cacheRead + entry.cacheReadTokens,
      messages: prevM.messages + 1,
    });

    const prevC = day.clients.get(entry.client) ?? { tokens: 0, cost: 0, cacheRead: 0, messages: 0 };
    day.clients.set(entry.client, {
      tokens: prevC.tokens + entry.tokens,
      cost: prevC.cost + entry.cost,
      cacheRead: prevC.cacheRead + entry.cacheReadTokens,
      messages: prevC.messages + 1,
    });
  };

  // 1. Claude Code (~/.claude/projects/**/*.jsonl)
  const claudeRoots = [path.join(home, '.claude', 'projects')];
  if (process.env.CLAUDE_CONFIG_DIR) {
    claudeRoots.push(path.join(process.env.CLAUDE_CONFIG_DIR, 'projects'));
  }
  const claudeFiles = await collectFiles(claudeRoots, (name) => name.endsWith('.jsonl'));
  await runWithConcurrency(claudeFiles, 8, async (filePath) => {
    filesScanned++;
    const dedup = new Map<string, ParsedEntry>();
    const unkeyed: ParsedEntry[] = [];
    try {
      const rs = fs.createReadStream(filePath, { highWaterMark: 512 * 1024 });
      await streamLineBuffers(rs, (lineBuf) => {
        if (!lineBuf.includes(B_USAGE) || !lineBuf.includes(B_OUTPUT_TOKENS)) return;
        let obj: Record<string, unknown>;
        try {
          obj = JSON.parse(lineBuf.toString('utf8')) as Record<string, unknown>;
        } catch {
          return;
        }
        const msg =
          obj.message && typeof obj.message === 'object'
            ? (obj.message as Record<string, unknown>)
            : null;
        const usage =
          (msg?.usage as Record<string, unknown> | undefined) ??
          (obj.usage as Record<string, unknown> | undefined);
        if (!usage || typeof usage !== 'object') return;

        const model = String(msg?.model || obj.requestedModel || obj.model || 'claude-sonnet-4');
        if (model === '<synthetic>') return;

        const inp = Number(usage.input_tokens ?? 0) || 0;
        const out = Number(usage.output_tokens ?? 0) || 0;
        const cr = Number(usage.cache_read_input_tokens ?? 0) || 0;
        const cw = Number(usage.cache_creation_input_tokens ?? 0) || 0;
        const details = usage.output_tokens_details as Record<string, unknown> | undefined;
        const reas = Number(details?.thinking_tokens ?? 0) || 0;
        const tot = inp + out + cr + cw;
        if (tot <= 0) return;

        const date = toLocalDateKey(obj.timestamp ?? msg?.timestamp);
        if (!date) return;

        const rawCost = Number(obj.costUSD ?? 0);
        const cost =
          Number.isFinite(rawCost) && rawCost > 0
            ? rawCost
            : estimateModelCost(model, inp, out, cr, cw);

        const entry: ParsedEntry = {
          date,
          tokens: tot,
          cost,
          inputTokens: inp,
          outputTokens: out,
          cacheReadTokens: cr,
          cacheWriteTokens: cw,
          reasoningTokens: reas,
          model,
          client: 'Claude Code',
        };

        const reqId = typeof obj.requestId === 'string' && obj.requestId ? obj.requestId : null;
        const msgId = typeof msg?.id === 'string' && msg.id ? msg.id : null;
        const key = reqId ? `r:${reqId}` : msgId ? `m:${msgId}` : null;
        if (!key) {
          unkeyed.push(entry);
        } else {
          const prev = dedup.get(key);
          if (!prev || entry.tokens >= prev.tokens) {
            dedup.set(key, entry);
          }
        }
      });
    } catch {
      warnings.push(`Skipped unreadable Claude log: ${path.basename(filePath)}`);
      return;
    }

    for (const entry of dedup.values()) addEntry(entry);
    for (const entry of unkeyed) addEntry(entry);
  });

  // 2. Codex CLI (~/.codex/sessions & ~/.codex/archived_sessions *.jsonl[.zst])
  const codexHome = process.env.CODEX_HOME || path.join(home, '.codex');
  const codexFiles = await collectFiles(
    [path.join(codexHome, 'sessions'), path.join(codexHome, 'archived_sessions')],
    (name) => name.endsWith('.jsonl') || name.endsWith('.jsonl.zst')
  );
  let skippedZst = 0;
  await runWithConcurrency(codexFiles, 8, async (filePath) => {
    let currentModel = 'gpt-5-codex';
    let prevTotal: {
      total: number;
      input: number;
      cached: number;
      cw: number;
      out: number;
      reas: number;
    } | null = null;

    try {
      const ok = await streamCodexFile(filePath, (lineBuf) => {
        if (
          !lineBuf.includes(B_TOKEN_COUNT) &&
          !lineBuf.includes(B_TURN_CONTEXT) &&
          !lineBuf.includes(B_SESSION_META)
        ) {
          return;
        }
        let obj: Record<string, unknown>;
        try {
          obj = JSON.parse(lineBuf.toString('utf8')) as Record<string, unknown>;
        } catch {
          return;
        }

        const payload =
          obj.payload && typeof obj.payload === 'object'
            ? (obj.payload as Record<string, unknown>)
            : null;
        if (!payload) return;

        if (obj.type === 'turn_context' || obj.type === 'session_meta') {
          if (typeof payload.model === 'string' && payload.model.trim()) {
            currentModel = payload.model.trim();
          }
          return;
        }

        if (obj.type === 'event_msg' && payload.type === 'token_count') {
          const info =
            payload.info && typeof payload.info === 'object'
              ? (payload.info as Record<string, unknown>)
              : null;
          if (!info) return;

          const ttu =
            info.total_token_usage && typeof info.total_token_usage === 'object'
              ? (info.total_token_usage as Record<string, unknown>)
              : null;
          const ltu =
            info.last_token_usage && typeof info.last_token_usage === 'object'
              ? (info.last_token_usage as Record<string, unknown>)
              : null;

          let dIn = 0;
          let dCached = 0;
          let dCw = 0;
          let dOut = 0;
          let dReas = 0;

          if (ttu) {
            const curTot = Number(ttu.total_tokens ?? 0) || 0;
            const curIn = Number(ttu.input_tokens ?? 0) || 0;
            const curCached = Number(ttu.cached_input_tokens ?? 0) || 0;
            const curCw = Number(ttu.cache_write_input_tokens ?? 0) || 0;
            const curOut = Number(ttu.output_tokens ?? 0) || 0;
            const curReas = Number(ttu.reasoning_output_tokens ?? 0) || 0;

            if (prevTotal && curTot === prevTotal.total) {
              return; // Duplicate token_count tick
            }
            if (prevTotal && curTot > prevTotal.total) {
              dIn = Math.max(0, curIn - prevTotal.input);
              dCached = Math.max(0, curCached - prevTotal.cached);
              dCw = Math.max(0, curCw - prevTotal.cw);
              dOut = Math.max(0, curOut - prevTotal.out);
              dReas = Math.max(0, curReas - prevTotal.reas);
            } else if (ltu) {
              dIn = Number(ltu.input_tokens ?? 0) || 0;
              dCached = Number(ltu.cached_input_tokens ?? 0) || 0;
              dCw = Number(ltu.cache_write_input_tokens ?? 0) || 0;
              dOut = Number(ltu.output_tokens ?? 0) || 0;
              dReas = Number(ltu.reasoning_output_tokens ?? 0) || 0;
            } else {
              dIn = curIn;
              dCached = curCached;
              dCw = curCw;
              dOut = curOut;
              dReas = curReas;
            }
            prevTotal = {
              total: curTot,
              input: curIn,
              cached: curCached,
              cw: curCw,
              out: curOut,
              reas: curReas,
            };
          } else if (ltu) {
            dIn = Number(ltu.input_tokens ?? 0) || 0;
            dCached = Number(ltu.cached_input_tokens ?? 0) || 0;
            dCw = Number(ltu.cache_write_input_tokens ?? 0) || 0;
            dOut = Number(ltu.output_tokens ?? 0) || 0;
            dReas = Number(ltu.reasoning_output_tokens ?? 0) || 0;
          } else {
            return;
          }

          // In Codex usage events, cached_input_tokens is a subset of input_tokens
          const uncachedIn = dIn >= dCached ? dIn - dCached : dIn;
          const total = uncachedIn + dCached + dCw + dOut;
          if (total <= 0) return;

          const date = toLocalDateKey(obj.timestamp);
          if (!date) return;

          addEntry({
            date,
            tokens: total,
            cost: estimateModelCost(currentModel, uncachedIn, dOut, dCached, dCw),
            inputTokens: uncachedIn,
            outputTokens: dOut,
            cacheReadTokens: dCached,
            cacheWriteTokens: dCw,
            reasoningTokens: dReas,
            model: currentModel,
            client: 'Codex',
          });
        }
      });

      if (ok) filesScanned++;
      else skippedZst++;
    } catch {
      warnings.push(`Skipped unreadable Codex log: ${path.basename(filePath)}`);
    }
  });
  if (skippedZst > 0) {
    warnings.push(
      `Skipped ${skippedZst} .jsonl.zst archived Codex logs (upgrade to Node 22.15+ or install zstd).`
    );
  }

  // 3. Pi (~/.pi/**/*.jsonl)
  const piFiles = await collectFiles([path.join(home, '.pi')], (name) => name.endsWith('.jsonl'));
  await runWithConcurrency(piFiles, 6, async (filePath) => {
    filesScanned++;
    try {
      const rs = fs.createReadStream(filePath, { highWaterMark: 256 * 1024 });
      await streamLineBuffers(rs, (lineBuf) => {
        if (!lineBuf.includes(B_USAGE)) return;
        let obj: Record<string, unknown>;
        try {
          obj = JSON.parse(lineBuf.toString('utf8')) as Record<string, unknown>;
        } catch {
          return;
        }
        const msg =
          obj.message && typeof obj.message === 'object'
            ? (obj.message as Record<string, unknown>)
            : obj;
        const u =
          msg.usage && typeof msg.usage === 'object'
            ? (msg.usage as Record<string, unknown>)
            : null;
        if (!u) return;

        const inp = Number(u.input ?? u.input_tokens ?? 0) || 0;
        const out = Number(u.output ?? u.output_tokens ?? 0) || 0;
        const cr = Number(u.cacheRead ?? u.cache_read_input_tokens ?? 0) || 0;
        const cw = Number(u.cacheWrite ?? u.cache_creation_input_tokens ?? 0) || 0;
        const reas = Number(u.reasoning ?? 0) || 0;
        const total = Number(u.totalTokens ?? inp + out + cr + cw) || 0;
        if (total <= 0) return;

        const date = toLocalDateKey(obj.timestamp ?? msg.timestamp);
        if (!date) return;

        const model = String(msg.model || obj.model || 'unknown');
        const costObj = u.cost as Record<string, unknown> | undefined;
        const rawCost = Number(costObj?.total ?? 0);
        const cost =
          Number.isFinite(rawCost) && rawCost > 0
            ? rawCost
            : estimateModelCost(model, inp, out, cr, cw);

        addEntry({
          date,
          tokens: total,
          cost,
          inputTokens: inp,
          outputTokens: out,
          cacheReadTokens: cr,
          cacheWriteTokens: cw,
          reasoningTokens: reas,
          model,
          client: 'Pi',
        });
      });
    } catch {
      warnings.push(`Skipped unreadable Pi log: ${path.basename(filePath)}`);
    }
  });

  // 4. OpenCode (~/.local/share/opencode/storage/message/**/*.json)
  const openCodeBase = process.env.XDG_DATA_HOME
    ? path.join(process.env.XDG_DATA_HOME, 'opencode', 'storage', 'message')
    : path.join(home, '.local', 'share', 'opencode', 'storage', 'message');
  const openCodeFiles = await collectFiles([openCodeBase], (name) => name.endsWith('.json'));
  await runWithConcurrency(openCodeFiles, 8, async (filePath) => {
    filesScanned++;
    try {
      const raw = await fs.promises.readFile(filePath, 'utf8');
      const obj = JSON.parse(raw) as Record<string, unknown>;
      if (obj.role && obj.role !== 'assistant') return;
      const tokens =
        obj.tokens && typeof obj.tokens === 'object'
          ? (obj.tokens as Record<string, unknown>)
          : null;
      if (!tokens) return;

      const cache =
        tokens.cache && typeof tokens.cache === 'object'
          ? (tokens.cache as Record<string, unknown>)
          : null;
      const inp = Number(tokens.input ?? 0) || 0;
      const out = Number(tokens.output ?? 0) || 0;
      const cr = Number(cache?.read ?? 0) || 0;
      const cw = Number(cache?.write ?? 0) || 0;
      const reas = Number(tokens.reasoning ?? 0) || 0;
      const total = inp + out + cr + cw + reas;
      if (total <= 0) return;

      const timeObj = obj.time as Record<string, unknown> | undefined;
      const date = toLocalDateKey(timeObj?.created ?? obj.createdAt ?? obj.timestamp);
      if (!date) return;

      const model = String(obj.modelID || obj.model || 'unknown');
      const rawCost = Number(obj.cost ?? 0);
      const cost =
        Number.isFinite(rawCost) && rawCost > 0
          ? rawCost
          : estimateModelCost(model, inp, out + reas, cr, cw);

      addEntry({
        date,
        tokens: total,
        cost,
        inputTokens: inp,
        outputTokens: out,
        cacheReadTokens: cr,
        cacheWriteTokens: cw,
        reasoningTokens: reas,
        model,
        client: 'OpenCode',
      });
    } catch {
      // Skip malformed OpenCode JSON
    }
  });

  // 5. Gemini CLI (~/.gemini/tmp/**/chats/session-*.json)
  const geminiFiles = await collectFiles(
    [path.join(home, '.gemini', 'tmp')],
    (name, fullPath) =>
      name.startsWith('session-') &&
      name.endsWith('.json') &&
      fullPath.includes(`${path.sep}chats${path.sep}`)
  );
  await runWithConcurrency(geminiFiles, 8, async (filePath) => {
    filesScanned++;
    try {
      const raw = await fs.promises.readFile(filePath, 'utf8');
      const obj = JSON.parse(raw) as { messages?: Array<Record<string, unknown>> };
      if (!Array.isArray(obj.messages)) return;
      for (const msg of obj.messages) {
        const tokens =
          msg.tokens && typeof msg.tokens === 'object'
            ? (msg.tokens as Record<string, unknown>)
            : null;
        if (!tokens) continue;

        const rawIn = Number(tokens.input ?? 0) || 0;
        const cached = Number(tokens.cached ?? 0) || 0;
        const uncachedIn = rawIn >= cached ? rawIn - cached : rawIn;
        const out = Number(tokens.output ?? 0) || 0;
        const thoughts = Number(tokens.thoughts ?? 0) || 0;
        const total = Number(tokens.total ?? uncachedIn + cached + out + thoughts) || 0;
        if (total <= 0) continue;

        const date = toLocalDateKey(msg.timestamp);
        if (!date) continue;

        const model = String(msg.model || 'gemini-2.5-pro');
        const cost = estimateModelCost(model, uncachedIn, out + thoughts, cached, 0);

        addEntry({
          date,
          tokens: total,
          cost,
          inputTokens: uncachedIn,
          outputTokens: out + thoughts,
          cacheReadTokens: cached,
          cacheWriteTokens: 0,
          reasoningTokens: thoughts,
          model,
          client: 'Gemini CLI',
        });
      }
    } catch {
      // Skip malformed Gemini session file
    }
  });

  const allSorted = [...dailyAll.values()].sort((a, b) => a.date.localeCompare(b.date));
  let activeYear = desiredYear;
  let filtered = allSorted.filter((d) => d.date.startsWith(`${activeYear}-`));
  if (filtered.length === 0 && allSorted.length > 0) {
    activeYear = Number(allSorted[allSorted.length - 1].date.slice(0, 4)) || desiredYear;
    filtered = allSorted.filter((d) => d.date.startsWith(`${activeYear}-`));
  }

  return {
    year: activeYear,
    days: filtered,
    agentsDetected: [...agentCounts.entries()]
      .sort((a, b) => b[1] - a[1])
      .map(([name]) => name),
    filesScanned,
    recordsParsed,
    warnings,
    elapsedMs: Date.now() - t0,
  };
}
