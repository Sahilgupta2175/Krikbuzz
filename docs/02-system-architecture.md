# 02 · System Architecture

> Source for the submission's required **`ARCHITECTURE.md`** (diagram, data model, trade-offs) [PDF]. On Sat Dec 26 we condense §2, §3, §9 and the ERD from [05](05-database-design.md) into the root `ARCHITECTURE.md`.

Tags: **[PDF]** · **[REC]** · **[ASM]**

---

## 1. Architectural drivers

| Driver | Consequence |
|---|---|
| ≤ 1 s fan-out to 50+ clients, reconnect replay [PDF] | A **long-running Node process** holds the WebSockets. No serverless for the API. |
| Ball must be durable before broadcast [PDF] | **Insert → commit → publish** order, with seq allocated inside the transaction |
| Demo match never stops until Jan 31 [PDF] | A host that never sleeps, a simulator that resumes from DB state, bounded storage |
| AI must never block or invent [PDF] | AI runs **after** the ball, in a budgeted async queue. Facts are computed in code. A number guard checks output. |
| One developer, 6 days [ASM] | **Modular monolith**: one API process, one DB, one frontend. No microservices. |
| Judges read the code (50% walkthrough) [PDF] | Small, obviously named modules: `realtime/replay.ts`, `ai/number-guard.ts`, `ai/facts.ts` |

**Architecture style [REC]:** modular monolith with a clear **ports** boundary (DB, hub, LLM). It scales out to N instances via Redis pub/sub (G1) without changing module code.

---

## 2. High-level architecture (C4 level 1–2)

```mermaid
flowchart TB
  subgraph Users
    FAN[Fan<br/>mobile / desktop browser]
    ADM[Admin]
    JUDGE[Grader harness<br/>contract tests + 50 WS clients]
  end

  subgraph Vercel["Vercel (free)"]
    WEB[React SPA + PWA<br/>static assets, service worker]
  end

  subgraph Render["Render Starter (always on, Singapore)"]
    API[Krikbuzz API<br/>Node 24 · Express 5 · ws<br/>REST + WebSocket hub + Simulator + AI worker]
    REDIS[(Redis<br/>G1 only)]
  end

  subgraph Supabase["Supabase free (Singapore)"]
    PG[(PostgreSQL<br/>users, matches, innings,<br/>balls, predictions, chat)]
  end

  subgraph LLM["LLM providers (free keys, server-side only)"]
    GROQ[Groq<br/>primary]
    GEM[Gemini<br/>fallback]
  end

  MON[UptimeRobot]

  FAN -->|HTTPS| WEB
  ADM -->|HTTPS| WEB
  WEB -->|HTTPS REST /api/*| API
  WEB <-->|WSS /ws| API
  JUDGE -->|REST + WSS| API
  API <-->|SQL over TLS, pooled| PG
  API -->|HTTPS, timeouts| GROQ
  API -->|HTTPS, timeouts| GEM
  API <-.->|pub/sub| REDIS
  MON -->|GET /api/health| API
```

**Why this shape**

- The **frontend is static** (Vercel CDN, free, instant global edge). It holds no secrets.
- The **API is one stateful process**. It owns sockets, the simulator loop and the AI queue. Vercel serverless can't hold sockets [PDF], so the API lives on Render.
- **Postgres** gives unique constraints and row locks for seq and predictions [PDF suggestion]. Supabase free doesn't scale to zero, unlike Neon free whose compute quota can't cover 24×7 writes ([04](04-tech-stack.md)).
- **Same region** (Singapore) for API and DB keeps insert latency at a few ms.

---

## 3. Backend architecture (C4 level 3)

