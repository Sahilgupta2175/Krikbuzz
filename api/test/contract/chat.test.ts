import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { createApp } from '../../src/app.js';
import { pool } from '../../src/db/pool.js';
import { pruneChat } from '../../src/modules/chat/chat.repo.js';
import { moderator } from '../../src/modules/chat/moderation.js';
import { hub } from '../../src/modules/realtime/hub.js';
import { cleanupTestMatches, createTestMatch } from '../helpers/matches.js';

const app = createApp();
const auth = (t: string) => ({ Authorization: `Bearer ${t}` });

async function fan(name = 'Fan') {
  const email = `ch+${randomUUID()}@test.krikbuzz.live`;
  const res = await request(app).post('/api/auth/signup').send({ email, password: 'correct-horse-battery', name });
  return { token: res.body.token as string, id: res.body.user.id as string, name };
}
const say = (id: string, token: string | null, text: unknown) => {
  const r = request(app).post(`/api/matches/${id}/chat`);
  if (token) r.set(auth(token));
  return r.send({ text } as object);
};
const stored = async (id: string) => (await pool.query('select text, moderation from chat_messages where match_id = $1 order by id', [id])).rows;

beforeAll(cleanupTestMatches);
afterAll(async () => {
  await pool.query(`delete from users where email like 'ch+%@test.krikbuzz.live'`);
  await cleanupTestMatches();
  await pool.end();
});

describe('C9 POST /api/matches/:id/chat', () => {
  it('401 without a token', async () => {
    const id = await createTestMatch();
    const res = await say(id, null, 'hello');
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('UNAUTHENTICATED');
  });

  it('201 with { message } in the documented shape, stored and attributed to the fan', async () => {
    const id = await createTestMatch();
    const f = await fan('Priya');
    const res = await say(id, f.token, 'What a shot!');
    expect(res.status).toBe(201);
    expect(Object.keys(res.body)).toEqual(['message']);
    expect(Object.keys(res.body.message).sort()).toEqual(['created_at', 'id', 'match_id', 'text', 'user']);
    expect(res.body.message).toMatchObject({ match_id: id, text: 'What a shot!', user: { id: f.id, name: 'Priya' } });
    expect(Number.isInteger(res.body.message.id)).toBe(true);
    expect(await stored(id)).toEqual([{ text: 'What a shot!', moderation: 'wordlist' }]); // no LLM is configured in tests
  });

  it('cleans the text: trims, collapses whitespace, drops control and zero-width characters', async () => {
    const id = await createTestMatch();
    const f = await fan();
    const res = await say(id, f.token, '  Great \n\n over\t\tfrom\u0000 Mehta\u200b !  ');
    expect(res.body.message.text).toBe('Great over from Mehta !');
  });

  it('keeps emoji and non-Latin text intact', async () => {
    const id = await createTestMatch();
    const f = await fan();
    const res = await say(id, f.token, '🏏🔥 प्रिया ज़िंदाबाद 👩‍💻');
    expect(res.body.message.text).toBe('🏏🔥 प्रिया ज़िंदाबाद 👩‍💻');
  });

  it('accepts exactly 280 characters and refuses 281', async () => {
    const id = await createTestMatch();
    const f = await fan();
    expect((await say(id, f.token, 'a'.repeat(280))).status).toBe(201);
    const long = await say(id, f.token, 'a'.repeat(281));
    expect(long.status).toBe(400);
    expect(long.body.error.code).toBe('VALIDATION_ERROR');
  });

  it.each([['an empty message', ''], ['only spaces', '   \n\t '], ['only invisible characters', '\u200b\u200b'], ['a number', 5], ['null', null]])('400 for %s', async (_l, text) => {
    const id = await createTestMatch();
    const f = await fan();
    const res = await say(id, f.token, text);
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    expect(await stored(id)).toEqual([]);
  });

  it('404 for an unknown match, before it spends the fan\'s rate limit', async () => {
    const f = await fan();
    expect((await say('no-such-match', f.token, 'hi')).status).toBe(404);
    const id = await createTestMatch();
    for (let i = 0; i < 5; i++) expect((await say(id, f.token, `still allowed ${i}`)).status).toBe(201);
  });
});

