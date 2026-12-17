import { Suspense, lazy } from 'react';
import { Route, Routes } from 'react-router-dom';
import { PortalShell } from '../components/layout/PortalShell';
import { Spinner } from '../components/ui/Spinner';
import { PortalTenantGuard } from '../features/auth/PortalTenantGuard';

const LandingPage = lazy(() =>
  import('../features/landing/LandingPage').then((m) => ({ default: m.LandingPage }))
);
const LoginPage = lazy(() =>
  import('../features/auth/LoginPage').then((m) => ({ default: m.LoginPage }))
);
const VerifyLinkPage = lazy(() =>
  import('../features/auth/VerifyLinkPage').then((m) => ({ default: m.VerifyLinkPage }))
);
const InvalidLinkPage = lazy(() =>
  import('../features/auth/InvalidLinkPage').then((m) => ({ default: m.InvalidLinkPage }))
);
const PortalNotFoundPage = lazy(() =>
  import('../features/auth/PortalNotFoundPage').then((m) => ({ default: m.PortalNotFoundPage }))
);
const HomePage = lazy(() =>
  import('../features/home/HomePage').then((m) => ({ default: m.HomePage }))
);
const SearchPage = lazy(() =>
  import('../features/search/SearchPage').then((m) => ({ default: m.SearchPage }))
);
const ArticlePage = lazy(() =>
  import('../features/article/ArticlePage').then((m) => ({ default: m.ArticlePage }))
);
const AssistantPage = lazy(() =>
  import('../features/assistant/AssistantPage').then((m) => ({ default: m.AssistantPage }))
);
const RequestsPage = lazy(() =>
  import('../features/requests/RequestsPage').then((m) => ({ default: m.RequestsPage }))
);
const RequestSuccessPage = lazy(() =>
  import('../features/requests/RequestSuccessPage').then((m) => ({
    default: m.RequestSuccessPage,
  }))
);
const ProfilePage = lazy(() =>
  import('../features/profile/ProfilePage').then((m) => ({ default: m.ProfilePage }))
);

function RouteFallback() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-[#EAEFF7] text-[#315CEB]">
      <Spinner size={28} />
    </div>
  );
}

export function AppRoutes() {
  return (
    <Suspense fallback={<RouteFallback />}>
      <Routes>
        <Route path="/" element={<LandingPage />} />
        <Route path="/portal/:slug" element={<PortalTenantGuard />}>
          <Route path="login" element={<LoginPage />} />
          <Route path="verify" element={<VerifyLinkPage />} />
          <Route path="invalid-link" element={<InvalidLinkPage />} />
          <Route element={<PortalShell />}>
            <Route index element={<HomePage />} />
            <Route path="search" element={<SearchPage />} />
            <Route path="articles/:id" element={<ArticlePage />} />
            <Route path="assistant" element={<AssistantPage />} />
            <Route path="requests" element={<RequestsPage />} />
            <Route path="requests/new" element={<RequestsPage forceNew />} />
            <Route path="requests/success" element={<RequestSuccessPage />} />
            <Route path="profile" element={<ProfilePage />} />
          </Route>
        </Route>
        <Route path="*" element={<PortalNotFoundPage variant="page" />} />
      </Routes>
    </Suspense>
  );
}
