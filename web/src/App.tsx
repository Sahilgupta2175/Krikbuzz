import { Link, Outlet, Route, Routes, useLocation } from 'react-router';
import { loginUrl } from './lib/redirect';
import { useAuth } from './stores/auth';
import { AuthPage } from './pages/AuthPage';
import { MatchCentrePage } from './pages/MatchCentrePage';
import { MatchesPage } from './pages/MatchesPage';
import { NotFoundPage } from './pages/NotFoundPage';

function AuthControls() {
  const user = useAuth((s) => s.user);
  const logout = useAuth((s) => s.logout);
  const { pathname, search } = useLocation();
  // On the login and signup pages the form is the way in; a header link would loop back to them
  if (pathname === '/login' || pathname === '/signup') return null;
  if (!user) {
    return (
      <Link to={loginUrl(pathname + search)} className="inline-flex min-h-11 items-center rounded-sm px-3 text-sm font-medium text-accent hover:bg-surface-2">
        Log in
      </Link>
    );
  }
  return (
    <div className="flex items-center gap-3 text-sm">
      <span className="text-secondary">
        Hi, <span className="text-primary">{user.name}</span>
      </span>
      <button type="button" onClick={logout} className="min-h-11 rounded-sm px-3 text-secondary hover:bg-surface-2">
        Log out
      </button>
    </div>
  );
}

function Layout() {
  return (
    <div className="min-h-dvh bg-canvas text-primary">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded-sm focus:bg-accent focus:px-3 focus:py-2 focus:text-on-accent"
      >
        Skip to content
      </a>
      <header className="flex items-center justify-between border-b border-border-subtle bg-surface-1 px-4 py-3 md:px-6">
        <Link to="/" className="font-display text-2xl font-bold tracking-tight" aria-label="Krikbuzz Live, all matches">
          krik<span className="text-accent">buzz</span>
        </Link>
        <AuthControls />
      </header>
      <Outlet />
    </div>
  );
}

export function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<MatchesPage />} />
        <Route path="match/:id" element={<MatchCentrePage />} />
        <Route path="login" element={<AuthPage mode="login" />} />
        <Route path="signup" element={<AuthPage mode="signup" />} />
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  );
}
