import {
  MOCK_ALL_ARTICLES,
  MOCK_PORTAL_USERS,
  MOCK_REQUESTS_BY_USER,
} from './fixtures';
import type {
  MagicLinkResult,
  PortalArticle,
  PortalRequest,
  PortalUser,
} from '../types/portal';

const SIMULATED_DELAY_MS = 280;
const EXTRA_REQUESTS: Record<number, PortalRequest[]> = {};
const MOCK_ARTICLE_FEEDBACK = new Map<string, { helpful: boolean; createdAt: string }>();
let nextRequestSeq = 200;

function delay(ms = SIMULATED_DELAY_MS): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function isArticleVisibleToUser(
  article: PortalArticle & { internalOnly?: boolean },
  user: PortalUser
): boolean {
  if (article.internalOnly) return false;
  if (article.audienceBadge === 'public') return true;
  const userCodes = new Set(user.orgs.map((o) => o.code.toLowerCase()));
  return article.orgCodes.some((code) => userCodes.has(code.toLowerCase()));
}

export async function mockRequestMagicLink(email: string): Promise<MagicLinkResult> {
  await delay(300);
  const cleaned = email.trim().toLowerCase();
  if (!cleaned || !cleaned.includes('@')) {
    throw new Error('Enter a valid work email address.');
  }
  if (cleaned.startsWith('rate@')) {
    throw new Error('Too many sign-in requests. Please wait a few minutes before trying again.');
  }
  if (cleaned.startsWith('error@')) {
    throw new Error('Unable to reach the sign-in service right now. Please try again.');
  }
  return {
    ok: true,
    message: 'If your email is registered, a sign-in link has been sent.',
    retryAfterSec: 60,
  };
}

export async function mockGetPortalHome(user: PortalUser): Promise<{
  orgArticles: PortalArticle[];
  generalArticles: PortalArticle[];
  requests: PortalRequest[];
}> {
  await delay();
  const visible = MOCK_ALL_ARTICLES.filter((a) => isArticleVisibleToUser(a, user));
  const orgArticles = visible.filter((a) => a.audienceBadge === 'org');
  const generalArticles = visible.filter((a) => a.audienceBadge === 'public');
  const requests = [
    ...(EXTRA_REQUESTS[user.id] || []),
    ...(MOCK_REQUESTS_BY_USER[user.id] || []),
  ];
  return { orgArticles, generalArticles, requests };
}

export async function mockSearchArticles(
  q: string,
  user: PortalUser = MOCK_PORTAL_USERS[0]
): Promise<PortalArticle[]> {
  await delay();
  const visible = MOCK_ALL_ARTICLES.filter((a) => isArticleVisibleToUser(a, user));
  const term = q.trim().toLowerCase();
  if (!term) return visible;
  return visible.filter(
    (a) =>
      a.title.toLowerCase().includes(term) ||
      a.excerpt.toLowerCase().includes(term) ||
      a.bodyText.toLowerCase().includes(term) ||
      a.category.toLowerCase().includes(term)
  );
}

export async function mockGetArticleById(
  id: number,
  user: PortalUser
): Promise<PortalArticle | null> {
  await delay();
  const match = MOCK_ALL_ARTICLES.find((a) => a.id === id);
  if (!match || !isArticleVisibleToUser(match, user)) {
    return null;
  }
  return match;
}

export function mockGetArticleFeedback(
  articleId: number,
  userId = 0
): { helpful: boolean; createdAt: string } | null {
  return MOCK_ARTICLE_FEEDBACK.get(`${userId}:${articleId}`) ?? null;
}

export async function mockSubmitArticleFeedback(
  articleId: number,
  helpful: boolean,
  userId = 0
): Promise<{ ok: boolean; helpful: boolean; createdAt: string }> {
  await delay(200);
  const record = { helpful, createdAt: new Date().toISOString() };
  MOCK_ARTICLE_FEEDBACK.set(`${userId}:${articleId}`, record);
  return { ok: true, ...record };
}