```mermaid
flowchart LR
  subgraph HTTP["Express app"]
    MW[Middleware<br/>helmet · cors · json 10kb<br/>request-id · pino-http]
    AUTHM[auth middleware<br/>requireUser / requireAdmin]
    R1[auth.routes]
    R2[matches.routes]
    R3[predictions.routes]
    R4[chat.routes]
    R5[ask.routes]
    R6[simulate.routes]
    R7[health/status.routes]
  end

  subgraph Domain["Domain services (pure where possible)"]
    SB[scoreboard.ts<br/>pure fold over balls]
    BK[buckets.ts<br/>pure 0-5/6-10/11+]
    RL[rate-limiter.ts<br/>sliding window]
    ENG[simulator/engine.ts<br/>seeded RNG, pure]
    FACTS[ai/facts.ts<br/>pure]
    NG[ai/number-guard.ts<br/>pure]
  end

  subgraph Runtime["Runtime components"]
    RUN[simulator/runner.ts<br/>loop per live match]
    BALLW[balls.service<br/>allocate seq + insert + publish]
    HUB[realtime/hub.ts<br/>match → subscribers]
    WSS[realtime/ws-server.ts<br/>upgrade, replay, heartbeat]
    PS[predictions.service<br/>lock + score]
    AIQ[ai/queue.ts<br/>commentary jobs]
    LLMC[ai/llm-client.ts<br/>budget · timeout · fallback]
    MOD[chat/moderation.ts]
  end

  REPO[(repositories<br/>SQL via pg)]

  MW --> AUTHM --> R1 & R2 & R3 & R4 & R5 & R6
  R2 --> REPO
  R3 --> PS --> REPO
  R4 --> RL & MOD
  MOD --> LLMC
  R5 --> FACTS --> LLMC --> NG
  R6 --> RUN
  RUN --> ENG --> BALLW --> REPO
  BALLW --> HUB --> WSS
  BALLW --> PS
  BALLW --> AIQ --> LLMC
  AIQ --> HUB
  PS --> HUB
  WSS --> REPO
```

**Layering rule [REC]:** `routes → services → repositories`. Pure modules (`scoreboard`, `buckets`, `rate-limiter`, `engine`, `facts`, `number-guard`) never import I/O, so they're unit-testable with zero setup. These are the files we show in the walkthrough.

---

## 4. Frontend architecture

```mermaid
flowchart TB
  subgraph SPA["React 19 SPA (Vite)"]
    RT[React Router<br/>/ · /match/:id · /login · /signup · /admin]
    TQ[TanStack Query<br/>REST cache, loading/error states]
    LS[Zustand liveMatch store<br/>balls by seq, score, lastSeq, conn state]
    LC[LiveClient ws.ts<br/>connect · since · backoff · dedupe · gap-fill]
    UI[Feature components<br/>Scoreboard · Feed · Predict · Leaderboard · Chat · Ask · Admin]
    SW[Service worker<br/>hand-written]
    IDB[(localStorage<br/>token, lastSeq, last scorecard)]
  end
  API[(API)]
  RT --> UI
  UI --> TQ --> API
  UI --> LS
  LC --> LS
  LC <-->|WSS| API
  LS --> IDB
  SW -->|app shell + last snapshot| UI
```

- **Server is the source of truth for the score.** Each `ball` message carries a `score` snapshot, so the client never re-implements cricket maths. This avoids drift and a shared package.
- `LiveClient` is ~120 lines: reconnect with `since`, exponential backoff with jitter, **dedupe by seq**, and **gap detection** (seq jump → `GET /balls?since=` backfill).

---

## 5. Key flows (sequence diagrams)

### 5.1 Ball pipeline: simulator → DB → fans → commentary

```mermaid
sequenceDiagram
  autonumber
  participant SIM as Simulator runner
  participant SVC as balls.service
  participant DB as Postgres
  participant HUB as Hub
  participant WS as Fans (WS)
  participant PS as predictions.service
  participant AI as AI queue
  participant LLM as LLM

  SIM->>SIM: engine.nextDelivery(state, rng)
  SIM->>SVC: recordBall(matchId, delivery)
  SVC->>DB: BEGIN, then UPDATE matches SET last_seq=last_seq+1 ... RETURNING last_seq
  SVC->>DB: INSERT INTO balls (... seq ...), then COMMIT
  SVC->>HUB: publish(matchId, {type:"ball", seq, ..., score})
  HUB-->>WS: send (one JSON.stringify, N sockets)
  alt 6th legal ball of the over, or innings end
    SVC->>PS: scoreOver(matchId, innings, over)
    PS->>DB: UPDATE predictions SET points=CASE...
    PS->>HUB: publish({type:"leaderboard", ...})
  end
  SVC->>AI: enqueue(commentary job for seq)  
  Note over AI,LLM: async, never awaited by the ball path
  AI->>LLM: ball fields only (timeout 2.5 s, budget gate)
  LLM-->>AI: one line
  AI->>AI: number-guard ✓ else template
  AI->>DB: UPDATE balls SET commentary=... WHERE match_id, seq
  AI->>HUB: publish({type:"commentary", seq, text, source})
  HUB-->>WS: send
```

### 5.2 Reconnect replay (the W1 walkthrough answer) [PDF]

