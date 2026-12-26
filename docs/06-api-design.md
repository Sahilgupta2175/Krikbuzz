# 06 · API Design (REST + WebSocket)

Tags: **[PDF]** contract (their tests call these exactly) · **[REC]** · **[ASM]** (see [00 §5](00-requirements-analysis.md#5-ambiguities-and-assumptions) for open questions).

---

## 1. Architecture and conventions

| Convention | Rule |
|---|---|
| Style | JSON over HTTPS REST + one WebSocket endpoint for server→client push |
| Base URL | `https://<api-host>/api` and `wss://<api-host>/ws` |
| Content type | `application/json; charset=utf-8`. Request body limit **10 KB**. |
| Field casing | **snake_case** (matches the PDF data model: `ball_in_over`, `runs_bat`, `extra_type`) [ASM, D12] |
| Timestamps | ISO 8601 UTC strings (`2026-12-23T10:15:30.123Z`) |
| IDs | users: uuid. matches: slug text (`demo`). messages/predictions: integer. |
| Wrapping | Collections are wrapped: `{ "balls": [...] }` [PDF], `{ "matches": [...] }`, `{ "leaderboard": [...] }` |
| Errors | Always `{ "error": { "code": "UPPER_SNAKE", "message": "Human text", "details"?: [...] } }` |
| Request id | Every response has `X-Request-Id` (also in logs) |
| CORS | Allow-list: the Vercel origin(s) + `http://localhost:5173`. No credentials (bearer header, no cookies). |
| Exactness | Contract paths, methods, body field names and success shapes are **frozen** [PDF]. Extra fields in responses are additive only. |

---

## 2. Authentication

- `Authorization: Bearer <jwt>` [PDF]. JWT HS256, `exp` 24 h, claims `{ sub: user_id, role: "fan"|"admin", name }`.
- Missing/invalid/expired token on a protected route → **401** `UNAUTHENTICATED`.
- Valid fan token on an admin route → **403** `FORBIDDEN` [PDF].
- **Optional auth** routes (Ask) accept a token if present and fall back to anonymous.

| Endpoint | Auth |
|---|---|
| health, matches, match detail, balls, leaderboard, chat history, WS | Public |
| ask | Optional |
| predictions (POST, GET me), chat (POST), auth/me | **Fan or admin** |
| simulate | **Admin** |

---

## 3. Status codes and error catalogue

| HTTP | `error.code` | When |
|---|---|---|
| 200 | — | OK (reads, login, ask, simulate) |
| 201 | — | Created (signup [ASM], prediction, chat message) |
| 400 | `VALIDATION_ERROR` | Body/query fails zod (details list per field) |
| 400 | `BAD_REQUEST` | The body is not valid JSON, or the address cannot be decoded |
| 400 | `BAD_SINCE` | `since` not a non-negative integer |
| 401 | `UNAUTHENTICATED` | No/invalid/expired token |
| 401 | `INVALID_CREDENTIALS` | Login failed (same message for unknown email or wrong password) |
| 403 | `FORBIDDEN` | Role not allowed |
| 404 | `MATCH_NOT_FOUND` / `NOT_FOUND` | Unknown match / route |
| 409 | `EMAIL_TAKEN` | Signup with an existing email |
| 409 | `PREDICTION_EXISTS` | Second prediction for the same over [PDF] |
| 409 | `OVER_LOCKED` | Over already started or in the past [PDF] |
| 409 | `DEMO_ALWAYS_LIVE` | `stop` on `demo` |
| 409 | `MATCH_COMPLETED` | `start` or `step` on a finished match |
| 409 | `TOO_MANY_SIMULATIONS` | A 4th concurrent admin simulation |
| 409 | `UNKNOWN_TEAMS` | `start` or `step` on a match whose teams the simulator does not know |
| 413 | `PAYLOAD_TOO_LARGE` | Body > 10 KB |
| 415 | `UNSUPPORTED_MEDIA_TYPE` | A character set or compression the server cannot read |
| 422 | `MESSAGE_BLOCKED` | Chat moderation blocked the text [PDF] |
| 429 | `RATE_LIMITED` | Chat > 5/10 s [PDF], or other limits. Includes `Retry-After` (seconds). |
| 500 | `INTERNAL` | Unexpected. Message is generic, details only in logs. |
| 503 | `UNAVAILABLE` | DB down for a write path |

Example:
```json
{ "error": { "code": "OVER_LOCKED", "message": "Over 8 of innings 37 has started. Predict a later over." } }
```

---

## 4. REST endpoints

### C1 `GET /api/health` [PDF]
`200` → exactly
```json
{ "status": "ok" }
```
Liveness only, with no DB call, so it's cheap for uptime pings. Deep checks live in `/api/status` and `/api/ready`.

### C2 `POST /api/auth/signup` [PDF]
Request:
```json
{ "email": "priya@example.com", "password": "s3cure-pass", "name": "Priya" }
```
Validation: email RFC-ish, ≤ 254, lower-cased · password 8–72 chars (bcrypt limit), and not one of about 50 very common ones ([list](../api/src/modules/auth/common-passwords.ts)), so `password123` is a 400 · name 1–40 trimmed, with at least one letter or digit. Invisible characters are removed, words that chat would block are refused, and so are names that look official, such as `Admin` or `Krikbuzz`. **Any `role` field is ignored.**

`201` [ASM: 200 vs 201]
```json
{
  "token": "eyJhbGciOiJIUzI1NiIs...",
  "user": { "id": "7f0c…", "email": "priya@example.com", "name": "Priya", "role": "fan", "created_at": "2026-12-22T09:01:00.000Z" }
}
```
Errors: 400 `VALIDATION_ERROR` · 409 `EMAIL_TAKEN` · 429.

### C3 `POST /api/auth/login` [PDF]
Request `{ "email": "...", "password": "..." }` → `200` same shape as signup. Errors: 400 · 401 `INVALID_CREDENTIALS` · 429.

### `GET /api/auth/me` [REC]
`200 { "user": {…} }` · 401.

### `DELETE /api/auth/me` [REC] (Bearer)
`{ "password": "..." }` → `200 { "deleted": true }`. The account, its predictions, chat messages and wicket alerts are gone at once. Errors: 400 · 401 `UNAUTHENTICATED` · 401 `INVALID_CREDENTIALS` (wrong password) · 403 `FORBIDDEN` (the public demo accounts) · 429.

### C4 `GET /api/matches` [PDF]
`200`
```json
{
  "matches": [
    {
      "id": "demo", "title": "Krikbuzz Demo League", "status": "live", "is_demo": true,
      "format": "T20", "overs_per_innings": 20,
      "team_a": "Mumbai Monsoons", "team_b": "Delhi Dynamos",
      "current_innings": 37, "last_seq": 4821,
      "score": { "innings": 37, "batting_team": "Mumbai Monsoons", "runs": 143, "wickets": 4,
                 "overs": "16.2", "legal_balls": 98, "run_rate": 8.76,
                 "target": null, "required_run_rate": null }
    }
  ]
}
```
Ordered: live first (demo pinned), then scheduled, then completed.

### `GET /api/matches/:id` [REC]
`200 { "match": { …as above…, "innings": [ { "number": 37, "batting_team": "...", "bowling_team": "...", "runs": 143, "wickets": 4, "overs": "16.2", "target": null, "status": "live", "summary": null } ], "batting": [...], "bowling": [...] } }`. `batting`/`bowling` are per-player current innings figures from `facts.ts`. 404 `MATCH_NOT_FOUND`.

### C5 `GET /api/matches/:id/balls?since=<seq>` [PDF]
- `since` optional, default `0`, integer ≥ 0. Optional `limit` (1–2000, default 2000) [REC].
- Returns **every stored ball with `seq > since`, ascending** [PDF].

`200`
```json
{
  "balls": [
    {
      "type": "ball", "match_id": "demo", "seq": 4821,
      "innings": 37, "over": 16, "ball_in_over": 2, "legal": true,
      "runs_bat": 4, "extras": 0, "extra_type": null,
      "wicket": false, "dismissal": null,
      "batter": "A. Rao", "non_striker": "S. Iyer", "bowler": "K. Mehta",
      "commentary": "Rao leans into a full ball and drives it through cover for four.",
      "commentary_source": "llm",
      "created_at": "2026-12-23T10:15:30.123Z",
      "score": { "innings": 37, "runs": 143, "wickets": 4, "overs": "16.2", "legal_balls": 98,
                 "run_rate": 8.76, "target": null, "required_run_rate": null }
    }
  ]
}
```
The REST ball object is **identical** to the WS `ball` message (one serializer). Errors: 400 `BAD_SINCE` · 404.

### C7 `POST /api/matches/:id/predictions` [PDF] (Bearer)
Request:
```json
{ "innings": 37, "over": 17, "bucket": "6-10" }
```
Rules: `bucket ∈ {"0-5","6-10","11+"}` · `over` is **0-based** and `< overs_per_innings` [ASM] · `innings ∈ {current, current+1}` · **locked** if any ball of `(innings, over)` exists or `(innings, over)` is before the current position.

`201`
```json
{ "prediction": { "id": 991, "match_id": "demo", "innings": 37, "over": 17, "bucket": "6-10",
                  "status": "open", "points": null, "created_at": "2026-12-23T10:15:31.000Z" } }
```
Open overs: the innings being played and the next one. An innings that has finished is locked, as is any over with a stored ball. The check and the insert run in one database function under a `FOR SHARE` lock on the match row, so a prediction either commits before the over's first ball is stored or waits for it and is refused (race-tested).

Errors: 400 `VALIDATION_ERROR` (bad bucket, `over` outside the innings, innings more than one ahead) · 401 · 404 · **409 `PREDICTION_EXISTS`** · **409 `OVER_LOCKED`** · 409 `MATCH_COMPLETED` · 429 (30/min/user).

### `GET /api/matches/:id/predictions/me` [REC] (Bearer)
`200 { "predictions": [ { …, "actual_runs": 9, "points": 10, "status": "scored" } ], "total_points": 43 }` (last 50).

### C8 `GET /api/matches/:id/leaderboard` [PDF]
Optional `limit` (≤ 50, default 20). If a token is sent, `me` is included.
```json
{
  "match_id": "demo",
  "leaderboard": [
    { "rank": 1, "user_id": "7f0c…", "name": "Priya", "points": 43, "predictions": 7, "exact": 3 }
  ],
  "me": { "rank": 14, "points": 13 }
}
```
Ties share a rank (dense rank on points, then exact).

### C9 `POST /api/matches/:id/chat` [PDF] (Bearer)
Request `{ "text": "What a shot!" }`. The text is trimmed, control characters stripped, length 1–280.

`201`
```json
{ "message": { "id": 5512, "match_id": "demo", "user": { "id": "7f0c…", "name": "Priya" },
               "text": "What a shot!", "created_at": "2026-12-23T10:16:00.000Z" } }
```
Order of checks: match exists (404) → validate (400) → **rate limit 5 per rolling 10 s per user (429 + `Retry-After` in whole seconds)** [PDF] → **moderation (422 `MESSAGE_BLOCKED`)** [PDF] → store → broadcast. A message that is blocked by moderation still used the fan's turn; one that fails validation did not. The limit follows the fan across matches. Rejected text is never stored, logged or echoed back.

Moderation: a short word list first (strong profanity incl. Hinglish and Hindi, insults aimed at another fan, threats, links, phone numbers; instant and free), then a cache, then an LLM classifier with a 1.5 s timeout. If the LLM is not configured, slow, down or answers badly, the word list's decision stands and chat keeps working. The text is sent to the LLM provider without any user identity (see [07 §9](07-security-privacy.md#9-user-privacy)).

### `GET /api/matches/:id/chat?limit=50` [REC]
`200 { "messages": [ …oldest→newest… ] }`. Public.

### C10 `POST /api/matches/:id/ask` [PDF] (optional auth)
Request `{ "question": "What's the run rate?" }` (1–300 chars).

Optional [REC]: `"over": { "innings": 36, "over": 17 }` limits the question to one over, numbered like the balls (innings from 1, over from 0). The facts are then computed from that over alone: its deliveries, runs, wickets, batters, the score either side of it and, in a chase, what was needed before and after. Without `over` nothing changes.

`200`
```json
{
  "answer": "Mumbai Monsoons are scoring at 8.76 runs an over.",
  "refused": false,
  "facts_used": [ { "key": "run_rate", "label": "Run rate", "value": "8.76" },
                  { "key": "overs", "label": "Overs", "value": "16.2" } ],
  "as_of_seq": 4821
}
```
Refusal (still 200):
```json
{ "answer": "I don't have that in this match's data.", "refused": true, "facts_used": [], "as_of_seq": 4821 }
```
Errors: 400 `VALIDATION_ERROR` · 404 `MATCH_NOT_FOUND` · 404 `OVER_NOT_FOUND` (that over has not been bowled, or is no longer kept) · 429 (10/min/user, 5/min/IP anonymous).

### C11 `POST /api/matches/:id/simulate` [PDF] (admin only)
Request [ASM]:
```jsonc
{ "action": "start" }            // or "stop", or { "action": "step", "balls": 6 }
```
An empty body is treated as `{ "action": "step", "balls": 1 }`. `balls` is 1–12.

`200`
```json
{ "match_id": "final-2026", "status": "paused", "last_seq": 6, "balls_added": 6 }
```
`status` is `running` (timer is producing balls), `paused` (stopped, can still be stepped) or `completed`. `balls_added` is how many balls a `step` actually recorded (fewer if the match ended mid-step).

Actions: `start` begins one ball every 2–2.8 s (idempotent) · `stop` pauses · `step` records `balls` deliveries immediately. At most 3 non-demo simulations run at once. A started match goes on after a restart of the server, until it is stopped or finished. Its `status` in C4 stays `live` while it is paused; `simulator` in `/api/status` says whether it is running.

Errors: 400 `VALIDATION_ERROR` · **401** (no token) · **403** (fan) [PDF] · 404 `MATCH_NOT_FOUND` · 409 `DEMO_ALWAYS_LIVE` (`stop` on demo) · 409 `MATCH_COMPLETED` (`start` or `step` on a finished match) · 409 `TOO_MANY_SIMULATIONS` · 429 `RATE_LIMITED` (30/min per admin).

### `GET /api/matches/:id/summary?innings=<n>` [REC] (G2)
`200 { "innings": 36, "summary": { "text": "...", "highlights": ["...","...","..."], "source": "llm" } }` · public. Without `innings` it is the latest innings that has a summary. Errors: 400 `VALIDATION_ERROR` (bad `innings`) · 404 `MATCH_NOT_FOUND` · 404 `SUMMARY_NOT_READY` (the innings has no summary yet). Built.

### `GET /api/status` [REC] (monitoring, public, no secrets)
```json
{ "status": "ok", "server_time": "2026-12-23T10:16:00.000Z", "db_time": "2026-12-23T10:16:00.002Z", "uptime_s": 86400, "db": true,
  "ws_clients": 53,
  "simulator": { "demo": { "running": true, "driving": true, "finished": false, "last_ball_age_ms": 1200 } },
  "version": "a1b2c3d" }
```
`status` is `ok`, or `degraded` when the database does not answer within 2 s (the response is still `200`). `server_time` and `db_time` let a client estimate clock offsets for latency measurements: `db_time` is the database clock that stamps every ball, and is `null` when the database does not answer. `version` is the first 7 characters of `RENDER_GIT_COMMIT` when set, otherwise `dev`. An `llm` block is added with the AI feature. `/api/health` remains a bare liveness check with no database call.

### `GET /api/ready` [REC] (monitoring, public)
`200 { "ready": true, "db": true, "last_ball_age_ms": 1200 }`, or `503` with `"ready": false` when the database does not answer or the demo has had no ball for 15 seconds. For an uptime monitor, which only looks at the status code. Not for Render's health check: a restart does not repair a database.

### `GET /api/push/key` [REC] (B1, public)
`200 { "key": "BGsc..." }`: the public key (VAPID) a browser needs to subscribe.

### `POST /api/push/subscribe` [REC] (B1, Bearer)
`{ "match_id": "demo", "subscription": { "endpoint": "...", "keys": { "p256dh": "...", "auth": "..." } } }` → `201 { "match_id": "demo", "until": "2026-12-25T12:39:00.000Z" }`

The browser gets one notification for each wicket of that match until `until`, one hour later. There is one match per browser: asking again replaces the match and starts a new hour. To stop, the browser drops its own subscription. The push service then refuses an alert with 404 or 410, and the server deletes the row.

`endpoint` must be a push service of a real browser (`fcm.googleapis.com`, `updates.push.services.mozilla.com`, `*.push.apple.com`, `*.notify.windows.com`), because the server calls that address itself.

Errors: 400 `VALIDATION_ERROR` · 401 `UNAUTHENTICATED` · 404 `MATCH_NOT_FOUND` · 429 `RATE_LIMITED`.

---

## 5. WebSocket protocol (C6)

### 5.1 Connect
```
wss://<api-host>/ws?matchId=demo&since=4800
```
| Param | Rule |
|---|---|
| `matchId` | Required, must exist. Otherwise an `error` message, then close **4404**. |
| `since` | Optional, default `0`, whole number ≥ 0. Anything else (including an empty `since=`) → `error` `BAD_SINCE`, then close **4400**. |
| auth | None required (read-only stream) [ASM]. Clients never publish over WS. |

### 5.2 Server → client messages

Every message is one JSON text frame with a `type`.

| `type` | When | Payload |
|---|---|---|
| **`ball`** [PDF] | Replay and live, **strictly increasing `seq`** | Same object as REST balls (see C5) incl. `score` |
| `replay_complete` | After replay + buffer flush. `last_seq` is the last ball sent. It is lower than the `since` asked for only when the match itself is behind it (a database was put back): forget what you have and connect again with `since=0` | `{ "type": "replay_complete", "match_id": "demo", "last_seq": 4823 }` |
| `commentary` | When ready (never delays a ball) [PDF] | `{ "type": "commentary", "match_id": "demo", "seq": 4821, "text": "...", "source": "llm" }` |
| `innings_start` | New innings begins | `{ "type": "innings_start", "match_id", "innings": 38, "batting_team", "bowling_team", "target": 168 }` |
| `leaderboard` | After an over is scored [PDF] | `{ "type": "leaderboard", "match_id", "innings": 37, "over": 16, "actual_runs": 9, "leaderboard": [top 20] }` |
| `chat` | Accepted message [PDF] | `{ "type": "chat", "match_id", "message": { …as REST… } }` |
| `innings_summary` | G2, after innings end | `{ "type": "innings_summary", "match_id", "innings": 37, "summary": { "text", "highlights": [3], "source" } }` |
| `error` | Bad connect params | `{ "type": "error", "code": "UNKNOWN_MATCH", "message": "..." }` |

Clients **must ignore unknown types** (forward compatibility).

### 5.3 Ordering and replay guarantees [PDF]
1. On connect, the socket subscribes **in buffering mode**.
2. Server sends every stored ball with `seq > since`, ascending.
3. Server flushes the buffer, **skipping `seq ≤ last sent`**.
4. Server sends `replay_complete`, then live messages.

Guarantee: for each socket, `ball` messages are **gap-free (within retention), duplicate-free, in seq order, and all replayed balls arrive before any newer live ball.** Non-ball messages may interleave, but they never change ball order.

Implementation: `api/src/modules/realtime/replay.ts` (the algorithm, independent of the socket library and unit-tested with 500 random interleavings) and `ws-server.ts` (sockets, caps, heartbeat). The replay is read in pages of 500 until a page comes back empty, so balls committed during a long replay are still picked up. If a fan's buffer overflows (5,000 live messages during one replay) the connection is dropped and the client reconnects.

### 5.4 Heartbeat, limits and close codes

| Item | Value |
|---|---|
| Ping | Server WS-protocol ping every 25 s. No pong within 10 s → close 4408, then terminate after 1 s. Browsers answer pings automatically. |
| Backpressure | `bufferedAmount > 1 MB` → terminate (client reconnects and replays) |
| Per-IP sockets | 200 (the grader harness opens 50 from one IP) |
| Global sockets | 5,000 (MVP) |
| Close 1001 | Server shutting down (deploy). Reconnect. |
| Close 4400 | Bad params |
| Close 4404 | Unknown match |
| Close 4408 | Heartbeat timeout |
| Close 4429 | Too many connections from this IP |

### 5.5 Client reconnect contract [PDF]
Keep `lastSeq` → reconnect with `since=lastSeq` → backoff 0.5 s, 1 s, 2 s, then 5 s max, ±20% jitter, reset after 30 s stable → drop `seq ≤ lastSeq` → if `seq > lastSeq + 1`, backfill via REST → when the browser reports offline, drop the socket without waiting for a close event → once live again, read the chat history, because only balls are replayed.

---

## 6. Rate limits

| Scope | Limit | Store | Response |
|---|---|---|---|
| Chat send | **5 per rolling 10 s per user** [PDF] (only attempts that pass the limiter are counted, so `Retry-After` is exact) | in-memory sliding window (Redis with G1) | 429 + `Retry-After` |
| Login | 30/min per IP **and** 10/min per IP+email | express-rate-limit | 429 |
| Signup | 30/min per IP | express-rate-limit | 429 |
| Ask | 10/min per user, 5/min per IP when anonymous | express-rate-limit | 429 |
| Predictions | 30/min per user | express-rate-limit | 429 |
| Simulate | 30/min per admin | express-rate-limit | 429 |
| Wicket alerts | 10/min per user | express-rate-limit | 429 |
| Account deletion | Shares the 30/min per IP of the login | express-rate-limit | 429 |
| Global safety net | 3,000/min per IP over all endpoints but `/api/health`: about 125 open landing pages behind one address. Off, with a warning in the log, when a proxy is seen and `TRUST_PROXY` is 0, because all visitors would share it | express-rate-limit | 429 |

IP limits are deliberately generous because **the grader's harness shares one IP**. Abuse protection comes from per-user limits.

---

## 7. Versioning strategy

- The contract paths have **no version segment** and are frozen [PDF]. We treat `/api/*` as **v1**.
- Changes are **additive only** (new fields, new endpoints, new WS `type`s). Clients ignore unknown fields and types.
- A future breaking change ships as `/api/v2/*` and `/ws?v=2`, runs side by side with v1, and v1 gets ≥ 3 months of deprecation notice (`Deprecation` and `Sunset` headers).

---

## 8. Quick manual checks (curl)

```bash
API=https://<api-host>
curl -s $API/api/health
curl -s -X POST $API/api/auth/login -H 'content-type: application/json' \
  -d '{"email":"fan@krikbuzz.live","password":"<from README>"}'
curl -s "$API/api/matches/demo/balls?since=0" | head -c 400
npx wscat -c "wss://<api-host>/ws?matchId=demo&since=0"
```
