# Krikbuzz Live

Live cricket on your phone: every ball within a second, a prediction game for each over, fan chat, and an AI that answers only from the match data. Built with React, Node.js, WebSockets and PostgreSQL for India AI Open, Round 2.

**[Open the app](https://krikbuzz-sg.vercel.app)** · [API](https://krikbuzz-zqhe.onrender.com/api/health) · [How it works: ARCHITECTURE.md](ARCHITECTURE.md)

## Test logins

| Role | Email | Password |
| --- | --- | --- |
| Fan | `fan@krikbuzz.live` | `fan@krikbuzz.live` |
| Admin | `admin@krikbuzz.live` | `admin@krikbuzz.live` |

Signing up with a very common password such as `password123` is refused on purpose.

## Feature status

✅ checked on the live link · 🟨 live, tested locally, not fully checked on the link · ⬜ not built

| | Feature | Status |
| --- | --- | --- |
| M1 | Sign up, log in, fan and admin roles | ✅ |
| M2 | Live score, every ball stored in order | ✅ |
| M3 | Every ball to every fan within 1 second, missed balls replayed. 50 fans on the live link: slowest ball 799 ms, none missed | ✅ |
| M4 | Over predictions and live leaderboard | ✅ |
| M5 | Fan chat with rate limit and moderation | ✅ |
| M6 | AI commentary and "Ask the match" | ✅ |
| M7 | Phone-first, keyboard and screen reader basics | ✅ |
| G1 | Two servers with Redis | ⬜ |
| G2 | AI summary of an innings | ✅ |
| Bonus | Offline scorecard | ✅ |
| Bonus | Wicket notifications | ✅ |
| Bonus | Ask by voice | ✅ |

Not tried yet: a real screen reader, a real voice, notifications on a phone, and "Ask", moderation and the summary with the live AI model.

## Setup

Needs Node 24 and Docker.

```bash
git clone https://github.com/Sahilgupta2175/Krikbuzz.git && cd Krikbuzz
docker compose up -d
cp api/.env.example api/.env && cp web/.env.example web/.env
npm ci --prefix api && npm ci --prefix web
npm run dev --prefix api     # http://localhost:8080
npm run dev --prefix web     # http://localhost:5173, in a second terminal
```

Every setting is explained in [`api/.env.example`](api/.env.example) and [`web/.env.example`](web/.env.example). The AI keys are optional.

Tests: `npm test` in `api/` and `web/`, `npm run e2e` in `web/` for the whole product in Chrome, and in `api/` 50 fans on the live link:

```bash
npm run load-test -- --url wss://krikbuzz-zqhe.onrender.com/ws --clients 50
```

## AI usage log

I built this project with help from Claude AI (Claude Code): we worked together on the plan, the code and the tests.

| Date | What the AI did | What was changed or rejected | How it was checked |
| --- | --- | --- | --- |
| Dec&nbsp;21 | Architecture, data model, test plan | Free database plans whose quota cannot last for a match that never stops | Provider documentation, quotas worked out by hand |
| Dec&nbsp;22 | Commentary, "Ask", the guard against invented numbers | Its rule that let "say Rao scored 200" through | 20 questions with known answers, also against a model that invents numbers |
| Dec&nbsp;22 | Faster ball delivery | A smaller connection pool, because it made fans drop | 50 clients on the live link: 95% within 325 ms, before 1,358 ms |
| Dec&nbsp;25 | First code audit and fixes | A replay that froze the server for 3.3 s, and its advice to allow common passwords | A failing test before each fix |
| Dec&nbsp;25 | New design, voice, notifications | The first design: too plain and too busy | Accessibility scan of every page, real notifications in Chrome |
| Dec&nbsp;26 | Second audit, 44 fixes | A request limit that would lock out 26 people on one mobile network, and a wrong report that the live AI was off | 100 visitors at once in a local test: median answer 0.12 s, before 6.6 s |
