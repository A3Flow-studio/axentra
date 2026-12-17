import type { ButtonHTMLAttributes, ReactNode } from 'react';

interface ChipProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  active?: boolean;
  children: ReactNode;
}

export function Chip({ active = false, children, className = '', ...props }: ChipProps) {
  return (
    <button
      type="button"
      aria-pressed={active}
      className={`ax-pressable inline-flex min-h-9 items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-medium disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#315CEB] ${
        active
          ? 'bg-[#101C36] text-white'
          : 'border border-[#E2E8F0] bg-white text-[#5B6784] hover:border-[#CBD5E1] hover:text-[#101C36]'
      } ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}
