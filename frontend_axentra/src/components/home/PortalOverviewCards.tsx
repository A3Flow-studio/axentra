import { useEffect, useMemo, useState } from 'react';
import { motion } from 'motion/react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { usePortalSession, type ScopeFilter } from '../../context/PortalSessionContext';
import { usePortalUi } from '../../context/PortalUiContext';
import type { PortalArticle, PortalRequest, PortalUser } from '../../types/portal';
import { EASE_OUT_EXPO } from '../../utils/motionPresets';
import { isRequestOpen } from '../../utils/portalHelpers';
import {
  IconArrowUpRight,
  IconBook,
  IconBuilding,
  IconClock,
  IconShield,
  IconSparkles,
} from '../ui/Icons';

const SHORT_CATEGORY_LABELS: Record<string, string> = {
  'Network & VPN': 'VPN',
  Operations: 'Ops',
  'Partner sync': 'Sync',
  'Account access': 'Access',
  'Developer API': 'API',
  'SLA & Support': 'SLA',
  'Knowledge Base': 'KB',
  General: 'General',
};

function formatCategoryShortLabel(category: string): string {
  const mapped = SHORT_CATEGORY_LABELS[category];
  if (mapped) return mapped;
  const primary = category.split('&')[0].trim();
  if (primary.length <= 10) return primary;
  const firstWord = primary.split(/\s+/)[0] || primary;
  return firstWord.length <= 10 ? firstWord : `${firstWord.slice(0, 9)}…`;
}

interface PortalOverviewCardsProps {
  slug: string;
  user: PortalUser;
  orgArticles: PortalArticle[];
  generalArticles: PortalArticle[];
  requests: PortalRequest[];
  loading: boolean;
  scopeFilter: ScopeFilter;
  selectedCategory: string;
  compactGrid?: boolean;
  onSelectScope: (scope: ScopeFilter) => void;
  onSelectCategory: (category: string) => void;
}

