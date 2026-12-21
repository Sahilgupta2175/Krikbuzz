# 11 · Hackathon Strategy

Tags: **[PDF]** · **[REC]**. Score = **50% project** (100 + 30 bonus) + **50% 20-minute AI walkthrough of the code** [PDF]. Every team builds the same brief, so we win on **correctness you can see, AI you can trust, and a codebase you can explain in one hop**.

---

## 1. Unique Selling Proposition

> **"Every ball. Every fact. Proven."**
> Krikbuzz Live is the cricket match centre that **proves** it's realtime (latency shown, replay guaranteed) and **proves** its AI is honest (every answer shows the facts it used, and invented numbers are blocked in code).

Three proof pillars that map directly to the top-weighted rubric rows:

| Pillar | What judges see | Rubric row |
|---|---|---|
| **Provable realtime** | Live latency badge (e.g., "Live · 84 ms"), "Caught up 12 balls" toast, committed 50-client load report with 0 gaps / 0 dups | Realtime **20** + Live feed **12** |
| **Provably grounded AI** | Fact chips under every answer, exact refusal sentence, `number-guard.ts` rejecting fabricated numbers, commentary built from one ball's fields | AI **18** |
| **Fair by construction** | Postgres unique constraint + row-lock linearisation for predictions. Shown live with a double-tap test. | Predictions **15** |

---

## 2. Innovation and differentiation

| Typical submission | Krikbuzz Live |
|---|---|
| Replays from DB, hopes no race | Subscribe→buffer→replay→flush with seq dedupe, plus a client-side gap detector that self-heals |
| "We told the LLM not to make things up" | Facts computed in code. The LLM only phrases them. A **number guard** verifies the output. Deterministic fallback. |
| LLM every ball until the quota dies | **Budgeted LLM gateway**: two providers, circuit breaker, viewer-aware commentary, templates. Survives to Jan 31 on free keys. |
| App-level "already predicted?" check | DB unique constraint + `FOR SHARE` lock that serialises against the first ball's transaction |
| Generic UI | "Floodlights" design system, AA-verified palette, `aria-live` score with verbosity setting, offline scorecard |
| Demo match that drifts or resets seq | Seq never resets. Monotonic innings across loops. Resumes after restart from `sim_state`. |

**Real-world angle:** the simulator is just one *ball producer*. Swap in a **club scorer app** and every unbroadcast school/club/corporate match in India gets a live centre, predictions and honest AI answers. The rest of the stack stays the same.

---

## 3. Alignment with judging criteria

| Area (pts) | What they check [PDF] | Our evidence | Where to point in the walkthrough |
|---|---|---|---|
| Realtime (20) | 50 clients, ≤ 1 s, reconnect replay | Load report, chaos mode, I1/I2 tests | `realtime/ws-server.ts`, `realtime/replay.ts`, `web/src/lib/live-client.ts` |
| AI (18) | Grounded commentary and answers, guardrails | Golden set, guard tests, fact chips, refusals | `ai/facts.ts`, `ai/number-guard.ts`, `ai/ask.ts`, `ai/commentary.ts` |
| Predictions (15) | Locking, scoring, no doubles | I3/I4 race tests, unique constraint | `predictions/predictions.service.ts`, `migrations/001_init.sql`, `buckets.ts` |
| Engineering (15) | Contract tests, unit tests, docs, commits, UX | 11-endpoint contract suite (local + live), ~80 unit tests, this docs set, daily commits, polished UI | `api/test/contract/`, `docs/`, git log |
| Live feed and data model (12) | Sequenced balls, replay, correct scorecard | DB check constraints, scoreboard unit tests (wide, no-ball, 6th ball) | `matches/scoreboard.ts`, `balls.service.ts` |
| Auth and roles (10) | Secure auth, server roles | bcrypt 12, HS256 pinned, 401/403 tests, mass-assignment test | `auth/auth.middleware.ts` |
| Fan chat (10) | Realtime, rate limit, AI moderation | 429/422 live, limiter unit tests | `chat/rate-limiter.ts`, `chat/moderation.ts` |
| Bonus (+30) | Any bonus feature, working live | **Offline PWA scorecard** (+ voice ask as insurance) | `web/vite.config.ts`, `lib/offline-snapshot.ts` |

---

## 4. Features that impress judges (and cost little)

| Feature | Cost | Why it impresses |
|---|---|---|
| Latency badge in the header | 30 min | Realtime claim becomes visible |
| "Caught up N balls" toast | 20 min | Makes the replay guarantee tangible |
| Fact chips on Ask answers | 45 min | Grounding becomes visible |
| `/api/status` JSON | 45 min | Ops maturity. Graders can check simulator health. |
| Committed load-test report | 15 min (after script) | Evidence over claims |
| Lock countdown copy: "Locks at the first ball of over 18" | 15 min | Clarity of rules |
| "+10" toast and animated leaderboard reorder | 1 h | Delight |
| AA-verified palette table in docs | done | Shows design rigour |

