import { ApiError, apiFetch } from '../services/apiClient';
import type { PortalArticle, PortalUser } from '../types/portal';

export interface ArticleFeedbackState {
  helpful: boolean;
  createdAt?: string;
}

export interface ArticleDetailResponse {
  article: PortalArticle;
  feedback: ArticleFeedbackState | null;
}

function tokenizeTitle(title: string): Set<string> {
  return new Set(
    title
      .toLowerCase()
      .split(/[^a-z0-9]+/)
      .filter((tok) => tok.length >= 3)
  );
}

/**
 * D09 / FE-04 article data access behind stable functions.
 * Preserves saved feedback, treats 404/403 as null, and ranks related guides without broken FTS queries.
 */
export async function getArticleById(
  slug: string,
  articleId: number,
  user: PortalUser,
  opts?: { signal?: AbortSignal }
): Promise<ArticleDetailResponse | null> {
  if (!Number.isSafeInteger(articleId) || articleId <= 0) {
    return null;
  }

  if (import.meta.env.VITE_USE_MOCK === 'true') {
    void opts?.signal;
    const { mockGetArticleById, mockGetArticleFeedback } = await import('../mocks/handlers');
    const art = await mockGetArticleById(articleId, user);
    if (!art) return null;
    return {
      article: art,
      feedback: mockGetArticleFeedback(articleId, user.id),
    };
  }

  try {
    const res = await apiFetch<
      { article: PortalArticle; feedback?: ArticleFeedbackState | null } | PortalArticle
    >(
      `/portal/${encodeURIComponent(slug)}/articles/${encodeURIComponent(String(articleId))}`,
      { signal: opts?.signal }
    );
    if ('article' in res) {
      return {
        article: res.article,
        feedback: res.feedback ?? null,
      };
    }
    return { article: res, feedback: null };
  } catch (err) {
    if (err instanceof ApiError && (err.status === 404 || err.status === 403)) {
      return null;
    }
    throw err;
  }
}

export async function getRelatedArticles(
  slug: string,
  currentArticle: Pick<PortalArticle, 'id' | 'title' | 'category' | 'audienceBadge' | 'orgCodes'>,
  user: PortalUser,
  opts?: { signal?: AbortSignal }
): Promise<PortalArticle[]> {
  const rows =
    import.meta.env.VITE_USE_MOCK === 'true'
      ? await (await import('../mocks/handlers')).mockSearchArticles('', user)
      : (
          await apiFetch<{ articles?: PortalArticle[] }>(
            `/portal/${encodeURIComponent(slug)}/search?limit=12`,
            { signal: opts?.signal }
          )
        ).articles ?? [];

  const titleTokens = tokenizeTitle(currentArticle.title);
  const currentOrgCodes = new Set(currentArticle.orgCodes.map((c) => c.toLowerCase()));

  return rows
    .filter((row) => row.id !== currentArticle.id)
    .map((row, index) => {
      let score = 0;
      if (
        row.category &&
        row.category !== 'Knowledge Base' &&
        row.category === currentArticle.category
      ) {
        score += 3;
      }
      if (row.audienceBadge === currentArticle.audienceBadge) {
        if (currentArticle.audienceBadge === 'public') {
          score += 2;
        } else if (row.orgCodes.some((c) => currentOrgCodes.has(c.toLowerCase()))) {
          score += 2;
        }
      }
      for (const tok of tokenizeTitle(row.title)) {
        if (titleTokens.has(tok)) score += 1;
      }
      return { row, score, index };
    })
    .sort((a, b) => b.score - a.score || a.index - b.index)
    .slice(0, 3)
    .map((entry) => entry.row);
}

export async function submitArticleFeedback(
  slug: string,
  articleId: number,
  helpful: boolean,
  userId = 0
): Promise<{ ok: boolean; helpful: boolean; createdAt?: string }> {
  if (import.meta.env.VITE_USE_MOCK === 'true') {
    const { mockSubmitArticleFeedback } = await import('../mocks/handlers');
    return mockSubmitArticleFeedback(articleId, helpful, userId);
  }
  const res = await apiFetch<{
    ok?: boolean;
    helpful?: boolean;
    createdAt?: string;
  }>(
    `/portal/${encodeURIComponent(slug)}/articles/${encodeURIComponent(String(articleId))}/feedback`,
    {
      method: 'POST',
      body: JSON.stringify({ helpful }),
    }
  );
  return {
    ok: res?.ok !== false,
    helpful: typeof res?.helpful === 'boolean' ? res.helpful : helpful,
    createdAt: res?.createdAt,
  };
}
