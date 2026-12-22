import { useMemo } from 'react';
import { Link, useParams } from 'react-router';
import { Banner, RetryButton } from '../components/Banner';
import { EmptyState } from '../components/EmptyState';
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
  // The match could not be loaded (no network, or the server is down): fall back to the scorecard saved on this device
  const saved = useMemo(() => (error && !match ? loadMatchSnapshot(id) : null), [id, error, match]);

  if (isPending) {
    return (
      <main id="main" tabIndex={-1} aria-busy="true" aria-label="Loading the match" className="mx-auto max-w-3xl space-y-4 px-4 py-6 md:px-6">
        <Skeleton className="h-28 w-full" />
        <Skeleton className="h-14 w-full" />
        <Skeleton className="h-14 w-full" />
        <Skeleton className="h-14 w-full" />
      </main>
    );
  }

  if (error instanceof ApiError && error.status === 404) {
    return (
      <main id="main" tabIndex={-1} className="mx-auto max-w-3xl px-4 py-8 md:px-6">
        <EmptyState
          title="Match not found"
          hint="It may have been removed, or the link is wrong."
          action={
            <Link to="/" className="inline-flex min-h-11 items-center rounded-sm bg-accent px-4 font-medium text-on-accent hover:bg-accent-hover">
              All matches
            </Link>
          }
        />
      </main>
    );
  }

  if (saved && !match) return <OfflineScorecard snapshot={saved} fetching={isFetching} onRetry={() => void refetch()} />;

  if (error || !match) {
    return (
      <main id="main" tabIndex={-1} className="mx-auto max-w-3xl px-4 py-8 md:px-6">
        <Banner kind="error" action={<RetryButton onClick={() => void refetch()} />}>
          {online ? 'We couldn\'t load this match.' : 'You\'re offline, and this match isn\'t saved on this device yet. Open it once while online and it will be here next time.'}
        </Banner>
      </main>
    );
  }

  return <LiveView key={match.id} match={match} />;
}