describe('moderation: 422 MESSAGE_BLOCKED', () => {
  it('blocks abuse, stores nothing and broadcasts nothing', async () => {
    const id = await createTestMatch();
    const f = await fan();
    const seen: unknown[] = [];
    const off = hub.subscribe(id, (m) => seen.push(m));
    const res = await say(id, f.token, 'you fucking idiot');
    off();
    expect(res.status).toBe(422);
    expect(res.body.error.code).toBe('MESSAGE_BLOCKED');
    expect(JSON.stringify(res.body)).not.toContain('idiot'); // the text is not echoed back
    expect(await stored(id)).toEqual([]);
    expect(seen).toEqual([]);
  });

  it.each(['f\u200bu\u200bck', 'F*CK this', 'b h e n c h o d', 'visit www.spam.example'])('blocks the evasion %j', async (text) => {
    const id = await createTestMatch();
    const f = await fan();
    expect((await say(id, f.token, text)).status).toBe(422);
  });

  it('obeys the LLM classifier when the word list allows the text', async () => {
    const id = await createTestMatch();
    const f = await fan();
    const spy = vi.spyOn(moderator, 'moderate').mockResolvedValueOnce({ blocked: true, source: 'llm' });
    const res = await say(id, f.token, 'a polite sounding insult');
    spy.mockRestore();
    expect(res.status).toBe(422);
    expect(await stored(id)).toEqual([]);
  });

  it('records which moderator approved a stored message', async () => {
    const id = await createTestMatch();
    const f = await fan();
    const spy = vi.spyOn(moderator, 'moderate').mockResolvedValueOnce({ blocked: false, source: 'llm' });
    await say(id, f.token, 'fine message');
    spy.mockRestore();
    expect(await stored(id)).toEqual([{ text: 'fine message', moderation: 'llm' }]);
  });
});

describe('rate limit: 5 messages per rolling 10 seconds per user (429)', () => {
  it('the 6th message in a burst is refused with a whole-number Retry-After, and nothing extra is stored', async () => {
    const id = await createTestMatch();
    const f = await fan();
    for (let i = 0; i < 5; i++) expect((await say(id, f.token, `message ${i}`)).status).toBe(201);
    const sixth = await say(id, f.token, 'message 6');
    expect(sixth.status).toBe(429);
    expect(sixth.body.error.code).toBe('RATE_LIMITED');
    const wait = Number(sixth.headers['retry-after']);
    expect(Number.isInteger(wait)).toBe(true);
    expect(wait).toBeGreaterThanOrEqual(1);
    expect(wait).toBeLessThanOrEqual(10);
    expect(await stored(id)).toHaveLength(5);
  });

  it('is per fan: one fan hitting the limit does not stop another', async () => {
    const id = await createTestMatch();
    const [a, b] = [await fan(), await fan()];
    for (let i = 0; i < 6; i++) await say(id, a.token, `spam ${i}`);
    expect((await say(id, b.token, 'hello')).status).toBe(201);
  });

  it('is per fan across matches: the limit follows the person, not the match', async () => {
    const [m1, m2] = [await createTestMatch(), await createTestMatch()];
    const f = await fan();
    for (let i = 0; i < 5; i++) await say(m1, f.token, `m1 ${i}`);
    expect((await say(m2, f.token, 'hello elsewhere')).status).toBe(429);
  });

  it('a blocked message still counts (it used the fan\'s turn), an invalid one does not', async () => {
    const id = await createTestMatch();
    const f = await fan();
    for (let i = 0; i < 3; i++) expect((await say(id, f.token, '')).status).toBe(400); // invalid: free
    for (let i = 0; i < 5; i++) expect((await say(id, f.token, 'you fucking idiot')).status).toBe(422); // blocked: counted
    expect((await say(id, f.token, 'sorry about that')).status).toBe(429);
  });

  it('does not broadcast a rate-limited message', async () => {
    const id = await createTestMatch();
    const f = await fan();
    for (let i = 0; i < 5; i++) await say(id, f.token, `m${i}`);
    const seen: unknown[] = [];
    const off = hub.subscribe(id, (m) => seen.push(m));
    await say(id, f.token, 'too many');
    off();
    expect(seen).toEqual([]);
  });
});

