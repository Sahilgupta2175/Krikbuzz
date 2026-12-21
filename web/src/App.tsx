import { Link, Outlet, Route, Routes } from 'react-router';
import { MatchCentrePage } from './pages/MatchCentrePage';
import { MatchesPage } from './pages/MatchesPage';
import { NotFoundPage } from './pages/NotFoundPage';

function Layout() {
  return (
    <div className="min-h-dvh bg-canvas text-primary">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded-sm focus:bg-accent focus:px-3 focus:py-2 focus:text-on-accent"
      >
        Skip to content
      </a>
      <header className="flex items-center border-b border-border-subtle bg-surface-1 px-4 py-3 md:px-6">
        <Link to="/" className="font-display text-2xl font-bold tracking-tight" aria-label="Krikbuzz Live, all matches">
          krik<span className="text-accent">buzz</span>
        </Link>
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
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  );
}
