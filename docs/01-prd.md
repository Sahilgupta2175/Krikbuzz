# 01 · Product Requirements Document: Krikbuzz Live

| | |
|---|---|
| Status | Draft v1, awaiting review |
| Owner | Sahil Gupta |
| Date | Dec 21 2026 |
| Related | [00 Requirements Analysis](00-requirements-analysis.md) · [02 Architecture](02-system-architecture.md) · [03 UI/UX](03-ui-ux-design.md) |

Tags: **[PDF]** from the brief · **[REC]** our recommendation · **[ASM]** assumption.

---

## 1. Product overview and vision

**Krikbuzz Live is a mobile-first live cricket match centre where every ball arrives in under a second, fans play and talk along, and the AI only says what the data proves.**

**Vision (beyond the hackathon) [REC]:** become the live layer for **every** cricket match, including club, school, corporate and gully leagues that have no broadcast. The hackathon simulator is the first *ball producer*. A volunteer scorer app is the second. The match centre, predictions, chat and grounded AI stay the same.

**Product principles [REC]**

1. **Never miss a ball.** Ordering and replay are guaranteed by design, not "usually".
2. **Every number is true.** The AI phrases facts and never makes them.
3. **One thumb.** Every primary action is reachable one-handed on a 360 px phone.
4. **Calm under load.** Slow AI, a flaky network or a burst of fans degrade features gracefully, never the score.

---

## 2. Problem statement

| Who | Pain today | Consequence |
|---|---|---|
| Fans on mobile | Score apps lag, freeze on network switches, or need manual refresh | Missed wickets. Distrust. App switching. |
| Engaged fans | Watching is passive. No low-stakes way to "play along" during an over. | Drop-off between big moments |
| Casual fans | Scorecards are dense. Quick questions need digging. | Friction. Confusion. |
| Everyone | AI chatbots invent stats confidently | Misinformation. AI features become untrustworthy. |
| Communities | Chat in sports apps turns toxic fast | Unsafe spaces. Moderation cost. |

---

## 3. Proposed solution

A single **match centre** with five live surfaces over one realtime channel:

```mermaid
flowchart LR
  S[Ball producer<br/>simulator today,<br/>scorer app later] --> DB[(Sequenced balls<br/>Postgres)]
  DB --> HUB[Realtime hub<br/>WebSocket]
  HUB --> F1[Live scoreboard<br/>and ball feed]
  HUB --> F2[Predictions and<br/>live leaderboard]
  HUB --> F3[Fan chat<br/>moderated]
  DB --> FACTS[Facts computed<br/>in code]
  FACTS --> F4[AI commentary]
  FACTS --> F5[Ask the match]
```

---

## 4. Target audience and personas [ASM]

| Persona | Snapshot | Goals | Frustrations | Key features |
|---|---|---|---|---|
| **Rohan, the commuter fan** (24, Bengaluru) | Checks score on the metro, signal drops in tunnels | Glance at the score, never miss a wicket | Stale scores after reconnect | Live feed, replay on reconnect, offline scorecard, latency badge |
| **Priya, the play-along fan** (29, Pune) | Watches with friends, loves bragging rights | Predict overs, climb the leaderboard | Unfair or unclear scoring | Predictions, live leaderboard, "+10" feedback |
| **Imran, the curious newcomer** (19, Lucknow) | New to cricket stats | Ask "what's the run rate?" in plain words | Jargon-heavy scorecards, wrong chatbot answers | Ask the match with fact chips, voice ask |
| **Meera, the screen-reader user** (34, Chennai) | Uses TalkBack daily | Follow score changes without sight | Silent live updates, unlabeled icons | `aria-live` score, labelled controls, keyboard paths |
| **Arjun, the organiser / admin** (40, Delhi) | Runs a local league | Start and step a match, keep chat clean | Manual moderation | Admin simulate panel, AI moderation |
| **The judge / evaluator** | Runs scripts and reads code | Verify contract, realtime, AI guardrails fast | Hidden or undocumented behaviour | Exact contract, `/api/status`, readable code, docs |

