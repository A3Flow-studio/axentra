import { useEffect, useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import {
  AxentraMark,
  IconAlertCircle,
  IconCheckCircle,
  IconGlobe,
  IconMail,
} from '../../components/ui/Icons';
import { Input } from '../../components/ui/Input';
import { Spinner } from '../../components/ui/Spinner';
import { usePortalSession } from '../../context/PortalSessionContext';
import { usePortalSlug } from '../../hooks/usePortalSlug';
import { requestMagicLink } from '../../api/authApi';
import { ApiError } from '../../services/apiClient';
import { getFriendlyErrorMessage } from '../../utils/friendlyError';
import { isValidWorkEmail } from '../../utils/portalHelpers';

export function InvalidLinkPage() {
  const { t, i18n } = useTranslation();
  const slug = usePortalSlug();
  const { getPortalTitle } = usePortalSession();

  const [email, setEmail] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [sent, setSent] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [countdown, setCountdown] = useState(0);

  useEffect(() => {
    if (countdown <= 0) return;
    const timer = window.setInterval(() => {
      setCountdown((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [countdown > 0]);

  async function handleResend(e: FormEvent) {
    e.preventDefault();
    if (submitting || countdown > 0) return;
    const cleaned = email.trim();
    if (!cleaned) {
      setErrorMessage(t('portal.emailRequiredError'));
      return;
    }
    if (!isValidWorkEmail(cleaned)) {
      setErrorMessage(t('portal.emailInvalidError'));
      return;
    }

    setSubmitting(true);
    setErrorMessage('');
    try {
      await requestMagicLink(slug, cleaned, i18n.language);
      setSent(true);
    } catch (err) {
      if (err instanceof ApiError && err.status === 429) {
        setCountdown(err.retryAfterSec ?? 60);
      } else {
        setErrorMessage(getFriendlyErrorMessage(err, t, { context: 'login' }));
      }
    } finally {
      setSubmitting(false);
    }
  }

  const portalTitle = getPortalTitle(slug);
  const encodedSlug = encodeURIComponent(slug);
  const displayedError =
    countdown > 0 ? t('portal.rateLimited', { seconds: countdown }) : errorMessage;

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#101C36] flex flex-col">
      <header className="border-b border-[#E2E8F0] bg-white">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-4 sm:px-6">
          <div className="flex items-center gap-2.5">
            <AxentraMark size={28} />
            <span className="text-sm font-semibold tracking-tight text-[#101C36]">Axentra</span>
            <span className="h-1 w-1 rounded-full bg-[#37C9D0]" aria-hidden="true" />
            <span className="text-xs font-medium text-[#5B6784]">{portalTitle}</span>
          </div>

          <button
            type="button"
            onClick={() => void i18n.changeLanguage(i18n.language.startsWith('id') ? 'en' : 'id')}
            aria-label={t('portal.toggleLanguage')}
            className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-[#8592A6] bg-white px-3 text-xs font-semibold text-[#101C36] transition-colors hover:bg-[#F1F5F9] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#315CEB]"
          >
            <IconGlobe size={14} className="text-[#5B6784]" />
            <span>{i18n.language.startsWith('id') ? 'ID' : 'EN'}</span>
          </button>
        </div>
      </header>

      <main className="portal-enter flex-1 p-5 sm:p-8 flex items-center justify-center">
        <Card className="w-full max-w-md p-6 sm:p-8 shadow-[0_10px_28px_rgba(16,28,54,0.06)] space-y-5">
          {sent ? (
            <div className="space-y-4 text-center" aria-live="polite">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#CCFBF1] text-[#0F766E]">
                <IconCheckCircle size={22} />
              </div>
              <div className="space-y-1.5">
                <h1 className="text-xl font-semibold text-[#101C36]">{t('portal.sentTitle')}</h1>
                <p className="text-sm leading-relaxed text-[#44546F]">
                  {t('portal.neutralSentMessage')}
                </p>
              </div>
              <Link
                to={`/portal/${encodedSlug}/login`}
                className="inline-flex min-h-9 items-center justify-center text-xs font-semibold text-[#315CEB] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#315CEB] rounded px-2"
              >
                {t('portal.backToSignIn')}
              </Link>
            </div>
          ) : (
            <>
              <div className="flex flex-col items-center text-center space-y-3">
                <div className="flex h-12 w-12 items-center justify-center rounded-full bg-[#FEE2E2] text-[#B91C1C]">
                  <IconAlertCircle size={22} />
                </div>

                <div className="space-y-1.5">
                  <h1 className="text-xl font-semibold text-[#101C36]">
                    {t('portal.invalidLinkTitle')}
                  </h1>
                  <p className="text-sm leading-relaxed text-[#5B6784]">
                    {t('portal.invalidLinkBody')}
                  </p>
                </div>
              </div>

              <form onSubmit={handleResend} className="space-y-3" noValidate>
                <Input
                  id="recovery-email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  label={t('portal.emailLabel')}
                  error={displayedError || undefined}
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    if (errorMessage) setErrorMessage('');
                  }}
                  placeholder={t('portal.emailPlaceholder')}
                  leadingIcon={<IconMail size={16} />}
                  disabled={submitting}
                />

                <Button
                  type="submit"
                  variant="primary"
                  rounded="full"
                  className="w-full"
                  disabled={submitting || countdown > 0}
                >
                  {submitting ? (
                    <>
                      <Spinner size={15} label={t('portal.sendingLink')} />
                      <span>{t('portal.sendingLink')}</span>
                    </>
                  ) : (
                    t('portal.sendMagicLink')
                  )}
                </Button>
              </form>

              <div className="text-center pt-1">
                <Link
                  to={`/portal/${encodedSlug}/login`}
                  className="inline-flex min-h-8 items-center text-xs font-medium text-[#5B6784] hover:text-[#101C36] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#315CEB] rounded px-2"
                >
                  {t('portal.backToSignIn')}
                </Link>
              </div>
            </>
          )}
        </Card>
      </main>
    </div>
  );
}
