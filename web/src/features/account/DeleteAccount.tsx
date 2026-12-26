import { useMutation } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import { MyAuthButton } from '../../components/MyAuthButton';
import { Sheet } from '../../components/Sheet';
import { ApiError, apiDelete } from '../../lib/api';
import { useAuth } from '../../stores/auth';

const explain = (err: Error) =>
  !(err instanceof ApiError) ? 'Could not reach the server. Check your connection and try again.' : err.code === 'INVALID_CREDENTIALS' ? 'That is not your password.' : err.message;

/** The last lines of the settings. The password is asked for, so an open laptop is not enough. Without one it is a recent sign-in. */
export function DeleteAccount() {
  const user = useAuth((s) => s.user);
  const hasPassword = useAuth((s) => s.hasPassword);
  const [asking, setAsking] = useState(false);
  const [password, setPassword] = useState('');
  const remove = useMutation({
    mutationFn: () => apiDelete('/api/auth/me', hasPassword ? { password } : {}),
    onSuccess: () => {
      setAsking(false);
      useAuth.getState().logout();
    },
  });
  if (!user) {
    return (
      <p role="status" className="mt-4">
        {remove.isSuccess && 'Your account is deleted.'}
      </p>
    );
  }
  const submit = (e: FormEvent) => {
    e.preventDefault();
    remove.mutate();
  };
  return (
    <section aria-label="Your account" className="card mt-4 flex flex-wrap items-center justify-between gap-3">
      <p className="small soft">Removes your account, your predictions and your messages.</p>
      <button type="button" className="btn" onClick={() => setAsking(true)}>
        Delete account
      </button>
      {asking && (
        <Sheet title="Delete your account?" onClose={() => setAsking(false)}>
          <p className="mt-2">Your predictions and messages go with it. Nobody can bring them back.</p>
          <form onSubmit={submit} className="mt-4 grid gap-4">
            {hasPassword && (
              <div>
                <label htmlFor="delete-password" className="mb-1 block font-semibold">
                  Password
                </label>
                <input id="delete-password" type="password" autoComplete="current-password" required className="input" value={password} onChange={(e) => setPassword(e.target.value)} />
              </div>
            )}
            {remove.error && (
              <p role="alert" className="text-err">
                {explain(remove.error)}
              </p>
            )}
            {remove.error instanceof ApiError && remove.error.code === 'SIGN_IN_AGAIN' && <MyAuthButton next="/settings" label="Sign in with MyAuth again" />}
            <button type="submit" className="btn solid" disabled={remove.isPending}>
              {remove.isPending ? 'One moment' : 'Delete for ever'}
            </button>
          </form>
        </Sheet>
      )}
    </section>
  );
}
