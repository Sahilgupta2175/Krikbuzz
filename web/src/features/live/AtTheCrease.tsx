import { DeliveryStrip } from '../../components/Delivery';
import { cardOf, oversText, wholeInnings } from '../../lib/innings';
import { useLiveMatch } from '../../stores/live-match';
import type { Current } from './use-current';

// Ball by ball, right now: who is in, who is bowling, and the over so far
export function AtTheCrease({ current }: { current: Current }) {
  const balls = useLiveMatch((s) => s.balls);
  const last = balls.at(-1);
  const over = current.overs.at(-1);
  if (!last || !over) return null;

  const card = wholeInnings(balls).includes(last.innings) ? cardOf(balls.filter((b) => b.innings === last.innings)) : null;
  const pair = [last.batter, last.non_striker].filter((name) => !(last.wicket && name === last.batter));
  const bowler = card?.bowlers.find((b) => b.name === last.bowler);
  const toCome = over.complete ? 0 : 6 - over.balls.filter((b) => b.legal).length;

  return (
    <section aria-label="At the crease" className="grid grid-cols-2 gap-x-6 gap-y-3 border-b border-rule py-4 text-[15px] tab:grid-cols-[auto_auto_1fr] tab:gap-x-10 desk:gap-x-14">
      <div>
        <h2 className="text-[13px] text-quiet">Batting</h2>
        <ul className="tabular-nums desk:flex desk:gap-6">
          {pair.map((name) => {
            const b = card?.batters.find((x) => x.name === name);
            return (
              <li key={name}>
                {name} {b && <strong>{b.runs}</strong>} {b && <span className="text-quiet">({b.balls})</span>}
              </li>
            );
          })}
          {pair.length === 1 && <li className="text-quiet">New batter next</li>}
        </ul>
      </div>
      <div>
        <h2 className="text-[13px] text-quiet">Bowling</h2>
        <p className="tabular-nums">
          {last.bowler} {bowler && <strong>{`${bowler.wickets}/${bowler.runs}`}</strong>} {bowler && <span className="text-quiet">({oversText(bowler.legal)})</span>}
        </p>
      </div>
      <section aria-label={`Over ${over.over + 1}`} className="col-span-2 flex items-center gap-4 tab:col-span-1 tab:justify-end">
        <h2 className="shrink-0 text-[13px] text-quiet">{over.complete ? `Over ${over.over + 1}` : 'This over'}</h2>
        <DeliveryStrip balls={over.balls} toCome={toCome} height="h-9" />
      </section>
    </section>
  );
}
