# 05 · Scalability analysis

> **Update, 25 December.** KB-04 and KB-06 to KB-10 are fixed and live since 07:28 UTC (commit `e6b244e`). **The text below describes the state before that.** Results are in [11](11-PERFORMANCE-TESTING.md#after-the-p0-fixes). Line numbers in this report refer to commit `f1ac06f`.

**Measured** and **estimated** numbers are kept apart. Nothing above 5,000 clients was measured, and nothing above 50 was measured on the live link.

## What was measured

| Test | Where | Result |
|---|---|---|
| 50 clients, joining gradually, 120 s | LIVE | p95 287 ms, max 506 ms, 0 missed |
| 50 clients at the same instant | LIVE | Catch-up p50 5.0 s, max 5.9 s |
| 10 clients at the same instant | LIVE | Catch-up p50 2.5 s, max 2.6 s |
| 5,000 clients, database next door | LOCAL | Ball latency p95 117 ms, max 143 ms, 210 MB, 32% of one laptop core |
| 200 reconnects at once, 170 ms database | LOCAL | Catch-up p50 14.2 s, max 18.9 s |
| 500 reconnects at once, 170 ms database | LOCAL | Catch-up p50 35.4 s, max 47.0 s |
| 50 logged-in fans polling, 170 ms database | LOCAL | Response p50 2.2 s |
| 100 logged-in fans polling, 170 ms database | LOCAL | Response p50 9.3 s |

The conclusion is clear: **sending** balls is cheap, and **joining** and **polling** are expensive, because those two go through the database.

## Two ways to count capacity

- **Sending.** 5,000 fans used about a third of one laptop core, including the cost of connecting them. The live plan has half a shared CPU, which is slower than a laptop core. ESTIMATE: 2,000 to 5,000 fans in steady state on the live plan.
- **Joining.** 50 joins took 5.9 s on the live link, so about **9 joins a second**. The estimate agrees: 4 connections, 2 queries per join, about 170 ms each.

## By audience size

Assumptions (ESTIMATE): one ball every 2.4 s; about 500 bytes per ball (measured from the live response) plus about 200 for commentary and overhead, so roughly 300 bytes a second per fan; 20% of fans logged in; prices from Render's published plans, to be checked before budgeting.

| Fans | Works today? | What limits it | What is needed | Rough monthly cost, without bandwidth |
|---|---|---|---|---|
| 50 | Yes, if they join gradually | Join burst (KB-08) | P0 fixes | $0 today (free plan), $7 to be safe (KB-45) |
| 500 | Watching yes, joining together no | 500 joins take about 1 minute; polling fills the pool | Ball ring, polling fix, database in the same region | $7 to $25 |
| 1,000 | No | Same, plus a tenth of a CPU (half on Starter) | 1 CPU instance | About $25 |
| 10,000 | No | The 5,000 cap per process | 3 to 4 instances and Redis Pub/Sub | $100 to $150 |
| 50,000 | No | Prediction writes, leaderboard reads | About 10 instances, a separate worker, cached leaderboard | $300 to $900 |
| 100,000 | No | Bandwidth, reconnect storms | About 20 instances, CDN for reads, batched predictions | $600 to $1,800 |
| 1,000,000+ | No | One Redis channel feeding 150+ nodes; 2.4 Gbit/s | Regional clusters, or a managed push service | Needs a real design and quotes |

| Fans | Outgoing data | Per hour | Predictions per over, if 30% play |
|---|---|---|---|
| 50 | 0.1 Mbit/s | 54 MB | 15 |
| 1,000 | 2.4 Mbit/s | 1.1 GB | 300 |
| 10,000 | 24 Mbit/s | 11 GB | 3,000 |
| 100,000 | 240 Mbit/s | 108 GB | 30,000 |
| 1,000,000 | 2.4 Gbit/s | 1.1 TB | 300,000 |

At a commonly quoted $0.15 per GB, which I could not confirm on Render's own page, 100,000 fans cost about $16 an hour in bandwidth. For a long match, that is more than the servers.

**AI cost does not grow with the audience.** One commentary line per ball serves everyone. Only Ask and chat moderation grow with fans.

## What will break first when 100,000 fans connect to the same live match?

**The join path breaks first, long before the feed does.**

1. **The database pool, within seconds.** Each join runs two queries through 4 connections to a database on another continent. That allows about 9 joins a second, so 100,000 fans would need about **3 hours** to get in. Meanwhile, every other request waits in the same queue.
2. **The connection cap, at 5,000.** [ws-server.ts:29](../../api/src/modules/realtime/ws-server.ts#L29) refuses the rest with code 4429. Those browsers retry, which adds load.
3. **Per-address limits.** Mobile networks in India put thousands of people behind one address, and the server allows 200 for each. `TRUST_PROXY` is 0 on the live service, so *all* fans count as one address (KB-15, confirmed in the server log).
4. **Memory and CPU of one small process.** At about 25 kB per connection (LOCAL), 100,000 need about 2.5 GB. The plan has 512 MB.
5. **The end of every over.** Fans on the Board tab all fetch the leaderboard again at the same moment, and logged-in fans fetch their own points.
6. **Bandwidth cost.**

The simulator itself does not break. It has its own database connection and writes one ball every 2.4 s whatever the audience. In the reconnect storms above, the longest gap between balls was 2.8 s.

### How to prevent it

| Step | Change | Effect |
|---|---|---|
| 1 | Keep the last few hundred balls in memory, filled by the hub | A join needs no database query |
| 2 | Put the database next to the API | Remaining queries are about 50 times faster |
| 3 | Redis Pub/Sub between instances | Add servers freely |
| 4 | Push the leaderboard and use the pushed data | Removes the over-end stampede |
| 5 | Run the simulator as its own process | Adding fan servers does not touch the match |
| 6 | Cache `GET /balls`, `/matches` and `/leaderboard` for 1 s at the CDN | Anonymous reads leave our servers |
| 7 | Spread reconnects over a wider random window after a deploy | No stampede when a server restarts |

Steps 1 to 4 are worth doing now. Steps 5 to 7 matter only with a real crowd. The target design is diagram 15 in [13](13-ARCHITECTURE-DIAGRAMS.md).

## Reliability

| Failure | What happens today | Evidence | Needed |
|---|---|---|---|
| Database drops a connection | **Process exits**, Render restarts it | LOCAL | Error listener (KB-07) |
| Database freezes for 20 s | Requests hang for the whole freeze, then balls resume; sockets stay open | LOCAL | Timeouts (KB-13). Fixed on the P1 branch: 503 after 5 to 10 s |
| Backend crash | Another instance takes over in 7.4 s; one instance waits for Render to restart it | LOCAL | Keep |
| Fan loses network | Backoff, reconnect, replay | LIVE | Keep |
| Half-open socket | Screen keeps saying "Live" with no balls | CODE | Client timer (KB-23) |
| AI down or slow | Templates; no effect on balls | Tests | Keep |
| Redis down | Not applicable today | n/a | Must fall back to in-process delivery |
| Simulator error | Same ball retried on the next tick | CODE | Keep |
| Duplicate or out-of-order events | Dropped by `seq` on both sides | LIVE | Keep |
| Prediction spike | **Feed stops for 14.9 s** (50 fans), 32.6 s (200 fans) | LOCAL | KB-09 |
| Signup spike | Ball latency rises to 5.0 s (50 at once) | LOCAL | KB-18 |
| Deploy during a match | Clean handover, fans replay | CODE and tests | Keep |
| Several instances restart together | Lease decides who bowls | LOCAL | Keep |

| Pattern | Needed? |
|---|---|
| Backoff retry | Have it on the client. Not needed on the server |
| Circuit breaker | Have it for AI. A database one adds little here |
| Readiness check | Yes, small (KB-27) |
| Dead-letter queue | **No.** Missing commentary can be found with one query, `commentary is null` |
| Event replay, persistent events | Have both; the `balls` table is the event log |
| Monitoring and alerts | Yes, start with a free uptime check on `/api/status` |

## Price sources

Checked by web search on 25 December 2026; confirm before you budget.

- [Render pricing](https://render.com/pricing): Starter $7, Standard $25 and Pro $85 a month for a web service; Key Value from $10 a month.
- [Render compute plans](https://render.com/docs/compute-plans).
- The bandwidth price came from a third-party page only.