describe('broadcast', () => {
  it('publishes an accepted message to the match\'s hub exactly once', async () => {
    const id = await createTestMatch();
    const f = await fan('Asha');
    const seen: { type: string; message: { text: string; user: { name: string } } }[] = [];
    const off = hub.subscribe(id, (m) => seen.push(m as (typeof seen)[number]));
    const res = await say(id, f.token, 'Come on Mumbai');
    off();
    expect(seen).toHaveLength(1);
    expect(seen[0]).toMatchObject({ type: 'chat', match_id: id, message: { text: 'Come on Mumbai', user: { name: 'Asha' } } });
    expect(seen[0]?.message).toEqual(res.body.message); // the same message the sender got back
  });
});

describe('GET /api/matches/:id/chat', () => {
  it('returns the latest messages oldest first, with names, and is public', async () => {
    const id = await createTestMatch();
    const [a, b] = [await fan('Asha'), await fan('Bala')];
    await say(id, a.token, 'first');
    await say(id, b.token, 'second');
    await say(id, a.token, 'third');
    await say(id, a.token, 'you fucking idiot'); // blocked: never appears
    const res = await request(app).get(`/api/matches/${id}/chat`);
    expect(res.status).toBe(200);
    expect(res.body.messages.map((m: { text: string; user: { name: string } }) => `${m.user.name}: ${m.text}`)).toEqual(['Asha: first', 'Bala: second', 'Asha: third']);
  });

  it('honours limit by returning the most recent ones, still oldest first', async () => {
    const id = await createTestMatch();
    const f = await fan();
    for (let i = 1; i <= 5; i++) await say(id, f.token, `msg ${i}`);
    const res = await request(app).get(`/api/matches/${id}/chat?limit=2`);
    expect(res.body.messages.map((m: { text: string }) => m.text)).toEqual(['msg 4', 'msg 5']);
  });

  it('is empty for a quiet match, rejects a bad limit and 404s an unknown match', async () => {
    const id = await createTestMatch();
    expect((await request(app).get(`/api/matches/${id}/chat`)).body).toEqual({ messages: [] });
    expect((await request(app).get(`/api/matches/${id}/chat?limit=0`)).status).toBe(400);
    expect((await request(app).get(`/api/matches/${id}/chat?limit=101`)).status).toBe(400);
    expect((await request(app).get('/api/matches/no-such-match/chat')).status).toBe(404);
  });

  it('only the messages of that match', async () => {
    const [m1, m2] = [await createTestMatch(), await createTestMatch()];
    const f = await fan();
    await say(m1, f.token, 'in one');
    await say(m2, f.token, 'in two');
    expect((await request(app).get(`/api/matches/${m1}/chat`)).body.messages.map((m: { text: string }) => m.text)).toEqual(['in one']);
  });
});

describe('retention: chat is kept for 48 hours', () => {
  it('deletes older messages and keeps recent ones', async () => {
    const id = await createTestMatch();
    const f = await fan();
    await say(id, f.token, 'recent');
    await pool.query(
      `insert into chat_messages (match_id, user_id, text, moderation, created_at) values ($1, $2, 'ancient', 'wordlist', now() - interval '49 hours'), ($1, $2, 'yesterday', 'wordlist', now() - interval '47 hours')`,
      [id, f.id],
    );
    expect(await pruneChat(pool, 48)).toBeGreaterThanOrEqual(1);
    expect((await stored(id)).map((r) => r.text).sort()).toEqual(['recent', 'yesterday']);
  });
});
