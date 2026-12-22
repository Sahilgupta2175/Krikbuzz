import { useMutation } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { Banner } from '../components/Banner';
import { ApiError, apiPost } from '../lib/api';
import { safeNext } from '../lib/redirect';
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
      <label htmlFor={props.id} className="mb-1 block text-sm font-medium text-secondary">
        {props.label}
      </label>
      <div className="flex gap-2">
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
          className="min-h-11 w-full rounded-sm border border-border-control bg-surface-2 px-3 text-base text-primary placeholder:text-muted"
        />
        {props.trailing}
      </div>
      {props.hint && !props.error && (
        <p id={`${props.id}-hint`} className="mt-1 text-sm text-secondary">
          {props.hint}
        </p>
      )}
      {props.error && (
        <p id={`${props.id}-error`} className="mt-1 text-sm text-error">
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
    <main id="main" tabIndex={-1} className="mx-auto max-w-sm space-y-6 px-4 py-8">
      <h1 className="font-display text-4xl font-bold leading-none">{signup ? 'Create your account' : 'Log in'}</h1>
      {topError && <Banner kind="error">{topError}</Banner>}
      <form onSubmit={onSubmit} className="space-y-4" noValidate={false}>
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
              className="min-h-11 shrink-0 rounded-sm border border-border-control px-3 text-sm text-secondary hover:bg-surface-2"
            >
              {showPassword ? 'Hide' : 'Show'}
            </button>
          }
        />
        <button
          type="submit"
          disabled={submit.isPending}
          aria-busy={submit.isPending}
          className="min-h-11 w-full rounded-sm bg-accent px-4 font-medium text-on-accent hover:bg-accent-hover disabled:opacity-60"
        >
          {submit.isPending ? 'Please wait…' : signup ? 'Sign up' : 'Log in'}
        </button>
      </form>
      <p className="text-sm text-secondary">
        {signup ? 'Already have an account? ' : 'New here? '}
        <Link to={other} className="font-medium text-accent underline">
          {signup ? 'Log in' : 'Create an account'}
        </Link>
      </p>
    </main>
  );
}
