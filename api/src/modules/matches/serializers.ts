import { scoreSnapshot, type ScoreSnapshot } from './scoreboard.js';

// One shape for a ball everywhere: the REST /balls endpoint and the live WebSocket message (docs/06).
export type BallMessage = {
  type: 'ball';
  match_id: string;
  seq: number;
  innings: number;
  over: number;
  ball_in_over: number;
  legal: boolean;
  runs_bat: number;
  extras: number;
  extra_type: string | null;
  wicket: boolean;
  dismissal: string | null;
  batter: string;
  non_striker: string;
  bowler: string;
  commentary: string | null;
  commentary_source: string | null;
  created_at: string;
  /** The score right after this ball, worked out from the stored rows */
  score: ScoreSnapshot;
};

// Row returned by ballsSince(): a ball plus the running totals of its innings up to and including it
export type BallRowWithTotals = {
  match_id: string;
  seq: string; // bigint arrives as a string
  innings: number;
  over_no: number;
  ball_in_over: number;
  legal: boolean;
  runs_bat: number;
  extras: number;
  extra_type: string | null;
  wicket: boolean;
  dismissal: string | null;
  batter: string;
  non_striker: string;
  bowler: string;
  commentary: string | null;
  commentary_source: string | null;
  created_at: Date;
  target: number | null;
  overs_per_innings: number;
  runs: number;
  wickets: number;
  legal_balls: number;
};

export function toBallMessage(r: BallRowWithTotals): BallMessage {
  return {
    type: 'ball',
    match_id: r.match_id,
    seq: Number(r.seq),
    innings: r.innings,
    over: r.over_no,
    ball_in_over: r.ball_in_over,
    legal: r.legal,
    runs_bat: r.runs_bat,
    extras: r.extras,
    extra_type: r.extra_type,
    wicket: r.wicket,
    dismissal: r.dismissal,
    batter: r.batter,
    non_striker: r.non_striker,
    bowler: r.bowler,
    commentary: r.commentary,
    commentary_source: r.commentary_source,
    created_at: r.created_at.toISOString(),
    score: scoreSnapshot(
      { runs: r.runs, wickets: r.wickets, legalBalls: r.legal_balls },
      { innings: r.innings, target: r.target, oversPerInnings: r.overs_per_innings },
    ),
  };
}
