import { Skeleton } from '../../components/Skeleton';
import { useLiveMatch } from '../../stores/live-match';
import { PredictKeys } from './PredictKeys';
import { usePrediction } from './use-prediction';
import type { MatchDetail } from '../../types/api';
import type { Current } from '../live/use-current';

/** The short version of Predict: on Live, and beside the other destinations on a wide screen */
export function PredictCard({ match, current }: { match: MatchDetail; current: Current }) {
  const next = usePrediction(match, current);
  const ready = useLiveMatch((s) => s.ready);
  if (match.status !== 'live') return null;
  // Only the balls say which over is next
  if (!ready) return <Skeleton lines={2} label="Loading the next over" className="card min-h-[148px] content-start lg:min-h-[156px]" />;
  if (!next) return null;
  return (
    <section aria-labelledby="next-over" className="card">
      <h2 id="next-over" className="h3">
        How many runs in over {next.over + 1}?
      </h2>
      <p className="small soft num mb-3">{next.closes}</p>
      <PredictKeys next={next} small />
    </section>
  );
}
