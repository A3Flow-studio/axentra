export type AudienceTone = 'general' | 'alfa' | 'beta' | 'gamma' | 'org';

export function AudienceBadge({
  label,
  tone = 'general',
}: {
  label: string;
  tone?: AudienceTone;
}) {
  const styles: Record<AudienceTone, string> = {
    general: 'border border-[#E2E8F0] bg-[#F8FAFC] text-[#5B6784]',
    alfa: 'bg-[#CCFBF1] text-[#0F766E]',
    beta: 'bg-[#101C36] text-white',
    gamma: 'bg-[#DCEBFE] text-[#1D4ED8]',
    org: 'border border-[#E2E8F0] bg-white text-[#101C36]',
  };

  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-1 text-[11px] font-medium leading-none whitespace-nowrap ${styles[tone]}`}
    >
      {label}
    </span>
  );
}
