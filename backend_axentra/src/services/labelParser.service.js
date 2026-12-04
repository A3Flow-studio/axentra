/**
 * Parses Confluence labels into normalized Axentra audience rules (Task B07).
 * - aud-internal overrides everything (never visible)
 * - aud-all makes article visible to all client orgs
 * - aud-org-<CODE> makes article visible to org matching <CODE>
 * - No matching labels -> empty array (default deny)
 */
export function parseAudienceLabels(labels = []) {
  const normalized = labels.map((l) => String(l).trim().toLowerCase()).filter(Boolean);

  if (normalized.includes('aud-internal')) {
    return [{ audienceType: 'internal', orgCode: null }];
  }

  const audiences = [];
  if (normalized.includes('aud-all')) {
    audiences.push({ audienceType: 'all', orgCode: null });
  }

  const seenCodes = new Set();
  for (const label of normalized) {
    if (label.startsWith('aud-org-')) {
      const code = label.slice('aud-org-'.length).trim();
      if (code && !seenCodes.has(code)) {
        seenCodes.add(code);
        audiences.push({ audienceType: 'org', orgCode: code });
      }
    }
  }

  return audiences;
}
