import { Banner, RetryButton } from '../../components/Banner';
import { EmptyState } from '../../components/EmptyState';
import { Skeleton } from '../../components/Skeleton';
import { useLeaderboard } from '../../lib/queries';
import { useAuth } from '../../stores/auth';

export function BoardPanel({ matchId, onPredict }: { matchId: string; onPredict: () => void }) {
  const { data, isPending, isError, refetch } = useLeaderboard(matchId);
  const myId = useAuth((s) => s.user?.id);
  const predict = (
    <button type="button" className="btn" onClick={onPredict}>
      Predict the next over
    </button>
  );

  if (isPending) {
    return (
      <div role="group" aria-busy="true" aria-label="Loading the leaderboard" className="space-y-2 pt-6">
        {[0, 1, 2, 3, 4].map((i) => (
          <Skeleton key={i} className="h-11 w-full" />
        ))}
      </div>
    );
  }
  if (isError) {
    return (
      <div className="pt-6">
        <Banner kind="error" action={<RetryButton onClick={() => void refetch()} />}>
          We couldn&apos;t load the leaderboard.
        </Banner>
      </div>
    );
  }
  if (data.leaderboard.length === 0) {
    return <EmptyState title="No points yet." hint="Call the runs in the next over to be the first on the board." action={predict} />;
  }

  const meInList = data.leaderboard.some((r) => r.user_id === myId);
  return (
    <section aria-labelledby="board-title" className="grid gap-x-14 gap-y-8 pt-6 pb-10 desk:grid-cols-[1.25fr_1fr]">
      <div>
        <h2 id="board-title" className="headline text-[26px] tab:text-[33px]">
          Leaderboard
        </h2>
        <table className="mt-3 w-full table-fixed text-[15px] tabular-nums">
          <thead className="border-b-[1.5px] border-ink text-[13px] text-quiet">
            <tr>
              <th scope="col" className="w-12 py-2 pl-2 text-left font-normal">Rank</th>
              <th scope="col" className="py-2 text-left font-normal">Fan</th>
              <th scope="col" className="hidden w-20 py-2 text-right font-normal tab:table-cell">Overs</th>
              <th scope="col" className="w-16 py-2 text-right font-normal tab:w-20">Exact</th>
              <th scope="col" className="w-16 py-2 pr-2 text-right font-normal tab:w-20">Points</th>
            </tr>
          </thead>
          <tbody>
            {data.leaderboard.map((r) => {
              const mine = r.user_id === myId;
              return (
                <tr key={r.user_id} aria-current={mine ? 'true' : undefined} className={`border-b border-rule ${mine ? 'bg-sage' : ''}`}>
                  <td className="py-2.5 pl-2 font-bold">{r.rank}</td>
                  <th scope="row" className="truncate py-2.5 pr-3 text-left font-normal">
                    {mine && <strong className="mr-2">You</strong>}
                    {r.name}
                  </th>
                  <td className="hidden py-2.5 text-right tab:table-cell">{r.predictions}</td>
                  <td className="py-2.5 text-right">{r.exact}</td>
                  <td className="py-2.5 pr-2 text-right font-bold">{r.points}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {data.me && !meInList && (
          <p className="flex justify-between bg-sage px-2 py-2.5 tabular-nums">
            <span>
              <strong>You</strong> are number {data.me.rank}
            </span>
            <strong>{data.me.points}</strong>
          </p>
        )}
      </div>
      <div className="desk:pt-14">
        <p className="font-display text-xl leading-snug">Call the runs in the next over before it starts. The right range earns 10 points, the one beside it 3.</p>
        <p className="mt-2 text-quiet">Standings update the moment an over is scored. Points only, nothing to buy or win.</p>
        <div className="mt-5">{predict}</div>
      </div>
    </section>
  );
}
