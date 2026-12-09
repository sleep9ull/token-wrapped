import type {
  ClientStat,
  DailyEntry,
  DataSourceId,
  MilestoneEntry,
  ModelStat,
  MonthBucket,
  PersonaInfo,
  ProviderStat,
  QuarterBucket,
  WeekdayBucket,
  YearWallReport,
} from './schema';

export const TOKEN_MILESTONE_LADDER = [
  10_000_000,
  100_000_000,
  500_000_000,
  1_000_000_000,
  2_500_000_000,
  5_000_000_000,
  10_000_000_000,
  25_000_000_000,
  50_000_000_000,
  100_000_000_000,
  250_000_000_000,
  500_000_000_000,
  1_000_000_000_000,
] as const;

export function computeMilestones(
  daily: Array<{ date: string; tokens: number }>
): MilestoneEntry[] {
  const sorted = [...daily].sort((a, b) => a.date.localeCompare(b.date));
  const milestones: MilestoneEntry[] = [];
  let cum = 0;
  let tPtr = 0;
  for (const d of sorted) {
    const tokens = Number(d.tokens) || 0;
    if (tokens <= 0) continue;
    cum += tokens;
    while (tPtr < TOKEN_MILESTONE_LADDER.length && cum >= TOKEN_MILESTONE_LADDER[tPtr]) {
      milestones.push({
        threshold: TOKEN_MILESTONE_LADDER[tPtr],
        date: d.date,
        cumulativeTokens: cum,
      });
      tPtr++;
    }
  }
  return milestones;
}

export const PERSONA_CATALOG: Record<string, { title: string; summary: string }> = {
  cacheArchitect: {
    title: 'Cache Architect',
    summary: 'Long-lived contexts and ultra-high prompt cache hit rates kept your token bill lean all year.',
  },
  marathonBuilder: {
    title: 'Marathon Builder',
    summary: 'Relentless consistency — you kept shipping day after day across multi-week streaks.',
  },
  heavyweightShipper: {
    title: 'Token Titan',
    summary: 'You pushed massive token throughput and operated at monumental coding scale all year.',
  },
  multiAgentOrchestrator: {
    title: 'Agent Conductor',
    summary: 'You orchestrated workflows across multiple AI coding clients instead of locking into one tool.',
  },
  modelExplorer: {
    title: 'Model Explorer',
    summary: 'You moved fast across releases, testing frontier models and adapting as the landscape shifted.',
  },
  deepReasoner: {
    title: 'Deep Reasoner',
    summary: 'A standout share of your year went into extended reasoning chains on hard problems.',
  },
  weekendWarrior: {
    title: 'Weekend Warrior',
    summary: 'An outsized share of your AI coding volume happened on Saturdays and Sundays.',
  },
  sprintCatalyst: {
    title: 'Burst Sprinter',
    summary: 'Massive single-day build bursts towered over your daily average during key shipping pushes.',
  },
  dailyDriver: {
    title: 'Daily Driver',
    summary: 'You showed up across most of the calendar year, making AI coding part of your daily workflow.',
  },
  focusedCraftsman: {
    title: 'Focused Craftsman',
    summary: 'You stayed loyal to a tight, dependable stack and shipped with steady rhythm.',
  },
};

export function resolvePersonaMeta(id: string) {
  return PERSONA_CATALOG[id] ?? PERSONA_CATALOG.focusedCraftsman;
}

export function inferProvider(modelName: string): string {
  const m = modelName.toLowerCase();
  if (m.includes('claude') || m.includes('anthropic')) return 'anthropic';
  if (m.includes('gemini') || m.includes('google')) return 'google';
  if (m.includes('deepseek')) return 'deepseek';
  if (m.includes('grok') || m.includes('xai')) return 'xai';
  if (
    m.includes('gpt') ||
    m.includes('codex') ||
    m.startsWith('o1') ||
    m.startsWith('o3') ||
    m.startsWith('o4') ||
    m.includes('openai')
  ) {
    return 'openai';
  }
  return 'other';
}

