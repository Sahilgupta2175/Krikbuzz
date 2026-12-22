import { useMemo } from 'react';
import { Link, useParams } from 'react-router';
import { Banner, RetryButton } from '../components/Banner';
import { EmptyState } from '../components/EmptyState';
import { Page } from '../components/Page';
import { Skeleton } from '../components/Skeleton';
import { LiveView } from '../features/live/LiveView';
import { OfflineScorecard } from '../features/live/OfflineScorecard';
import { ApiError } from '../lib/api';
import { loadMatchSnapshot } from '../lib/offline-snapshot';
import { useMatch } from '../lib/queries';
import { useOnline } from '../lib/use-online';

export function MatchCentrePage() {
  const { id = '' } = useParams();
  const { data: match, isPending, error, refetch, isFetching } = useMatch(id);
  const online = useOnline();
  const gone = error instanceof ApiError && error.status === 404;
  // The match could not be loaded (no network, or the server is down): fall back to the scorecard saved on this device.
  // Not when the server says the match no longer exists.
  const saved = useMemo(() => (error && !gone && !match ? loadMatchSnapshot(id) : null), [id, error, gone, match]);

  if (match) return <LiveView key={match.id} match={match} />;
  if (saved) return <OfflineScorecard snapshot={saved} fetching={isFetching} onRetry={() => void refetch()} />;

  // Same shape as the loaded page, so nothing jumps when the score arrives
  if (isPending) {
    return (
      <Page docked>
        <main id="main" tabIndex={-1} aria-busy="true" aria-label="Loading the match">
          <div className="h-14 border-b border-rule max-tab:hidden" />
          <Skeleton className="mt-7 mb-4 h-44 w-3/5 tab:mb-7 tab:h-60 tab:w-1/2" />
          <Skeleton className="h-20 w-full" />
          <Skeleton className="mt-24 h-32 w-full" />
        </main>
      </Page>
    );
  }

  return (
    <Page>
      <main id="main" tabIndex={-1} className="py-8 outline-none">
        {gone ? (
          <EmptyState
            title="Match not found"
            hint="It may have been removed, or the link is wrong."
            action={
              <Link to="/" className="btn">
                All matches
              </Link>
            }
          />
        ) : (
          <Banner kind="error" action={<RetryButton onClick={() => void refetch()} />}>
            {online ? "We couldn't load this match." : "You're offline, and this match isn't saved on this device yet. Open it once while online and it will be here next time."}
          </Banner>
        )}
      </main>
    </Page>
  );
}
