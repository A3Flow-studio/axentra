import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Card } from '../../components/ui/Card';
import { AxentraMark } from '../../components/ui/Icons';
import { Spinner } from '../../components/ui/Spinner';
import { usePortalSession } from '../../context/PortalSessionContext';
import { usePortalSlug } from '../../hooks/usePortalSlug';
import { USE_REAL_AUTH_EMAIL } from '../../services/apiClient';
import { verifyMagicLink, type VerifyLinkResult } from '../../api/authApi';

// Deduplicate single-use token verification across React StrictMode double-effects.
const inFlightVerifications = new Map<string, Promise<VerifyLinkResult>>();

function verifyTokenOnce(slug: string, token: string): Promise<VerifyLinkResult> {
  const key = `${slug}:${token}`;
  const existing = inFlightVerifications.get(key);
  if (existing) {
    return existing;
  }

  const request = verifyMagicLink(slug, token).then(
    (res) => {
      window.setTimeout(() => {
        inFlightVerifications.delete(key);
      }, 3000);
      return res;
    },
    (err) => {
      inFlightVerifications.delete(key);
      throw err;
    }
  );

  inFlightVerifications.set(key, request);
  return request;
}

export function VerifyLinkPage() {
  const { t } = useTranslation();
  const slug = usePortalSlug();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { getPortalTitle, setVerifiedSession } = usePortalSession();
  const [verified, setVerified] = useState(false);

  useEffect(() => {
    const token = searchParams.get('token')?.trim() || '';
    const encodedSlug = encodeURIComponent(slug);
    if (!token) {
      navigate(`/portal/${encodedSlug}/invalid-link`, { replace: true });
      return;
    }

    if (!USE_REAL_AUTH_EMAIL) {
      navigate(`/portal/${encodedSlug}`, { replace: true });
      return;
    }

    let cancelled = false;
    verifyTokenOnce(slug, token)
      .then(async (res) => {
        if (cancelled) return;
        if (res.ok) {
          setVerified(true);
          const resolvedSlug = res.tenantSlug || slug;
          try {
            await setVerifiedSession({
              email: res.email,
              tenantSlug: resolvedSlug,
            });
          } catch {
            // Link token already succeeded and set the session cookie; let PortalShell handle /me.
          }
          if (!cancelled) {
            navigate(`/portal/${encodeURIComponent(resolvedSlug)}`, { replace: true });
          }
        } else {
          navigate(`/portal/${encodedSlug}/invalid-link`, { replace: true });
        }
      })
      .catch(() => {
        if (!cancelled) {
          navigate(`/portal/${encodedSlug}/invalid-link`, { replace: true });
        }
      });

    return () => {
      cancelled = true;
    };
  }, [navigate, searchParams, slug, setVerifiedSession]);

  const portalTitle = getPortalTitle(slug);

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#101C36] flex flex-col">
      <header className="border-b border-[#E2E8F0] bg-white">
        <div className="mx-auto flex h-16 max-w-5xl items-center gap-2.5 px-4 sm:px-6">
          <AxentraMark size={28} />
          <span className="text-sm font-semibold tracking-tight text-[#101C36]">Axentra</span>
          <span className="h-1 w-1 rounded-full bg-[#37C9D0]" aria-hidden="true" />
          <span className="text-xs font-medium text-[#5B6784]">{portalTitle}</span>
        </div>
      </header>

      <main className="portal-enter flex-1 p-5 sm:p-8 flex items-center justify-center">
        <Card className="w-full max-w-md p-8 text-center shadow-[0_10px_28px_rgba(16,28,54,0.06)] space-y-4">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#DCEBFE] text-[#315CEB]">
            <Spinner size={22} label={t('portal.verifyingTitle')} />
          </div>
          <div className="space-y-1" aria-live="polite">
            <h1 className="text-lg font-semibold text-[#101C36]">
              {t('portal.verifyingTitle')}
            </h1>
            <p className="text-sm text-[#5B6784]">
              {verified ? t('portal.verifyingDone') : t('portal.verifyingBody')}
            </p>
          </div>
        </Card>
      </main>
    </div>
  );
}