export function derivePersona(params: {
  totalTokens: number;
  longestStreakDays: number;
  activeDays?: number;
  cacheHitRate: number;
  distinctClients: number;
  distinctModels: number;
  weekendShare: number;
  reasoningShare: number;
  busiestDayTokens?: number;
  tokensPerActiveDay?: number;
}): PersonaInfo {
  const activeDays = params.activeDays ?? 0;
  const busiestDayTokens = params.busiestDayTokens ?? 0;
  const tokensPerActiveDay = params.tokensPerActiveDay ?? 0;
  const burstRatio = tokensPerActiveDay > 0 ? busiestDayTokens / tokensPerActiveDay : 0;

  const scored: Array<{ id: string; score: number }> = [];

  if (params.longestStreakDays >= 30) {
    scored.push({
      id: 'marathonBuilder',
      score: 38 + 56 * (1 - Math.exp(-(params.longestStreakDays - 30) / 85)),
    });
  }
  if (params.totalTokens >= 5_000_000_000) {
    const billions = params.totalTokens / 1_000_000_000;
    scored.push({
      id: 'heavyweightShipper',
      score: 36 + 58 * (1 - Math.exp(-(billions - 5) / 28)),
    });
  }
  if (params.distinctClients >= 3) {
    scored.push({
      id: 'multiAgentOrchestrator',
      score: 40 + 52 * (1 - Math.exp(-(params.distinctClients - 3) / 4)),
    });
  }
  if (params.distinctModels >= 12) {
    scored.push({
      id: 'modelExplorer',
      score: 38 + 54 * (1 - Math.exp(-(params.distinctModels - 12) / 18)),
    });
  }
  if (params.reasoningShare >= 0.18) {
    scored.push({
      id: 'deepReasoner',
      score: 42 + 52 * (1 - Math.exp(-(params.reasoningShare - 0.18) / 0.22)),
    });
  }
  if (params.weekendShare >= 28) {
    scored.push({
      id: 'weekendWarrior',
      score: 42 + 52 * (1 - Math.exp(-(params.weekendShare - 28) / 14)),
    });
  }
  if (activeDays >= 10 && burstRatio >= 6) {
    scored.push({
      id: 'sprintCatalyst',
      score: 38 + 52 * (1 - Math.exp(-(burstRatio - 6) / 6)),
    });
  }
  if (activeDays >= 120) {
    scored.push({
      id: 'dailyDriver',
      score: 34 + 44 * (1 - Math.exp(-(activeDays - 120) / 110)),
    });
  }
  if (params.cacheHitRate >= 93) {
    scored.push({
      id: 'cacheArchitect',
      score: 30 + 42 * (1 - Math.exp(-(params.cacheHitRate - 93) / 3.5)),
    });
  }
  if (params.distinctModels > 0 && params.distinctModels <= 5 && activeDays >= 20) {
    scored.push({
      id: 'focusedCraftsman',
      score: 42 + Math.min(20, activeDays / 10),
    });
  }

  scored.sort((a, b) => b.score - a.score);
  const id = scored[0]?.id ?? 'focusedCraftsman';
  const secondaryIds = scored.slice(1, 3).map((item) => item.id);
  const meta = resolvePersonaMeta(id);
  return {
    id,
    title: meta.title,
    summary: meta.summary,
    secondaryIds,
  };
}

function isoDateDaysDiff(a: string, b: string): number {
  const da = Date.parse(`${a}T00:00:00Z`);
  const db = Date.parse(`${b}T00:00:00Z`);
  return Math.round((db - da) / 86400000);
}

function getIsoWeekMonday(isoDate: string): string {
  const d = new Date(`${isoDate}T00:00:00Z`);
  const day = d.getUTCDay(); // 0=Sun..6=Sat
  const offset = (day + 6) % 7; // Mon=0..Sun=6
  d.setUTCDate(d.getUTCDate() - offset);
  return d.toISOString().slice(0, 10);
}

