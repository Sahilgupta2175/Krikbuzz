import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router';
import { Banner } from '../../components/Banner';
import { EmptyState } from '../../components/EmptyState';
import { Skeleton } from '../../components/Skeleton';
import { ApiError, apiPost } from '../../lib/api';
import { BUCKETS, bucketLabel, bucketOf } from '../../lib/buckets';
import { nextOpenOver } from '../../lib/predict';
import { useMyPredictions } from '../../lib/queries';
import { loginUrl } from '../../lib/redirect';
import { plural } from '../../lib/words';
import { useAuth } from '../../stores/auth';
import { useLiveMatch } from '../../stores/live-match';
import type { Bucket, MatchDetail, Prediction } from '../../types/api';
import type { Current } from '../live/use-current';

type Pick = { bucket: Bucket; innings: number; over: number };

function explain(err: unknown, over: number): { kind: 'warning' | 'error'; text: string } {
  if (!(err instanceof ApiError)) return { kind: 'error', text: 'Could not save your prediction. Check your connection and try again.' };
  switch (err.code) {
    case 'OVER_LOCKED':
      return { kind: 'warning', text: `Over ${over + 1} has already started. The next over opens in a moment.` };
    case 'PREDICTION_EXISTS':
      return { kind: 'warning', text: `You already predicted over ${over + 1}.` };
    case 'MATCH_COMPLETED':
      return { kind: 'warning', text: 'This match has finished.' };
    case 'RATE_LIMITED':
      return { kind: 'warning', text: 'Slow down. Try again in a minute.' };
    case 'UNAUTHENTICATED':
      return { kind: 'warning', text: 'Your session ended. Log in again to predict.' };
    default:
      return { kind: 'error', text: err.message };
  }
}

