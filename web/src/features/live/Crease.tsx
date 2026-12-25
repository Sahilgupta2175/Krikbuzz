import type { ReactNode } from 'react';
import { OverMarks } from '../../components/BallMark';
import { cardOf, oversText, wholeInnings } from '../../lib/innings';
import { useLiveMatch } from '../../stores/live-match';
import type { Current } from './use-current';

const Line = ({ who, does, children, strong = false }: { who: string; does?: string; children?: ReactNode; strong?: boolean }) => (
  <li className="num flex min-h-8 items-center justify-between gap-3">
    <span className={strong ? 'font-semibold' : ''}>
      {who} {does && <span className="soft font-normal">{does}</span>}
    </span>
    <span>{children}</span>
  </li>
);

/** Who is in, how they are going, who is bowling. The batter on strike is always first. */
export function Crease({ current }: { current: Current }) {
  const balls = useLiveMatch((s) => s.balls);
  const last = balls.at(-1);
  if (!last || !current.overs.at(-1)) return null;

  const card = wholeInnings(balls).includes(last.innings) ? cardOf(balls.filter((b) => b.innings === last.innings)) : null;
  // The next ball decides who faces it: after an odd run, and again after the over, they change ends
  const crossed = (last.runs_bat + (last.extra_type === 'bye' || last.extra_type === 'legbye' ? last.extras : 0)) % 2 === 1;
  const overDone = current.overs.at(-1)?.complete ?? false;
  const pair = crossed !== overDone ? [last.non_striker, last.batter] : [last.batter, last.non_striker];
  const bowler = card?.bowlers.find((b) => b.name === last.bowler);

  return (
    <ul aria-label="At the crease">
      {/* Keyed by place, not by name: when the strike changes the words change, and no line moves */}
      {pair.map((name, i) => {
        if (last.wicket && name === last.batter) return <Line key={i} who="New batter next" />;
        const b = card?.batters.find((x) => x.name === name);
        return (
          <Line key={i} who={name} does={i === 0 ? 'on strike' : undefined} strong={i === 0}>
            {b && <b>{b.runs}</b>} {b && <span className="soft">({b.balls})</span>}
          </Line>
        );
      })}
      <Line who={last.bowler} does="bowling">
        {bowler && <b>{bowler.wickets}</b>} {bowler && `for ${bowler.runs}`} {bowler && <span className="soft">({oversText(bowler.legal)})</span>}
      </Line>
    </ul>
  );
}

export function ThisOver({ current }: { current: Current }) {
  const over = current.overs.at(-1);
  const newest = useLiveMatch((s) => s.balls.at(-1)?.seq);
  if (!over) return null;
  return (
    <section aria-label={`Over ${over.over + 1}`} className="flex items-center justify-between gap-3">
      <h2 className="h3 shrink-0 whitespace-nowrap">{over.complete ? `Over ${over.over + 1}` : 'This over'}</h2>
      <OverMarks balls={over.balls} toCome={over.complete ? 0 : 6 - over.balls.filter((b) => b.legal).length} fresh={newest} />
    </section>
  );
}
