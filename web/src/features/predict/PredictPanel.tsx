import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router';
import { Banner } from '../../components/Banner';
import { EmptyState } from '../../components/EmptyState';
import { Skeleton } from '../../components/Skeleton';
import { ApiError, apiPost } from '../../lib/api';
import { BUCKETS, bucketLabel } from '../../lib/buckets';
import { nextOpenOver } from '../../lib/predict';
import { useMyPredictions } from '../../lib/queries';
import { loginUrl } from '../../lib/redirect';
import { useAuth } from '../../stores/auth';
import { useLiveMatch } from '../../stores/live-match';
import type { Bucket, MatchDetail, Prediction } from '../../types/api';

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

const resultText = (p: Prediction) =>
  p.status === 'scored' ? `${p.actual_runs} runs · +${p.points}` : p.status === 'void' ? 'Not bowled' : 'Waiting';

export function PredictPanel({ match }: { match: MatchDetail }) {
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

  if (match.status === 'completed') return <EmptyState title="This match has finished" hint="Predictions open again for the next match." />;
  if (!ready) return <Skeleton className="h-48 w-full" />;

  const choose = (bucket: Bucket) => {
    if (!user) return void navigate(loginUrl(pathname + search));
    save.mutate({ bucket, ...target });
  };
  const locked = existing !== undefined;

  return (
    <>
      <section aria-labelledby="predict-title" className="space-y-4 rounded-md border border-border-subtle bg-surface-1 p-4">
        <div>
          <h2 id="predict-title" className="font-display text-2xl font-bold">
            Predict over {target.over + 1} runs
          </h2>
          <p className="text-sm text-secondary">Locks when the first ball of over {target.over + 1} is bowled.</p>
        </div>

        {problem && <Banner kind={problem.kind}>{problem.text}</Banner>}

        <div role="group" aria-labelledby="predict-title" className="grid grid-cols-3 gap-3">
          {BUCKETS.map((b) => {
            const chosen = existing?.bucket === b;
            return (
              <button
                key={b}
                type="button"
                aria-pressed={chosen}
                disabled={locked || save.isPending}
                onClick={() => choose(b)}
                className={`tabular min-h-16 rounded-md border-2 text-xl font-semibold disabled:cursor-not-allowed ${
                  chosen ? 'border-accent bg-accent text-on-accent' : 'border-border-control bg-surface-2 text-primary enabled:hover:bg-surface-3 disabled:opacity-50'
                }`}
              >
                {bucketLabel(b)}
              </button>
            );
          })}
        </div>

        <p role="status" aria-live="polite" className="min-h-6 text-sm">
          {save.isPending ? (
            <span className="text-secondary">Saving…</span>
          ) : existing ? (
            <span className="font-medium text-accent">✓ Locked in: {bucketLabel(existing.bucket)}. You will be scored when over {target.over + 1} ends.</span>
          ) : user ? (
            <span className="text-secondary">Pick the runs bucket. You can&apos;t change it afterwards.</span>
          ) : (
            <span className="text-secondary">
              <Link to={loginUrl(pathname + search)} className="font-medium text-accent underline">
                Log in
              </Link>{' '}
              to predict.
            </span>
          )}
        </p>
        <p className="text-sm text-secondary">10 points for the right bucket, 3 for the one next to it.</p>
      </section>

      {user && mine && mine.predictions.length > 0 && (
        <section aria-labelledby="mine-title" className="space-y-2">
          <h2 id="mine-title" className="text-sm font-medium tracking-wide text-secondary uppercase">
            Your predictions · {mine.total_points} points
          </h2>
          <ol className="divide-y divide-border-subtle overflow-hidden rounded-md border border-border-subtle bg-surface-1">
            {mine.predictions.slice(0, 10).map((p) => (
              <li key={p.id} className="tabular flex items-center justify-between gap-3 px-4 py-3">
                <span>
                  Over {p.over + 1} <span className="text-secondary">· {bucketLabel(p.bucket)}</span>
                </span>
                <span className={p.status === 'scored' && (p.points ?? 0) > 0 ? 'font-medium text-success' : 'text-secondary'}>{resultText(p)}</span>
              </li>
            ))}
          </ol>
        </section>
      )}
    </>
  );
}
