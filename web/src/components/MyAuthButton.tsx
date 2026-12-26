import { useMutation } from '@tanstack/react-query';
import { myAuthUrl } from '../lib/myauth';

/** Icon, words and colours as MyAuth asks for: https://myauth-sg.vercel.app/docs/button */
export function MyAuthButton({ next, label = 'Sign in with MyAuth' }: { next: string; label?: string }) {
  const go = useMutation({ mutationFn: () => myAuthUrl(next), onSuccess: (url) => window.location.assign(url) });
  return (
    <>
      <button type="button" className="btn myauth w-full" disabled={go.isPending} onClick={() => go.mutate()}>
        <svg aria-hidden="true" width="20" height="20" viewBox="0 0 32 32" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="16" cy="16" r="12.4" strokeWidth="1" strokeDasharray="0.1 2.05" />
          <path d="M10.4 21.2V11.4l5.6 6.9 5.6-6.9v9.8" strokeWidth="2.2" />
        </svg>
        {label}
      </button>
      {go.isError && (
        <p role="alert" className="small mt-2 text-err">
          This browser does not let the page keep what the sign-in needs. Allow site data, or use your email and password.
        </p>
      )}
    </>
  );
}
