import { Banner, RetryButton } from '../components/Banner';
import { EmptyState } from '../components/EmptyState';
import { Skeleton } from '../components/Skeleton';
import { MatchCard } from '../features/matches/MatchCard';
import { useMatches } from '../lib/queries';
import type { MatchSummary } from '../types/api';

const SECTIONS: { status: MatchSummary['status']; title: string }[] = [
  { status: 'live', title: 'Live now' },
  { status: 'scheduled', title: 'Upcoming' },
  { status: 'completed', title: 'Finished' },
];

export function MatchesPage() {
  const { data, isPending, isError, refetch } = useMatches();

  return (
    <main id="main" tabIndex={-1} className="mx-auto max-w-3xl space-y-6 px-4 py-8 md:px-6">
      <h1 className="font-display text-4xl font-bold leading-none md:text-6xl">Matches</h1>

      {isPending && (
        <div aria-busy="true" aria-label="Loading matches" className="space-y-3">
          <Skeleton className="h-32 w-full" />
          <Skeleton className="h-32 w-full" />
        </div>
      )}

      {isError && (
        <Banner kind="error" action={<RetryButton onClick={() => void refetch()} />}>
          We couldn&apos;t load the matches.
        </Banner>
      )}

      {data && data.length === 0 && <EmptyState title="No matches yet" hint="Check back soon." />}

      {data &&
        SECTIONS.map(({ status, title }) => {
          const matches = data.filter((m) => m.status === status);
          if (matches.length === 0) return null;
          return (
            <section key={status} aria-labelledby={`h-${status}`} className="space-y-3">
              <h2 id={`h-${status}`} className="text-sm font-medium tracking-wide text-secondary uppercase">
                {title}
              </h2>
              {matches.map((m) => (
                <MatchCard key={m.id} match={m} />
              ))}
            </section>
          );
        })}
    </main>
  );
}
