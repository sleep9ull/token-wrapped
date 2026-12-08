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

export const PERSONA_CATALOG: Record<
  string,
  { title: string; zhTitle: string; summary: string; zhSummary: string }
> = {
  cacheArchitect: {
    title: 'Cache Architect',
    zhTitle: '缓存架构师',
    summary: 'Long-lived contexts and high prompt-cache hit rates kept your token bill lean all year.',
    zhSummary: '长上下文与高命中率的 Prompt Caching，让你全年保持极高的上下文复用效率。',
  },
  marathonBuilder: {
    title: 'Marathon Builder',
    zhTitle: '马拉松建造者',
    summary: 'Relentless consistency — you kept shipping day after day across multi-week streaks.',
    zhSummary: '极强的连续输出耐力，跨越数周乃至数月的连续提交节奏。',
  },
  heavyweightShipper: {
    title: 'Heavyweight Shipper',
    zhTitle: '重量级交付者',
    summary: 'You pushed massive token throughput and landed near the top of the leaderboard.',
    zhSummary: '庞大的年度 Token 吞吐量，稳居开发者榜单前列。',
  },
  multiAgentOrchestrator: {
    title: 'Multi-Agent Orchestrator',
    zhTitle: '多 Agent 编排者',
    summary: 'You split your year across multiple AI coding environments instead of locking into one tool.',
    zhSummary: '熟练在多个 AI 编程工具与 Agent 环境之间协同切换，而不是绑定单一工具。',
  },
  modelExplorer: {
    title: 'Model Explorer',
    zhTitle: '模型探索者',
    summary: 'You moved fast across new releases, testing models and switching leaders as the frontier shifted.',
    zhSummary: '紧跟前沿发布节奏，全年测试并切换多种模型保持最优工作流。',
  },
  deepReasoner: {
    title: 'Deep Reasoner',
    zhTitle: '深度推理者',
    summary: 'A standout share of your year went into extended reasoning chains on hard problems.',
    zhSummary: '将大量算力投入到复杂工程问题的长程推理链条中。',
  },
  weekendWarrior: {
    title: 'Weekend Warrior',
    zhTitle: '周末战士',
    summary: 'Over a third of your AI coding volume happened on Saturdays and Sundays.',
    zhSummary: '超过三分之一的年度 AI 编程活动发生在周末时段。',
  },
  focusedCraftsman: {
    title: 'Focused Craftsman',
    zhTitle: '专注工匠',
    summary: 'You stayed loyal to a tight, dependable stack and shipped with steady rhythm.',
    zhSummary: '忠于精简稳定的一套主力模型与工具栈，以稳定节奏持续交付。',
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
    zhTitle: meta.zhTitle,
    summary: meta.summary,
    zhSummary: meta.zhSummary,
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
      zhTitle: personaMeta.zhTitle,
      summary: personaMeta.summary,
      zhSummary: personaMeta.zhSummary,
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
 * 4. Normalize local browser-imported data:
 * - ccusage JSON (`npx ccusage daily --json` / `@ccusage/codex`)
 * - Magpie / local gateway JSON (`daily` / `sessions` / `entries` / `usage`)
 * - Raw Claude Code (~/.claude/projects/*.jsonl) or Codex (~/.codex/sessions/*.jsonl) transcripts
 * - Exported tokens.ci / tokscale.ai JSON
 */
export function normalizeLocalInputs(params: {
  files: Array<{ name: string; content: string }>;
  username: string;
  year: number;
  sourceKind: 'local' | 'magpie';
}): YearWallReport {
  const dailyMap = new Map<string, AggregatedDailyInput>();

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

  for (const file of params.files) {
    const trimmed = file.content.trim();
    if (!trimmed) continue;

    // Try single JSON document first
    if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
      try {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const parsed: any = JSON.parse(trimmed);

        // tokens.ci / tokscale.ai export
        if (parsed?.contributions && Array.isArray(parsed.contributions)) {
          return normalizeTokscaleLikePayload(
            {
              ...parsed,
              user: { ...parsed.user, username: params.username || parsed.user?.username || 'local' },
            },
            'tokens',
            params.year
          );
        }

        // tokens.ci wrapped JSON export
        if (parsed?.dailyCalendar && parsed?.totals && parsed?.months) {
          return {
            ...normalizeTokensWrappedPayload(parsed),
            source: params.sourceKind,
            sourceLabel: params.sourceKind === 'magpie' ? 'Magpie Gateway' : 'Local Export',
          };
        }

        // ccusage daily --json or Magpie daily[] array
        const dailyArr: any[] = Array.isArray(parsed)
          ? parsed
          : Array.isArray(parsed?.daily)
          ? parsed.daily
          : Array.isArray(parsed?.days)
          ? parsed.days
          : Array.isArray(parsed?.entries)
          ? parsed.entries
          : Array.isArray(parsed?.usage)
          ? parsed.usage
          : [];

        for (const item of dailyArr) {
          const dateStr = String(item?.date ?? item?.day ?? item?.timestamp ?? '').slice(0, 10);
          const inp = Number(item?.inputTokens ?? item?.input_tokens ?? item?.input ?? 0);
          const out = Number(item?.outputTokens ?? item?.output_tokens ?? item?.output ?? 0);
          const cr = Number(item?.cacheReadTokens ?? item?.cache_read_input_tokens ?? item?.cacheRead ?? 0);
          const cw = Number(item?.cacheCreationTokens ?? item?.cache_creation_input_tokens ?? item?.cacheWrite ?? 0);
          const reas = Number(item?.reasoningTokens ?? item?.reasoning ?? 0);
          const tot = Number(item?.totalTokens ?? item?.total_tokens ?? item?.tokens ?? inp + out + cr + cw + reas);
          const cost = Number(item?.totalCost ?? item?.costUSD ?? item?.cost ?? 0);
          const model =
            item?.model ??
            (Array.isArray(item?.modelsUsed) ? item.modelsUsed[0] : undefined) ??
            (Array.isArray(item?.modelBreakdowns) ? item.modelBreakdowns[0]?.modelName : undefined) ??
            'local-model';
          const client = item?.client ?? item?.agent ?? (params.sourceKind === 'magpie' ? 'magpie' : 'local-cli');

          if (Array.isArray(item?.modelBreakdowns) && item.modelBreakdowns.length > 0) {
            for (const mb of item.modelBreakdowns) {
              const mbInp = Number(mb?.inputTokens ?? 0);
              const mbOut = Number(mb?.outputTokens ?? 0);
              const mbCr = Number(mb?.cacheReadTokens ?? 0);
              const mbCw = Number(mb?.cacheCreationTokens ?? 0);
              const mbTot = Number(mb?.totalTokens ?? mbInp + mbOut + mbCr + mbCw);
              addRecord({
                date: dateStr,
                tokens: mbTot,
                cost: Number(mb?.cost ?? 0),
                inputTokens: mbInp,
                outputTokens: mbOut,
                cacheReadTokens: mbCr,
                cacheWriteTokens: mbCw,
                model: mb?.modelName ?? model,
                client,
              });
            }
          } else {
            addRecord({
              date: dateStr,
              tokens: tot,
              cost,
              inputTokens: inp,
              outputTokens: out,
              cacheReadTokens: cr,
              cacheWriteTokens: cw,
              reasoningTokens: reas,
              model,
              client,
            });
          }
        }
        continue;
      } catch {
        // Fall through to JSONL parsing
      }
    }

    // Parse JSONL transcripts (Claude Code / Codex / Magpie logs)
    const lines = trimmed.split(/\r?\n/);
    for (const line of lines) {
      if (!line || line[0] !== '{') continue;
      try {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const obj: any = JSON.parse(line);
        const tsRaw = obj.timestamp ?? obj.created_at ?? obj.date;
        if (!tsRaw) continue;
        const dateStr = String(tsRaw).slice(0, 10);

        // Claude Code JSONL shape: obj.message?.usage
        const claudeUsage = obj.message?.usage ?? obj.usage;
        if (claudeUsage && (claudeUsage.input_tokens !== undefined || claudeUsage.output_tokens !== undefined)) {
          const inp = Number(claudeUsage.input_tokens ?? 0);
          const out = Number(claudeUsage.output_tokens ?? 0);
          const cr = Number(claudeUsage.cache_read_input_tokens ?? 0);
          const cw = Number(claudeUsage.cache_creation_input_tokens ?? 0);
          const model = String(obj.message?.model ?? obj.model ?? 'claude');
          addRecord({
            date: dateStr,
            tokens: inp + out + cr + cw,
            cost: Number(obj.costUSD ?? 0),
            inputTokens: inp,
            outputTokens: out,
            cacheReadTokens: cr,
            cacheWriteTokens: cw,
            messages: 1,
            model,
            client: 'claude',
          });
          continue;
        }

        // Codex JSONL shape: obj.payload?.info?.last_token_usage or token_count event
        const codexUsage = obj.payload?.info?.last_token_usage ?? obj.payload?.token_usage;
        if (codexUsage && (codexUsage.total_tokens !== undefined || codexUsage.input_tokens !== undefined)) {
          const inp = Number(codexUsage.input_tokens ?? 0);
          const cr = Number(codexUsage.cached_input_tokens ?? 0);
          const out = Number(codexUsage.output_tokens ?? 0);
          const reas = Number(codexUsage.reasoning_output_tokens ?? 0);
          const tot = Number(codexUsage.total_tokens ?? inp + out + cr + reas);
          const model = String(obj.payload?.model ?? obj.model ?? 'codex');
          addRecord({
            date: dateStr,
            tokens: tot,
            cost: 0,
            inputTokens: Math.max(0, inp - cr),
            outputTokens: out,
            cacheReadTokens: cr,
            reasoningTokens: reas,
            messages: 1,
            model,
            client: 'codex',
          });
        }
      } catch {
        // Skip malformed JSONL line
      }
    }
  }

  const allDays = [...dailyMap.values()];
  let targetYear = params.year;
  let filtered = allDays.filter((d) => d.date.startsWith(`${targetYear}-`));
  if (filtered.length === 0 && allDays.length > 0) {
    allDays.sort((a, b) => a.date.localeCompare(b.date));
    targetYear = Number(allDays[allDays.length - 1].date.slice(0, 4)) || params.year;
    filtered = allDays.filter((d) => d.date.startsWith(`${targetYear}-`));
  }

  if (filtered.length === 0) {
    throw new Error('No token usage entries found in the selected local file(s).');
  }

  return buildReportFromDailyInputs({
    source: params.sourceKind,
    sourceLabel: params.sourceKind === 'magpie' ? 'Magpie Local' : 'Local Logs',
    sourceUrl: null,
    year: targetYear,
    username: params.username || 'local-builder',
    displayName: params.username || 'local-builder',
    dailyInputs: filtered,
  });
}
