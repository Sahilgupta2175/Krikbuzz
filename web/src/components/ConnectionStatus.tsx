import type { ConnState } from '../stores/live-match';

const TEXT: Record<ConnState, string> = {
  connecting: 'Connecting…',
  live: 'Live',
  catching_up: 'Catching up…',
  reconnecting: 'Reconnecting…',
  offline: 'Offline',
  failed: "Can't connect",
};
const DOT: Record<ConnState, string> = {
  connecting: 'bg-warning',
  live: 'bg-success',
  catching_up: 'bg-warning',
  reconnecting: 'bg-warning',
  offline: 'bg-muted',
  failed: 'bg-error',
};

// A dot plus a word, so the state is never colour alone. The ping is the measured round trip to the API.
export function ConnectionStatus({ state, pingMs }: { state: ConnState; pingMs: number | null }) {
  return (
    <p role="status" className="flex shrink-0 items-center gap-2 rounded-full bg-surface-2 px-3 py-1 text-sm text-primary">
      <span aria-hidden="true" className={`size-2.5 rounded-full ${DOT[state]} ${state === 'live' ? '' : 'animate-pulse'}`} />
      <span>{TEXT[state]}</span>
      {state === 'live' && pingMs !== null && (
        <span className="tabular font-mono text-xs text-secondary" title="Round-trip time to the server">
          {pingMs} ms
        </span>
      )}
    </p>
  );
}
