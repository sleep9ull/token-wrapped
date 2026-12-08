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

export const PERSONA_CATALOG: Record<string, { title: string; summary: string }> = {
  cacheArchitect: {
    title: 'Cache Architect',
    summary: 'Long-lived contexts and high prompt-cache hit rates kept your token bill lean all year.',
  },
  marathonBuilder: {
    title: 'Marathon Builder',
    summary: 'Relentless consistency — you kept shipping day after day across multi-week streaks.',
  },
  heavyweightShipper: {
    title: 'Heavyweight Shipper',
    summary: 'You pushed massive token throughput and landed near the top of the leaderboard.',
  },
  multiAgentOrchestrator: {
    title: 'Multi-Agent Orchestrator',
    summary: 'You split your year across multiple AI coding environments instead of locking into one tool.',
  },
  modelExplorer: {
    title: 'Model Explorer',
    summary: 'You moved fast across new releases, testing models and switching leaders as the frontier shifted.',
  },
  deepReasoner: {
    title: 'Deep Reasoner',
    summary: 'A standout share of your year went into extended reasoning chains on hard problems.',
  },
  weekendWarrior: {
    title: 'Weekend Warrior',
    summary: 'Over a third of your AI coding volume happened on Saturdays and Sundays.',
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
  cacheHitRate: number;
  distinctClients: number;
  distinctModels: number;
  weekendShare: number;
  reasoningShare: number;
}): PersonaInfo {
  const candidates: string[] = [];
  if (params.cacheHitRate >= 80) candidates.push('cacheArchitect');
  if (params.longestStreakDays >= 45) candidates.push('marathonBuilder');
  if (params.totalTokens >= 10_000_000_000) candidates.push('heavyweightShipper');
  if (params.distinctClients >= 4) candidates.push('multiAgentOrchestrator');
  if (params.distinctModels >= 15) candidates.push('modelExplorer');
  if (params.reasoningShare >= 0.4) candidates.push('deepReasoner');
  if (params.weekendShare >= 32) candidates.push('weekendWarrior');
  if (candidates.length === 0) candidates.push('focusedCraftsman');

  const id = candidates[0];
  const secondaryIds = candidates.slice(1, 3);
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
  const thresholds = [
    10_000_000,
    100_000_000,
    500_000_000,
    1_000_000_000,
    5_000_000_000,
    10_000_000_000,
    50_000_000_000,
    100_000_000_000,
    500_000_000_000,
    1_000_000_000_000,
  ];
  const milestones: MilestoneEntry[] = [];
  let cum = 0;
  let tPtr = 0;
  for (const d of deduped) {
    cum += d.tokens;
    while (tPtr < thresholds.length && cum >= thresholds[tPtr]) {
      milestones.push({
        threshold: thresholds[tPtr],
        date: d.date,
        cumulativeTokens: cum,
      });
      tPtr++;
    }
  }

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
    cacheHitRate,
    distinctClients: clients.length,
    distinctModels: models.length,
    weekendShare,
    reasoningShare: effectiveTotalTokens > 0 ? effReasoning / effectiveTotalTokens : 0,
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
  const personaMeta = resolvePersonaMeta(raw?.persona?.id ?? 'cacheArchitect');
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
    dailyCalendar: (raw.dailyCalendar ?? []).map((d: DailyEntry) => ({
      ...d,
      level: Math.min(4, Math.max(0, d.level ?? 1)) as 0 | 1 | 2 | 3 | 4,
    })),
    quarters: raw.quarters ?? [],
    modelShift: raw.modelShift ?? null,
    longestStreak: raw.longestStreak ?? { days: 0, startDate: '', endDate: '' },
    streaksOverWeek: raw.streaksOverWeek ?? 0,
    busiestDay: raw.busiestDay ?? { date: '', tokens: 0, cost: 0, messages: 0, topModel: '—' },
    topDays: raw.topDays ?? [],
    busiestWeek: raw.busiestWeek ?? { startDate: '', endDate: '', tokens: 0, cost: 0, activeDays: 0 },
    milestones: raw.milestones ?? [],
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
    persona: {
      id: raw.persona?.id ?? 'focusedCraftsman',
      title: personaMeta.title,
      summary: personaMeta.summary,
      secondaryIds: raw.persona?.secondaryIds ?? [],
    },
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

/**
 * 4. Normalize Magpie local gateway responses and streamed Magpie exports (.csv / .jsonl / .json).
 */

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function agentDisplayName(id: string | undefined, agentsArr?: any[]): string {
  if (!id) return 'magpie';
  if (Array.isArray(agentsArr)) {
    const found = agentsArr.find((a) => a && a.id === id);
    if (found && typeof found.name === 'string' && found.name.trim()) {
      return found.name.trim();
    }
  }
  return id;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function extractDayRecordFromBucket(b: any, dateStr: string, agentsArr?: any[]): AggregatedDailyInput {
  const inp = Number(b?.input ?? 0);
  const out = Number(b?.output ?? 0);
  const cr = Number(b?.cache_read ?? 0);
  const cw = Number(b?.cache_write ?? 0);
  const reas = Number(b?.reasoning ?? 0);
  const tot = inp + out + cr + cw + reas;
  const cost = Number(b?.cost ?? 0);
  const calls = Number(b?.calls ?? 0);

  const models: Record<string, { tokens: number; cost: number; messages?: number }> = {};
  if (b?.by?.model && typeof b.by.model === 'object') {
    for (const [mName, mv] of Object.entries<any>(b.by.model)) {
      const mt = Number(mv?.tokens ?? 0);
      if (mt <= 0 && Number(mv?.cost ?? 0) <= 0) continue;
      models[mName] = {
        tokens: mt,
        cost: Number(mv?.cost ?? 0),
        messages: Number(mv?.calls ?? 0),
      };
    }
  }

  const clients: Record<string, { tokens: number; cost: number; messages?: number }> = {};
  if (b?.by?.agent && typeof b.by.agent === 'object') {
    for (const [aId, av] of Object.entries<any>(b.by.agent)) {
      const at = Number(av?.tokens ?? 0);
      if (at <= 0 && Number(av?.cost ?? 0) <= 0) continue;
      const label = agentDisplayName(aId, agentsArr);
      const prev = clients[label] ?? { tokens: 0, cost: 0, messages: 0 };
      clients[label] = {
        tokens: prev.tokens + at,
        cost: prev.cost + Number(av?.cost ?? 0),
        messages: (prev.messages ?? 0) + Number(av?.calls ?? 0),
      };
    }
  }

  return {
    date: dateStr,
    tokens: tot,
    cost,
    inputTokens: inp,
    outputTokens: out,
    cacheReadTokens: cr,
    cacheWriteTokens: cw,
    reasoningTokens: reas,
    messages: calls,
    models,
    clients,
  };
}

function scaleMapEntries(
  source: Record<string, { tokens: number; cost: number; messages?: number }> | undefined,
  ratio: number
): Record<string, { tokens: number; cost: number; messages?: number }> {
  const out: Record<string, { tokens: number; cost: number; messages?: number }> = {};
  if (!source || ratio <= 0) return out;
  for (const [k, v] of Object.entries(source)) {
    const t = Math.round(v.tokens * ratio);
    const c = v.cost * ratio;
    const m = Math.max(0, Math.round((v.messages ?? 0) * ratio));
    if (t > 0 || c > 0) {
      out[k] = { tokens: t, cost: c, messages: m };
    }
  }
  return out;
}

export function normalizeMagpieGatewayData(params: {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  requestsPayload?: any;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  daily30dPayload?: any;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  gatewayUsagePayload?: any;
  username: string;
  year: number;
}): YearWallReport {
  const req = params.requestsPayload;
  const daily30 = params.daily30dPayload;
  const gw = params.gatewayUsagePayload;
  const agentsArr = Array.isArray(req?.agents)
    ? req.agents
    : Array.isArray(daily30?.agents)
    ? daily30.agents
    : Array.isArray(gw?.agents)
    ? gw.agents
    : undefined;

  const cleanUsername = params.username.trim().replace(/^@/, '') || 'magpie-user';

  // Branch A: /v1/magpie/usage/requests payload (with optional 30d daily & gateway daily payloads)
  if (req && Array.isArray(req.series)) {
    const exactDailyMap = new Map<string, AggregatedDailyInput>();
    if (daily30 && daily30.bucket === 'day' && Array.isArray(daily30.series)) {
      for (const s of daily30.series) {
        const dStr = String(s?.time ?? '').slice(0, 10);
        if (!/^\d{4}-\d{2}-\d{2}$/.test(dStr)) continue;
        const rec = extractDayRecordFromBucket(s, dStr, agentsArr);
        if (rec.tokens > 0) {
          exactDailyMap.set(dStr, rec);
        }
      }
    }

    const gwDailyWeights = new Map<string, number>();
    if (gw && gw.bucket === 'day' && Array.isArray(gw.series)) {
      for (const s of gw.series) {
        const dStr = String(s?.time ?? '').slice(0, 10);
        if (!/^\d{4}-\d{2}-\d{2}$/.test(dStr)) continue;
        const t =
          Number(s?.input ?? 0) +
          Number(s?.output ?? 0) +
          Number(s?.cache_read ?? 0) +
          Number(s?.cache_write ?? 0) +
          Number(s?.reasoning ?? 0);
        if (t > 0) gwDailyWeights.set(dStr, t);
      }
    }

    const candidateDates: string[] = [];
    if (daily30 && Array.isArray(daily30.series) && daily30.series.length > 0) {
      const last = daily30.series[daily30.series.length - 1];
      if (typeof last?.time === 'string') candidateDates.push(last.time.slice(0, 10));
    }
    if (gw && Array.isArray(gw.series) && gw.series.length > 0) {
      const last = gw.series[gw.series.length - 1];
      if (typeof last?.time === 'string') candidateDates.push(last.time.slice(0, 10));
    }
    if (Array.isArray(req.rows) && typeof req.rows[0]?.t === 'string') {
      candidateDates.push(req.rows[0].t.slice(0, 10));
    }
    const validCandidates = candidateDates.filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d)).sort();
    const todayIso =
      validCandidates.length > 0
        ? validCandidates[validCandidates.length - 1]
        : new Date().toISOString().slice(0, 10);

    const allDays: AggregatedDailyInput[] = [];
    const emittedExactDates = new Set<string>();

    for (const b of req.series) {
      const startIso = String(b?.time ?? '').slice(0, 10);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(startIso)) continue;
      const bucketRec = extractDayRecordFromBucket(b, startIso, agentsArr);
      if (bucketRec.tokens <= 0) continue;

      if (req.bucket === 'day') {
        const exact = exactDailyMap.get(startIso);
        if (exact) {
          allDays.push(exact);
          emittedExactDates.add(startIso);
        } else {
          allDays.push(bucketRec);
        }
        continue;
      }

      if (req.bucket === 'week') {
        const weekDates = Array.from({ length: 7 }, (_, i) => addDays(startIso, i)).filter(
          (d) => d <= todayIso
        );
        const targetDates = weekDates.length > 0 ? weekDates : [startIso];

        const coveredDates: string[] = [];
        const uncoveredDates: string[] = [];
        for (const d of targetDates) {
          if (exactDailyMap.has(d)) coveredDates.push(d);
          else uncoveredDates.push(d);
        }

        let covTokens = 0;
        let covCost = 0;
        let covIn = 0;
        let covOut = 0;
        let covCr = 0;
        let covCw = 0;
        let covReas = 0;
        let covMsgs = 0;

        for (const d of coveredDates) {
          const ex = exactDailyMap.get(d)!;
          if (!emittedExactDates.has(d)) {
            allDays.push(ex);
            emittedExactDates.add(d);
          }
          covTokens += ex.tokens;
          covCost += ex.cost;
          covIn += ex.inputTokens ?? 0;
          covOut += ex.outputTokens ?? 0;
          covCr += ex.cacheReadTokens ?? 0;
          covCw += ex.cacheWriteTokens ?? 0;
          covReas += ex.reasoningTokens ?? 0;
          covMsgs += ex.messages ?? 0;
        }

        const remTokens = Math.max(0, bucketRec.tokens - covTokens);
        const remCost = Math.max(0, bucketRec.cost - covCost);
        const remIn = Math.max(0, (bucketRec.inputTokens ?? 0) - covIn);
        const remOut = Math.max(0, (bucketRec.outputTokens ?? 0) - covOut);
        const remCr = Math.max(0, (bucketRec.cacheReadTokens ?? 0) - covCr);
        const remCw = Math.max(0, (bucketRec.cacheWriteTokens ?? 0) - covCw);
        const remReas = Math.max(0, (bucketRec.reasoningTokens ?? 0) - covReas);
        const remMsgs = Math.max(0, (bucketRec.messages ?? 0) - covMsgs);

        if (remTokens > 0 && uncoveredDates.length > 0) {
          const gwSum = uncoveredDates.reduce((acc, d) => acc + (gwDailyWeights.get(d) ?? 0), 0);
          let weightedDates: Array<{ date: string; weight: number }> = [];

          if (gwSum > 0) {
            weightedDates = uncoveredDates
              .map((d) => ({ date: d, weight: (gwDailyWeights.get(d) ?? 0) / gwSum }))
              .filter((x) => x.weight > 0);
          } else {
            const count = Math.min(uncoveredDates.length, Math.max(1, remMsgs || 1));
            const slice = uncoveredDates.slice(0, count);
            weightedDates = slice.map((d) => ({ date: d, weight: 1 / slice.length }));
          }

          const bucketBaseRatio = bucketRec.tokens > 0 ? remTokens / bucketRec.tokens : 1;
          for (const { date: d, weight } of weightedDates) {
            const dt = Math.max(1, Math.round(remTokens * weight));
            const shareRatio = bucketBaseRatio * weight;
            allDays.push({
              date: d,
              tokens: dt,
              cost: Math.max(0, remCost * weight),
              inputTokens: Math.max(0, Math.round(remIn * weight)),
              outputTokens: Math.max(0, Math.round(remOut * weight)),
              cacheReadTokens: Math.max(0, Math.round(remCr * weight)),
              cacheWriteTokens: Math.max(0, Math.round(remCw * weight)),
              reasoningTokens: Math.max(0, Math.round(remReas * weight)),
              messages: Math.max(0, Math.round(remMsgs * weight)),
              models: scaleMapEntries(bucketRec.models, shareRatio),
              clients: scaleMapEntries(bucketRec.clients, shareRatio),
            });
          }
        }
        continue;
      }

      // Fallback for month/other coarse buckets
      allDays.push(bucketRec);
    }

    for (const [d, ex] of exactDailyMap.entries()) {
      if (!emittedExactDates.has(d)) {
        allDays.push(ex);
        emittedExactDates.add(d);
      }
    }

    allDays.sort((a, b) => a.date.localeCompare(b.date));
    let targetYear = params.year;
    let filtered = allDays.filter((d) => d.date.startsWith(`${targetYear}-`));
    if (filtered.length === 0 && allDays.length > 0) {
      targetYear = Number(allDays[allDays.length - 1].date.slice(0, 4)) || params.year;
      filtered = allDays.filter((d) => d.date.startsWith(`${targetYear}-`));
    }

    if (filtered.length === 0) {
      throw new Error('No token usage entries found in Magpie gateway response.');
    }

    const allInTargetYear = allDays.every((d) => d.date.startsWith(`${targetYear}-`));
    const reqInp = Number(req.input ?? 0);
    const reqOut = Number(req.output ?? 0);
    const reqCr = Number(req.cache_read ?? 0);
    const reqCw = Number(req.cache_write ?? 0);
    const reqReas = Number(req.reasoning ?? 0);
    const reqTot = reqInp + reqOut + reqCr + reqCw + reqReas;

    const overrideTotals =
      allInTargetYear && reqTot > 0
        ? {
            totalTokens: reqTot,
            totalCost: Number(req.cost ?? 0),
            inputTokens: reqInp,
            outputTokens: reqOut,
            cacheReadTokens: reqCr,
            cacheWriteTokens: reqCw,
            reasoningTokens: reqReas,
            totalMessages: Number(req.calls ?? 0),
          }
        : undefined;

    return buildReportFromDailyInputs({
      source: 'magpie',
      sourceLabel: 'Magpie',
      sourceUrl: null,
      year: targetYear,
      username: cleanUsername,
      displayName: cleanUsername,
      dailyInputs: filtered,
      overrideTotals,
      asOfDate: todayIso,
    });
  }

  // Branch B: Gateway-only /v1/magpie/usage?period=all payload
  if (gw && Array.isArray(gw.series)) {
    const allDays: AggregatedDailyInput[] = [];
    for (const s of gw.series) {
      const dStr = String(s?.time ?? '').slice(0, 10);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(dStr)) continue;
      const inp = Number(s?.input ?? 0);
      const out = Number(s?.output ?? 0);
      const cr = Number(s?.cache_read ?? 0);
      const cw = Number(s?.cache_write ?? 0);
      const reas = Number(s?.reasoning ?? 0);
      const tot = inp + out + cr + cw + reas;
      if (tot <= 0) continue;
      allDays.push({
        date: dStr,
        tokens: tot,
        cost: Number(s?.cost ?? 0),
        inputTokens: inp,
        outputTokens: out,
        cacheReadTokens: cr,
        cacheWriteTokens: cw,
        reasoningTokens: reas,
        messages: Number(s?.calls ?? 0),
      });
    }

    allDays.sort((a, b) => a.date.localeCompare(b.date));
    let targetYear = params.year;
    let filtered = allDays.filter((d) => d.date.startsWith(`${targetYear}-`));
    if (filtered.length === 0 && allDays.length > 0) {
      targetYear = Number(allDays[allDays.length - 1].date.slice(0, 4)) || params.year;
      filtered = allDays.filter((d) => d.date.startsWith(`${targetYear}-`));
    }

    if (filtered.length === 0) {
      throw new Error('No token usage entries found in Magpie /v1/magpie/usage response.');
    }

    const modelAgg = new Map<string, { tokens: number; cost: number; cacheRead: number; messages: number }>();
    if (Array.isArray(gw.models)) {
      for (const m of gw.models) {
        const key = String(m?.model || m?.name || m?.id || 'unknown');
        const tot =
          Number(m?.input ?? 0) +
          Number(m?.output ?? 0) +
          Number(m?.cache_read ?? 0) +
          Number(m?.cache_write ?? 0) +
          Number(m?.reasoning ?? 0);
        if (tot <= 0 && Number(m?.cost ?? 0) <= 0) continue;
        const prev = modelAgg.get(key) ?? { tokens: 0, cost: 0, cacheRead: 0, messages: 0 };
        modelAgg.set(key, {
          tokens: prev.tokens + tot,
          cost: prev.cost + Number(m?.cost ?? 0),
          cacheRead: prev.cacheRead + Number(m?.cache_read ?? 0),
          messages: prev.messages + Number(m?.calls ?? 0),
        });
      }
    }
    const modelBase = [...modelAgg.values()].reduce((acc, v) => acc + v.tokens, 0) || 1;
    const overrideModels: ModelStat[] = [...modelAgg.entries()]
      .map(([model, v]) => ({
        model,
        tokens: v.tokens,
        cost: v.cost,
        cacheRead: v.cacheRead,
        messages: v.messages,
        share: (v.tokens / modelBase) * 100,
      }))
      .sort((a, b) => b.tokens - a.tokens);

    const clientAgg = new Map<string, { tokens: number; cost: number; messages: number }>();
    if (Array.isArray(gw.agents)) {
      for (const a of gw.agents) {
        const key = String(a?.name || a?.id || 'magpie');
        const tot =
          Number(a?.input ?? 0) +
          Number(a?.output ?? 0) +
          Number(a?.cache_read ?? 0) +
          Number(a?.cache_write ?? 0) +
          Number(a?.reasoning ?? 0);
        if (tot <= 0 && Number(a?.cost ?? 0) <= 0) continue;
        const prev = clientAgg.get(key) ?? { tokens: 0, cost: 0, messages: 0 };
        clientAgg.set(key, {
          tokens: prev.tokens + tot,
          cost: prev.cost + Number(a?.cost ?? 0),
          messages: prev.messages + Number(a?.calls ?? 0),
        });
      }
    }
    const clientBase = [...clientAgg.values()].reduce((acc, v) => acc + v.tokens, 0) || 1;
    const overrideClients: ClientStat[] = [...clientAgg.entries()]
      .map(([client, v]) => ({
        client,
        tokens: v.tokens,
        cost: v.cost,
        messages: v.messages,
        activeDays: filtered.length,
        share: (v.tokens / clientBase) * 100,
      }))
      .sort((a, b) => b.tokens - a.tokens);

    return buildReportFromDailyInputs({
      source: 'magpie',
      sourceLabel: 'Magpie',
      sourceUrl: null,
      year: targetYear,
      username: cleanUsername,
      displayName: cleanUsername,
      dailyInputs: filtered,
      overrideModels: overrideModels.length > 0 ? overrideModels : undefined,
      overrideClients: overrideClients.length > 0 ? overrideClients : undefined,
    });
  }

  throw new Error('Unrecognized Magpie gateway payload shape.');
}

