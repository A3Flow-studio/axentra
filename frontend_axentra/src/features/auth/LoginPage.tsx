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
import { demoLogin, getDemoPersonas, requestMagicLink, type DemoPersona } from '../../api/authApi';
import { ApiError, USE_MOCK } from '../../services/apiClient';
import type { MagicLinkResult } from '../../types/portal';
import { getFriendlyErrorMessage } from '../../utils/friendlyError';
import { isValidWorkEmail } from '../../utils/portalHelpers';

type AuthStep = 'idle' | 'submitting' | 'sent' | 'error';

export function LoginPage() {
  const { t, i18n } = useTranslation();
  const slug = usePortalSlug();
  const navigate = useNavigate();
  const { user, getPortalTitle, setVerifiedSession } = usePortalSession();

  const [email, setEmail] = useState('');
  const [step, setStep] = useState<AuthStep>('idle');
  const [errorSource, setErrorSource] = useState<'field' | 'server' | null>(null);
  const [errorMessage, setErrorMessage] = useState('');
  const [isRateLimited, setIsRateLimited] = useState(false);
  const [countdown, setCountdown] = useState(0);
  const [personas, setPersonas] = useState<DemoPersona[]>([]);
  const [demoSigningInAs, setDemoSigningInAs] = useState<string | null>(null);
  const [demoError, setDemoError] = useState('');

  // Demo portals list sample clients so reviewers can sign in without a reachable mailbox.
  useEffect(() => {
    let cancelled = false;
    getDemoPersonas(slug)
      .then((list) => {
        if (!cancelled) setPersonas(list);
      })
      .catch(() => {
        if (!cancelled) setPersonas([]);
      });
    return () => {
      cancelled = true;
    };
  }, [slug]);

  async function signInAsPersona(persona: DemoPersona) {
    setDemoSigningInAs(persona.email);
    setDemoError('');
    try {
      const res = await demoLogin(slug, persona.email);
      const resolvedSlug = res.tenantSlug || slug;
      await setVerifiedSession({ email: res.email, tenantSlug: resolvedSlug });
      navigate(`/portal/${encodeURIComponent(resolvedSlug)}`, { replace: true });
    } catch {
      setDemoError(t('portal.demoAccessError'));
      setDemoSigningInAs(null);
    }
  }

  useEffect(() => {
    if (countdown <= 0) return;
    const timer = window.setInterval(() => {
      setCountdown((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [countdown > 0]);

  useEffect(() => {
    if (isRateLimited && countdown === 0) {
      setIsRateLimited(false);
      setErrorSource(null);
      setErrorMessage('');
      setStep((prev) => (prev === 'error' ? 'idle' : prev));
    }
  }, [isRateLimited, countdown]);

  async function submitEmail(targetEmail: string) {
    const cleanedTarget = targetEmail.trim();
    if (!cleanedTarget) return;
    setStep('submitting');
    setErrorSource(null);
    setErrorMessage('');
    setIsRateLimited(false);
    try {
      const res: MagicLinkResult = await requestMagicLink(slug, cleanedTarget, i18n.language);
      setCountdown(res.retryAfterSec ?? 60);
      setStep('sent');
    } catch (err) {
      setErrorSource('server');
      if (err instanceof ApiError && err.status === 429) {
        const seconds = err.retryAfterSec ?? 60;
        setCountdown(seconds);
        setIsRateLimited(true);
        setErrorMessage('');
      } else {
        setErrorMessage(getFriendlyErrorMessage(err, t, { context: 'login' }));
      }
      setStep('error');
    }
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (step === 'submitting' || (isRateLimited && countdown > 0)) return;
    const cleaned = email.trim();
    if (!cleaned) {
      setIsRateLimited(false);
      setErrorSource('field');
      setErrorMessage(t('portal.emailRequiredError'));
      setStep('error');
      return;
    }
    if (!isValidWorkEmail(cleaned)) {
      setIsRateLimited(false);
      setErrorSource('field');
      setErrorMessage(t('portal.emailInvalidError'));
      setStep('error');
      return;
    }
    void submitEmail(cleaned);
  }

  function toggleLanguage() {
    void i18n.changeLanguage(i18n.language.startsWith('id') ? 'en' : 'id');
  }

  const portalTitle = getPortalTitle(slug);
  const encodedSlug = encodeURIComponent(slug);
  const serverAlertText =
    isRateLimited && countdown > 0
      ? t('portal.rateLimited', { seconds: countdown })
      : errorSource === 'server'
        ? errorMessage
        : '';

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
            onClick={toggleLanguage}
            aria-label={t('portal.toggleLanguage')}
            className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-[#8592A6] bg-white px-3 text-xs font-semibold text-[#101C36] transition-colors hover:bg-[#F1F5F9] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#315CEB]"
          >
            <IconGlobe size={14} className="text-[#5B6784]" />
            <span>{i18n.language.startsWith('id') ? 'ID' : 'EN'}</span>
          </button>
        </div>
      </header>

      <main className="portal-enter flex-1 px-4 sm:px-6 py-8 sm:py-12 flex items-center justify-center">
        <div className="w-full max-w-5xl grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-center">
          {/* Left Context Column */}
          <div className="lg:col-span-5 space-y-5">
            <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-[#101C36]">
              {t('portal.signInTitle')}
            </h1>
            <p className="text-sm leading-relaxed text-[#44546F]">
              {t('portal.signInSubtitle')}
            </p>

            <div className="grid grid-cols-1 gap-3 pt-1">
              <Card tone="sky" className="p-4 flex items-start gap-3">
                <IconCheckCircle size={18} className="mt-0.5 shrink-0 text-[#1D4ED8]" />
                <div>
                  <div className="text-xs font-semibold text-[#101C36]">
                    {t('portal.login.card1Title')}
                  </div>
                  <p className="mt-0.5 text-xs text-[#44546F]">
                    {t('portal.login.card1Body')}
                  </p>
                </div>
              </Card>

              <Card tone="teal" className="p-4 flex items-start gap-3">
                <IconShield size={18} className="mt-0.5 shrink-0 text-[#0F766E]" />
                <div>
                  <div className="text-xs font-semibold text-[#101C36]">
                    {t('portal.login.card2Title')}
                  </div>
                  <p className="mt-0.5 text-xs text-[#44546F]">
                    {t('portal.login.card2Body')}
                  </p>
                </div>
              </Card>
            </div>
          </div>

          {/* Right Auth Card */}
          <div className="lg:col-span-7 flex justify-center lg:justify-end">
            <Card className="w-full max-w-md p-6 sm:p-8 shadow-[0_10px_28px_rgba(16,28,54,0.06)]">
              {step === 'sent' ? (
                <div className="space-y-5" aria-live="polite">
                  <div className="flex h-12 w-12 items-center justify-center rounded-full bg-[#DCEBFE] text-[#315CEB]">
                    <IconMail size={22} />
                  </div>

                  <div className="space-y-1.5">
                    <h2 className="text-xl font-semibold text-[#101C36]">
                      {t('portal.sentTitle')}
                    </h2>
                    <p className="text-sm leading-relaxed text-[#44546F]">
                      {t('portal.neutralSentMessage')}
                    </p>
                    <p className="text-xs font-semibold text-[#101C36]">{email}</p>
                  </div>

                  <div className="space-y-2.5 pt-1">
                    <Button
                      variant="primary"
                      rounded="full"
                      className="w-full tabular-nums"
                      disabled={countdown > 0}
                      onClick={() => void submitEmail(email.trim())}
                    >
                      {countdown > 0
                        ? t('portal.resendCountdown', { seconds: countdown })
                        : t('portal.resendReady')}
                    </Button>

                    <Button
                      variant="secondary"
                      rounded="full"
                      className="w-full"
                      onClick={() => {
                        setStep('idle');
                        setCountdown(0);
                      }}
                    >
                      {t('portal.differentEmail')}
                    </Button>
                  </div>

                  <p className="rounded-xl bg-[#F1F5F9] px-3.5 py-2.5 text-xs text-[#44546F]">
                    {t('portal.sentHelpNote')}
                  </p>

                  {USE_MOCK && (
                    <div className="border-t border-[#E2E8F0] pt-4 flex flex-wrap items-center justify-between gap-2 text-xs">
                      <button
                        type="button"
                        onClick={() => navigate(`/portal/${encodedSlug}`)}
                        className="min-h-6 font-medium text-[#315CEB] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#315CEB] rounded"
                      >
                        {t('portal.openPortalSession')}
                      </button>
                      <Link
                        to={`/portal/${encodedSlug}/invalid-link`}
                        className="min-h-6 inline-flex items-center text-[#5B6784] hover:text-[#101C36] hover:underline rounded"
                      >
                        {t('portal.testExpiredLink')}
                      </Link>
                    </div>
                  )}
                </div>
              ) : (
                <div className="space-y-5">
                  <div className="space-y-1">
                    <h2 className="text-xl font-semibold text-[#101C36]">
                      {t('portal.brandLabel')}
                    </h2>
                    <p className="text-sm text-[#5B6784]">{t('portal.signInSubtitle')}</p>
                  </div>

                  {step === 'error' && serverAlertText && (
                    <div
                      role="alert"
                      className="flex items-start gap-2.5 rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-3.5 py-3 text-xs text-[#991B1B]"
                    >
                      <IconAlertCircle size={16} className="mt-0.5 shrink-0" />
                      <span>{serverAlertText}</span>
                    </div>
                  )}

                  {personas.length > 0 && (
                    <div className="space-y-3 rounded-xl border border-[#BFDBFE] bg-[#EFF6FF] p-4">
                      <div className="space-y-0.5">
                        <h3 className="text-sm font-semibold text-[#101C36]">
                          {t('portal.demoAccessTitle')}
                        </h3>
                        <p className="text-xs text-[#44546F]">{t('portal.demoAccessBody')}</p>
                      </div>
                      {demoError && (
                        <p role="alert" className="text-xs text-[#991B1B]">
                          {demoError}
                        </p>
                      )}
                      <ul className="space-y-2">
                        {personas.map((persona) => (
                          <li key={persona.email}>
                            <button
                              type="button"
                              onClick={() => void signInAsPersona(persona)}
                              disabled={demoSigningInAs !== null}
                              className="flex w-full items-center justify-between gap-3 rounded-lg border border-[#BFDBFE] bg-white px-3 py-2 text-left transition-colors hover:bg-[#F8FAFC] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#315CEB] disabled:cursor-not-allowed disabled:opacity-60"
                            >
                              <span className="min-w-0">
                                <span className="block truncate text-sm font-medium text-[#101C36]">
                                  {persona.name}
                                </span>
                                {persona.orgNames.length > 0 && (
                                  <span className="block truncate text-xs text-[#5B6784]">
                                    {t('portal.demoAccessOrgs', { orgs: persona.orgNames.join(', ') })}
                                  </span>
                                )}
                              </span>
                              {demoSigningInAs === persona.email && (
                                <Spinner size={16} label={t('portal.demoAccessSigningIn')} />
                              )}
                            </button>
                          </li>
                        ))}
                      </ul>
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
                      error={step === 'error' && errorSource === 'field' ? errorMessage : undefined}
                      value={email}
                      onChange={(e) => {
                        setEmail(e.target.value);
                        if (step === 'error' && !isRateLimited) {
                          setStep('idle');
                          setErrorSource(null);
                          setErrorMessage('');
                        }
                      }}
                      placeholder={t('portal.emailPlaceholder')}
                      leadingIcon={<IconMail size={16} />}
                      disabled={step === 'submitting'}
                    />

                    <Button
                      type="submit"
                      rounded="full"
                      className="w-full"
                      disabled={step === 'submitting' || (isRateLimited && countdown > 0)}
                    >
                      {step === 'submitting' ? (
                        <>
                          <Spinner size={16} label={t('portal.sendingLink')} />
                          <span>{t('portal.sendingLink')}</span>
                        </>
                      ) : (
                        t('portal.sendMagicLink')
                      )}
                    </Button>
                  </form>

                  {USE_MOCK && (
                    <div className="border-t border-[#E2E8F0] pt-4 flex flex-wrap items-center justify-between gap-2 text-xs">
                      <button
                        type="button"
                        onClick={() => navigate(`/portal/${encodedSlug}`)}
                        className="min-h-6 font-medium text-[#315CEB] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#315CEB] rounded"
                      >
                        {t('portal.demoPreview', { name: user.name })}
                      </button>
                      <Link
                        to={`/portal/${encodedSlug}/invalid-link`}
                        className="min-h-6 inline-flex items-center text-[#5B6784] hover:text-[#101C36] hover:underline rounded"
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
