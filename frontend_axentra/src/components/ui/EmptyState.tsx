import type { ReactNode } from 'react';

interface EmptyStateProps {
  icon: ReactNode;
  title: string;
  description: string;
  action?: ReactNode;
}

export function EmptyState({ icon, title, description, action }: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center justify-center rounded-[20px] border border-dashed border-[#CBD5E1] bg-white px-6 py-10 text-center">
      <div className="flex h-11 w-11 items-center justify-center rounded-full bg-[#F1F5F9] text-[#5B6784]">
        {icon}
      </div>
      <h3 className="mt-3 text-sm font-semibold text-[#101C36]">{title}</h3>
      <p className="mt-1 max-w-md text-xs leading-relaxed text-[#5B6784]">{description}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}
