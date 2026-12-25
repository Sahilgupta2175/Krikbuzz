import type { ReactNode } from 'react';
import { Link, useLocation } from 'react-router';
import { loginUrl } from '../lib/redirect';
import { useAuth } from '../stores/auth';
import { Wordmark } from './Wordmark';

function Account() {
  const user = useAuth((s) => s.user);
  const { pathname, search } = useLocation();
  // On the login and signup pages the form is the way in; a link would loop back to them
  if (pathname === '/login' || pathname === '/signup') return null;
  if (!user) {
    return (
      <Link to={loginUrl(pathname + search)} className="btn bare">
        Log in
      </Link>
    );
  }
  return (
    <>
      {user.role === 'admin' && (
        <Link to="/admin" className="btn bare max-md:hidden">
          Match control
        </Link>
      )}
      <Link to="/me" className="btn bare">
        <span className="max-w-32 truncate">{user.name}</span>
        <span className="sr-only">, your page and settings</span>
      </Link>
    </>
  );
}

export const TopBar = ({ children, actions, className = '' }: { children?: ReactNode; actions?: ReactNode; className?: string }) => (
  <header className={`topbar ${className}`}>
    <Wordmark />
    {children}
    <div className="flex min-w-0 items-center">
      {actions}
      <Account />
    </div>
  </header>
);
