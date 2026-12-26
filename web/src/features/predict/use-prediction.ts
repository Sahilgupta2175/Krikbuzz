import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { ApiError, apiPost } from '../../lib/api';
import { bucketOf } from '../../lib/buckets';
import { ballsBefore, nextOpenOver } from '../../lib/predict';
import { useMyPredictions } from '../../lib/queries';
import { loginUrl } from '../../lib/redirect';
import { plural } from '../../lib/words';
import { useAuth } from '../../stores/auth';
import { useLiveMatch } from '../../stores/live-match';
import type { Bucket, MatchDetail, Prediction } from '../../types/api';
import type { Current } from '../live/use-current';

/** How long a choice can be taken back. The server's rule does not change: what it has stored is final. */
export const HOLD_MS = 3000;
type Pick = { bucket: Bucket; innings: number; over: number };

function explain(err: unknown, over: number): string {
  if (!(err instanceof ApiError)) return 'Could not save your prediction. Check your connection and try again.';
  switch (err.code) {
    case 'OVER_LOCKED':
      return `Over ${over + 1} has already started. The next over opens in a moment.`;
    case 'PREDICTION_EXISTS':
      return `You already predicted over ${over + 1}.`;
    case 'MATCH_COMPLETED':
      return 'This match has finished.';
    case 'RATE_LIMITED':
      return 'Slow down. Try again in a minute.';
    case 'UNAUTHENTICATED':
      return 'Your session ended. Log in again to predict.';
    default:
      return err.message;
  }
}

/**
 * The next over and the fan's choice for it. It always follows play: an over opened in the chart has no effect here.
 * null: no over is left to predict, because the match ends with the one being bowled.
 */
export function usePrediction(match: MatchDetail, current: Current) {
  const user = useAuth((s) => s.user);
  const last = useLiveMatch((s) => s.balls.at(-1));
  const { data: mine } = useMyPredictions(match.id);
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const { pathname, search } = useLocation();
  const [problem, setProblem] = useState<string | null>(null);
  const [held, setHeld] = useState<Pick | null>(null);
  const waiting = useRef<Pick | null>(null);

  const target = nextOpenOver(last, match);
  const existing = mine?.predictions.find((p) => p.innings === target?.innings && p.over === target.over);
  const sameInnings = target?.innings === current.innings;
  const ballsLeft = ballsBefore(last, match);
  const closes = ballsLeft === null ? 'The match has not started' : ballsLeft === 0 ? 'Closes with the next ball' : `Closes in ${plural(ballsLeft, 'ball')}`;

  const { mutate, isPending } = useMutation({
    mutationFn: ({ keepalive, ...pick }: Pick & { keepalive?: boolean }) => apiPost<{ prediction: Prediction }>(`/api/matches/${encodeURIComponent(match.id)}/predictions`, pick, keepalive),
    onMutate: () => setProblem(null),
    onError: (err, pick) => {
      setProblem(explain(err, pick.over));
      if (err instanceof ApiError && err.code === 'PREDICTION_EXISTS') void queryClient.invalidateQueries({ queryKey: ['mine', match.id] });
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['mine', match.id] }),
  });

  const send = useCallback(
    (keepalive?: boolean) => {
      const pick = waiting.current;
      if (!pick) return;
      waiting.current = null;
      setHeld(null);
      mutate({ ...pick, keepalive });
    },
    [mutate],
  );

  // The three seconds, cut short when the over is about to close
  const closing = ballsLeft === 0;
  useEffect(() => {
    if (!held) return;
    const timer = setTimeout(send, closing ? 0 : HOLD_MS);
    return () => clearTimeout(timer);
  }, [held, closing, send]);
  // Leaving means the choice stands: another section, another app, a closed page
  useEffect(() => {
    const onHide = () => document.visibilityState === 'hidden' && send(true);
    document.addEventListener('visibilitychange', onHide);
    return () => {
      document.removeEventListener('visibilitychange', onHide);
      send(true);
    };
  }, [send]);

  if (!target) return null;

  const choose = (bucket: Bucket) => {
    if (!user) return void navigate(loginUrl(pathname + search));
    if (existing || isPending) return;
    setProblem(null);
    waiting.current = { bucket, ...target };
    if (ballsLeft !== null && ballsLeft <= 1) send();
    else setHeld(waiting.current);
  };
  const undo = () => {
    waiting.current = null;
    setHeld(null);
  };

  const done = sameInnings ? current.overs.filter((o) => o.complete) : [];
  return {
    over: target.over,
    closes: last && !sameInnings ? `Next innings. ${closes}` : closes,
    /** The finished overs of this innings, to choose with. Recorded overs only: no forecast. */
    seen: done.length,
    countOf: (b: Bucket) => done.filter((o) => bucketOf(o.runs) === b).length,
    locked: existing?.bucket ?? null,
    held: held?.bucket ?? null,
    saving: isPending,
    problem,
    choose,
    undo,
    guest: !user,
  };
}
export type NextOver = NonNullable<ReturnType<typeof usePrediction>>;
