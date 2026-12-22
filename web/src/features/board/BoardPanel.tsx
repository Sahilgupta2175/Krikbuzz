import { Banner, RetryButton } from '../../components/Banner';
import { EmptyState } from '../../components/EmptyState';
import { Skeleton } from '../../components/Skeleton';
import { useLeaderboard } from '../../lib/queries';
import { useAuth } from '../../stores/auth';

export function BoardPanel({ matchId }: { matchId: string }) {
  const { data, isPending, isError, refetch } = useLeaderboard(matchId);
  const myId = useAuth((s) => s.user?.id);

  if (isPending) {
    return (
      <div aria-busy="true" aria-label="Loading the leaderboard" className="space-y-2">
        {[0, 1, 2, 3, 4].map((i) => (
          <Skeleton key={i} className="h-12 w-full" />
        ))}
      </div>
    );
  }
  if (isError) {
    return (
      <Banner kind="error" action={<RetryButton onClick={() => void refetch()} />}>
        We couldn&apos;t load the leaderboard.
      </Banner>
    );
  }
  if (data.leaderboard.length === 0) {
    return <EmptyState title="No points yet" hint="Predict the next over to get on the board." />;
  }

  const meInList = data.leaderboard.some((r) => r.user_id === myId);
  return (
    <section aria-labelledby="board-title" className="space-y-3">
      <h2 id="board-title" className="text-sm font-medium tracking-wide text-secondary uppercase">
        Leaderboard
      </h2>
      <ol className="divide-y divide-border-subtle overflow-hidden rounded-md border border-border-subtle bg-surface-1">
        {data.leaderboard.map((r) => {
          const mine = r.user_id === myId;
          return (
            <li key={r.user_id} className={`tabular flex items-center gap-3 px-4 py-3 ${mine ? 'bg-surface-2' : ''}`} aria-current={mine ? 'true' : undefined}>
              <span className="w-8 font-display text-xl font-bold">{r.rank}</span>
              <span className="min-w-0 flex-1 truncate">
                {r.name}
                {mine && <span className="ml-2 text-sm text-accent">(you)</span>}
              </span>
              <span className="text-sm text-secondary">{r.exact} exact</span>
              <span className="w-14 text-right font-semibold">{r.points} pts</span>
            </li>
          );
        })}
      </ol>
      {data.me && !meInList && (
        <p className="tabular rounded-md border border-border-subtle bg-surface-2 px-4 py-3 text-sm">
          You: #{data.me.rank} · {data.me.points} pts
        </p>
      )}
    </section>
  );
}
