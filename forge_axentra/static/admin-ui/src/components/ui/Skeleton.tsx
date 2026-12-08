export function SkeletonList({ rows = 4 }: { rows?: number }) {
  return (
    <div role="status" aria-label="Loading content" className="space-y-3">
      {Array.from({ length: rows }).map((_, idx) => (
        <div
          key={idx}
          className="flex items-center justify-between gap-4 rounded-[8px] border border-[#DCE3EF] bg-white p-5"
        >
          <div className="min-w-0 flex-1 space-y-2">
            <div className="h-4 w-2/5 animate-pulse rounded bg-[#DCE3EF]/70" />
            <div className="h-3 w-1/4 animate-pulse rounded bg-[#F4F7FB]" />
          </div>
          <div className="h-6 w-20 animate-pulse rounded-[3px] bg-[#DCE3EF]/60" />
        </div>
      ))}
    </div>
  );
}