function addDays(isoDate: string, n: number): string {
  const d = new Date(`${isoDate}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

function computeLevels(entries: Array<Omit<DailyEntry, 'level'> & { level?: number }>): DailyEntry[] {
  const positives = entries
    .map((e) => e.tokens)
    .filter((t) => t > 0)
    .sort((a, b) => a - b);
  const q = (p: number) =>
    positives.length === 0
      ? 0
      : positives[Math.min(positives.length - 1, Math.floor(positives.length * p))];
  const q1 = q(0.25);
  const q2 = q(0.5);
  const q3 = q(0.75);

  return entries.map((e) => {
    if (e.tokens <= 0) return { ...e, level: 0 };
    if (e.level && e.level >= 1 && e.level <= 4) {
      return { ...e, level: e.level as 1 | 2 | 3 | 4 };
    }
    const level: 1 | 2 | 3 | 4 =
      e.tokens <= q1 ? 1 : e.tokens <= q2 ? 2 : e.tokens <= q3 ? 3 : 4;
    return { ...e, level };
  });
}

export interface AggregatedDailyInput {
  date: string;
  tokens: number;
  cost: number;
  inputTokens?: number;
  outputTokens?: number;
  cacheReadTokens?: number;
  cacheWriteTokens?: number;
  reasoningTokens?: number;
  messages?: number;
  models?: Record<string, { tokens: number; cost: number; cacheRead?: number; messages?: number }>;
  clients?: Record<string, { tokens: number; cost: number; messages?: number }>;
  level?: number;
}

export function buildReportFromDailyInputs(params: {
  source: DataSourceId;
  sourceLabel: string;
  sourceUrl: string | null;
  year: number;
  username: string;
  displayName?: string;
  avatarUrl?: string | null;
  rank?: number | null;
  totalUsers?: number | null;
  verified?: boolean;
  dailyInputs: AggregatedDailyInput[];
  overrideTotals?: Partial<YearWallReport['totals']>;
  overrideModels?: ModelStat[];
  overrideClients?: ClientStat[];
  asOfDate?: string;
}): YearWallReport {
  const sorted = [...params.dailyInputs]
    .filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d.date) && d.tokens > 0)
    .sort((a, b) => a.date.localeCompare(b.date));

  // Merge duplicate dates if any
  const mergedByDate = new Map<string, AggregatedDailyInput>();
  for (const item of sorted) {
    const existing = mergedByDate.get(item.date);
    if (!existing) {
      mergedByDate.set(item.date, {
        ...item,
        models: item.models ? { ...item.models } : {},
        clients: item.clients ? { ...item.clients } : {},
      });
    } else {
      existing.tokens += item.tokens;
      existing.cost += item.cost;
      existing.inputTokens = (existing.inputTokens ?? 0) + (item.inputTokens ?? 0);
      existing.outputTokens = (existing.outputTokens ?? 0) + (item.outputTokens ?? 0);
      existing.cacheReadTokens = (existing.cacheReadTokens ?? 0) + (item.cacheReadTokens ?? 0);
      existing.cacheWriteTokens = (existing.cacheWriteTokens ?? 0) + (item.cacheWriteTokens ?? 0);
      existing.reasoningTokens = (existing.reasoningTokens ?? 0) + (item.reasoningTokens ?? 0);
      existing.messages = (existing.messages ?? 0) + (item.messages ?? 0);
      if (item.models) {
        for (const [m, mv] of Object.entries(item.models)) {
          const prev = existing.models![m] ?? { tokens: 0, cost: 0, cacheRead: 0, messages: 0 };
          existing.models![m] = {
            tokens: prev.tokens + mv.tokens,
            cost: prev.cost + mv.cost,
            cacheRead: (prev.cacheRead ?? 0) + (mv.cacheRead ?? 0),
            messages: (prev.messages ?? 0) + (mv.messages ?? 0),
          };
        }
      }
      if (item.clients) {
        for (const [c, cv] of Object.entries(item.clients)) {
          const prev = existing.clients![c] ?? { tokens: 0, cost: 0, messages: 0 };
          existing.clients![c] = {
            tokens: prev.tokens + cv.tokens,
            cost: prev.cost + cv.cost,
            messages: (prev.messages ?? 0) + (cv.messages ?? 0),
          };
        }
      }
    }
  }

  const deduped = [...mergedByDate.values()].sort((a, b) => a.date.localeCompare(b.date));

  let totalTokens = 0;
  let totalCost = 0;
  let inputTokens = 0;
  let outputTokens = 0;
  let cacheReadTokens = 0;
  let cacheWriteTokens = 0;
  let reasoningTokens = 0;
  let totalMessages = 0;

  const modelAgg = new Map<string, { tokens: number; cost: number; cacheRead: number; messages: number }>();
  const clientAgg = new Map<string, { tokens: number; cost: number; messages: number; activeDays: number }>();
  const monthBuckets: MonthBucket[] = Array.from({ length: 12 }, (_, i) => ({
    month: i + 1,
    tokens: 0,
    cost: 0,
    activeDays: 0,
    messages: 0,
    topModel: null,
    topClient: null,
  }));
  const monthModelAgg = Array.from({ length: 12 }, () => new Map<string, number>());
  const monthClientAgg = Array.from({ length: 12 }, () => new Map<string, number>());

  const weekdayBuckets: WeekdayBucket[] = Array.from({ length: 7 }, (_, i) => ({
    weekday: i,
    tokens: 0,
    cost: 0,
    activeDays: 0,
    share: 0,
  }));

  const quarterBuckets: QuarterBucket[] = Array.from({ length: 4 }, (_, i) => ({
    quarter: i + 1,
    tokens: 0,
    cost: 0,
    activeDays: 0,
    topModel: null,
    topClient: null,
    distinctModels: 0,
    distinctClients: 0,
  }));
  const qModelAgg = Array.from({ length: 4 }, () => new Map<string, number>());
  const qClientAgg = Array.from({ length: 4 }, () => new Map<string, number>());

  const weekMap = new Map<string, { tokens: number; cost: number; activeDays: number }>();
  const rawDaily: Array<Omit<DailyEntry, 'level'> & { level?: number }> = [];

  for (const d of deduped) {
    totalTokens += d.tokens;
    totalCost += d.cost;
    inputTokens += d.inputTokens ?? 0;
    outputTokens += d.outputTokens ?? 0;
    cacheReadTokens += d.cacheReadTokens ?? 0;
    cacheWriteTokens += d.cacheWriteTokens ?? 0;
    reasoningTokens += d.reasoningTokens ?? 0;
    totalMessages += d.messages ?? 0;

    let topDayModel = 'unknown';
    let topDayModelTokens = -1;
    if (d.models) {
      for (const [m, mv] of Object.entries(d.models)) {
        if (mv.tokens > topDayModelTokens) {
          topDayModelTokens = mv.tokens;
          topDayModel = m;
        }
        const cur = modelAgg.get(m) ?? { tokens: 0, cost: 0, cacheRead: 0, messages: 0 };
        cur.tokens += mv.tokens;
        cur.cost += mv.cost;
        cur.cacheRead += mv.cacheRead ?? 0;
        cur.messages += mv.messages ?? 0;
        modelAgg.set(m, cur);
      }
    }

    let topDayClient: string | undefined;
    let topDayClientTokens = -1;
    if (d.clients) {
      for (const [c, cv] of Object.entries(d.clients)) {
        if (cv.tokens > topDayClientTokens) {
          topDayClientTokens = cv.tokens;
          topDayClient = c;
        }
        const cur = clientAgg.get(c) ?? { tokens: 0, cost: 0, messages: 0, activeDays: 0 };
        cur.tokens += cv.tokens;
        cur.cost += cv.cost;
        cur.messages += cv.messages ?? 0;
        cur.activeDays += 1;
        clientAgg.set(c, cur);
      }
    }

    rawDaily.push({
      date: d.date,
      tokens: d.tokens,
      cost: d.cost,
      messages: d.messages ?? 0,
      topModel: topDayModel,
      topClient: topDayClient,
      level: d.level,
    });

    const dtObj = new Date(`${d.date}T00:00:00Z`);
    const mIdx = dtObj.getUTCMonth();
    const wIdx = dtObj.getUTCDay();
    const qIdx = Math.floor(mIdx / 3);

    monthBuckets[mIdx].tokens += d.tokens;
    monthBuckets[mIdx].cost += d.cost;
    monthBuckets[mIdx].activeDays += 1;
    monthBuckets[mIdx].messages += d.messages ?? 0;

    if (d.models) {
      for (const [m, mv] of Object.entries(d.models)) {
        monthModelAgg[mIdx].set(m, (monthModelAgg[mIdx].get(m) ?? 0) + mv.tokens);
        qModelAgg[qIdx].set(m, (qModelAgg[qIdx].get(m) ?? 0) + mv.tokens);
      }
    }
    if (d.clients) {
      for (const [c, cv] of Object.entries(d.clients)) {
        monthClientAgg[mIdx].set(c, (monthClientAgg[mIdx].get(c) ?? 0) + cv.tokens);
        qClientAgg[qIdx].set(c, (qClientAgg[qIdx].get(c) ?? 0) + cv.tokens);
      }
    }

    weekdayBuckets[wIdx].tokens += d.tokens;
    weekdayBuckets[wIdx].cost += d.cost;
    weekdayBuckets[wIdx].activeDays += 1;

    quarterBuckets[qIdx].tokens += d.tokens;
    quarterBuckets[qIdx].cost += d.cost;
    quarterBuckets[qIdx].activeDays += 1;

    const mon = getIsoWeekMonday(d.date);
    const w = weekMap.get(mon) ?? { tokens: 0, cost: 0, activeDays: 0 };
    w.tokens += d.tokens;
    w.cost += d.cost;
    w.activeDays += 1;
    weekMap.set(mon, w);
  }

  // Fill topModel/topClient on months & quarters
  for (let i = 0; i < 12; i++) {
    let bestM: string | null = null;
    let bestMV = -1;
    for (const [m, v] of monthModelAgg[i]) {
      if (v > bestMV) {
        bestMV = v;
        bestM = m;
      }
    }
    monthBuckets[i].topModel = bestM;

    let bestC: string | null = null;
    let bestCV = -1;
    for (const [c, v] of monthClientAgg[i]) {
      if (v > bestCV) {
        bestCV = v;
        bestC = c;
      }
    }
    monthBuckets[i].topClient = bestC;
  }

  for (let q = 0; q < 4; q++) {
    quarterBuckets[q].distinctModels = qModelAgg[q].size;
    quarterBuckets[q].distinctClients = qClientAgg[q].size;
    let bestM: string | null = null;
    let bestMV = -1;
    for (const [m, v] of qModelAgg[q]) {
      if (v > bestMV) {
        bestMV = v;
        bestM = m;
      }
    }
    if (bestM) {
      quarterBuckets[q].topModel = {
        model: bestM,
        tokens: bestMV,
        share: quarterBuckets[q].tokens > 0 ? (bestMV / quarterBuckets[q].tokens) * 100 : 0,
      };
    }

    let bestC: string | null = null;
    let bestCV = -1;
    for (const [c, v] of qClientAgg[q]) {
      if (v > bestCV) {
        bestCV = v;
        bestC = c;
      }
    }
    if (bestC) {
      quarterBuckets[q].topClient = {
        client: bestC,
        tokens: bestCV,
        share: quarterBuckets[q].tokens > 0 ? (bestCV / quarterBuckets[q].tokens) * 100 : 0,
      };
    }
  }

  const effectiveTotalTokens = params.overrideTotals?.totalTokens ?? totalTokens;
  const effectiveTotalCost = params.overrideTotals?.totalCost ?? totalCost;

  for (const w of weekdayBuckets) {
    w.share = totalTokens > 0 ? (w.tokens / totalTokens) * 100 : 0;
  }

  let peakMonth = 1;
  let peakMonthVal = -1;
  for (const m of monthBuckets) {
    if (m.tokens > peakMonthVal) {
      peakMonthVal = m.tokens;
      peakMonth = m.month;
    }
  }

  let busiestWeekday = 1;
  let busiestWeekdayVal = -1;
  for (const w of weekdayBuckets) {
    if (w.tokens > busiestWeekdayVal) {
      busiestWeekdayVal = w.tokens;
      busiestWeekday = w.weekday;
    }
  }
  const weekendShare = weekdayBuckets[0].share + weekdayBuckets[6].share;

  // Streaks
  let longestStreak = { days: 0, startDate: '', endDate: '' };
  let curLen = 0;
  let curStart = '';
  let prevDate = '';
  let streaksOverWeek = 0;
  for (const d of deduped) {
    if (!prevDate || isoDateDaysDiff(prevDate, d.date) !== 1) {
      if (curLen >= 7) streaksOverWeek++;
      curLen = 1;
      curStart = d.date;
    } else {
      curLen++;
    }
    if (curLen > longestStreak.days) {
      longestStreak = { days: curLen, startDate: curStart, endDate: d.date };
    }
    prevDate = d.date;
  }
  if (curLen >= 7) streaksOverWeek++;

  // Top days & busiest week
  const topDays = [...rawDaily]
    .sort((a, b) => b.tokens - a.tokens)
    .slice(0, 5);
  const busiestDay = topDays[0] ?? {
    date: `${params.year}-01-01`,
    tokens: 0,
    cost: 0,
    messages: 0,
    topModel: '—',
  };

  let busiestWeek = { startDate: '', endDate: '', tokens: 0, cost: 0, activeDays: 0 };
  for (const [mon, w] of weekMap) {
    if (w.tokens > busiestWeek.tokens) {
      busiestWeek = {
        startDate: mon,
        endDate: addDays(mon, 6),
        tokens: w.tokens,
        cost: w.cost,
        activeDays: w.activeDays,
      };
    }
  }

  // Milestones
  const milestones = computeMilestones(deduped);

  // Models & Clients & Providers
  const modelBaseTotal =
    [...modelAgg.values()].reduce((acc, m) => acc + m.tokens, 0) || effectiveTotalTokens || 1;
  const models: ModelStat[] =
    params.overrideModels && params.overrideModels.length > 0 && modelAgg.size === 0
      ? params.overrideModels
      : [...modelAgg.entries()]
          .map(([model, v]) => ({
            model,
            tokens: v.tokens,
            cost: v.cost,
            cacheRead: v.cacheRead,
            messages: v.messages,
            share: (v.tokens / modelBaseTotal) * 100,
          }))
          .sort((a, b) => b.tokens - a.tokens);

  const clientBaseTotal =
    [...clientAgg.values()].reduce((acc, c) => acc + c.tokens, 0) || effectiveTotalTokens || 1;
  const clients: ClientStat[] =
    params.overrideClients && params.overrideClients.length > 0 && clientAgg.size === 0
      ? params.overrideClients
      : [...clientAgg.entries()]
          .map(([client, v]) => ({
            client,
            tokens: v.tokens,
            cost: v.cost,
            messages: v.messages,
            activeDays: v.activeDays,
            share: (v.tokens / clientBaseTotal) * 100,
          }))
          .sort((a, b) => b.tokens - a.tokens);

  const provAgg = new Map<string, { tokens: number; cost: number }>();
  for (const m of models) {
    const p = inferProvider(m.model);
    const cur = provAgg.get(p) ?? { tokens: 0, cost: 0 };
    cur.tokens += m.tokens;
    cur.cost += m.cost;
    provAgg.set(p, cur);
  }
  const provTotal = [...provAgg.values()].reduce((a, b) => a + b.tokens, 0) || 1;
  const providers: ProviderStat[] = [...provAgg.entries()]
    .map(([provider, v]) => ({
      provider,
      tokens: v.tokens,
      cost: v.cost,
      share: (v.tokens / provTotal) * 100,
    }))
    .sort((a, b) => b.tokens - a.tokens);

  // Model shift across active quarters
  const activeQs = quarterBuckets.filter((q) => q.topModel !== null);
  let modelShift: YearWallReport['modelShift'] = null;
  if (activeQs.length >= 2) {
    const firstQ = activeQs[0];
    const lastQ = activeQs[activeQs.length - 1];
    if (firstQ.topModel && lastQ.topModel && firstQ.topModel.model !== lastQ.topModel.model) {
      modelShift = {
        fromQuarter: firstQ.quarter,
        fromModel: firstQ.topModel.model,
        toQuarter: lastQ.quarter,
        toModel: lastQ.topModel.model,
      };
    }
  }

  const effInput = params.overrideTotals?.inputTokens ?? inputTokens;
  const effOutput = params.overrideTotals?.outputTokens ?? outputTokens;
  const effCacheRead = params.overrideTotals?.cacheReadTokens ?? cacheReadTokens;
  const effCacheWrite = params.overrideTotals?.cacheWriteTokens ?? cacheWriteTokens;
  const effReasoning = params.overrideTotals?.reasoningTokens ?? reasoningTokens;
  const effActiveDays = params.overrideTotals?.activeDays ?? deduped.length;
  const effMessages = params.overrideTotals?.totalMessages ?? totalMessages;

  const cacheHitRate =
    effInput + effCacheRead > 0 ? (effCacheRead / (effInput + effCacheRead + effCacheWrite)) * 100 : 0;
  const reuseMultiplier = effInput > 0 ? (effInput + effCacheRead) / effInput : 1;
  // Conservative cache savings estimate (~$1.05 per 1M cached input tokens saved vs uncached)
  const estimatedSavingsUsd = (effCacheRead / 1_000_000) * 1.05;

  const firstDay = rawDaily[0]
    ? {
        date: rawDaily[0].date,
        topModel: rawDaily[0].topModel,
        topClient: rawDaily[0].topClient ?? null,
      }
    : { date: `${params.year}-01-01`, topModel: null, topClient: null };

  const rank = params.rank ?? null;
  const totalUsers = params.totalUsers ?? null;
  const topPercent =
    rank && totalUsers && totalUsers > 0
      ? Math.max(1, Math.round((rank / totalUsers) * 100))
      : null;

  const persona = derivePersona({
    totalTokens: effectiveTotalTokens,
    longestStreakDays: longestStreak.days,
    activeDays: effActiveDays,
    cacheHitRate,
    distinctClients: clients.length,
    distinctModels: models.length,
    weekendShare,
    reasoningShare: effectiveTotalTokens > 0 ? effReasoning / effectiveTotalTokens : 0,
    busiestDayTokens: busiestDay.tokens,
    tokensPerActiveDay: effActiveDays > 0 ? effectiveTotalTokens / effActiveDays : 0,
  });

  return {
    source: params.source,
    sourceLabel: params.sourceLabel,
    sourceUrl: params.sourceUrl,
    year: params.year,
    asOfDate: params.asOfDate ?? (deduped[deduped.length - 1]?.date || `${params.year}-12-08`),
    user: {
      username: params.username,
      displayName: params.displayName ?? params.username,
      avatarUrl: params.avatarUrl ?? null,
      rank,
      totalUsers,
      topPercent,
      verified: params.verified ?? false,
    },
    totals: {
      totalTokens: effectiveTotalTokens,
      totalCost: effectiveTotalCost,
      inputTokens: effInput,
      outputTokens: effOutput,
      cacheReadTokens: effCacheRead,
      cacheWriteTokens: effCacheWrite,
      reasoningTokens: effReasoning,
      totalMessages: effMessages,
      activeDays: effActiveDays,
      activeTimeMs: params.overrideTotals?.activeTimeMs ?? 0,
      distinctClients: params.overrideTotals?.distinctClients ?? clients.length,
      distinctModels: params.overrideTotals?.distinctModels ?? models.length,
    },
    firstActiveDate: deduped[0]?.date ?? `${params.year}-01-01`,
    lastActiveDate: deduped[deduped.length - 1]?.date ?? `${params.year}-12-08`,
    firstDay,
    months: monthBuckets,
    peakMonth,
    weekdays: weekdayBuckets,
    busiestWeekday,
    weekendShare,
    dailyCalendar: computeLevels(rawDaily),
    quarters: quarterBuckets,
    modelShift,
    longestStreak,
    streaksOverWeek,
    busiestDay,
    topDays,
    busiestWeek,
    milestones,
    cache: {
      cacheReadTokens: effCacheRead,
      cacheWriteTokens: effCacheWrite,
      cacheHitRate,
      estimatedSavingsUsd,
      reuseMultiplier,
    },
    averages: {
      tokensPerActiveDay: effActiveDays > 0 ? effectiveTotalTokens / effActiveDays : 0,
      costPerActiveDay: effActiveDays > 0 ? effectiveTotalCost / effActiveDays : 0,
      tokensPerMessage: effMessages > 0 ? effectiveTotalTokens / effMessages : 0,
    },
    scale: {
      equivalentNovels:
        effOutput > 0
          ? Math.round((effOutput * 1.1) / 80_000)
          : Math.round(effectiveTotalTokens / 15_000_000),
    },
    models,
    clients,
    providers,
    persona,
  };
}

/**
 * 1. Normalize tokens.ci /u/<username>/wrapped/<year> RSC report JSON directly.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function normalizeTokensWrappedPayload(raw: any): YearWallReport {
  const totalTokens = raw.totals?.totalTokens ?? 0;
  const reasoningTokens = raw.totals?.reasoningTokens ?? 0;
  const activeDays = raw.totals?.activeDays ?? 0;
  const distinctClients = raw.totals?.distinctClients ?? raw.clients?.length ?? 0;
  const distinctModels = raw.totals?.distinctModels ?? raw.models?.length ?? 0;
  const longestStreakDays = raw.longestStreak?.days ?? 0;
  const cacheHitRate = raw.cache?.cacheHitRate ?? 0;
  const weekendShare = raw.weekendShare ?? 0;
  const busiestDayTokens = raw.busiestDay?.tokens ?? 0;
  const tokensPerActiveDay =
    raw.averages?.tokensPerActiveDay ?? (activeDays > 0 ? totalTokens / activeDays : 0);

  const persona = derivePersona({
    totalTokens,
    longestStreakDays,
    activeDays,
    cacheHitRate,
    distinctClients,
    distinctModels,
    weekendShare,
    reasoningShare: totalTokens > 0 ? reasoningTokens / totalTokens : 0,
    busiestDayTokens,
    tokensPerActiveDay,
  });

  const dailyCalendar: DailyEntry[] = (raw.dailyCalendar ?? []).map((d: DailyEntry) => ({
    ...d,
    level: Math.min(4, Math.max(0, d.level ?? 1)) as 0 | 1 | 2 | 3 | 4,
  }));

  return {
    source: 'tokens',
    sourceLabel: 'tokens.ci',
    sourceUrl: `https://tokens.ci/u/${encodeURIComponent(raw.user?.username ?? '')}`,
    year: raw.year ?? 2026,
    asOfDate: raw.refresh?.asOfDate ?? raw.lastActiveDate ?? '2026-12-08',
    user: {
      username: raw.user?.username ?? 'unknown',
      displayName: raw.user?.displayName ?? raw.user?.username ?? 'unknown',
      avatarUrl: raw.user?.avatarUrl ?? null,
      rank: raw.standing?.rank ?? null,
      totalUsers: raw.standing?.totalUsers ?? null,
      topPercent: raw.standing?.topPercent ?? null,
      verified: Boolean(raw.user?.verified),
    },
    totals: {
      totalTokens: raw.totals?.totalTokens ?? 0,
      totalCost: raw.totals?.totalCost ?? 0,
      inputTokens: raw.totals?.inputTokens ?? 0,
      outputTokens: raw.totals?.outputTokens ?? 0,
      cacheReadTokens: raw.totals?.cacheReadTokens ?? 0,
      cacheWriteTokens: raw.totals?.cacheWriteTokens ?? 0,
      reasoningTokens: raw.totals?.reasoningTokens ?? 0,
      totalMessages: raw.totals?.totalMessages ?? 0,
      activeDays: raw.totals?.activeDays ?? 0,
      activeTimeMs: raw.totals?.activeTimeMs ?? 0,
      distinctClients: raw.totals?.distinctClients ?? raw.clients?.length ?? 0,
      distinctModels: raw.totals?.distinctModels ?? raw.models?.length ?? 0,
    },
    firstActiveDate: raw.firstActiveDate ?? '2026-01-01',
    lastActiveDate: raw.lastActiveDate ?? '2026-12-08',
    firstDay: raw.firstDay ?? { date: raw.firstActiveDate ?? '2026-01-01', topModel: null, topClient: null },
    months: raw.months ?? [],
    peakMonth: raw.peakMonth ?? 1,
    weekdays: raw.weekdays ?? [],
    busiestWeekday: raw.busiestWeekday ?? 1,
    weekendShare: raw.weekendShare ?? 0,
    dailyCalendar,
    quarters: raw.quarters ?? [],
    modelShift: raw.modelShift ?? null,
    longestStreak: raw.longestStreak ?? { days: 0, startDate: '', endDate: '' },
    streaksOverWeek: raw.streaksOverWeek ?? 0,
    busiestDay: raw.busiestDay ?? { date: '', tokens: 0, cost: 0, messages: 0, topModel: '—' },
    topDays: raw.topDays ?? [],
    busiestWeek: raw.busiestWeek ?? { startDate: '', endDate: '', tokens: 0, cost: 0, activeDays: 0 },
    milestones:
      dailyCalendar.length > 0 ? computeMilestones(dailyCalendar) : (raw.milestones ?? []),
    cache: raw.cache ?? {
      cacheReadTokens: 0,
      cacheWriteTokens: 0,
      cacheHitRate: 0,
      estimatedSavingsUsd: 0,
      reuseMultiplier: 1,
    },
    averages: {
      tokensPerActiveDay: raw.averages?.tokensPerActiveDay ?? 0,
      costPerActiveDay: raw.averages?.costPerActiveDay ?? 0,
      tokensPerMessage: raw.averages?.tokensPerMessage ?? 0,
    },
    scale: {
      equivalentNovels: raw.scale?.equivalentNovels ?? 0,
    },
    models: raw.models ?? [],
    clients: raw.clients ?? [],
    providers: raw.providers ?? [],
    persona,
  };
}

