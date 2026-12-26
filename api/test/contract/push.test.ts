import { createECDH, randomBytes } from 'node:crypto';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app.js';
import { pool } from '../../src/db/pool.js';
import { signToken } from '../../src/modules/auth/token.js';
import { cleanupTestMatches, createTestMatch } from '../helpers/matches.js';
import { cleanupTestUsers, createTestUser } from '../helpers/users.js';

const app = createApp();
const FCM = 'https://fcm.googleapis.com/fcm/send/abc:DEF-123_x';
const keys = () => ({ p256dh: createECDH('prime256v1').generateKeys('base64url'), auth: randomBytes(16).toString('base64url') });
let match: string;
let token: string;
let userId: string;

const subscribe = (body: object, bearer: string | null = token) => {
  const req = request(app).post('/api/push/subscribe').send(body);
  return bearer ? req.set('Authorization', `Bearer ${bearer}`) : req;
};
const rows = async () => (await pool.query('select endpoint, match_id, user_id from push_subscriptions order by endpoint')).rows;

beforeAll(async () => {
  match = await createTestMatch();
});
beforeEach(async () => {
  await pool.query('delete from push_subscriptions');
  const user = await createTestUser(); // a new fan each time, so the rate limit of one test does not reach the next
  userId = user.id;
  token = signToken(user);
});
afterAll(async () => {
  await cleanupTestMatches();
  await cleanupTestUsers();
  await pool.end();
});

describe('GET /api/push/key', () => {
  it('gives the public key to anyone, the same one every time', async () => {
    const first = await request(app).get('/api/push/key');
    expect(first.status).toBe(200);
    expect(Object.keys(first.body)).toEqual(['key']);
    const key = Buffer.from(first.body.key, 'base64url');
    expect([key.length, key[0]]).toEqual([65, 4]); // an uncompressed P-256 point, which is what browsers take
    expect((await request(app).get('/api/push/key')).body).toEqual(first.body);
  });
});

describe('POST /api/push/subscribe', () => {
  it('stores the browser for one hour and says until when', async () => {
    const res = await subscribe({ match_id: match, subscription: { endpoint: FCM, expirationTime: null, keys: keys() } });
    expect(res.status).toBe(201);
    expect(res.body.match_id).toBe(match);
    expect(Math.abs(Date.parse(res.body.until) - Date.now() - 3_600_000)).toBeLessThan(5000);
    expect(await rows()).toEqual([{ endpoint: FCM, match_id: match, user_id: userId }]);
  });

  it('keeps one match per browser: asking for another one replaces it', async () => {
    const other = await createTestMatch();
    await subscribe({ match_id: match, subscription: { endpoint: FCM, keys: keys() } });
    expect((await subscribe({ match_id: other, subscription: { endpoint: FCM, keys: keys() } })).status).toBe(201);
    expect(await rows()).toEqual([{ endpoint: FCM, match_id: other, user_id: userId }]);
  });

  it('takes only a match id that can exist, so the query never fails on it', async () => {
    const res = await subscribe({ match_id: 'a\u0000b', subscription: { endpoint: FCM, keys: keys() } });
    expect([res.status, res.body.error.code]).toEqual([400, 'VALIDATION_ERROR']);
  });

  it('needs a login', async () => {
    const res = await subscribe({ match_id: match, subscription: { endpoint: FCM, keys: keys() } }, null);
    expect([res.status, res.body.error.code]).toEqual([401, 'UNAUTHENTICATED']);
    expect(await rows()).toEqual([]);
  });

  it('answers 404 for a match that does not exist', async () => {
    const res = await subscribe({ match_id: 'nope', subscription: { endpoint: FCM, keys: keys() } });
    expect([res.status, res.body.error.code]).toEqual([404, 'MATCH_NOT_FOUND']);
  });

  it.each([
    'https://fcm.googleapis.com/fcm/send/x',
    'https://updates.push.services.mozilla.com/wpush/v2/x',
    'https://web.push.apple.com/x',
    'https://wns2-pn1p.notify.windows.com/w/?token=x',
  ])('takes the push service of a real browser: %s', async (endpoint) => {
    expect((await subscribe({ match_id: match, subscription: { endpoint, keys: keys() } })).status).toBe(201);
  });

  // The server calls this address itself, so anything but a browser's push service would let a fan send it anywhere
  it.each([
    'http://fcm.googleapis.com/x',
    'https://127.0.0.1/x',
    'https://localhost:8080/api/status',
    'https://169.254.169.254/latest/meta-data',
    'https://evil.example/fcm.googleapis.com',
    'https://fcm.googleapis.com.evil.example/x',
    'https://evilpush.apple.com/x',
    'https://fcm.googleapis.com:8443/x',
    'https://fcm.googleapis.com@evil.example/x',
    'https://user:pw@fcm.googleapis.com/x',
    'https://evil.example\\@fcm.googleapis.com/x',
    'file:///etc/passwd',
    'not a url',
  ])('refuses any other address: %s', async (endpoint) => {
    const res = await subscribe({ match_id: match, subscription: { endpoint, keys: keys() } });
    expect([res.status, res.body.error.code]).toEqual([400, 'VALIDATION_ERROR']);
    expect(await rows()).toEqual([]);
  });

  it.each([{}, { p256dh: 'short', auth: 'short' }, { ...keys(), auth: '' }])('refuses keys that cannot encrypt: %o', async (bad) => {
    expect((await subscribe({ match_id: match, subscription: { endpoint: FCM, keys: bad } })).status).toBe(400);
  });

  it('allows 10 a minute per fan', async () => {
    const body = { match_id: match, subscription: { endpoint: FCM, keys: keys() } };
    for (let i = 0; i < 10; i++) expect((await subscribe(body)).status).toBe(201);
    const res = await subscribe(body);
    expect([res.status, res.body.error.code]).toEqual([429, 'RATE_LIMITED']);
  });
});