```mermaid
sequenceDiagram
  autonumber
  participant C as Client (lastSeq=120)
  participant WS as ws-server
  participant HUB as Hub
  participant DB as Postgres

  C->>WS: GET /ws?matchId=demo&since=120 (upgrade)
  WS->>HUB: subscribe(socket) in BUFFERING mode
  Note over HUB: live balls 131, 132 arrive → pushed to socket.buffer
  WS->>DB: SELECT * FROM balls WHERE match_id='demo' AND seq > 120 ORDER BY seq
  DB-->>WS: 121 … 131
  WS-->>C: send 121 … 131 (lastSent = 131)
  WS->>WS: flush buffer, skip seq ≤ lastSent → send 132
  WS-->>C: {type:"replay_complete", last_seq:132}
  WS->>HUB: switch socket to LIVE mode
  HUB-->>C: 133, 134 … live
```

**As built:** the `SELECT` runs once per match, not once per client. The balls stay in memory while anybody watches and are kept current from the hub (`recent-balls.ts`), so clients that connect together share one load. The order above is unchanged.

**Why this order:** subscribing **before** the replay query means a ball committed during the query is never lost. Buffering plus `seq ≤ lastSent` skip means it is never duplicated. Balls are published only after commit, so anything in the buffer is also durable. Result: **gap-free, duplicate-free, ordered** delivery.

**Client side:** keep `lastSeq` (memory + localStorage) → on close, retry with backoff (0.5 s, 1 s, 2 s, 5 s max ± 20% jitter) using `since=lastSeq` → ignore any `seq ≤ lastSeq` → if `seq > lastSeq + 1` (should never happen) → `GET /balls?since=lastSeq` to backfill.

### 5.3 Prediction lock and scoring (M4)

```mermaid
sequenceDiagram
  autonumber
  participant F as Fan
  participant API as predictions.routes
  participant DB as Postgres
  participant SIM as balls.service

  F->>API: POST /predictions {innings:37, over:8, bucket:"6-10"}
  API->>DB: BEGIN, then SELECT current_innings, current_over FROM matches WHERE id=$1 FOR SHARE
  Note over DB,SIM: If a ball insert holds the row (UPDATE last_seq),<br/>FOR SHARE waits for its COMMIT → we then see that ball.
  API->>DB: ball exists for (innings 37, over 8)?  or (37,8) < current?
  alt over started
    API-->>F: 409 OVER_LOCKED
  else
    API->>DB: INSERT ... ON CONFLICT (user, match, innings, over_no) DO NOTHING RETURNING id
    alt no row returned
      API-->>F: 409 PREDICTION_EXISTS
    else
      API->>DB: COMMIT
      API-->>F: 201 {prediction}
    end
  end
```

**As built:** steps 2 to 6 are one SQL function, `place_prediction()` (migration 006), called in one round trip. As separate statements they kept the match row locked for about four network trips per fan, and a crowd predicting together held back the next ball.

The lock is **linearised by Postgres**: a prediction either commits before the first ball's transaction (valid) or waits for it and is rejected. No app-level mutex is needed, so it also holds with 2 API instances (G1).

### 5.4 Chat send with rate limit and moderation (M5)

```mermaid
sequenceDiagram
  participant F as Fan
  participant API as chat.routes
  participant RL as rate-limiter
  participant MOD as moderation
  participant LLM
  participant DB
  participant HUB
  F->>API: POST /chat {text}
  API->>API: validate (1–280 chars)
  API->>RL: hit(userId) — 5 per rolling 10 s
  alt over limit
    API-->>F: 429 RATE_LIMITED + Retry-After
  end
  API->>MOD: classify(text)
  MOD->>MOD: word-list hit? → block (no LLM call)
  MOD->>MOD: LRU cache hit? → cached verdict
  MOD->>LLM: classify JSON (timeout 1.5 s)
  alt LLM error/timeout
    MOD->>MOD: word-list verdict (fallback)
  end
  alt abusive
    API-->>F: 422 MESSAGE_BLOCKED
  else allowed
    API->>DB: INSERT chat_messages
    API->>HUB: publish {type:"chat", message}
    API-->>F: 201 {message}
  end
```

### 5.5 Ask the match (M6, W2 answer)

