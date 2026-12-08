export type AudienceTone = 'general' | 'alfa' | 'beta' | 'org' | 'internal' | 'unlabeled' | 'error';

export function resolveOrgTone(label: string): AudienceTone {
  const lower = label.toLowerCase();
  if (lower === 'aud-all' || lower === 'general' || lower === 'public') return 'general';
  if (lower === 'aud-internal' || lower === 'internal') return 'internal';
  if (lower.includes('alfa') || lower.includes('alpha')) return 'alfa';
  if (lower.includes('beta')) return 'beta';
  return 'org';
}

export function formatAudienceDisplay(label: string): string {
  const lower = label.toLowerCase();
  if (lower === 'aud-all') return 'General';
  if (lower === 'aud-internal') return 'Internal only';
  if (lower.startsWith('aud-org-')) {
    const code = lower.slice('aud-org-'.length);
    return `${code.charAt(0).toUpperCase()}${code.slice(1)} only`;
  }
  return label;
}

export function AudienceBadge({
  label,
  tone,
}: {
  label: string;
  tone?: AudienceTone;
}) {
  const resolved = tone ?? resolveOrgTone(label);
  const styles: Record<AudienceTone, string> = {
    general: 'bg-[#F4F7FB] text-[#5B6784]',
    alfa: 'bg-[#37C9D0] text-[#101C36]',
    beta: 'bg-[#101C36] text-white',
    org: 'border border-[#DCE3EF] bg-white text-[#101C36]',
    internal: 'bg-[#101C36]/10 text-[#101C36]',
    unlabeled: 'border border-amber-300 bg-amber-50 text-amber-900',
    error: 'border border-red-200 bg-red-50 text-red-700',
  };

  return (
    <span
      className={`inline-flex items-center rounded-[3px] px-2.5 py-1 text-xs font-medium leading-tight whitespace-nowrap ${styles[resolved]}`}
    >
      {label}
    </span>
  );
}
