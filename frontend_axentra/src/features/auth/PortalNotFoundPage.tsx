import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { buttonClassName } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { AxentraMark, IconAlertCircle, IconGlobe } from '../../components/ui/Icons';

interface PortalNotFoundPageProps {
  variant?: 'portal' | 'page';
  slug?: string;
}

export function PortalNotFoundPage({ variant = 'portal', slug = '' }: PortalNotFoundPageProps) {
  const { t, i18n } = useTranslation();

  function toggleLanguage() {
    void i18n.changeLanguage(i18n.language.startsWith('id') ? 'en' : 'id');
  }

  const isPortal = variant === 'portal';
  const title = isPortal
    ? t('portal.notFound.portalNotFoundTitle')
    : t('portal.notFound.pageNotFoundTitle');
  const body = isPortal
    ? t('portal.notFound.portalNotFoundBody', { slug })
    : t('portal.notFound.pageNotFoundBody');

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#101C36] flex flex-col">
      <header className="border-b border-[#E2E8F0] bg-white">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-4 sm:px-6">
          <Link to="/" className="flex items-center gap-2.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#315CEB] rounded">
            <AxentraMark size={28} />
            <span className="text-sm font-semibold tracking-tight text-[#101C36]">Axentra</span>
          </Link>

          <button
            type="button"
            onClick={toggleLanguage}
            aria-label={t('portal.toggleLanguage')}
            className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-[#8592A6] bg-white px-3 text-xs font-semibold text-[#101C36] transition-colors hover:bg-[#F1F5F9] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#315CEB]"
          >
            <IconGlobe size={14} className="text-[#5B6784]" />
            <span>{i18n.language.startsWith('id') ? 'ID' : 'EN'}</span>
          </button>
        </div>
      </header>

      <main className="portal-enter flex-1 flex items-center justify-center px-4 py-12">
        <Card className="w-full max-w-md p-6 sm:p-8 text-center space-y-5 shadow-[0_10px_28px_rgba(16,28,54,0.06)]">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#FEF2F2] text-[#B91C1C]">
            <IconAlertCircle size={22} />
          </div>

          <div className="space-y-2">
            <span className="inline-block rounded-full bg-[#F1F5F9] px-2.5 py-0.5 font-mono text-xs font-semibold text-[#475569]">
              {t('portal.notFound.badge')}
            </span>
            <h1 className="text-xl font-semibold text-[#101C36]">{title}</h1>
            <p className="text-sm leading-relaxed text-[#44546F]">{body}</p>
          </div>

          <div className="pt-1">
            <Link
              to="/"
              className={buttonClassName({ rounded: 'full', className: 'w-full' })}
            >
              {t('portal.notFound.backToLanding')}
            </Link>
          </div>
        </Card>
      </main>
    </div>
  );
}
