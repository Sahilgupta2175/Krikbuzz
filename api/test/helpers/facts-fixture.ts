import type { FactBall, FactsInput } from '../../src/modules/ai/facts.js';

export const fb = (o: Partial<FactBall> & Pick<FactBall, 'over_no' | 'ball_in_over'>): FactBall => ({
  legal: true, runs_bat: 0, extras: 0, extra_type: null, wicket: false, dismissal: null,
  batter: 'A. Rao', non_striker: 'N. Desai', bowler: 'K. Mehta', ...o,
});

// Worked by hand (see facts.test.ts). Over 0 by Mehta, then two deliveries and a no-ball of over 1 by Patkar.
export const SCENARIO: FactBall[] = [
  fb({ over_no: 0, ball_in_over: 1, batter: 'A. Rao', non_striker: 'N. Desai', runs_bat: 1 }),
  fb({ over_no: 0, ball_in_over: 2, batter: 'N. Desai', non_striker: 'A. Rao', runs_bat: 4 }),
  fb({ over_no: 0, ball_in_over: 3, batter: 'N. Desai', non_striker: 'A. Rao', legal: false, extra_type: 'wide', extras: 1 }),
  fb({ over_no: 0, ball_in_over: 3, batter: 'N. Desai', non_striker: 'A. Rao', runs_bat: 0 }),
  fb({ over_no: 0, ball_in_over: 4, batter: 'N. Desai', non_striker: 'A. Rao', wicket: true, dismissal: 'bowled' }),
  fb({ over_no: 0, ball_in_over: 5, batter: 'V. Naik', non_striker: 'A. Rao', runs_bat: 6 }),
  fb({ over_no: 0, ball_in_over: 6, batter: 'V. Naik', non_striker: 'A. Rao', runs_bat: 2 }),
  fb({ over_no: 1, ball_in_over: 1, batter: 'A. Rao', non_striker: 'V. Naik', bowler: 'T. Patkar', legal: false, extra_type: 'noball', extras: 1, runs_bat: 4 }),
  fb({ over_no: 1, ball_in_over: 1, batter: 'A. Rao', non_striker: 'V. Naik', bowler: 'T. Patkar' }),
  fb({ over_no: 1, ball_in_over: 2, batter: 'A. Rao', non_striker: 'V. Naik', bowler: 'T. Patkar', extra_type: 'legbye', extras: 2 }),
];

export const INPUT: FactsInput = {
  oversPerInnings: 20, inningsInMatch: 1, battingTeam: 'Mumbai Monsoons', bowlingTeam: 'Delhi Dynamos', target: null, balls: SCENARIO,
};
