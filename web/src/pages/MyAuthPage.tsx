import { useMutation } from '@tanstack/react-query';
import { useEffect, useState, type FormEvent } from 'react';
import { Link, Navigate, useLocation, useSearchParams } from 'react-router';
import { Banner } from '../components/Banner';
import { Field } from '../components/Field';
import { Page } from '../components/Page';
import { ApiError, apiPost } from '../lib/api';
import { forgetMyAuth, startedMyAuth } from '../lib/myauth';
import { loginUrl, safeNext } from '../lib/redirect';
import { useTitle } from '../lib/use-title';
import { useAuth } from '../stores/auth';
import type { MyAuthResponse } from '../types/api';

const EXPIRED = 'This sign-in took too long, or it began in another tab or browser. Please start again.';
const FAILED = 'Signing in with MyAuth did not work. Try again in a minute, or use your email and password.';
const MESSAGE = new Map([
  ['access_denied', 'You cancelled the sign-in. MyAuth told us nothing.'],
  ['login_expired', EXPIRED],
  ['SIGN_IN_EXPIRED', EXPIRED],
  ['EMAIL_TAKEN', 'This email address already belongs to another account. Log in the way you did before.'],
  ['RATE_LIMITED', 'Too many attempts. Wait a minute and try again.'],
  ['INVALID_CREDENTIALS', 'That is not the password of this account.'],
]);
const explain = (code: string) => MESSAGE.get(code) ?? FAILED;

/** Where the browser lands when MyAuth sends it back: turns the code in the address into a session */
export function MyAuthPage() {
  const [params] = useSearchParams();
  const code = new URLSearchParams(useLocation().hash.slice(1)).get('code');
  const [started] = useState(startedMyAuth);
  const next = safeNext(started?.next ?? null);
  const user = useAuth((s) => s.user);
  const [asking, setAsking] = useState(false);
  const [password, setPassword] = useState('');

  const session = useMutation({
    mutationFn: (typed?: string) => apiPost<MyAuthResponse>('/api/auth/myauth/session', { code, verifier: started?.verifier, password: typed }),
    onSuccess: (r) => {
      forgetMyAuth();
      useAuth.getState().setSession(r.token, r.user, r.has_password);
    },
    onError: (err) => err instanceof ApiError && err.code === 'PASSWORD_REQUIRED' && setAsking(true),
  });
  const { mutate } = session;
  const usable = code !== null && started !== null && !params.has('error');
  useEffect(() => {
    if (usable) mutate(undefined);
  }, [usable, mutate]);

  const failed = session.error ? (session.error instanceof ApiError ? session.error.code : 'failed') : null;
  const problem = params.get('error') ?? (usable ? failed : 'login_expired');
  const form = asking && failed !== 'SIGN_IN_EXPIRED';
  const title = form ? 'Connect your account' : problem && problem !== 'PASSWORD_REQUIRED' ? 'The sign-in did not finish' : 'Signing you in';
  useTitle(title);

  if (session.isSuccess) return <Navigate to={next} replace />;

  const connect = (e: FormEvent) => {
    e.preventDefault();
    mutate(password);
  };
  return (
    <Page>
      <div className="card mx-auto mt-6 max-w-[460px] p-5 md:mt-14">
        <h1 className="h1">{title}</h1>
        {form ? (
          <>
            <p className="soft mt-1">Your email address already has an account here. Enter its password once, and from then on MyAuth opens it too.</p>
            <form onSubmit={connect} className="mt-6 space-y-5">
              <Field id="password" label="Password" type="password" value={password} onChange={setPassword} autoComplete="current-password" error={failed && failed !== 'PASSWORD_REQUIRED' ? explain(failed) : undefined} />
              <button type="submit" disabled={session.isPending} aria-busy={session.isPending} className="btn solid w-full">
                {session.isPending ? 'One moment' : 'Connect'}
              </button>
            </form>
          </>
        ) : problem && problem !== 'PASSWORD_REQUIRED' ? (
          <div className="mt-5">
            <Banner kind="error">{explain(problem)}</Banner>
          </div>
        ) : (
          <p role="status" className="soft mt-1">
            One moment.
          </p>
        )}
        {(form || problem) && (
          <p className="mt-3">
            <Link to={user ? next : loginUrl(next)} className="text">
              {user ? 'Go back' : 'Back to log in'}
            </Link>
          </p>
        )}
      </div>
    </Page>
  );
}
