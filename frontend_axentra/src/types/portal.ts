export interface PortalOrg {
  id: number;
  name: string;
  code: string;
}

export interface PortalUser {
  id: number;
  name: string;
  email: string;
  initials: string;
  orgs: PortalOrg[];
}

export interface PortalArticle {
  id: number;
  title: string;
  excerpt: string;
  bodyText: string;
  audienceBadge: 'public' | 'org';
  orgName?: string;
  orgCodes: string[];
  category: string;
  readingMinutes: number;
  updatedAt: string;
}

export interface PortalRequest {
  id: number;
  jsmRequestKey: string;
  summary: string;
  description?: string;
  orgName?: string;
  status: string;
  priority?: 'High' | 'Normal' | 'Low';
  createdAt: string;
  updatedAt: string;
}

export interface MagicLinkResult {
  ok: boolean;
  message: string;
  retryAfterSec?: number;
}

export interface AssistantMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  citations?: PortalArticle[];
  kind?: 'answer' | 'fallback';
  answered?: boolean;
  conversationId?: number;
  createdAt: string;
}

export interface PortalConversationEscalation {
  id: number;
  summary: string;
  jsmRequestKey: string | null;
  status: string;
  createdAt: string;
}

export interface PortalConversation {
  id: number;
  createdAt: string;
  messages: AssistantMessage[];
  escalation: PortalConversationEscalation | null;
}
