# 10 · Development Roadmap and Execution Plan

Tags: **[PDF]** day plan from the brief · **[REC]** our refinements · **[ASM]** one developer, ~10 focused hours/day (less on Mon and Sun).

> **Reality check (Mon Dec 21, ~22:00 IST):** the PDF's Monday goal (repo + scaffold + `/api/health` + both deployed) is still open, and the docs phase used part of Monday. **Do the Monday slice tonight right after approving these docs (~3 h).** Deploy-first is the biggest de-risker, and "commits across the 5 days" starts today [PDF].

---

## 1. Phase plan

| Phase | When | Goal | Exit criteria (deployed on the live link) |
|---|---|---|---|
| **P0 Foundation** | Mon Dec 21 (night) | Live link exists | `GET /api/health` live. Web shell on Vercel. CI green. `.env.example` + `.gitignore` committed before any key. |
| **P1 Data + Auth + Sim** | Tue Dec 22 | Balls flow into the DB | Auth M1. Schema. Demo simulator ticking. Scoreboard maths + unit tests. `GET /matches`, `/balls?since=`. |
| **P2 Realtime** | Wed Dec 23 | Fans see balls live | WS hub + replay buffer. Client reconnect. Live UI. **50-client script run against the live link.** |
| **P3 Play + Talk** | Thu Dec 24 | Predictions and chat | M4 lock/score/leaderboard. M5 chat + rate limit + moderation. UI for both. |
| **P4 AI** | Fri Dec 25 | Grounded AI | M6 commentary + Ask with guardrails. G2 summary if quick. |
| **P5 Quality + Bonus** | Sat Dec 26 | Polish and evidence | M7 polish/a11y. Contract tests for every endpoint. README + ARCHITECTURE.md. **B2 offline PWA**. B3 voice if cheap. G1 if time. |
| **P6 Freeze + Submit** | Sun Dec 27 | Ship safely | Freeze by **15:00 IST**. Full pre-submission checklist. **Submit by 20:00 IST** (deadline 23:59). |

---

## 2. Gantt (IST)

```mermaid
gantt
  title Krikbuzz Live, Dec 21 to 27 2026
  dateFormat  YYYY-MM-DD HH:mm
  axisFormat  %a %d
  section P0 Foundation
  Repo, scaffold, CI, deploy health      :p0, 2026-12-21 22:00, 3h
  section P1 Data/Auth/Sim
  Schema + migrations + seed             :p1a, 2026-12-22 09:00, 2h
  Auth M1 + RBAC + tests                 :p1b, after p1a, 2h
  Scoreboard pure + unit tests           :p1c, after p1b, 2h
  Simulator engine + runner (demo)       :p1d, after p1c, 3h
  GET matches, balls since + deploy      :p1e, after p1d, 1h
  section P2 Realtime
  Hub + ws-server + replay buffer        :p2a, 2026-12-23 09:00, 3h
  LiveClient + store + Live tab UI       :p2b, after p2a, 4h
  Load script + live run + fixes         :p2c, after p2b, 3h
  section P3 Play and Talk
  Predictions lock + scoring + board     :p3a, 2026-12-24 09:00, 4h
  Chat limiter + moderation + broadcast  :p3b, after p3a, 3h
  Predict, Board, Chat UI                :p3c, after p3b, 3h
  section P4 AI
  LLM client + budget + templates        :p4a, 2026-12-25 09:00, 2h
  Commentary pipeline + guard            :p4b, after p4a, 2h
  Facts + Ask + golden tests + UI        :p4c, after p4b, 4h
  G2 innings summary                     :p4d, after p4c, 2h
  section P5 Quality and Bonus
  M7 states, a11y, responsive polish     :p5a, 2026-12-26 09:00, 3h
  Contract suite complete + live run     :p5b, after p5a, 2h
  B2 offline PWA                         :p5c, after p5b, 2h
  README + ARCHITECTURE.md               :p5d, after p5c, 90m
  B3 voice ask (optional)                :p5e, after p5d, 90m
  G1 Redis 2 instances (optional)        :p5f, after p5e, 2h
  section P6 Submit
  Bug bash, freeze 15:00                 :p6a, 2026-12-27 10:00, 5h
  Checklist, load test, gitleaks, submit :p6b, after p6a, 3h
```

---

## 3. Task breakdown, estimates and dependencies

