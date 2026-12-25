import { useLayoutEffect, useRef, useState } from 'react';
import { Banner, RetryButton } from '../../components/Banner';
import { EmptyState } from '../../components/EmptyState';
import { Skeleton } from '../../components/Skeleton';
import { useLeaderboard } from '../../lib/queries';
import { movedPlaces, standing } from '../../lib/standing';
import { useAuth } from '../../stores/auth';
import { lessMovement } from '../../stores/settings';
import type { LeaderboardRow } from '../../types/api';

/** Rows travel to their new places when an over is scored */
function useTravel(rows: LeaderboardRow[]) {
  const list = useRef<HTMLOListElement>(null);
  const was = useRef(new Map<string, number>());
  useLayoutEffect(() => {
    const now = new Map<string, number>();
    for (const li of list.current?.children ?? []) {
      const { id } = (li as HTMLElement).dataset;
      const top = (li as HTMLElement).offsetTop;
      if (id === undefined) continue;
      now.set(id, top);
      const from = was.current.get(id);
      if (from !== undefined && from !== top && !lessMovement()) li.animate?.([{ transform: `translateY(${from - top}px)` }, { transform: 'none' }], { duration: 360, easing: 'cubic-bezier(.3,.7,.3,1)' });
    }
    was.current = now;
  }, [rows]);
  return list;
}

export function Leaderboard({ matchId, onPredict }: { matchId: string; onPredict: () => void }) {
  const { data, isPending, isError, refetch } = useLeaderboard(matchId);
  const myId = useAuth((s) => s.user?.id);
  const rows = data?.leaderboard;
  // The list before this one, to say who moved. It stays until the next scored over.
  const [seen, setSeen] = useState({ rows, moved: new Map<string, number>() });
  if (rows !== seen.rows) setSeen({ rows, moved: seen.rows && rows ? movedPlaces(seen.rows, rows) : new Map() });
  const list = useTravel(rows ?? []);
  const predict = (
    <button type="button" className="btn solid" onClick={onPredict}>
      Predict the next over
    </button>
  );

  if (isPending) return <Skeleton lines={8} label="Loading the leaderboard" />;
  if (isError)
    return (
      <Banner kind="error" action={<RetryButton onClick={() => void refetch()} />}>
        We couldn&apos;t load the leaderboard.
      </Banner>
    );
  if (data.leaderboard.length === 0) return <EmptyState title="No points yet. Be the first." action={predict} />;

  const { title, hint } = standing(data, myId);
  return (
    <section aria-labelledby="board-title">
      <h2 id="board-title" className="h1 num">
        {title}
      </h2>
      {hint && <p className="soft num mt-1">{hint}</p>}
      <ol ref={list} className="card relative mt-4 p-1.5">
        {data.leaderboard.map((r) => {
          const mine = r.user_id === myId;
          const moved = seen.moved.get(r.user_id);
          return (
            <li key={r.user_id} data-id={r.user_id} aria-current={mine ? 'true' : undefined} className={`rank num ${mine ? 'me' : ''}`}>
              <span className="n">{r.rank}</span>
              <span className="who min-w-0">
                <b className="block truncate">{mine ? 'You' : r.name}</b>
                <span className="small soft block">
                  {r.exact} of {r.predictions} exactly right
                </span>
              </span>
              {moved !== undefined && (
                <span className="small whitespace-nowrap">
                  <span aria-hidden="true">{moved > 0 ? '▲' : '▼'} </span>
                  <span className="sr-only">{moved > 0 ? 'up ' : 'down '}</span>
                  {Math.abs(moved)}
                </span>
              )}
              <span className="p">
                {r.points}
                <span className="sr-only"> points</span>
              </span>
            </li>
          );
        })}
      </ol>
      <div className="mt-4">{predict}</div>
    </section>
  );
}
