import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { WebSocket } from 'ws';
import { pool } from '../../src/db/pool.js';
import { ballsSince } from '../../src/modules/matches/balls.repo.js';
import { hub } from '../../src/modules/realtime/hub.js';
import { MatchRunner } from '../../src/modules/simulator/runner.js';
import { cleanupTestMatches, createTestMatch, sleep } from '../helpers/matches.js';
import { startServer, TestClient } from '../helpers/ws.js';

const runner = (id: string, seed = 4242) => new MatchRunner(id, { minMs: 5, maxMs: 10, seed: () => seed });
const stepN = async (r: MatchRunner, n: number) => {
  for (let i = 0; i < n; i++) await r.stepOnce();
};
const range = (from: number, to: number) => Array.from({ length: Math.max(0, to - from + 1) }, (_, i) => from + i);

let srv: Awaited<ReturnType<typeof startServer>>;
beforeAll(async () => {
  await cleanupTestMatches();
  srv = await startServer();
});
afterAll(async () => {
  await srv.close();
  await cleanupTestMatches();
  await pool.end();
});

describe('M3 reconnect: a fan gets every missed ball, in order, before live ones', () => {
  it('sends balls after since, then replay_complete, then live balls', async () => {
    const id = await createTestMatch();
    const r = runner(id);
    await stepN(r, 10);

    const c = await TestClient.connect(srv.wsUrl(`?matchId=${id}&since=4`));
    await c.waitForReplayComplete();
    expect(c.ballSeqs()).toEqual(range(5, 10));
    expect(c.messages.at(-1)).toEqual({ type: 'replay_complete', match_id: id, last_seq: 10 });

    await stepN(r, 2);
    await c.waitFor(() => c.ballSeqs().length === 8);
    expect(c.ballSeqs()).toEqual(range(5, 12));
    c.close();
  });

  it('every ball message has type "ball", an increasing integer seq and the score after it', async () => {
    const id = await createTestMatch();
    await stepN(runner(id), 8);
    const c = await TestClient.connect(srv.wsUrl(`?matchId=${id}&since=0`));
    await c.waitForReplayComplete();
    for (const b of c.balls()) {
      expect(Number.isInteger(b.seq)).toBe(true);
      expect(b).toMatchObject({ type: 'ball', match_id: id });
      expect(b.score).toMatchObject({ runs: expect.any(Number), overs: expect.any(String) });
    }
    expect(c.ballSeqs()).toEqual(range(1, 8));
    c.close();
  });

  it('since defaults to 0; a since beyond the last ball replays nothing and is told where the match really is', async () => {
    const id = await createTestMatch();
    const r = runner(id);
    await stepN(r, 5);
    const all = await TestClient.connect(srv.wsUrl(`?matchId=${id}`));
    const ahead = await TestClient.connect(srv.wsUrl(`?matchId=${id}&since=99`));
    await all.waitForReplayComplete();
    await ahead.waitForReplayComplete();
    expect(all.ballSeqs()).toEqual(range(1, 5));
    expect(ahead.ballSeqs()).toEqual([]);
    expect(ahead.of('replay_complete')[0]).toMatchObject({ last_seq: 5 }); // so a page that kept numbers of an older database can start again
    all.close();
    ahead.close();
  });

  it('a client that drops and reconnects with its last seq sees one unbroken sequence', async () => {
    const id = await createTestMatch();
    const r = runner(id);
    r.start();
    const first = await TestClient.connect(srv.wsUrl(`?matchId=${id}`));
    await first.waitFor(() => first.ballSeqs().length >= 8);
    const lastSeen = first.ballSeqs().at(-1) as number;
    first.ws.terminate(); // network drop
    await first.waitForClose();
    await sleep(150); // balls keep being bowled while the fan is away

    const second = await TestClient.connect(srv.wsUrl(`?matchId=${id}&since=${lastSeen}`));
    await second.waitFor(() => second.ballSeqs().length >= 15);
    r.stop();
    await r.shutdown();

    const combined = [...first.ballSeqs().filter((s) => s <= lastSeen), ...second.ballSeqs()];
    expect(combined).toEqual(range(1, combined.length)); // no gap and no repeat across the reconnect
    expect(second.ballSeqs()[0]).toBe(lastSeen + 1);
    second.close();
  }, 15_000);

  it('THE RACE: clients connecting while balls are being committed never see a gap or a duplicate', async () => {
    const id = await createTestMatch();
    const r = runner(id);
    r.start(); // a ball every 5-10 ms
    await sleep(40);

    const clients: { c: TestClient; since: number }[] = [];
    for (let i = 0; i < 40; i++) {
      const last = Number((await pool.query('select last_seq from matches where id = $1', [id])).rows[0].last_seq);
      const since = Math.floor(Math.random() * (last + 1));
      clients.push({ c: await TestClient.connect(srv.wsUrl(`?matchId=${id}&since=${since}`)), since });
      await sleep(Math.random() * 12);
    }
    await sleep(100);
    r.stop();
    await r.shutdown();
    const finalSeq = Number((await pool.query('select last_seq from matches where id = $1', [id])).rows[0].last_seq);

    for (const { c, since } of clients) {
      await c.waitFor(() => c.ballSeqs().at(-1) === finalSeq, 6000);
      expect(c.ballSeqs()).toEqual(range(since + 1, finalSeq)); // contiguous, ordered, each exactly once
      const completeAt = c.messages.findIndex((m) => m.type === 'replay_complete');
      expect(completeAt).toBeGreaterThanOrEqual(0);
      const before = c.messages.slice(0, completeAt).filter((m) => m.type === 'ball');
      const lastReplayed = c.messages[completeAt]?.last_seq as number;
      expect(before.every((m) => (m.seq as number) <= lastReplayed)).toBe(true);
      c.close();
    }
  }, 30_000);
});

