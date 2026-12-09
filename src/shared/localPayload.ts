import { buildReportFromDailyInputs, type AggregatedDailyInput } from './normalize';
import type { YearWallReport } from './schema';

interface LocalModelCell {
  i: number;
  t: number;
  c: number;
  cr?: number;
  m?: number;
}

interface LocalClientCell {
  i: number;
  t: number;
  c: number;
  m?: number;
}

interface LocalDayCompact {
  d: string;
  t: number;
  c: number;
  in: number;
  out: number;
  cr: number;
  cw: number;
  re: number;
  msg: number;
  ms?: LocalModelCell[];
  cs?: LocalClientCell[];
}

export interface LocalWrappedPayloadV1 {
  v: 1;
  y: number;
  u: string;
  n?: string;
  g?: 1;
  m: string[];
  c: string[];
  d: LocalDayCompact[];
}

const GITHUB_HANDLE_RE = /^[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,37}[a-zA-Z0-9])?$/;

export function isLikelyGithubHandle(handle: string): boolean {
  const clean = handle.trim().replace(/^@/, '');
  return clean !== 'local' && GITHUB_HANDLE_RE.test(clean);
}

export function extractLocalTokenFromInput(input: string): string {
  const trimmed = input.trim();
  if (!trimmed) {
    throw new Error('Paste a local code (tw1.…) or URL first.');
  }
  if (trimmed.startsWith('{')) {
    return trimmed;
  }
  const match = trimmed.match(/(?:^|[#&?])local=([^&#\s]+)/);
  if (match && match[1]) {
    try {
      return decodeURIComponent(match[1]).trim();
    } catch {
      return match[1].trim();
    }
  }
  return trimmed;
}

function decodeBase64Url(str: string): Uint8Array<ArrayBuffer> {
  const normalized = str.replace(/-/g, '+').replace(/_/g, '/');
  const padLen = (4 - (normalized.length % 4)) % 4;
  const padded = normalized + '='.repeat(padLen);
  const bin = atob(padded);
  const bytes = new Uint8Array(new ArrayBuffer(bin.length));
  for (let i = 0; i < bin.length; i++) {
    bytes[i] = bin.charCodeAt(i);
  }
  return bytes;
}

async function inflateDeflateRawBase64Url(encoded: string): Promise<string> {
  if (typeof DecompressionStream === 'undefined') {
    throw new Error('Browser does not support DecompressionStream deflate-raw decoding.');
  }
  const bytes = decodeBase64Url(encoded);
  const decompressedStream = new Blob([bytes])
    .stream()
    .pipeThrough(new DecompressionStream('deflate-raw'));
  const ab = await new Response(decompressedStream).arrayBuffer();
  return new TextDecoder('utf-8').decode(ab);
}

export async function decodeLocalPayloadToken(rawInput: string): Promise<YearWallReport> {
  const token = extractLocalTokenFromInput(rawInput);

  let jsonText: string;
  if (token.startsWith('{')) {
    jsonText = token;
  } else if (token.startsWith('tw1.')) {
    const encoded = token.slice(4).trim();
    if (!encoded) {
      throw new Error('Invalid local payload token.');
    }
    try {
      jsonText = await inflateDeflateRawBase64Url(encoded);
    } catch {
      throw new Error('Could not decode local tw1. code — make sure you pasted the full token.');
    }
  } else {
    throw new Error('Expected a URL with #local=tw1.… or a code starting with tw1.');
  }

  let payload: LocalWrappedPayloadV1;
  try {
    payload = JSON.parse(jsonText) as LocalWrappedPayloadV1;
  } catch {
    throw new Error('Decoded local payload is not valid JSON.');
  }

  if (!payload || payload.v !== 1 || !Array.isArray(payload.d) || payload.d.length === 0) {
    throw new Error('No local token activity entries found in payload.');
  }

  const modelDict = Array.isArray(payload.m) ? payload.m : [];
  const clientDict = Array.isArray(payload.c) ? payload.c : [];

  const dailyInputs: AggregatedDailyInput[] = payload.d.map((day) => {
    const models: AggregatedDailyInput['models'] = {};
    if (Array.isArray(day.ms)) {
      for (const mc of day.ms) {
        const name = modelDict[mc.i] || 'unknown';
        models[name] = {
          tokens: Number(mc.t) || 0,
          cost: Number(mc.c) || 0,
          cacheRead: Number(mc.cr) || 0,
          messages: Number(mc.m) || 0,
        };
      }
    }

    const clients: AggregatedDailyInput['clients'] = {};
    if (Array.isArray(day.cs)) {
      for (const cc of day.cs) {
        const name = clientDict[cc.i] || 'local';
        clients[name] = {
          tokens: Number(cc.t) || 0,
          cost: Number(cc.c) || 0,
          messages: Number(cc.m) || 0,
        };
      }
    }

    return {
      date: day.d,
      tokens: Number(day.t) || 0,
      cost: Number(day.c) || 0,
      inputTokens: Number(day.in) || 0,
      outputTokens: Number(day.out) || 0,
      cacheReadTokens: Number(day.cr) || 0,
      cacheWriteTokens: Number(day.cw) || 0,
      reasoningTokens: Number(day.re) || 0,
      messages: Number(day.msg) || 0,
      models,
      clients,
    };
  });

  const cleanUsername = String(payload.u || 'local').trim().replace(/^@/, '') || 'local';
  const displayName = String(payload.n || cleanUsername).trim() || cleanUsername;
  const useGithubAvatar = payload.g === 1 || isLikelyGithubHandle(cleanUsername);

  return buildReportFromDailyInputs({
    source: 'local',
    sourceLabel: 'Local',
    sourceUrl: null,
    year: Number(payload.y) || 2026,
    username: cleanUsername,
    displayName,
    avatarUrl: useGithubAvatar
      ? `https://github.com/${encodeURIComponent(cleanUsername)}.png?size=240`
      : null,
    dailyInputs,
  });
}