function parseCsvRow(line: string): string[] {
  const fields: string[] = [];
  let cur = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (inQuotes) {
      if (ch === '"') {
        if (line[i + 1] === '"') {
          cur += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        cur += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      fields.push(cur);
      cur = '';
    } else {
      cur += ch;
    }
  }
  fields.push(cur);
  return fields;
}

export function createMagpieAccumulator() {
  const dailyMap = new Map<string, AggregatedDailyInput>();
  let csvCols: Record<string, number> | null = null;
  let ingestedRows = 0;

  const addRecord = (rec: {
    date: string;
    tokens: number;
    cost: number;
    inputTokens?: number;
    outputTokens?: number;
    cacheReadTokens?: number;
    cacheWriteTokens?: number;
    reasoningTokens?: number;
    messages?: number;
    model?: string;
    client?: string;
  }) => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(rec.date) || rec.tokens <= 0) return;
    ingestedRows++;
    let cur = dailyMap.get(rec.date);
    if (!cur) {
      cur = {
        date: rec.date,
        tokens: 0,
        cost: 0,
        inputTokens: 0,
        outputTokens: 0,
        cacheReadTokens: 0,
        cacheWriteTokens: 0,
        reasoningTokens: 0,
        messages: 0,
        models: {},
        clients: {},
      };
      dailyMap.set(rec.date, cur);
    }
    cur.tokens += rec.tokens;
    cur.cost += rec.cost;
    cur.inputTokens = (cur.inputTokens ?? 0) + (rec.inputTokens ?? 0);
    cur.outputTokens = (cur.outputTokens ?? 0) + (rec.outputTokens ?? 0);
    cur.cacheReadTokens = (cur.cacheReadTokens ?? 0) + (rec.cacheReadTokens ?? 0);
    cur.cacheWriteTokens = (cur.cacheWriteTokens ?? 0) + (rec.cacheWriteTokens ?? 0);
    cur.reasoningTokens = (cur.reasoningTokens ?? 0) + (rec.reasoningTokens ?? 0);
    cur.messages = (cur.messages ?? 0) + (rec.messages ?? 1);

    if (rec.model) {
      const mPrev = cur.models![rec.model] ?? { tokens: 0, cost: 0, cacheRead: 0, messages: 0 };
      cur.models![rec.model] = {
        tokens: mPrev.tokens + rec.tokens,
        cost: mPrev.cost + rec.cost,
        cacheRead: (mPrev.cacheRead ?? 0) + (rec.cacheReadTokens ?? 0),
        messages: (mPrev.messages ?? 0) + (rec.messages ?? 1),
      };
    }
    if (rec.client) {
      const cPrev = cur.clients![rec.client] ?? { tokens: 0, cost: 0, messages: 0 };
      cur.clients![rec.client] = {
        tokens: cPrev.tokens + rec.tokens,
        cost: cPrev.cost + rec.cost,
        messages: (cPrev.messages ?? 0) + (rec.messages ?? 1),
      };
    }
  };

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const ingestJsonRecord = (obj: any) => {
    if (!obj || typeof obj !== 'object') return;
    if (obj.kind === 'model_list' || obj.source === 'probe') return;

    const tsRaw = obj.t ?? obj.time ?? obj.timestamp ?? obj.date;
    if (!tsRaw) return;
    const dateStr = String(tsRaw).slice(0, 10);

    const inp = Number(obj.in ?? obj.input_tokens ?? obj.inputTokens ?? obj.input ?? 0);
    const out = Number(obj.out ?? obj.output_tokens ?? obj.outputTokens ?? obj.output ?? 0);
    const cr = Number(obj.cache_read ?? obj.cache_read_tokens ?? obj.cacheReadTokens ?? 0);
    const cw = Number(obj.cache_write ?? obj.cache_write_tokens ?? obj.cacheWriteTokens ?? 0);
    const reas = Number(obj.reasoning ?? obj.reasoning_tokens ?? obj.reasoningTokens ?? 0);
    const tot = Number(obj.total_tokens ?? obj.tokens ?? inp + out + cr + cw + reas);
    if (!Number.isFinite(tot) || tot <= 0) return;

    const cost = Number(obj.cost ?? obj.cost_usd ?? obj.costUSD ?? 0);
    const model = String(
      obj.served || obj.served_model || obj.model || obj.req || obj.requested_model || 'unknown'
    );
    const client = String(obj.agent || obj.client || 'magpie');

    addRecord({
      date: dateStr,
      tokens: tot,
      cost: Number.isFinite(cost) ? cost : 0,
      inputTokens: inp,
      outputTokens: out,
      cacheReadTokens: cr,
      cacheWriteTokens: cw,
      reasoningTokens: reas,
      messages: 1,
      model,
      client,
    });
  };

  const setCsvHeader = (headerLine: string): boolean => {
    const cleanHeader = headerLine.replace(/^\uFEFF/, '').trim();
    if (!cleanHeader) return false;
    const cols = parseCsvRow(cleanHeader).map((c) => c.trim().toLowerCase());
    const idxMap: Record<string, number> = {};
    cols.forEach((name, idx) => {
      if (name) idxMap[name] = idx;
    });
    if (idxMap.time === undefined && idxMap.t === undefined && idxMap.date === undefined) {
      return false;
    }
    if (
      idxMap.input_tokens === undefined &&
      idxMap.output_tokens === undefined &&
      idxMap.in === undefined
    ) {
      return false;
    }
    csvCols = idxMap;
    return true;
  };

  const ingestCsvLine = (line: string) => {
    if (!csvCols) return;
    const trimmed = line.trim();
    if (!trimmed) return;
    const parts = parseCsvRow(trimmed);
    const get = (k: string): string => {
      const idx = csvCols![k];
      return idx !== undefined && idx < parts.length ? parts[idx] : '';
    };
    const kind = get('kind');
    const source = get('source');
    if (kind === 'model_list' || source === 'probe') return;

    const ts = get('time') || get('t') || get('date');
    const dateStr = ts.slice(0, 10);
    const inp = Number(get('input_tokens') || get('in') || 0);
    const out = Number(get('output_tokens') || get('out') || 0);
    const cr = Number(get('cache_read_tokens') || get('cache_read') || 0);
    const cw = Number(get('cache_write_tokens') || get('cache_write') || 0);
    const reas = Number(get('reasoning_tokens') || get('reasoning') || 0);
    const tot = inp + out + cr + cw + reas;
    if (!Number.isFinite(tot) || tot <= 0) return;

    const cost = Number(get('cost_usd') || get('cost') || 0);
    const model = get('served_model') || get('model') || get('requested_model') || 'unknown';
    const client = get('agent') || get('client') || 'magpie';

    addRecord({
      date: dateStr,
      tokens: tot,
      cost: Number.isFinite(cost) ? cost : 0,
      inputTokens: inp,
      outputTokens: out,
      cacheReadTokens: cr,
      cacheWriteTokens: cw,
      reasoningTokens: reas,
      messages: 1,
      model,
      client,
    });
  };

  const ingestJsonlLine = (line: string) => {
    const trimmed = line.trim();
    if (!trimmed || trimmed[0] !== '{') return;
    try {
      const obj = JSON.parse(trimmed);
      ingestJsonRecord(obj);
    } catch {
      // Skip malformed JSONL line
    }
  };

  const finalize = (params: { username: string; year: number }): YearWallReport => {
    const allDays = [...dailyMap.values()].sort((a, b) => a.date.localeCompare(b.date));
    let targetYear = params.year;
    let filtered = allDays.filter((d) => d.date.startsWith(`${targetYear}-`));
    if (filtered.length === 0 && allDays.length > 0) {
      targetYear = Number(allDays[allDays.length - 1].date.slice(0, 4)) || params.year;
      filtered = allDays.filter((d) => d.date.startsWith(`${targetYear}-`));
    }

    if (filtered.length === 0 || ingestedRows === 0) {
      throw new Error('No Magpie token usage entries found in the selected file.');
    }

    const cleanUsername = params.username.trim().replace(/^@/, '') || 'magpie-user';
    return buildReportFromDailyInputs({
      source: 'magpie',
      sourceLabel: 'Magpie',
      sourceUrl: null,
      year: targetYear,
      username: cleanUsername,
      displayName: cleanUsername,
      dailyInputs: filtered,
    });
  };

  return {
    setCsvHeader,
    ingestCsvLine,
    ingestJsonlLine,
    ingestJsonRecord,
    finalize,
    get rowCount() {
      return ingestedRows;
    },
  };
}

