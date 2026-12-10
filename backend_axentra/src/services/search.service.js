import { searchArticles } from './portal.service.js';

/**
 * Full-text search delegated strictly through audienceFilter via portal.service.js (Task I04).
 */
export async function searchPortalArticles({ tenantId, orgIds = [], q = '', limit = 20 } = {}) {
  return searchArticles({ tenantId, orgIds, q, limit });
}
