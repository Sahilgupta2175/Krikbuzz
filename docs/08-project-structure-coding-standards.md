# 08 · Project Structure and Coding Standards

Tags: **[PDF]** · **[REC]**. Goal: a judge in a 20-minute walkthrough can find any requirement's code in **one hop** [PDF: walkthrough is half the score].

---

## 1. Repository layout (single repo, two apps, no workspace tooling) [REC]

```
krikbuzz-live/
├── README.md                    # setup, .env.example, test logins, feature status, AI usage log [PDF]
├── ARCHITECTURE.md              # diagram, data model, trade-offs [PDF] (condensed from docs/02, 05)
├── docs/                        # this documentation set
├── .github/workflows/ci.yml     # lint, typecheck, tests, gitleaks
├── .gitignore                   # .env*, !.env.example, node_modules, dist, coverage, playwright-report
├── docker-compose.yml           # local postgres (+ redis for G1)
│
├── api/                         # Node 24 + Express 5 + ws
│   ├── package.json
│   ├── tsconfig.json
│   ├── .env.example
│   ├── migrations/
│   │   ├── 001_init.sql
│   │   └── … 008_push_subscriptions.sql
│   ├── src/
│   │   ├── server.ts            # boot: env → migrate → seed? → http + ws → simulator
│   │   ├── app.ts               # express app (middleware + routers + error handler)
│   │   ├── config/env.ts        # zod-validated env
│   │   ├── db/
│   │   │   ├── pool.ts          # pg pools (one for balls, one for everything else)
│   │   │   ├── migrate.ts       # advisory-locked runner
│   │   │   └── seed.ts
│   │   ├── lib/
│   │   │   ├── errors.ts        # AppError + error handler (envelope)
│   │   │   ├── logger.ts        # pino
│   │   │   └── validate.ts      # zod → 400 helper
│   │   └── modules/
│   │       ├── auth/            # auth.routes.ts, auth.service.ts, auth.middleware.ts, auth.schemas.ts, users.repo.ts
│   │       ├── matches/         # matches.routes.ts, matches.repo.ts, balls.service.ts, balls.repo.ts,
│   │       │                    # scoreboard.ts (PURE), serializers.ts
│   │       ├── simulator/       # engine.ts (PURE, seeded rng), runner.ts (loop), squads.ts, rng.ts
│   │       ├── realtime/        # hub.ts, ws-server.ts, replay.ts  ← W1 walkthrough
│   │       ├── predictions/     # predictions.routes.ts, predictions.service.ts, buckets.ts (PURE), leaderboard.ts
│   │       ├── chat/            # chat.routes.ts, chat.service.ts, rate-limiter.ts (PURE), moderation.ts, wordlist.ts
│   │       ├── ai/              # llm-client.ts, budget.ts, commentary.ts, templates.ts,
│   │       │                    # facts.ts (PURE), ask.ts, number-guard.ts (PURE) ← W2 walkthrough, summary.ts
│   │       ├── admin/           # simulate.routes.ts
│   │       ├── push/            # push.routes.ts, push.service.ts (sends the wicket alerts), push.repo.ts
│   │       ├── status/          # health.routes.ts, status.routes.ts
│   │       └── maintenance/     # retention.ts (scheduled jobs)
│   ├── test/
│   │   ├── unit/                # *.test.ts for PURE modules
│   │   ├── integration/         # replay-race, prediction-lock-race, scoring tx (real Postgres)
│   │   └── contract/            # one file per contract endpoint; runs local or BASE_URL
│   └── scripts/
│       ├── ws-load-test.ts      # 50+ clients, latency, order, reconnect chaos [PDF]
│       └── contrast.py          # palette contrast check
│
└── web/                         # React 19 + Vite + Tailwind v4
    ├── package.json
    ├── .env.example             # VITE_API_URL, VITE_WS_URL (public only)
    ├── index.html
    ├── vite.config.ts
    ├── sw/sw.js                 # hand-written service worker
    ├── vercel.json              # SPA rewrite + security headers/CSP
    ├── public/                  # icons, manifest assets
    ├── src/
    │   ├── main.tsx, App.tsx    # routes, page-level error boundary
    │   ├── styles/              # index.css: design tokens + base; components.css: what each part looks like; landing.css
    │   ├── types/api.ts         # wire types (mirror of docs/06)
    │   ├── lib/
    │   │   ├── api.ts           # fetch wrapper: base URL, bearer, error envelope → ApiError
    │   │   ├── live-client.ts   # WebSocket: since, backoff, dedupe, gap-fill
    │   │   ├── innings.ts       # overs, batting and bowling figures from the balls
    │   │   ├── story.ts, situation.ts  # the words: an over's headline, where the match stands
    │   │   ├── over-ref.ts      # one over in the address bar and in chat
    │   │   └── offline-snapshot.ts
    │   ├── stores/              # live-match, chat, ask, auth, settings (zustand)
    │   ├── components/          # Banner, EmptyState, Skeleton, BallMark, Segments, Sheet, Composer…
    │   ├── features/
    │   │   ├── matches/  live/  scorecard/  predict/  board/  chat/  ask/
    │   └── pages/               # LandingPage, MatchCentrePage, AuthPage, MePage, AdminPage, NotFoundPage
    └── test/                    # Vitest + Testing Library + axe
```

