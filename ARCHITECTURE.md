# Krikbuzz Live: architecture

A live cricket match centre: a ball every 2 to 2.8 seconds, pushed to every fan over WebSocket, with over predictions, chat, AI commentary and "Ask the match", and a scorecard that still opens offline.

Contents: [the system](#1-the-system) · [where to look](#2-where-to-look) · [the ball pipeline](#3-the-ball-pipeline) · [reconnect](#4-reconnect-without-gaps) · [features](#5-features) · [data model](#6-data-model) · [API](#7-api) · [security](#8-security) · [failures](#9-when-things-fail) · [trade-offs and limits](#10-trade-offs-and-limits) · [100,000 fans](#11-what-breaks-first-at-100000-fans) · [checks](#12-checks) · [deploy](#13-deploy)

## 1. The system

```mermaid
flowchart LR
  FAN["Fan's browser<br/>React SPA + service worker"]
  VERCEL["Vercel<br/>static files"]
  subgraph RENDER["Render: one Node process"]
    REST["REST API<br/>Express 5"]
    HUB["WebSocket server + hub"]
    SIM["Match simulator"]
    AI["AI jobs<br/>commentary, summary, ask"]
  end
  PG[("PostgreSQL<br/>Supabase")]
  LLM["LLM providers<br/>primary, fallback (optional)"]

  FAN -- "page, JS, CSS" --> VERCEL
  FAN -- "HTTPS /api" --> REST
  HUB -- "WSS /ws" --> FAN
  SIM -- "write first" --> PG
  SIM -- "publish after commit" --> HUB
  SIM -.-> AI
  AI -.-> HUB
  AI -.-> LLM
  REST --> PG
  HUB -- replay --> PG
  AI --> PG
```

- **Frontend:** static React 19 + Vite + Tailwind build. It holds no secrets.
- **Backend:** one long-running Node 24 process, because WebSockets and the simulator need one. A modular monolith: REST, WebSocket hub, simulator and AI jobs share it.
- **Database:** PostgreSQL is the only source of truth. Its constraints enforce the rules that matter.
- **LLM:** optional. With no keys, every AI feature answers from code and templates.

## 2. Where to look

```
api/                   the server
  src/server.ts          starts everything
  src/app.ts             the REST API, put together
  src/modules/           one folder for each subject: auth, matches, predictions, chat, ai, realtime, simulator ...
  src/config, db, lib    settings, database, small helpers
  migrations/            the database, step by step
  scripts/               live check and load test
  test/                  unit, contract (the API as promised), integration (with a real database)
web/                   the page
  src/pages/             one file for each address
  src/features/          the parts of a match: live, predict, chat, ask, scorecard ...
  src/components/        small shared pieces
  src/lib/, src/stores/  logic without a page (live connection, scoring), and what is remembered
  sw/                    the service worker (offline, notifications)
  test/, e2e/            component tests, and journeys in a real browser
.github/workflows/     checks for every push, and a daily check of the live service
docker-compose.yml     the local database (docker/ adds a second one for the tests)
render.yaml            how the API is hosted
```

| Concern | File |
|---|---|
| Store a ball, then publish it | [`api/src/modules/matches/balls.service.ts`](api/src/modules/matches/balls.service.ts) |
| Reconnect replay | [`api/src/modules/realtime/replay.ts`](api/src/modules/realtime/replay.ts) |
| WebSocket limits and heartbeat | [`api/src/modules/realtime/ws-server.ts`](api/src/modules/realtime/ws-server.ts) |
| Cricket simulator (pure, seeded) | [`api/src/modules/simulator/engine.ts`](api/src/modules/simulator/engine.ts), [`runner.ts`](api/src/modules/simulator/runner.ts) |
| Prediction lock and scoring | [`api/src/modules/predictions/`](api/src/modules/predictions/) |
| AI facts, guard, call budget | [`api/src/modules/ai/`](api/src/modules/ai/) |
| Chat limit and moderation | [`api/src/modules/chat/`](api/src/modules/chat/) |
| Browser side of reconnect | [`web/src/lib/live-client.ts`](web/src/lib/live-client.ts) |
| Scorecard and over-by-over figures (pure) | [`web/src/lib/innings.ts`](web/src/lib/innings.ts), [`story.ts`](web/src/lib/story.ts) |
| Offline | [`web/sw/sw.js`](web/sw/sw.js), [`web/src/lib/offline-snapshot.ts`](web/src/lib/offline-snapshot.ts) |

Backend code is layered routes, then services, then repositories (plain SQL through `pg`). The simulator engine, scoreboard, buckets, rate limiter, AI facts and number guard do no I/O, so they are tested directly.

## 3. The ball pipeline

```mermaid
sequenceDiagram
  participant S as Runner
  participant DB as PostgreSQL
  participant H as Hub
  participant F as Fans
  participant A as AI jobs
  S->>DB: record_ball(), one round trip
  Note over DB: check this process drives the match, take next seq,<br/>save state, insert ball, close innings, score predictions
  DB-->>S: the stored ball and its score
  S->>H: publish ball
  H->>F: one JSON string, shared by every fan
  S-->>A: queue commentary (does not wait)
  A-->>F: commentary, as a later message
```

The order is the guarantee:

- **A fan never sees a ball that is not stored.** Publishing happens only after the write has committed.
- **`seq` has no gaps.** It is a counter on the match row, bumped in the same statement as the insert, so a failure returns the number.
- **A ball and its points commit together**, or neither does.
- **Distance to the database is paid once per ball, not once per statement.** The whole write is one SQL function, [`record_ball`](api/migrations/005_record_ball.sql), on a connection of its own, so it never waits behind fans' replays.
- **AI never delays a ball.** Commentary and summaries run afterwards and arrive as separate messages.
- **A restart continues the match.** The simulator state is saved with every ball. The next delivery is scheduled after the write finishes, minus the time it took.

## 4. Reconnect without gaps

The client connects to `/ws?matchId=demo&since=<last seq it has>`. For each connection the server:

1. subscribes to live messages **first** and holds them in a buffer;
2. sends every stored ball with `seq > since`, in order;
3. flushes the buffer, skipping any ball already sent;
4. sends `replay_complete` and goes live.

Subscribing before the stored balls are read closes the window where a ball lands in between. Skipping by `seq` removes the duplicate that would otherwise appear. Steps 3 and 4 run with no `await` between them.

**The stored balls come from memory** ([`recent-balls.ts`](api/src/modules/realtime/recent-balls.ts)). The first fan of a match loads them once; the hub then adds each new ball and each line of commentary. Everybody else, including a crowd that reconnects at the same moment, costs no query. The copy is loaded again after a jump in the numbers, after 5 seconds without a ball (another process may be bowling), and after 250 new balls (the database prunes old innings). It is dropped when the last fan leaves. Replays are sent one fan per turn of the event loop, so a crowd cannot hold up the next ball.

The browser remembers the last `seq` it showed and reconnects after 0.5, 1, 2, then 5 seconds (with jitter). It drops balls it already has, and fetches over REST if one ever skips ahead. A connection can also die without the browser being told: at a deploy, Render's network closed it about 11 s late. So when nothing has arrived for 5 s, the page asks over REST for newer balls and reconnects only if there are any. If there are none, the match is paused or over, and it asks again after 10, 20, then every 40 s. This does **not** shorten a deploy on Render: its network also held new requests back for about 8 s, so a connected fan's score still froze for about 14 s. It is meant for a connection that dies while the network works.

## 5. Features

### Reading the match back
The browser already holds every ball of the innings, so the over chart, the story of each over, the scorecard and the comparison of a chase are computed there, with no extra endpoint. The API stays the authority for the present: score, target and rates come from the server with each ball.

- `innings.ts` uses the same scoring rules as the API's fact sheet (byes are not charged to a bowler, a run out is not his wicket), so the scorecard and "Ask the match" agree. An innings whose first ball is missing is left out, not added up wrongly.
- **What is selected is separate from what is live.** The chosen over is in the address (`?over=36.18`). Nothing that shows the present reads it, so looking back never changes the score, the chase or the next prediction.
- The headline of an over is picked by rules from its deliveries. No model is involved.
- An over shared in chat travels as a reference (`[Over 18, innings 36]`). Readers' browsers look the figures up in the recorded balls, so a message cannot carry an official-looking made-up score.

### Predictions
A fan picks a runs bucket (`0-5`, `6-10`, `11+`) for an over that has not started. One SQL function, [`place_prediction`](api/migrations/006_place_prediction.sql), checks and stores it in one round trip. It takes `FOR SHARE` on the match row, which storing a ball must update, so PostgreSQL orders the two: the prediction commits first, or it waits, sees the ball and is refused (`409 OVER_LOCKED`). Because no network trip happens while the row is locked, a crowd of predictions does not delay the ball. A unique constraint allows one prediction per fan per over. Scoring is 10 for the right bucket and 3 for an adjacent one. It only touches open rows, so running it twice changes nothing.

After an over that had predictions, the server pushes the new standings to everyone. The page shows that list as it is, and asks for the fan's own points only if they had a prediction in that over, after a random delay of up to 2 s. Neither is polled every few seconds any more. The standings are read on the simulator's connection, so a queue of fans cannot hold up the next ball.

### Chat
Checks run in a fixed order: match exists, rate limit (5 messages per rolling 10 seconds, `429`), moderation (`422`), store, broadcast. Moderation is a word list, then a cache, then an LLM with a 1.5 s limit. If the LLM is missing or fails, the word list decides, so chat keeps working. Blocked text is never stored or logged.

### AI: facts first, words second
The model never does the cricket maths.

- **Ask the match:** code computes a fact sheet from stored balls. The model only phrases it, within 4 s. Out-of-scope questions are refused without calling it. A question can be limited to one over, which gets a fact sheet of its own.
- **Commentary:** the model sees one ball's fields. **Innings summary:** code picks three highlights and the model rewords them.
- **Guard:** output with a number, a name or a claim ("century", "won", "yorker") that is not in the facts is thrown away. Each part of a sentence may only use the numbers of the players it names, or of the team. It also has to pass the word list. It cannot tell who did what to whom ("Rao hit Mehta for 4").
- **Fallback:** on any failure a deterministic answer or template is used (or the fixed refusal). Without a model, a question is answered only if every word in it is understood, so an unknown name ("Virat Kohli") or another moment ("after 3 overs") is refused and never gets the nearest number.
- **Budget:** moderation and Ask are always served; commentary only gets the spare calls, and only while fans are watching. A provider that fails three times, or returns `429`, is skipped for a while.

### Offline
A hand-written service worker precaches the app shell and static files from its own origin. It never touches the API or the WebSocket. The last scorecard of each match (up to 300 balls, enough for both innings) and the match list are kept in `localStorage`, so the over chart and the scorecard work offline too. They are shown with "You're offline" and the time they were saved, and the page goes live again by itself.

## 6. Data model

```mermaid
erDiagram
  users ||--o{ predictions : "makes"
  users ||--o{ chat_messages : "writes"
  matches ||--o{ innings : "has"
  innings ||--o{ balls : "has"
  matches ||--o{ predictions : "on"
  matches ||--o{ chat_messages : "in"

  users {
    uuid id PK
    text email UK
    text password_hash "null with MyAuth only"
    text myauth_sub UK
    text role "fan or admin"
  }
  matches {
    text id PK
    text status
    bool is_demo
    bigint last_seq "seq allocator"
    jsonb sim_state "resume point"
    bool sim_running "an admin wants it to run"
  }
  innings {
    text match_id PK
    int number PK
    int target
    jsonb summary
  }
  balls {
    text match_id PK
    bigint seq PK
    int over_no
    bool legal
    smallint runs_bat
    smallint extras
    bool wicket
    text commentary
  }
  predictions {
    uuid user_id
    int innings
    int over_no
    text bucket
    smallint points
    text status "open, scored, void"
  }
  chat_messages {
    bigint id PK
    uuid user_id
    text text
    text moderation
  }
```

The database refuses impossible rows: a wide or no-ball marked legal, a wicket without a dismissal, two predictions for one over, points on an unscored prediction. Migrations are in [`api/migrations/`](api/migrations/) and run at boot.

**Retention:** the demo never ends, so every 10 minutes it is pruned to the current innings and the three before it. Chat is kept for 48 hours.

## 7. API

JSON over HTTPS. Protected calls need `Authorization: Bearer <token>`. All paths start with `/api`.

| Call | Who | Answer |
|---|---|---|
| `GET /health` | all | `{ "status": "ok" }` |
| `POST /auth/signup` `{ email, password, name }` | all | 201 `{ token, user }`. Always a fan |
| `POST /auth/login` `{ email, password }` | all | `{ token, user }` |
| `GET /auth/me` · `DELETE /auth/me` `{ password? }` | logged in | The account · deletes it with its predictions and messages. Without a password on the account: within 10 minutes of signing in |
| `GET /auth/myauth/start?challenge=` · `GET /auth/myauth/callback` | the browser | To MyAuth and back to the page's `/auth/myauth` |
| `POST /auth/myauth/session` `{ code, verifier, password? }` | all | `{ token, user, has_password }`. 409 `PASSWORD_REQUIRED` if the email has a password account |
| `GET /matches` · `GET /matches/:id` | all | `{ matches }` · one match with its innings |
| `GET /matches/:id/balls?since=<seq>` | all | `{ balls }`: every stored ball after `seq`, in order |
| `POST /matches/:id/predictions` `{ innings, over, bucket }` | logged in | 201 `{ prediction }`. `over` counts from 0, `bucket` is `0-5`, `6-10` or `11+` |
| `GET /matches/:id/predictions/me` | logged in | The fan's own predictions and points |
| `GET /matches/:id/leaderboard` | all | `{ leaderboard }`, and `me` with a token |
| `GET /matches/:id/chat` · `POST /matches/:id/chat` `{ text }` | all · logged in | The last messages · 201 `{ message }` |
| `POST /matches/:id/ask` `{ question, over? }` | all | `{ answer, refused, facts_used, as_of_seq }` |
| `GET /matches/:id/summary` | all | The recap of an innings |
| `POST /matches/:id/simulate` `{ action, balls? }` | admin | `start`, `stop` or `step`. 401 without a token, 403 for a fan |
| `GET /push/key` · `POST /push/subscribe` | all · logged in | Wicket notifications for one hour |
| `GET /status` · `GET /ready` | all | What each match is doing · 503 when the database is silent or the match has stopped |

**Live:** `/ws?matchId=<id>&since=<seq>` sends JSON messages with a `type`: `ball` (the same object as in `/balls`, with a rising `seq`), `replay_complete`, `commentary`, `innings_summary`, `leaderboard` and `chat`. A page ignores types it does not know.

**Errors** all look like `{ "error": { "code": "OVER_LOCKED", "message": "..." } }`: 400 invalid input · 401 no or wrong login · 403 not allowed · 404 unknown · 409 taken, locked or already predicted · 422 blocked by moderation · 429 too fast, with `Retry-After` · 503 database silent.

## 8. Security

- Passwords: bcrypt, cost 12. Login gives the same error and takes similar time for an unknown email.
- Sign in with MyAuth (below) is off until its settings are there. Its accounts have no password, so no password opens them.
- Sessions: JWT, HS256 pinned, 24 h. Signup can only create fans. Admin routes check the role on the server.
- Input: every body is validated with zod and capped at 10 KB. SQL is parameterised.
- Rate limits on signup, login, predictions, chat, Ask and simulate, and one of 3,000 requests a minute per address over everything.
- A user can delete the account with its predictions and messages. What is kept, and for how long, is on `/privacy`.
- WebSocket is read-only, with per-IP and total connection caps, a heartbeat, and slow clients dropped.
- Helmet and a CORS allow-list on the API; a Content Security Policy on the site.
- CI scans the full git history for secrets and the web build for key-shaped strings.

### Sign in with MyAuth
[MyAuth](https://myauth-sg.vercel.app/docs/sdk-reference) is an OpenID Connect provider, and `myauth-node` is its SDK. The page (Vercel) and the API (Render) are different sites and the session is a bearer token, so the SDK's cookie session is not used:

1. The page makes a random `verifier`, keeps it in the tab, and opens `/start` with only its hash.
2. The API sends the browser to MyAuth with PKCE, state and nonce, and keeps them in an encrypted cookie that only the callback gets, for 10 minutes.
3. The callback checks everything and sends the browser back to the page with an encrypted code behind the `#`.
4. The page trades code and `verifier` for the usual `{ token, user }`. A code that leaks, or that somebody plants, is worth nothing without the `verifier`. The token is never in an address.

People are found by their MyAuth ID, never by email. If the email already has a password account, its password is asked for once: signing up here never proved that the address was theirs, so connecting the two without asking would let whoever signed up first into somebody else's account. The demo accounts are never connected.

## 9. When things fail

| Failure | What happens |
|---|---|
| Fan's network drops | Reconnect and replay from `since` |
| API restarts or deploys | On Render the new process takes the match over as soon as it listens, and the old one passes the balls on until it is stopped. Balls keep their rhythm, but Render's network leaves a connected fan without news for about 14 s. Then clients reconnect and replay. The new process goes on with the demo and with every match an admin started and did not stop (`sim_running`) |
| Two processes on one database | Only one bowls; the other passes its balls on (below) |
| The bowling process is killed | One that is already running takes over once the 8 s lease runs out; on Render one that starts takes over at once |
| Database write fails | Nothing is stored, the same ball is retried on the next tick |
| Database does not answer | A request gives up after 5 s (10 s if it waits for a free connection) with `503 UNAVAILABLE`. Balls go on when the database does |
| LLM slow, down or out of quota | Template or computed answer; the feed is unaffected |
| Fan goes offline | Saved scorecard with its time |
| MyAuth is down or asleep | The page says that the sign-in did not work. Email and password go on, and so does everybody who is signed in |

## 10. Trade-offs and limits

| Choice | Why | Cost |
|---|---|---|
| The ball write is a SQL function | One round trip instead of seven or more, so a distant database costs little | Scoring logic lives in SQL; the bucket rules are passed in from TypeScript |
| One API process | Simplest thing that meets 50 fans | Hub, rate limits, caches and AI budget live in memory. No horizontal scaling without a shared pub/sub and limiter (Redis, not built) |
| Native `ws`, no Socket.IO | Contract is a plain WebSocket; replay is ours to prove | Reconnect logic is written by hand |
| Plain SQL, no ORM | The locking and window queries are the interesting part | More hand-written mapping |
| Simulated match | No licensed live feed | Not real cricket data |
| Token in `localStorage` | The API returns a bearer token in JSON | Readable by script if the site had an XSS hole; the CSP limits that |
| `DATABASE_SSL=no-verify` in production | Supabase's pooler certificate is not in Node's trust store | Traffic is encrypted but the server's identity is not verified. Fix: supply Supabase's CA certificate as `DATABASE_CA` and set `verify` ([Deploy](#13-deploy), step 4) |
| Replay only covers stored balls | Bounded storage | A very old `since` replays from the oldest ball kept |

### Two processes, one database
A Render deploy keeps the old instance running until 60 seconds after traffic moves to the new one ([Render docs](https://render.com/docs/deploys)), and a developer can point a laptop at the production database (only with `ALLOW_REMOTE_DB=yes`). So each match has one **driver**, decided in the database:

- every stored ball renews a lease on the match row (`sim_owner`, `sim_lease_until`);
- `record_ball` refuses a process that does not hold the lease, or whose state is behind `last_seq`;
- the others **follow**: every half second they read the new balls and publish them to their own fans;
- a normal shutdown releases the lease at once, a crash lets it expire;
- on Render, a process that starts **takes the match** without waiting for either. The old one's next ball is refused, so it follows from then on. A process anywhere else, such as that laptop, never takes a match that is being bowled.

While following, fans see a ball about half a second later than the driver's fans do, and do not receive that process's live commentary or leaderboard messages (their page asks for their points every 30 s while a prediction is open). `/api/status` shows `driving` for each match.

## 11. What breaks first at 100,000 fans

Sending balls is cheap. In a local test, 5,000 fans on one process got every ball within 143 ms. What breaks, in this order:

1. **The one Node process.** It holds every socket and refuses more than 5,000. It would also need about 2.5 GB of memory.
2. **Everybody arriving at once.** Balls for new fans already come from memory, and equal requests share one query, but each new connection still costs time on the same process.
3. **Writes from fans.** Predictions and chat go through four database connections.

The next steps: several hub instances behind a load balancer, with Redis pub/sub between them; the simulator as a process of its own; rate limits and the AI budget in Redis; public reads cached for a second at a CDN; predictions written in batches. The AI does not grow with the audience, because one line of commentary serves everybody.

## 12. Checks

- Unit and integration tests against a real PostgreSQL, contract tests for the API, and component and accessibility tests for the web app. Four journeys run in Chrome through the page, the API and a database: following the match, predicting after signing up, signing in with a stand-in for MyAuth, and chatting up to the limit. CI runs them with lint, type check, tests and build on every push to `main`. A daily job checks the live service.
- 50-client load test (`npm run load-test`) with clients dropping and reconnecting: p95 26 ms, max 54 ms, no missed or repeated balls. Run on one local machine.
- The same test with a slow database (80 ms each way, like an API and database on different continents): p95 96 ms, longest gap 2.8 s. Before the single round trip it was p95 1405 ms and 4.2 s.
- The same test against the live API on 26 December, two minutes with 50 reconnects: p95 327 ms, slowest 799 ms, longest gap between balls 2.8 s, no missed or repeated balls. Within the 1 s limit of the brief, above our own target of 250 ms for p95. The clocks were aligned to within about 200 ms. On 22 December, on an earlier address: p95 325 ms, slowest 475 ms.
- Accessibility: axe on every screen of the production build in Chrome, contrast included, at phone and desktop width: no violations. Layout checked from 320 to 1440 px.
- Commentary by a real model runs on the live service (checked on 26 December: 15 of 31 lines while one viewer watched, the rest templates because of the limit of 10 a minute).
- Not verified: Ask, chat moderation and the innings summary with a real model, and the app with a real screen reader.

## 13. Deploy

1. **Database:** create a Supabase project and copy the *Session pooler* address.
2. **API:** in Render, create a Blueprint from this repository. It reads [`render.yaml`](render.yaml) and asks for `DATABASE_URL`, `CORS_ORIGINS` (the address of the page), the two demo passwords and the AI keys. Use a plan that never sleeps.
3. **Page:** in Vercel, import the repository with `web` as its root. Set `VITE_API_URL` (`https://<api>`) and `VITE_WS_URL` (`wss://<api>/ws`). The API's address must also be in `connect-src` in [`web/vercel.json`](web/vercel.json), otherwise the build stops and says so.
4. **Verify the database's identity:** put Supabase's certificate (Project Settings, Database, SSL Configuration) into `DATABASE_CA`, and set `DATABASE_SSL` to `verify`.
5. **Check `TRUST_PROXY`:** send a wrong login and look for `login failed` in the log. The `ip` must be your own. If it belongs to a proxy, the number is too low and all visitors share one rate limit. Do not set it higher than needed, because then a visitor can invent an address.
6. **Sign in with MyAuth (optional):** register a confidential app with the scopes `profile` and `email` and the redirect URI `https://<api>/api/auth/myauth/callback`. Set `MYAUTH_CLIENT_ID`, `MYAUTH_CLIENT_SECRET`, `MYAUTH_BASE_URL` (`https://<api>`) and `MYAUTH_SECRET` in Render. The button appears by itself.
7. Let a monitor ask `GET /api/ready`. It answers 503 when the database is silent or the match has stopped.