export async function mockGetPortalMe(
  user: PortalUser,
  slug: string
): Promise<{
  user: {
    id: number;
    name: string;
    email: string;
    initials: string;
    orgs: PortalUser['orgs'];
  };
  tenant: {
    id: number;
    slug: string;
    portalTitle: string;
    defaultLanguage: string;
    assistantEnabled: boolean;
    demoMode: boolean;
  };
}> {
  await delay();
  return {
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      initials: user.initials,
      orgs: user.orgs,
    },
    tenant: {
      id: 0,
      slug,
      portalTitle: 'Nusa Support Portal',
      defaultLanguage: 'en',
      assistantEnabled: true,
      demoMode: true,
    },
  };
};

export async function mockGetUserRequests(user: PortalUser): Promise<PortalRequest[]> {
  await delay();
  return [...(EXTRA_REQUESTS[user.id] || []), ...(MOCK_REQUESTS_BY_USER[user.id] || [])];
}

export interface CreateRequestInput {
  summary: string;
  description?: string;
  orgName?: string;
  priority?: 'High' | 'Normal' | 'Low';
}

export async function mockCreateRequest(
  user: PortalUser,
  input: CreateRequestInput | string
): Promise<PortalRequest> {
  await delay();
  const normalized: CreateRequestInput =
    typeof input === 'string' ? { summary: input } : input;
  nextRequestSeq += 1;
  const now = new Date().toISOString();
  const item: PortalRequest = {
    id: nextRequestSeq,
    jsmRequestKey: `SUP-${1050 + nextRequestSeq}`,
    summary: normalized.summary.trim(),
    description: normalized.description?.trim() || undefined,
    orgName: normalized.orgName || user.orgs[0]?.name,
    status: 'Open',
    priority: normalized.priority || 'Normal',
    createdAt: now,
    updatedAt: now,
  };
  EXTRA_REQUESTS[user.id] = [item, ...(EXTRA_REQUESTS[user.id] || [])];
  return item;
}

export async function mockAskAssistant(
  question: string,
  user: PortalUser
): Promise<{
  answer: string;
  citations: PortalArticle[];
  answered?: boolean;
  fallbackMode?: 'search_only';
  quotaRetryAfterSec?: number;
}> {
  await delay(320);

  if (/\bquota\b/i.test(question)) {
    return { answer: '', citations: [], quotaRetryAfterSec: 60 };
  }

  const visible = MOCK_ALL_ARTICLES.filter((a) => isArticleVisibleToUser(a, user));

  if (/\bllm-down\b/i.test(question)) {
    return {
      answer:
        'The AI assistant is temporarily unavailable. These are the most relevant guides we found for your question.',
      citations: visible.slice(0, 3),
      fallbackMode: 'search_only',
    };
  }
  const tokens = question
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((t) => t.length >= 2);

  const scored = visible
    .map((article) => {
      const haystack = `${article.title} ${article.excerpt} ${article.bodyText} ${article.category}`.toLowerCase();
      const score = tokens.reduce((acc, tok) => (haystack.includes(tok) ? acc + 1 : acc), 0);
      return { article, score };
    })
    .filter((entry) => entry.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 3)
    .map((entry) => entry.article);

  const citations = scored.length > 0 ? scored : [];
  const orgNames = user.orgs.map((o) => o.name).join(' & ');

  if (citations.length === 0) {
    return {
      answer: `I checked the documentation permitted for ${orgNames}, but did not find an exact guide matching "${question.trim()}". You can open a support request below so a specialist can assist your team directly.`,
      citations: [],
    };
  }

  const lead = citations[0];
  return {
    answer: `Based on "${lead.title}" (${lead.audienceBadge === 'public' ? 'General guide' : lead.orgName || orgNames}): ${lead.bodyText}`,
    citations,
  };
}
