import { useState } from 'react';
import { EmptyState } from '../../components/EmptyState';
import { Sheet } from '../../components/Sheet';
import { Skeleton } from '../../components/Skeleton';
import { useAuth } from '../../stores/auth';
import { useLiveMatch } from '../../stores/live-match';
import type { MatchDetail } from '../../types/api';
import type { Current } from '../live/use-current';
import { PredictKeys } from './PredictKeys';
import { Results } from './Results';
import { usePrediction } from './use-prediction';

const EXAMPLES = [
  [8, 10],
  [4, 3],
  [15, 3],
] as const;

export function PredictPanel({ match, current }: { match: MatchDetail; current: Current }) {
  const next = usePrediction(match, current);
  const ready = useLiveMatch((s) => s.ready);
  const user = useAuth((s) => s.user);
  const [rules, setRules] = useState(false);

  if (match.status === 'completed') return <EmptyState title="This match has finished." hint="Predictions open again for the next match." />;
  if (!ready) return <Skeleton lines={4} label="Loading the next over" />;
  if (!next) return <EmptyState title="No over is left to predict." hint="The match ends with the one being bowled." />;
  return (
    <div className="stack">
      <section aria-labelledby="predict-title">
        <h2 id="predict-title" className="h1">
          How many runs in over {next.over + 1}?
        </h2>
        <p className="soft num mt-1 mb-5">{next.closes}. 10 points if you are right, 3 if you are one range off.</p>
        <PredictKeys next={next} />
        <button type="button" className="text mt-1" onClick={() => setRules(true)}>
          How points work
        </button>
      </section>
      {user && <Results matchId={match.id} />}
      {rules && (
        <Sheet title="How points work" onClose={() => setRules(false)}>
          <p className="mt-2">Say you picked 6–10, and the over goes for:</p>
          <ul className="lines num">
            {EXAMPLES.map(([runs, points]) => (
              <li key={runs} className="flex min-h-11 items-center justify-between">
                {runs} runs <b className="text-ok">+{points}</b>
              </li>
            ))}
          </ul>
          <p className="soft mt-3">An over that is never bowled does not count. Points only: there is nothing to win or lose.</p>
        </Sheet>
      )}
    </div>
  );
}
