import { useEffect, useRef } from 'react';
import { RetryButton } from '../../components/Banner';
import { OfflineBanner } from '../../components/OfflineBanner';
import { Page } from '../../components/Page';
import { useOnline } from '../../lib/use-online';
import type { MatchSnapshot } from '../../lib/offline-snapshot';
import { useLiveMatch } from '../../stores/live-match';
import { ChaseStrip } from './ChaseStrip';
import { LiveSection } from './LiveSection';
import { ScoreHero } from './ScoreHero';
import { useCurrent } from './use-current';

type Props = { snapshot: MatchSnapshot; fetching: boolean; onRetry: () => void };

// The match page when the match could not be loaded but a scorecard was saved on this device (B2, docs/03 S9).
// Read only: no predicting, chat or questions here, they need the server. The page goes live by itself when
// the connection returns, because the match request is repeated on reconnect.
export function OfflineScorecard({ snapshot, fetching, onRetry }: Props) {
  const online = useOnline();
  const { match } = snapshot;
  const current = useCurrent(match);

  // Every part of the page reads the live store, so the saved balls go in there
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
    <Page meta={`${match.title} / ${current.matchName}`}>
      <main id="main" tabIndex={-1} className="outline-none">
        <div className="pt-4">
          <OfflineBanner state={state} savedAt={snapshot.saved_at} action={state === 'back' ? undefined : <RetryButton onClick={onRetry} />} />
        </div>
        <ScoreHero match={match} current={current} />
        <ChaseStrip current={current} />
        <LiveSection match={match} current={current} />
      </main>
    </Page>
  );
}
