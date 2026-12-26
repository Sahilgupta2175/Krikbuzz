import { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router';
import { WicketAlerts } from '../features/live/WicketAlerts';
import { loginUrl } from '../lib/redirect';
import { useAuth } from '../stores/auth';
import type { User } from '../types/api';
import { Icon } from './Icon';

/** Everything that belongs to someone logged in: predictions, alerts, settings, match control for an admin, log out */
function Menu({ user }: { user: User }) {
  const logout = useAuth((s) => s.logout);
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const elsewhere = (e: Event) => !box.current?.contains(e.target as Node) && setOpen(false);
    const esc = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      setOpen(false);
      button.current?.focus();
    };
    document.addEventListener('pointerdown', elsewhere);
    document.addEventListener('focusin', elsewhere);
    document.addEventListener('keydown', esc);
    return () => {
      document.removeEventListener('pointerdown', elsewhere);
      document.removeEventListener('focusin', elsewhere);
      document.removeEventListener('keydown', esc);
    };
  }, [open]);

  const close = () => setOpen(false);
  return (
    <div ref={box}>
      <button ref={button} type="button" className="tool account" aria-expanded={open} aria-controls="account-menu" onClick={() => setOpen(!open)}>
        <span aria-hidden="true" className="initial">
          {user.name.trim().charAt(0).toUpperCase()}
        </span>
        <span className="sr-only">Account, </span>
        <span className="word">{user.name}</span>
        <Icon name="down" size={18} />
      </button>
      {open && (
        <div id="account-menu" className="menu">
          <p className="small soft truncate px-3 pt-2 pb-1">Logged in as {user.name}</p>
          <Link to="/me" onClick={close}>
            <Icon name="predict" /> Your predictions
          </Link>
          <WicketAlerts />
          <Link to="/settings" onClick={close}>
            <Icon name="settings" /> Settings
          </Link>
          {user.role === 'admin' && (
            <Link to="/admin" onClick={close}>
              <Icon name="control" /> Match control
            </Link>
          )}
          <button type="button" onClick={logout}>
            <Icon name="leave" /> Log out
          </button>
        </div>
      )}
    </div>
  );
}

/** The session is read from storage before the first paint, so neither of the two ever flickers into the other */
export function AccountMenu() {
  const user = useAuth((s) => s.user);
  const { pathname, search } = useLocation();
  if (user) return <Menu user={user} />;
  // On the login and signup pages the form is the way in; a link would loop back to them
  if (pathname === '/login' || pathname === '/signup') return null;
  return (
    <Link to={loginUrl(pathname + search)} className="tool solid">
      Log in
    </Link>
  );
}
