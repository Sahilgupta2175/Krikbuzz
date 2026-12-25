# 06 · Redis and caching

## Status

**Redis is not used.** `REDIS_URL` appears only in environment files. Requirement G1 ("WebSocket hub across 2 instances with Redis pub/sub") is missing.

## What happens with two servers today

I ran two copies of the API on one database (LOCAL).

| | Fan on server A | Fan on server B | Correct? |
|---|---|---|---|
| Balls | 18, no gaps, p50 3 ms | 18, no gaps, p50 311 ms | Yes |
| Commentary, live | 18 | **0** | No |
| Leaderboard update | 1 | **0** | No |
| Chat | Only messages sent to A | Only messages sent to B | **No** |
| Chat limit of 5 per 10 s | | | **No**: 10 got through |

Balls arrive on B because it checks the database every 500 ms ([runner.ts:15](../../api/src/modules/simulator/runner.ts#L15)). Everything else goes only through the in-memory hub.

## Where Redis is worth it

### 1. Pub/Sub between instances: yes, this is G1

- **What.** Every `hub.publish()` also publishes to a channel such as `match:demo`. Every instance listens and gives the message to its own fans.
- **Why Pub/Sub and not Streams.** Pub/Sub forgets a message at once, and here that is fine. A fan who misses a ball gets it from PostgreSQL by `seq`. Streams would keep a second copy of data we already store.
- **Ordering.** One publisher and one channel per match keep the order. The `seq` check drops anything repeated.
- **If Redis fails.** Deliver to local fans directly, and let follower instances keep their 500 ms database check. Balls keep flowing everywhere, and only chat stops crossing between servers.
- **Size.** About 5 kB a second for one match. The smallest plan is enough.

The hub already has the right shape, so only [hub.ts](../../api/src/modules/realtime/hub.ts) needs a Redis version. Callers do not change.

### 2. The chat rate limit: yes, once there are two instances

The rule is "5 per 10 seconds per user", so the count must be shared. A sorted set per user, updated by one small script, gives an exact sliding window. If Redis is down, fall back to the per-process limiter.

## Where Redis is not worth it

| Use | Verdict | Reason |
|---|---|---|
| Scoreboard and match-state cache | **No** | The state is small and changes with every ball. A copy in process memory is faster than Redis and needs no network |
| Recent balls for replay | **No** | Same. Each instance keeps its own ring of recent balls (KB-08) |
| Leaderboard in a Sorted Set | **Not now** | With 200,000 scored predictions the query took 54 ms (LOCAL). A 1-second cache in memory is enough. A Sorted Set is worth it at hundreds of thousands of players |
| Distributed lock | **No** | The database lease already does it, and commits together with the data |
| Sessions | **No** | Tokens are stateless |
| Job queue | **No** | One line per ball. `where commentary is null` finds anything missed |
| Duplicate-processing prevention | **No** | Unique keys and `status = 'open'` already guarantee it |
| Limits on login and Ask | **Later** | They protect against abuse. Doubling them with two instances does no harm |
| AI answer cache | **Later** | Answers are tied to the current ball, so they are rarely reused |

Adding Redis everywhere would look impressive and make the system weaker, because each new use is another thing that can fail or disagree with PostgreSQL.

## Caching today

| Cache | Location | Rule | Problem |
|---|---|---|---|
| Ask answers | [ask.service.ts](../../api/src/modules/ai/ask.service.ts), 500 entries | Key includes the ball number | Few hits, because the ball changes every 2.4 s. Correct, though |
| Moderation verdicts | [moderation.ts](../../api/src/modules/chat/moderation.ts), 2,000 entries | Key is the text | Good |
| Web data | TanStack Query | Per screen | Polls too often (KB-14) |
| Page files | Service worker and CDN | Versioned file names | Good |
| Recent balls | **None** | | This is the one that matters |

## Recommended caches

| Data | Where | Lifetime | Kept correct by |
|---|---|---|---|
| Last 600 or so balls per match | Memory of each instance | Rolling | The hub adds each ball. If a gap is seen, read the database |
| Match exists, and its status | Memory | 5 s | Expiry |
| Leaderboard top 20 | Memory | 1 s | Replaced when an over is scored |
| Public GET responses | CDN | 1 s | Expiry. Only at large scale |

**Consistency rule:** PostgreSQL is always the truth. A cache may be up to one second old, and `seq` tells every reader exactly how far it has got.

## Persistence

Nothing in Redis would need saving. If it restarts empty, chat limits reset for 10 seconds and nothing else is lost. Turn persistence off.

## Plan and effort

| Step | Files | Effort |
|---|---|---|
| Redis hub with local fallback | `hub.ts`, `env.ts`, `server.ts`, one test with two hubs | Medium |
| Shared chat limit | `rate-limiter.ts`, `chat.service.ts` | Small |
| Second instance on Render, plus a Key Value store | Dashboard, or `render.yaml` | Small, and costs money: a second instance at $7 a month, and a Redis plan |

You need to decide whether to run two instances permanently. The code can support two and be shown locally, but "works on the live link" needs both.
