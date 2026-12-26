# Krikbuzz Live

A live cricket match centre for the phone: ball-by-ball scores over WebSockets, a prediction game for every over, moderated fan chat, and AI commentary and answers that cannot invent a number.

Built for **India AI Open, Round 2** (Full Stack Developer, Build level). How it works, the data model and the trade-offs: **[ARCHITECTURE.md](ARCHITECTURE.md)**.

| | |
|---|---|
| Live link | https://krikbuzz-sg.vercel.app |
| API | https://krikbuzz-zqhe.onrender.com (`GET /api/health` answers `{"status":"ok"}`) |
| Stack | React 19, Vite, Tailwind 4 · Node 24, Express 5, `ws` · PostgreSQL · any OpenAI-compatible LLM |

## Test logins

| Role | Email | Password |
|---|---|---|
| Fan | `fan@krikbuzz.live` | *the value of `SEED_FAN_PASSWORD` on the live API, to be published here* |
| Admin | `admin@krikbuzz.live` | *the value of `SEED_ADMIN_PASSWORD` on the live API, to be published here* |

These are public demo accounts. The admin can only start, stop or step a match.

You can also sign up with a password of 8 to 72 characters. Very common ones such as `password123` are refused on purpose (`400 VALIDATION_ERROR`), so a test script needs a less common one.

## Feature status

✅ checked on the live link · 🟨 built and tested, not fully checked on the live link · ⬜ not built

| | Feature | Status |
|---|---|---|
| M1 | Sign up, log in, fan and admin roles enforced on the server | 🟨 Live. The 403 for a fan is tested, not yet tried on the link |
| M2 | Live feed: every ball stored with a sequence number, correct scoreboard | ✅ |
| M3 | Every ball to every fan within 1 second, missed balls replayed in order | ✅ 50 clients on the link: p95 325 ms, slowest 475 ms, none missed or repeated |
| M4 | Predict the next over, locked when it starts, 10 / 3 / 0 points, live leaderboard | 🟨 Live. Locking and scoring are tested, not yet tried on the link |
| M5 | Fan chat, 5 messages in 10 seconds (429), moderation (422) | 🟨 Live. Limit and blocking are tested, not yet tried on the link |
| M6 | AI commentary for each ball, "Ask the match" | 🟨 Live. Commentary by the model checked on the link, "Ask" checked there without the model |
| M7 | Phone-first page, loading, empty and error states, keyboard, screen reader basics | ✅ No finding by axe, light and dark. Not tried with a real screen reader |
| G1 | WebSocket hub across 2 instances with Redis | ⬜ |
| G2 | AI summary of an innings with 3 highlights | 🟨 Live, not yet checked with the model |
| Bonus | Offline scorecard (PWA): installs, and opens without a network | ✅ |
| Bonus | Wicket notifications, also with the page closed | 🟨 Live. Real alerts tried in Chrome on a local copy, not on a phone |
| Bonus | Ask by voice (Chrome, Edge, Safari) | 🟨 Live, not tried with a real voice |

## Setup

You need Node 24 and Docker.

```bash
git clone https://github.com/Sahilgupta2175/Krikbuzz.git && cd Krikbuzz
docker compose up -d                                      # PostgreSQL, on this computer only
cp api/.env.example api/.env && cp web/.env.example web/.env
npm ci --prefix api && npm ci --prefix web
npm run dev --prefix api                                  # http://localhost:8080/api/health
npm run dev --prefix web                                  # http://localhost:5173, in a second terminal
```

The API creates its tables, the two demo accounts and the always-live match `demo` when it starts. Every setting is explained in [`api/.env.example`](api/.env.example) and [`web/.env.example`](web/.env.example). The AI keys are optional: without them, answers and commentary come from code and templates.

