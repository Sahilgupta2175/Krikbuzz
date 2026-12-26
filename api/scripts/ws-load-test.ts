// Load test for the live ball stream: many fans on one match, measuring how late
// each ball arrives and that nobody misses or repeats one. Read-only: it only listens.
//   npm run load-test -- --url wss://<api>/ws --match demo --clients 50 --duration 120 [--chaos] [--report <file.md>]
import { mkdir, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';
import { pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { WebSocket } from 'ws';

export type LoadOptions = {
  wsUrl: string;
  matchId: string;
  clients: number;
  durationMs: number;
  /** Every `everyMs`, `count` fans drop, stay away for `awayMs`, and reconnect with `since` */
  chaos?: { everyMs: number; count: number; awayMs: number };
  drainMs?: number;
};

type Fan = { ws?: WebSocket; last: number; live: boolean };
type Ball = { type: string; seq: number; created_at: string };

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
const percentile = (sorted: number[], p: number) => sorted[Math.min(sorted.length - 1, Math.floor((sorted.length * p) / 100))] ?? 0;

/** The difference between the database clock (which stamps every ball) and this machine's, from 5 round trips. */
async function clockOffset(http: string) {
  let best = { rtt: Infinity, offset: 0 };
  for (let i = 0; i < 5; i++) {
    const sent = Date.now();
    const res = await fetch(`${http}/api/status`);
    const body = (await res.json()) as { db_time?: string; server_time: string };
    const got = Date.now();
    // half-RTT method; the shortest round trip has the smallest possible error
    if (got - sent < best.rtt) best = { rtt: got - sent, offset: Date.parse(body.db_time ?? body.server_time) - (sent + got) / 2 };
  }
  return best;
}

export async function runLoadTest(o: LoadOptions) {
  const http = o.wsUrl.replace(/^ws/, 'http').replace(/\/ws\/?$/, '');
  const found = await fetch(`${http}/api/matches/${o.matchId}`);
  if (!found.ok) throw new Error(`Match "${o.matchId}" not found at ${http} (HTTP ${found.status})`);
  // Start from the newest ball: replaying a long demo match to every fan is not what is being measured
  const since = ((await found.json()) as { match: { last_seq: number } }).match.last_seq;
  const clock = await clockOffset(http);

  const latencies: number[] = [];
  const arrivals = new Map<number, { first: number; last: number }>();
  const createdAt = new Map<number, number>();
  let missed = 0;
  let duplicates = 0;
  let drops = 0;
  let replayed = 0;
  let reconnects = 0;
  let stopping = false;

  /** Connects a fan and resolves once it is live (or has failed to get there). */
  function connect(fan: Fan): Promise<void> {
    const ws = new WebSocket(`${o.wsUrl}?matchId=${o.matchId}&since=${fan.last}`);
    fan.ws = ws;
    fan.live = false;
    return new Promise((resolve) => {
      const giveUp = setTimeout(() => ws.terminate(), 15_000);
      const settle = () => {
        clearTimeout(giveUp);
        resolve();
      };
      ws.on('message', (data) => {
        if (fan.ws !== ws) return;
        const now = Date.now();
        const msg = JSON.parse(data.toString()) as Ball;
        if (msg.type === 'replay_complete') {
          fan.live = true;
          return settle();
        }
        if (msg.type !== 'ball') return;
        if (msg.seq <= fan.last) return void duplicates++;
        missed += msg.seq - fan.last - 1;
        fan.last = msg.seq;
        createdAt.set(msg.seq, Date.parse(msg.created_at));
        if (!fan.live) return void replayed++; // a replayed ball is old by design: it is not delivery latency
        latencies.push(now + clock.offset - Date.parse(msg.created_at));
        const seen = arrivals.get(msg.seq);
        if (seen) seen.last = now;
        else arrivals.set(msg.seq, { first: now, last: now });
      });
      ws.on('error', () => undefined); // "close" always follows
      ws.on('close', () => {
        if (fan.ws === ws && !stopping) drops++; // the fan did not ask for this
        settle();
      });
    });
  }

  const fans: Fan[] = Array.from({ length: o.clients }, () => ({ last: since, live: false }));
  await Promise.all(fans.map(connect));

  const pending: Promise<void>[] = [];
  const end = Date.now() + o.durationMs;
  const chaos = o.chaos;
  const timer =
    chaos &&
    setInterval(() => {
      if (Date.now() + chaos.awayMs >= end) return; // every fan must be back before the run ends
      const pool = fans.filter((f) => f.live);
      for (let i = 0; i < chaos.count && pool.length > 0; i++) {
        const [fan] = pool.splice(Math.floor(Math.random() * pool.length), 1) as [Fan];
        const old = fan.ws;
        fan.ws = undefined;
        fan.live = false;
        old?.terminate();
        reconnects++;
        pending.push(wait(chaos.awayMs).then(() => connect(fan)));
      }
    }, chaos.everyMs);

  await wait(o.durationMs);
  clearInterval(timer);
  await Promise.all(pending);

  // Give the newest ball time to reach everyone, then count whoever still lacks it
  const newest = Math.max(...fans.map((f) => f.last));
  const drainUntil = Date.now() + (o.drainMs ?? 2000);
  while (Date.now() < drainUntil && fans.some((f) => f.last < newest)) await wait(20);
  for (const f of fans) missed += Math.max(0, newest - f.last);
  stopping = true;
  for (const f of fans) f.ws?.terminate();

  latencies.sort((a, b) => a - b);
  const seqs = [...createdAt.keys()].sort((a, b) => a - b);
  const cadence = seqs
    .slice(1)
    .flatMap((seq, i) => (seq === (seqs[i] as number) + 1 ? [(createdAt.get(seq) as number) - (createdAt.get(seqs[i] as number) as number)] : []))
    .sort((a, b) => a - b);

  const result = {
    balls: newest - since,
    deliveries: latencies.length,
    replayed,
    reconnects,
    latency: {
      p50: percentile(latencies, 50),
      p95: percentile(latencies, 95),
      p99: percentile(latencies, 99),
      max: latencies.at(-1) ?? 0,
    },
    spreadMax: Math.max(0, ...[...arrivals.values()].map((a) => a.last - a.first)),
    cadence: { median: percentile(cadence, 50), max: cadence.at(-1) ?? 0 },
    missed,
    duplicates,
    drops,
    clock,
  };

  // One second is the limit of the brief. The 250 ms are our own target.
  const checks = [
    { name: 'Balls received live', target: '> 0', value: result.deliveries, ok: result.deliveries > 0 },
    { name: 'Latency p95', target: '<= 250 ms', value: Math.round(result.latency.p95), ok: result.latency.p95 <= 250 },
    { name: 'Latency max', target: '<= 1000 ms', value: Math.round(result.latency.max), ok: result.latency.max <= 1000 },
    { name: 'Missed balls', target: '0', value: missed, ok: missed === 0 },
    { name: 'Duplicate balls', target: '0', value: duplicates, ok: duplicates === 0 },
    { name: 'Unexpected disconnects', target: '0', value: drops, ok: drops === 0 },
    { name: 'Longest wait between balls', target: '< 3000 ms', value: result.cadence.max, ok: result.cadence.max < 3000 },
  ];
  return { ...result, checks, passed: checks.every((c) => c.ok) };
}

export function renderReport(o: LoadOptions, r: Awaited<ReturnType<typeof runLoadTest>>, at = new Date()) {
  const ms = (n: number) => `${Math.round(n)} ms`;
  return `# Load test ${at.toISOString().slice(0, 10)}: ${r.passed ? 'PASS' : 'FAIL'}

- Target: \`${o.wsUrl}\`, match \`${o.matchId}\`
- ${o.clients} clients for ${o.durationMs / 1000} s, run at ${at.toISOString()}
- Chaos: ${o.chaos ? `every ${o.chaos.everyMs / 1000} s, ${o.chaos.count} clients drop for ${o.chaos.awayMs / 1000} s (${r.reconnects} reconnects, ${r.replayed} balls replayed)` : 'off'}
- Balls bowled: ${r.balls}. Live deliveries measured: ${r.deliveries}

| Check | Target | Result | |
|---|---|---|---|
${r.checks.map((c) => `| ${c.name} | ${c.target} | ${c.value} | ${c.ok ? 'pass' : '**FAIL**'} |`).join('\n')}

Latency: p50 ${ms(r.latency.p50)}, p95 ${ms(r.latency.p95)}, p99 ${ms(r.latency.p99)}, max ${ms(r.latency.max)}.
Spread between the first and last client for one ball: max ${ms(r.spreadMax)}. Median time between balls: ${ms(r.cadence.median)}.

Latency is measured from the start of the database transaction that stored the ball to the client receiving it.
The clocks were aligned with \`/api/status\` (offset ${ms(r.clock.offset)}, round trip ${ms(r.clock.rtt)}; the error is at most half the round trip).
`;
}

async function main() {
  const { values } = parseArgs({
    options: {
      url: { type: 'string', default: 'ws://localhost:8080/ws' },
      match: { type: 'string', default: 'demo' },
      clients: { type: 'string', default: '50' },
      duration: { type: 'string', default: '120' },
      chaos: { type: 'boolean', default: false },
      report: { type: 'string' },
    },
  });
  const clients = Number(values.clients);
  const seconds = Number(values.duration);
  if (!Number.isInteger(clients) || clients < 1 || !(seconds > 0)) throw new Error('--clients and --duration must be positive numbers');

  const options: LoadOptions = {
    wsUrl: values.url,
    matchId: values.match,
    clients,
    durationMs: seconds * 1000,
    chaos: values.chaos ? { everyMs: 20_000, count: Math.min(10, clients), awayMs: 3000 } : undefined,
  };
  console.log(`${clients} clients on ${options.wsUrl} (${options.matchId}) for ${seconds} s...`);
  const result = await runLoadTest(options);
  const report = renderReport(options, result);
  console.log(report);
  if (values.report) {
    await mkdir(dirname(values.report), { recursive: true });
    await writeFile(values.report, report);
  }
  process.exitCode = result.passed ? 0 : 1;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main();
