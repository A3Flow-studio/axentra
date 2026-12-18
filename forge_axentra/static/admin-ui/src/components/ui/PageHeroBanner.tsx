import type { ReactNode } from 'react';

interface PageHeroBannerProps {
  headingId?: string;
  icon: ReactNode;
  title: string;
  description: ReactNode;
  actions?: ReactNode;
  badges?: ReactNode;
}

export function PageHeroBanner({
  headingId,
  icon,
  title,
  description,
  actions,
  badges,
}: PageHeroBannerProps) {
  return (
    <div className="rounded-[6px] border border-ax-border bg-ax-surface px-4 py-3.5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex min-w-0 items-center gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[4px] bg-ax-accent-subtle text-ax-accent">
            {icon}
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 id={headingId} className="text-lg font-semibold tracking-tight text-ax-text">
                {title}
              </h1>
              {badges}
            </div>
            <p className="mt-0.5 text-xs text-ax-text-subtle">{description}</p>
          </div>
        </div>

        {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
      </div>
    </div>
  );
}
