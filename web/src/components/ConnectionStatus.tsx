import type { ConnState } from '../stores/live-match';

const TEXT: Record<ConnState, string> = {
  connecting: 'Connecting…',
  live: 'Live',
  catching_up: 'Catching up…',
  reconnecting: 'Reconnecting…',
  offline: 'Offline',
  failed: "Can't connect",
};

// A dot and a word, so the state is never colour alone. The dot is solid only while the numbers really are live.
// `paused`: the connection is fine, but nobody is bowling, so "Live" would not be true.
export function ConnectionStatus({ state, paused = false, onInk = false }: { state: ConnState; paused?: boolean; onInk?: boolean }) {
  const connected = state === 'live';
  const live = connected && !paused;
  const waiting = !connected && state !== 'offline' && state !== 'failed';
  const tone = onInk ? (live ? 'text-paper' : 'text-mist') : live || state === 'failed' ? 'text-red' : 'text-quiet';
  return (
    <p role="status" className={`kicker flex shrink-0 items-center gap-1.5 ${tone}`}>
      <span
        aria-hidden="true"
        className={`size-2 rounded-full ${live ? (onInk ? 'bg-butter' : 'bg-current') : 'border-2 border-current'} ${waiting ? 'animate-wait' : ''}`}
      />
      <span>{connected && paused ? 'Paused' : TEXT[state]}</span>
    </p>
  );
}
