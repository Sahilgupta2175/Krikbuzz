import type { ConnState } from '../stores/live-match';

export const STATE_WORDS: Record<ConnState, string> = {
  connecting: 'Connecting',
  live: 'Live',
  catching_up: 'Catching up',
  reconnecting: 'Reconnecting',
  offline: 'Offline',
  failed: "Can't connect",
};

// A shape and a word, so the state is never colour alone. The dot is solid only while the numbers really are live.
// `paused`: the connection is fine, but nobody is bowling, so "Live" would not be true.
export function ConnectionStatus({ state, paused = false }: { state: ConnState; paused?: boolean }) {
  const idle = state === 'live' && paused;
  return (
    <p role="status" className={`status shrink-0 ${idle ? 'bars' : state === 'live' ? '' : 'waiting'}`}>
      <i aria-hidden="true" />
      <span>{idle ? 'Paused' : STATE_WORDS[state]}</span>
    </p>
  );
}
