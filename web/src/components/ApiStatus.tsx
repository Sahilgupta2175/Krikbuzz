import { useApiHealth } from '../lib/use-api-health';

// Loading, success and error states all live in one polite status region (M7).
export function ApiStatus() {
  const { state, retry } = useApiHealth();

  return (
    <section aria-labelledby="api-status-title" className="rounded-md border border-border-subtle bg-surface-1 p-4">
      <h2 id="api-status-title" className="text-sm font-medium text-secondary">
        Service status
      </h2>
      <div role="status" aria-live="polite" aria-busy={state === 'checking'} className="mt-2 min-h-8">
        {state === 'checking' && <div className="h-6 w-40 animate-pulse rounded-sm bg-surface-3" aria-label="Checking the live service" />}
        {state === 'up' && (
          <p className="flex items-center gap-2 text-primary">
            <span aria-hidden="true" className="size-2.5 rounded-full bg-success" />
            Live service is online
          </p>
        )}
      </div>
      {state === 'down' && (
        <div role="alert" className="mt-2 flex flex-wrap items-center justify-between gap-3 rounded-sm border border-error p-3">
          <p className="text-error">We can&apos;t reach the live service right now.</p>
          <button
            type="button"
            onClick={retry}
            className="min-h-11 rounded-sm bg-accent px-4 font-medium text-on-accent hover:bg-accent-hover"
          >
            Try again
          </button>
        </div>
      )}
    </section>
  );
}
