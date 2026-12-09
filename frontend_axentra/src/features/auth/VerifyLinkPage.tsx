import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Card } from '../../components/ui/Card';
import { AxentraMark } from '../../components/ui/Icons';
import { Spinner } from '../../components/ui/Spinner';
import { usePortalSession } from '../../context/PortalSessionContext';
import { usePortalSlug } from '../../hooks/usePortalSlug';
import { apiFetch, USE_REAL_AUTH_EMAIL } from '../../services/apiClient';

type VerifyResponse = { ok: boolean; email: string; tenantSlug: string };

// Deduplicate single-use token verification across React StrictMode double-effects.
const inFlightVerifications = new Map<string, Promise<VerifyResponse>>();

function verifyTokenOnce(slug: string, token: string): Promise<VerifyResponse> {
  const key = `${slug}:${token}`;
  const existing = inFlightVerifications.get(key);
  if (existing) {
    return existing;
  }

  const request = apiFetch<VerifyResponse>(
    `/portal/${encodeURIComponent(slug)}/auth/verify?token=${encodeURIComponent(token)}`,
    { method: 'GET' },
  ).finally(() => {
    // Allow future retries if the user explicitly clicks the same link again later
    window.setTimeout(() => {
      inFlightVerifications.delete(key);
    }, 3000);
  });

  inFlightVerifications.set(key, request);
  return request;
}

export function VerifyLinkPage() {
  const slug = usePortalSlug();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { portalTitle } = usePortalSession();
  const [statusText, setStatusText] = useState('Verifying your sign-in link...');

  useEffect(() => {
    const token = searchParams.get('token')?.trim() || '';
    if (!token) {
      navigate(`/portal/${slug}/invalid-link`, { replace: true });
      return;
    }

    if (!USE_REAL_AUTH_EMAIL) {
      navigate(`/portal/${slug}`, { replace: true });
      return;
    }

    let cancelled = false;
    verifyTokenOnce(slug, token)
      .then((res) => {
        if (cancelled) return;
        if (res.ok) {
          setStatusText('Sign-in verified. Opening your portal...');
          navigate(`/portal/${slug}`, { replace: true });
        } else {
          navigate(`/portal/${slug}/invalid-link`, { replace: true });
        }
      })
      .catch(() => {
        if (!cancelled) {
          navigate(`/portal/${slug}/invalid-link`, { replace: true });
        }
      });

    return () => {
      cancelled = true;
    };
  }, [navigate, searchParams, slug]);

  return (
    <div className="min-h-screen bg-[#101C36] p-2 sm:p-3 lg:p-4 flex flex-col">
      <header className="flex items-center gap-2.5 px-3 pb-3 pt-1 text-white">
        <AxentraMark size={26} />
        <span className="text-sm font-semibold tracking-tight">Axentra</span>
        <span className="h-1.5 w-1.5 rounded-full bg-[#37C9D0]" aria-hidden="true" />
        <span className="text-xs text-[#94A3B8]">{portalTitle}</span>
      </header>

      <main className="portal-enter flex-1 rounded-[24px] lg:rounded-[28px] bg-[#F8FAFC] p-5 sm:p-8 flex items-center justify-center">
        <Card className="w-full max-w-md rounded-[22px] p-8 text-center space-y-4 shadow-[0_8px_24px_rgba(16,28,54,0.06)]">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#DCEBFE] text-[#315CEB]">
            <Spinner size={22} label="Verifying sign-in link" />
          </div>
          <div className="space-y-1">
            <h1 className="text-lg font-semibold text-[#101C36]">Signing you in</h1>
            <p className="text-sm text-[#5B6784]">{statusText}</p>
          </div>
        </Card>
      </main>
    </div>
  );
}
