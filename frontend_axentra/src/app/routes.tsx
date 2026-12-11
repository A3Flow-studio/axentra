import { Navigate, Route, Routes } from 'react-router-dom';
import { PortalShell } from '../components/layout/PortalShell';
import { InvalidLinkPage } from '../features/auth/InvalidLinkPage';
import { LoginPage } from '../features/auth/LoginPage';
import { VerifyLinkPage } from '../features/auth/VerifyLinkPage';
import { HomePage } from '../features/home/HomePage';
import { SearchPage } from '../features/search/SearchPage';
import { ArticlePage } from '../features/article/ArticlePage';
import { AssistantPage } from '../features/assistant/AssistantPage';
import { RequestsPage } from '../features/requests/RequestsPage';
import { RequestSuccessPage } from '../features/requests/RequestSuccessPage';
import { ProfilePage } from '../features/profile/ProfilePage';

export function AppRoutes() {
  return (
    <Routes>
      <Route path="/portal/:slug/login" element={<LoginPage />} />
      <Route path="/portal/:slug/verify" element={<VerifyLinkPage />} />
      <Route path="/portal/:slug/invalid-link" element={<InvalidLinkPage />} />
      <Route path="/portal/:slug" element={<PortalShell />}>
        <Route index element={<HomePage />} />
        <Route path="search" element={<SearchPage />} />
        <Route path="articles/:id" element={<ArticlePage />} />
        <Route path="assistant" element={<AssistantPage />} />
        <Route path="requests" element={<RequestsPage />} />
        <Route path="requests/new" element={<RequestsPage forceNew />} />
        <Route path="requests/success" element={<RequestSuccessPage />} />
        <Route path="profile" element={<ProfilePage />} />
      </Route>
      <Route path="*" element={<Navigate to="/portal/nusa/login" replace />} />
    </Routes>
  );
}