describe('a crowd joining at once (KB-08)', () => {
  // Every query is about 170 ms in production and the pool has 4 connections, so two queries per fan made the
  // last of 50 fans wait 5.9 s, and held live balls back from them for as long
  it('60 fans joining together cost a handful of queries, and each gets exactly what they missed', async () => {
    const id = await createTestMatch();
    await stepN(runner(id), 30);
    const query = vi.spyOn(pool, 'query');
    const fans = await Promise.all(Array.from({ length: 60 }, (_, i) => TestClient.connect(srv.wsUrl(`?matchId=${id}&since=${i % 30}`))));
    await Promise.all(fans.map((c) => c.waitForReplayComplete()));
    const queries = query.mock.calls.length;
    query.mockRestore();
    fans.forEach((c, i) => expect(c.ballSeqs()).toEqual(range((i % 30) + 1, 30)));
    expect(queries).toBeLessThanOrEqual(4);
    fans.forEach((c) => c.close());
  });

  // Sending everything to everyone in one go kept the event loop, and so the next ball, waiting for 3.3 s
  it('one fan is replayed per turn of the event loop, and a ball is turned into text once for all of them', async () => {
    const id = await createTestMatch();
    await stepN(runner(id), 60);
    let turn = 0;
    let next = setImmediate(function count() {
      turn++;
      next = setImmediate(count);
    });
    const turns: number[] = [];
    const send = WebSocket.prototype.send;
    const sends = vi.spyOn(WebSocket.prototype, 'send').mockImplementation(function (this: WebSocket, ...args: unknown[]) {
      if (String(args[0]).includes('replay_complete')) turns.push(turn);
      return (send as (...a: unknown[]) => void).apply(this, args);
    });
    const stringify = vi.spyOn(JSON, 'stringify');
    const fans = await Promise.all(Array.from({ length: 30 }, () => TestClient.connect(srv.wsUrl(`?matchId=${id}`))));
    await Promise.all(fans.map((c) => c.waitForReplayComplete()));
    const texts = stringify.mock.calls.filter(([m]) => (m as { type?: string } | null)?.type === 'ball').length;
    clearImmediate(next);
    stringify.mockRestore();
    sends.mockRestore();
    expect(new Set(turns).size).toBe(30);
    expect(texts).toBe(60);
    fans.forEach((c) => c.close());
  });

  it('a replay from memory is exactly what the database would return', async () => {
    const id = await createTestMatch();
    const r = runner(id);
    await stepN(r, 5);
    const watching = await TestClient.connect(srv.wsUrl(`?matchId=${id}`));
    await watching.waitForReplayComplete();
    await stepN(r, 20); // these reach memory from the hub, not from a query
    const late = await TestClient.connect(srv.wsUrl(`?matchId=${id}&since=2`));
    await late.waitForReplayComplete();
    expect(late.balls()).toEqual(await ballsSince(pool, id, 2, 100));
    watching.close();
    late.close();
  });
});

