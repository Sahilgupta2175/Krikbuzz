import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app.js';
import { pool } from '../../src/db/pool.js';
import { cleanupTestMatches, createTestMatch } from '../helpers/matches.js';

const app = createApp();
const S1 = { text: 'Mumbai Monsoons made 36/2 in 6.0 overs.', highlights: ['a', 'b', 'c'], source: 'template' };
const S2 = { text: 'Delhi Dynamos made 40/1 in 5.0 overs, chasing 37.', highlights: ['d', 'e', 'f'], source: 'llm' };

async function matchWithInnings(summaries: (object | null)[]) {
  const id = await createTestMatch();
  for (const [i, s] of summaries.entries()) {
    await pool.query(`insert into innings (match_id, number, batting_team, bowling_team, summary) values ($1, $2, 'A', 'B', $3)`, [id, i + 1, s === null ? null : JSON.stringify(s)]);
  }
  return id;
}

beforeAll(cleanupTestMatches);
afterAll(async () => {
  await cleanupTestMatches();
  await pool.end();
});

describe('GET /api/matches/:id/summary', () => {
  it('returns the summary of the requested innings, with no login', async () => {
    const id = await matchWithInnings([S1, S2]);
    const res = await request(app).get(`/api/matches/${id}/summary?innings=1`);
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ innings: 1, summary: S1 });
  });

  it('without ?innings it is the latest innings that has one', async () => {
    const id = await matchWithInnings([S1, S2, null]);
    const res = await request(app).get(`/api/matches/${id}/summary`);
    expect(res.body).toEqual({ innings: 2, summary: S2 });
  });

  it('404 SUMMARY_NOT_READY while the innings has none, or does not exist', async () => {
    const id = await matchWithInnings([S1, null]);
    for (const q of ['?innings=2', '?innings=9']) {
      const res = await request(app).get(`/api/matches/${id}/summary${q}`);
      expect(res.status).toBe(404);
      expect(res.body.error.code).toBe('SUMMARY_NOT_READY');
    }
    const none = await matchWithInnings([]);
    expect((await request(app).get(`/api/matches/${none}/summary`)).body.error.code).toBe('SUMMARY_NOT_READY');
  });

  it('404 MATCH_NOT_FOUND for an unknown match', async () => {
    const res = await request(app).get('/api/matches/t-nothing/summary');
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('MATCH_NOT_FOUND');
  });

  it.each(['abc', '0', '-1', '1.5', '99999999999'])('400 for innings=%s', async (n) => {
    const id = await matchWithInnings([S1]);
    const res = await request(app).get(`/api/matches/${id}/summary?innings=${n}`);
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('the match detail carries the summaries too', async () => {
    const id = await matchWithInnings([S1]);
    const res = await request(app).get(`/api/matches/${id}`);
    expect(res.body.match.innings[0].summary).toEqual(S1);
  });
});