**Why no npm workspaces / shared package:** Vercel and Render each build one folder with zero monorepo config. The server sends computed `score`, so the client needs no cricket maths. Wire types are small and guarded by contract tests. Trade-off: `web/src/types/api.ts` is maintained by hand.

---

## 2. Architectural patterns

| Pattern | Applied as |
|---|---|
| **Modular monolith** | Feature modules under `api/src/modules/*`, each with routes/service/repo |
| **Layered** | `routes` (HTTP, validation, auth) → `service` (rules, transactions) → `repo` (SQL). Routes never write SQL. |
| **Functional core, imperative shell** | Pure modules (`scoreboard`, `buckets`, `rate-limiter`, `engine`, `facts`, `number-guard`) take data and return data. Services do the I/O. |
| **Publish/subscribe** | `hub.publish(matchId, msg)` decouples producers (balls, chat, AI) from sockets. Swappable for Redis (G1). |
| **Ports/adapters (light)** | `llm-client` interface with Groq/Gemini/template implementations. `hub` interface with local/Redis implementations. |
| **Fail-soft AI** | Every AI call has a timeout, a budget check and a deterministic fallback |
| **Feature-sliced frontend** | `features/<name>/` holds components + hooks + queries for one feature |

---

## 3. Naming conventions

| Thing | Convention | Example |
|---|---|---|
| Files (TS) | kebab-case | `live-client.ts`, `number-guard.ts` |
| React components | PascalCase file and export | `PredictionCard.tsx` |
| Hooks | `use` + PascalCase | `useLiveMatch`, `usePredictMutation` |
| Variables/functions | camelCase, verbs for functions | `recordBall`, `scoreOver`, `bucketFor` |
| Types/interfaces | PascalCase, no `I` prefix | `BallMessage`, `ScoreSnapshot` |
| Constants | UPPER_SNAKE | `CHAT_LIMIT = 5`, `CHAT_WINDOW_MS = 10_000` |
| DB tables/columns | snake_case plural tables | `balls.over_no`, `chat_messages` |
| JSON fields | snake_case (D12) | `ball_in_over` |
| Error codes | UPPER_SNAKE | `OVER_LOCKED` |
| Env vars | UPPER_SNAKE, `VITE_` prefix only for public web vars | `JWT_SECRET`, `VITE_API_URL` |
| Tests | `<unit>.test.ts`, e2e `*.spec.ts` | `scoreboard.test.ts` |
| Branches | `feat/…`, `fix/…`, `chore/…`, `docs/…`, `test/…` | `feat/ws-replay` |

---

## 4. Coding standards and best practices

### 4.1 TypeScript
- `"strict": true`, `noUncheckedIndexedAccess`, `noImplicitOverride`. No `any` (use `unknown` + zod).
- `type` for data shapes. Discriminated unions for WS messages (`type: 'ball' | 'commentary' | …`).
- No default exports (except React lazy routes). Named exports aid grep in walkthroughs.
- Pure functions get explicit return types.

### 4.2 Backend
- **Every** route validates input with zod before touching services.
- **Every** multi-statement write is one SQL function (`record_ball`, `place_prediction`), so it is atomic and costs one round trip.
- Publish to the hub **after** `COMMIT` returns, never inside the transaction.
- No `await` of AI work on request/ball paths (except Ask and moderation, which have strict timeouts).
- Magic numbers become named constants at the top of the module (`BALL_INTERVAL_MIN_MS = 2000`).
- Keep functions ≤ ~40 lines. Walkthrough-critical files ≤ ~120 lines.

### 4.3 Frontend
- Data fetching only via TanStack Query hooks in `features/*/queries.ts`.
- Components don't call `fetch` directly. `lib/api.ts` is the single HTTP gateway.
- Live updates through the Zustand store selectors (`useLiveMatch(s => s.score)`), never prop-drilled.
- Every interactive element is keyboard-reachable and labelled. Lint with `jsx-a11y`.
- No inline colour literals: only tokens (`bg-surface-1`, `text-secondary`).
- Respect `prefers-reduced-motion` in every animation.

### 4.4 Comments and docs
- Comment the **why**, not the what. Example: `// subscribe BEFORE querying so a ball committed mid-query lands in the buffer`.
- Each walkthrough-critical file starts with a 3-line header: purpose, guarantee, linked doc section.

---

## 5. Reusable component strategy (frontend)

| Tier | Folder | Rule |
|---|---|---|
| Shared | `components/` | Cricket-aware but data-agnostic (`DeliveryStrip({balls})`, `Banner({kind})`) |
| Feature components | `features/<x>/` | Wire data (hooks) to composites |
| Pages | `pages/` | Layout + composition only |

State components (`Skeleton`, `EmptyState`, `Banner`) are mandatory building blocks: every feature renders **loading / empty / error** through them (M7 consistency).

---

## 6. Error handling and logging strategy

