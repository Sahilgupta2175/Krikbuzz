# 00 · Requirements Analysis

> **Source:** `India AI Open Round 2 plan Krikbuzz Live.pdf` (6 pages, Dec 21 2026). The PDF is a **plan that summarises the official India AI Open brief**. It is not the brief itself. Where it says nothing, this doc marks an assumption and lists what to confirm on the official brief page.

**Legend used in every doc**

| Tag | Meaning |
|---|---|
| **[PDF]** | Stated in the PDF. Not negotiable. |
| **[REC]** | Our recommendation, a design decision with reasoning. |
| **[ASM]** | Our assumption, made where the PDF is silent. Confirm before Day 2 if possible. |

---

## 1. Context snapshot

| Item | Value | Tag |
|---|---|---|
| Event | India AI Open, Round 2 | [PDF] |
| Track | Full Stack Developer · Build level | [PDF] |
| Product name | **Krikbuzz Live** | [PDF] |
| Hard deadline | **Sun Dec 27 2026, 23:59 IST**. No late work. Links lock once submitted. | [PDF] |
| Scoring split | **50% project** (100 pts + 30 bonus) + **50% 20-minute AI walkthrough of the code** | [PDF] |
| Live link uptime | Must work in incognito and **stay up until Jan 31** (2027) | [PDF] |
| Repo rule | Public, created after Dec 21 00:00, **commits across the 5 days** | [PDF] |
| Team | One developer (Sahil), MERN background | [ASM] |
| Time left at analysis | Mon Dec 21 ~22:00 IST → Sun Dec 27. About **6 working days** | [ASM] |

---

## 2. Problem statement (our words)

Cricket fans follow live matches on their phones in short bursts: on a commute, at work, in a queue. Fans expect three things from a live match centre:

1. **Freshness.** The score updates within a second, and nothing is missed after a network drop.
2. **Participation.** Fans want to play along (predictions, leaderboard) and talk (chat) during the match, not just watch numbers.
3. **Understanding.** Fans want quick answers like "what's the run rate?" or "who's top scorer?" without digging through a scorecard, and they need those answers to be **true**.

Most AI features in sports apps fail on point 3 because LLMs invent statistics. The brief asks us to show that realtime delivery can be **provably correct** and AI can be **provably grounded**.

---

## 3. Requirements catalogue

### 3.1 API contract (their tests call these exactly) [PDF p1]

| ID | Endpoint | Contract | Auth |
|---|---|---|---|
| C1 | `GET /api/health` | → `{ "status": "ok" }` | none |
| C2 | `POST /api/auth/signup` `{email,password,name}` | → `{ "token": "...", "user": {...} }` | none |
| C3 | `POST /api/auth/login` `{email,password}` | → `{ "token": "...", "user": {...} }` | none |
| C4 | `GET /api/matches` | list matches | [ASM] public |
| C5 | `GET /api/matches/:id/balls?since=<seq>` | → `{ "balls": [...] }`, every ball after `seq` | [ASM] public |
| C6 | WebSocket `/ws?matchId=<id>&since=<seq>` | every ball is JSON with `"type":"ball"` and increasing integer `"seq"` | [ASM] public |
| C7 | `POST /api/matches/:id/predictions` `{innings, over, bucket}` | bucket ∈ `0-5`, `6-10`, `11+` | Bearer |
| C8 | `GET /api/matches/:id/leaderboard` | leaderboard | [ASM] public |
| C9 | `POST /api/matches/:id/chat` `{text}` | chat message | Bearer |
| C10 | `POST /api/matches/:id/ask` `{question}` | → `{ "answer": "..." }` | [ASM] optional |
| C11 | `POST /api/matches/:id/simulate` | **admin only** | Bearer + admin |

Auth is **Bearer token** [PDF].

### 3.2 Simulator [PDF p1, p4]

| ID | Requirement |
|---|---|
| SIM1 | Always-live demo match with id **`demo`**. **At least one ball every 3 seconds**, looping forever. The design note says every 2–3 s. |
| SIM2 | Each ball: insert the row with the next `seq`, **then** publish to the hub. |
| SIM3 | When the match ends, start a fresh innings or match. It never stops. |
| SIM4 | `POST /api/matches/:id/simulate` (admin) **starts or steps** a simulation for other matches. |

### 3.3 Mandatory features [PDF p1–2]