export function normalizeMagpieText(params: {
  text: string;
  username: string;
  year: number;
}): YearWallReport {
  const trimmed = params.text.replace(/^\uFEFF/, '').trim();
  if (!trimmed) {
    throw new Error('Paste Magpie JSON, JSONL, or CSV content first.');
  }

  // 1. Single JSON document (/v1/magpie/usage/requests, /v1/magpie/usage, rows array, or wrapped export)
  if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
    try {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const parsed: any = JSON.parse(trimmed);
      if (parsed && Array.isArray(parsed.series) && parsed.by) {
        return normalizeMagpieGatewayData({
          requestsPayload: parsed,
          username: params.username,
          year: params.year,
        });
      }
      if (parsed && Array.isArray(parsed.series) && (parsed.models || parsed.agents)) {
        return normalizeMagpieGatewayData({
          gatewayUsagePayload: parsed,
          username: params.username,
          year: params.year,
        });
      }
      if (parsed?.dailyCalendar && parsed?.totals && parsed?.months) {
        const rep = normalizeTokensWrappedPayload(parsed);
        return {
          ...rep,
          source: 'magpie',
          sourceLabel: 'Magpie',
          sourceUrl: null,
          user: {
            ...rep.user,
            username: params.username.trim().replace(/^@/, '') || rep.user.username,
          },
        };
      }
      const rows = Array.isArray(parsed)
        ? parsed
        : Array.isArray(parsed?.rows)
        ? parsed.rows
        : null;
      if (rows) {
        const acc = createMagpieAccumulator();
        for (const r of rows) acc.ingestJsonRecord(r);
        return acc.finalize({ username: params.username, year: params.year });
      }
    } catch {
      // Fall through to line-by-line JSONL / CSV
    }
  }

  const acc = createMagpieAccumulator();
  const lines = trimmed.split(/\r?\n/);
  const firstNonEmptyIdx = lines.findIndex((l) => l.trim().length > 0);
  if (firstNonEmptyIdx === -1) {
    throw new Error('No Magpie token usage entries found.');
  }

  const firstLine = lines[firstNonEmptyIdx];
  if (acc.setCsvHeader(firstLine)) {
    for (let i = firstNonEmptyIdx + 1; i < lines.length; i++) {
      acc.ingestCsvLine(lines[i]);
    }
    return acc.finalize({ username: params.username, year: params.year });
  }

  for (const line of lines) {
    acc.ingestJsonlLine(line);
  }
  return acc.finalize({ username: params.username, year: params.year });
}
