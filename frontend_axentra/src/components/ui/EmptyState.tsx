import type { ReactNode } from 'react';

interface EmptyStateProps {
  icon: ReactNode;
  title: string;
  description: string;
  action?: ReactNode;
  headingAs?: 'h1' | 'h2' | 'h3';
  tone?: 'light' | 'dark';
}

export function EmptyState({
  icon,
  title,
  description,
  action,
  headingAs = 'h2',
  tone = 'light',
}: EmptyStateProps) {
  const Heading = headingAs;
  const isDark = tone === 'dark';

  return (
    <div
      className={`flex flex-col items-center justify-center rounded-2xl border border-dashed px-6 py-10 text-center ${
        isDark
          ? 'border-[#283C63] bg-[#162544] text-white'
          : 'border-[#CBD5E1] bg-white text-[#101C36]'
      }`}
    >
      <div
        className={`flex h-11 w-11 items-center justify-center rounded-full ${
          isDark ? 'bg-[#1B2B4B] text-[#CBD5E1]' : 'bg-[#F1F5F9] text-[#5B6784]'
        }`}
      >
        {icon}
      </div>
      <Heading
        className={`mt-3 text-base font-semibold ${isDark ? 'text-white' : 'text-[#101C36]'}`}
      >
        {title}
      </Heading>
      <p
        className={`mt-1 max-w-md text-xs leading-relaxed ${
          isDark ? 'text-[#CBD5E1]' : 'text-[#5B6784]'
        }`}
      >
        {description}
      </p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}
