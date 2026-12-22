import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app.js';
import { pool } from '../../src/db/pool.js';
import { cleanupTestMatches, createTestMatch, sleep } from '../helpers/matches.js';
import { startServer, TestClient } from '../helpers/ws.js';

let srv: Awaited<ReturnType<typeof startServer>>;
const app = createApp();

async function fanToken() {
  const email = `ch+${randomUUID()}@test.krikbuzz.live`;
  const res = await request(app).post('/api/auth/signup').send({ email, password: 'correct-horse-battery', name: 'Chatty' });
  return res.body.token as string;
}
const say = (matchId: string, token: string, text: string) =>
  fetch(`${srv.http}/api/matches/${matchId}/chat`, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` }, body: JSON.stringify({ text }) });

beforeAll(async () => {
  await cleanupTestMatches();
  srv = await startServer();
});
afterAll(async () => {
  await srv.close();
  await pool.query(`delete from users where email like 'ch+%@test.krikbuzz.live'`);
  await cleanupTestMatches();
  await pool.end();
});

describe('fan chat over the WebSocket (M5: realtime per match)', () => {
  it('every fan watching the match receives a message within a second, others do not', async () => {
    const [here, elsewhere] = [await createTestMatch(), await createTestMatch()];
    const watchers = await Promise.all(Array.from({ length: 5 }, () => TestClient.connect(srv.wsUrl(`?matchId=${here}`))));
    const stranger = await TestClient.connect(srv.wsUrl(`?matchId=${elsewhere}`));
    await Promise.all([...watchers, stranger].map((c) => c.waitForReplayComplete()));

    const token = await fanToken();
    const sentAt = Date.now();
    const res = await say(here, token, 'Brilliant over!');
    expect(res.status).toBe(201);

    for (const c of watchers) {
      await c.waitFor(() => c.of('chat').length === 1, 2000);
      expect(c.receivedAt[c.messages.findIndex((m) => m.type === 'chat')]! - sentAt).toBeLessThan(1000);
      expect(c.of('chat')[0]).toMatchObject({ type: 'chat', match_id: here, message: { text: 'Brilliant over!', user: { name: 'Chatty' } } });
    }
    await sleep(60);
    expect(stranger.of('chat')).toHaveLength(0);
    [...watchers, stranger].forEach((c) => c.close());
  });

  it('delivers messages in the order they were accepted', async () => {
    const id = await createTestMatch();
    const c = await TestClient.connect(srv.wsUrl(`?matchId=${id}`));
    await c.waitForReplayComplete();
    const token = await fanToken();
    for (const t of ['one', 'two', 'three']) await say(id, token, t);
    await c.waitFor(() => c.of('chat').length === 3);
    expect(c.of('chat').map((m) => (m.message as { text: string }).text)).toEqual(['one', 'two', 'three']);
    c.close();
  });

  it('blocked and rate-limited messages never reach the socket', async () => {
    const id = await createTestMatch();
    const c = await TestClient.connect(srv.wsUrl(`?matchId=${id}`));
    await c.waitForReplayComplete();
    const token = await fanToken();
    expect((await say(id, token, 'you fucking idiot')).status).toBe(422);
    for (let i = 0; i < 4; i++) await say(id, token, `ok ${i}`);
    expect((await say(id, token, 'sixth')).status).toBe(429);
    await c.waitFor(() => c.of('chat').length === 4);
    await sleep(60);
    expect(c.of('chat').map((m) => (m.message as { text: string }).text)).toEqual(['ok 0', 'ok 1', 'ok 2', 'ok 3']);
    c.close();
  });

  it('a reconnecting fan is not replayed old chat; history comes from GET', async () => {
    const id = await createTestMatch();
    const token = await fanToken();
    await say(id, token, 'before you joined');
    const c = await TestClient.connect(srv.wsUrl(`?matchId=${id}&since=0`));
    await c.waitForReplayComplete();
    expect(c.of('chat')).toHaveLength(0);
    const history = await (await fetch(`${srv.http}/api/matches/${id}/chat`)).json() as { messages: { text: string }[] };
    expect(history.messages.map((m) => m.text)).toEqual(['before you joined']);
    c.close();
  });
});
