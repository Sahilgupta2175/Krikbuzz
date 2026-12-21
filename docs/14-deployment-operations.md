# 14 · Deployment and Operations Runbook

Tags: **[PDF]** · **[REC]**. Requirements: live link works **in incognito** and **stays up until Jan 31**. Hosts must **not sleep** (the demo must keep running and the 50-client test can hit any time). Required endpoints exact. **No secrets in repo or history** [PDF].

---

## 1. Environments

| Env | Web | API | DB | Purpose |
|---|---|---|---|---|
| Local | `localhost:5173` (Vite) | `localhost:8080` (`tsx watch`) | Docker Postgres 16 | Development |
| CI | — | in-process (Supertest) | Postgres service container | Tests |
| Preview | Vercel preview per branch | (shares prod API; read-only use) | — | UI review |
| **Production (live link)** | `https://krikbuzz-live.vercel.app` [ASM name] | `https://krikbuzz-api.up.railway.app` [ASM name] | Supabase (Singapore) | Judges + demo |

---

## 2. Production topology

```mermaid
flowchart LR
  U[Browser / grader] -->|HTTPS| V[Vercel CDN<br/>web SPA + PWA]
  U -->|HTTPS + WSS| R[Railway service: api<br/>Singapore · Hobby · 1 replica<br/>healthcheck /api/health]
  R -->|TLS session pooler :5432| S[(Supabase Postgres<br/>Singapore)]
  R -->|HTTPS| G[Groq]
  R -->|HTTPS| M[Gemini]
  UR[UptimeRobot] -->|every 5 min| R
  UR -->|every 5 min| V
  GH[GitHub main] -->|auto deploy| V
  GH -->|auto deploy| R
```

G1 variant: Railway `api` with **2 replicas** + Railway **Redis** service in the same project (private network).

---

## 3. Environment variables

### `api/.env.example`
```bash
# --- server ---
NODE_ENV=development
PORT=8080
CORS_ORIGINS=http://localhost:5173            # prod: https://krikbuzz-live.vercel.app

# --- database (Supabase session pooler string in prod) ---
DATABASE_URL=postgres://postgres:postgres@localhost:5432/krikbuzz

# --- auth ---
JWT_SECRET=replace-with-48-random-bytes-base64     # openssl rand -base64 48
SEED_ADMIN_PASSWORD=change-me-admin
SEED_FAN_PASSWORD=change-me-fan

# --- LLM (server-side only; never expose to web) ---
LLM_PRIMARY_BASE_URL=https://api.groq.com/openai/v1
LLM_PRIMARY_API_KEY=
LLM_PRIMARY_MODEL=                                # pick a current free-tier model in the Groq console
LLM_FALLBACK_BASE_URL=                            # Gemini OpenAI-compatible base URL (verify in Gemini docs)
LLM_FALLBACK_API_KEY=
LLM_FALLBACK_MODEL=
LLM_MAX_RPM=25
LLM_RESERVE_RPM=8
LLM_COMMENTARY_PER_MIN=10
LLM_MAX_PER_DAY=8000

# --- simulator ---
SIM_BALL_MIN_MS=2000
SIM_BALL_MAX_MS=2800

# --- optional ---
REDIS_URL=                                        # set to enable G1 multi-instance mode
VAPID_PUBLIC_KEY=                                 # B1 only
VAPID_PRIVATE_KEY=
LOG_LEVEL=info
```

### `web/.env.example` (public values only, baked into the bundle)
```bash
VITE_API_URL=http://localhost:8080
VITE_WS_URL=ws://localhost:8080/ws
VITE_VAPID_PUBLIC_KEY=                            # B1 only (public key is safe)
```

| Variable | Secret? | Where set |
|---|---|---|
| `DATABASE_URL`, `JWT_SECRET`, `LLM_*_API_KEY`, `VAPID_PRIVATE_KEY`, `SEED_*` | **Yes** | Railway variables only |
| `CORS_ORIGINS`, `LLM_*_MODEL`, `SIM_*`, limits | No | Railway variables |
| `VITE_*` | No (public) | Vercel env |

The seed passwords become the README test logins. They're public by design and only protect demo accounts.

---

## 4. Day-0 setup (Mon Dec 21 night) step by step

1. **GitHub:** create a public repo `krikbuzz-live` (after Dec 21 00:00 ✔). Enable secret scanning + push protection. First commit: `.gitignore` (with `.env*`, `!.env.example`), `README.md`, `docs/`.
2. **Scaffold:** `api/` (Express 5 + TS + `/api/health`) and `web/` (Vite React TS + Tailwind v4 + shadcn init). Commit.
3. **Supabase:** new project, region **Singapore**, strong DB password. Copy the **session pooler** connection string. Test with `psql` from your machine.
4. **Railway:** new project → deploy from GitHub → root `api/` → region **Singapore** → **upgrade to Hobby** (no sleep) → set variables → build `npm ci && npm run build` → start `node dist/server.js` → healthcheck path `/api/health` → generate a public domain. Set a **usage limit** (~$10).
5. **Vercel:** import the repo → root `web/` → framework Vite → set `VITE_API_URL`, `VITE_WS_URL` (`wss://…/ws`) → deploy. `vercel.json` has the SPA rewrite and security headers.
6. Set `CORS_ORIGINS` on Railway to the Vercel production URL. Redeploy.
7. **UptimeRobot:** HTTP monitor on `https://<api>/api/health` (5 min) + keyword monitor on `/api/status` for `"running":true` + HTTP monitor on the web URL. Alert to email.
8. Open the web URL in **incognito** → see the health status. Commit `chore: deploy skeleton`.

