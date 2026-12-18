import { useEffect, useMemo, useState } from 'react';
import { IconTrendingUp } from '../../components/ui/Icons';
import type { DailyActivityPoint, DashboardStats } from '../../types/admin';

type ChartFilter = 'all' | 'ai' | 'jsm';

interface PortalActivityChartProps {
  stats: DashboardStats;
}

/** Derive the weekday label from an ISO date so day/date pairs can never drift. */
function weekdayFromDate(date: string): string {
  const parsed = new Date(`${date}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime())) return '';
  return parsed.toLocaleDateString('en-US', { weekday: 'short', timeZone: 'UTC' });
}

function formatShortDate(date: string): string {
  const parsed = new Date(`${date}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime())) return date;
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  }).format(parsed);
}

function deriveDailySeries(stats: DashboardStats): DailyActivityPoint[] {
  if (!stats.dailyActivity || stats.dailyActivity.length === 0) {
    return [];
  }
  return stats.dailyActivity.map((point) => ({
    ...point,
    day: weekdayFromDate(point.date) || point.day,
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

  const activeIndex = hoveredIndex ?? selectedIndex;
  const safeIndex = Math.min(activeIndex, Math.max(0, series.length - 1));
  const selected = series[safeIndex];

  const maxValue = useMemo(() => {
    const values = series.map((d) => {
      if (filter === 'ai') return d.answeredByAi;
      if (filter === 'jsm') return d.jsmRequests;
      return Math.max(d.questions, d.jsmRequests);
    });
    return Math.max(1, ...values);
  }, [series, filter]);

  const yTicks = useMemo(
    () => [
      maxValue,
      Math.round(maxValue * 0.67),
      Math.round(maxValue * 0.33),
      0,
    ],
    [maxValue]
  );

  const selectedDeflection =
    selected && selected.questions > 0
      ? Math.round((selected.answeredByAi / selected.questions) * 100)
      : 0;

  return (
    <div className="ax-enter rounded-[8px] border border-[#DFE1E6] bg-white p-4 shadow-[0_1px_2px_rgba(9,30,66,0.04)] sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <span className="flex h-7 w-7 items-center justify-center rounded-[6px] bg-[#E9F2FF] text-[#0C66E4]">
              <IconTrendingUp size={15} />
            </span>
            <h2 className="text-sm font-semibold text-[#172B4D]">
              Portal activity &amp; AI deflection
            </h2>
          </div>
          <p className="mt-1 text-xs text-[#44546F]">
            7-day breakdown of client questions resolved from Confluence vs. escalated to JSM.
          </p>
        </div>

        <div
          role="group"
          aria-label="Filter portal activity series"
          className="inline-flex rounded-[6px] border border-[#DFE1E6] bg-[#F7F8F9] p-0.5"
        >
          {(
            [
              { key: 'all', label: 'All' },
              { key: 'ai', label: 'AI Answered' },
              { key: 'jsm', label: 'JSM Tickets' },
            ] as const
          ).map((opt) => {
            const active = filter === opt.key;
            return (
              <button
                key={opt.key}
                type="button"
                aria-pressed={active}
                onClick={() => setFilter(opt.key)}
                className={`rounded-[4px] px-2.5 py-1 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0C66E4] ${
                  active
                    ? 'bg-white text-[#172B4D] shadow-[0_1px_2px_rgba(9,30,66,0.08)]'
                    : 'text-[#44546F] hover:text-[#172B4D]'
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      </div>

      {series.length === 0 ? (
        <div className="mt-4 rounded-[6px] border border-[#DFE1E6] bg-[#F7F8F9] px-4 py-8 text-center text-xs text-[#626F86]">
          No daily activity recorded yet for the last 7 days.
        </div>
      ) : (
        <>
          {/* Selected Day Readout Strip */}
          {selected && (
            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-[6px] border border-[#DFE1E6] bg-[#F7F8F9] px-3 py-2 text-xs">
              <div className="flex items-center gap-2">
                <span className="font-semibold text-[#172B4D]">{selected.day}</span>
                <span className="text-[#626F86]">({formatShortDate(selected.date)})</span>
              </div>
              <div className="flex flex-wrap items-center gap-4 tabular-nums">
                <span className="text-[#44546F]">
                  Questions: <strong className="text-[#172B4D]">{selected.questions}</strong>
                </span>
                <span className="text-[#44546F]">
                  AI resolved:{' '}
                  <strong className="text-[#0C66E4]">
                    {selected.answeredByAi} ({selectedDeflection}%)
                  </strong>
                </span>
                <span className="text-[#44546F]">
                  JSM tickets: <strong className="text-[#974F0C]">{selected.jsmRequests}</strong>
                </span>
              </div>
            </div>
          )}

          {/* Interactive 7-Day Column Chart */}
          <div className="relative mt-4 flex gap-2">
            <div
              aria-hidden="true"
              className="flex w-7 shrink-0 flex-col justify-between pb-7 pt-2 text-right text-[10px] tabular-nums text-[#626F86]"
            >
              {yTicks.map((tick, idx) => (
                <span key={`${idx}-${tick}`}>{tick}</span>
              ))}
            </div>

            <div className="relative min-w-0 flex-1">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 bottom-7 top-0 flex flex-col justify-between"
              >
                {[0, 1, 2, 3].map((line) => (
                  <div key={line} className="w-full border-b border-dashed border-[#EBECF0]" />
                ))}
              </div>

              <div
                className="relative grid grid-cols-7 gap-2 pt-2"
                onMouseLeave={() => setHoveredIndex(null)}
              >
                {series.map((point, index) => {
                  const isPinned = index === Math.min(selectedIndex, series.length - 1);
                  const isActive = index === safeIndex;
                  const rawAiPct = Math.round((point.answeredByAi / maxValue) * 100);
                  const aiPct =
                    point.answeredByAi > 0 ? Math.min(100, Math.max(rawAiPct, 2)) : 0;
                  const otherQuestions = Math.max(0, point.questions - point.answeredByAi);
                  const totalHeightPct = Math.min(
                    100,
                    Math.round((point.questions / maxValue) * 100)
                  );
                  const rawRemPct = Math.max(0, totalHeightPct - aiPct);
                  const remPct =
                    otherQuestions > 0
                      ? Math.min(100 - aiPct, Math.max(rawRemPct, 2))
                      : 0;
                  const rawJsmPct = Math.round((point.jsmRequests / maxValue) * 100);
                  const jsmPct =
                    point.jsmRequests > 0 ? Math.min(100, Math.max(rawJsmPct, 2)) : 0;

                  return (
                    <button
                      key={point.date || index}
                      type="button"
                      onMouseEnter={() => setHoveredIndex(index)}
                      onFocus={() => setSelectedIndex(index)}
                      onClick={() => setSelectedIndex(index)}
                      aria-pressed={isPinned}
                      aria-label={`${point.day} (${formatShortDate(point.date)}): ${point.questions} questions, ${point.answeredByAi} AI answered, ${point.jsmRequests} JSM requests`}
                      className={`group flex flex-col items-center rounded-[6px] px-1 pb-1.5 pt-1 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0C66E4] ${
                        isActive ? 'bg-[#F0F6FF]' : 'hover:bg-[#F7F8F9]'
                      }`}
                    >
                      <div className="flex h-36 w-full items-end justify-center gap-1 px-1">
                        {(filter === 'all' || filter === 'ai') && (
                          <div
                            className="flex h-full w-full max-w-[20px] flex-col justify-end"
                            title={`${point.answeredByAi} AI resolved / ${point.questions} total`}
                          >
                            {filter === 'all' && remPct > 0 && (
                              <div
                                className="w-full rounded-t-[4px] bg-[#CCE0FF] transition-all duration-300"
                                style={{ height: `${remPct}%` }}
                              />
                            )}
                            {aiPct > 0 && (
                              <div
                                className={`w-full transition-all duration-300 ${
                                  filter === 'ai' || remPct === 0 ? 'rounded-t-[4px]' : ''
                                } rounded-b-[2px] ${isActive ? 'bg-[#0055CC]' : 'bg-[#0C66E4]'}`}
                                style={{ height: `${aiPct}%` }}
                              />
                            )}
                          </div>
                        )}

                        {(filter === 'all' || filter === 'jsm') && (
                          <div
                            className="flex h-full w-full max-w-[12px] flex-col justify-end"
                            title={`${point.jsmRequests} JSM tickets`}
                          >
                            {jsmPct > 0 && (
                              <div
                                className="w-full rounded-[3px] bg-[#F59E0B] transition-all duration-300"
                                style={{ height: `${jsmPct}%` }}
                              />
                            )}
                          </div>
                        )}
                      </div>

                      <span
                        className={`mt-2 text-[11px] font-medium ${
                          isActive
                            ? 'text-[#0C66E4]'
                            : 'text-[#626F86] group-hover:text-[#172B4D]'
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
        </>
      )}

      {/* Legend */}
      <div className="mt-3 flex flex-wrap items-center gap-4 border-t border-[#EBECF0] pt-3 text-xs text-[#44546F]">
        {(filter === 'all' || filter === 'ai') && (
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-[2px] bg-[#0C66E4]" />
            Answered by AI (KB)
          </span>
        )}
        {filter === 'all' && (
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-[2px] bg-[#CCE0FF]" />
            Unresolved / redirected
          </span>
        )}
        {(filter === 'all' || filter === 'jsm') && (
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-[2px] bg-[#F59E0B]" />
            JSM requests created
          </span>
        )}
      </div>
    </div>
  );
}