// The next over as a paper ticket. It always follows play: an over being reviewed elsewhere has no effect here.
export function PredictPanel({ match, current }: { match: MatchDetail; current: Current }) {
  const user = useAuth((s) => s.user);
  const last = useLiveMatch((s) => s.balls.at(-1));
  const ready = useLiveMatch((s) => s.ready);
  const { data: mine } = useMyPredictions(match.id);
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const { pathname, search } = useLocation();
  const [problem, setProblem] = useState<{ kind: 'warning' | 'error'; text: string } | null>(null);

  const target = nextOpenOver(last, match);
  const existing = mine?.predictions.find((p) => p.innings === target.innings && p.over === target.over);

  const save = useMutation({
    mutationFn: (pick: Pick) => apiPost<{ prediction: Prediction }>(`/api/matches/${encodeURIComponent(match.id)}/predictions`, pick),
    onMutate: () => setProblem(null),
    onError: (err, pick) => {
      setProblem(explain(err, pick.over));
      if (err instanceof ApiError && err.code === 'PREDICTION_EXISTS') void queryClient.invalidateQueries({ queryKey: ['mine', match.id] });
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['mine', match.id] }),
  });

  if (match.status === 'completed') return <EmptyState title="This match has finished." hint="Predictions open again for the next match." />;
  if (!ready) return <Skeleton className="mt-6 h-64 w-full" />;

  const choose = (bucket: Bucket) => {
    if (!user) return void navigate(loginUrl(pathname + search));
    save.mutate({ bucket, ...target });
  };

  // What this innings has looked like so far, to choose with. Recorded overs only: no forecast.
  const sameInnings = target.innings === current.innings;
  const done = sameInnings ? current.overs.filter((o) => o.complete) : [];
  const recent = done.slice(-5).map((o) => o.runs);
  const seen = (b: Bucket) => done.filter((o) => bucketOf(o.runs) === b).length;
  const over = target.over + 1;
  const ballsLeft = last && sameInnings ? 6 - last.score.legal_balls % 6 : 0;

  return (
    <div className="grid gap-x-14 gap-y-10 pt-6 pb-10 desk:grid-cols-[1.25fr_1fr]">
      <section aria-labelledby="predict-title" className="border border-ink bg-leaf">
        <div className="p-4 tab:p-6">
          <h2 id="predict-title" className="headline text-[26px] tab:text-[33px]">
            How many runs in over {over}?
          </h2>
          <p className="mt-2 text-quiet tabular-nums">
            {recent.length > 0 ? `The last ${recent.length === 1 ? 'over' : `${recent.length} overs`} went for ${recent.join(', ')}.` : 'A new innings: no overs to go on yet.'}{' '}
            Closes when over {over} starts{ballsLeft > 0 && ballsLeft < 6 ? `, in ${plural(ballsLeft, 'ball')}` : ''}.
          </p>

          <div role="group" aria-labelledby="predict-title" className="mt-5 grid grid-cols-3 gap-2 tab:gap-3">
            {BUCKETS.map((b) => {
              const chosen = existing?.bucket === b;
              return (
                <button
                  key={b}
                  type="button"
                  aria-pressed={chosen}
                  disabled={existing !== undefined || save.isPending}
                  onClick={() => choose(b)}
                  className={`min-h-24 border px-1 py-3 transition-colors duration-150 ${chosen ? 'border-ink bg-ink text-paper' : 'border-ink enabled:hover:bg-sage disabled:border-rule disabled:text-quiet'}`}
                >
                  <span className="block text-[28px] leading-none font-bold tracking-[-0.05em] tabular-nums tab:text-4xl">{bucketLabel(b)}</span>{' '}
                  <span className={`mt-1.5 block text-xs leading-tight text-balance ${chosen ? 'text-mist' : 'text-quiet'}`}>
                    {done.length > 0 ? `${seen(b)} of ${plural(done.length, 'over')} so far` : 'runs'}
                  </span>
                </button>
              );
            })}
          </div>
          {problem && (
            <div className="mt-4">
              <Banner kind={problem.kind}>{problem.text}</Banner>
            </div>
          )}
        </div>

        {/* The stub below the perforation: the rule before the tap, the ink stamp after it */}
        <div className="relative flex min-h-24 items-center border-t-2 border-dashed border-ink px-4 py-4 before:absolute before:top-[-9px] before:left-[-9px] before:size-4 before:rounded-full before:border before:border-ink before:bg-paper before:[clip-path:inset(0_0_0_50%)] after:absolute after:top-[-9px] after:right-[-9px] after:size-4 after:rounded-full after:border after:border-ink after:bg-paper after:[clip-path:inset(0_50%_0_0)] tab:px-6">
          <p role="status" aria-live="polite" className="w-full">
            {save.isPending ? (
              'Saving…'
            ) : existing ? (
              <span className="flex flex-wrap items-center gap-x-6 gap-y-3">
                <strong key={existing.id} className="inline-block -rotate-3 animate-stamp border-[3px] border-red px-3 py-1 text-lg text-red uppercase">
                  Locked in: {bucketLabel(existing.bucket)}
                </strong>
                <span className="text-sm text-quiet">Scored as soon as over {over} ends.</span>
              </span>
            ) : user ? (
              <>
                <strong>Your choice is final.</strong> <span className="text-quiet">10 points for the right range, 3 for the one next to it.</span>
              </>
            ) : (
              <>
                <Link to={loginUrl(pathname + search)} className="link">
                  Log in
                </Link>{' '}
                to predict. <span className="text-quiet">Your choice is final. 10 points for the right range, 3 for the one next to it.</span>
              </>
            )}
          </p>
        </div>
      </section>

      {user && mine && mine.predictions.length > 0 && (
        <section aria-labelledby="mine-title">
          <h2 id="mine-title" className="headline text-[22px] sm:text-[25px]">
            Your predictions
          </h2>
          <p className="text-quiet tabular-nums">{plural(mine.total_points, 'point')} in this match</p>
          <ol className="mt-3 border-t border-ink tabular-nums">
            {mine.predictions.slice(0, 10).map((p) => (
              <li key={p.id} className="flex items-baseline justify-between gap-3 border-b border-rule py-2.5">
                <span>
                  Over {p.over + 1} <span className="text-quiet">you said {bucketLabel(p.bucket)}</span>
                </span>
                {p.status === 'scored' ? (
                  <span>
                    {plural(p.actual_runs ?? 0, 'run')} <strong className="ml-2 inline-block w-8 text-right">+{p.points}</strong>
                  </span>
                ) : (
                  <span className="text-quiet">{p.status === 'void' ? 'Not bowled' : 'Waiting'}</span>
                )}
              </li>
            ))}
          </ol>
        </section>
      )}
    </div>
  );
}