| ID | Feature | Hard requirements |
|---|---|---|
| **M1** | Auth & roles | Sign up, log in. Roles `fan` and `admin` **enforced on the server**. bcrypt, JWT with user id and role, middleware returns **403 for fans** on admin routes. Seed one fan and one admin and list them in README. |
| **M2** | Live feed | Every delivery stored with a sequence number. Scoreboard shows runs, wickets, overs (**legal balls only**) and run rate, **correct to the ball**. Unit tests cover wides, no-balls and the 6th legal ball. |
| **M3** | Realtime | WebSocket fan-out to every fan **within 1 s**. A reconnecting client sends its last `seq` and gets **every missed ball, in order, before live ones**. Uses the subscribe→buffer→replay→flush algorithm. |
| **M4** | Predictions | Before each over, fans pick the runs bucket for the next over. **Locked when the over starts**, **one per fan per over**, scored after the over (**10** for the right bucket, **3** for the adjacent one). Live leaderboard pushed over the WebSocket. |
| **M5** | Fan chat | Realtime per match. **Rate limit 5 messages / 10 s** per user (else **429**). **AI moderation** blocks abuse with **HTTP 422**, with a word-list fallback if the LLM fails. |
| **M6** | AI | **One line of commentary per ball**, built from that ball's data only, **never blocking the live feed** (sent as a separate message, template fallback). **Ask the match** answers from stored data, **never invents a number**, and **refuses** what the data can't answer. |
| **M7** | Product quality | Responsive **mobile-first** UI. Loading, empty and error states. **Keyboard and screen-reader basics** (focus states, labelled buttons, `aria-live` on score). |

### 3.4 Good-to-have and bonus [PDF p2]

| ID | Item | Value |
|---|---|---|
| G1 | WebSocket hub across **2 instances** with **Redis pub/sub** | Engineering / scale story |
| G2 | **AI innings summary** with 3 highlights | AI score |
| B1 | Wicket **push notifications** | +30 bonus (any one bonus) |
| B2 | **Offline PWA scorecard** (smallest bonus, per PDF) | +30 bonus |
| B3 | **Voice "Ask the match"** | +30 bonus |

### 3.5 Submission checklist [PDF p2–3, p6]

| ID | Requirement |
|---|---|
| SUB1 | Repo is **public**, created after **Dec 21 00:00**, with **commits across the 5 days** |
| SUB2 | **No secrets** in the repo or its history |
| SUB3 | Live link works in an **incognito** window and stays up **until Jan 31** |
| SUB4 | `README.md`: setup, `.env.example`, **test logins**, **feature status**, **AI usage log** |
| SUB5 | `ARCHITECTURE.md`: diagram, data model, trade-offs |
| SUB6 | Required endpoints and names kept **exactly** |
| SUB7 | 3-line submission text, **≤ 600 characters**, matching what was actually built |
| SUB8 | Mandatory items **count only if they work on the live link** |

### 3.6 Walkthrough (50% of total score) [PDF p6]

| ID | Question we will be asked |
|---|---|
| W1 | How does a reconnecting fan get missed balls? |
| W2 | How do you stop the AI from inventing stats? |
| W3 | What breaks first at 100,000 fans? |
| W4 | Where did AI tools help, and where did you check their output? ("AI judgment" is scored) |

### 3.7 Scoring rubric [PDF p2]

| Area | What they check | Pts | Our priority |
|---|---|---|---|
| Realtime | 50 clients on live link, every ball ≤ 1 s, reconnect replay | **20** | P0 |
| AI features | Grounded commentary and answers, guardrails | **18** | P0 |
| Predictions & leaderboard | Locking, scoring, no double predictions | **15** | P0 |
| Engineering | Contract tests, unit tests, docs, commits, UX | **15** | P0 (continuous) |
| Live feed & data model | Sequenced balls, replay, correct scorecard | **12** | P0 |
| Auth & roles | Secure auth, roles on server | **10** | P0 |
| Fan chat | Realtime, rate limit, AI moderation | **10** | P0 |
| Bonus | Any bonus feature, working live | **+30** | P1 (B2 first) |

Every mandatory row is P0. Bonus gives +30 for one working feature, so it is worth roughly two mandatory areas. B2 (offline PWA) is cheap and must be planned in, not left as optional.

---

## 4. Non-functional requirements (extracted and derived)

