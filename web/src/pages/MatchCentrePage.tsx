import { useMemo } from 'react';
import { Link, useParams } from 'react-router';
import { Banner, RetryButton } from '../components/Banner';
import { EmptyState } from '../components/EmptyState';
import { Page } from '../components/Page';
import { Skeleton } from '../components/Skeleton';
import { TopBar } from '../components/TopBar';
import { LiveView } from '../features/live/LiveView';
import { OfflineScorecard } from '../features/live/OfflineScorecard';
import { ApiError } from '../lib/api';
import { loadMatchSnapshot } from '../lib/offline-snapshot';
import { useMatch } from '../lib/queries';
import { useOnline } from '../lib/use-online';
import { useTitle } from '../lib/use-title';

export function MatchCentrePage() {
  const { id = '' } = useParams();
  const { data: match, isPending, error, refetch, isFetching } = useMatch(id);
  const online = useOnline();
  const gone = error instanceof ApiError && error.status === 404;
  // The match could not be loaded (no network, or the server is down): fall back to the scorecard saved on this device.
  // Not when the server says the match no longer exists.
  const saved = useMemo(() => (error && !gone && !match ? loadMatchSnapshot(id) : null), [id, error, gone, match]);

  // The live view sets its own, with the score
  useTitle(gone ? 'Match not found' : saved ? `${saved.match.team_a} v ${saved.match.team_b}` : 'Match');

  if (match) return <LiveView key={match.id} match={match} />;
  if (saved) return <OfflineScorecard snapshot={saved} fetching={isFetching} onRetry={() => void refetch()} />;

  // Same shape as the loaded page, so nothing jumps when the score arrives
  if (isPending) {
    return (
      <div className="match">
        <TopBar />
        <main id="main" tabIndex={-1} aria-busy="true" aria-label="Loading the match" className="page outline-none">
          <section className="panel live">
            <Skeleton lines={4} label="Loading the score" className="min-h-[258px]" />
          </section>
          <div className="card mt-3">
            <Skeleton lines={3} label="Loading this over" />
          </div>
        </main>
      </div>
    );
  }

  return (
    <Page>
      <div className="pt-6">
        {gone ? (
          <EmptyState
            page
            title="Match not found"
            hint="It may have been removed, or the link is wrong."
            action={
              <Link to="/" className="btn solid">
                All matches
              </Link>
            }
          />
        ) : (
          <Banner kind="error" action={<RetryButton onClick={() => void refetch()} />}>
            {online ? "We couldn't load this match." : "You're offline, and this match isn't saved on this device yet. Open it once while online and it will be here next time."}
          </Banner>
        )}
      </div>
    </Page>
  );
}
