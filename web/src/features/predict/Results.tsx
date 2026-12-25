import { useState } from 'react';
import { Link } from 'react-router';
import { RetryButton } from '../../components/Banner';
import { Skeleton } from '../../components/Skeleton';
import { bucketLabel } from '../../lib/buckets';
import { overParam } from '../../lib/over-ref';
import { useMyPredictions } from '../../lib/queries';

/** The fan's own predictions in this match, newest first. A row opens its over. */
export function Results({ matchId }: { matchId: string }) {
  const { data, isPending, isError, refetch } = useMyPredictions(matchId);
  const [all, setAll] = useState(false);
  const rows = data?.predictions ?? [];
  return (
    <section aria-labelledby="results-title" className="card">
      <h2 id="results-title" className="h3">
        Your last overs
      </h2>
      {isPending && <Skeleton lines={3} label="Loading your predictions" />}
      {isError && (
        <p role="alert" className="flex flex-wrap items-center justify-between gap-3">
          We couldn&apos;t load your predictions. <RetryButton onClick={() => void refetch()} />
        </p>
      )}
      {data && rows.length === 0 && <p className="soft">Your results will appear here.</p>}
      <ul className="lines num">
        {rows.slice(0, all ? 10 : 5).map((p) => (
          <li key={p.id}>
            <Link to={`/match/${p.match_id}?over=${overParam(p)}`} className="flex min-h-[46px] items-center justify-between gap-3">
              <span>
                Over {p.over + 1} <span className="soft">you said {bucketLabel(p.bucket)}{p.status === 'scored' && `, it went for ${p.actual_runs}`}</span>
              </span>
              {p.status === 'scored' ? <b className={p.points ? 'text-ok' : 'soft'}>+{p.points}</b> : <span className="soft">{p.status === 'void' ? 'Not bowled, does not count' : 'Waiting'}</span>}
            </Link>
          </li>
        ))}
      </ul>
      {!all && rows.length > 5 && (
        <button type="button" className="text" onClick={() => setAll(true)}>
          Show more
        </button>
      )}
    </section>
  );
}
