export type LozengeTone = 'neutral' | 'info' | 'success' | 'warning' | 'danger';

export function resolveLabelTone(label: string): LozengeTone {
  const lower = label.toLowerCase();
  if (lower === 'aud-all' || lower === 'all clients' || lower === 'general' || lower === 'public') return 'success';
  if (lower === 'aud-internal' || lower === 'internal') return 'neutral';
  if (lower.startsWith('aud-org-') || lower.includes('only')) return 'info';
  return 'neutral';
}

export function formatAudienceDisplay(label: string): string {
  const lower = label.toLowerCase();
  if (lower === 'aud-all') return 'All clients';
  if (lower === 'aud-internal') return 'Internal only';
  if (lower.startsWith('aud-org-')) {
    return lower;
  }
  return label;
}

export function AudienceBadge({
  label,
  tone,
}: {
  label: string;
  tone?: LozengeTone;
}) {
  const resolved = tone ?? resolveLabelTone(label);
  const styles: Record<LozengeTone, string> = {
    neutral: 'bg-ax-neutral-bg text-ax-text-subtle',
    info: 'bg-ax-accent-subtle text-ax-info-text',
    success: 'bg-ax-success-bg text-ax-success-text',
    warning: 'bg-ax-warning-bg text-ax-warning-text',
    danger: 'bg-ax-danger-bg text-ax-danger-text',
  };

  return (
    <span
      className={`inline-flex items-center rounded-[4px] px-1.5 py-0.5 text-[11px] font-semibold leading-4 whitespace-nowrap ${styles[resolved]}`}
    >
      {label}
    </span>
  );
}
