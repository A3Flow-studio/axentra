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

const SIMULATED_DELAY_MS = 300;
const EXTRA_REQUESTS: Record<number, PortalRequest[]> = {};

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
  await delay(300);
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
  await delay(300);
  const visible = MOCK_ALL_ARTICLES.filter((a) => isArticleVisibleToUser(a, user));
  const term = q.trim().toLowerCase();
  if (!term) return visible;
  return visible.filter(
    (a) =>
      a.title.toLowerCase().includes(term) ||
      a.excerpt.toLowerCase().includes(term) ||
      a.bodyText.toLowerCase().includes(term)
  );
}

export async function mockGetArticleById(
  id: number,
  user: PortalUser
): Promise<PortalArticle | null> {
  await delay(300);
  const match = MOCK_ALL_ARTICLES.find((a) => a.id === id);
  if (!match || !isArticleVisibleToUser(match, user)) {
    return null;
  }
  return match;
}

export async function mockGetUserRequests(user: PortalUser): Promise<PortalRequest[]> {
  await delay(300);
  return [...(EXTRA_REQUESTS[user.id] || []), ...(MOCK_REQUESTS_BY_USER[user.id] || [])];
}

export async function mockCreateRequest(
  user: PortalUser,
  summary: string
): Promise<PortalRequest> {
  await delay(300);
  const nextId = 200 + Math.floor(Math.random() * 700);
  const item: PortalRequest = {
    id: nextId,
    jsmRequestKey: `SUP-${1050 + nextId}`,
    summary: summary.trim(),
    status: 'Open',
    priority: 'Normal',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
  EXTRA_REQUESTS[user.id] = [item, ...(EXTRA_REQUESTS[user.id] || [])];
  return item;
}
