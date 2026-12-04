import { searchVisibleArticles } from './audienceFilter.service.js';

/**
 * Full-text search delegated strictly through audienceFilter.service.js (Task I04).
 */
export async function searchPortalArticles({ tenantId, orgIds, q }) {
  if (!q || !q.trim()) return [];
  return searchVisibleArticles({ tenantId, orgIds, searchQuery: q.trim() });
}
