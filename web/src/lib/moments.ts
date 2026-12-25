// Key moments, found by rule and never by opinion: a fan can check each one in the ball marks.
import type { Ball } from '../types/api';
import { cardOf, oversOf, runsAfter } from './innings';
import { shortTeam } from './words';

export const BIG_OVER = 15;
export type Moment = {
  key: string;
  /** 0-based, to open it in the chart */
  over: number;
  /** The delivery, or undefined when the whole over is the moment */
  ball?: Ball;
  /** Runs of the over, for a moment that is a whole over */
  runs?: number;
  fact: string;
  rest: string;
};

/** Newest first. `mine` is one innings; `first` is the innings being chased, when it is here from its first ball. */
export function moments(mine: Ball[], oversPerInnings: number, first: Ball[] = [], team = ''): Moment[] {
  const out: { at: number; moment: Moment }[] = [];
  const innings = mine[0]?.innings;
  if (innings === undefined) return [];
  const before = new Map<string, number>();

  mine.forEach((b, i) => {
    const had = before.get(b.batter) ?? 0;
    const has = had + b.runs_bat;
    before.set(b.batter, has);
    const score = `${b.score.runs}/${b.score.wickets}`;
    const add = (kind: string, fact: string, rest: string) => out.push({ at: b.seq, moment: { key: `${b.seq}-${kind}`, over: b.over, ball: b, fact, rest } });
    if (b.runs_bat === 6) add('six', `Six by ${b.batter}`, `, ${score}`);
    for (const mark of [50, 100]) if (had < mark && has >= mark) add(String(mark), `${mark} for ${b.batter}`, `, from ${cardOf(mine.slice(0, i + 1)).batters.find((x) => x.name === b.batter)?.balls} balls`);
    if (b.wicket) add('wicket', `${b.batter} out for ${has}`, `, ${b.dismissal ?? 'out'}, ${score}`);
    if (b.score.target !== null && b.score.runs >= b.score.target) add('won', 'The target is reached', `, ${score}`);
  });

  const overs = oversOf(mine, innings, oversPerInnings).filter((o) => o.complete);
  let swing = { by: 0, over: -1 };
  for (const o of overs) {
    const last = o.balls.at(-1) as Ball;
    const bowler = (o.balls[0] as Ball).bowler;
    const add = (kind: string, fact: string, rest: string) => out.push({ at: last.seq + 0.5, moment: { key: `${last.seq}-${kind}`, over: o.over, runs: o.runs, fact, rest } });
    if (o.runs >= BIG_OVER) add('big', `${o.runs} off over ${o.over + 1}`, `, bowled by ${bowler}`);
    if (o.runs === 0) add('maiden', 'A maiden', `, over ${o.over + 1} by ${bowler}`);
    if (first.length > 0) {
      const theirs = runsAfter(first, o.after.legal_balls) - runsAfter(first, o.before.legal_balls);
      if (Math.abs(o.runs - theirs) > Math.abs(swing.by)) swing = { by: o.runs - theirs, over: o.over };
    }
  }
  const turn = overs.find((o) => o.over === swing.over);
  if (turn && Math.abs(swing.by) >= 6) {
    const who = team ? `${shortTeam(team)} ` : '';
    const last = turn.balls.at(-1) as Ball;
    out.push({ at: last.seq + 0.6, moment: { key: `${last.seq}-swing`, over: turn.over, runs: turn.runs, fact: 'Biggest swing', rest: `, over ${turn.over + 1}: ${who}${swing.by > 0 ? 'gained' : 'lost'} ${Math.abs(swing.by)} on the other side` } });
  }
  return out.sort((a, b) => b.at - a.at).map((e) => e.moment);
}
