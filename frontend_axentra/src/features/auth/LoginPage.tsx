import { useEffect, useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate } from 'react-router-dom';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import {
  AxentraMark,
  IconAlertCircle,
  IconCheckCircle,
  IconGlobe,
  IconMail,
  IconShield,
} from '../../components/ui/Icons';
import { Input } from '../../components/ui/Input';
import { Spinner } from '../../components/ui/Spinner';
import { usePortalSession } from '../../context/PortalSessionContext';
import { usePortalSlug } from '../../hooks/usePortalSlug';
import { mockRequestMagicLink } from '../../mocks/handlers';
import { apiFetch, USE_MOCK, USE_REAL_AUTH_EMAIL } from '../../services/apiClient';
import type { MagicLinkResult } from '../../types/portal';

type AuthStep = 'idle' | 'submitting' | 'sent' | 'error';

export function LoginPage() {
  const { t, i18n } = useTranslation();
  const slug = usePortalSlug();
  const navigate = useNavigate();
  const { user, portalTitle } = usePortalSession();

  const [email, setEmail] = useState('');
  const [step, setStep] = useState<AuthStep>('idle');
  const [errorMessage, setErrorMessage] = useState('');
  const [countdown, setCountdown] = useState(0);

  useEffect(() => {
    if (step !== 'sent' || countdown <= 0) return;
    const timer = window.setInterval(() => {
      setCountdown((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [step, countdown]);

  async function submitEmail(targetEmail: string) {
    setStep('submitting');
    setErrorMessage('');
    try {
      const res: MagicLinkResult = !USE_REAL_AUTH_EMAIL
        ? await mockRequestMagicLink(targetEmail)
        : await apiFetch<MagicLinkResult>(`/portal/${slug}/auth/request-link`, {
            method: 'POST',
            body: JSON.stringify({
              email: targetEmail.trim(),
              locale: i18n.language,
            }),
          });
      setCountdown(res.retryAfterSec ?? 60);
      setStep('sent');
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Unable to send sign-in link right now.'
      );
      setStep('error');
    }
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!email.trim()) {
      setErrorMessage('Enter your work email address to continue.');
      setStep('error');
      return;
    }
    void submitEmail(email);
  }

  function toggleLanguage() {
    void i18n.changeLanguage(i18n.language === 'id' ? 'en' : 'id');
  }

  return (
    <div className="min-h-screen bg-[#101C36] p-2 sm:p-3 lg:p-4 flex flex-col">
      {/* Dark Outer Bezel Top Bar */}
      <header className="flex items-center justify-between px-3 pb-3 pt-1 text-white">
        <div className="flex items-center gap-2.5">
          <AxentraMark size={26} />
          <span className="text-sm font-semibold tracking-tight">Axentra</span>
          <span className="h-1.5 w-1.5 rounded-full bg-[#37C9D0]" aria-hidden="true" />
          <span className="text-xs text-[#94A3B8]">{portalTitle}</span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={toggleLanguage}
            className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[#1B2B4B] px-3 text-xs font-medium text-[#E2E8F0] transition-colors hover:bg-[#24375E] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#37C9D0]"
          >
            <IconGlobe size={14} />
            <span>{i18n.language === 'id' ? 'ID' : 'EN'}</span>
          </button>
        </div>
      </header>

      {/* Rounded Bright Workspace Sheet */}
      <main className="portal-enter flex-1 rounded-[24px] lg:rounded-[28px] bg-[#F8FAFC] p-5 sm:p-8 lg:p-12 flex items-center justify-center">
        <div className="w-full max-w-5xl grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-center">
          {/* Left Context Column */}
          <div className="lg:col-span-5 space-y-6">
            <div className="inline-flex items-center gap-2 rounded-full border border-[#99F6E4] bg-[#CCFBF1]/70 px-3 py-1 text-xs font-medium text-[#0F766E]">
              <IconShield size={14} />
              <span>{t('portal.brandLabel')}</span>
            </div>

            <div className="space-y-3">
              <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-[#101C36]">
                Client documentation, scoped to your organization
              </h1>
              <p className="text-sm leading-relaxed text-[#5B6784]">
                Access guides specific to your organization, ask the scoped AI assistant, and track Jira Service Management requests in one place.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-3 pt-1">
              <Card tone="sky" className="p-4 flex items-start gap-3">
                <IconCheckCircle size={18} className="mt-0.5 text-[#1D4ED8]" />
                <div>
                  <div className="text-xs font-semibold text-[#101C36]">
                    Single-use 15-minute magic links
                  </div>
                  <p className="mt-0.5 text-xs text-[#44546F]">
                    No passwords to remember or rotate across client teams.
                  </p>
                </div>
              </Card>

              <Card tone="teal" className="p-4 flex items-start gap-3">
                <IconShield size={18} className="mt-0.5 text-[#0F766E]" />
                <div>
                  <div className="text-xs font-semibold text-[#101C36]">
                    Default-deny audience isolation
                  </div>
                  <p className="mt-0.5 text-xs text-[#44546F]">
                    Only Confluence pages labeled for your organization or public guides are visible.
                  </p>
                </div>
              </Card>
            </div>
          </div>

          {/* Right Auth Card */}
          <div className="lg:col-span-7 flex justify-center lg:justify-end">
            <Card className="w-full max-w-md rounded-[22px] p-6 sm:p-8 shadow-[0_8px_24px_rgba(16,28,54,0.06)]">
              {step === 'sent' ? (
                <div className="space-y-5" aria-live="polite">
                  <div className="flex h-12 w-12 items-center justify-center rounded-full bg-[#DCEBFE] text-[#315CEB]">
                    <IconMail size={22} />
                  </div>

                  <div className="space-y-1.5">
                    <h2 className="text-xl font-semibold text-[#101C36]">
                      {t('portal.sentTitle')}
                    </h2>
                    <p className="text-sm leading-relaxed text-[#5B6784]">
                      {t('portal.neutralSentMessage')}
                    </p>
                    <p className="text-xs font-medium text-[#101C36]">{email}</p>
                  </div>

                  <div className="space-y-2.5 pt-1">
                    <Button
                      variant="primary"
                      className="w-full tabular-nums"
                      disabled={countdown > 0}
                      onClick={() => void submitEmail(email)}
                    >
                      {countdown > 0
                        ? t('portal.resendCountdown', { seconds: countdown })
                        : t('portal.resendReady')}
                    </Button>

                    <Button
                      variant="secondary"
                      className="w-full"
                      onClick={() => {
                        setStep('idle');
                        setCountdown(0);
                      }}
                    >
                      {t('portal.differentEmail')}
                    </Button>
                  </div>

                  {USE_MOCK && (
                    <div className="border-t border-[#E2E8F0] pt-4 flex flex-wrap items-center justify-between gap-2 text-xs">
                      <button
                        type="button"
                        onClick={() => navigate(`/portal/${slug}`)}
                        className="font-medium text-[#315CEB] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#315CEB]"
                      >
                        {t('portal.openPortalSession')}
                      </button>
                      <Link
                        to={`/portal/${slug}/invalid-link`}
                        className="text-[#5B6784] hover:text-[#101C36] hover:underline"
                      >
                        {t('portal.testExpiredLink')}
                      </Link>
                    </div>
                  )}
                </div>
              ) : (
                <div className="space-y-5">
                  <div className="space-y-1.5">
                    <h2 className="text-xl font-semibold text-[#101C36]">
                      {t('portal.signInTitle')}
                    </h2>
                    <p className="text-sm text-[#5B6784]">{t('portal.signInSubtitle')}</p>
                  </div>

                  {step === 'error' && errorMessage && (
                    <div
                      role="alert"
                      className="flex items-start gap-2.5 rounded-[12px] border border-[#FECACA] bg-[#FEF2F2] px-3.5 py-3 text-xs text-[#991B1B]"
                    >
                      <IconAlertCircle size={16} className="mt-0.5 shrink-0" />
                      <span>{errorMessage}</span>
                    </div>
                  )}

                  <form onSubmit={handleSubmit} className="space-y-4" noValidate>
                    <Input
                      id="work-email"
                      name="email"
                      type="email"
                      required
                      autoComplete="email"
                      spellCheck={false}
                      label={t('portal.emailLabel')}
                      value={email}
                      onChange={(e) => {
                        setEmail(e.target.value);
                        if (step === 'error') setStep('idle');
                      }}
                      placeholder={t('portal.emailPlaceholder')}
                      leadingIcon={<IconMail size={16} />}
                      disabled={step === 'submitting'}
                    />

                    <Button
                      type="submit"
                      className="w-full"
                      disabled={step === 'submitting'}
                    >
                      {step === 'submitting' ? (
                        <>
                          <Spinner size={16} label="Sending" />
                          <span>{t('portal.sendingLink')}</span>
                        </>
                      ) : (
                        t('portal.sendMagicLink')
                      )}
                    </Button>
                  </form>

                  <p className="rounded-[10px] bg-[#F1F5F9] px-3 py-2.5 text-xs text-[#5B6784]">
                    For your security, this form never confirms whether an email address is registered.
                  </p>

                  {USE_MOCK && (
                    <div className="border-t border-[#E2E8F0] pt-4 flex flex-wrap items-center justify-between gap-2 text-xs">
                      <button
                        type="button"
                        onClick={() => navigate(`/portal/${slug}`)}
                        className="font-medium text-[#315CEB] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#315CEB]"
                      >
                        {t('portal.demoPreview', { name: user.name })}
                      </button>
                      <Link
                        to={`/portal/${slug}/invalid-link`}
                        className="text-[#5B6784] hover:text-[#101C36] hover:underline"
                      >
                        {t('portal.testExpiredLink')}
                      </Link>
                    </div>
                  )}
                </div>
              )}
            </Card>
          </div>
        </div>
      </main>
    </div>
  );
}