describe('M3 fan-out: every fan gets every ball within 1 second', () => {
  it('50 clients each receive every ball, in order, well under 1 s', async () => {
    const id = await createTestMatch();
    const r = runner(id);
    await stepN(r, 3);

    const clients = await Promise.all(Array.from({ length: 50 }, () => TestClient.connect(srv.wsUrl(`?matchId=${id}&since=0`))));
    await Promise.all(clients.map((c) => c.waitForReplayComplete()));

    const started: Record<number, number> = {};
    for (let ball = 4; ball <= 23; ball++) {
      const t = Date.now();
      const result = await r.stepOnce();
      started[result?.message.seq as number] = t;
      await sleep(40);
    }
    await Promise.all(clients.map((c) => c.waitFor(() => c.ballSeqs().length === 23)));

    const latencies: number[] = [];
    for (const c of clients) {
      expect(c.ballSeqs()).toEqual(range(1, 23));
      c.balls().forEach((b, i) => {
        if ((b.seq as number) > 3) latencies.push((c.receivedAt[c.messages.indexOf(b)] as number) - (started[b.seq as number] as number));
        void i;
      });
    }
    latencies.sort((a, b) => a - b);
    const p95 = latencies[Math.floor(latencies.length * 0.95)] as number;
    expect(latencies).toHaveLength(50 * 20);
    expect(latencies.at(-1)).toBeLessThan(1000); // the brief's hard limit, measured from "start recording" to "client has it"
    expect(p95).toBeLessThan(500);
    clients.forEach((c) => c.close());
  }, 30_000);

  it('reports connected fans on /api/status', async () => {
    const id = await createTestMatch();
    const before = ((await (await fetch(`${srv.http}/api/status`)).json()) as { ws_clients: number }).ws_clients;
    const a = await TestClient.connect(srv.wsUrl(`?matchId=${id}`));
    const b = await TestClient.connect(srv.wsUrl(`?matchId=${id}`));
    await a.waitForReplayComplete();
    await b.waitForReplayComplete();
    const during = ((await (await fetch(`${srv.http}/api/status`)).json()) as { ws_clients: number }).ws_clients;
    expect(during - before).toBe(2);
    a.close();
    b.close();
    await a.waitForClose();
    await b.waitForClose();
    await sleep(30);
    expect(((await (await fetch(`${srv.http}/api/status`)).json()) as { ws_clients: number }).ws_clients).toBe(before);
  });
});

describe('rooms and message types', () => {
  it('delivers commentary-style messages only to fans of that match, after a replay, without disturbing ball order', async () => {
    const a = await createTestMatch();
    const b = await createTestMatch();
    const ca = await TestClient.connect(srv.wsUrl(`?matchId=${a}`));
    const cb = await TestClient.connect(srv.wsUrl(`?matchId=${b}`));
    await ca.waitForReplayComplete();
    await cb.waitForReplayComplete();

    hub.publish(a, { type: 'commentary', match_id: a, seq: 1, text: 'hello', source: 'template' });
    await ca.waitFor(() => ca.of('commentary').length === 1);
    await sleep(40);
    expect(cb.of('commentary')).toHaveLength(0);
    expect(ca.of('commentary')[0]).toMatchObject({ text: 'hello' });
    ca.close();
    cb.close();
  });

  it('drops the hub subscription when the last fan of a match leaves', async () => {
    const id = await createTestMatch();
    const c = await TestClient.connect(srv.wsUrl(`?matchId=${id}`));
    await c.waitForReplayComplete();
    expect(hub.subscriberCount(id)).toBe(1);
    c.close();
    await c.waitForClose();
    await sleep(30);
    expect(hub.subscriberCount(id)).toBe(0);
  });

  it('one hub subscription serves many fans of the same match', async () => {
    const id = await createTestMatch();
    const cs = await Promise.all(Array.from({ length: 5 }, () => TestClient.connect(srv.wsUrl(`?matchId=${id}`))));
    await Promise.all(cs.map((c) => c.waitForReplayComplete()));
    expect(hub.subscriberCount(id)).toBe(1);
    cs.forEach((c) => c.close());
  });
});

