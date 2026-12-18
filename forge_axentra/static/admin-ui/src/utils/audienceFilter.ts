/**
 * Evaluates whether a client organization can read an article based on synced Confluence labels.
 * - `aud-internal` always denies access (takes precedence over all allow labels).
 * - `aud-all` allows all authenticated client organizations.
 * - `aud-org-<code>` allows only matching organizations.
 */
export function canOrgReadArticle(rawLabels: string[], orgCode: string): boolean {
  const labels = rawLabels.map((l) => l.trim().toLowerCase());
  if (labels.includes('aud-internal')) return false;
  if (labels.includes('aud-all')) return true;
  const normalizedOrg = orgCode.trim().toLowerCase();
  if (!normalizedOrg) return false;
  return labels.includes(`aud-org-${normalizedOrg}`);
}
