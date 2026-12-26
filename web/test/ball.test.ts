import { describe, expect, it } from 'vitest';
import { ballLabel, chipOf, describeBall } from '../src/lib/ball';
import { inningsInMatch, matchNumber } from '../src/lib/format';
import { makeBall } from './helpers/socket';

const b = (over: Parameters<typeof makeBall>[1]) => makeBall(1, over);

describe('chipOf: the chip text always says what happened', () => {
  it.each([
    ['dot', b({ runs_bat: 0 }), '·', 'dot'],
    ['single', b({ runs_bat: 1 }), '1', 'runs'],
    ['three', b({ runs_bat: 3 }), '3', 'runs'],
    ['four', b({ runs_bat: 4 }), '4', 'four'],
    ['six', b({ runs_bat: 6 }), '6', 'six'],
    ['wicket', b({ wicket: true, dismissal: 'bowled', runs_bat: 0 }), 'W', 'wicket'],
    ['wide', b({ legal: false, extra_type: 'wide', extras: 1, runs_bat: 0 }), 'wd', 'extra'],
    ['wide to the boundary', b({ legal: false, extra_type: 'wide', extras: 5, runs_bat: 0 }), 'wd5', 'extra'],
    ['no-ball', b({ legal: false, extra_type: 'noball', extras: 1, runs_bat: 4 }), 'nb4', 'extra'],
    ['bye', b({ extra_type: 'bye', extras: 2, runs_bat: 0 }), 'b2', 'extra'],
    ['leg bye', b({ extra_type: 'legbye', extras: 1, runs_bat: 0 }), 'lb1', 'extra'],
  ])('%s', (_name, ball, text, kind) => {
    expect(chipOf(ball)).toEqual({ text, kind });
  });

  it('a wicket keeps the runs taken on a run out', () => {
    expect(chipOf(b({ wicket: true, dismissal: 'run out', runs_bat: 1 })).text).toBe('W1');
  });
});

describe('describeBall: plain words from the ball fields only', () => {
  it.each([
    [b({ runs_bat: 0 }), 'Dot ball'],
    [b({ runs_bat: 1 }), '1 run'],
    [b({ runs_bat: 2 }), '2 runs'],
    [b({ runs_bat: 4 }), 'FOUR'],
    [b({ runs_bat: 6 }), 'SIX'],
    [b({ legal: false, extra_type: 'wide', extras: 1, runs_bat: 0 }), 'Wide, 1 run'],
    [b({ legal: false, extra_type: 'wide', extras: 5, runs_bat: 0 }), 'Wide, 5 runs'],
    [b({ legal: false, extra_type: 'noball', extras: 1, runs_bat: 0 }), 'No-ball, 1 run'],
    [b({ legal: false, extra_type: 'noball', extras: 1, runs_bat: 4 }), 'No-ball, 4 runs off the bat'],
    [b({ extra_type: 'bye', extras: 1, runs_bat: 0 }), '1 bye'],
    [b({ extra_type: 'legbye', extras: 2, runs_bat: 0 }), '2 leg byes'],
    [b({ wicket: true, dismissal: 'caught', batter: 'T. Arora', runs_bat: 0 }), 'Wicket! T. Arora is caught'],
    [b({ wicket: true, dismissal: 'run out', batter: 'T. Arora', runs_bat: 1 }), 'Wicket! T. Arora is run out, 1 run taken'],
    [b({ wicket: true, dismissal: 'lbw', batter: 'T. Arora', runs_bat: 0 }), 'Wicket! T. Arora is lbw'],
  ])('%#', (ball, text) => {
    expect(describeBall(ball)).toBe(text);
  });
});

describe('labels and numbering', () => {
  it('labels a delivery over.ball with a 0-based over', () => {
    expect(ballLabel(makeBall(1))).toBe('0.1');
    expect(ballLabel(makeBall(14))).toBe('2.2');
  });
  it('maps the demo innings counter to match and innings', () => {
    expect([1, 2, 3, 4, 211, 212].map(matchNumber)).toEqual([1, 1, 2, 2, 106, 106]);
    expect([1, 2, 3, 4, 211, 212].map(inningsInMatch)).toEqual([1, 2, 1, 2, 1, 2]);
  });
});
