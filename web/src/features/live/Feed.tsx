import { BallChip } from '../../components/BallChip';
import { EmptyState } from '../../components/EmptyState';
import { Skeleton } from '../../components/Skeleton';
import { ballLabel, describeBall } from '../../lib/ball';
import { useLiveMatch } from '../../stores/live-match';

const SHOWN = 120;

// Ball-by-ball, newest first. A log region that is not announced: screen-reader users read it on demand,
// the score region announces the key moments instead.
export function Feed() {
  const balls = useLiveMatch((s) => s.balls);
  const ready = useLiveMatch((s) => s.ready);

  if (!ready && balls.length === 0) {
    return (
      <div aria-busy="true" aria-label="Loading the ball-by-ball feed" className="space-y-3">
        {[0, 1, 2, 3, 4].map((i) => (
          <Skeleton key={i} className="h-14 w-full" />
        ))}
      </div>
    );
  }
  if (balls.length === 0) {
    return <EmptyState title="Waiting for the first ball…" hint="Deliveries appear here the moment they are bowled." />;
  }

  const items = balls.slice(-SHOWN).reverse();
  return (
    <div role="log" aria-live="off" aria-label="Ball-by-ball feed">
      <ol className="divide-y divide-border-subtle overflow-hidden rounded-md border border-border-subtle bg-surface-1">
        {items.map((b, i) => (
          <li key={b.seq} className={`flex items-start gap-3 px-4 py-3 ${i === 0 && ready ? 'animate-ball-in' : ''}`}>
            <span className="tabular w-10 shrink-0 pt-1 font-mono text-sm text-secondary">{ballLabel(b)}</span>
            <BallChip ball={b} />
            <div className="min-w-0">
              <p className="text-primary">
                {b.bowler} to {b.batter}
              </p>
              <p className="text-sm text-secondary">
                {b.commentary ?? describeBall(b)}
                {b.commentary_source === 'llm' && (
                  <>
                    <span className="sr-only"> (AI-written)</span>
                    <span aria-hidden="true" className="ml-2 rounded-sm border border-border-control px-1 text-xs text-muted">
                      AI
                    </span>
                  </>
                )}
              </p>
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}
