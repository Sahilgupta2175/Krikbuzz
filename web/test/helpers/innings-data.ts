import type { Ball, Score } from '../../src/types/api';
import { makeBall } from './socket';

// Bowls an innings from short codes, with the running totals the server would send:
// a number is runs off the bat, W a wicket (W1: run out, one taken), wd/wd5, nb/nb4 (runs off the bat), b2, lb1
export function bowl(codes: string, opts: { innings?: number; firstSeq?: number; target?: number; bowlers?: string[] } = {}): Ball[] {
  const { innings = 1, firstSeq = 1, target = null, bowlers = ['T. Patkar', 'K. Sen'] } = opts;
  let [runs, wickets, legal] = [0, 0, 0];
  return codes.trim().split(/\s+/).map((code, i) => {
    const [, kind = '', n = ''] = /^(W|wd|nb|b|lb)?(\d*)$/.exec(code) as RegExpExecArray;
    const isLegal = kind !== 'wd' && kind !== 'nb';
    const over = Math.floor(legal / 6);
    const runs_bat = kind === '' || kind === 'nb' || kind === 'W' ? Number(n || 0) : 0;
    const extras = kind === 'nb' ? 1 : kind === 'wd' || kind === 'b' || kind === 'lb' ? Number(n || 1) : 0;
    const ball_in_over = (legal % 6) + 1;
    runs += runs_bat + extras;
    wickets += Number(kind === 'W');
    legal += Number(isLegal);
    const score: Score = {
      innings, runs, wickets, legal_balls: legal, overs: `${Math.floor(legal / 6)}.${legal % 6}`, run_rate: legal ? Math.round((runs * 600) / legal) / 100 : 0,
      target, required_run_rate: target === null ? null : Math.max(0, Math.round(((target - runs) * 600) / Math.max(1, 120 - legal)) / 100),
    };
    return makeBall(firstSeq + i, {
      innings, over, ball_in_over, legal: isLegal, runs_bat, extras, score, bowler: bowlers[over % bowlers.length] as string,
      extra_type: ({ wd: 'wide', nb: 'noball', b: 'bye', lb: 'legbye' } as const)[kind as 'wd'] ?? null,
      wicket: kind === 'W', dismissal: kind === 'W' ? (n ? 'run out' : 'caught') : null,
    });
  });
}
