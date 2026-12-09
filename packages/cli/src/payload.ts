import zlib from 'node:zlib';
import type { LocalIdentity } from './identity.js';
import type { DailyAggregate } from './scanners.js';

export interface LocalModelCell {
  /** Model index in payload.m */
  i: number;
  /** Tokens */
  t: number;
  /** Estimated USD cost */
  c: number;
  /** Cache read tokens */
  cr?: number;
  /** Messages */
  m?: number;
}

export interface LocalClientCell {
  /** Client index in payload.c */
  i: number;
  /** Tokens */
  t: number;
  /** Estimated USD cost */
  c: number;
  /** Messages */
  m?: number;
}

export interface LocalDayCompact {
  /** YYYY-MM-DD */
  d: string;
  /** Total tokens */
  t: number;
  /** Estimated USD cost */
  c: number;
  /** Input (uncached) tokens */
  in: number;
  /** Output tokens */
  out: number;
  /** Cache read tokens */
  cr: number;
  /** Cache write tokens */
  cw: number;
  /** Reasoning tokens */
  re: number;
  /** Messages / calls */
  msg: number;
  /** Top models on this day */
  ms: LocalModelCell[];
  /** Clients on this day */
  cs: LocalClientCell[];
}

export interface LocalWrappedPayloadV1 {
  v: 1;
  /** Year */
  y: number;
  /** Handle */
  u: string;
  /** Display name (if different from handle) */
  n?: string;
  /** 1 if username looks like a GitHub handle */
  g?: 1;
  /** Model dictionary */
  m: string[];
  /** Client dictionary */
  c: string[];
  /** Daily entries */
  d: LocalDayCompact[];
}

function roundCost(n: number): number {
  return Math.round(Math.max(0, n) * 10000) / 10000;
}

export function buildPayloadObject(params: {
  year: number;
  identity: LocalIdentity;
  days: DailyAggregate[];
}): LocalWrappedPayloadV1 {
  const modelIndex = new Map<string, number>();
  const models: string[] = [];
  const clientIndex = new Map<string, number>();
  const clients: string[] = [];

  const getModelIdx = (name: string): number => {
    const clean = name.trim() || 'unknown';
    let idx = modelIndex.get(clean);
    if (idx === undefined) {
      idx = models.length;
      models.push(clean);
      modelIndex.set(clean, idx);
    }
    return idx;
  };

  const getClientIdx = (name: string): number => {
    const clean = name.trim() || 'local';
    let idx = clientIndex.get(clean);
    if (idx === undefined) {
      idx = clients.length;
      clients.push(clean);
      clientIndex.set(clean, idx);
    }
    return idx;
  };

  const compactDays: LocalDayCompact[] = params.days.map((day) => {
    const topModels = [...day.models.entries()]
      .sort((a, b) => b[1].tokens - a[1].tokens)
      .slice(0, 6);

    const ms: LocalModelCell[] = topModels.map(([mName, mv]) => {
      const cell: LocalModelCell = {
        i: getModelIdx(mName),
        t: Math.round(mv.tokens),
        c: roundCost(mv.cost),
      };
      if (mv.cacheRead > 0) cell.cr = Math.round(mv.cacheRead);
      if (mv.messages > 0) cell.m = Math.round(mv.messages);
      return cell;
    });

    const cs: LocalClientCell[] = [...day.clients.entries()]
      .sort((a, b) => b[1].tokens - a[1].tokens)
      .slice(0, 6)
      .map(([cName, cv]) => {
        const cell: LocalClientCell = {
          i: getClientIdx(cName),
          t: Math.round(cv.tokens),
          c: roundCost(cv.cost),
        };
        if (cv.messages > 0) cell.m = Math.round(cv.messages);
        return cell;
      });

    return {
      d: day.date,
      t: Math.round(day.tokens),
      c: roundCost(day.cost),
      in: Math.round(day.inputTokens),
      out: Math.round(day.outputTokens),
      cr: Math.round(day.cacheReadTokens),
      cw: Math.round(day.cacheWriteTokens),
      re: Math.round(day.reasoningTokens),
      msg: Math.round(day.messages),
      ms,
      cs,
    };
  });

  const payload: LocalWrappedPayloadV1 = {
    v: 1,
    y: params.year,
    u: params.identity.username,
    m: models,
    c: clients,
    d: compactDays,
  };

  if (params.identity.displayName && params.identity.displayName !== params.identity.username) {
    payload.n = params.identity.displayName;
  }
  if (params.identity.isGithubLikely) {
    payload.g = 1;
  }

  return payload;
}

export function encodeLocalPayload(payload: LocalWrappedPayloadV1): string {
  const json = JSON.stringify(payload);
  const deflated = zlib.deflateRawSync(Buffer.from(json, 'utf8'), { level: 9 });
  return `tw1.${deflated.toString('base64url')}`;
}
