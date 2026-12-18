import type { MouseEvent } from 'react';

/**
 * Returns a normalized HTTPS URL string or undefined if empty/invalid/non-HTTPS.
 */
export function safeExternalUrl(raw: string | null | undefined): string | undefined {
  if (typeof raw !== 'string') return undefined;
  const trimmed = raw.trim();
  if (!trimmed) return undefined;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' ? parsed.href : undefined;
  } catch {
    return undefined;
  }
}

export function stripTrailingSlashes(value: string): string {
  let end = value.length;
  while (end > 0 && value.charCodeAt(end - 1) === 47) {
    end -= 1;
  }
  return value.slice(0, end);
}

function openViaBridge(safe: string): void {
  void import('@forge/bridge')
    .then(({ router }) => router.open(safe))
    .catch(() => {
      window.open(safe, '_blank', 'noopener,noreferrer');
    });
}

/**
 * Opens an external HTTPS URL via Forge bridge router when running inside a Confluence iframe,
 * falling back to standard anchor/window behavior outside the iframe.
 */
export function openExternalUrl(event: MouseEvent<HTMLAnchorElement>, rawUrl: string): void {
  const safe = safeExternalUrl(rawUrl);
  if (!safe) {
    event.preventDefault();
    return;
  }
  try {
    if (typeof window !== 'undefined' && window.self !== window.top) {
      event.preventDefault();
      openViaBridge(safe);
    }
  } catch {
    // Cross-origin frame access throws SecurityError when inside an iframe; attempt bridge open.
    event.preventDefault();
    openViaBridge(safe);
  }
}
