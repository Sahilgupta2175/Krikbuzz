import type { ReactNode } from 'react';
import { Link, useLocation } from 'react-router';
import { loginUrl } from '../lib/redirect';
import { useAuth } from '../stores/auth';
import { Wordmark } from './Wordmark';

function Account() {
  const user = useAuth((s) => s.user);
  const logout = useAuth((s) => s.logout);
  const { pathname, search } = useLocation();
  // On the login and signup pages the form is the way in; a header link would loop back to them
  if (pathname === '/login' || pathname === '/signup') return null;
  if (!user) {
    return (
      <Link to={loginUrl(pathname + search)} className="link tap text-sm">
        Log in
      </Link>
    );
  }
  return (
    <div className="flex items-center gap-3 text-sm whitespace-nowrap sm:gap-4">
      {user.role === 'admin' && (
        <Link to="/admin" className="link tap">
          Admin
        </Link>
      )}
      <span className="hidden max-w-40 truncate text-quiet tab:inline">
        Hi, <span className="font-bold text-ink">{user.name}</span>
      </span>
      <button type="button" onClick={logout} className="link tap">
        Log out
      </button>
    </div>
  );
}

type Props = {
  /** Which match this is, next to the wordmark. The first thing to go on a narrow screen. */
  meta?: ReactNode;
  actions?: ReactNode;
  /** A bar is fixed to the bottom of a phone screen: leave room for it under the footer */
  docked?: boolean;
  note?: ReactNode;
  children: ReactNode;
};

// The sheet every screen is printed on: masthead, one ruled column, footer
export function Page({ meta, actions, docked = false, note, children }: Props) {
  return (
    <div className="wrap flex min-h-dvh flex-col">
      <header className="flex h-[62px] shrink-0 items-center justify-between gap-3 border-b-2 border-ink tab:h-[76px]">
        <Wordmark />
        <div className="flex min-w-0 items-center gap-3 sm:gap-4 desk:gap-6">
          {meta && <p className="kicker hidden truncate border-r border-rule pr-6 text-quiet desk:block">{meta}</p>}
          {actions}
          <Account />
        </div>
      </header>
      {children}
      <footer
        className={`mt-auto flex flex-wrap justify-between gap-x-6 gap-y-1 border-t border-rule pt-3.5 text-[13px] text-quiet ${docked ? 'pb-[calc(84px+env(safe-area-inset-bottom))] tab:pb-6' : 'pb-6'}`}
      >
        <p>Simulated league. The teams and players are fictional.</p>
        {note}
      </footer>
    </div>
  );
}
