import { useEffect, useState } from 'react';
import { Button } from '../../components/ui/Button';
import {
  IconAlert,
  IconArrowRight,
  IconBarChart,
  IconCheck,
  IconFileText,
  IconHelpCircle,
} from '../../components/ui/Icons';
import { OrgAvatar } from '../../components/ui/OrgAvatar';
import { SkeletonList } from '../../components/ui/Skeleton';
import { fetchDashboardStats } from '../../services/forgeRemote';
import type { AdminTab, DashboardStats } from '../../types/admin';

export function DashboardSection({ onNavigate }: { onNavigate: (tab: AdminTab) => void }) {
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    fetchDashboardStats()
      .then(({ data }) => {
        if (!active) return;
        setStats(data);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  if (loading || !stats) {
    return <SkeletonList rows={4} />;
  }

  return (
    <section aria-labelledby="dashboard-heading" className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1
            id="dashboard-heading"
            className="text-2xl font-bold tracking-[-0.025em] text-[#101C36]"
          >
            Dashboard
          </h1>
          <p className="mt-1 text-sm text-[#5B6784]">
            7-day portal activity, assistant deflection rate, and audience coverage.
          </p>
        </div>
        <Button variant="secondary" size="sm" onClick={() => onNavigate('preview')}>
          Open Audience Preview
          <IconArrowRight size={14} />
        </Button>
      </div>

      {/* 4 KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-[10px] border border-[#DCE3EF] bg-white p-5 shadow-[0_1px_2px_rgba(16,28,54,0.04)]">
          <div className="flex items-center justify-between text-xs font-medium text-[#5B6784]">
            <span>Questions (7d)</span>
            <IconHelpCircle size={15} className="text-[#315CEB]" />
          </div>
          <div className="mt-3 text-3xl font-bold tabular-nums tracking-tight text-[#101C36]">
            {stats.questionsLast7Days}
          </div>
          <p className="mt-1.5 text-xs text-[#5B6784]">Across all client organizations</p>
        </div>

        <div className="rounded-[10px] border border-[#DCE3EF] bg-white p-5 shadow-[0_1px_2px_rgba(16,28,54,0.04)]">
          <div className="flex items-center justify-between text-xs font-medium text-[#5B6784]">
            <span>Answered Rate</span>
            <IconCheck size={15} className="text-emerald-600" />
          </div>
          <div className="mt-3 text-3xl font-bold tabular-nums tracking-tight text-[#101C36]">
            {stats.answeredRatePct}%
          </div>
          <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-[#F4F7FB]">
            <div
              className="h-full rounded-full bg-[#37C9D0]"
              style={{ width: `${Math.min(100, stats.answeredRatePct)}%` }}
            />
          </div>
        </div>

        <div className="rounded-[10px] border border-[#DCE3EF] bg-white p-5 shadow-[0_1px_2px_rgba(16,28,54,0.04)]">
          <div className="flex items-center justify-between text-xs font-medium text-[#5B6784]">
            <span>JSM Requests (7d)</span>
            <IconBarChart size={15} className="text-[#101C36]" />
          </div>
          <div className="mt-3 text-3xl font-bold tabular-nums tracking-tight text-[#101C36]">
            {stats.requestsCreated7Days}
          </div>
          <p className="mt-1.5 text-xs text-[#5B6784]">Escalated from portal chat</p>
        </div>

        <div
          className={`rounded-[10px] border p-5 shadow-[0_1px_2px_rgba(16,28,54,0.04)] ${
            stats.unlabeledArticlesCount > 0
              ? 'border-amber-300 bg-amber-50/70'
              : 'border-[#DCE3EF] bg-white'
          }`}
        >
          <div className="flex items-center justify-between text-xs font-medium text-[#5B6784]">
            <span className={stats.unlabeledArticlesCount > 0 ? 'text-amber-900' : ''}>
              Unlabeled Articles
            </span>
            {stats.unlabeledArticlesCount > 0 ? (
              <IconAlert size={15} className="text-amber-700" />
            ) : (
              <IconFileText size={15} className="text-[#5B6784]" />
            )}
          </div>
          <div
            className={`mt-3 text-3xl font-bold tabular-nums tracking-tight ${
              stats.unlabeledArticlesCount > 0 ? 'text-amber-900' : 'text-[#101C36]'
            }`}
          >
            {stats.unlabeledArticlesCount}
          </div>
          <button
            type="button"
            onClick={() => onNavigate('articles')}
            className="mt-1.5 inline-flex items-center gap-1 text-xs font-semibold text-[#315CEB] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#315CEB]"
          >
            Review hidden articles
            <IconArrowRight size={12} />
          </button>
        </div>
      </div>

      {/* Top Articles per Organization */}
      <div className="overflow-hidden rounded-[10px] border border-[#DCE3EF] bg-white shadow-[0_1px_2px_rgba(16,28,54,0.04)]">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#DCE3EF] px-5 py-4">
          <div>
            <h2 className="text-sm font-bold text-[#101C36]">Top Articles by Organization</h2>
            <p className="text-xs text-[#5B6784]">Most viewed guides over the last 7 days.</p>
          </div>
          <Button variant="ghost" size="sm" onClick={() => onNavigate('articles')}>
            View all articles
            <IconArrowRight size={13} />
          </Button>
        </div>

        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-[#DCE3EF] text-left text-sm">
            <thead className="bg-[#F4F7FB] text-xs font-semibold text-[#5B6784]">
              <tr>
                <th scope="col" className="px-5 py-3">
                  Article
                </th>
                <th scope="col" className="px-5 py-3">
                  Organization
                </th>
                <th scope="col" className="px-5 py-3 text-right">
                  Views
                </th>
                <th scope="col" className="px-5 py-3 text-right">
                  Helpful
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#DCE3EF]">
              {stats.topArticlesByOrg.map((row) => (
                <tr key={row.id} className="hover:bg-[#F4F7FB]/60">
                  <td className="px-5 py-3.5 font-medium text-[#101C36]">{row.title}</td>
                  <td className="px-5 py-3.5">
                    <div className="flex items-center gap-2.5">
                      <OrgAvatar name={row.orgName} code={row.orgCode} />
                      <span className="text-xs font-medium text-[#5B6784]">{row.orgName}</span>
                    </div>
                  </td>
                  <td className="px-5 py-3.5 text-right font-semibold tabular-nums text-[#101C36]">
                    {row.views}
                  </td>
                  <td className="px-5 py-3.5 text-right tabular-nums text-emerald-700">
                    {row.helpfulRate}%
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}
