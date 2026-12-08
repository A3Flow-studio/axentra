import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { Chip } from '../../components/ui/Chip';
import { IconGlobe, IconLogOut, IconShield } from '../../components/ui/Icons';
import { usePortalSession } from '../../context/PortalSessionContext';
import { usePortalSlug } from '../../hooks/usePortalSlug';

export function ProfilePage() {
  const { i18n } = useTranslation();
  const slug = usePortalSlug();
  const navigate = useNavigate();
  const { user, availableUsers, switchUser } = usePortalSession();

  return (
    <div className="p-5 sm:p-7 max-w-2xl space-y-5">
      <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-[#101C36]">
        Profile and preferences
      </h1>

      <Card className="p-5 space-y-4">
        <div>
          <div className="text-sm font-semibold text-[#101C36]">{user.name}</div>
          <div className="text-xs text-[#5B6784]">{user.email}</div>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <IconShield size={14} className="text-[#0F766E]" />
          <span className="text-[#44546F]">Organizations:</span>
          {user.orgs.map((o) => (
            <span
              key={o.id}
              className="rounded-full bg-[#CCFBF1] px-2.5 py-1 font-medium text-[#0F766E]"
            >
              {o.name} (aud-org-{o.code})
            </span>
          ))}
        </div>

        <div className="border-t border-[#E2E8F0] pt-4 space-y-2">
          <div className="text-xs font-medium text-[#44546F]">Language</div>
          <div className="flex gap-2">
            <Chip
              active={i18n.language !== 'id'}
              onClick={() => void i18n.changeLanguage('en')}
            >
              <IconGlobe size={13} />
              English
            </Chip>
            <Chip
              active={i18n.language === 'id'}
              onClick={() => void i18n.changeLanguage('id')}
            >
              <IconGlobe size={13} />
              Bahasa Indonesia
            </Chip>
          </div>
        </div>

        <div className="border-t border-[#E2E8F0] pt-4 space-y-2">
          <div className="text-xs font-medium text-[#44546F]">Demo persona</div>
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

        <div className="border-t border-[#E2E8F0] pt-4">
          <Button
            variant="secondary"
            rounded="full"
            onClick={() => navigate(`/portal/${slug}/login`)}
          >
            <IconLogOut size={15} />
            <span>Sign out</span>
          </Button>
        </div>
      </Card>
    </div>
  );
}
