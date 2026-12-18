import type { ReactNode } from 'react';

interface EmptyStateProps {
  title: string;
  description: string;
  action?: ReactNode;
}

export function EmptyState({ title, description, action }: EmptyStateProps) {
  return (
    <div className="rounded-[6px] border border-ax-border bg-ax-subtle px-5 py-8 text-center">
      <p className="text-sm font-semibold text-ax-text">{title}</p>
      <p className="mx-auto mt-1 max-w-[52ch] text-xs text-ax-text-subtle">{description}</p>
      {action ? <div className="mt-3 flex justify-center">{action}</div> : null}
    </div>
  );
}
