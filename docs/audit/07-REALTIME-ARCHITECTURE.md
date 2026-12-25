# 07 · Realtime architecture

> **Update, 25 December.** KB-04 and KB-06 to KB-10 are fixed and live since 07:28 UTC (commit `e6b244e`). **The text below describes the state before that.** Results are in [11](11-PERFORMANCE-TESTING.md#after-the-p0-fixes). Line numbers in this report refer to commit `f1ac06f`.

This area carries the most marks (20). It is also the strongest part of the project, with two serious weaknesses: joining is slow, and the process can crash.

## The seven conditions

| # | Condition | Result | Evidence |
|---|---|---|---|
| 1 | 50 clients at once | **Pass** | LIVE, 0 unexpected disconnects |
| 2 | Everyone gets every ball | **Pass** | LIVE, 2,418 deliveries, 0 missed |
| 3 | Within 1 second | **Pass in steady state** (max 506 ms). **Fail during a mass join** (up to 5.6 s) | LIVE |
| 4 | Ordered replay | **Pass** | LIVE, 232 balls over 50 reconnects |
| 5 | Live balls do not disturb the replay | **Pass** for order. Live balls wait until the replay ends | LIVE, CODE |
| 6 | Consistent across instances | **Partial.** Balls yes; chat, commentary and leaderboard no | LOCAL |
| 7 | No duplicates or gaps on reconnect | **Pass** | LIVE, 0 and 0 |

## Lifecycle of a connection

| Stage | What happens | Where |
|---|---|---|
| Connect | Check the total (5,000) and per-address (200) limits | [ws-server.ts:27](../../api/src/modules/realtime/ws-server.ts#L27) |
| Validate | `matchId` must exist, `since` must be a whole number | `onConnection` |
| Subscribe | Join the room, start buffering | `joinRoom` |
| Replay | Read balls after `since`, 500 at a time | [replay.ts:63](../../api/src/modules/realtime/replay.ts#L63) |
| Flush | Send the buffer, skip known numbers, send `replay_complete` | [replay.ts:71](../../api/src/modules/realtime/replay.ts#L71) |
| Live | Each message goes straight out | `emitLive` |
| Heartbeat | Ping every 25 s; no answer in 10 s closes the socket | `ws-server.ts` |
| Close | Leave the room, reduce the counts, clear timers | `cleanup` |

## Why nothing is lost or repeated

Three rules work together.

1. **Publish after commit.** A ball that fans can see is always in the database.
2. **Subscribe before reading.** A ball stored during the read is already in the buffer.
3. **Skip any `seq` not greater than the last one sent.** A ball found in both places is sent once.

The browser applies rule 3 again. If it sees a gap, it fetches the missing balls over REST.

## Check of each concern

| Concern | Status | Notes |
|---|---|---|
| Ordering | Correct | One writer, one channel, checked numbers |
| Out-of-order messages | Correct | Commentary, chat and scores are separate types that never wait for a ball |
| Back-pressure | Correct | A client with over 1 MB waiting is dropped, then reconnects and replays |
| Memory leaks | None found | `cleanup` runs once per client and empties rooms. Memory did not grow without limit across local runs |
| Client messages | Ignored | A client that sends 3 frames is closed. Payload limit is 1 kB |
| Authentication | None, on purpose | The feed is public, like the REST balls endpoint |
| Origin check | None | Low risk: read-only, public, and no cookies |
| Graceful shutdown | Correct | Close code 1001, and the browser returns with `since` |
| Restart recovery | Correct | State is in the database |
| Failover | 7.4 s after a hard kill | LOCAL. A clean stop hands over at once |

## Problems

### KB-08 · Joining is slow when many arrive together

LIVE, 50 connections opened at the same instant, clock difference corrected:

| | p50 | p95 | Max |
|---|---|---|---|
| Time until the replay finished | 4,957 ms | 5,795 ms | 5,864 ms |
| Delay of balls bowled during that time | 3,528 ms | 5,474 ms | 5,632 ms |
| Delay of balls after that | 333 ms | 381 ms | 431 ms |

**Cause.** Each join makes two queries (does the match exist, then the balls) through 4 connections, to a database about 170 ms away. Fifty joins stand in line. The committed load test joins clients gradually, so it did not show this.

**Why it matters.** A grader who opens 50 sockets in a loop and starts the clock at once will see late balls.

**Fix.** Keep the recent balls of each match in memory. A join within that window then needs no query at all.

### KB-07 · A lost database connection ends the process

`pg` reports a dropped idle connection as an `error` event on the pool. Nobody listens for it in [pool.ts](../../api/src/db/pool.ts), and Node.js stops a process on an unheard `error` event. I ended the connections from the database side, and the process exited with code 1. The same happened when I restarted the database. Supabase does both during maintenance.

The live server has run 2.6 days without this happening, so it is not frequent. One occurrence during grading would disconnect everyone.

**Fix.** One listener on each pool that logs the error. The pool then opens a new connection by itself.

### KB-23 · A half-open connection looks alive

If a phone changes network without the browser noticing, the socket can stay "open" with nothing arriving. The server finds out in at most 35 s, but the browser is not told. A ball comes at least every 3 s, so 10 s of silence is a reliable sign. The client should then reconnect.

### KB-47 · The heartbeat checks Render's proxy, not the fan

After one test, 12 of my closed connections were still counted as open more than 5 minutes later. The heartbeat should drop a dead one within 35 s. In a separate check, a client connected for 30 s saw no ping at all, although the server sends one every 25 s. So something between the server and the fan, most likely Render's proxy, answers in the fan's place (LIVE).

It is rare: 6 of 6 connections were released within 12 s when I killed their process on purpose. It costs a little memory, and it uses up part of the 200 connections that all fans share today (KB-15). The heartbeat code is unchanged by the P0 fixes.

### KB-25 · A `since` from the future gives silence

With `since=99999999` a client got 4 commentary messages and **no balls** in 10 s (LOCAL). This happens to a real fan if the database is ever reset while their browser remembers an old number. The server should treat a value above `last_seq` as `last_seq`, or start again from the beginning.

### Smaller points

- The text of a ball is built once, but `ws` encodes it again for each client. At 5,000 clients this is not a problem (p95 117 ms).
- The leaderboard query runs inside the ball step ([balls.service.ts:29](../../api/src/modules/matches/balls.service.ts#L29)) on the shared pool. If the pool is full, the next ball waits (KB-29).

## Several instances

Balls already work: one instance bowls and the others follow the database. Redis Pub/Sub would make chat, commentary and leaderboard work too, and reduce the follower's delay from about 300 ms to a few milliseconds. No sticky sessions are needed, because a WebSocket stays on one server for its whole life, and any server can replay any fan.

## Recommended target

Keep everything that exists, and add three small things: a ring of recent balls, a Redis version of the hub, and a silence timer in the browser. No rewrite is needed.
