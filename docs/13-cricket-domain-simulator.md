# 13 · Cricket Domain Rules and Simulator Specification

Tags: **[PDF]** · **[REC]** · **[ASM]**. Correctness here is scored twice: "Live feed and data model: correct scorecard" (12) and "Predictions: scoring" (15) [PDF]. All rules below are implemented in **pure** modules (`scoreboard.ts`, `buckets.ts`, `engine.ts`) with unit tests ([09 §2](09-testing-qa.md#2-unit-tests-pure-modules)).

---

## 1. Glossary (for non-cricket readers)

| Term | Meaning |
|---|---|
| Delivery / ball | One bowl of the ball. Stored as one `balls` row [PDF]. |
| Legal ball | A delivery that counts toward the over. **Wides and no-balls are not legal** [PDF]. |
| Over | 6 legal balls by one bowler |
| Innings | One team bats until 20 overs (T20) or 10 wickets are used, or the chasing team reaches the target |
| Runs off the bat (`runs_bat`) | Runs credited to the batter |
| Extras | Runs not off the bat: wide, no-ball, bye, leg-bye |
| Wicket | A batter is out (bowled, caught, lbw, run out, stumped) |
| Overs notation `O.B` | Completed overs `.` legal balls in the current over, e.g., `16.2` = 16 overs + 2 legal balls [PDF] |
| Run rate (CRR) | Runs per over = runs ÷ (legal balls ÷ 6) [PDF] |
| Target / RRR | Chasing team needs `first innings runs + 1`. Required run rate = runs needed ÷ (balls left ÷ 6). |
| Striker / non-striker | The batter facing / the batter at the bowler's end |

---

## 2. Scoring rules (what each delivery does)

| Delivery | `legal` | `runs_bat` | `extras` | Team runs | Batter runs | Batter ball faced | Bowler runs conceded | Bowler legal ball |
|---|---|---|---|---|---|---|---|---|
| Normal (0–6) | ✔ | r | 0 | r | +r | +1 | +r | +1 |
| **Wide** | ✗ | 0 | 1 + w (extra wides/byes) | 1 + w | — | — | +1 + w | — |
| **No-ball** | ✗ | r | 1 | 1 + r | +r | +1 | +1 + r | — |
| Bye | ✔ | 0 | n | n | — | +1 | — | +1 |
| Leg-bye | ✔ | 0 | n | n | — | +1 | — | +1 |
| Wicket (bowled/caught/lbw/stumped) | ✔ | 0* | 0 | 0 | — | +1 | — | +1, **+1 wicket** |
| Run out | ✔ | 0–3 | 0 | r | +r | +1 | +r | +1, **no** wicket credit |

\*The simulator only generates wickets on normal legal deliveries with 0 runs (run outs may carry runs). This keeps scenarios simple and valid. There are no free hits (documented simplification).

**Scoreboard formulas [PDF]**
```
runs        = Σ (runs_bat + extras)
wickets     = count(wicket = true)
legal_balls = count(legal = true)
overs       = floor(legal_balls / 6) + "." + (legal_balls % 6)      // "16.2"; 6th legal ball → "17.0"
run_rate    = legal_balls == 0 ? 0 : round2(runs / (legal_balls / 6))
target      = innings_in_match == 2 ? first_innings_runs + 1 : null
balls_left  = overs_per_innings * 6 − legal_balls
rrr         = target ? round2((target − runs) / (balls_left / 6)) : null   // null if balls_left == 0
```

**`ball_in_over` [ASM]:** the number of legal balls already bowled in this over + 1. A wide at `16.2` is followed by another delivery also labelled `16.2`. Range 1–6. Display label `over.ball_in_over`.

**`over` / `over_no`:** 0-based. The first over is `0`, so its deliveries are `0.1…0.6`. This matches the `O.B` overs display.

---

## 3. Prediction buckets and points [PDF]

| Runs in the over (incl. all extras of that over) | Bucket |
|---|---|
| 0–5 | `0-5` |
| 6–10 | `6-10` |
| 11+ | `11+` |

Buckets are ordered `0-5 < 6-10 < 11+`. **Adjacent** = neighbouring index.

| Predicted \ Actual | 0-5 | 6-10 | 11+ |
|---|---|---|---|
| **0-5** | **10** | 3 | 0 |
| **6-10** | 3 | **10** | 3 |
| **11+** | 0 | 3 | **10** |

**Timing rules**
- **Open:** any `(innings, over)` that has no stored ball and is not before the current position. `innings ∈ {current, current+1}`.
- **Locked:** the moment the first delivery (legal or not) of that over is stored [PDF "once the first ball of that over is stored"].
- **Scored:** when the over's **6th legal ball** lands [PDF], or when the innings ends mid-over (scored on runs so far) [REC].
- **Void:** overs never bowled because the innings ended early → 0 points, status `void`, excluded from the leaderboard [REC].

---

## 4. Innings and match lifecycle

```mermaid
stateDiagram-v2
  [*] --> Innings1
  Innings1 --> Innings1: delivery
  Innings1 --> Innings2: 20 overs OR 10 wickets
  Innings2 --> Innings2: delivery
  Innings2 --> MatchComplete: target reached OR 20 overs OR 10 wickets
  MatchComplete --> Innings1: demo only, next match (teams rotate)
  MatchComplete --> [*]: non-demo match
```

**Result text:** "Delhi Dynamos won by 4 wickets", "Mumbai Monsoons won by 12 runs", or "Match tied" (no super over, a documented simplification).

**Demo loop numbering [REC, D5]:** `innings` never resets for `demo`. Innings 1–2 = match #1, 3–4 = match #2, … `match_number = ceil(innings / 2)` and `innings_in_match = ((innings − 1) % 2) + 1`. This keeps the prediction key `(user, match, innings, over)` unique forever, keeps seq increasing forever, and the UI shows "Match #212 · Innings 1".

---

## 5. Simulator specification

### 5.1 Requirements [PDF]
- Match id `demo`, **at least one ball every 3 s**, looping forever.
- Each tick: insert the row with the next `seq`, **then** publish to the hub.
- When a match ends, start a fresh one.
- `POST /api/matches/:id/simulate` (admin) starts or steps other matches.

### 5.2 Timing [REC]
```
interval = uniform(SIM_BALL_MIN_MS=2000, SIM_BALL_MAX_MS=2800)
loop:
  t0 = now()
  try   recordBall(nextDelivery())
  catch log error (DB down) – state not advanced, retry next tick
  schedule next tick after max(0, interval − (now() − t0))
watchdog: if now() − last_ball_at > 3000 ms → log warn + /api/status flag
```
- `setTimeout` chain (not `setInterval`) so slow ticks never overlap.
- **Nothing awaited on the tick except the DB transaction.** Commentary, scoring broadcasts and summaries are fire-and-forget (scoring runs immediately after commit but before the next tick).
- The demo runner starts at boot (after migrations). With G1, only the advisory-lock leader runs it.

### 5.3 Outcome model (per delivery) [REC]

Stage 1: legality

| Outcome | Probability |
|---|---|
| Wide | 3.5% (of which 10% are 5 wides: `extras = 5`) |
| No-ball | 1.0% (runs off the bat drawn from stage 2 runs only) |
| Legal | 95.5% |

Stage 2: legal outcome

| Outcome | Base % | Death overs (16–19) × | Powerplay (0–5) × |
|---|---|---|---|
| Dot | 34 | 0.8 | 0.95 |
| 1 | 33 | 1.0 | 1.0 |
| 2 | 8 | 1.0 | 1.0 |
| 3 | 1 | 1.0 | 1.0 |
| 4 | 12 | 1.35 | 1.2 |
| 6 | 5 | 1.6 | 1.1 |
| Wicket | 4.5 | 1.25 | 1.0 |
| Bye | 1 | 1.0 | 1.0 |
| Leg-bye | 1.5 | 1.0 | 1.0 |

Weights are re-normalised after multipliers. Expected outcome ≈ 1.35–1.4 runs per legal ball (≈ 160–170 per T20 innings) and ≈ 5–7 wickets per innings. That's realistic and gives varied prediction buckets. Chase pressure: when RRR > 10, 4/6/wicket weights × 1.2.

Dismissal mix: caught 55% · bowled 20% · lbw 15% · run out 6% · stumped 4%.

### 5.4 Players and rotation
- **6 fictional franchises** (to avoid real athletes or official data): Mumbai Monsoons, Delhi Dynamos, Chennai Cyclones, Kolkata Comets, Bengaluru Blazers, Hyderabad Hawks. Each has 11 fictional players (names like "A. Rao", "K. Mehta").
- Batting order 1–11. A new batter replaces the dismissed striker.
- **Strike rotation:** swap on an odd number of runs actually run (`runs_bat` for normal/no-ball, `extras` for byes/leg-byes, `extras − 1` for wides). Swap again at the end of each over.
- **Bowling:** 5 designated bowlers in a **round-robin** (random starting order per innings). Each bowls every 5th over, so nobody bowls consecutive overs and each bowls exactly 4 overs in a full T20 innings. It's provably valid with no search needed.
- Demo teams rotate per match: (0,1), (2,3), (4,5), (1,2), … Toss: random batting-first team.

### 5.5 Determinism and resume
- RNG: `mulberry32` with an integer state. **State is persisted in `matches.sim_state` in the same transaction as each ball**, along with striker, non-striker, batting index, bowler overs, current bowler, innings, over, legal-in-over and match number.
- On boot: load `sim_state` → continue exactly. Seq continues from `last_seq`.
- Unit tests use fixed seeds, so expected sequences are reproducible.

### 5.6 Admin simulate (non-demo matches)

| Action | Behaviour |
|---|---|
| `start` | Creates innings 1 if needed, sets status `live`, starts a runner loop (same timing) |
| `stop` | Stops the loop (status stays `live` with a "paused" flag). **Refused for `demo` (409).** |
| `step` | Records `balls` (1–12) deliveries immediately, one transaction each, each published. Works whether running or paused. |
| (completion) | Runner stops at match end. Status `completed`. Result stored. |

Max concurrent non-demo runners: 3 (protects the free tiers).

### 5.7 Ball → events pipeline (inside `recordBall`, after commit)
1. Publish `ball` (with the score snapshot).
2. If a new innings started → publish `innings_start`.
3. If the over is complete (6th legal) or the innings ended → `scoreOver()` → publish `leaderboard`.
4. If the innings ended → void unplayed-over predictions → enqueue the G2 summary.
5. Enqueue commentary.

---

## 6. Edge cases (domain)

| Case | Rule |
|---|---|
| Wide on what would be the 6th ball | Not legal. The over continues. Next delivery is still `x.6`. |
| No-ball then a wicket attempt | The simulator doesn't generate wickets on no-balls (no free-hit logic) |
| Target reached with a wide | Innings ends immediately. Over scored with runs so far. |
| 10th wicket mid-over | Innings ends. Over scored. Remaining overs void. |
| Run out | Wicket for the team, not the bowler. The dismissed batter is the striker (simplification). |
| Tie | "Match tied". No super over. |
| Bowler quota (4 overs) and no consecutive overs | Guaranteed by the 5-bowler round-robin (5 × 4 = 20 overs exactly) |
