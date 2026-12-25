# 02 · Requirement audit

> **Update, 25 December.** KB-04 and KB-06 to KB-10 are fixed and live since 07:28 UTC (commit `e6b244e`). **The text below describes the state before that.** Results are in [11](11-PERFORMANCE-TESTING.md#after-the-p0-fixes). Line numbers in this report refer to commit `f1ac06f`.

Source: `India AI Open Round 2 plan Krikbuzz Live.pdf` in the project root. It is your plan that summarises the official brief. I have not seen the official brief itself, so anything the plan left out is not covered here.

**Status words:** *Implemented* (works, with evidence) · *Partial* (works with a gap) · *Incorrect* (exists but gives wrong results) · *Missing* · *Unverified* (exists, but I could not check it where it counts).

The plan says "mandatory items count only if they work on your live link", so each row says where it was checked. Labels such as LIVE and LOCAL are defined in [01](01-EXECUTIVE-SUMMARY.md#how-to-read-the-evidence).

## Summary

| Requirement | Status | Will it pass an automated test? |
|---|---|---|
| Health endpoint | Implemented | Yes |
| M1 Auth and roles | Implemented, live login unverified | Yes, unless the test uses a common password (KB-19) |
| M2 Live feed and scoreboard | Implemented | Yes |
| M3 WebSocket, 1 second, replay | Partial | Yes if clients join gradually. At risk if 50 join at once (KB-08) |
| M4 Predictions and leaderboard | Partial | Yes for the rules. At risk if a crowd predicts at once (KB-09) |
| M5 Chat, limit, moderation | Partial | Limit yes. Moderation likely no (KB-10) |
| M6 AI commentary and Ask | **Incorrect** | Partly. Unknown-player questions fail (KB-06) |
| M7 Responsive, accessible UI | Implemented | Yes |
| Simulator | Implemented | Yes |
| G1 Two instances with Redis | **Missing** | No |
| G2 AI innings summary | Partial | It exists, but not written by an AI today (KB-05) |
| Bonus: wicket push | **Missing** | No |
| Bonus: offline scorecard | Implemented | Unverified on a real phone |
| Bonus: voice Ask | **Missing** | No |
| Submission checklist | Partial | Private repository, no published logins |

## API contract

"Their tests call these exactly", so names and shapes matter most.

| Endpoint | Expected | Result | Checked |
|---|---|---|---|
| `GET /api/health` | `{"status":"ok"}` | Exact match | LIVE |
| `POST /api/auth/signup` | `{token, user}` | Correct. Returns 201 | LOCAL |
| `POST /api/auth/login` | `{token, user}` | Correct. Returns 200 | Tests |
| `GET /api/matches` | List of matches | `{matches: [...]}` | LIVE |
| `GET /api/matches/:id/balls?since=` | `{balls: [...]}`, every ball after `since` | Correct and ordered. Silently stops at 2,000 balls (KB-33) | LIVE |
| `WS /ws?matchId=&since=` | `type: "ball"`, increasing integer `seq` | Correct | LIVE |
| `POST /api/matches/:id/predictions` | `{innings, over, bucket}` | Correct. 409 when locked or repeated | LOCAL |
| `GET /api/matches/:id/leaderboard` | Leaderboard | `{match_id, leaderboard}` | LIVE |
| `POST /api/matches/:id/chat` | `{text}` | Correct. 429 and 422 as required | LOCAL |
| `POST /api/matches/:id/ask` | `{answer}` | Right shape, sometimes wrong content (KB-06) | LIVE |
| `POST /api/matches/:id/simulate` | Admin only | 401 without a login (LIVE), 403 for a fan (LOCAL) | Both |

**Three contract risks to know about**

1. **Innings numbers.** The demo match never ends, so its innings number keeps growing (823 on the live link). A test that hard-codes `innings: 1` gets `409 OVER_LOCKED`. That is correct behaviour, but the README should tell graders to read `current_innings` first.
2. **Overs start at 0.** The API uses over 0 to 19, while the screen shows 1 to 20. A test that sends over 20 gets 400. Say this in the README too.
3. **Common passwords are refused** ([common-passwords.ts](../../api/src/modules/auth/common-passwords.ts)). A test that signs up with `password123` gets 400, and everything after that signup fails. `Password123!` and `test1234` are accepted (LOCAL).

## M1 · Authentication and roles

| Check | Result |
|---|---|
| Implemented | Yes: [auth.service.ts](../../api/src/modules/auth/auth.service.ts), [auth.middleware.ts](../../api/src/modules/auth/auth.middleware.ts), [token.ts](../../api/src/modules/auth/token.ts) |
| Technically correct | Yes. bcrypt cost 12, algorithm pinned to HS256, 24-hour tokens, role never read from the signup body |
| Attacks tried (LOCAL) | Fan on simulate: 403. Forged signature: 401. `alg: none`: 401. `role: "admin"` in signup: ignored, stays `fan`. Duplicate email in another case: 409 |
| Bugs | Password hashing blocks the server (KB-18). Common-password rule may break a grader's script (KB-19) |
| Better approach | Native `bcrypt` or a worker thread, so hashing never delays a ball |
| Production ready | Nearly. There is no way to revoke a token before 24 hours pass (KB-32) |

## M2 · Live feed and scoreboard

| Check | Result |
|---|---|
| Implemented | Yes: `record_ball()` in [005_record_ball.sql](../../api/migrations/005_record_ball.sql), [balls.repo.ts](../../api/src/modules/matches/balls.repo.ts) |
| Technically correct | Yes. LIVE: 617 balls, 0 gaps. Wides and no-balls do not count as legal balls, byes do. Database checks refuse impossible balls |
| Bugs | `final-2026` shows as "live" but has had one ball and has been still for about 62 hours (LIVE, KB-20). "won by 1 wickets" wording (KB-36) |
| Better approach | None needed for the core |
| Production ready | Yes |

## M3 · Realtime delivery and replay (highest marks)

| Check | Result |
|---|---|
| Implemented | Yes: [ws-server.ts](../../api/src/modules/realtime/ws-server.ts), [replay.ts](../../api/src/modules/realtime/replay.ts), [live-client.ts](../../web/src/lib/live-client.ts) |
| 50 clients, gradual join (LIVE) | p50 237 ms, p95 287 ms, max 506 ms, 0 missed, 0 duplicates, 50 reconnects replayed 232 balls |
| 50 clients, all at once (LIVE) | Catch-up p50 5.0 s, max 5.9 s. The 100 deliveries of balls bowled in that window took 3.5 s at the median. After catch-up: max 431 ms, none over 1 s |
| Bugs | KB-07 crash, KB-08 slow joins, KB-23 half-open sockets look live, KB-25 a `since` from the future gives silence |
| Better approach | Keep recent balls in memory, so joining needs no database query |
| Production ready | Not until KB-07 and KB-08 are fixed |

## M4 · Predictions and leaderboard

| Check | Result |
|---|---|
| Implemented | Yes: [predictions.service.ts](../../api/src/modules/predictions/predictions.service.ts), `settle_over()` in [005_record_ball.sql:11](../../api/migrations/005_record_ball.sql#L11) |
| Technically correct | Yes. 20 identical requests at once: 1 created, 19 refused. 188 scored predictions recomputed: 0 wrong. 10, 3 and 0 points as required |
| Bugs | A burst freezes the feed (KB-09). Any future over in the innings is accepted, not only the next one. That matches "before the over starts", so I count it as correct |
| Better approach | One database function per prediction: one round trip instead of about six |
| Production ready | Not until KB-09 is fixed |

## M5 · Chat

| Check | Result |
|---|---|
| Implemented | Yes: [chat.service.ts](../../api/src/modules/chat/chat.service.ts), [rate-limiter.ts](../../api/src/modules/chat/rate-limiter.ts), [wordlist.ts](../../api/src/modules/chat/wordlist.ts) |
| Rate limit | Correct on one server. With two servers, 10 messages passed where 5 are allowed (LOCAL, KB-12) |
| Moderation | **Not AI today** (KB-05). The word list blocks "SIX !!!", "we will beat them today" and "great over.me happy", and allows "you are an idiot", "you are worthless" and "मादरचोद" (LOCAL, KB-10) |
| Safety | Blocked text is never stored or logged. React escapes output, so stored script tags do not run |
| Better approach | Fix the word list, then turn the AI classifier on |
| Production ready | No |

## M6 · AI commentary and Ask the match

| Check | Result |
|---|---|
| Commentary exists | Yes, one line per ball, never blocks the feed. LIVE: 0 of 617 balls without a line |
| Commentary is AI | **No.** 617 of 617 lines come from templates (LIVE, KB-05). With a key and default settings, only 10 of about 25 balls a minute would get an AI line ([env.ts:39](../../api/src/config/env.ts#L39)) |
| Only from ball data | Not strictly. Lines such as "strays down the leg side" state something the data does not contain (KB-16) |
| Ask is grounded | Numbers are real, but the answer can be about the wrong thing (LIVE, KB-06) |
| Refusals | Predictions, other matches and rule-changing attempts are refused correctly (LIVE and LOCAL) |
| Number guard | Works for numbers only. "Virat Kohli is the top scorer with 8" passes it (LOCAL, KB-17) |
| Production ready | No |

## M7 · Interface

Responsive at 375, 768 and 1280 px with no sideways scroll (LIVE). Loading, empty, error and offline states exist on every screen. Automated accessibility checks pass, apart from the date bug in KB-04. Details in [12-UI-UX-AUDIT.md](12-UI-UX-AUDIT.md).

## Simulator

| Requirement | Result |
|---|---|
| `demo` always available | So far. Uptime 2.6 days with no restart (LIVE). **Not guaranteed:** the service is on Render's free plan, which sleeps when idle and has a monthly limit (KB-45) |
| At least one ball every 3 s | Yes in normal use: median 2,419 ms, max 2,801 ms, 0 of 616 gaps over 3 s (LIVE). **No** during a prediction burst (KB-09) |
| Loops for ever | Yes. Innings 823 |
| Survives a restart | Yes. 235 balls across restarts, 0 gaps, 0 duplicates (LOCAL) |
| Several instances do not duplicate | Yes. Lease in `record_ball()`; takeover took 7.4 s after a hard kill (LOCAL) |
| Lock, leader election or worker needed? | The lease **is** leader election, done in PostgreSQL. No extra tool is needed |

## G1 and G2

- **G1, two instances with Redis: missing.** With two servers on one database, balls reach both, but chat, live commentary and leaderboard updates do not (LOCAL). See [06](06-REDIS-AND-CACHING.md).
- **G2, AI summary: partial.** The card appears with three highlights, but the text is not from an AI while no key is set.

## Submission checklist

| Item | Status |
|---|---|
| Public repository created after 21 Dec, 12 AM | Created 21 Dec 22:50 IST, but **private** (KB-01) |
| Commits across the 5 days | Only 21 and 22 Dec (KB-02) |
| No secrets in the repository or history | Pass. Full history scanned |
| Live link works in a private window | Pass |
| README: setup, feature status, AI usage log | Present and honest |
| README: test logins | **Placeholder** (KB-03) |
| `.env.example` | Present |
| ARCHITECTURE.md: diagram, data model, trade-offs | Present and good |
| Three-line submission, at most 600 characters | A draft is in the PDF |

## Walkthrough questions

All four are answered, with the evidence to quote, in [16-INTERVIEW-PREPARATION.md](16-INTERVIEW-PREPARATION.md).