```mermaid
sequenceDiagram
  participant F as Fan
  participant API as ask.routes
  participant FX as facts.ts (pure)
  participant LLM
  participant NG as number-guard.ts
  F->>API: POST /ask {question}
  API->>FX: buildFacts(balls of current + previous innings)
  FX-->>API: {run_rate: 8.4, wickets: 3, top_scorer: {...}, last_over: {...}, ...}
  API->>LLM: system: "answer ONLY from FACTS or reply exactly REFUSAL"<br/>user: FACTS json + question
  alt LLM ok
    LLM-->>API: text
    API->>NG: every number in text ∈ numbers(FACTS)?
    alt guard fails
      API-->>F: deterministic fallback answer or refusal
    else
      API-->>F: {answer, facts_used, refused:false}
    end
  else LLM down
    API->>FX: keyword intent → template answer, else refusal
    API-->>F: {answer, ...}
  end
```

---

## 6. Data flow and data model

```mermaid
flowchart LR
  ENG[Simulator engine] -->|delivery| BALLS[(balls)]
  BALLS -->|fold| SCORE[score snapshot]
  BALLS -->|over totals| PRED[(predictions)]
  PRED -->|SUM points| LB[leaderboard]
  BALLS -->|compute| FACTS[facts]
  FACTS --> ASK[Ask answers]
  FACTS --> SUM[(innings.summary)]
  BALLS -->|one ball| COMM[commentary → balls.commentary]
  USERS[(users)] --> PRED
  USERS --> CHAT[(chat_messages)]
```

Entities: `users`, `matches`, `innings`, `balls`, `predictions`, `chat_messages` (+ `push_subscriptions` for B1). The full ERD, DDL, constraints and indexes are in [05-database-design.md](05-database-design.md).

---

## 7. Scalability and performance

### 7.1 MVP capacity (single instance) [REC]

| Resource | Load at 50 fans | Headroom |
|---|---|---|
| WS messages | ~1 ball + ~1 commentary per 2.5 s × 50 = ~40 msg/s | Node `ws` handles thousands/s per core |
| Serialization | **once per message**, not per socket | O(1) CPU per message |
| DB writes | ~0.4 inserts/s + commentary updates | trivial |
| Replay reads | `(match_id, seq)` PK range scan, ≤ ~520 rows | ms |
| Memory | ~10–30 KB per socket | 1,000 sockets ≈ 30 MB |

**Safeguards:** per-socket backpressure (if `bufferedAmount > 1 MB`, terminate; the client reconnects and replays). Ping/pong every 25 s drops dead sockets. Per-IP socket cap 200 (the grader harness opens 50 from one IP). Global cap 5,000.

### 7.2 G1: two instances with Redis pub/sub

```mermaid
flowchart LR
  LB[Render load balancer] --> A1[API #1<br/>simulator LEADER]
  LB --> A2[API #2]
  A1 -->|PUBLISH match:demo| R[(Redis)]
  R -->|SUBSCRIBE| A1
  R -->|SUBSCRIBE| A2
  A1 --> PG[(Postgres)]
  A2 --> PG
  A1 --> F1[fans on #1]
  A2 --> F2[fans on #2]
```

- **Publish path:** `balls.service` publishes to Redis channel `match:{id}`. Each instance's subscriber feeds its local hub. Ordering holds because a single publisher connection publishes to a single channel.
- **Single simulator:** leader election with `pg_try_advisory_lock(<simulator key>)` held on a dedicated connection. If the leader dies, its session ends, the lock frees, and another instance takes over within ≤ 5 s (documented gap).
- **Chat rate limit** moves from in-memory to Redis (`ZADD`/`ZREMRANGEBYSCORE` sliding window) so limits hold across instances.
- **Why not Upstash free:** 500K commands/month, and 24×7 publishing at ~35k balls/day exceeds it. We use Render Key Value (Redis-compatible) in the same project instead ([04](04-tech-stack.md)).

### 7.3 What breaks first at 100,000 fans (W3 answer) [PDF]

| Order | Bottleneck | Fix |
|---|---|---|
| 1 | **One Node process holding every socket** (memory, event-loop, single-core send loop) | N hub instances (≈10–20k sockets each) behind a load balancer. Redis pub/sub fan-in (G1). Connection is sticky by nature once upgraded. |
| 2 | **Reconnect storms** after a deploy or network blip, all replaying from DB | Jittered backoff (have it). **In-memory ring buffer** of the last ~500 balls per match, so replay hits memory not DB. Rolling deploys. |
| 3 | **Single DB writer + per-message DB reads** | Writes are tiny (1 ball/2.5 s/match). Move scoreboard and leaderboard to cache (computed once, pushed). Read replicas for history. |
| 4 | **Broadcast CPU** | Serialize once. **Batch** commentary/chat into 100–250 ms frames. Optionally permessage-deflate off (CPU) and binary framing. |
| 5 | **LLM calls** scale with matches, not fans, except Ask and chat | Commentary is per ball (fixed cost). Ask goes through a **queue** with per-user limits, caching of identical questions per ball (`seq`), and a dedicated worker pool. |
| 6 | **Chat volume** | Sample/merge in UI, slow-mode per channel, shard channels by room. |