| ID | NFR | Target | Source |
|---|---|---|---|
| NFR1 | Ball delivery latency (DB commit → client receive) | **≤ 1 s** p100 for 50 clients. Our internal target is p95 ≤ 250 ms. | [PDF] + [REC] |
| NFR2 | Ball cadence | One ball every **2.0–2.8 s** (hard ceiling 3 s) | [PDF] + [REC] |
| NFR3 | Availability | 24×7 until Jan 31. **No sleeping hosts.** | [PDF] |
| NFR4 | Ordering | Strictly increasing, gap-free `seq` per match | [PDF] |
| NFR5 | Durability | A ball is broadcast only **after** it is committed | [PDF] (insert then publish) |
| NFR6 | AI isolation | LLM latency or failure never delays balls, chat or answers beyond timeouts | [PDF] |
| NFR7 | Security | Passwords bcrypt-hashed. Server-side RBAC. Secrets never in repo. LLM keys server-side only. | [PDF] |
| NFR8 | Accessibility | WCAG 2.2 AA basics: contrast, focus, labels, `aria-live` | [PDF] + [REC] |
| NFR9 | Responsiveness | Mobile-first from 360 px, plus tablet and desktop layouts | [PDF] |
| NFR10 | Cost | ≈ $0–10 total until Jan 31 | [ASM] |
| NFR11 | Storage growth | Bounded. The demo writes about 35k balls per day. | [REC] (derived) |
| NFR12 | LLM quota | Must survive free-tier limits 24×7 for 6 weeks | [REC] (derived) |

---

## 5. Ambiguities and assumptions

These are the gaps between the PDF and what a test harness might check. **Action: open the official brief page and confirm rows 1–8 before Day 2.** Each assumption is isolated in one place in code so a change is a one-line fix.

