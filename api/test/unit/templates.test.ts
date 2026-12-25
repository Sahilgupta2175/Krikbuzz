import { describe, expect, it } from 'vitest';
import { ballFacts } from '../../src/modules/ai/commentary.js';
import { allowedNumbers, passesNumberGuard } from '../../src/modules/ai/number-guard.js';
import { templateCommentary, type CommentaryBall } from '../../src/modules/ai/templates.js';

const ball = (o: Partial<CommentaryBall> = {}): CommentaryBall => ({
  seq: 10, over: 3, ball_in_over: 2, legal: true, runs_bat: 0, extras: 0, extra_type: null, wicket: false, dismissal: null,
  batter: 'A. Rao', bowler: 'K. Mehta', score: { runs: 143, wickets: 4, overs: '16.2' }, ...o,
});

describe('template commentary', () => {
  it.each([
    ['a dot', {}, /no run|Dot ball/],
    ['a single', { runs_bat: 1 }, /takes 1|1 run\b/],
    ['three', { runs_bat: 3 }, /3/],
    ['a four', { runs_bat: 4 }, /FOUR|4 runs/],
    ['a six', { runs_bat: 6 }, /SIX|6/],
    ['a wicket', { wicket: true, dismissal: 'bowled' }, /OUT|Gone/],
    ['a wide', { extra_type: 'wide' as const, extras: 1, legal: false }, /Wide/],
    ['a no-ball with runs', { extra_type: 'noball' as const, extras: 1, runs_bat: 4, legal: false }, /No-ball.*4/],
    ['a no-ball without runs', { extra_type: 'noball' as const, extras: 1, legal: false }, /No-ball/],
    ['byes', { extra_type: 'bye' as const, extras: 2 }, /2 byes/],
    ['a single bye', { extra_type: 'bye' as const, extras: 1 }, /1 bye,/],
    ['leg-byes', { extra_type: 'legbye' as const, extras: 1 }, /1 leg bye/],
  ])('%s', (_name, o, expected) => expect(templateCommentary(ball(o))).toMatch(expected));

  it('wicket lines say how the batter was out and the score', () => {
    const text = templateCommentary(ball({ wicket: true, dismissal: 'caught' }));
    expect(text).toContain('caught');
    expect(text).toContain('143/4');
  });

  it('is the same for the same ball and varies between balls (seq picks the wording)', () => {
    expect(templateCommentary(ball({ seq: 4 }))).toBe(templateCommentary(ball({ seq: 4 })));
    expect(new Set([0, 1].map((seq) => templateCommentary(ball({ seq, runs_bat: 1 })))).size).toBe(2);
  });

  const everyKind = [
    ...[0, 1, 2, 3, 4, 6].map((runs_bat) => ({ runs_bat })),
    ...[1, 5].map((extras) => ({ extra_type: 'wide' as const, extras, legal: false })),
    ...[0, 1, 4].map((runs_bat) => ({ extra_type: 'noball' as const, extras: 1, runs_bat, legal: false })),
    ...(['bye', 'legbye'] as const).flatMap((extra_type) => [1, 2, 4].map((extras) => ({ extra_type, extras }))),
    ...['bowled', 'caught', 'lbw', 'stumped', 'run out', null].map((dismissal) => ({ wicket: true, dismissal })),
  ].flatMap((o) => [0, 1].map((seq) => templateCommentary(ball({ seq, ...o }))));

  // The brief allows a line "from the ball data only". The data holds who, how many runs and how a batter was out,
  // but not the shot, where the ball pitched or went, or how it looked.
  it('says nothing the ball data does not hold', () => {
    const invented = /leg side|off side|\bgap|stands|\bpads|defend|\btight|works? it|push|free|scamper|launch|huge|crack|sends|straight|cover|crowd/i;
    expect(everyKind.filter((line) => invented.test(line))).toEqual([]);
  });

  it('does not give the bowler a run out', () => {
    const lines = [0, 1].map((seq) => templateCommentary(ball({ seq, wicket: true, dismissal: 'run out' })));
    expect(lines.filter((l) => l.includes('K. Mehta'))).toEqual([]);
    expect(lines.every((l) => l.includes('A. Rao') && l.includes('run out') && l.includes('143/4'))).toBe(true);
  });

  it('contains no number that is not in the ball: every template passes the number guard', () => {
    for (let seq = 0; seq < 4; seq++) {
      for (const runs_bat of [0, 1, 2, 3, 4, 6]) {
        for (const extra of [null, 'wide', 'noball', 'bye', 'legbye'] as const) {
          const b = ball({ seq, runs_bat: extra === 'wide' || extra === 'bye' || extra === 'legbye' ? 0 : runs_bat, extra_type: extra, extras: extra ? 1 : 0, legal: extra === null || extra === 'bye' || extra === 'legbye' });
          const text = templateCommentary(b);
          const allowed = allowedNumbers(JSON.stringify(ballFacts(b)));
          expect(passesNumberGuard(text, allowed), text).toBe(true);
        }
      }
      const out = ball({ seq, wicket: true, dismissal: 'run out' });
      expect(passesNumberGuard(templateCommentary(out), allowedNumbers(JSON.stringify(ballFacts(out)))), 'wicket').toBe(true);
    }
  });
});
