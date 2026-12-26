import { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router';
import { loginUrl, signupUrl } from '../lib/redirect';
import { useAuth } from '../stores/auth';
import { Icon } from './Icon';

/** Who you are, and everything that belongs to you: predictions, settings, match control for an admin, log out */
export function AccountMenu() {
  const user = useAuth((s) => s.user);
  const logout = useAuth((s) => s.logout);
  const { pathname, search } = useLocation();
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

  // On the login and signup pages the form is the way in; a link would loop back to them
  const signingIn = pathname === '/login' || pathname === '/signup';
  const here = pathname + search;
  const close = () => setOpen(false);
  return (
    <>
      {user?.role === 'admin' && (
        <Link to="/admin" className="tool control">
          <Icon name="control" />
          <span className="word">Match control</span>
        </Link>
      )}
      {!user && !signingIn && (
        <Link to={loginUrl(here)} className="tool solid login">
          Log in
        </Link>
      )}
      <div ref={box}>
        <button ref={button} type="button" className="tool account" aria-expanded={open} aria-controls="account-menu" onClick={() => setOpen(!open)}>
          {user ? (
            <span aria-hidden="true" className="initial">
              {user.name.trim().charAt(0).toUpperCase()}
            </span>
          ) : (
            <Icon name="person" />
          )}
          <span className="sr-only">Account{user && ', '}</span>
          {user && <span className="word">{user.name}</span>}
          <Icon name="down" size={18} />
        </button>
        {open && (
          <div id="account-menu" className="menu">
            {user ? (
              <>
                <p className="small soft truncate px-3 pt-2 pb-1">Logged in as {user.name}</p>
                <Link to="/me" onClick={close}>
                  <Icon name="predict" /> Your predictions
                </Link>
              </>
            ) : (
              !signingIn && (
                <>
                  <Link to={loginUrl(here)} onClick={close}>
                    <Icon name="person" /> Log in to your account
                  </Link>
                  <Link to={signupUrl(here)} onClick={close}>
                    <Icon name="add" /> Create an account
                  </Link>
                </>
              )
            )}
            <Link to="/settings" onClick={close}>
              <Icon name="settings" /> Settings
            </Link>
            {user?.role === 'admin' && (
              <Link to="/admin" onClick={close}>
                <Icon name="control" /> Match control
              </Link>
            )}
            {user && (
              <button
                type="button"
                onClick={() => {
                  close();
                  logout();
                }}
              >
                <Icon name="leave" /> Log out
              </button>
            )}
          </div>
        )}
      </div>
    </>
  );
}