export function PortalOverviewCards({
  slug,
  user,
  orgArticles,
  generalArticles,
  requests,
  loading,
  scopeFilter,
  selectedCategory,
  compactGrid = false,
  onSelectScope,
  onSelectCategory,
}: PortalOverviewCardsProps) {
  const { t } = useTranslation();
  const { assistantEnabled } = usePortalSession();
  const { openAssistant } = usePortalUi();

  const allArticles = useMemo(
    () => [...orgArticles, ...generalArticles],
    [orgArticles, generalArticles]
  );

  const { categoryCounts, totalTopics } = useMemo(() => {
    const map = new Map<string, number>();
    for (const article of allArticles) {
      map.set(article.category, (map.get(article.category) || 0) + 1);
    }
    return {
      totalTopics: map.size,
      categoryCounts: Array.from(map.entries())
        .map(([name, count]) => ({
          name,
          shortLabel: formatCategoryShortLabel(name),
          count,
        }))
        .slice(0, 6),
    };
  }, [allArticles]);

  const maxCategoryCount = useMemo(
    () => Math.max(1, ...categoryCounts.map((c) => c.count)),
    [categoryCounts]
  );

  const openRequests = useMemo(() => requests.filter(isRequestOpen), [requests]);
  const resolvedCount = Math.max(0, requests.length - openRequests.length);
  const totalVisible = allArticles.length;
  const allOrgsLabel = user.orgs.map((o) => o.name).join(' · ') || t('portal.orgFallback');

  const [utcDayKey, setUtcDayKey] = useState(() => new Date().toISOString().slice(0, 10));

  useEffect(() => {
    const now = new Date();
    const nextMidnightMs = Date.UTC(
      now.getUTCFullYear(),
      now.getUTCMonth(),
      now.getUTCDate() + 1
    );
    const delayMs = Math.max(1000, nextMidnightMs - now.getTime() + 1000);
    const timer = window.setTimeout(() => {
      setUtcDayKey(new Date().toISOString().slice(0, 10));
    }, delayMs);
    return () => window.clearTimeout(timer);
  }, [utcDayKey]);

  const sparkPoints = useMemo(() => {
    const dayCounts = new Array<number>(7).fill(0);
    const [yearStr, monthStr, dayStr] = utcDayKey.split('-');
    const todayMidnight = Date.UTC(Number(yearStr), Number(monthStr) - 1, Number(dayStr));
    const dayKeys = Array.from({ length: 7 }, (_, idx) =>
      new Date(todayMidnight - (6 - idx) * 86_400_000).toISOString().slice(0, 10)
    );
    const keyToIdx = new Map(dayKeys.map((k, idx) => [k, idx]));
    for (const req of requests) {
      const isoDay = String(req.updatedAt || req.createdAt || '').slice(0, 10);
      const idx = keyToIdx.get(isoDay);
      if (idx !== undefined) {
        dayCounts[idx] += 1;
      }
    }
    const maxVal = Math.max(1, ...dayCounts);
    const hasActivity = dayCounts.some((c) => c > 0);
    return dayCounts.map((val, idx) => {
      const x = 10 + idx * 32;
      const y = hasActivity ? 52 - Math.round((val / maxVal) * 38) : 52;
      return { x, y };
    });
  }, [requests, utcDayKey]);

  const sparkPath = sparkPoints.map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p.x} ${p.y}`).join(' ');
  const sparkAreaPath = `${sparkPath} L ${sparkPoints[sparkPoints.length - 1].x} 58 L ${
    sparkPoints[0].x
  } 58 Z`;

  return (
    <section
      aria-label={t('portal.overview.sectionLabel')}
      className={`grid grid-cols-1 gap-4 sm:grid-cols-2 ${
        compactGrid ? '2xl:grid-cols-4' : 'xl:grid-cols-4'
      }`}
    >
      {/* Card 1: Visible Guides + Stacked Mini Document Preview */}
      <div className="flex min-h-[214px] flex-col justify-between overflow-hidden rounded-[22px] border border-[#E2E8F0] bg-[#FAFBFE] p-5 transition-[transform,border-color,box-shadow] duration-200 hover:-translate-y-0.5 hover:border-[#C7DCFE] hover:shadow-[0_10px_24px_rgba(16,28,54,0.06)]">
        <div className="space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-sm font-medium text-[#44546F]">
              {t('portal.overview.visibleGuides')}
            </span>
            <span className="flex h-8 w-8 items-center justify-center rounded-full border border-[#C7DCFE] bg-[#DCEBFE]/70 text-[#315CEB]">
              <IconBook size={15} />
            </span>
          </div>

          <div className="flex items-baseline gap-2">
            <span className="text-[30px] font-semibold leading-none tabular-nums tracking-tight text-[#101C36]">
              {loading ? '—' : totalVisible}
            </span>
            <span className="text-xs font-medium text-[#5B6784]">
              {t('portal.overview.guidesUnit')}
            </span>
          </div>

          <p className="text-xs tabular-nums text-[#5B6784]">
            {loading
              ? '—'
              : t('portal.overview.scopeSplit', {
                  org: orgArticles.length,
                  general: generalArticles.length,
                })}
          </p>
        </div>

        <div className="mt-4 flex items-end justify-between gap-2 pt-1" aria-hidden="true">
          <div className="relative h-14 w-full rounded-xl border border-[#E2E8F0] bg-white p-2.5 shadow-[0_4px_12px_rgba(16,28,54,0.04)]">
            <div className="flex items-center justify-between">
              <span
                title={allOrgsLabel}
                className="inline-flex max-w-[140px] items-center gap-1 rounded-full bg-[#CCFBF1] px-2 py-0.5 text-[10px] font-semibold text-[#0F766E]"
              >
                <span className="truncate">{allOrgsLabel}</span>
              </span>
              <span className="h-1.5 w-8 rounded-full bg-[#DCEBFE]" />
            </div>
            <div className="mt-2 h-1.5 w-3/4 rounded-full bg-[#E2E8F0]" />
          </div>
          <div className="flex h-14 w-20 shrink-0 flex-col items-center justify-center rounded-xl border border-[#C7DCFE] bg-[#DCEBFE]/60 text-center px-1">
            <span className="text-sm font-semibold tabular-nums text-[#1D4ED8]">
              {loading ? '—' : orgArticles.length}
            </span>
            <span className="text-[10px] font-medium text-[#44546F] truncate max-w-full">
              {t('portal.filters.orgOnly')}
            </span>
          </div>
        </div>
      </div>

      {/* Card 2: Guides by Topic — Clean Non-Clipped Capsule Bar Chart */}
      <div className="flex min-h-[214px] flex-col justify-between rounded-[22px] border border-[#E2E8F0] bg-[#FAFBFE] p-5 transition-[transform,border-color,box-shadow] duration-200 hover:-translate-y-0.5 hover:border-[#C7DCFE] hover:shadow-[0_10px_24px_rgba(16,28,54,0.06)]">
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-sm font-medium text-[#44546F]">
              {t('portal.overview.guidesByTopic')}
            </span>
            <span className="flex h-8 w-8 items-center justify-center rounded-full border border-[#C7DCFE] bg-[#E0E7FF] text-[#315CEB]">
              <IconBuilding size={15} />
            </span>
          </div>

          <div className="flex items-baseline gap-2">
            <span className="text-[30px] font-semibold leading-none tabular-nums tracking-tight text-[#101C36]">
              {loading ? '—' : totalTopics}
            </span>
            <span className="text-xs font-medium text-[#5B6784]">
              {t('portal.overview.topicsUnit')}
            </span>
          </div>

          <p className="text-xs text-[#5B6784]">
            {selectedCategory !== 'all'
              ? `${selectedCategory}`
              : t('portal.overview.clickBarToFilter')}
          </p>
        </div>

        <div className="mt-3 flex h-[74px] items-end justify-between gap-1.5 pt-2">
          {categoryCounts.length === 0 ? (
            <div className="flex h-full w-full items-center justify-center text-xs text-[#5B6784]">
              —
            </div>
          ) : (
            categoryCounts.map((cat, idx) => {
              const heightPct = Math.max(32, Math.round((cat.count / maxCategoryCount) * 100));
              const isSelected = selectedCategory === cat.name;
              const isHighlighted =
                isSelected || (selectedCategory === 'all' && idx === categoryCounts.length - 1);

              return (
                <button
                  key={cat.name}
                  type="button"
                  onClick={() => onSelectCategory(isSelected ? 'all' : cat.name)}
                  aria-pressed={isSelected}
                  aria-label={`${cat.name}: ${cat.count}`}
                  title={`${cat.name} (${cat.count})`}
                  className="group flex flex-1 min-w-0 flex-col items-center gap-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#315CEB] rounded-lg"
                >
                  <div className="flex h-11 w-full items-end justify-center">
                    <motion.span
                      initial={{ scaleY: 0.15, opacity: 0.45 }}
                      animate={{ scaleY: 1, opacity: 1 }}
                      transition={{
                        duration: 0.36,
                        delay: Math.min(idx * 0.04, 0.2),
                        ease: EASE_OUT_EXPO,
                      }}
                      style={{
                        height: `${heightPct}%`,
                        transformOrigin: 'bottom',
                      }}
                      className={`w-full max-w-[18px] rounded-full transition-[background-color,box-shadow] duration-150 ${
                        isHighlighted
                          ? 'bg-gradient-to-t from-[#315CEB] to-[#60A5FA] shadow-[0_4px_10px_rgba(49,92,235,0.28)]'
                          : 'bg-gradient-to-t from-[#BFDBFE] to-[#DCEBFE] group-hover:from-[#93C5FD] group-hover:to-[#BFDBFE]'
                      }`}
                    />
                  </div>
                  <span className="max-w-full whitespace-nowrap text-[10px] font-medium text-[#5B6784]">
                    {cat.shortLabel}
                  </span>
                </button>
              );
            })
          )}
        </div>
      </div>

      {/* Card 3: Support Activity — FINNOVA Smooth Sparkline with Nodes */}
      <div className="flex min-h-[214px] flex-col justify-between rounded-[22px] border border-[#E2E8F0] bg-[#FAFBFE] p-5 transition-[transform,border-color,box-shadow] duration-200 hover:-translate-y-0.5 hover:border-[#C7DCFE] hover:shadow-[0_10px_24px_rgba(16,28,54,0.06)]">
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-sm font-medium text-[#44546F]">
              {t('portal.overview.supportActivity')}
            </span>
            <span className="flex h-8 w-8 items-center justify-center rounded-full border border-[#99F6E4] bg-[#CCFBF1]/80 text-[#0F766E]">
              <IconClock size={15} />
            </span>
          </div>

          <div className="flex items-baseline gap-2">
            <span className="text-[30px] font-semibold leading-none tabular-nums tracking-tight text-[#101C36]">
              {loading ? '—' : openRequests.length}
            </span>
            <span className="text-xs font-medium text-[#5B6784]">
              {t('portal.overview.openUnit')}
            </span>
          </div>

          <p className="text-xs font-medium tabular-nums text-[#0F766E]">
            {loading
              ? '—'
              : t('portal.overview.resolvedDelta', { resolved: resolvedCount })}
          </p>
        </div>

        <div className="mt-2 h-[62px] w-full" aria-hidden="true">
          <svg viewBox="0 0 212 60" className="h-full w-full overflow-visible">
            <defs>
              <linearGradient id="axentra-spark-fill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#315CEB" stopOpacity="0.16" />
                <stop offset="100%" stopColor="#315CEB" stopOpacity="0" />
              </linearGradient>
            </defs>
            <path d={sparkAreaPath} fill="url(#axentra-spark-fill)" />
            <motion.path
              d={sparkPath}
              fill="none"
              stroke="#315CEB"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
              initial={{ pathLength: 0 }}
              animate={{ pathLength: 1 }}
              transition={{ duration: 0.65, ease: EASE_OUT_EXPO }}
            />
            {sparkPoints.map((pt, idx) => (
              <circle
                key={idx}
                cx={pt.x}
                cy={pt.y}
                r={idx === sparkPoints.length - 1 ? 4 : 3}
                fill={idx === sparkPoints.length - 1 ? '#37C9D0' : '#FFFFFF'}
                stroke="#315CEB"
                strokeWidth="2"
              />
            ))}
          </svg>
        </div>
      </div>

      {/* Card 4: Active Audience Scope + Opens Docked AI Panel */}
      <div className="flex min-h-[214px] flex-col justify-between rounded-[22px] border border-[#E2E8F0] bg-[#FAFBFE] p-5 transition-[transform,border-color,box-shadow] duration-200 hover:-translate-y-0.5 hover:border-[#C7DCFE] hover:shadow-[0_10px_24px_rgba(16,28,54,0.06)]">
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-sm font-medium text-[#44546F]">
              {t('portal.overview.activeScope')}
            </span>
            <div className="flex items-center gap-1.5">
              <span className="flex h-8 w-8 items-center justify-center rounded-full border border-[#99F6E4] bg-[#CCFBF1]/80 text-[#0F766E]">
                <IconShield size={15} />
              </span>
              <Link
                to={`/portal/${encodeURIComponent(slug)}/profile`}
                aria-label={t('portal.nav.profile')}
                title={t('portal.nav.profile')}
                className="flex h-8 w-8 items-center justify-center rounded-full border border-[#E2E8F0] bg-white text-[#101C36] transition-colors hover:border-[#315CEB] hover:text-[#315CEB] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#315CEB]"
              >
                <IconArrowUpRight size={14} />
              </Link>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[30px] font-semibold leading-none tabular-nums tracking-tight text-[#101C36]">
              {user.orgs.length}
            </span>
            <span className="rounded-full border border-[#99F6E4] bg-[#CCFBF1]/70 px-2.5 py-0.5 text-[11px] font-semibold text-[#0F766E]">
              {t('portal.overview.protectedBadge')}
            </span>
          </div>
        </div>

        <div className="relative mt-4 pt-1">
          <div className="grid grid-cols-3 gap-2">
            {(
              [
                {
                  key: 'all',
                  title: t('portal.filters.allScopes'),
                  count: totalVisible,
                },
                {
                  key: 'org',
                  title: allOrgsLabel,
                  count: orgArticles.length,
                },
                {
                  key: 'public',
                  title: t('portal.generalBadge'),
                  count: generalArticles.length,
                },
              ] as const
            ).map((item) => {
              const selected = scopeFilter === item.key;
              return (
                <button
                  key={item.key}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => onSelectScope(item.key)}
                  className={`ax-pressable flex flex-col items-start justify-between rounded-xl p-2.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#315CEB] ${
                    selected
                      ? 'bg-gradient-to-b from-[#315CEB] to-[#244BD1] text-white shadow-[0_8px_18px_rgba(49,92,235,0.3)]'
                      : 'border border-[#E2E8F0] bg-white text-[#44546F] hover:border-[#8592A6]'
                  }`}
                >
                  <span
                    className={`text-xs font-semibold tabular-nums ${
                      selected ? 'text-[#DBEAFE]' : 'text-[#5B6784]'
                    }`}
                  >
                    {loading ? '—' : `${item.count}`}
                  </span>
                  <span
                    className={`mt-2 block w-full truncate text-[11px] font-semibold ${
                      selected ? 'text-white' : 'text-[#101C36]'
                    }`}
                  >
                    {item.title}
                  </span>
                </button>
              );
            })}
          </div>

          {assistantEnabled && (
            <button
              type="button"
              onClick={() => openAssistant()}
              className="ax-pressable mt-2.5 inline-flex w-full items-center justify-center gap-1.5 rounded-full bg-[#101C36] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#1B2B4B] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#37C9D0]"
            >
              <IconSparkles size={13} className="text-[#37C9D0]" />
              <span>{t('portal.overview.askAiNow')}</span>
            </button>
          )}
        </div>
      </div>
    </section>
  );
}
