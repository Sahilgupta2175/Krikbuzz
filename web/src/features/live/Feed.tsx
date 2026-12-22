import { Fragment, useState } from 'react';
import { AiMark } from '../../components/AiMark';
import { Delivery } from '../../components/Delivery';
import { EmptyState } from '../../components/EmptyState';
import { Skeleton } from '../../components/Skeleton';
import { ballLabel, describeBall } from '../../lib/ball';
import type { Over } from '../../lib/innings';
import { useLiveMatch } from '../../stores/live-match';
import type { Ball } from '../../types/api';

const FIRST = 12;
const MORE = 24;

function BallLine({ ball }: { ball: Ball }) {
  return (
    <li className="flex animate-fade items-center gap-3 border-b border-rule py-2.5 tab:gap-4">
      <span className="w-9 shrink-0 text-sm text-quiet tabular-nums">{ballLabel(ball)}</span>
      <Delivery ball={ball} className="size-9 shrink-0" />
      <div className="min-w-0">
        <p className={`text-pretty ${ball.wicket ? 'font-bold' : ''}`}>
          {ball.commentary ?? describeBall(ball)}
          {ball.commentary_source === 'llm' && <AiMark />}
        </p>
        <p className="text-[13px] text-quiet">
          {ball.bowler} to {ball.batter}
        </p>
      </div>
    </li>
  );
}

// Ball by ball, newest first. It follows play, or shows the over being reviewed. A log region that is not
// announced: screen-reader users read it on demand, the page announces the key moments instead.
export function Feed({ reviewing }: { reviewing?: Over }) {
  const balls = useLiveMatch((s) => s.balls);
  const ready = useLiveMatch((s) => s.ready);
  const [count, setCount] = useState(FIRST);

  if (balls.length === 0) {
    return ready ? (
      <EmptyState title="Waiting for the first ball." hint="Every delivery appears here the moment it is bowled." />
    ) : (
      <div role="group" aria-busy="true" aria-label="Loading the ball-by-ball feed" className="space-y-2 pt-7">
        {[0, 1, 2, 3, 4].map((i) => (
          <Skeleton key={i} className="h-14 w-full" />
        ))}
      </div>
    );
  }

  const items = (reviewing ? reviewing.balls : balls.slice(-count)).toReversed();
  return (
    <section aria-labelledby="feed-title">
      <h2 id="feed-title" className="headline text-[22px] sm:text-[25px]">
        Ball by ball{reviewing && `, over ${reviewing.over + 1}`}
      </h2>
      <div role="log" aria-live="off" aria-label="Ball-by-ball feed" className="mt-3 border-t border-rule">
        <ol>
          {items.map((b, i) => {
            const next = items[i - 1]; // newest first, so the ball above came after this one
            return (
              <Fragment key={b.seq}>
                {next && next.innings !== b.innings && (
                  <li className="border-b border-rule bg-sage px-3 py-2 text-sm tabular-nums">
                    The innings before ended on <strong>{`${b.score.runs}/${b.score.wickets}`}</strong>
                  </li>
                )}
                <BallLine ball={b} />
              </Fragment>
            );
          })}
        </ol>
      </div>
      {!reviewing && balls.length > count && (
        <button type="button" className="link tap mt-1 text-sm" onClick={() => setCount((n) => n + MORE)}>
          Show earlier balls
        </button>
      )}
    </section>
  );
}