| # | Question | Our assumption | If wrong… | De-risk |
|---|---|---|---|---|
| 1 | Signup status code: 200 or 201? | **201** signup, **200** login | Contract test fails | One constant. Check the brief. |
| 2 | `user` object shape | `{id, email, name, role, created_at}` (never the password hash) | Minor | Superset is safe |
| 3 | JSON field casing | **snake_case**, matching the PDF's data model (`ball_in_over`, `runs_bat`) | Field-name tests fail | One serializer per entity |
| 4 | `GET /api/matches` shape | `{ "matches": [...] }`, the same wrapping style as `{ "balls": [...] }` | Shape test fails | One serializer |
| 5 | `over` index base | **0-based**, consistent with overs shown as `O.B` (first over = `0.1…0.6`) | Prediction tests target wrong over | Documented in API doc. One constant. |
| 6 | Which endpoints need auth | Public: health, matches, balls, WS, leaderboard. Bearer: predictions, chat, simulate. **Ask: optional auth** (anonymous allowed, IP rate-limited). | 401 on a test that sends no token | Be permissive on reads |
| 7 | Leaderboard shape | `{ "match_id", "leaderboard": [{rank,user_id,name,points,…}] }` | Shape test fails | One serializer |
| 8 | Simulate body | `{ "action": "start"\|"stop"\|"step", "balls"?: 1–12 }` | Admin test fails | Accept an empty body as `step` |
| 9 | `since` missing on WS/REST | Treat as `0` (all **retained** balls) | — | — |
| 10 | Demo loop numbering | **`innings` keeps increasing across loops** (innings 1–2 = match #1, 3–4 = match #2…). The UI shows "Match #N · Innings 1/2". | Prediction uniqueness breaks if innings reset | See [13-cricket-domain-simulator.md](13-cricket-domain-simulator.md) |
| 11 | How "within 1 s" is measured | Client receive time vs server `created_at`, and spread across the 50 clients | — | Our load script measures both |
| 12 | Duplicate prediction code | **409** `PREDICTION_EXISTS`. A locked over gets **409** `OVER_LOCKED`. | Test expects 400 | PDF allows 409 or 400 |
| 13 | Live link | The **frontend** URL, which talks to the API host. The API host also serves the contract. | — | Put both URLs in README |

---

## 6. Key challenges, dependencies and limitations

| # | Challenge | Why it is hard | Our answer (doc) |
|---|---|---|---|
| 1 | **Hosting that never sleeps** for 6 weeks | Render free sleeps after 15 min. Koyeb free scales to zero after 1 h. Railway's free plan sleeps. | Paid Railway Hobby (~$5/mo) or a free always-on VM ([04](04-tech-stack.md), [14](14-deployment-operations.md)) |
| 2 | **DB that tolerates 24×7 writes** | Neon free: 100 CU-hours/month, but 24×7 at 0.25 CU needs ~186 | Supabase free (no scale-to-zero, 500 MB) with retention ([05](05-database-design.md)) |
| 3 | **LLM free-tier quotas** | Commentary at ~24 balls/min alone approaches typical 15–30 RPM free limits. Model availability changes (Groq deprecations). | Budgeted LLM gateway, template fallback, models set in env ([12](12-ai-design-guardrails.md)) |
| 4 | **Replay race** | A ball can land between the replay query and the live subscription | Subscribe → buffer → replay → flush with seq dedupe ([02](02-system-architecture.md)) |
| 5 | **Prediction lock race** | A prediction and the first ball of the over arrive at the same moment | Row lock on the match (`FOR SHARE` vs `UPDATE`) ([05](05-database-design.md)) |
| 6 | **Unbounded growth** | The demo loops forever, so ~1.2 M balls by Jan 31 | Keep the last 4 demo innings of balls. Replay is "all stored balls". |
| 7 | **Grader harness from one IP** | 50 sockets and bursts of signups from one IP | Per-IP limits ≥ 200 sockets. Auth limits tuned (see [07](07-security-privacy.md)). |
| 8 | **Public admin test login** | README must publish admin credentials | Admin can only start, stop or step sims. Cannot stop `demo`. Rate-limited. Nothing destructive. |
| 9 | **Solo, 6 days** | 7 mandatory features + tests + docs + bonus | Vertical slices, daily deploys, explicit cut list ([10](10-roadmap-execution-plan.md)) |

**External dependencies:** Vercel (web), Railway (API), Supabase (Postgres), Groq + Google Gemini (LLM), GitHub (repo + Actions), UptimeRobot (monitoring). Optional: Redis (G1).

---

## 7. Opportunities to stand out

The brief is fixed, so every team builds the same features. Differentiation comes from **visible proof** and **craft**. Details are in [11-hackathon-strategy.md](11-hackathon-strategy.md).

1. **"Proof, not promises" realtime.** An in-app latency badge (ms per ball) and a "caught up N balls" toast on reconnect. The 50-client load test report is committed to the repo.
2. **Receipts for every AI answer.** "Ask the match" shows the exact facts it used as chips. A **number guard** rejects any LLM output containing a number that isn't in the facts.
3. **Database-enforced fairness.** Uniqueness and locking live in Postgres constraints and row locks, not just app code. This is easy to show in the walkthrough.
4. **Self-healing client.** It detects seq gaps and backfills over REST. It deduplicates by seq.
5. **Real-world path.** The simulator is just one *ball producer*. A club scorer app is the next producer. This makes the product useful for grassroots cricket.

---

## 8. Traceability matrix

| Req | Design | API | Data | Test |
|---|---|---|---|---|
| C1–C11 | [02](02-system-architecture.md) §4 | [06](06-api-design.md) §4 | [05](05-database-design.md) | Contract suite ([09](09-testing-qa.md) §4) |
| SIM1–4 | [13](13-cricket-domain-simulator.md) §5 | [06](06-api-design.md) simulate | `matches.sim_state` | Cadence test, live monitor |
| M1 | [07](07-security-privacy.md) §2 | auth endpoints | `users` | Auth contract + RBAC tests |
| M2 | [13](13-cricket-domain-simulator.md) §2 | balls | `balls` | Scoreboard unit tests (wide, no-ball, 6th ball) |
| M3 | [02](02-system-architecture.md) §5.2 | WS protocol | `balls` PK | Replay-race integration test, 50-client script |
| M4 | [02](02-system-architecture.md) §5.3 | predictions, leaderboard | `predictions` unique | Lock race test, scoring unit tests |
| M5 | [12](12-ai-design-guardrails.md) §6 | chat | `chat_messages` | Rate limiter unit, 422/429 contract |
| M6 | [12](12-ai-design-guardrails.md) §3–5 | ask, WS commentary | `balls.commentary` | Number-guard unit, golden question set |
| M7 | [03](03-ui-ux-design.md) | — | — | Playwright + axe, manual a11y pass |
| G1 | [02](02-system-architecture.md) §7 | — | — | 2-instance smoke |
| G2 | [12](12-ai-design-guardrails.md) §7 | summary | `innings.summary` | Facts unit test |
| B2/B3/B1 | [03](03-ui-ux-design.md) §10, [12](12-ai-design-guardrails.md) §8 | push (B1) | `push_subscriptions` | Offline Playwright test |
| SUB1–8 | [14](14-deployment-operations.md), [11](11-hackathon-strategy.md) §8 | — | — | Pre-submission checklist ([09](09-testing-qa.md) §11) |
