import { useEffect, useRef } from 'react';
import { OfflineBanner } from '../../components/OfflineBanner';
import { RetryButton } from '../../components/Banner';
import { useOnline } from '../../lib/use-online';
import type { MatchSnapshot } from '../../lib/offline-snapshot';
import { useLiveMatch } from '../../stores/live-match';
import { Feed } from './Feed';
import { ScoreHeader } from './ScoreHeader';
import { SummaryCard } from './SummaryCard';
import { ThisOver } from './ThisOver';

type Props = { snapshot: MatchSnapshot; fetching: boolean; onRetry: () => void };

// The match page when the match could not be loaded but a scorecard was saved on this device (B2, docs/03 S9).
// Read only: no predicting, chat or questions here, they need the server. The page goes live by itself when
// the connection returns, because the match request is repeated on reconnect.
export function OfflineScorecard({ snapshot, fetching, onRetry }: Props) {
  const online = useOnline();

  // The header, over strip and feed all read the live store, so the saved balls go in there
  useEffect(() => {
    useLiveMatch.getState().restore(snapshot.match.id, snapshot.balls, snapshot.saved_at, online ? 'failed' : 'offline');
  }, [snapshot, online]);

  // The data layer only reacts to "online" after it has seen "offline", and a page opened offline never did.
  // One listener for the life of the page that calls the newest callback: a listener rebuilt on every render
  // would be removed by the re-render that the same "online" event causes, before the browser reached it.
  const retry = useRef(onRetry);
  useEffect(() => {
    retry.current = onRetry;
  });
  useEffect(() => {
    const again = () => retry.current();
    window.addEventListener('online', again);
    return () => window.removeEventListener('online', again);
  }, []);

  const state = !online ? 'offline' : fetching ? 'back' : 'unreachable';
  return (
    <>
      <ScoreHeader match={snapshot.match} />
      <main id="main" tabIndex={-1} className="mx-auto max-w-3xl space-y-4 px-4 py-4 pb-24 md:px-6 md:pb-6">
        <OfflineBanner state={state} savedAt={snapshot.saved_at} action={state === 'back' ? undefined : <RetryButton onClick={onRetry} />} />
        <ThisOver />
        <SummaryCard match={snapshot.match} />
        <Feed />
      </main>
    </>
  );
}
