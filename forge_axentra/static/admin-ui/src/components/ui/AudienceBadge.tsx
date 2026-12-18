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
    neutral: 'bg-[#F1F2F4] text-[#44546F]',
    info: 'bg-[#E9F2FF] text-[#0055CC]',
    success: 'bg-[#DCFFF1] text-[#216E4E]',
    warning: 'bg-[#FFF7D6] text-[#974F0C]',
    danger: 'bg-[#FFECEB] text-[#AE2E24]',
  };

  return (
    <span
      className={`inline-flex items-center rounded-[3px] px-1.5 py-0.5 text-[11px] font-semibold leading-4 whitespace-nowrap ${styles[resolved]}`}
    >
      {label}
    </span>
  );
}
