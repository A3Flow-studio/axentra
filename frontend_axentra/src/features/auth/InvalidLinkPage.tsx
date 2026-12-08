import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { AxentraMark, IconAlertCircle, IconGlobe } from '../../components/ui/Icons';
import { usePortalSession } from '../../context/PortalSessionContext';
import { usePortalSlug } from '../../hooks/usePortalSlug';

export function InvalidLinkPage() {
  const { t, i18n } = useTranslation();
  const slug = usePortalSlug();
  const navigate = useNavigate();
  const { portalTitle } = usePortalSession();

  return (
    <div className="min-h-screen bg-[#101C36] p-2 sm:p-3 lg:p-4 flex flex-col">
      <header className="flex items-center justify-between px-3 pb-3 pt-1 text-white">
        <div className="flex items-center gap-2.5">
          <AxentraMark size={26} />
          <span className="text-sm font-semibold tracking-tight">Axentra</span>
          <span className="h-1.5 w-1.5 rounded-full bg-[#37C9D0]" aria-hidden="true" />
          <span className="text-xs text-[#94A3B8]">{portalTitle}</span>
        </div>

        <button
          type="button"
          onClick={() => void i18n.changeLanguage(i18n.language === 'id' ? 'en' : 'id')}
          className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[#1B2B4B] px-3 text-xs font-medium text-[#E2E8F0] transition-colors hover:bg-[#24375E] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#37C9D0]"
        >
          <IconGlobe size={14} />
          <span>{i18n.language === 'id' ? 'ID' : 'EN'}</span>
        </button>
      </header>

      <main className="portal-enter flex-1 rounded-[24px] lg:rounded-[28px] bg-[#F8FAFC] p-6 flex items-center justify-center">
        <Card className="w-full max-w-md rounded-[22px] p-6 sm:p-8 text-center shadow-[0_8px_24px_rgba(16,28,54,0.06)] space-y-5">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#FEE2E2] text-[#B91C1C]">
            <IconAlertCircle size={22} />
          </div>

          <div className="space-y-2">
            <h1 className="text-xl font-semibold text-[#101C36]">
              {t('portal.invalidLinkTitle')}
            </h1>
            <p className="text-sm leading-relaxed text-[#5B6784]">
              {t('portal.invalidLinkBody')}
            </p>
          </div>

          <div className="pt-1">
            <Button
              variant="primary"
              className="w-full"
              onClick={() => navigate(`/portal/${slug}/login`)}
            >
              {t('portal.backToSignIn')}
            </Button>
          </div>
        </Card>
      </main>
    </div>
  );
}
