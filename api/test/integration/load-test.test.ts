import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { WebSocketServer } from 'ws';
import { renderReport, runLoadTest } from '../../scripts/ws-load-test.js';
import { pool } from '../../src/db/pool.js';
import { MatchRunner } from '../../src/modules/simulator/runner.js';
import { cleanupTestMatches, createTestMatch } from '../helpers/matches.js';
import { startServer } from '../helpers/ws.js';

afterAll(async () => {
  await cleanupTestMatches();
  await pool.end();
});

describe('load test against the real server', () => {
  let srv: Awaited<ReturnType<typeof startServer>>;
  beforeAll(async () => {
    srv = await startServer();
  });
  afterAll(() => srv.close());

  it('passes with fans dropping and reconnecting: every ball once, replayed where missed', async () => {
    const id = await createTestMatch();
    const runner = new MatchRunner(id, { minMs: 50, maxMs: 80, seed: () => 7 });
    await runner.stepOnce(); // a ball before the test starts: it must not be replayed or counted
    runner.start();
    const options = { wsUrl: srv.wsUrl(''), matchId: id, clients: 10, durationMs: 2500, chaos: { everyMs: 500, count: 3, awayMs: 300 } };
    const result = await runLoadTest(options);
    await runner.shutdown();

    expect(result.checks.filter((c) => !c.ok)).toEqual([]);
    expect(result.balls).toBeGreaterThan(10);
    expect(result.reconnects).toBeGreaterThan(0);
    expect(result.replayed).toBeGreaterThan(0);
    expect(renderReport(options, result)).toContain(': PASS');
  }, 30_000);
});

describe('load test against a broken server', () => {
  it('fails on a skipped ball, a repeated ball and a fan that never gets the last one', async () => {
    const server = createServer((req, res) => {
      res.setHeader('content-type', 'application/json');
      const body = req.url === '/api/status' ? { server_time: new Date().toISOString() } : { match: { last_seq: 0 } };
      res.end(JSON.stringify(body));
    });
    const wss = new WebSocketServer({ server, path: '/ws' });
    let fans = 0;
    wss.on('connection', (ws) => {
      const short = ++fans === 1;
      ws.send(JSON.stringify({ type: 'replay_complete' }));
      setTimeout(() => {
        for (const seq of short ? [1, 2] : [1, 2, 4, 4]) {
          ws.send(JSON.stringify({ type: 'ball', seq, created_at: new Date().toISOString() }));
        }
      }, 20);
    });
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    const wsUrl = `ws://127.0.0.1:${(server.address() as AddressInfo).port}/ws`;

    const result = await runLoadTest({ wsUrl, matchId: 'x', clients: 2, durationMs: 200, drainMs: 100 });
    for (const ws of wss.clients) ws.terminate();
    server.close();

    expect(result.missed).toBe(3); // fan 2 never got ball 3; fan 1 never got balls 3 and 4
    expect(result.duplicates).toBe(1);
    expect(result.passed).toBe(false);
  });
});
