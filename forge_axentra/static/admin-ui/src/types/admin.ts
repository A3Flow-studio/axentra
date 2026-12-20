export type AdminTab = 'overview' | 'kb' | 'audience' | 'questions' | 'settings' | 'wizard';

export type KbStatusFilter = 'all' | 'unlabeled' | 'unmatched' | 'visible' | 'internal';

export interface AdminNavigateOptions {
  audienceSubTab?: 'rules' | 'preview';
  audienceOrgCode?: string;
  kbStatusFilter?: KbStatusFilter;
  kbExpandUnanswered?: boolean;
}

export interface NavBadgeCounts {
  kbAttention: number;
  orgs: number;
  questions: number;
}

export type AdminNavigateFn = (tab: AdminTab, options?: AdminNavigateOptions) => void;

export type DataSourceMode = 'remote' | 'mock';

export interface ConfluenceSpace {
  id: string;
  key: string;
  name: string;
  pageCount?: number | null;
}

export interface JsmProject {
  id: string;
  key: string;
  name: string;
  serviceDeskId: string;
  orgCount?: number | null;
}

export interface WizardConfig {
  kbSpaceId: string;
  jsmProjectKey: string;
  jsmServiceDeskId?: string;
  portalTitle: string;
  slug: string;
  defaultLanguage: 'en' | 'id';
  setupCompleted: boolean;
}

export interface SyncSummary {
  runId: number;
  syncedAt: string;
  articlesFound: number;
  articlesVisible: number;
  unlabeledCount: number;
  orgsFound: number;
}

export interface AdminOverview {
  status: string;
  message: string;
  setupCompleted: boolean;
  lastSyncAt: string | null;
  spaces: ConfluenceSpace[];
  jsmProjects: JsmProject[];
  config: WizardConfig;
  lastSyncSummary: SyncSummary | null;
}

export interface RemoteResult<T> {
  data: T;
  source: DataSourceMode;
  error?: string;
}

export interface ClientOrg {
  id: number;
  jsmOrgId: string;
  name: string;
  code: string;
  memberCount: number;
  visibleArticleCount: number;
}

export interface OrgMember {
  userId: number;
  email: string;
  name: string;
  source: 'manual' | 'sync';
}

export interface OrgMembersResponse {
  members: OrgMember[];
}

export interface OrgsResponse {
  orgs: ClientOrg[];
  orphanOrgLabels: string[];
  previewUsers?: PreviewUserOption[];
}

export type ArticleVisibility = 'visible' | 'hidden_unlabeled' | 'hidden_internal' | 'hidden_unmatched';

export interface AdminArticle {
  id: number;
  confluencePageId: string;
  title: string;
  rawLabels: string[];
  audiences: string[];
  visibility: ArticleVisibility;
  syncedAt: string;
  confluenceUrl: string;
}

export interface PreviewUserOption {
  id: number;
  name: string;
  email: string;
  orgCodes: string[];
}

export interface PreviewArticleItem {
  id: number;
  title: string;
  excerpt: string;
  bodyText: string;
  audienceBadge: 'all' | 'org';
  matchedOrgCodes: string[];
  updatedAt: string;
}

export interface PreviewSearchResponse {
  orgCodes: string[];
  query: string;
  articles: PreviewArticleItem[];
}

export interface UnansweredQuestionGroup {
  id: string;
  normalizedQuestion: string;
  sampleQuestions: string[];
  count: number;
  orgs: string[];
  lastAskedAt: string;
  createArticleUrl: string;
}

export interface TopArticleStat {
  id: number;
  title: string;
  orgName: string;
  orgCode: string;
  views: number;
  helpfulRate: number;
}

export interface DailyActivityPoint {
  day: string;
  date: string;
  questions: number;
  answeredByAi: number;
  jsmRequests: number;
}

export interface DashboardStats {
  questionsLast7Days: number;
  answeredRatePct: number;
  requestsCreated7Days: number;
  unlabeledArticlesCount: number;
  topArticlesByOrg: TopArticleStat[];
  dailyActivity?: DailyActivityPoint[];
}

export interface AdminSettings {
  assistantEnabled: boolean;
  defaultLanguage: 'en' | 'id';
  dailyAiLimit: number;
  demoDataLoaded: boolean;
  lastSyncAt: string | null;
}

export interface DemoActionResult {
  action: 'loaded' | 'cleared';
  orgsAffected: number;
  articlesAffected: number;
  message: string;
}



