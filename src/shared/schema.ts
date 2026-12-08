export type DataSourceId = 'tokens' | 'tokscale' | 'viberank' | 'magpie';

export interface DailyEntry {
  date: string;
  tokens: number;
  cost: number;
  messages: number;
  topModel: string;
  topClient?: string;
  level: 0 | 1 | 2 | 3 | 4;
}

export interface MonthBucket {
  month: number; // 1..12
  tokens: number;
  cost: number;
  activeDays: number;
  messages: number;
  topModel: string | null;
  topClient: string | null;
}

export interface WeekdayBucket {
  weekday: number; // 0=Sun..6=Sat
  tokens: number;
  cost: number;
  activeDays: number;
  share: number;
}

export interface QuarterBucket {
  quarter: number; // 1..4
  tokens: number;
  cost: number;
  activeDays: number;
  topModel: { model: string; tokens: number; share: number } | null;
  topClient: { client: string; tokens: number; share: number } | null;
  distinctModels: number;
  distinctClients: number;
}

export interface ModelStat {
  model: string;
  tokens: number;
  cost: number;
  cacheRead: number;
  messages: number;
  share: number;
}

export interface ClientStat {
  client: string;
  tokens: number;
  cost: number;
  messages: number;
  activeDays: number;
  share: number;
}

export interface ProviderStat {
  provider: string;
  tokens: number;
  cost: number;
  share: number;
}

export interface MilestoneEntry {
  threshold: number;
  date: string;
  cumulativeTokens: number;
}

export interface PersonaInfo {
  id: string;
  title: string;
  summary: string;
  secondaryIds: string[];
}

export interface YearWallReport {
  isDemo?: boolean;
  source: DataSourceId;
  sourceLabel: string;
  sourceUrl: string | null;
  year: number;
  asOfDate: string;
  user: {
    username: string;
    displayName: string;
    avatarUrl: string | null;
    rank: number | null;
    totalUsers: number | null;
    topPercent: number | null;
    verified: boolean;
  };
  totals: {
    totalTokens: number;
    totalCost: number;
    inputTokens: number;
    outputTokens: number;
    cacheReadTokens: number;
    cacheWriteTokens: number;
    reasoningTokens: number;
    totalMessages: number;
    activeDays: number;
    activeTimeMs: number;
    distinctClients: number;
    distinctModels: number;
  };
  firstActiveDate: string;
  lastActiveDate: string;
  firstDay: {
    date: string;
    topModel: string | null;
    topClient: string | null;
  };
  months: MonthBucket[];
  peakMonth: number;
  weekdays: WeekdayBucket[];
  busiestWeekday: number;
  weekendShare: number;
  dailyCalendar: DailyEntry[];
  quarters: QuarterBucket[];
  modelShift: {
    fromQuarter: number;
    fromModel: string;
    toQuarter: number;
    toModel: string;
  } | null;
  longestStreak: {
    days: number;
    startDate: string;
    endDate: string;
  };
  streaksOverWeek: number;
  busiestDay: {
    date: string;
    tokens: number;
    cost: number;
    messages: number;
    topModel: string;
    topClient?: string;
  };
  topDays: Array<{
    date: string;
    tokens: number;
    cost: number;
    messages: number;
    topModel: string;
    topClient?: string;
  }>;
  busiestWeek: {
    startDate: string;
    endDate: string;
    tokens: number;
    cost: number;
    activeDays: number;
  };
  milestones: MilestoneEntry[];
  cache: {
    cacheReadTokens: number;
    cacheWriteTokens: number;
    cacheHitRate: number;
    estimatedSavingsUsd: number;
    reuseMultiplier: number;
  };
  averages: {
    tokensPerActiveDay: number;
    costPerActiveDay: number;
    tokensPerMessage: number;
  };
  scale: {
    equivalentNovels: number;
  };
  models: ModelStat[];
  clients: ClientStat[];
  providers: ProviderStat[];
  persona: PersonaInfo;
}

export interface CommunityWallUser {
  source: 'tokens' | 'tokscale' | 'viberank';
  username: string;
  displayName: string;
  avatarUrl: string | null;
  totalTokens: number;
  year: number;
  requestCount: number;
  lastWrappedAt: number;
}

export interface CommunityWallStats {
  totalUsers: number;
  totalRequests: number;
  totalTokens: number;
  totalCost: number;
  bySource: Record<string, number>;
  recent: CommunityWallUser[];
}
