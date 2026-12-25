import { closesIn, PredictKeys } from './PredictKeys';
import { usePrediction } from './use-prediction';
import type { MatchDetail } from '../../types/api';
import type { Current } from '../live/use-current';

/** The short version of Predict: on Live, and beside the other destinations on a wide screen */
export function PredictCard({ match, current }: { match: MatchDetail; current: Current }) {
  const next = usePrediction(match, current);
  if (match.status !== 'live') return null;
  return (
    <section aria-labelledby="next-over" className="card">
      <h2 id="next-over" className="h3">
        How many runs in over {next.over + 1}?
      </h2>
      <p className="small soft num mb-3">{closesIn(next.ballsLeft)}</p>
      <PredictKeys next={next} small />
    </section>
  );
}
