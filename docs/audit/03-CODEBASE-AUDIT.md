# 03 · Codebase audit

> **Update, 25 December.** KB-04 and KB-06 to KB-10 are fixed and live since 07:28 UTC (commit `e6b244e`). **The text below describes the state before that.** Results are in [11](11-PERFORMANCE-TESTING.md#after-the-p0-fixes). Line numbers in this report refer to commit `f1ac06f`.

I read all of `api/src` and nearly all of `web/src`, plus the scripts, migrations, deployment files and a sample of the tests.

## Verdict

This is clean, readable code with clear boundaries, and better tested than most projects of this size. The problems are not in style. They are in behaviour under failure and load, which is why the tests did not catch them.

| Area | Grade | One-line reason |
|---|---|---|
| Structure | A | Feature folders, thin routes, SQL in repository files |
| Type safety | A | Strict TypeScript, clean typecheck in both apps |
| Validation | A | Every input is checked with zod at the edge |
| Error handling in requests | A- | One error format; two cases return 500 instead of 400 (KB-24) |
| Failure handling in the process | D | A dropped database connection ends the process (KB-07) |
| Tests | B+ | 1,105 of 1,106 pass; no browser tests and no load test in CI |
| Observability | C- | Logs only. No metrics, no alerts, no readiness check (KB-27) |
| Documentation | A- | Thorough and honest, slightly out of date on the database region |

## Structure

```
api/src
  config/      environment variables, validated at boot
  db/          pool, migrations, seed
  lib/         errors, logger, input parsing
  modules/     one folder per feature: routes, service, repo
    realtime/  hub, WebSocket server, replay
    simulator/ engine (pure rules), runner (one match), manager (all matches)
    ai/        client, budget, facts, number guard, commentary, ask, summary
web/src
  pages/ features/ components/ lib/ stores/ sw/
```

A request goes from route to service to repository, and SQL never appears outside a repository or migration. The rule-heavy parts (`engine.ts`, `facts.ts`, `buckets.ts`, `number-guard.ts`) have no input or output, so they are easy to test. That is the best structural decision in the project.

## Module by module

| Module | What it does well | Problems |
|---|---|---|
| Boot, [server.ts](../../api/src/server.ts) | Migrates and seeds before taking traffic; hands the match over on shutdown | No handler for a lost connection (KB-07). Shutdown does not wait for queued commentary (KB-26). Seeding resets the demo passwords on every boot (KB-31) |
| Pool, [pool.ts](../../api/src/db/pool.ts) | The simulator has its own connection, so a crowd cannot block a ball write | No timeouts (KB-13), no error listener (KB-07) |
| Auth | Pinned algorithm, equal timing for unknown emails | Hashing in JavaScript blocks everything (KB-18) |
| Matches | One function writes a ball atomically | Balls endpoint stops at 2,000 without saying so (KB-33) |
| Realtime | Correct replay; message serialised once per match | Each join runs 2 queries (KB-08) |
| Simulator | Seeded and repeatable; state saved with each ball | Admin matches do not resume after a restart (KB-20) |
| Predictions | Order enforced by the database, not by timing | Lock is held across about 5 network trips (KB-09) |
| Chat | Correct order of checks; blocked text never stored | Word list errors (KB-10); limiter is per process (KB-12) |
| AI client | Circuit breaker per provider, honours `Retry-After` | Timeouts add up across two providers (KB-28) |
| Retention | Old innings and chat are deleted | Predictions are never deleted (KB-29) |

## Duplication and complexity

- Very little duplication. The rate-limit setup is repeated in four route files, about 8 lines each. That is acceptable.
- No function I read needs splitting. The longest logic is in `ws-server.ts` and `runner.ts`, and both explain their reasoning in comments.
- There are no unused dependencies worth removing. The API has 10 or so runtime packages, all in use.

## Error handling

All errors leave as `{"error": {"code", "message"}}`, and unknown errors are logged with a request id and return a generic message ([errors.ts:43](../../api/src/lib/errors.ts#L43)). Stack traces are not exposed.

Two gaps, both confirmed:

- `GET /api/matches/%E0%A4%A` (broken encoding) returns 500 locally, and Cloudflare turns it into a 520 on the live link.
- A body with an unsupported charset returns 500 on the live link.

Both are client mistakes and should be 400 (KB-24). The cause is that `errorHandler` recognises only two error types and ignores the `status` that Express already put on the error.

## Configuration and secrets

- Environment variables are validated at boot by [env.ts](../../api/src/config/env.ts). A missing variable stops the server with a clear message.
- No secret appears in the repository or its history.
- **Danger on your laptop:** `api/.env` points at the production database. Running `npm run dev` there migrates production, resets the live demo passwords, and competes to bowl the live match (KB-31).
- [render.yaml](../../render.yaml) does not list the AI variables or `TRUST_PROXY`, so a fresh deployment from the blueprint has neither (KB-05, KB-15).

## Tests

| Suite | Result (25 Dec) |
|---|---|
| API: 41 files | **722 of 722 passed**, twice |
| Web: 28 files | **383 of 384 passed**; the failure repeats every time (KB-04) |
| Typecheck and lint, both apps | Clean |
| Build, both apps | Succeeds |
| `npm audit`, both apps | 0 vulnerabilities |

What the suites do not cover, and what that hid:

| Not tested | Problem it hid |
|---|---|
| Losing a database connection | KB-07 |
| Many predictions with a slow database | KB-09 |
| 50 joins at the same instant | KB-08 |
| Ask about a player who is not in the match, by runs | KB-06 |
| Chat with only punctuation as a word | KB-10 |
| A real browser going through signup, predict and chat | KB-21 |

The project's own test plan ([docs/09-testing-qa.md](../09-testing-qa.md) section 5) promises Playwright tests. They do not exist.

## Documentation

`README.md` marks unfinished work openly, which graders value. `ARCHITECTURE.md` explains trade-offs well. Two corrections are needed: the tech stack page says the API and the database are in Singapore, while they are in Oregon and Frankfurt, and the README has the password placeholder.

## Git history

116 commits, one author, clear prefixes (`feat`, `fix`, `test`, `docs`). 24 on 21 December and 92 on 22 December, then nothing (KB-02). Real work on 26 and 27 December will help. Do not back-date commits: GitHub shows push times, and it would be dishonest.

## Deployment readiness

Good: CI runs lint, types, tests and build against a real PostgreSQL, scans for secrets, and gates deployment. Missing: a check after deployment, a rollback note, and a Dockerfile for the app. The Dockerfile is optional, because Render does not need one.
