import { useMutation } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import { Link, Navigate, useSearchParams } from 'react-router';
import { Banner } from '../components/Banner';
import { Field } from '../components/Field';
import { MyAuthButton } from '../components/MyAuthButton';
import { Page } from '../components/Page';
import { ApiError, apiPost } from '../lib/api';
import { useServerStatus } from '../lib/queries';
import { safeNext } from '../lib/redirect';
import { useTitle } from '../lib/use-title';
import { useAuth } from '../stores/auth';
import type { AuthResponse } from '../types/api';

const MESSAGE: Record<string, string> = {
  EMAIL_TAKEN: 'This email is already registered. Try logging in instead.',
  INVALID_CREDENTIALS: 'Incorrect email or password.',
  RATE_LIMITED: 'Too many attempts. Wait a minute and try again.',
};

export function AuthPage({ mode }: { mode: 'login' | 'signup' }) {
  const [params] = useSearchParams();
  const next = safeNext(params.get('next'));
  const { user, setSession } = useAuth();
  const myauth = useServerStatus(60_000).data?.myauth;

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const signup = mode === 'signup';
  useTitle(signup ? 'Create your account' : 'Log in');
  const submit = useMutation({
    mutationFn: () => apiPost<AuthResponse>(`/api/auth/${mode}`, signup ? { name, email, password } : { email, password }),
    onSuccess: (r) => setSession(r.token, r.user),
  });

  // After the form was sent, and for someone who comes here already logged in
  if (user) return <Navigate to={next} replace />;

  const error = submit.error instanceof ApiError ? submit.error : null;
  const fieldError = (field: string) => error?.details.find((d) => d.field === field)?.message;
  const topError = error && error.code !== 'VALIDATION_ERROR' ? (MESSAGE[error.code] ?? error.message) : submit.error && !error ? 'Something went wrong. Please try again.' : null;

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    submit.mutate();
  };
  const other = `${signup ? '/login' : '/signup'}${params.get('next') ? `?next=${encodeURIComponent(next)}` : ''}`;

  return (
    <Page>
      <div className="card mx-auto mt-6 max-w-[460px] p-5 md:mt-14">
          <h1 className="h1">{signup ? 'Create your account' : 'Log in'}</h1>
          <p className="soft mt-1">You only need an account to predict and to chat. The score, the overs and Ask are open to everyone.</p>
          {topError && (
            <div className="mt-5">
              <Banner kind="error">{topError}</Banner>
            </div>
          )}
          <form onSubmit={onSubmit} className="mt-6 space-y-5" noValidate={false}>
            {signup && (
              <Field id="name" label="Name" value={name} onChange={setName} autoComplete="nickname" maxLength={40} error={fieldError('name')} hint="Shown on the leaderboard and in chat" />
            )}
            <Field id="email" label="Email" type="email" value={email} onChange={setEmail} autoComplete="email" error={fieldError('email')} />
            <Field
              id="password"
              label="Password"
              type={showPassword ? 'text' : 'password'}
              value={password}
              onChange={setPassword}
              autoComplete={signup ? 'new-password' : 'current-password'}
              minLength={signup ? 8 : undefined}
              error={fieldError('password')}
              hint={signup ? 'At least 8 characters' : undefined}
              trailing={
                <button
                  type="button"
                  aria-pressed={showPassword}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  onClick={() => setShowPassword((v) => !v)}
                  className="btn bare shrink-0"
                >
                  {showPassword ? 'Hide' : 'Show'}
                </button>
              }
            />
            <button type="submit" disabled={submit.isPending} aria-busy={submit.isPending} className="btn solid w-full">
              {submit.isPending ? 'One moment' : signup ? 'Create account' : 'Log in'}
            </button>
            {signup && (
              <p className="small">
                <Link to="/privacy" className="text">
                  What we keep about you
                </Link>
              </p>
            )}
          </form>
          {myauth && (
            <>
              <p className="small soft my-4 flex items-center gap-3 before:h-px before:flex-1 before:bg-line after:h-px after:flex-1 after:bg-line">or</p>
              <MyAuthButton next={next} />
              <p className="small soft mt-2">MyAuth tells us your email address and your name. Your first name is shown on the leaderboard and in chat.</p>
            </>
          )}
          <p className="mt-3 flex flex-wrap items-center gap-x-1.5">
            {signup ? 'Already have an account?' : 'New here?'}
            <Link to={other} className="text">
              {signup ? 'Log in' : 'Create an account'}
            </Link>
          </p>
      </div>
    </Page>
  );
}