---

## 5. Core features

| # | Feature | Maps to | Priority |
|---|---|---|---|
| F1 | Sign up / log in / log out, fan and admin roles | M1, C2, C3 | P0 |
| F2 | Match list with live badge (the `demo` match is always live) | C4, SIM1 | P0 |
| F3 | Live scoreboard: runs/wkts, overs `O.B` (legal only), run rate, target and required rate | M2 | P0 |
| F4 | Ball-by-ball feed with per-ball AI commentary (arrives after the ball) | M2, M6 | P0 |
| F5 | Realtime over WebSocket with seq replay, auto-reconnect and gap self-heal | M3, C5, C6 | P0 |
| F6 | Over predictions: buckets 0–5 / 6–10 / 11+, lock at the first ball, scoring 10/3/0 | M4, C7 | P0 |
| F7 | Live leaderboard pushed after each over | M4, C8 | P0 |
| F8 | Fan chat: realtime, 5 msgs/10 s, AI moderation (422) with word-list fallback | M5, C9 | P0 |
| F9 | Ask the match: grounded answers, fact chips, refusals | M6, C10 | P0 |
| F10 | Demo simulator, looping forever, one ball every 2–2.8 s | SIM1–3 | P0 |
| F11 | Admin simulate: start/stop/step non-demo matches | C11, SIM4 | P0 |
| F12 | Responsive and accessible UI with loading/empty/error states | M7 | P0 |
| F13 | Offline PWA scorecard | B2 | **P1** (bonus) |
| F14 | AI innings summary with 3 highlights | G2 | P1 |
| F15 | Voice Ask the match (Web Speech API) | B3 | P2 (bonus insurance) |
| F16 | Redis pub/sub hub across 2 instances | G1 | P2 |
| F17 | Wicket push notifications | B1 | P3 (stretch) |
| F18 | Momentum chart (runs per over) | — | P3 |

---

## 6. Functional requirements

### FR-AUTH (M1)
- FR-AUTH-1 Sign up with email, password (min 8 chars) and name (1–40 chars). The role is always `fan`. **A role field in the body is ignored.** [REC]
- FR-AUTH-2 Log in returns `{token, user}`. The token is a JWT (HS256, 24 h) with `sub`, `role`, `name`. [PDF] + [REC]
- FR-AUTH-3 Admin routes return **401** with no or invalid token and **403** for fans. [PDF]
- FR-AUTH-4 Seed one fan and one admin. Their credentials go in README as test logins. [PDF]
- FR-AUTH-5 Duplicate email → 409. Bad credentials → 401 with a generic message. [REC]

### FR-FEED (M2)
- FR-FEED-1 Each delivery is stored with `seq`, unique and strictly increasing per match. [PDF]
- FR-FEED-2 Scoreboard: runs = Σ(runs_bat + extras), wickets = count, overs = legal balls ÷ 6 shown as `O.B`, run rate = runs ÷ (legal balls ÷ 6). [PDF]
- FR-FEED-3 Wides and no-balls are illegal: they add runs but do not advance the ball count. [PDF]
- FR-FEED-4 The second innings shows target and required run rate. [REC]

### FR-RT (M3)
- FR-RT-1 Every ball is pushed to every connected fan of that match in ≤ 1 s. [PDF]
- FR-RT-2 Connecting with `since=n` delivers every stored ball with `seq > n` in order, then live balls, with no gaps or duplicates. [PDF]
- FR-RT-3 The client remembers the last seq per match and reconnects with backoff (0.5→1→2→5 s, jitter). [PDF] + [REC]
- FR-RT-4 Commentary, chat, leaderboard and summary are **separate message types**. A ball never waits for them. [PDF]