/**
 * 2. Normalize tokens.ci /api/users/<name> and tokscale.ai /api/users/<name>
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function normalizeTokscaleLikePayload(raw: any, source: 'tokens' | 'tokscale', year = 2026): YearWallReport {
  const allContribs: any[] = Array.isArray(raw?.contributions) ? raw.contributions : [];
  let yearContribs = allContribs.filter((c) => typeof c.date === 'string' && c.date.startsWith(`${year}-`) && (c.totals?.tokens ?? 0) > 0);
  let resolvedYear = year;

  if (yearContribs.length === 0) {
    // Fallback to any non-zero year available
    const nonZero = allContribs.filter((c) => (c.totals?.tokens ?? 0) > 0);
    if (nonZero.length > 0) {
      resolvedYear = Number(nonZero[nonZero.length - 1].date.slice(0, 4)) || year;
      yearContribs = nonZero.filter((c) => c.date.startsWith(`${resolvedYear}-`));
    }
  }

  const dailyInputs: AggregatedDailyInput[] = yearContribs.map((c) => {
    const modelsMap: Record<string, { tokens: number; cost: number; cacheRead?: number; messages?: number }> = {};
    const clientsMap: Record<string, { tokens: number; cost: number; messages?: number }> = {};
    let dayMsgs = c.totals?.messages ?? 0;

    if (Array.isArray(c.clients)) {
      for (const cl of c.clients) {
        const cName = cl.client || 'unknown';
        let cTok = cl.tokens?.input !== undefined
          ? (cl.tokens.input ?? 0) + (cl.tokens.output ?? 0) + (cl.tokens.cacheRead ?? 0) + (cl.tokens.cacheWrite ?? 0) + (cl.tokens.reasoning ?? 0)
          : 0;
        let cCost = cl.cost ?? 0;
        let cMsgs = cl.messages ?? 0;

        if (cl.models && typeof cl.models === 'object') {
          let sumM = 0;
          let sumCost = 0;
          let sumMsg = 0;
          for (const [mName, mv] of Object.entries<any>(cl.models)) {
            const mt = mv?.tokens ?? 0;
            const mc = mv?.cost ?? 0;
            const mm = mv?.messages ?? 0;
            sumM += mt;
            sumCost += mc;
            sumMsg += mm;
            const prev = modelsMap[mName] ?? { tokens: 0, cost: 0, cacheRead: 0, messages: 0 };
            modelsMap[mName] = {
              tokens: prev.tokens + mt,
              cost: prev.cost + mc,
              cacheRead: (prev.cacheRead ?? 0) + (mv?.cacheRead ?? 0),
              messages: (prev.messages ?? 0) + mm,
            };
          }
          if (cTok === 0) cTok = sumM;
          if (cCost === 0) cCost = sumCost;
          if (cMsgs === 0) cMsgs = sumMsg;
        }
        if (cTok > 0 || cCost > 0) {
          const prevC = clientsMap[cName] ?? { tokens: 0, cost: 0, messages: 0 };
          clientsMap[cName] = {
            tokens: prevC.tokens + cTok,
            cost: prevC.cost + cCost,
            messages: (prevC.messages ?? 0) + cMsgs,
          };
        }
        if (!c.totals?.messages && cMsgs > 0) dayMsgs += cMsgs;
      }
    }

    return {
      date: c.date,
      tokens: c.totals?.tokens ?? 0,
      cost: c.totals?.cost ?? 0,
      inputTokens: c.tokenBreakdown?.input ?? 0,
      outputTokens: c.tokenBreakdown?.output ?? 0,
      cacheReadTokens: c.tokenBreakdown?.cacheRead ?? 0,
      cacheWriteTokens: c.tokenBreakdown?.cacheWrite ?? 0,
      reasoningTokens: c.tokenBreakdown?.reasoning ?? 0,
      messages: dayMsgs,
      models: modelsMap,
      clients: clientsMap,
      level: c.intensity,
    };
  });

  const username = raw?.user?.username ?? 'unknown';
  const sourceLabel = source === 'tokscale' ? 'tokscale.ai' : 'tokens.ci';
  const sourceUrl =
    source === 'tokscale'
      ? `https://tokscale.ai/u/${encodeURIComponent(username)}`
      : `https://tokens.ci/u/${encodeURIComponent(username)}`;

  return buildReportFromDailyInputs({
    source,
    sourceLabel,
    sourceUrl,
    year: resolvedYear,
    username,
    displayName: raw?.user?.displayName ?? username,
    avatarUrl: raw?.user?.avatarUrl ?? null,
    rank: raw?.user?.rank ?? null,
    totalUsers: null,
    dailyInputs,
    asOfDate: typeof raw?.updatedAt === 'string' ? raw.updatedAt.slice(0, 10) : undefined,
  });
}

/**
 * 3. Normalize viberank.app /api/profile/<name> + scraped daily[] entries
 */
