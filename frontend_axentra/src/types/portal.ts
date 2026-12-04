export interface PortalOrg {
  id: number;
  name: string;
  code: string;
}

export interface PortalArticle {
  id: number;
  title: string;
  excerpt: string;
  bodyText: string;
  audienceBadge: 'public' | 'org';
  orgName?: string;
  updatedAt: string;
}

export interface PortalRequest {
  id: number;
  jsmRequestKey: string;
  summary: string;
  status: string;
  createdAt: string;
}
