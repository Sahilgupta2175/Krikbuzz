import type { Pool, PoolClient } from 'pg';
import { AppError } from '../../lib/errors.js';
import { SCORING } from '../predictions/buckets.js';
import { inningsInfo, matchTeams, type SimState, type Step } from '../simulator/engine.js';
import { toBallMessage, type BallMessage, type BallRowWithTotals } from './serializers.js';

type Db = Pool | PoolClient;

// Every stored ball with seq > since, in order, each carrying the score right after it.
// The running totals are window sums over the whole match, filtered AFTER summing, so a replay
// that starts mid-innings still shows the correct score (docs/05 section 5.2).
export async function ballsSince(db: Db, matchId: string, since: number, limit: number): Promise<BallMessage[]> {
  const { rows } = await db.query<BallRowWithTotals>(
    `select * from (
       select b.match_id, b.seq, b.innings, b.over_no, b.ball_in_over, b.legal, b.runs_bat, b.extras,
              b.extra_type, b.wicket, b.dismissal, b.batter, b.non_striker, b.bowler,
              b.commentary, b.commentary_source, b.created_at,
              i.target, m.overs_per_innings,
              (sum(b.runs_bat + b.extras) over w)::int                    as runs,
              (count(*) filter (where b.wicket) over w)::int              as wickets,
              (count(*) filter (where b.legal) over w)::int               as legal_balls
         from balls b
         join innings i on i.match_id = b.match_id and i.number = b.innings
         join matches m on m.id = b.match_id
        where b.match_id = $1
       window w as (partition by b.innings order by b.seq)
     ) t
      where t.seq > $2
      order by t.seq
      limit $3`,
    [matchId, since, limit],
  );
  return rows.map(toBallMessage);
}

/** Who is writing: the runner's id, the seq its state is based on, and how long the match stays its own */
export type Driver = { owner: string; expectedSeq: number; leaseMs: number };

/** Another process holds the match, or wrote since this one last did. Nothing was stored. */
export class NotDriverError extends Error {}

export type Settled = { actualRuns: number; scored: number };

// Stores one delivery and everything it changes through record_ball(): one statement, one round trip.
export async function writeBall(
  db: Db,
  matchId: string,
  step: Step,
  before: SimState,
  driver: Driver,
): Promise<{ ball: BallMessage; settled: Settled | null }> {
  const d = step.delivery;
  const payload = {
    match_id: matchId,
    owner: driver.owner,
    expected_seq: driver.expectedSeq,
    lease_ms: driver.leaseMs,
    delivery: d,
    state: step.after,
    innings: inningsInfo(before),
    ...matchTeams(before),
    innings_ended: step.inningsEnded,
    result: step.result,
    // The demo match never completes: the next fixture simply continues the innings numbering
    complete_match: step.matchEnded && !before.isDemo,
    // The 6th legal ball completes an over, and an innings can also end mid-over
    settle: (d.legal && d.ball_in_over === 6) || step.inningsEnded,
    scoring: SCORING,
  };
  type Result = { ball: Omit<BallRowWithTotals, 'created_at'> & { created_at: string }; settled: Settled | null };
  try {
    const { rows } = await db.query<{ result: Result }>('select record_ball($1::jsonb) as result', [JSON.stringify(payload)]);
    const { ball, settled } = (rows[0] as { result: Result }).result;
    return { ball: toBallMessage({ ...ball, created_at: new Date(ball.created_at) }), settled };
  } catch (err) {
    const code = (err as { code?: string }).code;
    if (code === 'KB001') throw new NotDriverError(`another process drives match ${matchId}`);
    if (code === 'KB404') throw new AppError(404, 'MATCH_NOT_FOUND', 'No such match');
    throw err;
  }
}
