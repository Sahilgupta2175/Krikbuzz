import { createECDH, randomBytes } from 'node:crypto';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { generateRequestDetails, sendNotification, WebPushError } from 'web-push';
import { pool } from '../../src/db/pool.js';
import { logger } from '../../src/lib/logger.js';
import { prunePush, saveSubscription } from '../../src/modules/push/push.repo.js';
import { sendWicketAlerts, vapidDetails } from '../../src/modules/push/push.service.js';
import type { BallMessage } from '../../src/modules/matches/serializers.js';
import { MatchRunner } from '../../src/modules/simulator/runner.js';
import { cleanupTestMatches, createTestMatch, sleep } from '../helpers/matches.js';
import { cleanupTestUsers, createTestUser } from '../helpers/users.js';

// Everything is real except the call to the push service
vi.mock('web-push', async (original) => ({ ...(await original<typeof import('web-push')>()), sendNotification: vi.fn() }));
const post = vi.mocked(sendNotification);
const told = () => post.mock.calls.map(([sub]) => sub.endpoint.split('/').pop()).sort();

const newKeys = () => ({ p256dh: createECDH('prime256v1').generateKeys('base64url'), auth: randomBytes(16).toString('base64url') });
let user: Awaited<ReturnType<typeof createTestUser>>;
let match: string;
const fan = (name: string, id = match) => saveSubscription(pool, user.id, id, { endpoint: `https://fcm.googleapis.com/fcm/send/${name}`, keys: newKeys() });
const stored = async () => (await pool.query('select endpoint from push_subscriptions order by 1')).rows.map((r) => r.endpoint.split('/').pop());
const refusal = (status: number) => new WebPushError('Received unexpected response code', status, {}, 'secret body', 'https://fcm.googleapis.com/fcm/send/secret');
const wicket = (over: Partial<BallMessage> = {}) =>
  ({ match_id: match, wicket: true, batter: 'R. Malhotra', bowler: 'T. Patkar', dismissal: 'caught', score: { runs: 28, wickets: 2, overs: '2.3' }, ...over }) as BallMessage;

beforeAll(async () => {
  user = await createTestUser();
});
beforeEach(async () => {
  await pool.query('delete from push_subscriptions');
  match = await createTestMatch();
  post.mockReset().mockResolvedValue({ statusCode: 201, body: '', headers: {} });
});
afterAll(async () => {
  await cleanupTestMatches();
  await cleanupTestUsers();
  await pool.end();
});

describe('wicket alerts (B1)', () => {
  it('tells every fan of that match, and nobody else', async () => {
    const other = await createTestMatch();
    await fan('a');
    await fan('b');
    await fan('elsewhere', other);
    await sendWicketAlerts(wicket(), 'Delhi Dynamos');
    expect(told()).toEqual(['a', 'b']);
    const [, payload, options] = post.mock.calls[0] as Parameters<typeof sendNotification>;
    expect(JSON.parse(String(payload))).toEqual({
      title: 'Wicket: Delhi Dynamos 28/2 after 2.3 overs',
      body: 'R. Malhotra, caught. Bowler: T. Patkar',
      url: `/match/${match}`,
    });
    expect(options).toMatchObject({ TTL: 60, urgency: 'high', timeout: 5000 }); // an old wicket is not worth a buzz
  });

  it('does not give a run out to the bowler', async () => {
    await fan('a');
    await sendWicketAlerts(wicket({ dismissal: 'run out' }), 'Delhi Dynamos');
    expect(JSON.parse(String(post.mock.calls[0]?.[1])).body).toBe('R. Malhotra, run out.');
  });

  it('signs with a key pair that the push library accepts', () => {
    const details = generateRequestDetails({ endpoint: 'https://fcm.googleapis.com/x', keys: newKeys() }, 'hello', { vapidDetails });
    expect(String((details.headers as Record<string, string>).Authorization)).toContain(vapidDetails.publicKey);
  });

  it('forgets a browser that is gone, keeps one whose service has a problem, and never throws', async () => {
    for (const name of ['fine', 'gone', 'busy', 'broken', 'unknown']) await fan(name);
    const warn = vi.spyOn(logger, 'warn');
    post.mockImplementation(async (sub) => {
      if (sub.endpoint.endsWith('gone')) throw refusal(410);
      if (sub.endpoint.endsWith('unknown')) throw refusal(404);
      if (sub.endpoint.endsWith('busy')) throw refusal(503);
      if (sub.endpoint.endsWith('broken')) throw new Error('Socket timeout');
      return { statusCode: 201, body: '', headers: {} };
    });
    await sendWicketAlerts(wicket(), 'Delhi Dynamos');
    expect(told()).toHaveLength(5);
    expect(await stored()).toEqual(['broken', 'busy', 'fine']);
    expect(warn).toHaveBeenCalledTimes(2);
    expect(JSON.stringify(warn.mock.calls)).not.toMatch(/secret|send\//); // whoever has the address can ring the fan
    warn.mockRestore();
  });

  it('stops after an hour, because the demo match never does', async () => {
    await fan('now');
    await fan('old');
    await pool.query(`update push_subscriptions set created_at = now() - interval '61 minutes' where endpoint like '%/old'`);
    await sendWicketAlerts(wicket(), 'Delhi Dynamos');
    expect(told()).toEqual(['now']);
    expect(await prunePush(pool)).toBe(1);
    expect(await stored()).toEqual(['now']);
  });

  it('a real match: one alert for each wicket, none for any other ball, and no ball waits for the push service', async () => {
    await fan('a');
    post.mockImplementation(() => new Promise(() => undefined)); // a push service that never answers
    const runner = new MatchRunner(match, { minMs: 5, maxMs: 10, seed: () => 4242 });
    let wickets = 0;
    const started = Date.now();
    for (let i = 0; i < 60; i++) if ((await runner.stepOnce())?.message.wicket) wickets++;
    expect(Date.now() - started).toBeLessThan(5000);
    await vi.waitFor(() => expect(post).toHaveBeenCalledTimes(wickets));
    await sleep(50);
    expect(wickets).toBeGreaterThan(0);
    expect(post).toHaveBeenCalledTimes(wickets);
    expect(JSON.parse(String(post.mock.calls[0]?.[1])).title).toMatch(/^Wicket: (Mumbai Monsoons|Delhi Dynamos) \d+\/1 after \d+\.\d overs$/);
    await runner.shutdown();
  });
});
