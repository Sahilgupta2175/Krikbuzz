import { tx } from '../../db/pool.js';
import { AppError } from '../../lib/errors.js';
import { pool } from '../../db/pool.js';
import { logger } from '../../lib/logger.js';
import { env } from '../../config/env.js';
import { commentary } from '../ai/commentary.js';
import { summaries } from '../ai/summary.service.js';
import { leaderboard } from '../predictions/predictions.repo.js';
import { settleOver } from '../predictions/predictions.service.js';
import { hub } from '../realtime/hub.js';
import { inningsInfo, matchTeams, type SimState, type Step } from '../simulator/engine.js';
import { ballsSince, insertBall } from './balls.repo.js';
import type { BallMessage } from './serializers.js';

// Stores one delivery. The order is the guarantee (docs/02 section 5.1, docs/05 section 4):
//   1. in ONE transaction: take the next seq, save the simulator state, insert the ball, close the innings
//   2. COMMIT
//   3. only then publish to the hub
// If anything fails the whole transaction rolls back, including the seq counter, so seq has no gaps.
export async function recordDelivery(matchId: string, step: Step, before: SimState): Promise<BallMessage> {
  const info = inningsInfo(before);
  const teams = matchTeams(before);

  const message = await tx(async (client) => {
    const updated = await client.query<{ last_seq: string }>(
      `update matches
          set last_seq = last_seq + 1, current_innings = $2, current_over = $3, sim_state = $4,
              team_a = $5, team_b = $6, status = 'live'
        where id = $1
        returning last_seq`,
      [matchId, step.delivery.innings, step.delivery.over_no, JSON.stringify(step.after), teams.team_a, teams.team_b],
    );
    if (!updated.rows[0]) throw new AppError(404, 'MATCH_NOT_FOUND', 'No such match');
    const seq = Number(updated.rows[0].last_seq);

    await client.query(
      `insert into innings (match_id, number, batting_team, bowling_team, target) values ($1, $2, $3, $4, $5)
       on conflict (match_id, number) do nothing`,
      [matchId, info.number, info.batting_team, info.bowling_team, info.target],
    );
    await insertBall(client, matchId, seq, step.delivery);

    if (step.inningsEnded) {
      await client.query(
        `update innings set status = 'completed', ended_at = now(), result = $3 where match_id = $1 and number = $2`,
        [matchId, info.number, step.result],
      );
    }
    // The demo match never completes: the next fixture simply continues the innings numbering
    if (step.matchEnded && !before.isDemo) {
      await client.query(`update matches set status = 'completed' where id = $1`, [matchId]);
    }

    // The 6th legal ball completes an over, and an innings can also end mid-over: score the predictions
    // in this same transaction so the ball and its points commit together or not at all
    const d = step.delivery;
    const overComplete = d.legal && d.ball_in_over === 6;
    const settled = overComplete || step.inningsEnded ? await settleOver(client, matchId, d.innings, d.over_no, step.inningsEnded) : null;

    const [stored] = await ballsSince(client, matchId, seq - 1, 1);
    return { ball: stored as BallMessage, settled };
  });

  hub.publish(matchId, message.ball);
  // The line for this ball comes later, as its own message. It never holds the ball back.
  if (env.COMMENTARY === 'on') {
    commentary.enqueue(matchId, message.ball);
    if (step.inningsEnded) void summaries.generate(matchId, step.delivery.innings); // the recap of the innings that just ended
  }

  // Push the new standings. The ball is already committed and published, so a failure here must not fail it.
  if (message.settled && message.settled.scored > 0) {
    try {
      const top = await leaderboard(pool, matchId, 10);
      hub.publish(matchId, {
        type: 'leaderboard', match_id: matchId, innings: step.delivery.innings, over: step.delivery.over_no,
        actual_runs: message.settled.actualRuns, leaderboard: top,
      });
    } catch (err) {
      logger.error({ err, match_id: matchId }, 'leaderboard push failed');
    }
  }
  return message.ball;
}