---

## 8. Security architecture (summary)

Full detail in [07-security-privacy.md](07-security-privacy.md).

```mermaid
flowchart LR
  B[Browser] -- TLS --> V[Vercel static]
  B -- TLS + Bearer JWT --> A[API]
  A -- TLS, least-priv DB role --> P[(Postgres)]
  A -- TLS, server-side keys --> L[LLM]
  subgraph A_in[API trust boundary]
    Z[zod validation] --> AU[JWT verify HS256 pinned] --> RB[role check] --> SV[services]
  end
```

- Trust boundaries: browser ↔ API (validate everything), API ↔ LLM (treat output as untrusted: number guard, length caps, plain-text render).
- WS is **read-only and public**, so there is no cookie auth and no CSWSH risk. Clients can't publish over WS.
- Secrets live only in host env vars. `.env.example` has placeholders. gitleaks runs in CI and before submit.

---

## 9. Decision log (ADR summary)

| # | Decision | Alternatives | Why | Trade-off accepted |
|---|---|---|---|---|
| D1 | Modular monolith, one API process | Microservices, serverless | Speed, one deploy, sockets need long-lived process | Single point of failure until G1 |
| D2 | Postgres (Supabase free) | MongoDB Atlas, Neon | Unique constraints, row locks, SQL aggregates. Supabase doesn't scale to zero. | 500 MB cap → retention policy |
| D3 | Raw SQL via `pg` + numbered `.sql` migrations | Prisma, Drizzle | Transparent queries to show in the walkthrough, fewest deps | Hand-written row types |
| D4 | Seq via `UPDATE matches SET last_seq=last_seq+1 RETURNING` in the same txn | `max(seq)+1`, sequences | Gap-free and atomic. Rollback reverts it. Locks the match row (used by prediction locking). | Serialises writes per match (fine: 1 ball/2.5 s) |
| D5 | Monotonic `innings` across demo loops | Reset innings per match + `cycle` column | Keeps the contract key `(innings, over)` unique forever with no extra field | UI maps innings → "Match #N, innings 1/2" |
| D6 | Server sends `score` snapshot with each ball | Client computes score | One source of truth, no duplicated maths | ~80 bytes per message |
| D7 | Commentary as a separate WS message, async queue | Inline with ball | Brief requires never blocking the feed | Commentary arrives 0.2–3 s later |
| D8 | Facts-in-code + LLM phrasing + number guard | RAG over tables, text-to-SQL | Deterministic, auditable, can't invent numbers | Narrower question coverage → refusals |
| D9 | Budgeted LLM gateway (Groq → Gemini → template) | Single provider | Free-tier RPM/RPD limits, model deprecations | More code paths to test |
| D10 | Render Starter for the API | Render free and Koyeb free (both sleep), Oracle VM (ops heavy) | Always-on, WS support, git deploy, $7/mo | Small cost |
| D11 | Retain the last 4 demo innings of balls | Keep all | Bounded storage and replay payload | `since` older than retention → replay from oldest retained |
| D12 | snake_case JSON | camelCase | Matches the PDF data model names (`ball_in_over`, `runs_bat`) | Non-idiomatic in TS (accepted) |
| D13 | JWT in localStorage | httpOnly cookie | Contract requires Bearer token in the JSON body | XSS exposure → strict CSP, no HTML injection |

---

## 10. Failure modes

| Failure | Detection | Behaviour |
|---|---|---|
| LLM slow/down/429 | timeout, status code, circuit breaker | Template commentary, word-list moderation, deterministic Ask fallback. Feed unaffected. |
| DB unreachable | insert error | Simulator retries next tick and logs `sim.db_error`. WS stays connected. `/api/status` shows `db:false`. |
| API restart/deploy | sockets close | Clients reconnect with `since` and get a full replay. Simulator resumes from `matches.sim_state`. Seq continues. |
| Slow client | `bufferedAmount > 1 MB` | Socket terminated → reconnect → replay |
| Duplicate simulator (G1) | advisory lock | Only the lock holder runs loops |
| Storage near limit | retention job + status metric | Prune old demo innings and chat |
| Clock skew (latency metric) | — | Load test estimates offset via `/api/status.server_time` |