| ID | Task | Est. | Depends on | Deliverable |
|---|---|---|---|---|
| **T0.1** | Create public GitHub repo, `.gitignore`, `.env.example` (before any key) | 0.3 h | — | First commit |
| T0.2 | Scaffold `api/` (Express 5, TS, pino, health) and `web/` (Vite React TS, Tailwind v4, shadcn init, tokens) | 1.2 h | T0.1 | `npm run dev` both |
| T0.3 | Supabase project (Singapore), Railway service (Singapore, Hobby), Vercel project, env vars | 0.8 h | T0.2 | Live URLs |
| T0.4 | CI workflow (lint, typecheck, test, gitleaks), UptimeRobot monitor | 0.5 h | T0.2 | Green badge |
| T1.1 | `001_init.sql`, migrate runner, seed (admin, fan, demo, final-2026) | 2 h | T0.3 | Tables in Supabase |
| T1.2 | Auth: signup/login/me, bcrypt, JWT, `requireUser/Admin`, rate limits, tests | 2 h | T1.1 | C2, C3 |
| T1.3 | `scoreboard.ts` + unit tests U1–U11 | 2 h | — | M2 maths |
| T1.4 | `engine.ts` (seeded) + `runner.ts` + `balls.service` (seq tx) + resume from `sim_state` | 3 h | T1.1, T1.3 | Demo ticking in DB |
| T1.5 | `GET /matches`, `GET /matches/:id`, `GET /balls?since=` + contract tests | 1 h | T1.4 | C4, C5 |
| T2.1 | `hub.ts`, `ws-server.ts`, `replay.ts`, heartbeat, caps + integration I1/I2 | 3 h | T1.4 | C6, M3 |
| T2.2 | `live-client.ts`, Zustand store, ScoreHeader, ThisOver, Feed, ConnectionStatus | 4 h | T2.1 | Live tab |
| T2.3 | `ws-load-test.ts` + run against live + fix issues | 3 h | T2.1 | Report #1 |
| T3.1 | Predictions route + lock tx + `buckets.ts` + scoring on over end + leaderboard + WS push + I3/I4/I5 | 4 h | T2.1 | C7, C8, M4 |
| T3.2 | Chat: limiter, word list, moderation (LLM stub until T4.1), store, broadcast, history | 3 h | T2.1 | C9, M5 |
| T3.3 | Predict tab, Board tab, Chat tab UIs with all states | 3 h | T3.1, T3.2 | UI |
| T4.1 | `llm-client.ts` (Groq → Gemini → null), timeouts, circuit breaker, budget | 2 h | T0.3 | AI gateway |
| T4.2 | Commentary queue, prompt, templates, number guard, UPDATE + WS `commentary` | 2 h | T4.1, T2.1 | M6a |
| T4.3 | `facts.ts`, Ask route, prompt, refusal, guard, golden tests, Ask tab UI | 4 h | T4.1 | C10, M6b |
| T4.4 | Innings summary (G2) | 2 h | T4.3 | G2 |
| T5.1 | M7 polish: skeletons, empty states, banners, focus, aria-live, responsive 3 layouts | 3 h | T3.3, T4.3 | M7 |
| T5.2 | Complete contract suite (all 11), run live, fix | 2 h | all routes | Engineering |
| T5.3 | B2 offline PWA (manifest, SW, snapshot, offline banner) + E7 | 2 h | T2.2 | Bonus |
| T5.4 | README (setup, env, test logins, feature status, AI log) + ARCHITECTURE.md | 1.5 h | — | SUB4, SUB5 |
| T5.5 | B3 voice ask | 1.5 h | T4.3 | Bonus insurance |
| T5.6 | G1 Redis hub + advisory-lock leader + 2 replicas | 2 h | T2.1 | G1 |
| T6.1 | Bug bash, E2E suite, axe fixes | 5 h | all | Quality |
| T6.2 | Pre-submission checklist ([09 §11.2](09-testing-qa.md#112-pre-submission-checklist-sun-dec-27-pdf)), submission text, tag | 3 h | T6.1 | **Submitted** |

**Total ≈ 63 focused hours** (≈ 52 h without the optional T4.4, T5.5, T5.6). It is tight but feasible for one developer. The critical path is **T0 → T1.1 → T1.4 → T2.1 → T3.1 → T5.2 → T6.2**.

```mermaid
flowchart LR
  T0[T0 deploy skeleton] --> T11[T1.1 schema] --> T14[T1.4 simulator + seq]
  T13[T1.3 scoreboard] --> T14
  T11 --> T12[T1.2 auth]
  T14 --> T21[T2.1 WS hub + replay] --> T22[T2.2 live UI]
  T21 --> T31[T3.1 predictions]
  T21 --> T32[T3.2 chat]
  T41[T4.1 LLM client] --> T42[T4.2 commentary]
  T41 --> T43[T4.3 ask]
  T41 --> T32
  T31 & T32 & T43 --> T51[T5.1 polish]
  T51 --> T52[T5.2 contract suite] --> T62[T6.2 submit]
```

---

## 4. Feature prioritisation (MoSCoW)

| Must (scored, mandatory) | Should (high value / low cost) | Could (if time) | Won't (this round) |
|---|---|---|---|
| C1–C11 exact contract · M1–M7 · demo simulator · 50-client script · contract + unit tests · README + ARCHITECTURE.md | **B2 offline PWA** (+30) · G2 summary · latency badge · fact chips · `/api/status` | B3 voice ask · G1 Redis · momentum chart · light theme | B1 push (unless all else done) · real data feeds · payments · native apps · social login |

**Cut order if behind schedule** (cut from the top first): G1 → B3 → momentum chart → G2 → desktop 3-column layout (keep the 2-column) → E2E breadth (keep E1, E3, E6). **Never cut:** any M-item, contract exactness, live deployment, tests for scoreboard/predictions/replay, README/ARCHITECTURE.

---

## 5. Milestones and deliverables

| Milestone | Date (IST) | Deliverable | Demoable proof |
|---|---|---|---|
| M-0 "Hello live" | Mon 21, 24:00 | Health endpoint + web shell deployed | URL works in incognito |
| M-1 "Balls in the DB" | Tue 22, 21:00 | Demo simulator, auth, scoreboard tests | `curl /balls?since=0` grows |
| M-2 "Live to 50" | Wed 23, 21:00 | Realtime + Live UI | Load report #1 committed |
| M-3 "Play and talk" | Thu 24, 21:00 | Predictions, leaderboard, chat | Full over predicted and scored live |
| M-4 "Honest AI" | Fri 25, 21:00 | Commentary, Ask, (summary) | Golden-set test green. Refusals work. |
| M-5 "Release candidate" | Sat 26, 22:00 | Polish, PWA, docs, contract suite green live | Pre-submission dry run |
| M-6 "Submitted" | Sun 27, 20:00 | Submission + tag `v1.0.0-submission` | Confirmation |

---

## 6. MVP implementation strategy

1. **Deploy first, then build.** Every feature lands on the live link the same day it's written. Mandatory items only count if live [PDF].
2. **Vertical slices.** Each day finishes a feature end to end (DB → API → WS → UI → tests), not layers across features.
3. **Contract first.** Write the contract test before or alongside each endpoint. Freeze shapes early.
4. **Pure core first.** Write `scoreboard`, `buckets`, `rate-limiter`, `facts` and `number-guard` with unit tests before wiring I/O. These are the walkthrough's best evidence.
5. **AI last but stubbed early.** Moderation and commentary start with templates/word list on Thu so the flows work. The LLM is plugged in Fri.
6. **Evidence as you go.** Load reports, the AI usage log and README feature status are updated daily.

---

## 7. Deployment strategy

- **Continuous deployment from `main`:** Vercel (web) and Railway (api) auto-deploy on push. Railway waits on `/api/health` before switching traffic.
- **Daily deploy windows:** avoid large deploys late at night when graders might test. During deploys, WS clients reconnect and replay, so there's no visible loss.
- **Migrations:** additive only, run at boot under an advisory lock.
- **Rollback:** Railway "redeploy previous" and Vercel "promote previous" take one click. Keep the last known-good deployment noted in the README ops section.
- **After submission (Dec 28 → Jan 31):** feature-frozen. Only fixes. UptimeRobot alerts + a weekly check of `/api/status` and the contract suite (nightly GitHub Action).

Details in [14-deployment-operations.md](14-deployment-operations.md).

---

## 8. Risk assessment and contingency

| # | Risk | Prob. | Impact | Mitigation | Contingency (trigger → action) |
|---|---|---|---|---|---|
| R1 | Running out of time | High | High | Daily vertical slices, cut order (§4), freeze Sun 15:00 | Behind > 4 h on Thu evening → drop G1/B3/G2 immediately |
| R2 | Host sleeps or dies before Jan 31 | Low (paid) | High | Railway Hobby, UptimeRobot alerts, usage cap | Down > 15 min → redeploy. Railway outage → Option B VM (Docker Compose ready in repo). |
| R3 | LLM free quota exhausted or model removed | Med | Med | Budget gate, 2 providers, templates, model in env | 429 storm → circuit opens (templates). Model gone → change env var. |
| R4 | Supabase connectivity (IPv6/pooler) issues | Med | High | Test on Mon night (T0.3) | Switch to Railway Postgres (same `DATABASE_URL` contract) |
| R5 | Contract mismatch with hidden tests (status codes, shapes) | Med | High | Assumptions table, one-line constants, check the official brief | Confirm before Tue. Adjust constants. |
| R6 | WS latency > 1 s for graders far away | Low | High | Singapore region, serialize once, no awaits on the ball path | Measure from India and US with the load script. Consider Mumbai if available. |
| R7 | Replay/lock race bugs | Med | High | Integration tests I1–I4 | Prioritise fix over features |
| R8 | Secret leaked into history | Low | Critical | `.gitignore` first, gitleaks CI, push protection | Rotate + purge history + note |
| R9 | DB storage growth | Low | Med | Retention job + `/api/status` metric | Manual prune SQL in runbook |
| R10 | Burnout / illness | Med | High | 7–8 h sleep, Sun buffer | Ship mandatory only, skip bonus |
| R11 | Vercel ↔ API CORS / mixed content | Med | Med | `wss://`, CORS allow-list set on day 0 | Test in incognito day 0 |
| R12 | Grader harness rate-limited by our IP limits | Med | High | Generous IP limits, per-user chat limit | Raise limits via env without a redeploy |
