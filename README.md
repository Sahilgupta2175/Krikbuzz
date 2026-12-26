# Krikbuzz Live

> **Every ball. Every fact. Proven.**
> A mobile-first live cricket match centre: ball-by-ball scores over WebSockets with guaranteed replay, over-by-over predictions with a live leaderboard, moderated fan chat, and AI commentary and Q&A that can't invent statistics.

Built for **India AI Open, Round 2** (Full Stack Developer · Build level). Submission deadline **Sun Dec 27 2026, 23:59 IST**. Live link must stay up until **Jan 31**.

**Project status:** the match centre is [live](https://krikbuzz-sg.vercel.app). See [feature status](#feature-status) for what has been checked on the live link and what only locally. How it is built: [ARCHITECTURE.md](ARCHITECTURE.md).

---

## What we're building (in 30 seconds)

| | |
|---|---|
| **Problem** | Live score apps lag or lose updates on flaky mobile networks, and AI sports assistants confidently invent stats. |
| **Solution** | One realtime match centre where the server stores every ball with a sequence number, pushes it to every fan in under a second, replays anything missed on reconnect, and only lets the AI phrase facts that code has computed. |
| **Users** | Mobile cricket fans, play-along predictors, newcomers asking questions, screen-reader users, league admins. |
| **Stack** | React 19 + Vite + Tailwind v4 (Vercel) · Node 24 + Express 5 + `ws` (Render, always on) · PostgreSQL (Supabase) · Groq/Gemini LLMs (server-side only) |
| **Stand-out** | Visible proof: latency badge, "caught up N balls", fact chips on AI answers, number guard, DB-enforced prediction fairness, committed load-test report. |

```mermaid
flowchart LR
  SIM[Simulator<br/>ball every 2–3 s] --> DB[(Postgres<br/>sequenced balls)]
  DB --> HUB[WebSocket hub<br/>replay + live]
  HUB --> FAN[Fans: score · feed · predictions · chat]
  DB --> FACTS[Facts in code] --> AI[LLM phrases only<br/>+ number guard] --> FAN
```

---

## Documentation

| # | Document | What's inside |
|---|---|---|
| 00 | [Requirements Analysis](docs/00-requirements-analysis.md) | Every PDF requirement with IDs, scoring, ambiguities and assumptions, risks, traceability matrix |
| 01 | [Product Requirements (PRD)](docs/01-prd.md) | Vision, personas, features, user stories with acceptance criteria, MVP scope, metrics |
| 02 | [System Architecture](docs/02-system-architecture.md) | C4 diagrams, sequence diagrams (ball pipeline, **reconnect replay**, prediction lock, chat, Ask), scaling to 100k, decision log |
| 03 | [UI/UX Design](docs/03-ui-ux-design.md) | The first design, a digital scorebook. Replaced on 25 December, kept as history |
| 04 | [Technology Stack](docs/04-tech-stack.md) | Every choice with alternatives and reasoning, hosting sleep rules, costs, free tiers |
| 05 | [Database Design](docs/05-database-design.md) | ERD, full DDL, constraints, indexes, race-safe queries, retention |
| 06 | [API Design](docs/06-api-design.md) | Exact contract endpoints, request/response examples, error codes, **WebSocket protocol**, rate limits, versioning |
| 07 | [Security & Privacy](docs/07-security-privacy.md) | STRIDE threat model, RBAC, validation, secrets, AI security, DPDP-minded privacy |
| 08 | [Project Structure & Coding Standards](docs/08-project-structure-coding-standards.md) | Folder tree, patterns, naming, error handling, logging, env config, git conventions |
| 09 | [Testing & QA](docs/09-testing-qa.md) | Unit/integration/contract/E2E/a11y/load tests, edge cases, pre-submission checklist |
| 10 | [Roadmap & Execution Plan](docs/10-roadmap-execution-plan.md) | Day-by-day plan, Gantt, task estimates, critical path, cut list, risk register |
| 11 | [Hackathon Strategy](docs/11-hackathon-strategy.md) | USP, rubric alignment, demo script, **walkthrough answers**, judge Q&A, submission text |
| 12 | [AI Design & Guardrails](docs/12-ai-design-guardrails.md) | LLM gateway and budget, exact prompts, facts catalogue, **number guard**, moderation, evaluation |
| 13 | [Cricket Domain & Simulator](docs/13-cricket-domain-simulator.md) | Scoring rules, overs maths, prediction buckets, simulator model, demo loop |
| 14 | [Deployment & Operations](docs/14-deployment-operations.md) | Topology, env vars, CI/CD, monitoring, incident runbook, uptime to Jan 31 |
| 15 | [Deploy Guide](docs/15-deploy-guide.md) | **Step-by-step: Supabase, Render, Vercel, verification, troubleshooting** |
| 16 | [UI Build Spec](docs/16-ui-build-spec.md) | The build document of the first design. Replaced on 25 December, kept as history |
| UI | [Design specification](docs/KRIKBUZZ-UI-UX-DESIGN-SPECIFICATION.md) | **The design as built:** principles, navigation, colours, type, 36 components, every screen and state, motion, accessibility. With the [colours](docs/KRIKBUZZ-COLOR-PALETTES.md), a [clickable preview](docs/ui-prototype/index.html) and the [plan it was built from](docs/superpowers/plans/2026-12-25-ui-redesign.md) |

Conventions used in all docs: **[PDF]** = requirement from the brief · **[REC]** = our recommendation · **[ASM]** = assumption to confirm.

---

## Feature status

| ID | Feature | Status |
|---|---|---|
| FND | Foundation: `/api/health`, web shell, CI, secret scan | ✅ Live |
| M1 | Auth and roles (fan/admin, server-enforced) | 🟨 Deployed; anonymous requests are refused on the link. Login and the fan 403 are tested locally, not yet on the link |
| M2 | Live feed, sequenced balls, correct scoreboard | ✅ Live; balls checked in order with none repeated |
| M3 | Realtime WebSocket fan-out ≤ 1 s + reconnect replay | ✅ Live. [50-client load test on the link](docs/reports/load-2026-12-22-live.md): p95 325 ms, max 475 ms, no missed or repeated balls ([local run](docs/reports/load-2026-12-22-local.md)) |
| LIVE | Matches page and live match centre | ✅ Live |
| M4 | Over predictions, locking, scoring, live leaderboard | 🟨 Deployed; the leaderboard answers on the link. Locking and scoring are tested locally, not yet on the link |
| M5 | Fan chat, 5 msgs/10 s rate limit, moderation (422) | 🟨 Deployed; tested locally (word list plus optional LLM moderation), limit and block not yet checked on the link |
| M6 | AI commentary per ball + grounded "Ask the match" | 🟨 Deployed. Facts are computed in code, a guard checks the LLM's numbers, names and claims, and templates answer without it; 20-question golden set. Ask checked on the link, for the match and for one over. Commentary by a real model checked on the link on Dec 26; Ask with the model not yet |
| M7 | Responsive, accessible UI with loading/empty/error states | ✅ Checked on the link at phone and desktop width: no sideways scrolling. axe (contrast included) finds nothing in the settled pages; the unlabelled loading blocks it found are fixed. Not yet tried with a real screen reader |
| BOOK | Over chart with the story of every over, full scorecard, chase comparison, "since you left", share the score, ask about one over | ✅ Live. Sharing an over in chat needs a login: tested locally, not yet on the link |
| SIM | Always-live `demo` match + admin simulate | 🟨 The demo match ticks on the link; admin step tested locally |
| G1 | Redis pub/sub hub across 2 instances | ⬜ Optional, not built |
| G2 | AI innings summary with 3 highlights | 🟨 Built; the card shows on the link. Not yet verified with a real model |
| B2 | Offline PWA scorecard (bonus) | ✅ Live: installable, and the last scorecard stays readable offline. Offline behaviour checked in Chrome with the servers stopped |
| B3 | Voice "Ask the match" (bonus) | 🟨 Built: a microphone button in Ask writes the spoken question into the box, and you press Ask. Tested with a fake recogniser, not yet with a real voice. Needs Chrome, Edge or Safari, or Firefox from version 160 on a computer; elsewhere the button is hidden |
| B1 | Wicket push notifications (bonus) | 🟨 Built: the switch "Wicket alerts" in the account menu sends a notification for each wicket for one hour, also with the page closed. Needs a login. Live, but tested with real alerts only to Chrome on a local copy, not yet from the link or on a phone. On an iPhone it needs the app on the Home Screen |

Legend: ⬜ not built · 🟨 built, not fully checked on the link · ✅ checked on the live link

---

## Live links

| | URL |
|---|---|
| Web (live link) | https://krikbuzz-sg.vercel.app |
| API | https://krikbuzz-zqhe.onrender.com |
| Health | `GET <api>/api/health` → `{"status":"ok"}` |

## Test logins

| Role | Email | Password |
|---|---|---|
| Fan | `fan@krikbuzz.live` | *the value of `SEED_FAN_PASSWORD` on the live API, to be published here* |
| Admin | `admin@krikbuzz.live` | *the value of `SEED_ADMIN_PASSWORD` on the live API, to be published here* |

These are intentional public demo accounts [PDF]. The admin account can only start, stop or step simulations ([security notes](docs/07-security-privacy.md#5-api-and-websocket-security)).

**Your own account:** `POST /api/auth/signup` with `email`, `name` and a `password` of 8 to 72 characters, for example `s3cure-pass`. **Very common passwords such as `password123` are refused on purpose**, with `400 VALIDATION_ERROR` and "This password is too common". If a test script signs up, give it a less common one.

## Repository layout

```
api/    backend: Node 24 + Express 5: REST, WebSocket hub and simulator
web/    frontend: React 19 + Vite + Tailwind v4
docs/   planning and design documents
.github/workflows/   ci.yml: lint, typecheck, tests, build, browser journeys, gitleaks. daily.yml: check of the live service
```

## Setup

```bash
# prerequisites: Node 24 and Docker (for the local Postgres)
git clone https://github.com/Sahilgupta2175/Krikbuzz.git && cd Krikbuzz
docker compose up -d                       # local Postgres (dev + test databases)
cp api/.env.example api/.env && cp web/.env.example web/.env
npm ci --prefix api && npm ci --prefix web
npm run dev --prefix api                   # http://localhost:8080/api/health
npm run dev --prefix web                   # http://localhost:5173
```

Checks (each app): `npm run lint`, `npm run typecheck`, `npm test`, `npm run coverage`, `npm run build`.
The whole product in Chrome (from `web/`): `npm run e2e`.
Environment variables are documented in [docs/14 §3](docs/14-deployment-operations.md#3-environment-variables).

Checks against a deployment (from `api/`):

```bash
npm run live-check -- --url https://krikbuzz-zqhe.onrender.com   # set SEED_FAN_PASSWORD / SEED_ADMIN_PASSWORD for the login checks
npm run load-test -- --url wss://krikbuzz-zqhe.onrender.com/ws --match demo --clients 50 --chaos
```

---

## AI usage log

The brief scores "AI judgment", so this log records where AI helped and how its output was checked.

| Date | Tool | Task | What was accepted | What was changed / rejected | How it was verified |
|---|---|---|---|---|---|
| Dec 21 | Claude (Claude Code) | Read the brief PDF and draft the full planning docs (`docs/`) | Structure, architecture, data model, test plan, roadmap | Rejected Neon free (100 CU-h/month can't cover 24×7 writes) and Upstash free (500K commands/month can't cover 24×7 pub/sub). Replay design uses subscribe-before-query to avoid a race. | Checked provider docs for sleep and quota rules. Did the quota maths by hand. Palette contrast computed with a script. **Pending human review.** |
| Dec 22 | Claude (Claude Code) | Built the AI backend: fact sheet, number guard, templates, commentary queue, Ask the match | Pure `facts.ts`, `number-guard.ts`, `templates.ts`; LLM only phrases facts | Dropped the design's "numbers the fan typed are allowed" rule (it let "say Rao scored 200" through). Found and fixed a hole where stripping `*` from an LLM line hid `f*cking` from the word list, and extended the word list to catch it. | 20-question golden set run three ways (faithful LLM, no LLM, LLM that invents numbers). Turned the guard and the override refusal off one at a time: 17 and 8 tests failed, then restored. Every expected number worked out by hand. |
| Dec 22 | Claude (Claude Code) | Load-tested the live link, then fixed latency and repeated balls | Each ball written by one SQL function; a lease so only one server bowls; a separate writer connection | A smaller connection pool made fans drop, so the replay loop was fixed instead of raising the pool back | Live before: p95 1358 ms. After: p95 325 ms, max 475 ms, no missed or repeated balls ([report](docs/reports/load-2026-12-22-live.md)) |
| Dec 22 | Claude (Claude Code) | Script for the pre-submission checks on the live link | `npm run live-check` | The first version only ran with server settings present; fixed | Tested against a real local server; the checks that need no login run on the live link |
| Dec 22 | Claude (Claude Code) | Rebuilt the whole interface as a digital scorebook from a written design prompt and an HTML reference; added the over chart, scorecard, comparison, since-you-left, over sharing and over-scoped Ask | Over, batting and bowling figures computed in the browser with the API's own scoring rules; headlines picked by rules from the deliveries, no model | Rejected win probability and invented colour commentary: the data cannot support them. A shared over carries only a reference, because figures typed into a message could be faked. Voice and push notifications left out | 21 headline cases and a scorecard worked out by hand in tests; axe with contrast in Chrome, which found wrong names on the chart's buttons (fixed). Real Chrome also showed a crash that the simulated browser in the tests had hidden (fixed, and an error page added) |
| Dec 25 | Claude (Claude Code) | Audited the project ([reports](docs/audit/01-EXECUTIVE-SUMMARY.md)), then fixed the most serious findings: a crash when the database drops a connection, a feed that stalled when many fans predict or reconnect at once, Ask answering about people who are not in the match, and a word list that blocked "SIX !!!" | Predictions checked and stored by one SQL function; replays served from memory; Ask without a model answers only when it understands every word | The first in-memory replay was fast but froze the server for 3.3 s with 200 fans, so replays now take turns. Added no new dependency | A failing test before each fix. Same bursts before and after, on a local database slowed to the real distance: 50 predictions at once 14.9 s without a ball, now 2.7 s; 500 reconnects 47 s, now 0.9 s. On the live link, 50 joining at once took up to 5.9 s, now up to 2.9 s, most of it opening the connection. Reading the live settings also showed that the audit had the region and plan wrong; corrected |
| Dec 25 | Claude (Claude Code) | Fixed four more findings of the audit: requests that hung when the database did not answer, logged-in fans whose polling held up the match, commentary that described shots nobody recorded, and a guard that checked only numbers | Time limits with a clear 503; the page uses the pushed standings instead of polling; a guard on names and claims | The audit had understated the polling problem: the simulator itself waited behind the fans. A check on 78,872 true sentences showed that the guard read "1 six" as the number 6 and would have thrown away good answers; fixed | A failing test before each fix. On a local database slowed to the real distance, 100 fans who all predict: longest time without a ball 19.5 s, now 2.8 s. The audit's five false sentences are all refused. Not tested with a real model |
| Dec 25 | Claude (Claude Code) | Fixed two more findings of the audit: signups that held up the balls, and matches an admin started that froze after a restart but still said "Live". Explained the rule on common passwords | The native `bcrypt` package instead of `bcryptjs`; one new column that remembers a started match; "Paused" judged by the time of the last ball | It recommended dropping the check on common passwords. I kept it. npm removed 557 needed lines from the lock file, so only the real change was put back by hand | A failing test before each fix. 50 signups at once: a ball up to 5.0 s late, now 31 ms, on a laptop. Real servers killed and restarted: frozen at ball 4 before, goes on after 8.6 s now |
| Dec 25 | Claude (Claude Code) | Built voice for Ask with the browser's own speech recognition, tests first | The spoken question is never sent by itself, so a misheard one can be corrected. No new package and no change to the API | It first put the Escape key on the form. The linter refused that, and Safari would have ignored it, because it does not focus a clicked button. The key is now caught on the page | 14 new tests with a fake recogniser, and a look at 390 and 320 px against a local server. **Not yet tried with a real voice** |
| Dec 25 | Claude (Claude Code) | Built wicket notifications (bonus B1), tests first | Standard Web Push with the `web-push` package; the ball never waits for an alert; alerts end after one hour, because the demo match never does | The plan had three new environment variables for the keys. The signing key is now derived from the existing `JWT_SECRET`, so there is nothing to set. It accepts only the push services of real browsers, because the server calls that address itself. npm again removed 550 needed lines from the lock file; only the real change was put back | 46 new tests. Real alerts through Google's push service to Chrome on a local copy, also with the match page closed. That run showed that the first switch-on takes 29 s in a new browser without a word on the page, so the page now says so. **Not yet tried on a phone** |
| Dec 25 | Claude (Claude Code) | Closed the older database tables to Supabase's own public API (Row Level Security), a gap its audit had missed | One migration and a test that fails for any table without the lock | Its first version locked all tables in one transaction. Tried against a busy server, that blocked the server for about a second and failed 3 of 60 times, so each table now has its own transaction | A database role with all rights reads 0 rows. 400 runs against a busy local server: 0 failures. **Not checked:** whether that API was open on the live project |
| Dec 25 | Claude (Claude Code) | Removed the pause of about 10 s in the ball feed at every deploy, tests first | A server that starts takes the match over at once; the database refuses the old server's next ball, so two never bowl | It first blamed `npm start` for swallowing the stop signal. That was never proven, so the fix does not depend on a signal. Its first version could bowl a ball too early if the takeover hit the moment a ball was stored; a test showed it. A laptop on the same database never takes the live match | Real servers, the old one killed: longest pause 2.8 s in 9 runs, 8.9 s before, no ball missing or doubled. On the live link 3.4 s instead of 9.5 to 9.9 s, but a connected fan still saw nothing for 14.6 s |
| Dec 25 | Claude (Claude Code) | The page notices by itself when the live feed goes silent, tests first | After 5 s without a message it asks over REST for newer balls and reconnects only if there are any, so a paused match causes no reconnects | Its earlier local test missed this, because there is no Render network in between: the server was gone and the browser was told 11 s later. The new test copies that delay | Old and new page side by side in a real browser through three deploys: frozen for 5.4 to 6.8 s instead of 11.9 to 14.9 s. 80 s of pause: four small requests, no reconnect. **At the next live deploy it did not help:** the score still froze for about 14 s, because Render's network held the page's request back too, which the test had not copied |
| Dec 25 | Claude (Claude Code) | The new server's first ball after a deploy is no longer late, tests first | It loads the match and opens its writing connection before it takes the match, while the old server still bowls | Its earlier test had the database next door, so it reported 2.8 s where the live link then showed 3.4 s. A line with the real distance gave the same pattern as live, and only then was the cause sure | Ten deploys with the database 170 ms away: at most 2.8 s between two balls, 3.5 to 4.0 s before. On the live link 2.8 s, 3.4 s before |
| Dec 25 | Claude (Claude Code) | Designed the whole interface again (Almond & Oxblood) and rebuilt it in steps, each with its tests first: one score panel, a chart of runs each over, five destinations, a landing page, light and dark, three seconds to take a prediction back, a 3D ball that rolls with every delivery and tells the innings on the landing page | A clickable preview was judged before any app code changed; the live connection, the stores and the scoring rules stayed as they were | The first preview was rejected as too plain and too busy at once. The specification promised a list of batters yet to bat, which the API never sends. The chat composer covered the newest message, and with the live match an over with a wide made the page jump: both found by looking at the page and not by a test. Building the 3D ball froze the page for a second, so it moved into a worker | The complete test suite after every step (424 tests before, 501 after); an axe scan of every page in light and dark; every page looked at, and the live match watched for ten minutes through a read-only copy. Still to do: a real phone, Safari and a screen reader |
| Dec 26 | Claude (Claude Code) | Improved the interface from a list the owner wrote after using it, tests first: light or dark and an account menu in the top bar, with wicket alerts, settings and match control inside it and nothing but "Log in" for a guest, settings on a page of their own, the ball as browser icon, room between words and card at the end of the landing story, "Share" beside the score instead of a copy icon | One menu instead of a row of buttons, after the owner had tried both; alerts end at log out, because the switch is gone then; words and card of the last picture are placed as one group, so they cannot meet | At 320 px the first version of the bar ran into the logo, and its icon-only link for the scorer had no name for a screen reader: found by measuring every width and role. The new parts took the first download over its limit, so the lower half of the landing page now loads later | The complete test suite (501 tests before, 547 after); the bar measured at nine widths for guest, fan and admin; the end of the story at 14 window sizes; an axe scan of every page and the open menu, light and dark |
| Dec 26 | Claude (Claude Code) | Second audit, of the whole code base ([report](codebase-audit/2026-12-26/REPORT.md)), then the fixes ([what became of each finding](codebase-audit/2026-12-26/FIXES.md)) | One database query for all who ask the same thing at once; names moderated like chat; an account can be deleted; `/api/ready` for the monitor; three journeys in a real browser | The audit asked for a limit of 600 requests a minute per address. That would have locked out 26 people behind one mobile network, so it is 3,000. A first version of the new limit test passed with the wrong value and was rewritten. The browser journeys then found a lost chat message that the audit had missed | Every change of behavior has a test that failed first. 100 visitors with a distant database: median reply 116 ms, before 6.6 s |

---

## Repository rules (from the brief)
- Public repo, created after Dec 21 00:00, **commits every day Dec 21–27**.
- **No secrets** in the repo or its history (`.env` is git-ignored, gitleaks runs in CI).
- Required endpoints and names kept **exactly** ([API doc](docs/06-api-design.md)).
- [`ARCHITECTURE.md`](ARCHITECTURE.md): the system as built (diagrams, data model, trade-offs, known issues).