---

## 5. CI/CD pipeline

```mermaid
flowchart LR
  P[push / PR] --> I[npm ci api + web]
  I --> L[lint + typecheck]
  L --> U[unit tests]
  U --> T[integration + contract<br/>postgres service]
  T --> B[build api + web]
  B --> S[gitleaks + npm audit]
  S -->|main only| D1[Vercel deploy web]
  S -->|main only| D2[Railway deploy api]
  D2 --> H[healthcheck gate]
  H --> C[post-deploy: contract tests vs live]
```

`.github/workflows/ci.yml` (outline):
```yaml
on: [push, pull_request]
jobs:
  test:
    runs-on: ubuntu-latest
    services:
      postgres: { image: postgres:16, env: { POSTGRES_PASSWORD: postgres }, ports: ["5432:5432"],
                  options: --health-cmd pg_isready --health-interval 5s --health-retries 10 }
    steps:
      - uses: actions/checkout@v4
        with: { fetch-depth: 0 }
      - uses: actions/setup-node@v4
        with: { node-version: 24 }
      - run: npm ci --prefix api && npm ci --prefix web
      - run: npm run lint --prefix api && npm run lint --prefix web
      - run: npm run typecheck --prefix api && npm run typecheck --prefix web
      - run: npm test --prefix api
        env: { DATABASE_URL: postgres://postgres:postgres@localhost:5432/postgres, JWT_SECRET: test-secret-at-least-32-characters-long, ... }
      - run: npm test --prefix web && npm run build --prefix web
      - uses: gitleaks/gitleaks-action@v2
  live-contract:                # manual + nightly until Jan 31
    if: github.event_name == 'schedule' || github.event_name == 'workflow_dispatch'
    ...
```
(Pin action versions at scaffold time. A nightly `schedule` trigger runs the live contract suite.)

---

## 6. Monitoring and observability

| Signal | Source | Alert |
|---|---|---|
| API up | UptimeRobot → `/api/health` | Email after 2 failures |
| Simulator alive | UptimeRobot keyword on `/api/status` (`"running":true`, `last_ball_age_ms` < 5000 checked by script) | Email |
| Web up | UptimeRobot → web URL | Email |
| Errors | Railway logs (pino JSON). Search `level:50`. | Manual daily check |
| LLM health | `/api/status.llm.circuit`, logs `outcome` | Manual |
| DB size | Supabase dashboard | Weekly check (< 100 MB expected) |
| Cost | Railway usage page + hard usage limit | Railway email |

**Key log queries:** `msg:"sim.db_error"`, `msg:"llm" outcome:"429"`, `msg:"ws.close" code:4429`.

---

## 7. Runbook (incidents)

| Symptom | Likely cause | Action |
|---|---|---|
| `/api/health` down | Crash loop, deploy failed, Railway incident | Check deploy logs → **Redeploy previous** in Railway → check Railway status page |
| Health OK but no new balls | Simulator stuck / DB errors | `/api/status` → logs `sim.*` → restart service (it resumes from `sim_state`) |
| Balls OK, commentary all templates | LLM circuit open / quota / model removed | Check logs `llm outcome`. Change `LLM_PRIMARY_MODEL` or swap providers via env → restart. |
| Chat 422 false positives | Word list too broad | Edit `wordlist.ts` → deploy |
| 429s for graders | IP limits too tight | Raise limits via env → restart |
| WS clients flapping | Proxy idle timeout / heartbeat | Verify 25 s ping. Check Railway WS settings. Check `bufferedAmount` kills in logs. |
| DB storage climbing | Retention job not running | Run the prune SQL from [05 §8](05-database-design.md#8-retention-consistency-and-integrity-operations) manually. Check job logs. |
| Supabase paused (unlikely) | Inactivity detection | Restore in dashboard → restart API |
| Secret leaked | Human error | **Rotate immediately** → update env → redeploy → purge history (`git filter-repo`) → force-push → note in README |

---

## 8. Keep-alive until Jan 31 (post-submission plan)

- Feature freeze after submission. Only fixes, each with CI green.
- Nightly live contract run (GitHub Actions `schedule`) + UptimeRobot alerts.
- Weekly 2-minute check: `/api/status`, Supabase size, Railway usage (< $10 cap), one `ws-load-test --clients 50 --duration 60`.
- Railway Hobby renews monthly. Make sure the payment method stays valid through Jan.
- After Jan 31: export the DB (optional), scale down or move to Option B, and archive the repo with a final README note.

---

## 9. Backup and recovery

| Item | Approach |
|---|---|
| DB | Supabase automatic backups (free tier: verify retention) + `pg_dump` before risky migrations (`npm run db:dump`) |
| Recovery | Restore DB → restart API → simulator resumes. If `last_seq` went backwards, clients detect `since > last_seq` and reset ([09 §10](09-testing-qa.md#10-edge-cases-and-exception-handling)). |
| Config | All env vars documented in `.env.example`. Real values kept in a password manager. |
| Code | GitHub (public) + tag `v1.0.0-submission` |

---

## 10. Option B: $0 self-hosted fallback

`deploy/docker-compose.prod.yml` (added only if needed): `api` (Node 24 image) + `caddy` (automatic HTTPS, WS proxy) on an always-free VM. DB stays on Supabase. Steps: create VM → open 80/443 → install Docker → `docker compose up -d` → point a free subdomain (e.g., DuckDNS) → set `VITE_API_URL`/`VITE_WS_URL` on Vercel → redeploy web. Restart policy `unless-stopped`. Takes ~3–4 h. Only used if Railway is unavailable or paying is a blocker.
