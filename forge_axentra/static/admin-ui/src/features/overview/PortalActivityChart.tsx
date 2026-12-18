import { useEffect, useMemo, useState } from 'react';
import type { DailyActivityPoint, DashboardStats } from '../../types/admin';
import { formatDayMonthUtc, formatWeekdayUtc } from '../../utils/formatDate';

type ChartFilter = 'all' | 'ai' | 'jsm';

interface PortalActivityChartProps {
  stats: DashboardStats;
}

function deriveDailySeries(stats: DashboardStats): DailyActivityPoint[] {
  if (!stats.dailyActivity || stats.dailyActivity.length === 0) {
    return [];
  }
  return stats.dailyActivity.map((point) => ({
    ...point,
    day: formatWeekdayUtc(point.date) || point.day,
  }));
}

function pickDefaultIndex(series: DailyActivityPoint[]): number {
  if (series.length === 0) return 0;
  let maxIdx = 0;
  for (let i = 1; i < series.length; i += 1) {
    if (series[i].questions > series[maxIdx].questions) {
      maxIdx = i;
    }
  }
  return maxIdx;
}

export function PortalActivityChart({ stats }: PortalActivityChartProps) {
  const [filter, setFilter] = useState<ChartFilter>('all');
  const series = useMemo(() => deriveDailySeries(stats), [stats]);
  const [selectedIndex, setSelectedIndex] = useState<number>(() => pickDefaultIndex(series));
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);

  useEffect(() => {
    setSelectedIndex(pickDefaultIndex(series));
    setHoveredIndex(null);
  }, [series]);

  const pinnedSafeIndex = Math.min(selectedIndex, Math.max(0, series.length - 1));
  const activeIndex = hoveredIndex ?? pinnedSafeIndex;
  const safeIndex = Math.min(activeIndex, Math.max(0, series.length - 1));
  const selected = series[safeIndex];
  const pinnedSelected = series[pinnedSafeIndex];

  const niceMax = useMemo(() => {
    const values = series.map((d) => {
      if (filter === 'ai') return d.answeredByAi;
      if (filter === 'jsm') return d.jsmRequests;
      return Math.max(d.questions, d.answeredByAi + d.jsmRequests);
    });
    const rawMax = Math.max(1, ...values);
    const step = rawMax >= 10 ? 10 : 5;
    return Math.max(10, Math.ceil(rawMax / step) * step);
  }, [series, filter]);

  const yTicks = useMemo(
    () => [
      niceMax,
      Math.round((niceMax * 2) / 3),
      Math.round(niceMax / 3),
      0,
    ],
    [niceMax]
  );

  const selectedDeflection =
    selected && selected.questions > 0
      ? Math.round((selected.answeredByAi / selected.questions) * 100)
      : 0;

  return (
    <div className="flex h-full flex-col justify-between rounded-xl border border-ax-border bg-ax-surface p-5 shadow-ax-card">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold text-ax-text">Portal activity</h2>
          <p className="mt-0.5 text-xs text-ax-text-subtle">
            Questions resolved by AI vs. escalated to JSM · last 7 days (UTC)
          </p>
        </div>

        <div
          role="group"
          aria-label="Filter portal activity series"
          className="inline-flex rounded-lg border border-ax-border bg-ax-subtle p-0.5"
        >
          {(
            [
              { key: 'all', label: 'All' },
              { key: 'ai', label: 'AI answered' },
              { key: 'jsm', label: 'JSM tickets' },
            ] as const
          ).map((opt) => {
            const active = filter === opt.key;
            return (
              <button
                key={opt.key}
                type="button"
                aria-pressed={active}
                onClick={() => setFilter(opt.key)}
                className={`min-h-7 cursor-pointer rounded-md px-3 py-1 text-xs font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ax-accent ${
                  active
                    ? 'bg-ax-surface text-ax-text shadow-[var(--ax-shadow-control)]'
                    : 'text-ax-text-subtle hover:text-ax-text'
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      </div>

      {series.length === 0 ? (
        <div className="mt-5 rounded-xl border border-ax-border bg-ax-subtle px-4 py-10 text-center text-xs text-ax-text-subtlest">
          No daily activity recorded yet for the last 7 days
        </div>
      ) : (
        <div className="mt-4">
          {pinnedSelected && (
            <span className="sr-only" role="status" aria-live="polite">
              {`${pinnedSelected.day} ${formatDayMonthUtc(pinnedSelected.date)}: ${pinnedSelected.questions} questions, ${pinnedSelected.answeredByAi} AI resolved, ${pinnedSelected.jsmRequests} JSM tickets.`}
            </span>
          )}

          {/* Inline Readout Strip */}
          {selected && (
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs">
              <span className="font-medium text-ax-text-subtle">
                {selected.day} {formatDayMonthUtc(selected.date)}
              </span>
              <span className="inline-flex items-center gap-1.5 tabular-nums text-ax-text-subtle">
                <span className="h-2 w-2 rounded-full bg-ax-chart-unresolved" aria-hidden="true" />
                Questions <strong className="font-semibold text-ax-text">{selected.questions}</strong>
              </span>
              <span className="inline-flex items-center gap-1.5 tabular-nums text-ax-text-subtle">
                <span className="h-2 w-2 rounded-full bg-ax-accent" aria-hidden="true" />
                AI resolved{' '}
                <strong className="font-semibold text-ax-accent">
                  {selected.answeredByAi} ({selectedDeflection}%)
                </strong>
              </span>
              <span className="inline-flex items-center gap-1.5 tabular-nums text-ax-text-subtle">
                <span className="h-2 w-2 rounded-full bg-ax-chart-jsm" aria-hidden="true" />
                JSM tickets{' '}
                <strong className="font-semibold text-ax-chart-warning">
                  {selected.jsmRequests}
                </strong>
              </span>
            </div>
          )}

          {/* 7-Day Single Stacked Column Chart */}
          <div className="relative mt-4 flex gap-3">
            <div
              aria-hidden="true"
              className="flex w-7 shrink-0 flex-col justify-between pb-7 pt-5 text-right text-[11px] tabular-nums text-ax-text-subtlest"
            >
              {yTicks.map((tick) => (
                <span key={tick}>{tick}</span>
              ))}
            </div>

            <div className="relative min-w-0 flex-1 overflow-x-auto">
              <div className="relative min-w-[360px]">
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-0 bottom-7 top-5 flex flex-col justify-between"
                >
                  {yTicks.map((line) => (
                    <div key={line} className="w-full border-b border-ax-border/60" />
                  ))}
                </div>

                <div
                  className="relative grid grid-cols-7 gap-1.5"
                  onMouseLeave={() => setHoveredIndex(null)}
                >
                  {series.map((point, index) => {
                    const isPinned = index === pinnedSafeIndex;
                    const isActive = index === safeIndex;

                    const aiVal = point.answeredByAi;
                    const jsmVal = point.jsmRequests;
                    const otherVal = Math.max(0, point.questions - aiVal - jsmVal);

                    const displayTotal =
                      filter === 'ai' ? aiVal : filter === 'jsm' ? jsmVal : point.questions;

                    const showAi = (filter === 'all' || filter === 'ai') && aiVal > 0;
                    const showJsm = (filter === 'all' || filter === 'jsm') && jsmVal > 0;
                    const showOther = filter === 'all' && otherVal > 0;

                    const aiPct = showAi ? Math.max(4, Math.min(100, (aiVal / niceMax) * 100)) : 0;
                    const jsmPct = showJsm ? Math.max(4, Math.min(100, (jsmVal / niceMax) * 100)) : 0;
                    const otherPct = showOther
                      ? Math.max(3, Math.min(100 - aiPct - jsmPct, (otherVal / niceMax) * 100))
                      : 0;

                    const totalStackedPct = Math.min(100, aiPct + jsmPct + otherPct);

                    return (
                      <button
                        key={point.date || index}
                        type="button"
                        onMouseEnter={() => setHoveredIndex(index)}
                        onClick={() => setSelectedIndex(index)}
                        aria-pressed={isPinned}
                        aria-label={`${point.day} (${formatDayMonthUtc(point.date)} UTC): ${point.questions} questions, ${point.answeredByAi} AI answered, ${point.jsmRequests} JSM requests`}
                        className={`group flex cursor-pointer flex-col items-center rounded-xl px-1 pb-1.5 pt-2 transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ax-accent ${
                          isActive ? 'bg-ax-accent-subtle' : 'hover:bg-ax-subtle'
                        }`}
                      >
                        <div className="flex h-44 w-full flex-col items-center justify-end px-1">
                          {displayTotal > 0 && (
                            <span
                              className={`mb-1 text-[11px] tabular-nums ${
                                isActive
                                  ? 'font-semibold text-ax-text'
                                  : 'font-medium text-ax-text-subtle'
                              }`}
                            >
                              {displayTotal}
                            </span>
                          )}
                          <div
                            className="flex w-full max-w-[44px] flex-col justify-end gap-[2px] transition-[height] duration-200 ease-[var(--ax-ease)]"
                            style={{ height: `${totalStackedPct}%` }}
                          >
                            {showOther && (
                              <div
                                className="w-full rounded-t-[6px] bg-ax-chart-unresolved"
                                style={{
                                  flexGrow: otherVal,
                                  borderBottomLeftRadius: !showJsm && !showAi ? '4px' : undefined,
                                  borderBottomRightRadius: !showJsm && !showAi ? '4px' : undefined,
                                }}
                              />
                            )}
                            {showJsm && (
                              <div
                                className={`w-full bg-ax-chart-jsm ${
                                  !showOther ? 'rounded-t-[6px]' : ''
                                } ${!showAi ? 'rounded-b-[4px]' : 'rounded-b-[2px]'}`}
                                style={{ flexGrow: jsmVal }}
                              />
                            )}
                            {showAi && (
                              <div
                                className={`w-full rounded-b-[4px] transition-colors ${
                                  !showOther && !showJsm ? 'rounded-t-[6px]' : 'rounded-t-[2px]'
                                } ${isActive ? 'bg-ax-accent-hover' : 'bg-ax-accent'}`}
                                style={{ flexGrow: aiVal }}
                              />
                            )}
                          </div>
                        </div>

                        <span
                          className={`mt-2 text-[11px] ${
                            isActive
                              ? 'font-semibold text-ax-accent'
                              : 'font-medium text-ax-text-subtlest group-hover:text-ax-text'
                          }`}
                        >
                          {point.day}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
