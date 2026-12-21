import { Link, useParams } from 'react-router';
import { Banner, RetryButton } from '../components/Banner';
import { EmptyState } from '../components/EmptyState';
import { Skeleton } from '../components/Skeleton';
import { LiveView } from '../features/live/LiveView';
import { ApiError } from '../lib/api';
import { useMatch } from '../lib/queries';

export function MatchCentrePage() {
  const { id = '' } = useParams();
  const { data: match, isPending, error, refetch } = useMatch(id);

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

  if (error || !match) {
    return (
      <main id="main" tabIndex={-1} className="mx-auto max-w-3xl px-4 py-8 md:px-6">
        <Banner kind="error" action={<RetryButton onClick={() => void refetch()} />}>
          We couldn&apos;t load this match.
        </Banner>
      </main>
    );
  }

  return <LiveView key={match.id} match={match} />;
}
