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
