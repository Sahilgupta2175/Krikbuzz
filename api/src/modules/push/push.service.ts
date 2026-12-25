import { createECDH, hkdfSync } from 'node:crypto';
import { Agent } from 'node:https';
import { sendNotification, WebPushError } from 'web-push';
import { env } from '../../config/env.js';
import { pool } from '../../db/pool.js';
import { logger } from '../../lib/logger.js';
import type { BallMessage } from '../matches/serializers.js';
import { deleteSubscription, subscriptionsOf, type Subscription } from './push.repo.js';

// The key pair (VAPID) that tells a push service the message comes from this site. It is derived one-way from JWT_SECRET,
// so there is no further secret to set, and two servers side by side have the same pair. A new JWT_SECRET ends the alerts
// that are on; a fan switches them on again.
const pair = createECDH('prime256v1');
pair.setPrivateKey(Buffer.from(hkdfSync('sha256', env.JWT_SECRET, '', 'krikbuzz push key v1', 32)));

export const vapidDetails = {
  // Push services want a contact. Apple refuses localhost, so the site's own https address
  subject: env.CORS_ORIGINS.split(',').map((o) => o.trim()).find((o) => o.startsWith('https://')) ?? 'https://krikbuzz.invalid',
  publicKey: pair.getPublicKey('base64url'),
  privateKey: pair.getPrivateKey('base64url'),
};

const agent = new Agent({ keepAlive: true }); // nearly all fans are on the same one or two push services
const AT_ONCE = 10; // signing and encrypting takes processor time, so the next ball gets its turn in between

async function tell(sub: Subscription, payload: string): Promise<void> {
  try {
    await sendNotification(sub, payload, { vapidDetails, TTL: 60, urgency: 'high', timeout: 5000, agent });
  } catch (err) {
    const status = err instanceof WebPushError ? err.statusCode : undefined;
    // 404 and 410: the fan switched the alerts off, or the browser is gone
    if (status === 404 || status === 410) await deleteSubscription(pool, sub.endpoint);
    else logger.warn({ status, reason: (err as Error).message, service: new URL(sub.endpoint).host }, 'push.refused');
  }
}

/** Tells the fans who asked for it that a wicket fell. Never throws, and nobody waits for it: the ball is already stored and shown. */
export async function sendWicketAlerts(ball: BallMessage, battingTeam: string): Promise<void> {
  try {
    const fans = await subscriptionsOf(pool, ball.match_id);
    const { runs, wickets, overs } = ball.score;
    const payload = JSON.stringify({
      title: `Wicket: ${battingTeam} ${runs}/${wickets} after ${overs} overs`,
      body: `${ball.batter}, ${ball.dismissal ?? 'out'}.${ball.dismissal === 'run out' ? '' : ` Bowler: ${ball.bowler}`}`,
      url: `/match/${ball.match_id}`,
    });
    for (let i = 0; i < fans.length; i += AT_ONCE) await Promise.all(fans.slice(i, i + AT_ONCE).map((sub) => tell(sub, payload)));
  } catch (err) {
    logger.warn({ err, match_id: ball.match_id }, 'push.failed');
  }
}
