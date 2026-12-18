export function SkeletonList({ rows = 4 }: { rows?: number }) {
  return (
    <div role="status" aria-label="Loading" className="divide-y divide-ax-border border-y border-ax-border">
      {Array.from({ length: rows }).map((_, idx) => (
        <div key={idx} className="flex items-center justify-between gap-4 py-3">
          <div className="min-w-0 flex-1 space-y-2">
            <div className="h-3.5 w-2/5 animate-pulse rounded-[4px] bg-ax-neutral-bg" />
            <div className="h-3 w-1/4 animate-pulse rounded-[4px] bg-ax-subtle" />
          </div>
          <div className="h-5 w-16 animate-pulse rounded-[4px] bg-ax-neutral-bg" />
        </div>
      ))}
    </div>
  );
}
