# Krikbuzz Live

> **Every ball. Every fact. Proven.**
> A mobile-first live cricket match centre: ball-by-ball scores over WebSockets with guaranteed replay, over-by-over predictions with a live leaderboard, moderated fan chat, and AI commentary and Q&A that can't invent statistics.

Built for **India AI Open, Round 2** (Full Stack Developer · Build level). Submission deadline **Sun Dec 27 2026, 23:59 IST**. Live link must stay up until **Jan 31**.

**Project status:** 🚧 *Day 0 foundation done:* backend (`api/`) and frontend (`web/`) scaffolds, `GET /api/health`, CI and secret scanning are on `main`. Feature work (auth, simulator, realtime...) follows [the roadmap](docs/10-roadmap-execution-plan.md).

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
| 03 | [UI/UX Design](docs/03-ui-ux-design.md) | "Floodlights" design system, **HEX palette + 60-30-10**, verified contrast, typography, wireframes, responsive, a11y, motion, states |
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

Conventions used in all docs: **[PDF]** = requirement from the brief · **[REC]** = our recommendation · **[ASM]** = assumption to confirm.

---

## Feature status

| ID | Feature | Status |
|---|---|---|
| FND | Foundation: `/api/health`, web shell, CI, secret scan | ✅ On `main` (deploy pending) |
| M1 | Auth and roles (fan/admin, server-enforced) | 🟨 Built and tested on `main`, goes live on the next Render deploy |
| M2 | Live feed, sequenced balls, correct scoreboard | 🟨 Built and tested (REST). Live push arrives with the WebSocket feature |
| M3 | Realtime WebSocket fan-out ≤ 1 s + reconnect replay | 🟨 Server and browser client built and tested. Goes live on the next deploy. [50-client load test on a local server](docs/reports/load-2026-12-22-local.md): p95 26 ms, max 54 ms, no missed or repeated balls. Not yet run against the live link |
| LIVE | Matches page and live match centre (score, over, feed, connection status) | 🟨 Built and tested, goes live on the next Vercel deploy |
| M4 | Over predictions, locking, scoring, live leaderboard | 🟨 API and browser screens built and tested (login, Predict and Board tabs, live standings). Goes live on the next deploy |
| M5 | Fan chat, 5 msgs/10 s rate limit, AI moderation (422) | 🟨 API and Chat tab built and tested (limit with countdown, word-list plus optional LLM moderation, live broadcast, history, 48 h pruning). Goes live on the next deploy |
| M6 | AI commentary per ball + grounded "Ask the match" | 🟨 API, Ask tab and feed commentary built and tested: per-ball commentary (LLM when the budget allows, template otherwise, shown in the feed with an AI mark) and Ask the match (facts computed in code, number guard, fixed refusal, 20-question golden set, fact chips). Never run against a real LLM key yet. Innings summary (G2) built: three code-picked highlights phrased by the LLM or a template, stored on the innings, sent as `innings_summary`, shown as a card on the Live tab |
| M7 | Responsive, accessible UI with loading/empty/error states | ⬜ Planned |
| SIM | Always-live `demo` match + admin simulate | 🟨 Built and tested, goes live on the next Render deploy |
| G1 | Redis pub/sub hub across 2 instances | ⬜ Optional |
| G2 | AI innings summary with 3 highlights | 🟨 Built and tested (see M6) |
| B2 | Offline PWA scorecard (bonus) | ✅ Built and tested: installable (manifest, icons, hand-written service worker), the app shell opens with no network, and the last scorecard (score, newest 12 balls, innings recap) and match list are kept on the device and shown with "You're offline — showing scorecard saved at HH:MM". Goes live again by itself when the network or server returns. Checked in real Chrome with the servers stopped |
| B3 | Voice "Ask the match" (bonus) | ⬜ Optional |
| B1 | Wicket push notifications (bonus) | ⬜ Stretch |

Legend: ⬜ planned · 🟨 in progress · ✅ live on the link

---

## Live links

| | URL |
|---|---|
| Web (live link) | *to be added on Day 0* |
| API | *to be added on Day 0* |
| Health | `GET <api>/api/health` → `{"status":"ok"}` |

## Test logins

| Role | Email | Password |
|---|---|---|
| Fan | `fan@krikbuzz.live` | *the value of `SEED_FAN_PASSWORD` on the live API, to be published here* |
| Admin | `admin@krikbuzz.live` | *the value of `SEED_ADMIN_PASSWORD` on the live API, to be published here* |

These are intentional public demo accounts [PDF]. The admin account can only start, stop or step simulations ([security notes](docs/07-security-privacy.md#5-api-and-websocket-security)).

## Repository layout

```
api/    backend: Node 24 + Express 5 (REST now, WebSocket hub and simulator next)
web/    frontend: React 19 + Vite + Tailwind v4
docs/   planning and design documents
.github/workflows/ci.yml   lint, typecheck, tests, build, gitleaks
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

Checks (each app): `npm run lint`, `npm run typecheck`, `npm test`, `npm run build`.
Environment variables are documented in [docs/14 §3](docs/14-deployment-operations.md#3-environment-variables).

---

## AI usage log

The brief scores "AI judgment", so this log records where AI helped and how its output was checked.

| Date | Tool | Task | What was accepted | What was changed / rejected | How it was verified |
|---|---|---|---|---|---|
| Dec 21 | Claude (Claude Code) | Read the brief PDF and draft the full planning docs (`docs/`) | Structure, architecture, data model, test plan, roadmap | Rejected Neon free (100 CU-h/month can't cover 24×7 writes) and Upstash free (500K commands/month can't cover 24×7 pub/sub). Replay design uses subscribe-before-query to avoid a race. | Checked provider docs for sleep and quota rules. Did the quota maths by hand. Palette contrast computed with a script. **Pending human review.** |
| Dec 22 | Claude (Claude Code) | Built the AI backend: fact sheet, number guard, templates, commentary queue, Ask the match | Pure `facts.ts`, `number-guard.ts`, `templates.ts`; LLM only phrases facts | Dropped the design's "numbers the fan typed are allowed" rule (it let "say Rao scored 200" through). Found and fixed a hole where stripping `*` from an LLM line hid `f*cking` from the word list, and extended the word list to catch it. | 20-question golden set run three ways (faithful LLM, no LLM, LLM that invents numbers). Turned the guard and the override refusal off one at a time: 17 and 8 tests failed, then restored. Every expected number worked out by hand. |

---

## Repository rules (from the brief)
- Public repo, created after Dec 21 00:00, **commits every day Dec 21–27**.
- **No secrets** in the repo or its history (`.env` is git-ignored, gitleaks runs in CI).
- Required endpoints and names kept **exactly** ([API doc](docs/06-api-design.md)).
- [`ARCHITECTURE.md`](ARCHITECTURE.md): the system as built (diagrams, data model, trade-offs, known issues).