| Command | Where | What it does |
|---|---|---|
| `npm test`, `npm run coverage` | `api/`, `web/` | Unit, contract, integration and component tests. The API's need the database |
| `npm run lint`, `npm run typecheck`, `npm run build` | `api/`, `web/` | The other checks that CI runs |
| `npm run e2e` | `web/` | Three journeys through the whole product in Chrome |
| `npm run live-check -- --url <api>` | `api/` | Checks a running service. Set `SEED_FAN_PASSWORD` and `SEED_ADMIN_PASSWORD` for the parts that log in |
| `npm run load-test -- --url wss://<api>/ws --clients 50 --chaos` | `api/` | 50 fans, some of them dropping out: is every ball there within a second? |

## Folders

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

## Deploy

1. **Database:** create a Supabase project and copy the *Session pooler* address.
2. **API:** in Render, create a Blueprint from this repository. It reads [`render.yaml`](render.yaml) and asks for `DATABASE_URL`, `CORS_ORIGINS` (the address of the page), the two demo passwords and the AI keys. Use a plan that never sleeps.
3. **Page:** in Vercel, import the repository with `web` as its root. Set `VITE_API_URL` (`https://<api>`) and `VITE_WS_URL` (`wss://<api>/ws`). The API's address must also be in `connect-src` in [`web/vercel.json`](web/vercel.json), otherwise the build stops and says so.
4. **Verify the database's identity:** put Supabase's certificate (Project Settings, Database, SSL Configuration) into `DATABASE_CA`, and set `DATABASE_SSL` to `verify`.
5. **Check `TRUST_PROXY`:** send a wrong login and look for `login failed` in the log. The `ip` must be your own. If it belongs to a proxy, the number is too low and all visitors share one rate limit. Do not set it higher than needed, because then a visitor can invent an address.
6. Let a monitor ask `GET /api/ready`. It answers 503 when the database is silent or the match has stopped.

## AI usage log

I used Claude (Claude Code) throughout, from the plan to the tests. This is where it helped, and where its output was wrong.

| Date | What the AI did | What was wrong, rejected or changed | How it was checked |
|---|---|---|---|
| Dec 21 | Planned the architecture, data model and tests | Free plans of Neon and Upstash rejected: their quotas do not last for a match that never stops | Provider documentation, and the quotas calculated by hand |
| Dec 22 | Fact sheet, number guard, commentary, "Ask" | Its rule "numbers the fan typed are allowed" let "say Rao scored 200" through. Dropped | 20 questions with worked-out answers, run with a faithful model, with none, and with one that invents numbers. With the guard switched off, 17 tests fail |
| Dec 22 | Found out why balls came late on the live link | Its smaller connection pool made fans drop. The replay loop was fixed instead | 50 clients on the live link: p95 from 1,358 to 325 ms |
| Dec 25 | Audited the code and fixed what it found | Its first replay from memory froze the server for 3.3 s with 200 fans. It also wanted to drop the check on common passwords, which stayed | A failing test before each fix. 50 predictions at once: longest wait for a ball from 14.9 to 2.7 s |
| Dec 25 | Kept the match going through a deploy | It blamed `npm start` without proof, so the fix does not rely on that. A second fix worked locally but not on Render, whose network holds requests back | Ten deploys with a distant database: at most 2.8 s between two balls. A connected fan still waits about 14 s |
| Dec 25 | Voice, wicket notifications, protection of the tables | Its first migration locked all tables at once and failed in 3 of 60 tries | 400 runs against a busy server without a failure, and real alerts in Chrome |
| Dec 25 | Designed the page again | The first preview was rejected as too plain and too busy. Two faults were found by looking at the page, not by a test | All tests after every step, axe on every page in light and dark |
| Dec 26 | Second audit, then 44 fixes | It asked for a limit of 600 requests a minute for each address, which would lock out 26 people behind one mobile network. Now 3,000. It also reported that the live AI was off, which was wrong: commentary asks the model only while somebody watches | 100 visitors with a distant database: median answer from 6.6 to 0.12 s. New browser tests found a lost chat message that the audit had missed |
| Dec 26 | Removed the planning documents and tidied the folders | | The built page is the same, byte for byte, after reformatting |
