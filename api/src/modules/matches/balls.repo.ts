import type { Pool, PoolClient } from 'pg';
import type { Delivery } from '../simulator/engine.js';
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

export async function insertBall(db: Db, matchId: string, seq: number, d: Delivery): Promise<void> {
  await db.query(
    `insert into balls (match_id, seq, innings, over_no, ball_in_over, legal, runs_bat, extras, extra_type,
                        wicket, dismissal, batter, non_striker, bowler)
     values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14)`,
    [matchId, seq, d.innings, d.over_no, d.ball_in_over, d.legal, d.runs_bat, d.extras, d.extra_type,
      d.wicket, d.dismissal, d.batter, d.non_striker, d.bowler],
  );
}
