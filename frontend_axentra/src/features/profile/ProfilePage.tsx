import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { updatePreferredLanguage } from '../../api/portalApi';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { Chip } from '../../components/ui/Chip';
import { IconGlobe, IconLogOut, IconShield } from '../../components/ui/Icons';
import { usePortalSession } from '../../context/PortalSessionContext';
import { usePortalSlug } from '../../hooks/usePortalSlug';
import { USE_MOCK } from '../../services/apiClient';

export function ProfilePage() {
  const { t, i18n } = useTranslation();
  const slug = usePortalSlug();
  const navigate = useNavigate();
  const { user, availableUsers, switchUser, logout } = usePortalSession();

  async function handleSignOut() {
    await logout(slug);
    navigate(`/portal/${encodeURIComponent(slug)}/login`);
  }

  function handleLanguageChange(nextLang: 'en' | 'id') {
    void i18n.changeLanguage(nextLang);
    void updatePreferredLanguage(slug, nextLang).catch(() => undefined);
  }

  return (
    <div className="mx-auto w-full max-w-2xl px-4 sm:px-6 py-6 sm:py-8 space-y-6">
      <h1 className="text-2xl sm:text-[28px] font-semibold tracking-tight text-[#101C36]">
        {t('portal.profile.title')}
      </h1>

      <Card className="p-6 space-y-5">
        <div className="flex items-center gap-3.5">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#315CEB] text-sm font-semibold text-white">
            {user.initials}
          </span>
          <div>
            <div className="text-base font-semibold text-[#101C36]">{user.name}</div>
            <div className="text-xs text-[#5B6784]">{user.email}</div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <IconShield size={14} className="text-[#0F766E]" />
          <span className="font-medium text-[#44546F]">{t('portal.profile.orgsLabel')}:</span>
          {user.orgs.map((o) => (
            <span
              key={o.id}
              className="rounded-full bg-[#CCFBF1] px-2.5 py-1 font-medium text-[#0F766E]"
            >
              {o.name}
            </span>
          ))}
        </div>

        <div className="border-t border-[#E2E8F0] pt-4 space-y-2.5">
          <div className="text-xs font-medium text-[#44546F]">
            {t('portal.profile.languageLabel')}
          </div>
          <div className="flex flex-wrap gap-2">
            <Chip
              active={!i18n.language.startsWith('id')}
              onClick={() => handleLanguageChange('en')}
            >
              <IconGlobe size={13} />
              English
            </Chip>
            <Chip
              active={i18n.language.startsWith('id')}
              onClick={() => handleLanguageChange('id')}
            >
              <IconGlobe size={13} />
              Bahasa Indonesia
            </Chip>
          </div>
        </div>

        {USE_MOCK && (
          <div className="border-t border-[#E2E8F0] pt-4 space-y-2.5">
            <div className="space-y-0.5">
              <div className="text-xs font-medium text-[#44546F]">
                {t('portal.profile.demoPersonaLabel')}
              </div>
              <p className="text-xs text-[#5B6784]">
                {t('portal.profile.switchOrgScopeNote')}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              {availableUsers.map((candidate) => (
                <Chip
                  key={candidate.id}
                  active={candidate.id === user.id}
                  onClick={() => switchUser(candidate.id)}
                >
                  {candidate.name}
                </Chip>
              ))}
            </div>
          </div>
        )}

        <div className="border-t border-[#E2E8F0] pt-4">
          <Button
            variant="secondary"
            rounded="full"
            onClick={() => void handleSignOut()}
          >
            <IconLogOut size={15} />
            <span>{t('portal.nav.signOut')}</span>
          </Button>
        </div>
      </Card>
    </div>
  );
}
