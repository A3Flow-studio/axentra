import type { ReactNode } from 'react';

interface EmptyStateProps {
  title: string;
  description: string;
  action?: ReactNode;
}

export function EmptyState({ title, description, action }: EmptyStateProps) {
  return (
    <div className="rounded-[8px] border border-[#DCE3EF] bg-white px-6 py-10 text-center">
      <p className="text-base font-semibold text-[#101C36]">{title}</p>
      <p className="mx-auto mt-1.5 max-w-[52ch] text-sm text-[#5B6784]">{description}</p>
      {action ? <div className="mt-4 flex justify-center">{action}</div> : null}
    </div>
  );
}
