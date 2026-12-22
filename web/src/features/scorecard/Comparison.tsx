import { useState, type PointerEvent } from 'react';
import { oversText, runsAfter, wholeInnings } from '../../lib/innings';
import { plural, shortTeam } from '../../lib/words';
import { useLiveMatch } from '../../stores/live-match';
import type { Ball } from '../../types/api';
import type { Current } from '../live/use-current';

const line = (balls: Ball[], length: number, top: number) => [`0,${top}`, ...balls.map((b) => `${Math.min(b.score.legal_balls, length)},${top - b.score.runs}`)].join(' ');

// The two innings on one pair of axes, ball for ball: is the chase ahead or behind? Only drawn in a chase, and only
// from innings that are here from their first ball.
export function Comparison({ current, oversPerInnings }: { current: Current; oversPerInnings: number }) {
  const balls = useLiveMatch((s) => s.balls);
  const [at, setAt] = useState<number | null>(null); // the over under the pointer

  const whole = wholeInnings(balls);
  const { score, innings, batting, first } = current;
  if (!score || !first || !whole.includes(innings) || !whole.includes(first.number)) return null;

  const chase = balls.filter((b) => b.innings === innings);
  const set = balls.filter((b) => b.innings === first.number);
  const length = oversPerInnings * 6;
  const top = Math.ceil(Math.max(first.runs, score.runs, 50) / 50) * 50;
  const [chasing, setting] = [shortTeam(batting), shortTeam(first.batting_team)];

  const legal = at === null ? score.legal_balls : Math.min(at * 6, score.legal_balls);
  const [mine, theirs] = [at === null ? score.runs : runsAfter(chase, legal), runsAfter(set, legal)];
  const lead = mine - theirs;
  const verdict = lead === 0 ? `level with ${setting}` : `${plural(Math.abs(lead), 'run')} ${lead > 0 ? 'ahead of' : 'behind'} ${setting}`;

  const onMove = (e: PointerEvent<HTMLDivElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    setAt(Math.max(1, Math.min(oversPerInnings, Math.round(((e.clientX - box.left) / box.width) * oversPerInnings))));
  };

  const y = (runs: number) => `${100 - (runs / top) * 100}%`;
  const x = (l: number) => `${(l / length) * 100}%`;
  return (
    <section aria-labelledby="compare-title">
      <h2 id="compare-title" className="headline text-[22px] sm:text-[25px]">
        How the chase compares
      </h2>
      <p className="mt-1 min-h-12 text-[15px] tabular-nums">
        After {oversText(legal)} overs {chasing} are <strong>{verdict}</strong> at the same stage.
      </p>
      <div className="mt-2 pl-8">
        <div className="relative h-44 border-b border-ink tab:h-52" onPointerMove={onMove} onPointerLeave={() => setAt(null)}>
          {Array.from({ length: top / 50 }, (_, i) => (i + 1) * 50).map((tick) => (
            <div key={tick} aria-hidden="true" className="absolute inset-x-0 border-t border-rule/70" style={{ top: y(tick) }}>
              <span className="absolute right-full -translate-y-1/2 pr-2 text-xs text-quiet tabular-nums">{tick}</span>
            </div>
          ))}
          <svg role="img" aria-label={`Runs after each ball. ${chasing} ${score.runs} after ${score.overs} overs, ${setting} ${theirs} at the same stage and ${first.runs} in all.`} viewBox={`0 0 ${length} ${top}`} preserveAspectRatio="none" className="absolute inset-0 size-full overflow-visible" fill="none" strokeLinejoin="round">
            <polyline points={line(set, length, top)} stroke="var(--color-edge)" strokeWidth="2" strokeDasharray="5 4" vectorEffect="non-scaling-stroke" />
            <polyline points={line(chase, length, top)} stroke="var(--color-ink)" strokeWidth="3" vectorEffect="non-scaling-stroke" />
          </svg>
          {[...set, ...chase].filter((b) => b.wicket).map((b) => (
            <span key={b.seq} aria-hidden="true" className="absolute size-2 -translate-1/2 rounded-full bg-red ring-2 ring-paper" style={{ left: x(b.score.legal_balls), top: y(b.score.runs) }} />
          ))}
          {at !== null && <span aria-hidden="true" className="absolute inset-y-0 border-l border-orange" style={{ left: x(legal) }} />}
        </div>
        <div aria-hidden="true" className="relative h-6 text-xs text-quiet tabular-nums">
          {Array.from({ length: oversPerInnings / 5 }, (_, i) => (i + 1) * 5).map((o) => (
            <span key={o} className={`absolute top-1.5 ${o === oversPerInnings ? '-translate-x-full' : '-translate-x-1/2'}`} style={{ left: x(o * 6) }}>
              {o}
            </span>
          ))}
        </div>
      </div>
      <ul className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-[13px] text-quiet">
        <li className="flex items-center gap-2">
          <span aria-hidden="true" className="w-5 border-t-3 border-ink" /> {chasing}
        </li>
        <li className="flex items-center gap-2">
          <span aria-hidden="true" className="w-5 border-t-2 border-dashed border-edge" /> {setting}, {`${first.runs}/${first.wickets}`} in all
        </li>
        <li className="flex items-center gap-2">
          <span aria-hidden="true" className="size-2 rounded-full bg-red" /> Wicket
        </li>
      </ul>
    </section>
  );
}
