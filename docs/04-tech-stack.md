# 04 · Technology Stack

Tags: **[PDF]** suggested by the brief · **[REC]** our pick · **[ASM]** assumption.

> **Version policy [REC]:** this doc names **major versions** only. Exact versions are pinned in `package.json` and lockfiles at scaffold time (Dec 21) and recorded in the README. That keeps the docs from going stale and avoids guessing patch numbers.
>
> **Free-tier facts were checked on Dec 21 2026** against the providers' docs (sources at the end). Pricing pages change, so re-check the two money-relevant ones (Render, Supabase) on the day you sign up.

---

## 1. Stack at a glance

| Layer | Choice | Tag |
|---|---|---|
| Language | **TypeScript** (frontend and backend) | [REC] |
| Frontend | **React 19 + Vite**, React Router, TanStack Query, Zustand, **Tailwind CSS v4** | [PDF] React/Vite + [REC] |
| PWA | Hand-written service worker | [REC] for B2 |
| Backend | **Node.js 24 LTS + Express 5 + `ws`**, one long-running process | [PDF] |
| Validation | **zod** (request bodies, env vars, LLM JSON) | [REC] |
| Database | **PostgreSQL** on **Supabase free**, accessed with **`pg`** + plain SQL migrations | [PDF] Postgres + [REC] |
| Auth | **bcrypt** + **jsonwebtoken** (HS256), role middleware | [PDF] |
| LLM | **Groq** (primary) + **Gemini** (fallback) via their **OpenAI-compatible** HTTP APIs using built-in `fetch`, plus templates | [PDF] + [REC] |
| Realtime scale (G1) | **Redis** pub/sub via `ioredis`, on Render | [PDF] Redis + [REC] host |
| Logging | **pino** + `pino-http` (JSON logs) | [REC] |
| Testing | **Vitest**, **Supertest**, **Testing Library**, **Playwright** + **@axe-core/playwright**, a custom `ws` load script | [REC] |
| Hosting | **Vercel Hobby** (web) · **Render Starter** (API, always on) · **Supabase free** (DB) | [PDF] Vercel + [REC] |
| CI/CD | **GitHub Actions** (lint, typecheck, tests, gitleaks) + Vercel/Render Git auto-deploy | [REC] |
| Monitoring | **UptimeRobot** free + `/api/status` + Render logs | [REC] |

---

## 2. Frontend

| Tech | Problem it solves | Alternatives | Why this one here |
|---|---|---|---|
| **React 19 + Vite** | Component UI, fast dev server and build | Next.js, SvelteKit | [PDF] suggests React (Vite) or Next.js. The app is a **pure client SPA** with no SEO/SSR needs. Next adds server concepts we don't use, and its serverless functions can't hold sockets anyway. Vite = simplest, fastest builds, plays to MERN skills. |
| **TypeScript** | Catches shape mismatches (ball messages, API errors) at compile time | JS + JSDoc | Contract precision is scored. Types make the walkthrough code clearer. Cost is low with Vite templates. |
| **React Router** (declarative mode) | 5 routes + tab query param | TanStack Router, wouter | Most familiar. Tiny surface used. |
| **TanStack Query** | REST caching, retries, **loading/error states** for M7 | SWR, hand-rolled `useEffect` | Built-in `isPending`/`isError` map directly onto our state matrix. Mutation states for predict/chat. |
| **Zustand** | Live match store (balls by seq, score, connection state) updated ~1/s from WS | Context + useReducer, Redux Toolkit | ~1 KB, selector subscriptions avoid re-rendering the whole tree every ball |
| **Tailwind CSS v4** | Fast, consistent styling from tokens | CSS Modules, styled-components | `@theme` maps our design tokens to utilities. No runtime CSS-in-JS cost. |
| **three.js** | The cricket ball in 3D: rolls with every delivery, and tells the innings on the landing page | A video or image sequence, plain WebGL | Loaded last, in a worker, and never part of the first download. Devices without 3D, on data saver or too slow keep a picture. |
| **Native HTML controls** | Buttons, inputs, tables, `details`, ARIA tabs written once | shadcn/ui (Radix), MUI, Headless UI | **Changed from the first plan:** the only composite widget needed is one set of tabs, about 60 lines. No component library to ship or theme. |
| **@fontsource-variable** (Anek Latin, one file for every weight and width) | Self-hosted fonts | Google Fonts CDN | Offline PWA, no third-party request, no layout shift |
| **Hand-written service worker** (`web/sw/sw.js`, stamped by a 15-line Vite plugin) | Manifest + service worker (B2) | vite-plugin-pwa | **Changed from the first plan:** the worker is about 60 lines (precache list from the build, network-first pages, cache-first static files, never touches the API), has no dependency to keep in step with Vite, and is unit-tested by running the real file against a fake worker scope |
| **Web Speech API** (browser) | Voice Ask (B3) | Whisper API | Zero cost, zero backend. Chrome, Edge, Safari and Firefox from version 160 (not on Android) support SpeechRecognition. Hidden where unsupported. |