export function normalizeViberankPayload(
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  profile: any,
  dailyEntries: Array<{ date: string; total: number; byModel?: Record<string, number> }>,
  year = 2026
): YearWallReport {
  let yearDaily = dailyEntries.filter((d) => typeof d.date === 'string' && d.date.startsWith(`${year}-`) && d.total > 0);
  let resolvedYear = year;
  if (yearDaily.length === 0 && dailyEntries.length > 0) {
    const nonZero = dailyEntries.filter((d) => d.total > 0);
    if (nonZero.length > 0) {
      resolvedYear = Number(nonZero[nonZero.length - 1].date.slice(0, 4)) || year;
      yearDaily = nonZero.filter((d) => d.date.startsWith(`${resolvedYear}-`));
    }
  }

  const allTimeCost = Number(profile?.totalCost ?? 0) || yearDaily.reduce((s, d) => s + d.total, 0) || 1;
  const allTimeTokens = Number(profile?.totalTokens ?? 0);
  const yearCost = yearDaily.reduce((s, d) => s + d.total, 0);
  const tokensPerDollar = allTimeCost > 0 && allTimeTokens > 0 ? allTimeTokens / allTimeCost : 900_000;

  const tools: string[] = Array.isArray(profile?.tools) ? profile.tools : [];
  const primaryTool = tools[0] ?? 'claude';

  const dailyInputs: AggregatedDailyInput[] = yearDaily.map((d) => {
    const dayTokens = Math.round(d.total * tokensPerDollar);
    const modelsMap: Record<string, { tokens: number; cost: number }> = {};
    if (d.byModel && typeof d.byModel === 'object') {
      for (const [mName, mCost] of Object.entries(d.byModel)) {
        modelsMap[mName] = {
          tokens: Math.round(mCost * tokensPerDollar),
          cost: mCost,
        };
      }
    }
    const clientsMap: Record<string, { tokens: number; cost: number }> = {
      [primaryTool]: { tokens: dayTokens, cost: d.total },
    };
    return {
      date: d.date,
      tokens: dayTokens,
      cost: d.total,
      models: modelsMap,
      clients: clientsMap,
    };
  });

  const overrideClients: ClientStat[] = tools.map((t, idx) => ({
    client: t,
    tokens: idx === 0 ? Math.round(yearCost * tokensPerDollar) : 0,
    cost: idx === 0 ? yearCost : 0,
    messages: 0,
    activeDays: idx === 0 ? yearDaily.length : 0,
    share: idx === 0 ? 100 : 0,
  }));

  const username = profile?.username ?? 'unknown';
  return buildReportFromDailyInputs({
    source: 'viberank',
    sourceLabel: 'viberank.app',
    sourceUrl: profile?.profileUrl ?? `https://www.viberank.app/profile/${encodeURIComponent(username)}`,
    year: resolvedYear,
    username,
    displayName: username,
    avatarUrl: `https://github.com/${encodeURIComponent(username)}.png?size=240`,
    rank: profile?.rank ?? null,
    verified: Boolean(profile?.verified),
    dailyInputs,
    overrideClients: overrideClients.length > 0 ? overrideClients : undefined,
    overrideTotals: {
      distinctClients: tools.length || 1,
    },
  });
}
