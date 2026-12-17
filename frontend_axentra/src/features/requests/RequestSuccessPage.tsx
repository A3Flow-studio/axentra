import { Link, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Card } from '../../components/ui/Card';
import { IconCheckCircle, IconInbox, IconPlus } from '../../components/ui/Icons';
import { usePortalSlug } from '../../hooks/usePortalSlug';
import { buttonClassName } from '../../components/ui/Button';

/** D11 request success screen shown after creating a support request. */
export function RequestSuccessPage() {
  const { t } = useTranslation();
  const slug = usePortalSlug();
  const [params] = useSearchParams();
  const key = params.get('key') || '';
  const id = params.get('id') || '';

  const encodedSlug = encodeURIComponent(slug);
  const ticketQuery = id ? `?ticket=${encodeURIComponent(id)}` : '';

  return (
    <div className="mx-auto w-full max-w-xl px-4 sm:px-6 py-6 sm:py-8 space-y-6">
      <Card className="p-6 sm:p-8 space-y-4 text-center">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#CCFBF1] text-[#0F766E]">
          <IconCheckCircle size={24} />
        </div>
        <div className="space-y-1">
          <h1 className="text-2xl font-semibold tracking-tight text-[#101C36]">
            {t('portal.requests.success.title')}
          </h1>
          <p className="text-sm text-[#5B6784]">
            {key
              ? t('portal.requests.success.body', { key })
              : t('portal.requests.success.bodyNoKey')}
          </p>
        </div>
        {key && (
          <div className="inline-flex rounded-full bg-[#F1F5F9] px-4 py-1.5 text-sm font-semibold text-[#101C36]">
            {key}
          </div>
        )}
        <div className="flex flex-wrap items-center justify-center gap-2.5 pt-2">
          <Link
            to={`/portal/${encodedSlug}/requests${ticketQuery}`}
            className={buttonClassName({ variant: 'primary', size: 'sm', rounded: 'full' })}
          >
            <IconInbox size={14} />
            <span>{t('portal.requests.success.viewRequests')}</span>
          </Link>
          <Link
            to={`/portal/${encodedSlug}/requests/new`}
            className={buttonClassName({ variant: 'secondary', size: 'sm', rounded: 'full' })}
          >
            <IconPlus size={14} />
            <span>{t('portal.requests.success.newRequest')}</span>
          </Link>
          <Link
            to={`/portal/${encodedSlug}/requests`}
            className={buttonClassName({ variant: 'secondary', size: 'sm', rounded: 'full' })}
          >
            <span>{t('portal.requests.success.allRequests')}</span>
          </Link>
        </div>
      </Card>
    </div>
  );
}