**No WebSocket library on the client** [REC]: the native `WebSocket` + our ~120-line `LiveClient` (backoff, `since`, dedupe, gap-fill). socket.io would break the raw-WS contract (`/ws?matchId=&since=` with plain JSON frames).

---

## 3. Backend

| Tech | Problem it solves | Alternatives | Why |
|---|---|---|---|
| **Node.js 24 LTS** | Runtime | Bun, Deno | LTS, host support everywhere, built-in `fetch`, `--env-file`, `node:test`. (Node 26 is also LTS by now. Use it only if Render's builder supports it on day 1.) |
| **Express 5** | HTTP routing, middleware | Fastify, Hono | [PDF]. Familiar. Express 5 forwards async errors to the error handler natively, so no wrapper is needed. |
| **`ws`** | WebSocket server on the same HTTP server | socket.io, uWebSockets.js | [PDF] names `ws`. Raw protocol matches the contract. Battle-tested. Enough for thousands of sockets. |
| **zod** | Validate bodies, query params, env, LLM JSON outputs | Joi, ajv | One lib for runtime validation + TS types |
| **pg** (node-postgres) | DB driver + pool | Prisma, Drizzle, Knex | **Explicit SQL** for the parts judges will ask about (seq allocation, `FOR SHARE` lock, `ON CONFLICT`). Fewest moving parts. No codegen. |
| SQL migrations (numbered `.sql` + 40-line runner with advisory lock) | Schema versioning | node-pg-migrate, Prisma Migrate | Transparent and dependency-free |
| **bcrypt** | Password hashing (cost 12) | `bcryptjs`, argon2 | [PDF] bcrypt. The native package hashes on other threads. The first version used `bcryptjs`, which held up the balls for 5 s when 50 fans signed up at once. Version 6 brings ready-built binaries, so nothing is compiled on the host. |
| **jsonwebtoken** | JWT sign/verify, algorithm pinned to HS256 | jose | Simple, ubiquitous. `jose` is fine too. |
| **helmet**, **cors** | Security headers, origin allow-list | manual | Standard, tiny |
| **express-rate-limit** | IP limits for auth/ask | custom | Well known. The **chat** limiter is custom because its exact semantics are scored and unit-tested. |
| **pino / pino-http** | Fast structured logs, request ids, redaction | winston, morgan | JSON logs readable on Render. `redact` hides tokens/passwords. |
| **ioredis** (G1 only) | Redis pub/sub + rate-limit store | node-redis | Stable pub/sub API |
| **web-push** (B1) | Signs and encrypts the wicket alerts | FCM, own code | Standards-based, no Google account needed. The encryption is not something to write ourselves |
| **tsx** (dev) / **tsc** (build) | Run TS in dev, compile for prod | ts-node, esbuild | Simple. Prod runs plain `node dist/server.js`. |

**Not used, on purpose [REC]:** a message queue (BullMQ). The AI queue is an in-process async queue with concurrency 2. For 100k fans it becomes BullMQ/Redis ([02 §7.3](02-system-architecture.md#73-what-breaks-first-at-100000-fans-w3-answer-pdf)). No ORM. No GraphQL. No microservices.

---

## 4. Database selection

| Option | Fit | Verdict |
|---|---|---|
| **Supabase Postgres (free)** | Postgres semantics (unique, row locks). 500 MB per project. **Doesn't scale to zero.** Pauses only after a week without activity, and our simulator writes every 2–3 s. | **Chosen** [REC] |
| Neon (free) | Great DX, but free compute is **100 CU-hours/month** and scales to zero after 5 min. 24×7 writes at 0.25 CU ≈ 186 CU-h → **compute suspended mid-month**. | Rejected for 24×7 |
| MongoDB Atlas M0 | Familiar (MERN). Unique compound indexes work, but seq counters, aggregation-based scoreboards and transactional locking are clunkier. | Viable alternative |
| Render Postgres | Same host, private network | Fallback if Supabase connectivity is a problem. Paid add-on (check Render pricing). |

**Connection [REC]:** from Render, use Supabase's **session pooler** connection string (IPv4-compatible, port 5432) with `pg.Pool({ max: 5 })`. The direct connection may be IPv6-only. **Verify on setup day.**

**Storage budget:** ~126 deliveries per innings × ~300 B (incl. index) ≈ 38 KB per innings. Keeping the last 4 demo innings + other matches + users/predictions/chat stays **well under 50 MB**. Without retention, 41 days ≈ 1.2 M balls ≈ 350 MB+ (too close to 500 MB), so retention is mandatory ([05 §8](05-database-design.md)).

---

## 5. Authentication and authorization

| Concern | Choice |
|---|---|
| Identity | Email + password (no OAuth in MVP: fewer moving parts, and the contract defines email/password) |
| Hashing | bcrypt cost 12 |
| Session | Stateless JWT (HS256, 24 h, claims `sub`, `role`, `name`), sent as `Authorization: Bearer` [PDF] |
| Roles | `fan` (default), `admin` (seed only) [PDF] |
| Enforcement | `requireUser`, `requireAdmin` middleware on the server. UI hiding is cosmetic. |
| Alternatives considered | Supabase Auth, Clerk, Auth0: rejected because the contract requires our own `/api/auth/*` returning `{token,user}`, and the judges score *our* auth code |

---

## 6. APIs and third-party integrations

| Service | Use | Free tier (checked Dec 21 2026) | Risk and mitigation |
|---|---|---|---|
| **Groq API** | Commentary, moderation, Ask phrasing, summaries | Free tier with per-model RPM/TPM/RPD limits. One mirror lists 30 RPM for small Llama models. **Model line-up changes (deprecations reported in 2026).** | Model name in env (`LLM_PRIMARY_MODEL`). Read `x-ratelimit-*` headers. Budget gate. Fallback. |
| **Google Gemini API** | Fallback LLM | Free tier, per-project RPM/RPD. Flash-Lite reported at ~15 RPM. Check your project's live limits in AI Studio. | Only used when Groq fails or is throttled |
| **Web Speech API** | Voice Ask (B3) | Browser built-in | Feature-detect and hide |
| **Web Push / VAPID** (B1) | Wicket alerts | Free (browser push services) | iOS needs an installed PWA |

**Why both LLMs speak "OpenAI-compatible" [REC]:** one tiny `llm-client.ts` (`POST {baseUrl}/chat/completions`) serves both providers via env (`LLM_PRIMARY_BASE_URL`, `LLM_FALLBACK_BASE_URL`). No SDKs. Switching models is a config change. Confirm Gemini's OpenAI-compatible base URL at setup. If it's unavailable, a 30-line native `generateContent` adapter replaces it.

**LLM budget maths [REC]:** the demo produces ~24 balls/min. With ~15–30 RPM free limits, we **cannot** LLM every ball 24×7. Policy ([12 §2](12-ai-design-guardrails.md)): LLM commentary only while ≥ 1 viewer is connected, capped at ~10 calls/min, with remaining capacity reserved for moderation and Ask. Every other ball gets a **template line** (also grounded, and allowed by the brief).

---

## 7. State management summary

| State | Where | Why |
|---|---|---|
| Server data (matches, leaderboard, predictions/me, chat history) | TanStack Query cache | Fetch/cache/retry/loading states |
| Live stream (balls, score, commentary map, connection, lastSeq) | Zustand `liveMatch` store | High-frequency updates with selector-level re-renders |
| Auth (token, user) | Zustand `auth` store persisted to localStorage | Contract-mandated bearer token |
| UI (active tab) | URL search param | Shareable, back-button friendly |
| Offline scorecard | localStorage snapshot (last score + up to 300 balls, both innings) | B2. Small and synchronous. |
| Server in-memory | Hub subscriptions, per-match score cache, chat rate-limit windows, moderation LRU, LLM budget | Rebuilt on boot from DB where needed |

---

## 8. Cloud infrastructure and hosting

| Piece | Host | Plan | Sleeps? | Notes |
|---|---|---|---|---|
| Web (SPA/PWA) | **Vercel** | Hobby (free) | No (static CDN) | Git auto-deploy. SPA rewrite to `index.html`. |
| API + WS + simulator | **Render**, Singapore region | **Starter $7/mo** (flat, per service) | **No** on paid plans | Health check `/api/health`. Zero-downtime deploys. WS supported. Config as code: `render.yaml`. |
| Postgres | **Supabase**, Singapore region | Free | Pauses only after a week of inactivity (never, with our writes) | 500 MB, 2 active projects |
| Redis (G1) | Render Key Value (Redis-compatible) | Paid (check Render pricing) | No | Only if G1 is attempted |
| Monitoring | UptimeRobot | Free | — | 5-min `/api/health` check + `/api/status` keyword check |

**Rejected hosts for the API (sleep rules)**

| Host | Rule (from docs, Dec 2026) | Problem |
|---|---|---|
| Render free | Spins down after **15 min** without inbound traffic, ~1 min wake | Simulator stops. The 50-client test may hit a cold host. |
| Koyeb free | Scales to zero after **1 h** without traffic, can't be disabled | Simulator stops |
| Vercel Functions | No long-lived WebSockets | Contract requires WS [PDF] |

**$0 alternative [REC, Option B]:** an Oracle Cloud Always Free VM (or a cloud free-tier VM you already have) running Docker Compose: `api` + `caddy` (auto-TLS), with the DB still on Supabase. It's always on and free, but needs card verification, ~3–4 h of ops setup, and you own patching and restarts. Use it only if paying ~$5 is a blocker.

---

## 9. Development tools

| Tool | Use |
|---|---|
| VS Code + ESLint + Prettier | Editor, lint, format |
| ESLint flat config + `typescript-eslint` + `eslint-plugin-jsx-a11y` + `react-hooks` | Catch bugs and a11y issues early |
| Docker Compose | Local Postgres (+ Redis for G1) identical to prod |
| `tsx watch` / `vite` | Hot reload API / web |
| gitleaks | Secret scanning (CI + before submit) |
| Claude Code / AI assistants | Docs, scaffolding, test generation. **Logged in README AI usage log** [PDF]. |
| Postman or `curl` scripts | Manual API checks |

---

## 10. Testing frameworks

| Level | Tool | Scope |
|---|---|---|
| Unit | **Vitest** | scoreboard, buckets/scoring, rate limiter, engine, facts, number guard, LiveClient dedupe |
| Contract/API | **Vitest + Supertest** (local) and **fetch** against `BASE_URL` (live) | All 11 contract endpoints + error codes |
| Integration | Vitest + real Postgres (Docker/CI service) + `ws` client | Replay race, prediction lock race, scoring transaction |
| Component | Testing Library | PredictionCard states, ChatComposer 429/422 |
| E2E | **Playwright** (Chromium + WebKit mobile viewport) | Signup→predict, chat, ask, reconnect, offline |
| Accessibility | **@axe-core/playwright** + manual keyboard/TalkBack pass | M7 |
| Load/realtime | `scripts/ws-load-test.ts` (50–200 clients, latency + order + reconnect chaos) | NFR1, M3 |
| Security | gitleaks, `npm audit`, RBAC negative tests | SUB2, M1 |

---

## 11. Deployment and CI/CD tools

- **GitHub Actions** on every push/PR: install → lint → typecheck → unit → integration/contract (Postgres service container) → build → gitleaks.
- **Vercel** builds `web/` on push to `main` (preview deploys on branches).
- **Render** builds `api/` on push to `main`. Healthcheck gate. The migrations run at boot before listen (advisory-locked, idempotent).
- Post-deploy smoke: `npm run live-check` against the live URL, by hand after a deploy and every day by [daily.yml](../.github/workflows/daily.yml).

---

## 12. Estimated costs (Dec 21 2026 → Jan 31 2027)

| Item | Plan | Monthly | Total (≈ 1.5 months) |
|---|---|---|---|
| Vercel | Hobby | $0 | $0 |
| Render (API) | Starter | **$7** flat per service (G1 adds a second instance plus Key Value) | **≈ $10** (≈ $20+ with G1) |
| Supabase | Free | $0 | $0 |
| Groq / Gemini | Free keys | $0 | $0 |
| UptimeRobot | Free | $0 | $0 |
| Domain | Optional, use `*.vercel.app` / `*.onrender.com` | $0 | $0 |
| **Total** | | | **≈ $10 (≈ ₹900)**. $0 with Option B. |

Cost guardrails: Starter is a flat $7/month per service, so there is no usage surprise. Do not add extra services unless G1 is built. LLM spend is $0 by design (free keys + budget gate + templates), and **no paid LLM key is ever configured**.

---

## 13. Free-tier summary

| Service | Free? | Limits that matter to us | Our usage |
|---|---|---|---|
| Vercel Hobby | Yes | Non-commercial use, bandwidth caps | Static SPA, tiny |
| Supabase | Yes | 500 MB DB, 2 active projects, weekly-inactivity pause | < 50 MB with retention. Constant activity. |
| Render | No. Starter is $7/mo (the free plan sleeps) | Flat price per instance | $7 |
| Groq | Yes | Per-model RPM/RPD, model churn | Budget gate ≤ ~10 commentary/min |
| Gemini | Yes | Per-project RPM/RPD | Fallback only |
| Upstash Redis | Yes | **500K commands/month** → too few for 24×7 pub/sub (~1M/month) | **Not used** |
| UptimeRobot | Yes | 5-min interval | 2 monitors |
| GitHub Actions | Yes (public repo) | — | CI |

---

## Sources (checked Dec 21 2026)

- Render free instance behaviour: [render.com/docs/free](https://render.com/docs/free)
- Render pricing and Blueprint spec: [render.com/pricing](https://render.com/pricing), [render.com/docs/blueprint-spec](https://render.com/docs/blueprint-spec)
- Neon free plan quotas: [neon.com/faqs/free-plan-limits-and-quotas](https://neon.com/faqs/free-plan-limits-and-quotas)
- Supabase pausing and limits: [supabase.com/docs/guides/platform/free-project-pausing](https://supabase.com/docs/guides/platform/free-project-pausing), [supabase.com/pricing](https://supabase.com/pricing.md)
- Groq rate limits: [console.groq.com/docs/rate-limits](https://console.groq.com/docs/rate-limits) (exact daily caps unverified, so read the response headers)
- Gemini rate limits: [ai.google.dev/gemini-api/docs/rate-limits](https://ai.google.dev/gemini-api/docs/rate-limits) (check live limits in AI Studio)
- Upstash Redis pricing: [upstash.com/docs/redis/overall/pricing](https://upstash.com/docs/redis/overall/pricing)
- Koyeb scale-to-zero: [koyeb.com/docs/run-and-scale/scale-to-zero](https://www.koyeb.com/docs/run-and-scale/scale-to-zero)