### 6.1 Backend errors
```ts
// lib/errors.ts (shape)
export class AppError extends Error {
  constructor(public status: number, public code: string, message: string, public details?: unknown) { super(message); }
}
// error handler (last middleware)
// AppError → { error: { code, message, details } } with status
// ZodError → 400 VALIDATION_ERROR with field details
// pg unique_violation (23505) on predictions_one_per_over → 409 PREDICTION_EXISTS
// anything else → 500 INTERNAL, logged with request id + stack (not returned)
```
Express 5 forwards rejected promises from async handlers to this handler automatically.

### 6.2 Frontend errors
- `lib/api.ts` converts the envelope into `ApiError { status, code, message, retryAfter? }`.
- Features map known codes to copy (`OVER_LOCKED` → "Over 18 has started — predict over 19").
- Unknown errors → toast "Something went wrong (ref ab12cd)" with the request id.
- React error boundary per tab panel + one at the root.

### 6.3 Logging (pino JSON)

| Event | Level | Fields |
|---|---|---|
| HTTP request | info | `req_id, method, path, status, ms, user_id?` (no bodies) |
| Ball recorded | debug | `match_id, seq, innings, over, ms_insert, ms_publish, subscribers` |
| WS connect/close | info | `match_id, since, replayed, ip_hash, code` |
| Prediction scored | info | `match_id, innings, over, actual_runs, scored_count` |
| Chat blocked | info | `match_id, user_id, source (llm/wordlist/cache)` (**no text**) |
| LLM call | info | `purpose, provider, model, ms, outcome (ok/timeout/429/guard_fail/fallback)` |
| Simulator error | error | `match_id, err` |

`redact`: `req.headers.authorization`, `*.password`, `*.token`, `DATABASE_URL`.

---

## 7. Environment configuration

```ts
// config/env.ts (shape)
const Env = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']),
  PORT: z.coerce.number().default(8080),
  DATABASE_URL: z.string().url(),
  JWT_SECRET: z.string().min(32),
  CORS_ORIGINS: z.string(),                      // comma-separated
  LLM_PRIMARY_BASE_URL: z.string().url(), LLM_PRIMARY_API_KEY: z.string().min(10), LLM_PRIMARY_MODEL: z.string(),
  LLM_FALLBACK_BASE_URL: z.string().url().optional(), LLM_FALLBACK_API_KEY: z.string().optional(), LLM_FALLBACK_MODEL: z.string().optional(),
  LLM_COMMENTARY_PER_MIN: z.coerce.number().default(10),
  SIM_BALL_MIN_MS: z.coerce.number().default(2000), SIM_BALL_MAX_MS: z.coerce.number().max(3000).default(2800),
  SEED_ADMIN_PASSWORD: z.string().min(8), SEED_FAN_PASSWORD: z.string().min(8),
  REDIS_URL: z.string().url().optional(),        // enables G1 mode
});
export const env = Env.parse(process.env);       // crash fast with a readable error
```
Node 24 loads `.env` with `node --env-file=.env` in dev, so there's no dotenv dependency. Production reads host env vars.

---

## 8. Git branching and commit conventions

### 8.1 Branching (trunk-based, solo-friendly)
- `main` is always deployable (auto-deploys to Vercel + Render).
- Short-lived branches `feat/<thing>` for anything > 1 hour. Merge via PR (CI must pass), squash or rebase.
- Tiny fixes may go directly to `main` **only** if CI is green locally.
- Tag `v1.0.0-submission` at submission time.

### 8.2 Commits ([Conventional Commits](https://www.conventionalcommits.org))
```
feat(realtime): replay missed balls with subscribe-buffer-flush
fix(scoreboard): no-ball does not advance legal ball count
test(predictions): reject second prediction for same over
docs: add AI usage log entry for commentary prompt
chore(ci): add gitleaks scan
```
Types: `feat, fix, test, docs, refactor, perf, chore, ci, build`. Scope = module name. Imperative mood, ≤ 72-char subject.

### 8.3 "Commits across the 5 days" plan [PDF]
**Commit and push at least 3 times per day, Dec 21–27.** Each day ends with a green `main` deployed. The git history tells the build story the judges read.

| Day | Expected commit themes |
|---|---|
| Mon 21 | `chore: scaffold`, `feat(api): health`, `chore(ci)`, `docs` |
| Tue 22 | `feat(db)`, `feat(auth)`, `feat(sim)`, `test(scoreboard)` |
| Wed 23 | `feat(realtime)`, `feat(web): live feed`, `test(realtime)` |
| Thu 24 | `feat(predictions)`, `feat(chat)`, tests |
| Fri 25 | `feat(ai)`, tests |
| Sat 26 | `feat(pwa)`, `test(contract)`, `docs` |
| Sun 27 | `fix:` polish, `docs: final README`, tag |

### 8.4 PR / self-review checklist
- [ ] Contract shapes unchanged (or additive only)
- [ ] Unit test for any new pure logic
- [ ] Loading / empty / error states for new UI
- [ ] Keyboard + label check
- [ ] No secrets, no `console.log` of user data
- [ ] README feature status / AI usage log updated if relevant
