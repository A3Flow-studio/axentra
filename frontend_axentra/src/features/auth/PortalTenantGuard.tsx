import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, Outlet, useParams } from 'react-router-dom';
import { getPublicPortalInfo } from '../../api/authApi';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { IconAlertCircle } from '../../components/ui/Icons';
import { Spinner } from '../../components/ui/Spinner';
import { usePortalSession } from '../../context/PortalSessionContext';
import i18n, { hasSavedLanguage } from '../../i18n';
import { ApiError } from '../../services/apiClient';
import { PortalNotFoundPage } from './PortalNotFoundPage';

type GuardState = 'loading' | 'valid' | 'not_found' | 'error';

export function PortalTenantGuard() {
  const { t } = useTranslation();
  const { slug = '' } = useParams();
  const { setResolvedPortalInfo } = usePortalSession();
  const [state, setState] = useState<GuardState>('loading');

  const verifyTenant = useCallback(async () => {
    const cleanSlug = slug.trim();
    if (!cleanSlug) {
      setState('not_found');
      return;
    }
    setState('loading');
    try {
      const info = await getPublicPortalInfo(cleanSlug);
      setResolvedPortalInfo({ slug: info.slug, portalTitle: info.portalTitle });
      if (!hasSavedLanguage() && (info.defaultLanguage === 'en' || info.defaultLanguage === 'id')) {
        if (i18n.language !== info.defaultLanguage) {
          void i18n.changeLanguage(info.defaultLanguage);
        }
      }
      setState('valid');
    } catch (err) {
      if (err instanceof ApiError && err.status === 404) {
        setState('not_found');
      } else {
        setState('error');
      }
    }
  }, [slug, setResolvedPortalInfo]);

  useEffect(() => {
    void verifyTenant();
  }, [verifyTenant]);

  if (state === 'loading') {
    return (
      <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center px-4">
        <div className="flex flex-col items-center gap-3 text-sm text-[#5B6784]">
          <Spinner size={24} label={t('portal.notFound.checkingPortal')} />
          <span>{t('portal.notFound.checkingPortal')}</span>
        </div>
      </div>
    );
  }

  if (state === 'not_found') {
    return <PortalNotFoundPage variant="portal" slug={slug} />;
  }

  if (state === 'error') {
    return (
      <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center px-4">
        <Card className="w-full max-w-md p-6 sm:p-8 text-center space-y-5 shadow-[0_10px_28px_rgba(16,28,54,0.06)]">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#FEF2F2] text-[#B91C1C]">
            <IconAlertCircle size={22} />
          </div>
          <div className="space-y-2">
            <h1 className="text-xl font-semibold text-[#101C36]">
              {t('portal.notFound.unavailableTitle')}
            </h1>
            <p className="text-sm leading-relaxed text-[#44546F]">
              {t('portal.notFound.unavailableBody')}
            </p>
          </div>
          <div className="flex flex-col gap-2">
            <Button rounded="full" className="w-full" onClick={() => void verifyTenant()}>
              {t('portal.notFound.retry')}
            </Button>
            <Link to="/" className="text-xs font-medium text-[#315CEB] hover:underline py-1">
              {t('portal.notFound.backToLanding')}
            </Link>
          </div>
        </Card>
      </div>
    );
  }

  return <Outlet />;
}