describe('bad requests and limits (docs/06 section 5.4)', () => {
  it.each([
    ['an unknown match', '?matchId=t-nope0000', 'UNKNOWN_MATCH', 4404],
    ['a missing matchId', '', 'UNKNOWN_MATCH', 4404],
    ['a malformed matchId', '?matchId=Bad_Id!', 'UNKNOWN_MATCH', 4404],
  ])('%s: error message then close %s', async (_label, query, code, closeCode) => {
    const c = await TestClient.connect(srv.wsUrl(query));
    await c.waitForClose();
    expect(c.of('error')[0]).toMatchObject({ type: 'error', code });
    expect(c.closed?.code).toBe(closeCode);
  });

  it.each(['abc', '-1', '1.5', '', '1e3'])('since=%j: BAD_SINCE then close 4400', async (since) => {
    const id = await createTestMatch();
    const c = await TestClient.connect(srv.wsUrl(`?matchId=${id}&since=${encodeURIComponent(since)}`));
    await c.waitForClose();
    expect(c.of('error')[0]).toMatchObject({ code: 'BAD_SINCE' });
    expect(c.closed?.code).toBe(4400);
  });

  it('answers 404 for any other path', async () => {
    const status = await new Promise<number>((resolve) => {
      const ws = new WebSocket(`ws://127.0.0.1:${srv.port}/not-ws`);
      ws.on('unexpected-response', (_req, res) => resolve(res.statusCode ?? 0));
      ws.on('error', () => undefined);
    });
    expect(status).toBe(404);
  });

  it('ignores what clients send and drops one that keeps sending (read-only stream)', async () => {
    const id = await createTestMatch();
    const c = await TestClient.connect(srv.wsUrl(`?matchId=${id}`));
    await c.waitForReplayComplete();
    c.ws.send('hello');
    c.ws.send(JSON.stringify({ type: 'ball', seq: 1 }));
    await sleep(50);
    expect(c.closed).toBeNull();
    expect(c.balls()).toHaveLength(0);
    c.ws.send('again');
    await c.waitForClose();
    expect(c.closed?.code).toBe(1008);
  });

  it('caps connections per IP with TOO_MANY_CONNECTIONS / 4429 and frees the slot on close', async () => {
    const small = await startServer({ maxPerIp: 2 });
    const id = await createTestMatch();
    const a = await TestClient.connect(small.wsUrl(`?matchId=${id}`));
    const b = await TestClient.connect(small.wsUrl(`?matchId=${id}`));
    await a.waitForReplayComplete();
    await b.waitForReplayComplete();

    const third = await TestClient.connect(small.wsUrl(`?matchId=${id}`));
    await third.waitForClose();
    expect(third.of('error')[0]).toMatchObject({ code: 'TOO_MANY_CONNECTIONS' });
    expect(third.closed?.code).toBe(4429);

    a.close();
    await a.waitForClose();
    await sleep(30);
    const fourth = await TestClient.connect(small.wsUrl(`?matchId=${id}`));
    await fourth.waitForReplayComplete();
    expect(fourth.closed).toBeNull();
    await small.close();
  });

  it('drops a client that stops answering pings (4408) and keeps one that answers', async () => {
    const quick = await startServer({ heartbeatMs: 40, pongTimeoutMs: 40 });
    const id = await createTestMatch();
    const dead = await TestClient.connect(quick.wsUrl(`?matchId=${id}`), { autoPong: false });
    const alive = await TestClient.connect(quick.wsUrl(`?matchId=${id}`));
    await dead.waitForReplayComplete();
    await alive.waitForReplayComplete();
    await dead.waitForClose();
    expect(dead.closed?.code).toBe(4408);
    await sleep(150);
    expect(alive.closed).toBeNull();
    alive.close();
    await quick.close();
  });

  it('tells every fan to reconnect (1001) when the server shuts down', async () => {
    const temp = await startServer();
    const id = await createTestMatch();
    const cs = await Promise.all([1, 2, 3].map(() => TestClient.connect(temp.wsUrl(`?matchId=${id}`))));
    await Promise.all(cs.map((c) => c.waitForReplayComplete()));
    await temp.close();
    for (const c of cs) {
      await c.waitForClose();
      expect(c.closed?.code).toBe(1001);
    }
  });
});
