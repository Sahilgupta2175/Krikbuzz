import { ballPool } from '../../db/pool.js';
import { logger } from '../../lib/logger.js';
import { env } from '../../config/env.js';
import { commentary } from '../ai/commentary.js';
import { summaries } from '../ai/summary.service.js';
import { leaderboard } from '../predictions/predictions.repo.js';
import { sendWicketAlerts } from '../push/push.service.js';
import { hub } from '../realtime/hub.js';
import type { SimState, Step } from '../simulator/engine.js';
import { FRANCHISES } from '../simulator/squads.js';
import { writeBall, type Driver } from './balls.repo.js';
import type { BallMessage } from './serializers.js';

// Stores one delivery. The order is the guarantee (docs/02 section 5.1, docs/05 section 4):
//   1. in ONE statement (record_ball): take the next seq, save the simulator state, insert the ball,
//      close the innings, score the over. It is its own transaction: all of it or none, so seq has no gaps.
//   2. only once that has committed, publish to the hub
export async function recordDelivery(matchId: string, step: Step, before: SimState, driver: Driver): Promise<BallMessage> {
  const message = await writeBall(ballPool, matchId, step, before, driver);

  hub.publish(matchId, message.ball);
  // The line for this ball comes later, as its own message. It never holds the ball back.
  if (env.COMMENTARY === 'on') {
    commentary.enqueue(matchId, message.ball);
    if (step.inningsEnded) void summaries.generate(matchId, step.delivery.innings); // the recap of the innings that just ended
  }

  // Not awaited: a slow push service must not hold up the next ball
  if (message.ball.wicket) void sendWicketAlerts(message.ball, FRANCHISES[before.batting]?.name ?? 'The batting side');

  // Push the new standings. The ball is already committed and published, so a failure here must not fail it.
  // On the balls' own connection: `pool` is full of fans asking for their result, and the next ball waits for this.
  if (message.settled && message.settled.scored > 0) {
    try {
      const top = await leaderboard(ballPool, matchId, 20);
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
