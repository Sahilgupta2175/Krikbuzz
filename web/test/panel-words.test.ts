import { describe, expect, it } from 'vitest';
import { atThisStage, equation, outWords, paceLines, progress } from '../src/lib/chase';
import { oversOf } from '../src/lib/innings';
import type { Situation } from '../src/lib/situation';
import { bowl } from './helpers/innings-data';

const of = (balls = bowl('1'), more: Partial<Situation> = {}): Situation => {
  const last = balls.at(-1)!;
  return { score: last.score, batting: 'Mumbai Monsoons', bowling: 'Delhi Dynamos', oversPerInnings: 20, lastOver: oversOf(balls, last.innings, 20).findLast((o) => o.complete), ...more };
};
const first = { batting_team: 'Delhi Dynamos', runs: 40, wickets: 3 };

describe('the words of the score panel', () => {
  it.each([
    ['before a ball', of(undefined, { score: null }), 'Waiting for the first ball'],
    ['in the first over', of(bowl('1 0 4')), '3 balls bowled'],
    ['in a first innings', of(bowl('1 0 4 W 2 0 1')), 'Last over: 7 runs, 1 wicket'],
    ['in a first innings, on the matches list, which does not know the last over', of(bowl('1 0 4 W 2 0 1'), { lastOver: undefined }), 'Delhi bat next'],
    ['in a chase', of(bowl('1 0 4', { target: 41 })), 'Need 36 from 117 balls'],
    ['between innings', of(bowl('1 W W W W W W W W W W')), 'Delhi need 2 to win'],
    ['short of the target', of(bowl('1 W W W W W W W W W W', { target: 41 })), '39 runs short'],
    ['at the end', of(bowl('6', { target: 5 }), { result: 'Mumbai Monsoons won by 10 wickets' }), 'Mumbai Monsoons won by 10 wickets'],
  ])('%s', (_name, s, text) => expect(equation(s)).toBe(text));

  it('says who is ahead at the same stage, and the server\'s own rates', () => {
    const theirs = atThisStage(bowl('1 1 1 6'), 3);
    const s = of(bowl('1 0 4', { innings: 2, target: 41 }));
    expect(theirs).toBe(3);
    expect(paceLines(s, first, theirs)).toEqual(['2 runs ahead of Delhi at this stage', `Scoring at 10.00 an over, need ${s.score!.required_run_rate!.toFixed(2)}`]);
    expect(progress(s, theirs)).toEqual({ share: 5 / 41, marker: 3 / 41, label: '5 of the 41 needed' });
  });

  it('names who was just out, until the next ball', () => {
    expect(outWords(bowl('4 1 W'), 20)).toBe('Out: A. Rao, 5 from 3 balls');
    expect(outWords(bowl('4 1 W 0'), 20)).toBeNull();
    expect(outWords(bowl('1 W W W W W W W W W W'), 20)).toBeNull(); // the innings is over: there is more to say
  });

  it('claims nothing about an innings whose start is missing', () => {
    const s = of(bowl('1 0 4', { innings: 2, target: 41 }));
    expect(atThisStage(null, 3)).toBeNull();
    expect(paceLines(s, first, null)[0]).toBe('Delhi made 40/3.');
    expect(progress(s, null).marker).toBeNull();
  });
});
