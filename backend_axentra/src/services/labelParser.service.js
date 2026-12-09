/**
 * Analyzes Confluence labels into normalized Axentra audience rules and detects
 * unknown/malformed `aud-*` labels for warning logs (Task B07).
 * - aud-internal overrides everything (never visible)
 * - aud-all makes article visible to all client orgs
 * - aud-org-<CODE> makes article visible to org matching <CODE>
 * - No matching labels -> empty rules array (default deny)
 */
export function analyzeAudienceLabels(labels = []) {
  const normalized = labels.map((l) => String(l).trim().toLowerCase()).filter(Boolean);

  const unknownLabels = [];
  const seenUnknown = new Set();
  const seenCodes = new Set();
  const orgRules = [];

  for (const label of normalized) {
    if (label === 'aud-internal' || label === 'aud-all') {
      continue;
    }

    if (label.startsWith('aud-org-')) {
      const code = label.slice('aud-org-'.length).trim();
      if (code) {
        if (!seenCodes.has(code)) {
          seenCodes.add(code);
          orgRules.push({ audienceType: 'org', orgCode: code });
        }
      } else if (!seenUnknown.has(label)) {
        seenUnknown.add(label);
        unknownLabels.push(label);
      }
      continue;
    }

    if (label.startsWith('aud-') && !seenUnknown.has(label)) {
      seenUnknown.add(label);
      unknownLabels.push(label);
    }
  }

  if (normalized.includes('aud-internal')) {
    return {
      rules: [{ audienceType: 'internal', orgCode: null }],
      unknownLabels,
    };
  }

  const rules = [];
  if (normalized.includes('aud-all')) {
    rules.push({ audienceType: 'all', orgCode: null });
  }
  rules.push(...orgRules);

  return { rules, unknownLabels };
}

/**
 * Parses Confluence labels into normalized Axentra audience rules (Task B07).
 */
export function parseAudienceLabels(labels = []) {
  return analyzeAudienceLabels(labels).rules;
}
