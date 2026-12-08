export type AudienceTone = 'general' | 'alfa' | 'beta' | 'org';

export function AudienceBadge({
  label,
  tone = 'general',
}: {
  label: string;
  tone?: AudienceTone;
}) {
  const styles: Record<AudienceTone, string> = {
    general: 'bg-[#F4F7FB] text-[#5B6784]',
    alfa: 'bg-[#37C9D0] text-[#101C36]',
    beta: 'bg-[#101C36] text-white',
    org: 'border border-[#DCE3EF] bg-white text-[#101C36]',
  };

  return (
    <span
      className={`inline-flex items-center rounded-[3px] px-2.5 py-1 text-xs font-medium leading-tight whitespace-nowrap ${styles[tone]}`}
    >
      {label}
    </span>
  );
}
