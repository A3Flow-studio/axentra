import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { getPublicPortalInfo } from '../../api/authApi';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import {
  AxentraMark,
  IconAlertCircle,
  IconBook,
  IconCheckCircle,
  IconGlobe,
  IconShield,
  IconSparkles,
} from '../../components/ui/Icons';
import { Spinner } from '../../components/ui/Spinner';
import { ApiError } from '../../services/apiClient';

function extractSlugFromInput(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  let pathPart = trimmed;
  if (/^https?:\/\//i.test(trimmed)) {
    try {
      pathPart = new URL(trimmed).pathname;
    } catch {
      pathPart = trimmed;
    }
  } else {
    const pathOnly = trimmed.split(/[?#]/)[0];
    const portalIdx = pathOnly.toLowerCase().indexOf('/portal/');
    pathPart = portalIdx >= 0 ? pathOnly.slice(portalIdx) : pathOnly;
  }
  const cleanPath = pathPart.split(/[?#]/)[0].replace(/^\/+/, '');
  const withoutPortal = cleanPath.toLowerCase().startsWith('portal/')
    ? cleanPath.slice('portal/'.length)
    : cleanPath;
  const firstSegment = withoutPortal.split('/')[0] || '';
  try {
    return decodeURIComponent(firstSegment).trim().toLowerCase();
  } catch {
    return firstSegment.trim().toLowerCase();
  }
}

function isValidPortalSlug(slug: string): boolean {
  if (!slug || slug.length > 64) return false;
  if (slug.startsWith('-') || slug.endsWith('-')) return false;
  let prevHyphen = false;
  for (let i = 0; i < slug.length; i += 1) {
    const ch = slug[i];
    const isAlpha = ch >= 'a' && ch <= 'z';
    const isDigit = ch >= '0' && ch <= '9';
    if (isAlpha || isDigit) {
      prevHyphen = false;
      continue;
    }
    if (ch === '-' && !prevHyphen) {
      prevHyphen = true;
      continue;
    }
    return false;
  }
  return true;
}

export function LandingPage() {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();

  const [slugInput, setSlugInput] = useState('');
  const [checking, setChecking] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  function toggleLanguage() {
    void i18n.changeLanguage(i18n.language.startsWith('id') ? 'en' : 'id');
  }

  async function handleLaunch(e: FormEvent) {
    e.preventDefault();
    const cleaned = extractSlugFromInput(slugInput);
    if (!cleaned) {
      setErrorMsg(t('portal.landing.slugRequired'));
      return;
    }
    if (!isValidPortalSlug(cleaned)) {
      setErrorMsg(t('portal.landing.slugInvalid'));
      return;
    }

    setChecking(true);
    setErrorMsg('');
    try {
      const info = await getPublicPortalInfo(cleaned);
      navigate(`/portal/${encodeURIComponent(info.slug)}/login`);
    } catch (err) {
      if (err instanceof ApiError && err.status === 404) {
        setErrorMsg(t('portal.landing.slugNotFound', { slug: cleaned }));
      } else {
        setErrorMsg(t('portal.landing.connectionError'));
      }
    } finally {
      setChecking(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#101C36] flex flex-col">
      <header className="border-b border-[#E2E8F0] bg-white">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <div className="flex items-center gap-2.5">
            <AxentraMark size={28} />
            <span className="text-sm font-semibold tracking-tight text-[#101C36]">Axentra</span>
            <span className="h-1 w-1 rounded-full bg-[#37C9D0]" aria-hidden="true" />
            <span className="text-xs font-medium text-[#5B6784]">{t('portal.brandLabel')}</span>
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

      <main className="portal-enter flex-1 px-4 sm:px-6 py-10 sm:py-16">
        <div className="mx-auto max-w-6xl space-y-12">
          <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-center">
            {/* Hero Summary */}
            <div className="lg:col-span-7 space-y-5">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#BFDBFE] bg-[#EFF6FF] px-3 py-1 text-xs font-semibold text-[#1D4ED8]">
                <IconShield size={13} />
                <span>{t('portal.landing.badge')}</span>
              </span>

              <h1 className="text-3xl sm:text-4xl font-semibold tracking-tight text-[#101C36] leading-tight">
                {t('portal.landing.heroTitle')}
              </h1>

              <p className="max-w-2xl text-sm sm:text-base leading-relaxed text-[#44546F]">
                {t('portal.landing.heroSubtitle')}
              </p>

              <div className="grid grid-cols-1 gap-3 pt-2 sm:grid-cols-3">
                <Card tone="sky" className="p-4 space-y-1.5">
                  <IconBook size={17} className="text-[#1D4ED8]" />
                  <h2 className="text-xs font-semibold text-[#101C36]">
                    {t('portal.landing.feature1Title')}
                  </h2>
                  <p className="text-xs leading-relaxed text-[#44546F]">
                    {t('portal.landing.feature1Body')}
                  </p>
                </Card>

                <Card tone="teal" className="p-4 space-y-1.5">
                  <IconCheckCircle size={17} className="text-[#0F766E]" />
                  <h2 className="text-xs font-semibold text-[#101C36]">
                    {t('portal.landing.feature2Title')}
                  </h2>
                  <p className="text-xs leading-relaxed text-[#44546F]">
                    {t('portal.landing.feature2Body')}
                  </p>
                </Card>

                <Card tone="sky" className="p-4 space-y-1.5">
                  <IconSparkles size={17} className="text-[#315CEB]" />
                  <h2 className="text-xs font-semibold text-[#101C36]">
                    {t('portal.landing.feature3Title')}
                  </h2>
                  <p className="text-xs leading-relaxed text-[#44546F]">
                    {t('portal.landing.feature3Body')}
                  </p>
                </Card>
              </div>
            </div>

            {/* Workspace Portal Launcher */}
            <div className="lg:col-span-5 flex justify-center lg:justify-end">
              <Card className="w-full max-w-md p-6 sm:p-8 shadow-[0_10px_28px_rgba(16,28,54,0.06)]">
                <div className="space-y-5">
                  <div className="space-y-1.5">
                    <h2 className="text-xl font-semibold text-[#101C36]">
                      {t('portal.landing.cardLauncherTitle')}
                    </h2>
                    <p className="text-sm text-[#5B6784]">{t('portal.landing.cardLauncherBody')}</p>
                  </div>

                  {errorMsg && (
                    <div
                      role="alert"
                      className="flex items-start gap-2.5 rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-3.5 py-3 text-xs text-[#991B1B]"
                    >
                      <IconAlertCircle size={16} className="mt-0.5 shrink-0" />
                      <span>{errorMsg}</span>
                    </div>
                  )}

                  <form onSubmit={(e) => void handleLaunch(e)} className="space-y-4" noValidate>
                    <div className="space-y-1.5">
                      <label htmlFor="workspace-slug" className="block text-sm font-medium text-[#101C36]">
                        {t('portal.landing.slugLabel')}
                      </label>
                      <div className="flex items-center overflow-hidden rounded-[12px] border border-[#8592A6] bg-white focus-within:border-[#315CEB] focus-within:ring-2 focus-within:ring-[#315CEB]">
                        <span className="select-none border-r border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2.5 font-mono text-xs text-[#5B6784]">
                          /portal/
                        </span>
                        <input
                          id="workspace-slug"
                          name="slug"
                          type="text"
                          spellCheck={false}
                          autoComplete="off"
                          value={slugInput}
                          onChange={(e) => {
                            setSlugInput(e.target.value);
                            if (errorMsg) setErrorMsg('');
                          }}
                          placeholder={t('portal.landing.slugPlaceholder')}
                          disabled={checking}
                          className="min-h-11 w-full min-w-0 bg-transparent px-3 py-2.5 font-mono text-sm text-[#101C36] placeholder:font-sans placeholder:text-[#5B6784] focus:outline-none"
                        />
                      </div>
                      <p className="text-xs text-[#5B6784]">{t('portal.landing.slugHint')}</p>
                    </div>

                    <Button
                      type="submit"
                      rounded="full"
                      className="w-full"
                      disabled={checking}
                    >
                      {checking ? (
                        <>
                          <Spinner size={16} label={t('portal.landing.checking')} />
                          <span>{t('portal.landing.checking')}</span>
                        </>
                      ) : (
                        t('portal.landing.openPortal')
                      )}
                    </Button>
                  </form>
                </div>
              </Card>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