### FR-PRED (M4)
- FR-PRED-1 A fan can predict any over in the current or next innings that **has not started**. [PDF] + [ASM]
- FR-PRED-2 The second prediction for the same (user, match, innings, over) → 409 `PREDICTION_EXISTS`, enforced by a DB unique constraint. [PDF]
- FR-PRED-3 A prediction after the over's first ball is stored → 409 `OVER_LOCKED`. [PDF]
- FR-PRED-4 Scoring runs when the over's 6th legal ball lands, or when the innings ends mid-over: 10 exact, 3 adjacent, 0 otherwise. Predictions for overs never bowled → `void`. [PDF] + [REC]
- FR-PRED-5 After scoring, the leaderboard top 10 is pushed on the WS. [PDF]

### FR-CHAT (M5)
- FR-CHAT-1 Text is 1–280 chars after trimming. [REC]
- FR-CHAT-2 More than 5 attempts in any rolling 10 s per user → **429** with `Retry-After`. [PDF]
- FR-CHAT-3 Abusive text → **422** `MESSAGE_BLOCKED`. LLM classification with a 1.5 s timeout, falling back to the word list. [PDF]
- FR-CHAT-4 Accepted messages are stored and broadcast to the match channel. [PDF]

### FR-AI (M6, G2)
- FR-AI-1 Each ball gets exactly one commentary line, from an LLM (if budget, latency and guard allow) or a template. It is stored and broadcast as `commentary`. [PDF]
- FR-AI-2 The LLM sees **only that ball's fields** plus the score after the ball. Any number in its output must appear in the input, otherwise the template is used. [PDF] + [REC]
- FR-AI-3 Ask: facts are computed in code. The LLM gets only the facts and the question. The answer must pass the number guard. Unknowns get exactly *"I don't have that in this match's data."* [PDF]
- FR-AI-4 Innings summary: 3 highlights computed in code, phrased by the LLM, with a template fallback. [PDF G2]

### FR-SIM
- FR-SIM-1 The `demo` match runs from server boot, one ball every 2.0–2.8 s, forever. A new match starts after each match. [PDF]
- FR-SIM-2 Admin can `start`/`stop`/`step` other matches. `stop` on `demo` → 409. [PDF] + [REC]
- FR-SIM-3 It resumes after restart from DB state. `seq` continues and never resets. [REC]

---

## 7. Non-functional requirements

