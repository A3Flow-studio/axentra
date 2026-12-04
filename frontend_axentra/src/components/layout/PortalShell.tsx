import { Link, Outlet } from 'react-router-dom';
import { usePortalSlug } from '../../hooks/usePortalSlug';

export function PortalShell() {
  const slug = usePortalSlug();

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="sticky top-0 z-10 border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-4 py-3">
          <Link
            to={`/portal/${slug}`}
            className="text-lg font-semibold tracking-tight text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
          >
            Axentra Portal
          </Link>
          <nav aria-label="Portal navigation" className="flex items-center gap-4 text-sm">
            <Link to={`/portal/${slug}/search`} className="hover:text-blue-600">
              Search
            </Link>
            <Link to={`/portal/${slug}/assistant`} className="hover:text-blue-600">
              Assistant
            </Link>
            <Link to={`/portal/${slug}/requests`} className="hover:text-blue-600">
              Requests
            </Link>
            <Link to={`/portal/${slug}/profile`} className="hover:text-blue-600">
              Profile
            </Link>
          </nav>
        </div>
      </header>
      <main id="main-content" className="mx-auto max-w-5xl px-4 py-8">
        <Outlet />
      </main>
    </div>
  );
}
