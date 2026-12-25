# 04 · Current system design

> **Update, 25 December.** KB-04 and KB-06 to KB-10 are fixed and live since 07:28 UTC (commit `e6b244e`). **The text below describes the state before that.** Results are in [11](11-PERFORMANCE-TESTING.md#after-the-p0-fixes). Line numbers in this report refer to commit `f1ac06f`.

## What it is today

One Node.js process does everything: the REST API, the WebSocket server, the match simulator, the scoring and the AI calls. It is a **modular monolith**: one deployable unit, with clear modules inside. PostgreSQL is the only shared store. The web app is static files on Vercel.

For this size, that is the right choice. Splitting it into services now would add failure points and give nothing back.

| Quality | Today | Assessment |
|---|---|---|
| Modular, layered | Yes | Routes, services, repositories |
| Stateless | **Partly** | Tokens are stateless. Rooms, rate limits, caches and AI budget live in memory |
| Vertical scaling | Yes | Move from the 0.5 CPU plan to 1 or 2 CPU |
| Horizontal scaling | **Balls only** | Balls reach every instance through the database. Chat, commentary and standings do not (LOCAL) |
| Load balancing, reverse proxy | Provided by Render and Cloudflare | Nothing to build |
| Event-driven | Inside the process | The hub is publish/subscribe in memory |
| Background work | Inside the process | In-memory commentary queue, lost on restart |
| Fault isolation | Good for AI, **poor for the database** | An AI failure never affects the feed. A database disconnect ends the process |

## The path of one ball

1. A timer fires every 2.0 to 2.8 s in [runner.ts](../../api/src/modules/simulator/runner.ts).
2. `nextDelivery()` works out the ball from the saved state and a seeded random generator.
3. `record_ball()` stores everything in one transaction: next `seq`, state, ball, innings, scoring.
4. **Only after the commit**, [balls.service.ts:19](../../api/src/modules/matches/balls.service.ts#L19) publishes the ball to the hub.
5. The hub hands it to the match's room. The text is built once and sent to every fan.
6. Commentary starts now, and arrives later as its own message.

Step 4 is the important one: nobody can see a ball that could still be rolled back.

## Single points of failure

| Component | If it fails | Severity |
|---|---|---|
| The API process | Everything stops until Render restarts it. Fans reconnect and replay | High, because KB-07 makes it likely |
| PostgreSQL | No new balls, no joins. Connected fans stay connected | High. Normal for this design, but recovery must be automatic |
| Database region distance | Not a failure, but it slows everything | High (KB-11) |
| AI provider | Templates take over | None |
| Vercel | No new page loads; installed app opens from cache | Low |

## Inventory: every technology and pattern

Summary first. Each important item is explained below the table.

| Technology or concept | Current status | Implementation location | Purpose | Scalability benefit | Recommended improvement |
|---|---|---|---|---|---|
| WebSockets | Implemented | [ws-server.ts](../../api/src/modules/realtime/ws-server.ts) | Push balls to fans | One open connection instead of constant polling | Serve replay from memory (KB-08) |
| Publish/subscribe | In memory only | [hub.ts](../../api/src/modules/realtime/hub.ts) | Separate producers from fans | Room fan-out | Add Redis behind the same interface (KB-12) |
| Redis | **Missing** | Only a variable name in the env example | n/a | Would allow several instances | Add for pub/sub and the chat limit only |
| Redis Pub/Sub | **Missing** | n/a | n/a | Cross-instance messages | See [06](06-REDIS-AND-CACHING.md) |
| Sequence numbers and replay | Implemented | [replay.ts](../../api/src/modules/realtime/replay.ts), `record_ball()` | No gaps, no duplicates | Any server can resume any fan | None |
| Atomic stored procedure | Implemented | [005_record_ball.sql](../../api/migrations/005_record_ball.sql) | One trip per ball | Short locks | Same pattern for predictions (KB-09) |
| Distributed lock / leader election | Implemented in PostgreSQL | `sim_owner`, `sim_lease_until` | One bowler among many servers | Safe to run several instances | None. Redis lock not needed |
| Optimistic concurrency | Implemented | `last_seq = v_seq - 1` guard | Refuse stale writers | No long lock | None |
| Row locking (`FOR SHARE`) | Implemented, held too long | [predictions.service.ts:24](../../api/src/modules/predictions/predictions.service.ts#L24) | Order a prediction against a ball | Works across servers | Hold it for one trip (KB-09) |
| Idempotency | Partial | Unique keys, `commentary is null` | Safe to run twice | Retries are safe | Add a key to chat (KB-35) |
| Database indexing | Implemented | Migrations 001 to 004 | Fast lookups | Small reads | None now |
| Transactions | Implemented | `tx()`, plpgsql | All or nothing | n/a | None |
| Connection pooling | Implemented, small | [pool.ts:22](../../api/src/db/pool.ts#L22) | Reuse connections | Caps database load | Region, timeouts, then size |
| Caching | Small, in memory | Ask (500), moderation (2,000), web query cache | Skip repeat work | Less AI cost | Recent balls ring (KB-08), leaderboard for 1 s |
| Rate limiting | Per process | `express-rate-limit`, [rate-limiter.ts](../../api/src/modules/chat/rate-limiter.ts) | Stop abuse | Protects small pools | Redis for the chat limit (KB-12) |
| Message queue | In memory | [commentary.ts:61](../../api/src/modules/ai/commentary.ts#L61) | Keep AI off the ball path | Back-pressure | Backfill from the database (KB-26) |
| Circuit breaker | Implemented | [llm-client.ts:46](../../api/src/modules/ai/llm-client.ts#L46) | Skip a dead provider | Limits waiting | None |
| Graceful degradation | Implemented | Templates, fact answers, word list | Work without AI | n/a | Fix the fallback's quality |
| Exponential backoff with jitter | Implemented | [live-client.ts](../../web/src/lib/live-client.ts) | Spread reconnects | Avoids a stampede | Add a stall timer (KB-23) |
| Heartbeat | Server side only | `heartbeatMs` 25 s | Find dead sockets | Frees memory | Client side too (KB-23) |
| Back-pressure | Implemented | [ws-server.ts:52](../../api/src/modules/realtime/ws-server.ts#L52) | Drop slow clients | Bounded memory | None |
| Load balancing | By the host | Render, Cloudflare | Spread traffic | Needed for 2+ instances | None to build |
| Horizontal scaling | Partial | Follower mode in `runner.ts` | Balls on every instance | n/a | Redis hub (KB-12) |
| CDN | Implemented | Vercel | Static files near fans | Web app scales without work | Cache public GETs later |
| Service worker, offline | Implemented | [sw.js](../../web/sw/sw.js) | Offline scorecard | Fewer requests | Network timeout (KB-37) |
| JWT | Implemented | [token.ts](../../api/src/modules/auth/token.ts) | Stateless login | No session lookup | Revocation later (KB-32) |
| Schema migrations | Implemented | [migrate.ts](../../api/src/db/migrate.ts) | Repeatable schema | Safe deploys | None |
| Data retention | Partial | [retention.ts](../../api/src/modules/maintenance/retention.ts) | Bounded storage | Small tables | Predictions too (KB-29) |
| Graceful shutdown | Implemented | [server.ts:37](../../api/src/server.ts#L37) | Hand over cleanly | Deploy mid-match | Drain commentary (KB-26) |
| Health check | Liveness only | [app.ts:43](../../api/src/app.ts#L43) | Restart a dead process | n/a | Add readiness (KB-27) |
| Seeded random simulation | Implemented | [rng.ts](../../api/src/modules/simulator/rng.ts) | Repeatable tests, safe resume | n/a | None |
| Partitioning, sharding, replicas | Not used | n/a | n/a | n/a | Not needed (see [08](08-DATABASE-ANALYSIS.md)) |

## The important ones, explained

For each: how it works inside, what it solves, its limits, what happens when it fails, and the alternatives.

### WebSockets with rooms

- **How it works.** The browser upgrades one HTTP connection and keeps it open. The server keeps a `Set` of clients for each match. A ball is turned into text once, then sent to each client in the set.
- **Problem solved.** Polling every second from 50,000 fans is 50,000 requests a second. With push there are none.
- **Advantages.** Low delay, and little overhead per message.
- **Disadvantages and limits.** Every connection uses memory and one process holds it. This server refuses clients after 5,000 in total or 200 from one address.
- **When it fails.** The browser reconnects with its last `seq` and replays the gap.
- **Alternatives.** Server-Sent Events are simpler and enough for one-way data, but the brief asks for `/ws`. Long polling works everywhere and costs far more.
- **Suitable?** Yes.

### Sequence numbers with subscribe, buffer, replay, flush

- **How it works.** On join, the server first subscribes the fan and holds new messages in a buffer. Then it reads every ball after `since`. Then it sends the buffer, skipping any `seq` already sent.
- **Problem solved.** If it read first and subscribed second, a ball committed in between would be lost for ever.
- **Limit.** While the replay waits for the database, live balls wait too. That is KB-08.
- **Alternatives.** Redis Streams or Kafka offer the same resume-from-offset idea. PostgreSQL already has the rows, so neither is needed.
- **Suitable?** Yes. This is the best piece of design in the project.

### Lease-based leader election

- **How it works.** The match row stores who is bowling and until when, using the database clock. Each ball renews the lease. Other servers follow and try again when it expires.
- **Problem solved.** Two servers must never bowl the same match.
- **When it fails.** After a crash nobody bowls until the lease ends: 7.4 s measured. A clean shutdown hands over at once. **Since the KB-46 fix**, a server that starts on Render takes the match over without waiting (see [11](11-PERFORMANCE-TESTING.md#after-the-deploy-pause-fix)).
- **Alternatives.** A Redis lock is a second source of truth that can disagree with the database. A separate worker process still needs a lock during deployments.
- **Suitable?** Yes, and better than Redis here, because the lock and the data commit together.

### In-memory hub

- **How it works.** A map from match id to listener functions. `publish` calls them one by one.
- **Limit.** Another process cannot hear it. That is the G1 gap.
- **Alternatives.** Redis Pub/Sub, or PostgreSQL `LISTEN/NOTIFY`. `NOTIFY` needs no new service, but has an 8 kB payload limit and does not work through Supabase's transaction pooler. The brief names Redis, so use Redis.

### Circuit breaker and fallback for AI

- **How it works.** After 3 failures in a row a provider is skipped for 60 s. Then the second provider is tried, then code-written text.
- **Problem solved.** A dead provider costs nothing instead of a timeout on every message.
- **Limit.** State is per process, and the two timeouts add up (KB-28).
- **Suitable?** Yes.

### Connection pool

- **How it works.** 4 connections for requests and 1 reserved for the simulator.
- **Problem solved.** Supabase limits connections, and a ball must not wait behind a crowd.
- **Limit.** Throughput is connections divided by time per query. At about 170 ms per trip, 4 connections give about 23 queries a second (ESTIMATE). At 2 ms they would give about 2,000.
- **Improvement.** Distance first (KB-11), size second.
