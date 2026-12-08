import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { AudienceBadge } from '../../components/ui/AudienceBadge';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { EmptyState } from '../../components/ui/EmptyState';
import { IconAlertCircle, IconClock, IconShield } from '../../components/ui/Icons';
import { SkeletonCard } from '../../components/ui/Spinner';
import { usePortalSession } from '../../context/PortalSessionContext';
import { usePortalSlug } from '../../hooks/usePortalSlug';
import { mockGetArticleById } from '../../mocks/handlers';
import type { PortalArticle } from '../../types/portal';

export function ArticlePage() {
  const { id } = useParams<{ id: string }>();
  const slug = usePortalSlug();
  const { user } = usePortalSession();
  const [article, setArticle] = useState<PortalArticle | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    setLoading(true);
    mockGetArticleById(Number(id), user)
      .then((res) => {
        if (active) setArticle(res);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [id, user]);

  return (
    <div className="p-5 sm:p-7 max-w-3xl space-y-5">
      <div className="flex items-center gap-2 text-xs text-[#5B6784]">
        <Link to={`/portal/${slug}`} className="font-medium text-[#315CEB] hover:underline">
          Knowledge Hub
        </Link>
        <span>/</span>
        <span>Article</span>
      </div>

      {loading ? (
        <SkeletonCard />
      ) : !article ? (
        <EmptyState
          icon={<IconAlertCircle size={20} />}
          title="Article not found (404)"
          description={`This page is outside the audience scope for ${user.orgs.map((o) => o.name).join(', ')} or does not exist.`}
          action={
            <Link to={`/portal/${slug}`}>
              <Button size="sm" variant="primary" rounded="full">
                Back to Knowledge Hub
              </Button>
            </Link>
          }
        />
      ) : (
        <Card className="p-6 sm:p-8 space-y-5">
          <div className="flex flex-wrap items-center gap-2.5">
            <AudienceBadge
              label={article.audienceBadge === 'public' ? 'General' : article.orgName || 'Org only'}
              tone={article.audienceBadge === 'public' ? 'general' : 'alfa'}
            />
            <span className="inline-flex items-center gap-1 text-xs tabular-nums text-[#5B6784]">
              <IconClock size={13} />
              {article.readingMinutes} min read
            </span>
          </div>

          <h1 className="text-2xl font-semibold tracking-tight text-[#101C36]">
            {article.title}
          </h1>

          <p className="text-sm font-medium text-[#44546F]">{article.excerpt}</p>

          <div className="border-t border-[#E2E8F0] pt-5 text-sm leading-relaxed text-[#101C36] max-w-[70ch]">
            {article.bodyText}
          </div>

          <div className="rounded-[14px] border border-[#99F6E4] bg-[#CCFBF1]/50 px-4 py-3 flex items-center gap-2 text-xs text-[#0F766E]">
            <IconShield size={15} />
            <span>
              Visible to {user.name} via {article.audienceBadge === 'public' ? 'aud-all' : article.orgCodes.map((c) => `aud-org-${c}`).join(', ')}.
            </span>
          </div>
        </Card>
      )}
    </div>
  );
}