See [00 §4](00-requirements-analysis.md#4-non-functional-requirements-extracted-and-derived). Headline targets: ball p95 ≤ 250 ms end-to-end (hard 1 s), 24×7 uptime to Jan 31, WCAG 2.2 AA basics, LCP < 2.5 s on 4G mid-range Android, JS bundle < 200 KB gzipped (initial route), $0–10 total cost.

---

## 8. User stories and acceptance criteria

| ID | Story | Acceptance criteria (Given / When / Then) |
|---|---|---|
| US-1 | As a fan, I want to sign up quickly so I can predict and chat. | Given valid email, password ≥ 8 and name, when I submit, then I get a token, I am fan, and I land back where I was. Given an existing email, then I see "Email already registered". |
| US-2 | As an admin, I want admin tools hidden from fans and enforced by the server. | Given a fan token, when calling `POST /simulate`, then **403**. Given no token, **401**. The admin UI link is hidden for fans. |
| US-3 | As a fan, I want the score to update the moment a ball is bowled. | Given the match centre is open, when a ball is stored, then the score, this-over strip and feed update in ≤ 1 s with no refresh. |
| US-4 | As a commuter, I want missed balls to appear after my signal returns. | Given I saw seq 120 and went offline for 30 s, when I reconnect, then I receive 121…N in order before any newer live ball, and a toast says "Caught up 12 balls". |
| US-5 | As a fan, I want to predict the next over's runs. | Given over 7 has not started, when I pick "6–10", then it's saved and shows "Locked in". Given I already predicted over 7, then I see "You already predicted this over". Given over 7's first ball is stored, then the card shows "Locked" and the API returns 409. |
| US-6 | As a fan, I want to see my points right after an over. | Given over 7 ended with 8 runs and I chose 6–10, then I get +10 and a toast. The leaderboard updates live. Adjacent → +3. Otherwise +0. |
| US-7 | As a fan, I want to chat with others watching. | Given I send "What a shot!", then all viewers see it in ≤ 1 s. Given I send a 6th message within 10 s, then I see "Slow down — try again in Ns" (429). Given abuse, then "Message blocked by moderation" (422) and nothing is broadcast. |
| US-8 | As a curious fan, I want to ask about the match in plain words. | Given "what's the run rate?", then the answer contains exactly the computed run rate and a fact chip "Run rate 8.40". Given "who will win the next IPL?", then "I don't have that in this match's data." |
| US-9 | As a fan, I want commentary for each ball. | Given a ball is shown, then a commentary line appears under it within a few seconds (LLM) or immediately (template). The ball itself never waits. |
| US-10 | As a screen-reader user, I want score updates announced. | Given TalkBack is on, then the score region (`aria-live="polite"`) announces "Mumbai Monsoons 87 for 3, 10.2 overs". Wickets are announced. Every control has an accessible name. |
| US-11 | As an offline fan, I want to see the last scorecard. | Given I visited a match and I'm now offline, when I open the app, then I see the last saved scorecard with "Offline — as of 20:14". |
| US-12 | As an admin, I want to run a second match on demand. | Given an admin token, when `start` on `ind-aus-final`, then balls begin and fans of that match see them live. `step` with `balls: 6` adds an over instantly. |

---

## 9. Use cases (key flows)

1. **UC-Watch:** open app → see "LIVE" demo card → open match centre → score, this over, feed and commentary stream.
2. **UC-Reconnect:** network drops → status "Reconnecting…" → reconnect with `since=lastSeq` → replay → "Caught up N balls" → live.
3. **UC-Predict:** Predict tab → card "Over 8 (next)" → choose bucket → locked in → over ends → "+10" toast → leaderboard reorders.
4. **UC-Chat:** Chat tab → type → send → appears for all. Throttled or blocked paths show inline feedback.
5. **UC-Ask:** Ask tab → tap suggested chip or type or speak → answer with fact chips, or a polite refusal.
6. **UC-Admin:** admin logs in → Admin page → pick match → Start / Step 6 / Stop.

---

## 10. MVP scope

**In scope (by Dec 27):** F1–F14 (all P0, plus offline PWA and innings summary). F15 voice ask if done by Sat midday.

**Out of scope for the hackathon:** real match data feeds (licensing), payments or any real-money play (**prediction is points-only**), native apps, social login, password reset email, profile pages, multi-language UI, team/player databases, chat DMs, reporting/blocking users UI.

**Future enhancements (post-hackathon)**

| Horizon | Enhancement |
|---|---|
| Next | Scorer app for club matches (a second ball producer). Password reset. Account deletion self-service. Hindi UI. |
| Later | Redis-backed multi-instance hub by default (G1). Push alerts (B1). Season-long leaderboards. Private leagues for friend groups. |
| Vision | White-label widget for leagues and media. Sponsor-funded prediction contests (points only). Analytics for coaches. |

---

## 11. Success metrics

**Hackathon (must hit)**

| Metric | Target | How measured |
|---|---|---|
| Contract tests passing on live link | 11/11 endpoints | `npm run live-check -- --url $LIVE_URL` (from `api/`) |
| Ball latency, 50 clients | p95 ≤ 250 ms, max ≤ 1 s | `scripts/ws-load-test` report |
| Reconnect replay correctness | 100% contiguous seq after forced drops | same script, `--chaos` mode |
| Double predictions accepted | 0 | contract + race test |
| Number-guard violations reaching users | 0 | unit tests + golden set |
| Lighthouse (mobile) | Perf ≥ 85, A11y ≥ 95, PWA installable | Lighthouse CI or manual |
| Uptime until Jan 31 | ≥ 99.5% | UptimeRobot |
| Commits | every day Dec 21–27 | git log |

**Product (post-hackathon, North Star = weekly active match-minutes)**

| Metric | Why |
|---|---|
| Median session length in match centre | engagement |
| % of viewers who predict ≥ 1 over | participation |
| Ask answer helpfulness (thumbs) and refusal rate | AI trust |
| Chat blocked-message rate and false-positive reports | safety |
| Reconnects with full replay / total reconnects | reliability |
