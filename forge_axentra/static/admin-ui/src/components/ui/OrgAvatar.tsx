export function OrgAvatar({ name, code }: { name: string; code?: string }) {
  const key = (code || name).toLowerCase();
  const initials = name
    .replace(/^PT\s+/i, '')
    .split(/\s+/)
    .map((w) => w[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  let palette = 'bg-[#315CEB]/10 text-[#315CEB] ring-1 ring-[#315CEB]/20';
  if (key.includes('alfa') || key.includes('alpha')) {
    palette = 'bg-[#37C9D0]/20 text-[#0B5563] ring-1 ring-[#37C9D0]/40';
  } else if (key.includes('beta')) {
    palette = 'bg-[#101C36] text-white';
  }

  return (
    <span
      aria-hidden="true"
      className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-[7px] text-xs font-bold tracking-tight ${palette}`}
    >
      {initials || 'OR'}
    </span>
  );
}
