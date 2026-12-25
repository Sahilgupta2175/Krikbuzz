import { useState, type KeyboardEvent, type PointerEvent } from 'react';
import { verdict } from '../../lib/chase';
import { oversText, runsAfter, wholeInnings } from '../../lib/innings';
import { shortTeam } from '../../lib/words';
import { useLiveMatch } from '../../stores/live-match';
import type { Ball } from '../../types/api';
import type { Current } from '../live/use-current';

const line = (balls: Ball[], length: number, top: number) => [`0,${top}`, ...balls.map((b) => `${Math.min(b.score.legal_balls, length)},${top - b.score.runs}`)].join(' ');
const count = (balls: Ball[], test: (b: Ball) => boolean) => balls.filter(test).length;

function tally(balls: Ball[], from: number, to: number): string {
  const part = balls.filter((b) => b.over >= from && b.over < to);
  return part.length === 0 ? '–' : `${part.reduce((n, b) => n + b.runs_bat + b.extras, 0)}/${count(part, (b) => b.wicket)}`;
}

// Both innings on one pair of axes, ball for ball: is the chase ahead or behind? Only from innings that are here from
// their first ball.
export function Compare({ current }: { current: Current }) {
  const balls = useLiveMatch((s) => s.balls);
  const [at, setAt] = useState<number | null>(null); // the over being read
  const whole = wholeInnings(balls);
  const { score, innings, batting, first, oversPerInnings, result } = current;
  if (!score || !first) return <p className="card soft">The comparison starts with the second innings.</p>;
  if (!whole.includes(innings) || !whole.includes(first.number)) return <p className="card soft">Not enough recorded balls to compare.</p>;

  const chase = balls.filter((b) => b.innings === innings);
  const set = balls.filter((b) => b.innings === first.number);
  const length = oversPerInnings * 6;
  const top = Math.ceil(Math.max(first.runs, score.runs, 50) / 50) * 50;
  const [chasing, setting] = [shortTeam(batting), shortTeam(first.batting_team)];
  const now = Math.ceil(score.legal_balls / 6);
  const legal = at === null ? score.legal_balls : Math.min(at * 6, score.legal_balls);
  const [mine, theirs] = [at === null ? score.runs : runsAfter(chase, legal), runsAfter(set, legal)];

  const onMove = (e: PointerEvent<HTMLElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    setAt(Math.min(now, Math.max(1, Math.round(((e.clientX - box.left) / box.width) * oversPerInnings))));
  };
  const onKeyDown = (e: KeyboardEvent) => {
    const to = { ArrowLeft: (at ?? now) - 1, ArrowRight: (at ?? now) + 1, Home: 1, End: now, Escape: 0 }[e.key];
    if (to === undefined) return;
    e.preventDefault();
    setAt(to < 1 && e.key !== 'Escape' ? 1 : to < 1 || to >= now ? null : to);
  };
  const x = (balls: number) => `${(balls / length) * 100}%`;
  const y = (runs: number) => `${100 - (runs / top) * 100}%`;
  const phases = [
    [0, 6],
    [6, 15],
    [15, 20],
  ].map(([a = 0, b = 0]) => ({ name: `Overs ${a + 1} to ${b}${score.legal_balls > a * 6 && score.legal_balls < b * 6 ? ' so far' : ''}`, cells: [chase, set].map((i) => tally(i, a, b)) }));
  const rows = [
    ...(oversPerInnings === 20 ? phases : []),
    { name: 'Fours', cells: [chase, set].map((i) => count(i, (b) => b.runs_bat === 4)) },
    { name: 'Sixes', cells: [chase, set].map((i) => count(i, (b) => b.runs_bat === 6)) },
    { name: 'Balls without a run', cells: [chase, set].map((i) => count(i, (b) => b.legal && b.runs_bat + b.extras === 0)) },
  ];

  return (
    <div className="stack">
      <section aria-labelledby="compare-title" className="card">
        <h2 id="compare-title" className="h2 num">
          {at === null && result ? result : verdict(mine, theirs, setting)}
        </h2>
        <p className="soft num min-h-6">
          {at === null ? `At the same stage, after ${oversText(legal)} overs.` : `After ${oversText(legal)} overs: ${chasing} ${mine}, ${setting} ${theirs}.`}
        </p>
        <div
          role="slider"
          tabIndex={0}
          aria-label="Overs compared"
          aria-valuemin={1}
          aria-valuemax={Math.max(1, now)}
          aria-valuenow={at ?? Math.max(1, now)}
          aria-valuetext={`After ${oversText(legal)} overs: ${chasing} ${mine}, ${setting} ${theirs}`}
          className="relative mt-5 h-[220px] touch-pan-y"
          onPointerMove={onMove}
          onPointerDown={onMove}
          onPointerLeave={() => setAt(null)}
          onKeyDown={onKeyDown}
          onBlur={() => setAt(null)}
        >
          {Array.from({ length: top / 50 }, (_, i) => (i + 1) * 50).map((tick) => (
            <div key={tick} aria-hidden="true" className="absolute inset-x-0 border-t border-line" style={{ top: y(tick) }}>
              <span className="label soft num absolute">{tick}</span>
            </div>
          ))}
          <svg aria-hidden="true" viewBox={`0 0 ${length} ${top}`} preserveAspectRatio="none" className="absolute inset-0 size-full overflow-visible" fill="none" strokeLinejoin="round" strokeLinecap="round">
            <polyline points={line(set, length, top)} stroke="var(--edge)" strokeWidth="3" vectorEffect="non-scaling-stroke" />
            <polyline points={line(chase, length, top)} stroke="var(--accent)" strokeWidth="5" vectorEffect="non-scaling-stroke" />
          </svg>
          <span aria-hidden="true" className="absolute size-3.5 -translate-1/2 rounded-full border-3 border-card bg-accent" style={{ left: x(legal), top: y(mine) }} />
        </div>
        <div aria-hidden="true" className="label soft num relative mt-1.5 h-5">
          {Array.from({ length: oversPerInnings / 5 }, (_, i) => (i + 1) * 5).map((o) => (
            <span key={o} className={`absolute ${o === oversPerInnings ? '-translate-x-full' : '-translate-x-1/2'}`} style={{ left: x(o * 6) }}>
              {o}
            </span>
          ))}
        </div>
        <p className="legend small soft">
          <span>
            <i style={{ height: 5, width: 18, background: 'var(--accent)' }} /> {chasing}
          </span>
          <span>
            <i style={{ height: 3, width: 18, background: 'var(--edge)' }} /> {setting}
          </span>
        </p>
      </section>
      <section aria-label="Phases" className="card">
        <table className="table">
          <thead>
            <tr>
              <td />
              <th scope="col">{chasing}</th>
              <th scope="col">{setting}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.name}>
                <th scope="row">{r.name}</th>
                {r.cells.map((c, i) => (
                  <td key={i} style={{ width: 92 }}>
                    {i === 0 ? <b>{c}</b> : c}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </div>
  );
}
