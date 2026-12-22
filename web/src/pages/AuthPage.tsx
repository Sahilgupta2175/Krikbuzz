import { useMutation } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { Banner } from '../components/Banner';
import { Page } from '../components/Page';
import { Stadium } from '../components/Stadium';
import { ApiError, apiPost } from '../lib/api';
import { safeNext } from '../lib/redirect';
import { useTitle } from '../lib/use-title';
import { useAuth } from '../stores/auth';
import type { AuthResponse } from '../types/api';

const MESSAGE: Record<string, string> = {
  EMAIL_TAKEN: 'This email is already registered. Try logging in instead.',
  INVALID_CREDENTIALS: 'Incorrect email or password.',
  RATE_LIMITED: 'Too many attempts. Wait a minute and try again.',
};

function Field(props: {
  id: string; label: string; type?: string; value: string; onChange: (v: string) => void; error?: string;
  autoComplete: string; hint?: string; minLength?: number; maxLength?: number; trailing?: React.ReactNode;
}) {
  const describedBy = [props.error ? `${props.id}-error` : '', props.hint && !props.error ? `${props.id}-hint` : ''].filter(Boolean).join(' ') || undefined;
  return (
    <div>
      <label htmlFor={props.id} className="mb-1 block text-[15px] font-bold">
        {props.label}
      </label>
      <div className="flex">
        <input
          id={props.id}
          name={props.id}
          type={props.type ?? 'text'}
          required
          autoComplete={props.autoComplete}
          minLength={props.minLength}
          maxLength={props.maxLength}
          value={props.value}
          onChange={(e) => props.onChange(e.target.value)}
          aria-invalid={props.error ? true : undefined}
          aria-describedby={describedBy}
          className="field flex-1"
        />
        {props.trailing}
      </div>
      {props.hint && !props.error && (
        <p id={`${props.id}-hint`} className="mt-1 text-sm text-quiet">
          {props.hint}
        </p>
      )}
      {props.error && (
        <p id={`${props.id}-error`} className="mt-1 text-sm font-bold text-red">
          {props.error}
        </p>
      )}
    </div>
  );
}

export function AuthPage({ mode }: { mode: 'login' | 'signup' }) {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const next = safeNext(params.get('next'));
  const setSession = useAuth((s) => s.setSession);

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const signup = mode === 'signup';
  useTitle(signup ? 'Create your account' : 'Log in');
  const submit = useMutation({
    mutationFn: () => apiPost<AuthResponse>(`/api/auth/${mode}`, signup ? { name, email, password } : { email, password }),
    onSuccess: (r) => {
      setSession(r.token, r.user);
      void navigate(next, { replace: true });
    },
  });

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
      <main id="main" tabIndex={-1} className="grid items-center gap-x-14 outline-none tab:grid-cols-2">
        <div className="max-w-md py-8 tab:py-14">
          <h1 className="headline text-[clamp(30px,8vw,45px)]">{signup ? 'Create your account' : 'Log in'}</h1>
          <p className="mt-2 text-quiet">You only need an account to predict and to chat. The score, the overs and Ask are open to everyone.</p>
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
                  className="min-h-11 w-16 shrink-0 border border-l-0 border-edge text-sm hover:bg-sage"
                >
                  {showPassword ? 'Hide' : 'Show'}
                </button>
              }
            />
            <button type="submit" disabled={submit.isPending} aria-busy={submit.isPending} className="btn w-full">
              {submit.isPending ? 'Please wait…' : signup ? 'Sign up' : 'Log in'}
            </button>
          </form>
          <p className="mt-3 flex flex-wrap items-center gap-x-1.5">
            {signup ? 'Already have an account?' : 'New here?'}
            <Link to={other} className="link tap">
              {signup ? 'Log in' : 'Create an account'}
            </Link>
          </p>
        </div>
        <div className="relative self-stretch max-tab:hidden">
          <Stadium team="Mumbai Monsoons" className="absolute inset-0 size-full" />
        </div>
      </main>
    </Page>
  );
}