---

## 5. Prioritisation within the time box
See [10 §4](10-roadmap-execution-plan.md#4-feature-prioritisation-moscow). Summary: **all mandatory items live by Fri night → offline PWA Sat → polish + evidence → optional G1/voice only if green.**

---

## 6. Demo flow and presentation strategy (3–4 minutes)

| # | Time | Show | Say (one line) |
|---|---|---|---|
| 1 | 0:00 | Phone-size browser, home → LIVE demo card | "This match never stops: a ball every 2–3 seconds since Dec 22." |
| 2 | 0:20 | Match centre: score, this over, feed, commentary arriving after each ball | "The ball is pushed first. AI commentary follows as a separate message, so it can never slow the score." |
| 3 | 0:45 | Toggle DevTools offline for 10 s → reconnect | "On reconnect we send our last seq. The server replays every missed ball in order before live ones. *Caught up 4 balls.*" |
| 4 | 1:15 | Predict tab → pick 6–10 → try again → 409 copy → wait for over end → "+10" → Board | "One prediction per over, enforced by Postgres. It locks at the first ball, even under a race." |
| 5 | 1:55 | Chat: send message, send 6 fast → cooldown, abusive → blocked | "5 per 10 seconds, then 429. AI moderation returns 422, with a word-list fallback if the LLM is down." |
| 6 | 2:25 | Ask: "run rate?" → fact chips. "Who will win?" → refusal. Optionally voice. | "Facts are computed in code. The LLM only phrases them, and a number guard rejects any number that isn't in the facts." |
| 7 | 2:55 | Admin: step 6 balls on another match. Fan token → 403 (curl). | "Roles are enforced on the server." |
| 8 | 3:15 | Go offline → reload → offline scorecard | "Bonus: an offline PWA scorecard." |
| 9 | 3:30 | Load report + `/api/status` | "50 clients, max latency X ms, zero gaps." |

**Backup plan:** a 90-second screen recording of the same flow, recorded Sat night, in case live demos are flaky.

---

## 7. Walkthrough prep (50% of score) [PDF]

### W1 · How a reconnecting fan gets missed balls (1-minute answer)
"The client stores the last `seq` it rendered. On reconnect it opens `/ws?matchId=demo&since=<lastSeq>`. The server **subscribes the socket to the live hub first, in buffering mode**, then queries `balls WHERE seq > since ORDER BY seq` and sends them. Then it **flushes the buffer, skipping any seq it already sent**, and switches to live. Subscribing first closes the gap where a ball lands between the query and the subscription. Skipping by seq removes duplicates. Balls are published only after commit, so the buffer never holds anything the DB doesn't. On the client we also drop `seq ≤ lastSeq` and backfill over REST if we ever see a gap." → open `realtime/ws-server.ts` (≈ 40 lines) and test `integration/replay-race.test.ts`.

### W2 · How we stop the AI inventing stats
"Three layers. **One: facts are computed in code.** `facts.ts` folds the stored balls into run rate, top scorer, wickets, last over and so on. **Two: the LLM only sees those facts** plus the question, with an instruction to answer from them or reply with the exact refusal sentence. **Three: `number-guard.ts` extracts every number from the output** and checks each one exists in the facts. If any doesn't, we discard the LLM text and return a deterministic answer or the refusal. Commentary is the same pattern with one ball's fields. If the LLM is slow or fails, a template line is used." → open `ai/number-guard.ts` + its tests.

### W3 · What breaks first at 100,000 fans
"First, the single Node process holding every socket: memory, a single event loop, and the send loop. So: N hub instances behind a load balancer, fan-in via **Redis pub/sub** (G1). The leader runs the simulator via a Postgres advisory lock. Second, **reconnect storms** after a deploy, all replaying from the DB, so jittered backoff plus an in-memory ring buffer of recent balls. Third, broadcast CPU, so serialize once and batch chat/commentary frames. Fourth, LLM calls: commentary is per ball (fixed cost), while Ask moves to a queue with per-question caching per seq. The DB write rate is tiny, so it isn't the first problem. Reads move to cache/replicas." → [02 §7.3](02-system-architecture.md#73-what-breaks-first-at-100000-fans-w3-answer-pdf).

### W4 · Where AI tools helped and where we checked them
Keep the **README AI usage log** current (date, tool, task, what was accepted, what was changed, how it was verified). Examples to cite:
- Docs and plan drafted with Claude. **Verified** free-tier facts against provider docs, and caught that Neon free can't sustain 24×7 writes and Upstash free can't sustain 24×7 pub/sub.
- Scoreboard tests suggested by AI. **Checked** each expected value by hand (wides, no-balls, 6th ball).
- An AI-suggested replay implementation queried before subscribing (a race). **Rejected** and replaced with subscribe-first.

---

## 8. Likely judge questions and answers

| # | Question | Answer (short) |
|---|---|---|
| 1 | Why Postgres over Mongo? | Uniqueness and locking are the core of predictions and seq. Postgres gives `UNIQUE`, `FOR SHARE` and transactional counters natively. |
| 2 | How is seq guaranteed strictly increasing and gap-free? | `UPDATE matches SET last_seq=last_seq+1 RETURNING` in the same txn as the insert. The row lock serialises. Rollback reverts. |
| 3 | What if two instances run the simulator? | Only the holder of `pg_try_advisory_lock` runs it. The lock frees when the session dies. |
| 4 | Why not socket.io? | The contract is raw WS with JSON frames. socket.io adds its own protocol. |
| 5 | Why does `innings` keep increasing in the demo? | The prediction key is `(innings, over)`. Resetting innings each loop would collide with old predictions. The UI shows "Match #N, innings 1/2". |
| 6 | How do you measure "within 1 s"? | Receive time vs server `created_at` with clock-offset correction, plus cross-client spread. Report committed. |
| 7 | What if the LLM is down? | Templates for commentary, word list for moderation, deterministic answers or refusals for Ask. The feed is never affected. |
| 8 | How do you stay inside free LLM quotas? | A budget gate (~10 commentary calls/min, only with viewers). Moderation/Ask take priority. Circuit breaker. Second provider. |
| 9 | Prompt injection in Ask? | User text is data. The output must pass the number guard. Length caps. Plain-text rendering. |
| 10 | Why is the admin password public? | The brief requires test logins. The admin can only start/stop/step sims, is rate-limited, and can't stop the demo. |
| 11 | Where's the race in predictions and how is it closed? | A prediction vs the first ball of the over. Both touch the match row (`FOR SHARE` vs `UPDATE`), so Postgres orders them. |
| 12 | What happens on deploy? | Clients get close 1001, reconnect with `since`, and replay. The simulator resumes from `sim_state`. Seq continues. |
| 13 | How is storage bounded? | Retention keeps the last 4 demo innings of balls and 48 h of chat. Documented replay semantics. |
| 14 | Accessibility? | AA palette (verified ratios), `aria-live` score with verbosity setting, keyboard tabs/radio groups, axe tests. |
| 15 | Is the leaderboard cheat-proof? | Scoring is server-side from stored balls. Predictions are immutable once made. Unique per over. |
| 16 | How would you add real matches? | Replace the simulator with a scorer input API (admin/scorer role) or a licensed feed adapter. Same `recordBall()`. |
| 17 | Why not Next.js? | No SSR/SEO need, and serverless can't hold sockets. A Vite SPA is simpler and faster to ship. |
| 18 | What did you test the most? | Pure scoring/bucket/limiter/guard logic, plus integration races for replay and predictions. |
| 19 | Business model? | Free-to-play. B2B white-label for leagues/media, sponsor-branded prediction leagues (points only), premium analytics. |
| 20 | Biggest trade-off you made? | Single instance for MVP (simpler, meets 50 clients easily), with G1 documented and optionally built. |

---

## 9. Submission text (≤ 600 chars) [PDF]

Adapt to what is actually built on Sunday. Current draft = **512 characters**:

> Krikbuzz Live is a mobile-first live cricket centre: ball-by-ball scores over WebSockets with seq-based replay (50 clients, every ball under 1 s), over predictions locked by Postgres with a live leaderboard, rate-limited fan chat with AI moderation, and AI commentary and Q&A where facts are computed in code and a number guard blocks invented stats. Offline PWA scorecard. Built with React, Node/Express + ws, Postgres and Groq/Gemini. Next: Redis pub/sub across hub instances and a scorer app for club cricket.

If G1 ships, change "Next: Redis pub/sub across hub instances" to "Hub runs on 2 instances via Redis pub/sub. Next: push wicket alerts".

---

## 10. Future scalability and business potential

| Dimension | Path |
|---|---|
| Product | Scorer app for grassroots matches. Private leagues. Season leaderboards. Hindi and regional languages. Push alerts. |
| Tech | G1 multi-instance hub → regional edges. Ring-buffer replay. BullMQ AI workers. Read replicas. CDN-cached scorecards. |
| Market | India has a huge base of amateur cricket (clubs, schools, corporate leagues, tennis-ball tournaments) with almost no live coverage. Organisers want engagement and sponsors want audiences. |
| Revenue (points-only, no real money) | Organiser subscriptions (₹/tournament), white-label widget for media sites, sponsor-branded prediction leagues, premium stats for coaches |
| Moat | Trustworthy AI layer (grounded Q&A over live data) + realtime reliability + community features in one product |
