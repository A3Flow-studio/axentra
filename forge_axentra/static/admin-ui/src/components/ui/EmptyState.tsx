import type { ReactNode } from 'react';

interface EmptyStateProps {
  title: string;
  description: string;
  action?: ReactNode;
}

export function EmptyState({ title, description, action }: EmptyStateProps) {
  return (
    <div className="rounded-[3px] border border-[#DFE1E6] bg-[#F7F8F9] px-5 py-8 text-center">
      <p className="text-sm font-semibold text-[#172B4D]">{title}</p>
      <p className="mx-auto mt-1 max-w-[52ch] text-xs text-[#44546F]">{description}</p>
      {action ? <div className="mt-3 flex justify-center">{action}</div> : null}
    </div>
  );
}
