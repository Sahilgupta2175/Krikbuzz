import { Fragment, useState } from 'react';
import { AiMark } from '../../components/AiMark';
import { BallMark } from '../../components/BallMark';
import { Segments } from '../../components/Segments';
import { Skeleton } from '../../components/Skeleton';
import { ballLabel, describeBall } from '../../lib/ball';
import { oversOf, wholeInnings, type Over } from '../../lib/innings';
import { moments } from '../../lib/moments';
import type { OverRef } from '../../lib/over-ref';
import { overTally } from '../../lib/story';
import { shortTeam } from '../../lib/words';
import { useLiveMatch } from '../../stores/live-match';
import type { Ball } from '../../types/api';
import type { Current } from './use-current';

const FIRST = 6;
const MORE = 24;

const BallLine = ({ ball }: { ball: Ball }) => (
  <li className="fresh">
    <span className="no soft small num">{ballLabel(ball)}</span>
    <BallMark ball={ball} />
    <p className="say">
      {ball.commentary ?? describeBall(ball)}
      {ball.commentary_source === 'llm' && <AiMark />}
      <span className="sr-only">{`. ${ball.bowler} to ${ball.batter}`}</span>
    </p>
  </li>
);

type Props = { current: Current; reviewing?: Over; onOpen: (ref: OverRef) => void };

// Newest first. It follows play, or shows the over that is open in the chart. A log region that is not announced:
// screen-reader users read it on demand, the page itself says the key moments.
export function Feed({ current, reviewing, onOpen }: Props) {
  const balls = useLiveMatch((s) => s.balls);
  const ready = useLiveMatch((s) => s.ready);
  const [count, setCount] = useState(FIRST);
  const [view, setView] = useState<'all' | 'key'>('all');

  if (balls.length === 0) return ready ? <p className="card soft">Waiting for the first ball.</p> : <Skeleton lines={2} label="Loading the ball-by-ball feed" />;

  const { innings, first, oversPerInnings, batting } = current;
  const whole = wholeInnings(balls);
  const mine = balls.filter((b) => b.innings === innings);
  const theirs = first && whole.includes(first.number) ? balls.filter((b) => b.innings === first.number) : [];
  const key = whole.includes(innings) ? moments(mine, oversPerInnings, theirs, batting) : [];
  const showKey = view === 'key' && key.length > 0 && !reviewing;
  const items = (reviewing ? reviewing.balls : balls.slice(-count)).toReversed();
  const ends = new Map([...new Set(items.map((b) => b.innings))].flatMap((n) => oversOf(balls, n, oversPerInnings).filter((o) => o.complete).map((o) => [(o.balls.at(-1) as Ball).seq, o] as const)));
  const cityOf = (o: Over) => shortTeam(o.innings === innings ? batting : o.innings === first?.number ? first.batting_team : '');

  return (
    <section aria-labelledby="feed-title" className="card">
      {key.length > 0 && !reviewing ? (
        <>
          <h2 id="feed-title" className="sr-only">
            Ball by ball
          </h2>
          <Segments label="What to list" options={[{ id: 'all', label: 'Every ball' }, { id: 'key', label: 'Key moments' }]} value={view} onChange={setView} />
        </>
      ) : (
        <h2 id="feed-title" className="h3">
          Ball by ball{reviewing && `, over ${reviewing.over + 1}`}
        </h2>
      )}
      <div role="log" aria-live="off" aria-label={showKey ? 'Key moments' : 'Ball-by-ball feed'} className="mt-2">
        {showKey ? (
          <ul className="feed">
            {key.slice(0, 12).map((m) => (
              <li key={m.key}>
                <span className="no soft small num">{m.ball ? ballLabel(m.ball) : m.over + 1}</span>
                {m.ball ? <BallMark ball={m.ball} /> : <span className="ball num">{m.runs}</span>}
                <button type="button" className="say min-h-11 text-left" onClick={() => onOpen({ innings, over: m.over })}>
                  <b>{m.fact}</b>
                  {m.rest}
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <ol className="feed">
            {items.map((b, i) => {
              const next = items[i - 1]; // newest first, so the ball above came after this one
              const end = reviewing ? undefined : ends.get(b.seq);
              return (
                <Fragment key={b.seq}>
                  {next && next.innings !== b.innings && <li className="h3">The innings before ended on {`${b.score.runs}/${b.score.wickets}`}</li>}
                  {end && (
                    <li className="end num">
                      <button type="button" onClick={() => onOpen({ innings: end.innings, over: end.over })}>
                        {`End of over ${end.over + 1}: ${overTally(end)}, ${cityOf(end)} ${end.after.runs}/${end.after.wickets}`}
                      </button>
                    </li>
                  )}
                  <BallLine ball={b} />
                </Fragment>
              );
            })}
          </ol>
        )}
      </div>
      {!reviewing && !showKey && balls.length > count && (
        <button type="button" className="btn mt-2.5" onClick={() => setCount((n) => n + MORE)}>
          Show earlier balls
        </button>
      )}
    </section>
  );
}
