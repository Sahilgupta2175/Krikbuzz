import { useMemo } from 'react';
import { Banner, RetryButton } from '../components/Banner';
import { EmptyState } from '../components/EmptyState';
import { OfflineBanner } from '../components/OfflineBanner';
import { Skeleton } from '../components/Skeleton';
import { MatchCard } from '../features/matches/MatchCard';
import { loadMatchesSnapshot } from '../lib/offline-snapshot';
import { useMatches } from '../lib/queries';
import { useOnline } from '../lib/use-online';
import type { MatchSummary } from '../types/api';

const SECTIONS: { status: MatchSummary['status']; title: string }[] = [
  { status: 'live', title: 'Live now' },
  { status: 'scheduled', title: 'Upcoming' },
  { status: 'completed', title: 'Finished' },
];

export function MatchesPage() {
  const { data, isPending, isError, refetch, isFetching, dataUpdatedAt } = useMatches();
  const online = useOnline();
  // No answer from the server: show the list saved on this device, or keep what is already on screen, and say how old it is
  const saved = useMemo(() => (isError && !data ? loadMatchesSnapshot() : null), [isError, data]);
  const matches = data ?? saved?.matches;
  const savedAt = data ? dataUpdatedAt : (saved?.saved_at ?? null);
  const offlineState = !online ? 'offline' : isFetching ? 'back' : 'unreachable';

  return (
    <main id="main" tabIndex={-1} className="mx-auto max-w-3xl space-y-6 px-4 py-8 md:px-6">
      <h1 className="font-display text-4xl font-bold leading-none md:text-6xl">Matches</h1>

      {isPending && (
        <div aria-busy="true" aria-label="Loading matches" className="space-y-3">
          <Skeleton className="h-32 w-full" />
          <Skeleton className="h-32 w-full" />
        </div>
      )}

      {isError && matches && (
        <OfflineBanner state={offlineState} savedAt={savedAt} action={offlineState === 'back' ? undefined : <RetryButton onClick={() => void refetch()} />} />
      )}

      {isError && !matches && (
        <Banner kind="error" action={<RetryButton onClick={() => void refetch()} />}>
          {online ? 'We couldn\'t load the matches.' : 'You\'re offline. Open the app once while online and the last matches will be saved here.'}
        </Banner>
      )}

      {matches && matches.length === 0 && <EmptyState title="No matches yet" hint="Check back soon." />}

      {matches &&
        SECTIONS.map(({ status, title }) => {
          const inSection = matches.filter((m) => m.status === status);
          if (inSection.length === 0) return null;
          return (
            <section key={status} aria-labelledby={`h-${status}`} className="space-y-3">
              <h2 id={`h-${status}`} className="text-sm font-medium tracking-wide text-secondary uppercase">
                {title}
              </h2>
              {inSection.map((m) => (
                <MatchCard key={m.id} match={m} />
              ))}
            </section>
          );
        })}
    </main>
  );
}
