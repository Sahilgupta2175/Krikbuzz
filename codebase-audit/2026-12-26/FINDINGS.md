# Findings

Audit of commit `71ff67d` on 26 December 2026. 52 findings, sorted by priority, then severity. The meaning of each status, level and rule number (R1 to R21) is in [REPORT.md](REPORT.md).

"Local" means a copy outside the repository with its own throwaway database. "KB" numbers refer to the earlier audit in `docs/audit/15-IMPLEMENTATION-ROADMAP.md`.

### DOC-001: The README does not give the test logins it promises

| Field | Value |
|---|---|
| Category | Documentation |
| Status | Confirmed issue |
| Evidence level | E1 Reproduced |
| Severity | High |
| Priority | P0 |
| Location | `README.md:96-97` |
| Function or component | Section "Test logins" |
| Estimated complexity | Small: two lines |
| Related | INFRA-001, LOGIC-002; known as KB-03 |

**Description:** The table of test logins holds a placeholder where the two passwords belong.

**Root cause:** The values exist only in the hosting settings, and publishing them was left to the owner.

**Current behavior:** "the value of `SEED_FAN_PASSWORD` on the live API, to be published here", and the same for the admin.

**Expected behavior:** Working passwords for one fan and one admin. Source: rule R1, requirements M1 and SUB4.

**Evidence:** The two quoted lines in `README.md`.

**Conditions:** Always.

**Technical impact:** None.

**User impact:** An evaluator can sign up as a fan, but has no way at all to try the admin features.

**Business impact:** The admin role and match control cannot be assessed, although they work.

**Recommended solution:** Publish the two demo passwords.

**Implementation approach:** Choose throwaway values used nowhere else, set them on the host, then write them into the README. Read LOGIC-002 first: a public admin login makes that issue reachable.

**Possible side effects of the fix:** Anyone can then use the admin account. It can only start, stop and step simulations.

**Verification and regression testing:** Log in on the live link with both accounts, exactly as the README says. Then run `npm run live-check` with both passwords.

---

### INFRA-001: The GitHub repository is still private

| Field | Value |
|---|---|
| Category | Release |
| Status | Confirmed issue |
| Evidence level | E1 Reproduced |
| Severity | High |
| Priority | P0 |
| Location | GitHub repository settings (not a file) |
| Function or component | Repository visibility |
| Estimated complexity | Small: one setting |
| Related | DOC-001; known as KB-01 |

**Description:** The brief asks for a public repository. The repository cannot be opened by anyone who is not a collaborator.

**Root cause:** The visibility was never changed. The earlier audit listed it as waiting for the owner.

**Current behavior:** GitHub reports the visibility as `PRIVATE`.

**Expected behavior:** Public. Source: rule R1, requirement SUB1 in `docs/00-requirements-analysis.md` and "Repository rules" in `README.md`.

**Evidence:** `gh repo view --json visibility` on 26 December 2026 answered `PRIVATE`.

**Conditions:** Always, for every evaluator.

**Technical impact:** None.

**User impact:** An evaluator gets a 404 page instead of the code.

**Business impact:** The submission can be rejected or scored without its code. The deadline is 27 December, 23:59 IST.

**Recommended solution:** Make the repository public before submitting.

**Implementation approach:** GitHub, Settings, General, Danger Zone, Change visibility. The secret scan of the full history passed in CI, and my own pattern search of the history found no key.

**Possible side effects of the fix:** Everything in the history becomes public, including `docs/audit` and `docs/11-hackathon-strategy.md`, which hold candid notes about weaknesses and strategy. Decide first whether they should stay.

**Verification and regression testing:** Open the repository address in a private browser window.

---

### AI-001: The live site shows no sign of a working AI model

| Field | Value |
|---|---|
| Category | AI features |
| Status | Potential risk |
| Evidence level | E3 Inferred |
| Severity | High |
| Priority | P0 |
| Location | Render environment; `render.yaml:43-50` |
| Function or component | `providersFromEnv` |
| Estimated complexity | Small: three settings |
| Related | AI-002, AI-003, AI-004, SEC-007; known as KB-05 |

**Description:** Every AI feature falls back to templates and word lists when no model is configured. The live feed looks as if that fallback is all that runs.

**Root cause:** The three `LLM_PRIMARY_*` values must be added by hand, and each new Render service starts without them. The API address changed at least three times this week.

**Current behavior:** All 557 balls stored on the live link had a template line.

**Expected behavior:** Commentary, Ask and chat moderation use a model, with the fallback for failures. Source: rules R13 to R15 (requirements M5 and M6), and SUB8: features count only if they work on the live link.

**Evidence:** One read of `GET /api/matches/demo/balls` on the live link: `commentary { template: 557 }`. The README says the AI features are "Not yet verified with a real LLM key".

**Conditions:** If the values are missing. **This is not proof:** by design, commentary also uses templates while nobody watches (`budget.ts:30`), and only 0 or 1 viewers were connected.

**Technical impact:** The guard, the budget and the breaker have never run against a real model in production.

**User impact:** Plain lines instead of commentary. Abuse outside the word list gets through.

**Business impact:** The brief gives 18 points to AI features and asks for AI moderation in the chat area.

**Recommended solution:** Set the three values on the current service, then watch one match page for a minute.

**Implementation approach:** Add base URL, key and model under Environment on Render. Fix AI-002 at about the same time, because it only matters once a model is on.

**Possible side effects of the fix:** Free quotas can run out. Text that fans type is then sent to the provider, so PRIV-001 applies.

**Verification and regression testing:** With a match page open, new balls show `"commentary_source":"llm"`, and the log has lines with `"msg":"llm"` and `"outcome":"ok"`.

**To confirm:** Look at the Environment tab of the current Render service, or open a match page for a minute and check `commentary_source` of the newest balls.

---

### INFRA-002: Behind Render's proxy all visitors may share one rate-limit bucket

| Field | Value |
|---|---|
| Category | Configuration |
| Status | Potential risk |
| Evidence level | E3 Inferred |
| Severity | High |
| Priority | P0 |
| Location | `render.yaml:18-50` (no `TRUST_PROXY`); `api/src/config/env.ts:16`; `api/src/app.ts:24`; `api/src/modules/realtime/ws-server.ts:78` |
| Function or component | `TRUST_PROXY`, `clientIp` |
| Estimated complexity | Small: one setting |
| Related | SEC-006; known as KB-15 |

**Description:** The API must be told how many proxies stand in front of it. The default is 0, which treats the proxy as the visitor. The deployment file does not set the value.

**Root cause:** `render.yaml` leaves `TRUST_PROXY` out, so every new service starts with the wrong value and depends on someone remembering a manual step.

**Current behavior:** With the default, all visitors together get 5 anonymous questions a minute, 30 signups a minute, 30 logins a minute and 200 live connections.

**Expected behavior:** Those limits apply to each visitor. Source: rule R20, `docs/06-api-design.md` section 6.

**Evidence:** On a local copy with the default value, six requests to `/ask` with six different `X-Forwarded-For` addresses gave 200 five times and then 429. The earlier audit read `trustProxy: 0` in the log of a previous live service and worked out that the right value there was 3.

**Conditions:** If the current service was created without the setting. The current value could not be read from outside.

**Technical impact:** One busy visitor uses up the limit for all.

**User impact:** "You are asking too fast" on the first question. "Too many connections" for the 201st viewer.

**Business impact:** A mandatory feature looks broken as soon as a few people try it at once.

**Recommended solution:** Set `TRUST_PROXY` on the live service, and add it to `render.yaml` so it survives the next move.

**Implementation approach:** Follow step 7 of `docs/15-deploy-guide.md`, section 5. Start with 3, the value measured before, and check it. A value that is too high lets a visitor fake an address.

**Possible side effects of the fix:** None when measured. A wrong high value weakens the limits.

**Verification and regression testing:** The start-up log line `api listening` shows the new `trustProxy`, and a failed login logs your own public address.

**To confirm:** Read `trustProxy` in the `api listening` line of the current service's log.

---

### INFRA-003: The live API may be on a plan that sleeps, and it restarted without a visible reason

| Field | Value |
|---|---|
| Category | Infrastructure |
| Status | Potential risk |
| Evidence level | E3 Inferred |
| Severity | High |
| Priority | P0 |
| Location | Render service settings; `render.yaml:10-12` |
| Function or component | Service plan |
| Estimated complexity | Small: one setting |
| Related | OBS-001; known as KB-45 |

**Description:** The link must stay up until 31 January. The deployment file asks for the Starter plan, but an earlier service did not follow the file and ran on the free plan, which sleeps when idle. The service has been replaced since.

**Root cause:** Services were created by hand, so `render.yaml` does not control them.

**Current behavior:** Unknown plan. The process had started at 15:07:49 UTC on 26 December, while the version it runs (`49c21fd`) was pushed at about 14:49 UTC.

**Expected behavior:** Always on. Source: rule R19 (NFR3, "No sleeping hosts").

**Evidence:** `GET /api/status` on the live link: `uptime_s: 1515` at 15:33:04 UTC, version `49c21fd`. CI for that commit started at 14:49:15 UTC. No later version was running, so this start was not the first deploy of a new version. The commit `367025d` says "The old service is suspended".

**Conditions:** If the plan is Free, after 15 minutes without traffic, or when the monthly free hours run out.

**Technical impact:** The demo match stops and every connection drops while the service sleeps.

**User impact:** The first visitor waits for a cold start, or finds nothing.

**Business impact:** The link can go dark during the evaluation weeks.

**Recommended solution:** Check the plan and move to Starter if it is Free. Find out what caused the restart.

**Implementation approach:** Render, the service, Settings, Instance Type. The Events tab names the cause of each start.

**Possible side effects of the fix:** Starter costs money each month.

**Verification and regression testing:** After 20 quiet minutes `/api/status` answers at once and `uptime_s` has kept growing.

**To confirm:** Open the service in Render: Settings for the plan, Events for the restart at 15:07 UTC. A restart by hand, for example after a changed setting, would explain it.

---

### SCALE-001: About 50 visitors on the landing page slow every request to seconds, at the live database distance

| Field | Value |
|---|---|
| Category | Scalability and performance |
| Status | Confirmed issue |
| Evidence level | E1 Reproduced |
| Severity | High |
| Priority | P1 |
| Location | `api/src/db/pool.ts:30`; `web/src/lib/queries.ts:24`; `web/src/features/landing/use-innings.ts:23`; `api/src/modules/matches/matches.routes.ts:15-17,30-42` |
| Function or component | `pool`, `listMatches`, `ballsSince` |
| Estimated complexity | Medium: a short-lived copy in memory for two public reads |
| Related | SEC-006, PERF-002; related to KB-11 and KB-14 |

**Description:** Each visitor on the landing page asks for the match list and for new balls every 5 seconds. That is three database queries each time. Only four connections serve all of them, and every query waits for the trip to the database.

**Root cause:** Public data that is the same for everyone is read from the database for each visitor. The match page was fixed for this (replays come from memory), but the landing page was not.

**Current behavior:** With 50 visitors, replies took 3.1 s at the median and 6.2 s at p95. A login took up to 3.1 s. With 100 visitors: 6.9 s, 12.6 s and up to 6.0 s.

**Expected behavior:** The site stays quick for at least the 50 fans the project is built for. Source: rule R8 and the performance targets in `docs/09-testing-qa.md` section 7.3.

**Evidence:** Local run of the built API with a proxy that adds 75 ms in each direction in front of PostgreSQL. 20 visitors: median 320 ms. 50: 3,067 ms. 100: 6,859 ms. Repeated on a second, separate database: 322, 3,096 and 6,622 ms. Why 75 ms: on the live link `server_time` minus `db_time` was 73 to 75 ms in 7 of 7 reads. My local copy shows 73 ms with the added delay and 0 ms without it.

**Conditions:** About 45 or more people with the landing page open and visible. Estimate: 4 connections at about 150 ms each serve 27 queries a second, and one visitor needs 0.6. **Assumption:** the live figure is distance and not a difference between two clocks. With the database next to the API the limit is far higher.

**Technical impact:** Requests queue for a connection. Past 10 seconds they fail with 503. Balls are not delayed, because they have their own connection.

**User impact:** The first page feels broken, and signing in or predicting takes seconds.

**Business impact:** The first impression suffers exactly when many people look at once.

**Recommended solution:** Keep the match list in memory for a second or two, and serve recent balls from the copy that the live feed already holds. Moving the database next to the API also solves it, and helps everything else.

**Implementation approach:** Hold the last result and its promise for `listMatches`, so simultaneous callers share one query. For `/balls`, answer from `RecentBalls` when `since` is inside what it holds. Alternative without server work: open the live connection on the landing page instead of polling.

**Possible side effects of the fix:** The list can be up to two seconds old. Tests that change a match and read the list at once need the copy cleared.

**Verification and regression testing:** Repeat the run above: with 50 visitors the median stays under 500 ms. Add a test that 50 simultaneous list requests cost one query, like the one for predictions.

---

### AI-002: Failing commentary switches off chat moderation and Ask for a minute

| Field | Value |
|---|---|
| Category | AI features |
| Status | Confirmed issue |
| Evidence level | E1 Reproduced |
| Severity | Medium |
| Priority | P1 |
| Location | `api/src/modules/ai/llm-client.ts:46-50,84-88` |
| Function or component | `createLlmClient` |
| Estimated complexity | Small |
| Related | AI-001, AI-003 |

**Description:** After three failures in a row a provider is skipped for a minute. All purposes share that counter. Commentary makes by far the most calls and has the lowest value.

**Root cause:** The breaker is counted for each provider and not for each purpose. The budget reserves calls for moderation, and the breaker undoes that.

**Current behavior:** Three failed commentary calls, and the next chat message is judged by the word list alone, although the provider works again.

**Expected behavior:** Moderation and Ask are always served. Source: rule R15 and `ARCHITECTURE.md` section 5, "moderation and Ask are always served".

**Evidence:** Local test with a stand-in provider. After three commentary failures, "you are trash, go die" gave `{"blocked":false,"source":"wordlist"}` and the provider was not asked. Without them, the same text gave `{"blocked":true,"source":"llm"}`.

**Conditions:** A model is configured, and three commentary calls in a row fail or take longer than 2.5 s. At up to 10 calls a minute on a free plan, that is likely now and then.

**Technical impact:** The most useful calls suffer from the least useful.

**User impact:** Abuse passes for a minute at a time.

**Business impact:** It matters as soon as AI-001 is solved.

**Recommended solution:** Count failures for each purpose, or let commentary failures not count for the others.

**Implementation approach:** Use provider and purpose together as the key. Keep the pause after a 429 shared, because that is a limit of the account.

**Possible side effects of the fix:** A dead provider then costs up to three waits for each purpose.

**Verification and regression testing:** The test above, expecting the provider to be asked.

---

### API-001: The browser cannot read `Retry-After`, so the countdown is wrong and a second refusal follows

| Field | Value |
|---|---|
| Category | API and integration |
| Status | Confirmed issue |
| Evidence level | E1 Reproduced |
| Severity | Medium |
| Priority | P1 |
| Location | `api/src/app.ts:40`; `web/src/lib/api.ts:45`; `web/src/features/chat/ChatPanel.tsx:159`; `web/src/features/ask/AskPanel.tsx:119` |
| Function or component | `cors(...)`, `request` |
| Estimated complexity | Small: one option |
| Related | TEST-001 |

**Description:** After too many messages the page counts down the seconds the server sent. The page and the API are on different sites, and a browser hides that header unless the server allows it to be read.

**Root cause:** `cors({ origin })` does not list exposed headers. Both test suites pass because each side is tested alone.

**Current behavior:** The header says 10. The page reads nothing and shows "Wait 5s". After 5 seconds the button works, and the next message is refused again.

**Expected behavior:** "Slow down, try again in Ns" with the real number. Source: rule R12, acceptance criterion US-7 in `docs/01-prd.md`.

**Evidence:** In a real browser with the page and the API on different origins: `retryAfterSeenByPage: null` for a 429 with `Retry-After: 10`. The Chat page then showed "Wait 5s", became free after 4.8 s, and the next press gave "Wait 5s" and "You are sending messages too fast." again. Ask uses a fixed 30 s while the real wait is up to 60 s.

**Conditions:** Every time a limit is hit in Chat or Ask on the live site.

**Technical impact:** `X-Request-Id` is hidden for the same reason, so a visitor cannot report it.

**User impact:** The page says "you can send again" and then refuses.

**Business impact:** The rate limit is a scored feature, and it looks faulty in a demo.

**Recommended solution:** Expose the two headers.

**Implementation approach:** `cors({ origin: allowedOrigins, exposedHeaders: ['Retry-After', 'X-Request-Id'] })`

**Possible side effects of the fix:** None known.

**Verification and regression testing:** A contract test that a 429 with an allowed `Origin` carries `Access-Control-Expose-Headers: Retry-After`.

---

### CONF-001: Starting the API on the owner's laptop would work on a remote database

| Field | Value |
|---|---|
| Category | Configuration |
| Status | Confirmed issue |
| Evidence level | E2 Traced |
| Severity | Medium |
| Priority | P1 |
| Location | `api/.env` (not in version control); `api/src/server.ts:13-18,27-36`; `api/src/db/seed.ts:10-20` |
| Function or component | Start-up sequence |
| Estimated complexity | Small |
| Related | known as KB-31 |

**Description:** The local settings file names a remote Supabase database. The server changes the database every time it starts, and nothing asks whether that is intended.

**Root cause:** One settings file is used for development and for looking at production data. `README.md` describes a local database, and the file on this machine differs from that.

**Current behavior:** `npm run dev` would run migrations, reset the passwords of both demo accounts to the local values, delete old innings and chat every 10 minutes, and could bowl balls if the live server is down.

**Expected behavior:** Development uses the local database. Source: `README.md`, section Setup.

**Evidence:** The host in `DATABASE_URL` is a `pooler.supabase.com` address. `server.ts` runs `migrate`, `seed` and `seedMatches` before it listens. I did not start it. **Not verified:** whether this is the database of the current live service.

**Conditions:** The ordinary start command from the README.

**Technical impact:** An unfinished migration on a branch would reach that database at once.

**User impact:** Test logins stop working if the passwords differ.

**Business impact:** A small slip during the evaluation could break the live site.

**Recommended solution:** Point the local file at the local database, and add a guard.

**Implementation approach:** Refuse to start when `NODE_ENV` is not `production` and the host is not local, unless a setting such as `ALLOW_REMOTE_DB=yes` is given. The same guard belongs in the test setup, which deletes users and matches in whatever `DATABASE_URL` names.

**Possible side effects of the fix:** A live service that runs without `NODE_ENV=production` would then refuse to start, so check that first.

**Verification and regression testing:** `npm run dev` with a remote address stops with a clear message.

---

### LOGIC-002: Anyone with the public admin login can use up every match that can ever be started

| Field | Value |
|---|---|
| Category | Business logic |
| Status | Confirmed issue |
| Evidence level | E1 Reproduced |
| Severity | Medium |
| Priority | P1 |
| Location | `api/src/modules/matches/matches.repo.ts:68-84`; `api/src/modules/admin/simulate.routes.ts:18-25` |
| Function or component | `addNextMatch`, `perAdmin` |
| Estimated complexity | Small |
| Related | DOC-001, LOGIC-003 |

**Description:** A finished match cannot be started again. A new one is added when all are finished, but only up to 20 games. The admin login is meant to be public.

**Root cause:** The cap protects the database, but nothing frees a place again.

**Current behavior:** After 20 games no match can be started. Every attempt answers "This match has finished".

**Expected behavior:** An evaluator can always start, stop and step a match. Source: rule R17 (requirement SIM4).

**Evidence:** Local test: 20 games were played out with 411 step commands. Matches left to start: 0. `start` answered `MATCH_COMPLETED`. At the limit of 30 commands a minute that is about 14 minutes of work, or a few hours if matches simply run.

**Conditions:** Someone uses the published admin login for about a quarter of an hour, or 20 evaluators each finish a match before 31 January.

**Technical impact:** The feature stays blocked until someone edits the database.

**User impact:** Match control looks broken.

**Business impact:** A mandatory feature fails for every later evaluator.

**Recommended solution:** When the cap is reached, remove the oldest finished game instead of adding nothing.

**Implementation approach:** In `addNextMatch`, delete the oldest finished match that is not the demo once there are 20, and number the new one from the highest number in use, which also fixes LOGIC-003.

**Possible side effects of the fix:** Predictions and chat of the removed match go too. Links to it show "Match not found".

**Verification and regression testing:** Extend `seed-matches.test.ts`: finish 25 games and expect that one can still be started.

---

### OBS-001: The planned monitors would not notice that the match has stopped

| Field | Value |
|---|---|
| Category | Monitoring |
| Status | Confirmed issue |
| Evidence level | E2 Traced |
| Severity | Medium |
| Priority | P1 |
| Location | `api/src/app.ts:44`; `api/src/modules/status/status.routes.ts:13-27`; `docs/15-deploy-guide.md` section 6; `docs/14-deployment-operations.md` section 6 |
| Function or component | `/api/health`, `/api/status` |
| Estimated complexity | Small |
| Related | INFRA-003; known as KB-27 |

**Description:** The guide sets up two monitors: the health address and the web page. Both stay green when the database is gone or no ball is bowled.

**Root cause:** The health address answers without checking anything, on purpose. The status address knows the truth but always answers 200. The plan suggests looking for `"running":true`, which says that the timer runs, not that balls arrive. The age of the last ball should be "checked by script", and that script does not exist.

**Current behavior:** With the database frozen, health answered `ok`. Status said `degraded` and `db: false`, with code 200.

**Expected behavior:** An alert within minutes, until 31 January. Source: rule R19 and `docs/14-deployment-operations.md` section 6.

**Evidence:** Local test with a paused database for 12 s. `res.json` without a status code in `status.routes.ts:17`. `running` is set by `start()` and not changed by errors (`runner.ts:144-155,199-201`).

**Conditions:** Any database outage, or a simulator that cannot store balls.

**Technical impact:** Nobody is told.

**User impact:** A frozen score until somebody reports it.

**Business impact:** Days of the evaluation period could be lost without anyone knowing.

**Recommended solution:** Add one address that fails when something is wrong, and watch that.

**Implementation approach:** `GET /api/ready`: 200 only if the database answers and the last demo ball is younger than about 15 s, otherwise 503. Point the monitor there. **Do not** use it as the health check of the host, or a short database fault would restart the server.

**Possible side effects of the fix:** A deploy can cause one short alert.

**Verification and regression testing:** Pause the local database and expect 503, then 200 again.

---

### PRIV-001: The promised privacy notice does not exist, and an account cannot be deleted

| Field | Value |
|---|---|
| Category | Privacy |
| Status | Confirmed issue |
| Evidence level | E1 Reproduced |
| Severity | Medium |
| Priority | P1 |
| Location | `web/src/pages/AuthPage.tsx:90-137`; `docs/07-security-privacy.md` section 9 |
| Function or component | Signup page |
| Estimated complexity | Small for the notice, medium for deletion |
| Related | AI-001 |

**Description:** The site collects email addresses and names, and sends chat text to an outside AI service once a model is on. The design promises a notice at signup and in the footer that says so. There is neither a page nor a link.

**Root cause:** It was planned in the security document and never became a task.

**Current behavior:** No text on the site mentions what is stored or shared, except a hint about voice.

**Expected behavior:** "A Privacy link in the footer and on the signup form", and deletion on request. Source: `docs/07-security-privacy.md` section 9.3.

**Evidence:** A search for "privacy" and "terms" in `web/src` finds nothing. The API has no route that deletes an account.

**Conditions:** Every signup.

**Technical impact:** None.

**User impact:** People do not know that their messages go to a third party, or whom to ask for deletion.

**Business impact:** India's Digital Personal Data Protection Act may apply. Whether it does, and what it requires, needs legal advice.

**Recommended solution:** Add a short page with the six points already written in `docs/07`, linked from signup and from the menu, with an address for deletion requests.

**Implementation approach:** One static route, like the settings page.

**Possible side effects of the fix:** The text must stay true, for example when a provider changes.

**Verification and regression testing:** A test that the signup page links to it.

---

### SEC-001: Names are not moderated, so abuse can be posted through the name

| Field | Value |
|---|---|
| Category | Security and safety |
| Status | Confirmed issue |
| Evidence level | E1 Reproduced |
| Severity | Medium |
| Priority | P1 |
| Location | `api/src/modules/auth/auth.schemas.ts:16-21`; `api/src/modules/auth/auth.service.ts:20-23` |
| Function or component | `SignupBody`, `signup` |
| Estimated complexity | Small |
| Related | SEC-002, SEC-007 |

**Description:** Chat text is checked for abuse. The name beside each message, and on the leaderboard, is not.

**Root cause:** Moderation was built for messages only. The name is chosen once at signup and shown everywhere.

**Current behavior:** An account with an abusive name is created. Its name appears with every message it sends.

**Expected behavior:** The same check as for messages. Source: rule R12, "AI moderation blocks abuse".

**Evidence:** Local: signup with the name "you fucking idiot" gave 201. A chat message from it was delivered with that name. The same words as a message give 422.

**Conditions:** Anyone, in one request. No admin tool exists to rename or remove an account.

**Technical impact:** None.

**User impact:** Every viewer of the chat and the leaderboard sees it.

**Business impact:** On a public link during an evaluation, one such account is embarrassing and can only be removed in the database.

**Recommended solution:** Run the name through the moderator at signup.

**Implementation approach:** Call `moderator.moderate(name)` in `signup` before hashing, and answer 400 with a field error. Checking existing names once is worthwhile.

**Possible side effects of the fix:** The word list wrongly refuses some real names (SEC-007), so allow a clear way to choose another.

**Verification and regression testing:** A contract test with an abusive name, and one with an ordinary name.

---

### A11Y-001: Keyboard users lose their place after every prediction

| Field | Value |
|---|---|
| Category | Accessibility |
| Status | Confirmed issue |
| Evidence level | E1 Reproduced |
| Severity | Medium |
| Priority | P2 |
| Location | `web/src/features/predict/PredictKeys.tsx:12,23-27` |
| Function or component | `PredictKeys` |
| Estimated complexity | Small |
| Related | None |

**Description:** When a prediction is saved, all three choices are switched off, including the one that has the focus. In the small card they are removed from the page.

**Root cause:** `disabled` takes an element out of the keyboard order, and the browser then moves the focus to the top of the page.

**Current behavior:** Focus on the document after saving.

**Expected behavior:** Focus stays, or moves to the confirmation. Source: rule R21, "Keyboard and screen-reader basics", and WCAG 2.2, 2.4.3 Focus Order.

**Evidence:** In the browser: before, the "0–5" choice. After saving, `BODY (focus lost)`.

**Conditions:** Every prediction made with the keyboard or a screen reader.

**Technical impact:** None.

**User impact:** They must go through the whole page again. The result itself is announced.

**Business impact:** The project names screen-reader users as a target group.

**Recommended solution:** Use `aria-disabled` and ignore the press instead of `disabled`.

**Implementation approach:** `WicketAlerts.tsx:98` already does it this way. In the small card, move the focus to the confirmation.

**Possible side effects of the fix:** The styles use `data-locked`, so they stay. Tests that look for `disabled` need the other attribute.

**Verification and regression testing:** A test that the focus is still inside the panel after saving.

---

### AI-004: The check on AI answers accepts numbers of the wrong player

| Field | Value |
|---|---|
| Category | AI features |
| Status | Confirmed issue |
| Evidence level | E1 Reproduced |
| Severity | Medium |
| Priority | P2 |
| Location | `api/src/modules/ai/number-guard.ts:118-146` |
| Function or component | `passesGuard` |
| Estimated complexity | Medium |
| Related | AI-001; stated as a limit in the code and in `ARCHITECTURE.md` section 5 |

**Description:** Every number, name and claim in an answer must exist in the facts. Which number belongs to whom is only checked when a sentence names one player and no team.

**Root cause:** The check compares words and numbers, not statements.

**Current behavior:** With Rao on 40 and Naik on 12, these pass: "A. Rao has 12 and V. Naik has 40." and "Mumbai Monsoons have 40 runs." (the team has 88).

**Expected behavior:** Such answers are thrown away. Source: rule R14, "never invents a number".

**Evidence:** Local test of `passesGuard`: `true` for both.

**Conditions:** A model is configured and mixes up two players, or a player and the team. How often a real model does this is unknown.

**Technical impact:** None.

**User impact:** A false statement with "From the recorded balls" under it.

**Business impact:** It touches the main promise of the product.

**Recommended solution:** Prefer the sentence the code can write itself, and use the model only when the code has no answer. That also saves calls.

**Implementation approach:** In `ask.service.ts`, try `sheet.fromFacts(question)` first. For the rest, refuse answers that name two players, or a team together with a number that is not a team figure.

**Possible side effects of the fix:** Answers sound plainer. The golden set must be run again.

**Verification and regression testing:** Add the two sentences to `number-guard.test.ts`, expecting a refusal.

---

### LOGIC-001: Fans can predict an innings that will never be played, and the prediction waits for ever

| Field | Value |
|---|---|
| Category | Business logic |
| Status | Confirmed issue |
| Evidence level | E1 Reproduced |
| Severity | Medium |
| Priority | P2 |
| Location | `api/migrations/006_place_prediction.sql:21`; `web/src/lib/predict.ts:13` |
| Function or component | `place_prediction`, `nextOpenOver` |
| Estimated complexity | Small: a new migration and one condition in the browser |
| Related | None |

**Description:** A normal match has two innings. During the second one the page offers "over 1" of a third innings, and the server accepts it.

**Root cause:** The rule "the current innings or the next one" fits the endless demo match, and is used for matches that end as well.

**Current behavior:** The server answers 201. After the match the row is still `open` with no points.

**Expected behavior:** No over is offered or accepted after the last innings. Source: rule R10 (FR-PRED-1, FR-PRED-4: overs never bowled become void).

**Evidence:** Local test on `final-2026` in innings 2: `{"innings":3,"over":0,"status":"open"}`. After the match ended: `status: open, points: null`. The browser function returned `{"innings":3,"over":0}` for the last over of innings 2.

**Conditions:** Any match that is not the demo, during the last over of its second innings, or at any time through the API.

**Technical impact:** Rows that are never settled. The page also asks every 30 s for a result that cannot come (`queries.ts:62`).

**User impact:** "Waiting" for ever, for a question that made no sense.

**Business impact:** Small loss of trust in the game. Only matches that an admin runs are affected.

**Recommended solution:** Refuse innings above 2 when the match is not the demo, and stop offering them. Void what is left when a match completes.

**Implementation approach:** Add a migration that replaces `place_prediction` and reads `is_demo`. In `nextOpenOver`, return nothing when a match that is not the demo is in its last over, and show "Predictions are closed".

**Possible side effects of the fix:** `usePrediction` expects an over every time, so its callers need the empty case.

**Verification and regression testing:** A test that predicts innings 3 of a normal match and expects a refusal, and one for the page in the last over.

---

### SEC-006: The documented overall request limit does not exist

| Field | Value |
|---|---|
| Category | Security and availability |
| Status | Confirmed issue |
| Evidence level | E1 Reproduced |
| Severity | Medium |
| Priority | P2 |
| Location | `api/src/app.ts:21-61`; `docs/06-api-design.md:330` |
| Function or component | `createApp` |
| Estimated complexity | Small |
| Related | SCALE-001, INFRA-002 |

**Description:** The design promises a safety net of 600 requests a minute for each address. It was never built, so all public reads are unlimited.

**Root cause:** Each feature brought its own limit. The general one belongs to no feature and was left out.

**Current behavior:** `GET /balls` returns about 330 kB before compression, needs two database queries, and can be called without any limit.

**Expected behavior:** 429 after 600 requests a minute. Source: rule R20.

**Evidence:** No such limiter in `app.ts` or anywhere in `api/src`. Local run: 100 callers in a loop got 194 replies a second, none refused, while a login took up to 481 ms instead of 9. The live server is smaller and its database further away, see SCALE-001.

**Conditions:** One script, or a broken client that asks in a loop.

**Technical impact:** All four database connections are busy. Balls still arrive, because they have their own.

**User impact:** Pages, logins and predictions become slow for everyone.

**Business impact:** One person can spoil the site without effort.

**Recommended solution:** Add the limiter as documented, before the routes.

**Implementation approach:** One `rateLimit` with 600 a minute for each address, skipping `/api/health`. **Fix INFRA-002 first.** Otherwise all visitors together share the 600.

**Possible side effects of the fix:** A shared office or a test harness with one address also has one limit. 600 a minute is generous for that.

**Verification and regression testing:** A contract test with a small limit, like the existing ones.

---

### TEST-001: No test runs the page against the real API in a browser

| Field | Value |
|---|---|
| Category | Tests |
| Status | Confirmed issue |
| Evidence level | E1 Reproduced |
| Severity | Medium |
| Priority | P2 |
| Location | `web/test/`; `docs/09-testing-qa.md` section 5 |
| Function or component | Test suites |
| Estimated complexity | Medium |
| Related | API-001, A11Y-001 |

**Description:** 1,529 tests cover the two halves well, each with a stand-in for the other. The test plan promises browser tests for eight journeys. None exists.

**Root cause:** Playwright was planned and never added.

**Current behavior:** API-001 passed both suites, because one side checks that the header is sent and the other that it is used, but never across two origins.

**Expected behavior:** The eight journeys E1 to E8. Source: `docs/09-testing-qa.md` section 5.

**Evidence:** No Playwright in either `package.json`. `web/test/chat-panel.test.tsx:229` builds its own reply with the header.

**Conditions:** Faults that need two origins, real focus, layout or a real offline worker.

**Technical impact:** This kind of fault is only found by hand.

**User impact:** As in API-001 and A11Y-001.

**Business impact:** Late changes carry more risk.

**Recommended solution:** Start with three journeys: follow the match, predict, and chat until the limit.

**Implementation approach:** Playwright against the built page and a local API with fast balls, as an extra job in CI.

**Possible side effects of the fix:** A few minutes more in CI.

**Verification and regression testing:** The chat test fails before the fix of API-001 and passes after it.

---

### AI-003: With two providers the waiting times add up to twice the promised limit

| Field | Value |
|---|---|
| Category | AI features |
| Status | Confirmed issue |
| Evidence level | E1 Reproduced |
| Severity | Low |
| Priority | P2 |
| Location | `api/src/modules/ai/llm-client.ts:66,94-102` |
| Function or component | `complete` |
| Estimated complexity | Small |
| Related | AI-002; known as KB-28 |

**Description:** The time limit applies to each provider, one after the other.

**Root cause:** `complete` passes the full limit to every provider in the loop.

**Current behavior:** A chat message waited 3.0 s when both providers were slow. Ask would wait up to 8 s.

**Expected behavior:** 1.5 s for moderation and 4 s for Ask in total. Source: FR-CHAT-3 in `docs/01-prd.md`, `ARCHITECTURE.md` section 5.

**Evidence:** Local test with two providers that never answer: "moderation took 3027 ms".

**Conditions:** A fallback provider is configured and both are slow.

**Technical impact:** None.

**User impact:** A slow chat at a bad moment.

**Business impact:** Small.

**Recommended solution:** One limit for the whole call.

**Implementation approach:** Note the end time once, and give each provider only what is left.

**Possible side effects of the fix:** The fallback gets little time when the first provider hangs. Give the first one a share, for example 60%.

**Verification and regression testing:** The test above, expecting less than 1.7 s.

---

### API-002: Very large prediction numbers cause a server error

| Field | Value |
|---|---|
| Category | API and integration |
| Status | Confirmed issue |
| Evidence level | E1 Reproduced |
| Severity | Low |
| Priority | P2 |
| Location | `api/src/modules/predictions/predictions.routes.ts:17-18` |
| Function or component | `PredictionBody` |
| Estimated complexity | Small |
| Related | REL-001 |

**Description:** `innings` and `over` have a lower limit but no upper limit. A number above 2,147,483,647 does not fit the database type.

**Root cause:** The upper limit was forgotten here. The same fields have one in Ask (`ask.routes.ts:19`).

**Current behavior:** 500 `INTERNAL`.

**Expected behavior:** 400 `VALIDATION_ERROR`. Source: rule R18, `docs/06-api-design.md` section 3.

**Evidence:** Local: `{"innings":3000000000,"over":1,"bucket":"0-5"}` and the same with `over` both gave 500.

**Conditions:** A logged-in client sends such a number. The page never does.

**Technical impact:** Logged as a server fault, which hides real ones.

**User impact:** None in the page.

**Business impact:** It looks careless to someone who tests the API.

**Recommended solution:** Add an upper limit.

**Implementation approach:** Use the limits from Ask.

**Possible side effects of the fix:** None.

**Verification and regression testing:** Contract tests with one number above the limit for each field.

---

### CODE-001: Wrong singulars in results and answers: "won by 1 wickets"

| Field | Value |
|---|---|
| Category | Code quality |
| Status | Confirmed issue |
| Evidence level | E1 Reproduced |
| Severity | Low |
| Priority | P2 |
| Location | `api/src/modules/simulator/engine.ts:174,176`; `api/src/modules/ai/answer-from-facts.ts:39,45,53,59,64` |
| Function or component | `resultText`, `playerAnswer` |
| Estimated complexity | Small |
| Related | LOGIC-004; known as KB-36 |

**Description:** Several sentences put a number in front of a fixed plural.

**Root cause:** The same file has a helper for plurals, and so do three other files of the API, but these sentences do not use it.

**Current behavior:** "A won by 1 wickets", "B won by 1 runs", "A. Rao has 1 off 1 balls, out run out."

**Expected behavior:** "1 wicket", "1 run", "1 ball", "run out".

**Evidence:** Local test of `resultText` and `answerFromFacts`.

**Conditions:** Whenever the number is 1. Close finishes are the matches people look at most.

**Technical impact:** The helper is written four times in the API.

**User impact:** It looks careless in a prominent place.

**Business impact:** Small.

**Recommended solution:** Use one shared helper.

**Implementation approach:** Move `plural` into `api/src/lib` and use it in the listed lines.

**Possible side effects of the fix:** Stored results keep the old wording. The number guard treats "1 wicket" like before.

**Verification and regression testing:** Unit tests with the number 1.

---

### CONF-002: A changed colour script, icon or picture never reaches returning visitors

| Field | Value |
|---|---|
| Category | Configuration |
| Status | Confirmed issue |
| Evidence level | E1 Reproduced |
| Severity | Low |
| Priority | P2 |
| Location | `web/vite.config.ts:16-18`; `web/sw/sw.js:53-62` |
| Function or component | `serviceWorker` build step |
| Estimated complexity | Small |
| Related | PERF-001 |

**Description:** The offline worker keeps files until its version changes. The version is made from file names. Files in `public/` keep their name when their content changes.

**Root cause:** The comment says "a version that changes whenever a file does". That holds only for files with a hash in the name.

**Current behavior:** After changing `theme.js`, the new `sw.js` is identical to the old one, so browsers keep the old copy.

**Expected behavior:** A new version. Source: the comment in `vite.config.ts:8`.

**Evidence:** Two builds of the copy, with one colour changed in `public/theme.js` between them. `cmp` reports the two `sw.js` files as identical and the two `theme.js` files as different.

**Conditions:** A release that changes only files in `public/`: `theme.js`, `ball.webp`, `logo.svg`, the icons or the manifest. The next release with a code change repairs it.

**Technical impact:** Old and new files can be mixed.

**User impact:** Wrong colours or an old picture, for example a dark page with the old browser bar.

**Business impact:** Small, and hard to understand when it happens.

**Recommended solution:** Put the content of those files into the version.

**Implementation approach:** Read each listed public file in the build step and add it to the hash.

**Possible side effects of the fix:** None.

**Verification and regression testing:** Extend `service-worker.test.ts`: change a public file and expect another version.

---

### DEP-001: CI lacks the dependency check and the daily live check that the documents describe

| Field | Value |
|---|---|
| Category | Dependencies and pipeline |
| Status | Confirmed issue |
| Evidence level | E1 Reproduced |
| Severity | Low |
| Priority | P2 |
| Location | `.github/workflows/ci.yml`; `docs/07-security-privacy.md` section 5; `docs/14-deployment-operations.md` sections 5 and 8 |
| Function or component | Pipeline |
| Estimated complexity | Small |
| Related | OBS-001 |

**Description:** The security document says a dependency check fails the build and that Dependabot is on. The operations document describes a nightly run against the live link. The workflow has neither.

**Root cause:** The documents describe the plan, the workflow what was built.

**Current behavior:** Known weaknesses in packages would go unnoticed. Today there are none: `npm audit` reports 0 for both apps.

**Expected behavior:** As documented.

**Evidence:** `ci.yml` contains no `npm audit` and no `schedule`. `.github/` holds only that file.

**Conditions:** Until 31 January, while nobody is working on the code.

**Technical impact:** None today.

**User impact:** None today.

**Business impact:** Small, and cheap to fix.

**Recommended solution:** Add both.

**Implementation approach:** `npm audit --omit=dev --audit-level=high` in the check job, and a scheduled job with `npm run live-check`. It runs without passwords and only reads then.

**Possible side effects of the fix:** A new report in a package can turn CI red without a change of code.

**Verification and regression testing:** Start the scheduled job once by hand.

---

### LOGIC-003: After deleting old games, no new match is added

| Field | Value |
|---|---|
| Category | Business logic |
| Status | Confirmed issue |
| Evidence level | E1 Reproduced |
| Severity | Low |
| Priority | P2 |
| Location | `api/src/modules/matches/matches.repo.ts:73-81` |
| Function or component | `addNextMatch` |
| Estimated complexity | Small: one line of SQL |
| Related | LOGIC-002 |

**Description:** The comment in the code says "Delete old games if more are ever needed". Doing that does not work.

**Root cause:** The next number is the count of games plus one. After a deletion that number belongs to a game that still exists, and the insert is skipped silently.

**Current behavior:** With 20 games, deleting the three oldest gives 17, so the next name is number 18, which exists.

**Expected behavior:** A new match appears. Source: the comment in the code, and rule R17.

**Evidence:** Local test: after deleting the 3 oldest of 20 finished games and calling the function twice, open games: 0.

**Conditions:** Someone follows the advice in the comment.

**Technical impact:** The documented repair fails without a message.

**User impact:** None directly.

**Business impact:** It costs time in the moment when an evaluator is waiting.

**Recommended solution:** Take the highest number in use and add one.

**Implementation approach:** Read the number from the end of the id with `max(...)`, and keep `on conflict do nothing` for two servers starting together.

**Possible side effects of the fix:** The cap of 20 must then count rows and not numbers.

**Verification and regression testing:** A test that deletes the oldest game and expects a new match.

---

### REL-001: Mistakes by the caller are reported as server failures

| Field | Value |
|---|---|
| Category | Error handling |
| Status | Confirmed issue |
| Evidence level | E1 Reproduced |
| Severity | Low |
| Priority | P2 |
| Location | `api/src/lib/errors.ts:38-58` |
| Function or component | `errorHandler` |
| Estimated complexity | Small |
| Related | API-002, API-003; known as KB-24 |

**Description:** The framework marks some errors as the caller's fault with their own status. The handler knows two of them and turns all others into 500.

**Root cause:** Only `entity.too.large` and `entity.parse.failed` are recognised. The status on the error is logged but not used.

**Current behavior:** `GET /api/matches/%ff`, a body with `charset=latin1` and an unknown `Content-Encoding` each give 500.

**Expected behavior:** 400, 415 and 415. Source: rule R18.

**Evidence:** Local requests, all three `{"error":{"code":"INTERNAL"}}`.

**Conditions:** Scanners and broken clients send these all the time on a public address.

**Technical impact:** "unhandled error" lines at error level hide real faults.

**User impact:** None in the page.

**Business impact:** Slower diagnosis.

**Recommended solution:** Keep a 4xx status that the error itself carries.

**Implementation approach:** After the two known types, answer with `status` when it is from 400 to 499, with a general code and message.

**Possible side effects of the fix:** Never pass the original message on. It can repeat input.

**Verification and regression testing:** Contract tests for the three requests.

---

### REL-002: A viewer whose ball number is ahead of the server sees "Live" and no balls

| Field | Value |
|---|---|
| Category | Reliability |
| Status | Confirmed issue |
| Evidence level | E1 Reproduced |
| Severity | Low |
| Priority | P2 |
| Location | `api/src/modules/realtime/replay.ts:42,83,99`; `web/src/lib/live-client.ts:194-205,208` |
| Function or component | `ReplayChannel`, `LiveClient` |
| Estimated complexity | Small on each side |
| Related | known as KB-25 |

**Description:** If the database is restored or replaced, ball numbers start lower than what an open page already has. The server then holds back every new ball as "already sent".

**Root cause:** The number from the client is trusted, and the closing message repeats it instead of the real last number. So the page cannot notice either.

**Current behavior:** `since=999999`: `replay_complete` answers `last_seq: 999999`, and none of the next 9 balls arrives. The page shows "Live".

**Expected behavior:** The page notices and starts again. Source: rule R9 and `docs/09-testing-qa.md` section 10, first row.

**Evidence:** Local WebSocket test: "balls received 0 of 9 bowled". Browser client test: states `connecting,live`, balls shown 0 of 3.

**Conditions:** Pages that stay open while the database is moved or restored. The service has moved several times this week, so another move is likely. A fresh page is not affected.

**Technical impact:** The safety check for silence does not help, because it asks for balls after the same high number.

**User impact:** A frozen score that claims to be live.

**Business impact:** Confusing right after a move.

**Recommended solution:** Send the real last number, and let the page reset when it is lower than its own.

**Implementation approach:** In `run`, report the last stored number. In `handle`, compare it with `lastSeq`, clear the store and reconnect from the start.

**Possible side effects of the fix:** Two unit tests expect today's behavior ("keeps that seq") and must change.

**Verification and regression testing:** The two tests above, with the opposite expectation.

---

### SEC-002: Names can be invisible, reversed, or copy "Admin"

| Field | Value |
|---|---|
| Category | Security and safety |
| Status | Confirmed issue |
| Evidence level | E1 Reproduced |
| Severity | Low |
| Priority | P2 |
| Location | `api/src/modules/auth/auth.schemas.ts:16-21` |
| Function or component | `SignupBody` |
| Estimated complexity | Small |
| Related | SEC-001 |

**Description:** The name check removes only control characters. Characters that take no space, or that reverse the reading direction, pass.

**Root cause:** Chat text goes through a cleaning step (`chat.routes.ts:17`). Names do not, and no name is reserved.

**Current behavior:** A zero-width space alone, a name starting with the right-to-left override, and the name "Admin" were all accepted.

**Expected behavior:** At least one visible character, no direction controls, and no name that suggests an official role. Source: assumption, in line with "1 to 40 characters".

**Evidence:** Local signups with `\u200b`, `\u202eAdmin` and `Admin`: 201 each.

**Conditions:** Anyone, at signup.

**Technical impact:** Direction controls can also disturb the text beside the name. They are not removed from chat messages either.

**User impact:** Messages without a sender, or that seem to come from the staff.

**Business impact:** Small, but it invites tricks in a public chat.

**Recommended solution:** Clean names like messages, and refuse a short list of reserved names.

**Implementation approach:** Move the cleaning step into a shared helper, add the direction controls (U+202A to U+202E, U+2066 to U+2069), and require a letter or a digit.

**Possible side effects of the fix:** Right-to-left names still work, because letters carry their own direction.

**Verification and regression testing:** Unit tests with the three names.

---

### SEC-005: The example secret from the repository is accepted in production

| Field | Value |
|---|---|
| Category | Security |
| Status | Confirmed issue |
| Evidence level | E1 Reproduced |
| Severity | Low |
| Priority | P2 |
| Location | `api/src/config/env.ts:23`; `api/.env.example:15` |
| Function or component | `EnvSchema` |
| Estimated complexity | Small |
| Related | CONF-001 |

**Description:** The server refuses a secret that is too short. The placeholder in the example file is long enough to pass.

**Root cause:** Only the length is checked. The risk list in `docs/07` (S3) says this check covers a "weak or default" secret.

**Current behavior:** A server with `NODE_ENV=production` and the placeholder starts normally.

**Expected behavior:** It refuses to start. Source: `docs/07-security-privacy.md` section 8, S3.

**Evidence:** My local copy ran exactly that way for the whole audit: `"env":"production"`, `api listening`.

**Conditions:** Someone copies `.env.example` to a server. `render.yaml` generates a random secret, so a service built from it is safe.

**Technical impact:** Anyone who reads the repository could sign an admin token.

**User impact:** None today.

**Business impact:** It matters more once the repository is public.

**Recommended solution:** Refuse known placeholders in production. Require a hashing cost of at least 10 there.

**Implementation approach:** Add a check to `EnvSchema` that looks for `replace-with` and `change-me` when `NODE_ENV` is `production`.

**Possible side effects of the fix:** None for correct setups.

**Verification and regression testing:** Unit tests in the "env validation" group.

---

### A11Y-002: The end of a match is often not announced to screen readers

| Field | Value |
|---|---|
| Category | Accessibility |
| Status | Confirmed issue |
| Evidence level | E1 Reproduced |
| Severity | Low |
| Priority | P3 |
| Location | `web/src/lib/spoken.ts:10-18` |
| Function or component | `spoken` |
| Estimated complexity | Small |
| Related | None |

**Description:** Wickets, ends of overs and new innings are announced. Reaching the target in the middle of an over is not.

**Root cause:** The function has no case for it.

**Current behavior:** Nothing is said for the winning run. In the demo the next thing announced is "New innings".

**Expected behavior:** "Target reached" with the score. Source: rule R21, acceptance criterion US-10 in `docs/01-prd.md`.

**Evidence:** Local call with a four that wins the match: `null` at both levels.

**Conditions:** A successful chase that does not end on the last ball of an over.

**Technical impact:** None.

**User impact:** The most important moment of the match is missing.

**Business impact:** Small.

**Recommended solution:** Add the case before the others.

**Implementation approach:** When the target is reached with this ball, return the description, "Target reached" and the score.

**Possible side effects of the fix:** None.

**Verification and regression testing:** A unit test with that ball.

---

### API-003: Wicket alerts accept a match id that breaks the query

| Field | Value |
|---|---|
| Category | API and integration |
| Status | Confirmed issue |
| Evidence level | E1 Reproduced |
| Severity | Low |
| Priority | P3 |
| Location | `api/src/modules/push/push.routes.ts:26` |
| Function or component | `SubscribeBody` |
| Estimated complexity | Small |
| Related | REL-001 |

**Description:** Every other route checks the match id against the agreed pattern. This one only checks its length.

**Root cause:** The id comes in the body here, so the shared check for addresses was not used.

**Current behavior:** An id with a null character gives 500.

**Expected behavior:** 404 `MATCH_NOT_FOUND` like everywhere else, or 400.

**Evidence:** Local: `match_id: "a\u0000b"` gave 500 `INTERNAL`.

**Conditions:** A logged-in client sends such an id. The page never does.

**Technical impact:** A false alarm in the log.

**User impact:** None.

**Business impact:** Negligible.

**Recommended solution:** Use the same pattern.

**Implementation approach:** Export the pattern from `matches/params.ts` and use it in the schema.

**Possible side effects of the fix:** None.

**Verification and regression testing:** A contract test with the null character.

---

### DOC-002: Several documents describe things that do not exist or are out of date

| Field | Value |
|---|---|
| Category | Documentation |
| Status | Confirmed issue |
| Evidence level | E1 Reproduced |
| Severity | Low |
| Priority | P3 |
| Location | `docs/01-prd.md:202`; `docs/05-database-design.md:399`; `docs/06-api-design.md:330,341,356`; `docs/07-security-privacy.md` section 4.2; `docs/14-deployment-operations.md:14-30,75,194`; `api/.env.example:36-37`; `ARCHITECTURE.md:242` |
| Function or component | None: several documents |
| Estimated complexity | Small |
| Related | SEC-006, DEP-001, PRIV-001; partly KB-38 |

**Description:** Commands, a header, a setting, a collection and places are named that the code does not have.

**Root cause:** The planning documents were kept as they were, and nothing marks which parts were not built.

**Current behavior:** Missing: `npm run test:contract`, `npm run db:dump`, `npm run seed`, the `X-API-Version` header, the Postman collection, the lint rule for queries, and any use of `REDIS_URL`. The region is given as Singapore in one place and Oregon in another.

**Expected behavior:** Documents match the code, or say "planned".

**Evidence:** Searches in the repository for each name.

**Conditions:** Someone follows the documents, for example `db:dump` before a risky change.

**Technical impact:** A backup step that does not exist gives false safety.

**User impact:** None.

**Business impact:** Evaluators read the documents and compare.

**Recommended solution:** Correct the lines, or add one sentence at the top of each planning document.

**Implementation approach:** Remove `REDIS_URL` from the example file. Name the real region.

**Possible side effects of the fix:** None.

**Verification and regression testing:** Run each command that the documents name.

---

### LOGIC-004: A chase can end with "won by 0 wickets"

| Field | Value |
|---|---|
| Category | Business logic |
| Status | Confirmed issue |
| Evidence level | E1 Reproduced |
| Severity | Low |
| Priority | P3 |
| Location | `api/src/modules/simulator/engine.ts:208-212,225-229,174` |
| Function or component | `nextDelivery`, `resultText` |
| Estimated complexity | Small |
| Related | CODE-001 |

**Description:** A run out can bring runs. If the tenth wicket falls on the run that reaches the target, the result text counts ten lost wickets.

**Root cause:** The wicket is always counted, even when the winning run was completed first.

**Current behavior:** "Kolkata Comets won by 0 wickets".

**Expected behavior:** The match ends with the winning run, so the side won by 1 wicket. Source: the rules of cricket, and rule R6.

**Evidence:** Local test with a match state of 99 runs, 9 wickets and target 100: random seeds 618 and 1712 both give that text.

**Conditions:** Nine wickets down, one or two runs needed, and a run out with a run. Very rare.

**Technical impact:** None.

**User impact:** An impossible result on the scorecard.

**Business impact:** Negligible.

**Recommended solution:** Do not count the wicket when the runs of that ball reach the target.

**Implementation approach:** In `nextDelivery`, decide whether the chase is won before adding the wicket, and store the ball without one.

**Possible side effects of the fix:** It changes which random numbers are used for that ball only.

**Verification and regression testing:** A unit test with the state above.

---

### LOGIC-006: Ask says "The match hasn't started yet" after an opening wide

| Field | Value |
|---|---|
| Category | Business logic |
| Status | Confirmed issue |
| Evidence level | E1 Reproduced |
| Severity | Low |
| Priority | P3 |
| Location | `api/src/modules/ai/answer-from-facts.ts:135`; `api/src/modules/ai/facts.ts:83` |
| Function or component | `answerFromFacts` |
| Estimated complexity | Small: one condition |
| Related | None |

**Description:** If the first ball of an innings is a wide or a no-ball, there is already a run on the board, but the answer denies that the match has begun.

**Root cause:** The check looks at legal balls, not at balls.

**Current behavior:** Question "What's the score?" at 1/0: "The match hasn't started yet." The same happens in a chase.

**Expected behavior:** "Mumbai Monsoons are 1/0 after 0.0 overs." Source: rule R14, answers come from stored data.

**Evidence:** Local test with one wide as the only ball, in the first and in the second innings.

**Conditions:** About 4.5% of innings start with a wide or a no-ball. It lasts until the first legal ball, about 2.5 s. Only without a model, or when its answer is rejected.

**Technical impact:** None.

**User impact:** A wrong answer, though only for a moment.

**Business impact:** Small, but the product promises "Every fact. Proven."

**Recommended solution:** Ask whether any ball exists.

**Implementation approach:** Add the number of all deliveries to the facts, or test for `current_bowler`, which exists from the first ball.

**Possible side effects of the fix:** Tests of the fact sheet compare whole objects and may need the new field.

**Verification and regression testing:** A unit test with a single wide.

---

### PERF-001: Files that never change are checked again on every visit

| Field | Value |
|---|---|
| Category | Performance |
| Status | Confirmed issue |
| Evidence level | E1 Reproduced |
| Severity | Low |
| Priority | P3 |
| Location | `web/vercel.json:8-22` |
| Function or component | Response headers |
| Estimated complexity | Small |
| Related | CONF-002 |

**Description:** The built files have a hash in their name, so they could be kept for ever. The host sends the cautious default instead.

**Root cause:** No rule for `/assets/`.

**Current behavior:** `Cache-Control: public, max-age=0, must-revalidate`.

**Expected behavior:** `public, max-age=31536000, immutable` for `/assets/`.

**Evidence:** Header of the main script on the live link.

**Conditions:** Return visits before the offline worker is installed, and browsers without it.

**Technical impact:** One extra trip for each file.

**User impact:** A slightly slower start on a slow phone connection.

**Business impact:** Small.

**Recommended solution:** Add the rule.

**Implementation approach:** One more entry in `headers`, for `/assets/(.*)` only.

**Possible side effects of the fix:** None, because a changed file gets a new name.

**Verification and regression testing:** The header check.

---

### REL-003: A ball loses its commentary line when the server stops at the wrong moment

| Field | Value |
|---|---|
| Category | Reliability |
| Status | Confirmed issue |
| Evidence level | E1 Reproduced |
| Severity | Low |
| Priority | P3 |
| Location | `api/src/modules/ai/commentary.ts:62,91-93`; `api/src/server.ts:41-52` |
| Function or component | `createCommentary`, `shutdown` |
| Estimated complexity | Small |
| Related | known as KB-26 |

**Description:** Lines are written shortly after each ball from a list in memory. What is on the list when the process ends is gone, and a failed write is not tried again.

**Root cause:** Nothing looks for stored balls without a line. A `drain()` function exists, but the shutdown does not call it.

**Current behavior:** After stopping the local server, 1 of 847 balls had no line and never got one.

**Expected behavior:** Every ball has exactly one line. Source: rule R13 (FR-AI-1).

**Evidence:** Database query after the test runs: `847 | 1`.

**Conditions:** Each restart or deploy, and each database fault while a line is written.

**Technical impact:** Small gaps in the data.

**User impact:** The page shows a plain description instead, so it is hardly visible.

**Business impact:** Negligible.

**Recommended solution:** Wait for the list on shutdown, and fill gaps at start-up with the template.

**Implementation approach:** Call `commentary.drain()` after `simulator.stopAll()` with a time limit.

**Possible side effects of the fix:** The shutdown takes slightly longer. It has a limit of 10 s.

**Verification and regression testing:** A test that stops with a waiting line and expects none missing.

---

### REL-004: On a very slow network the saved app does not open

| Field | Value |
|---|---|
| Category | Reliability |
| Status | Confirmed issue |
| Evidence level | E2 Traced |
| Severity | Low |
| Priority | P3 |
| Location | `web/sw/sw.js:37-51` |
| Function or component | `page` |
| Estimated complexity | Small |
| Related | known as KB-37 |

**Description:** The app is saved for offline use, but the saved copy is only used when the network fails, not when it hangs.

**Root cause:** `fetch(req)` has no time limit.

**Current behavior:** With a connection that accepts requests and never answers, the visitor waits until the browser gives up.

**Expected behavior:** The saved page after a few seconds. Source: rule R16 and the product goal "Calm under load".

**Evidence:** Trace: navigation, `page(req)`, `await fetch(req)`. Only the `catch` branch reads the saved copy.

**Conditions:** Weak mobile coverage, for example in a train.

**Technical impact:** None.

**User impact:** A blank page, although the app is on the phone.

**Business impact:** It weakens the offline feature, which counts as a bonus.

**Recommended solution:** Use the saved page when nothing has arrived after about 3 seconds.

**Implementation approach:** Race the request against a timer, and let the request finish in the background to refresh the copy.

**Possible side effects of the fix:** Right after a deploy a slow visitor may see the previous version once.

**Verification and regression testing:** A service worker test with a request that never answers.

---

### SEC-003: The page may send data to any app hosted on Render

| Field | Value |
|---|---|
| Category | Security |
| Status | Confirmed issue |
| Evidence level | E1 Reproduced |
| Severity | Low |
| Priority | P3 |
| Location | `web/vercel.json:42` |
| Function or component | `Content-Security-Policy`, `connect-src` |
| Estimated complexity | Small |
| Related | AUTH-002; known as KB-32 |

**Description:** The login token is kept where scripts of the page can read it. The site relies on its security policy to stop a stolen token from leaving. That policy allows every address under `onrender.com`, where anyone can host an app.

**Root cause:** A wildcard is convenient, because the API address keeps changing.

**Current behavior:** `connect-src 'self' https://*.onrender.com wss://*.onrender.com`

**Expected behavior:** Only the exact API address. Source: `docs/07-security-privacy.md` section 4.3.

**Evidence:** The header of the live page, read on 26 December.

**Conditions:** Only together with a script injection. I found none: React escapes all text, raw HTML is banned by a lint rule, and scripts load only from the site itself.

**Technical impact:** The second line of defense has a hole.

**User impact:** None today.

**Business impact:** None today.

**Recommended solution:** Name the exact host.

**Implementation approach:** Replace both wildcards, and put this step into the guide for moving the API.

**Possible side effects of the fix:** Forgetting it at the next move cuts the page off from the API.

**Verification and regression testing:** The header check, then a look at the live page.

---

### SEC-004: The database server's identity is not checked in production

| Field | Value |
|---|---|
| Category | Security |
| Status | Confirmed issue |
| Evidence level | E2 Traced |
| Severity | Low |
| Priority | P3 |
| Location | `render.yaml:32-33`; `api/src/db/pool.ts:11-12` |
| Function or component | `sslOption` |
| Estimated complexity | Small |
| Related | accepted risk in `ARCHITECTURE.md` section 9; KB-32 |

**Description:** The connection is encrypted, but the server's certificate is not verified.

**Root cause:** The certificate of the Supabase pooler is not in the list Node trusts, and its own certificate was not added.

**Current behavior:** `rejectUnauthorized: false`.

**Expected behavior:** Full verification with the provider's certificate. Source: `docs/07-security-privacy.md` section 3.

**Evidence:** `DATABASE_SSL: no-verify` in `render.yaml`, which leads to the line quoted above.

**Conditions:** Someone must control the network between the API and the database.

**Technical impact:** Such a person could read and change all data, including password hashes.

**User impact:** None unless it happens.

**Business impact:** Low likelihood.

**Recommended solution:** Provide the certificate and verify.

**Implementation approach:** Add a setting that holds the certificate text, pass it as `ssl.ca`, and set `DATABASE_SSL=verify`.

**Possible side effects of the fix:** When the provider changes its certificate, the API cannot connect until the setting is updated.

**Verification and regression testing:** The API starts with `verify`, and refuses a wrong certificate.

---

### SEC-007: The word list refuses real Indian names and lets plain insults through

| Field | Value |
|---|---|
| Category | Security and safety |
| Status | Confirmed issue |
| Evidence level | E1 Reproduced |
| Severity | Low |
| Priority | P3 |
| Location | `api/src/modules/chat/wordlist.ts:9-39` |
| Function or component | `wordlistVerdict` |
| Estimated complexity | Small |
| Related | AI-001, SEC-001 |

**Description:** The list is the only moderator while no model is configured. It errs in both directions.

**Root cause:** The strong words match any word that starts with them. The comment in the file names this limit and expects a model to cover the rest.

**Current behavior:** Refused: "Shitij is batting well", "Shitanshu Kotak", "Lund bowled him", "Randi is here". Allowed: "you are trash", "go die", "u r useless", and a swear word with one Cyrillic letter.

**Expected behavior:** Common names pass, and direct insults are refused. Source: rule R12.

**Evidence:** Local test of about 40 sentences.

**Conditions:** Ordinary use of the chat.

**Technical impact:** None.

**User impact:** A fan called Shitij cannot be greeted. Insults stay visible.

**Business impact:** Moderation is a scored feature.

**Recommended solution:** Extend the list of allowed names and the insult pattern a little. The model covers the rest.

**Implementation approach:** Add the names to `ALLOW`, and "trash", "useless" and "go die" to the patterns. Convert look-alike letters before matching.

**Possible side effects of the fix:** Every new word can create new false hits. The existing tests show how to guard against that.

**Verification and regression testing:** Add the sentences above to `wordlist.test.ts`.

---

### STATE-001: After a rate limit the page keeps redrawing four times a second

| Field | Value |
|---|---|
| Category | State management |
| Status | Confirmed issue |
| Evidence level | E1 Reproduced |
| Severity | Low |
| Priority | P3 |
| Location | `web/src/lib/use-cooldown.ts:8-12` |
| Function or component | `useCooldown` |
| Estimated complexity | Small |
| Related | API-001 |

**Description:** The countdown starts a timer that is only stopped by the next countdown or by leaving the section.

**Root cause:** The effect depends on the end time, which does not change when the time is over.

**Current behavior:** 40 redraws in the 10 seconds after the countdown ended.

**Expected behavior:** None.

**Evidence:** Local test with a stand-in clock.

**Conditions:** After the first 429 in Chat or Ask, until the section is left.

**Technical impact:** The whole chat list, up to 200 messages, is worked out again each time.

**User impact:** More battery use on a phone.

**Business impact:** Negligible.

**Recommended solution:** Stop the timer when the end is reached.

**Implementation approach:** In the interval, clear it when `Date.now() >= until`.

**Possible side effects of the fix:** None.

**Verification and regression testing:** The test above, expecting at most one more redraw.

---

### TEST-003: Two protections can be removed without any test noticing

| Field | Value |
|---|---|
| Category | Tests |
| Status | Confirmed issue |
| Evidence level | E1 Reproduced |
| Severity | Low |
| Priority | P3 |
| Location | `api/test/unit/ask.test.ts` ("rejects LLM output that contains a banned word"); `api/src/modules/ai/ask.service.ts:67`; `api/src/modules/auth/auth.service.ts:27` |
| Function or component | `phrase`, `login` |
| Estimated complexity | Small |
| Related | AI-001 |

**Description:** I broke 19 rules one at a time in a copy. The tests noticed 17. The other two are the check of AI answers for abusive words, and the step that makes a login for an unknown email take as long as one with a wrong password.

**Root cause:** The first test looks for `f*ck` in the answer, but the cleaning step has already removed the star, so it passes either way. The second protection has no test.

**Current behavior:** Both can disappear in a later change.

**Expected behavior:** A failing test. Source: `docs/07-security-privacy.md` sections 2.1 and 7.

**Evidence:** The related tests passed with `wordlistVerdict(...)` replaced by `false`, and with the stand-in hash replaced by an empty text.

**Conditions:** A later change to these lines.

**Technical impact:** False safety.

**User impact:** None today.

**Business impact:** Negligible today.

**Recommended solution:** Make the first test expect that the whole answer is replaced. Add a test for the second.

**Implementation approach:** Expect no "you" after the number, or check the logged outcome `wordlist_fail`. For the login, check that `bcrypt.compare` is called with a real hash for an unknown email. Do not measure time.

**Possible side effects of the fix:** None.

**Verification and regression testing:** Break both lines again and see the tests fail.

---

### UI-001: The "Match not found" page keeps the previous title and has no main heading

| Field | Value |
|---|---|
| Category | Frontend |
| Status | Confirmed issue |
| Evidence level | E1 Reproduced |
| Severity | Low |
| Priority | P3 |
| Location | `web/src/pages/MatchCentrePage.tsx:15-64` |
| Function or component | `MatchCentrePage` |
| Estimated complexity | Small |
| Related | A11Y-003 |

**Description:** The title of the browser tab is set inside the live view. When the match cannot be shown, nothing sets it.

**Root cause:** `useTitle` is called on every page except this one and the offline scorecard.

**Current behavior:** The tab still shows the page before, for example the score of another match.

**Expected behavior:** "Match not found".

**Evidence:** In the browser: `/match/zzz` after another page had that page's title. axe: `page-has-heading-one`.

**Conditions:** A wrong or old link, and the saved scorecard while offline.

**Technical impact:** None.

**User impact:** A misleading tab and entry in the history.

**Business impact:** Negligible.

**Recommended solution:** Set a title for each state, and use an `h1`.

**Implementation approach:** Call `useTitle` in the page, and give `EmptyState` a heading option.

**Possible side effects of the fix:** None.

**Verification and regression testing:** A test for the title.

---

### PERF-002: The leaderboard adds up all predictions ever made, on the connection that stores the balls

| Field | Value |
|---|---|
| Category | Performance |
| Status | Potential risk |
| Evidence level | E3 Inferred |
| Severity | Low |
| Priority | P3 |
| Location | `api/src/modules/matches/balls.service.ts:33-39`; `api/src/modules/predictions/predictions.repo.ts:70-83` |
| Function or component | `recordDelivery`, `leaderboard` |
| Estimated complexity | Medium |
| Related | open question 1; known as KB-29 |

**Description:** After each scored over the standings are worked out from every prediction of the match. The demo match never ends and its predictions are never deleted. The next ball waits for this query.

**Root cause:** No limit in time, and no stored totals.

**Current behavior:** Fast with today's small table.

**Expected behavior:** Constant effort. Source: rule R7, a ball at least every 3 s.

**Evidence:** Trace: `await leaderboard(ballPool, ...)` inside the step that the next ball waits for. No retention for `predictions` in `retention.ts`. I did not measure it with many rows.

**Conditions:** Very many predictions, probably far above what this event brings.

**Technical impact:** Late balls in the end.

**User impact:** New fans can never catch up with those who started days earlier.

**Business impact:** The game becomes less attractive over time.

**Recommended solution:** Decide what the board should cover, then limit the query to it.

**Implementation approach:** For example the current match, by innings number. Run the query without waiting, on the other pool.

**Possible side effects of the fix:** It changes what users see, so it is the owner's decision.

**Verification and regression testing:** Fill a local table with a million rows and compare the time between balls.

**To confirm:** The measurement above.

---

### A11Y-003: The settings page skips a heading level

| Field | Value |
|---|---|
| Category | Accessibility |
| Status | Confirmed issue |
| Evidence level | E1 Reproduced |
| Severity | Low |
| Priority | P4 |
| Location | `web/src/pages/SettingsPage.tsx:12,25,42` |
| Function or component | `Setting`, `Celebrations` |
| Estimated complexity | Small |
| Related | UI-001 |

**Description:** The headings go from level 1 to level 3.

**Root cause:** `h3` was chosen for its look.

**Current behavior:** `h1`, then `h3`.

**Expected behavior:** `h2`, with the same look through the class.

**Evidence:** axe in the browser: `heading-order (moderate)`, in light and in dark. Apart from UI-001 and two reports I ruled out (REPORT.md, section 14), no other rule was broken on 15 pages in two themes.

**Conditions:** Always.

**Technical impact:** None.

**User impact:** Slightly harder to navigate by headings.

**Business impact:** Negligible.

**Recommended solution:** Use `h2 className="h3"`.

**Implementation approach:** Two lines.

**Possible side effects of the fix:** None.

**Verification and regression testing:** Add the page to `a11y.test.tsx`.

---

### AUTH-001: A wrong password on the login page ends the session of someone already logged in

| Field | Value |
|---|---|
| Category | Identity and access |
| Status | Confirmed issue |
| Evidence level | E1 Reproduced |
| Severity | Low |
| Priority | P4 |
| Location | `web/src/lib/api.ts:44`; `web/src/pages/AuthPage.tsx:59-78` |
| Function or component | `request`, `AuthPage` |
| Estimated complexity | Small |
| Related | None |

**Description:** Any 401 is read as "your session has expired". The login page is also shown to people who are logged in, and a wrong password there is a 401 too.

**Root cause:** The rule does not look at the kind of error.

**Current behavior:** The visitor is logged out.

**Expected behavior:** The session stays. Better, a logged-in visitor is sent on.

**Evidence:** In the browser: logged in as "Browser Fan", wrong password on `/login`, then no user.

**Conditions:** Someone opens `/login` by hand or from a bookmark while logged in.

**Technical impact:** None.

**User impact:** A small surprise.

**Business impact:** Negligible.

**Recommended solution:** Log out only for `UNAUTHENTICATED`, and redirect logged-in visitors.

**Implementation approach:** Compare `err.error.code` in `request`.

**Possible side effects of the fix:** None.

**Verification and regression testing:** A test for both cases.

---

### TEST-002: Coverage is a target but is never measured

| Field | Value |
|---|---|
| Category | Tests |
| Status | Confirmed issue |
| Evidence level | E1 Reproduced |
| Severity | Low |
| Priority | P4 |
| Location | `api/vitest.config.ts`; `web/vite.config.ts`; `docs/09-testing-qa.md:29` |
| Function or component | Test settings |
| Estimated complexity | Small |
| Related | TEST-003 |

**Description:** The plan asks for 90% in the pure modules and 70% overall. No tool for it is installed.

**Root cause:** Not set up.

**Current behavior:** Unknown to the team. In this audit the API reached 95% of lines. The same tool did not run for the web app.

**Expected behavior:** A number in CI. Source: `docs/09-testing-qa.md`.

**Evidence:** No coverage package in either `package.json`.

**Conditions:** Always.

**Technical impact:** Gaps are found by chance.

**User impact:** None.

**Business impact:** Negligible.

**Recommended solution:** Add the coverage package and print a summary.

**Implementation approach:** `@vitest/coverage-v8`, without a hard limit at first.

**Possible side effects of the fix:** npm removed needed lines from the lock file in earlier installs, as the AI log in the README notes. Check the difference.

**Verification and regression testing:** The summary appears in CI.

---

### UI-002: Match control says "Paused" for a match that never started

| Field | Value |
|---|---|
| Category | Frontend |
| Status | Confirmed issue |
| Evidence level | E1 Reproduced |
| Severity | Low |
| Priority | P4 |
| Location | `web/src/pages/AdminPage.tsx:127` |
| Function or component | `Desk` |
| Estimated complexity | Small |
| Related | None |

**Description:** The table knows three states and leaves out "not started".

**Root cause:** Everything that is neither finished nor running is called paused.

**Current behavior:** "Never started, scheduled. No score yet. Paused".

**Expected behavior:** "Not started".

**Evidence:** In the browser with a new match.

**Conditions:** Each new match, so also the one an evaluator sees first.

**Technical impact:** None.

**User impact:** A moment of doubt.

**Business impact:** Negligible.

**Recommended solution:** Add the state.

**Implementation approach:** Check `m.status === 'scheduled'` first.

**Possible side effects of the fix:** None.

**Verification and regression testing:** A test in `admin.test.tsx`.

---

### UI-003: A name that starts with an emoji shows a broken character in the menu

| Field | Value |
|---|---|
| Category | Frontend |
| Status | Confirmed issue |
| Evidence level | E2 Traced |
| Severity | Low |
| Priority | P4 |
| Location | `web/src/components/AccountMenu.tsx:39` |
| Function or component | `Menu` |
| Estimated complexity | Small |
| Related | None |

**Description:** The round badge takes the first unit of the name, which is only half of an emoji.

**Root cause:** `charAt(0)` works on units, not on characters.

**Current behavior:** A replacement sign.

**Expected behavior:** The emoji.

**Evidence:** Trace: `user.name.trim().charAt(0).toUpperCase()`. Names may contain emoji, see `SignupBody`.

**Conditions:** Such a name.

**Technical impact:** None.

**User impact:** Cosmetic.

**Business impact:** Negligible.

**Recommended solution:** Take the first character.

**Implementation approach:** `[...name.trim()][0]`

**Possible side effects of the fix:** None.

**Verification and regression testing:** A test in `header.test.tsx`.

---

### LOGIC-005: Matches against Mumbai, or between unknown teams, would be played by the wrong sides

| Field | Value |
|---|---|
| Category | Business logic |
| Status | Potential risk |
| Evidence level | E3 Inferred |
| Severity | Low |
| Priority | P4 |
| Location | `api/src/modules/simulator/runner.ts:62-64` |
| Function or component | `initialState` |
| Estimated complexity | Small |
| Related | None |

**Description:** The team names of a match are turned into list positions. A name that is not found, and also position 0 for the second side, are quietly replaced.

**Root cause:** `Math.max(0, ...)` and `Math.max(1, ...)` hide "not found" (-1), and also change the valid position 0.

**Current behavior:** "Delhi Dynamos v Mumbai Monsoons" would be played as Delhi against Delhi. "India v Australia" becomes Mumbai against Delhi.

**Expected behavior:** The named sides play, or the server refuses. Source: assumption.

**Evidence:** The same expression, run on its own: `Delhi Dynamos v Mumbai Monsoons => Delhi Dynamos v Delhi Dynamos`.

**Conditions:** Only when somebody adds such a match directly in the database. Today every such match is Chennai against Kolkata, which works.

**Technical impact:** Wrong names, and the same players on both sides.

**User impact:** A confusing match.

**Business impact:** None today.

**Recommended solution:** Refuse a match whose sides are not both known.

**Implementation approach:** Look both names up, and throw a clear error when either is missing.

**Possible side effects of the fix:** None for existing matches.

**Verification and regression testing:** A unit test for the two pairs above.

**To confirm:** Insert a match with Mumbai Monsoons as `team_b` in a local database and step one ball.

---

### AUTH-002: A token cannot be cancelled before it expires

| Field | Value |
|---|---|
| Category | Identity and access |
| Status | Improvement |
| Evidence level | E2 Traced |
| Severity | Informational |
| Priority | P4 |
| Location | `api/src/modules/auth/token.ts:11-30` |
| Function or component | `verifyToken` |
| Estimated complexity | Medium |
| Related | SEC-003; accepted trade-off in `docs/07-security-privacy.md` section 2.1; KB-32 |

**Description:** Logging out only forgets the token in the browser. A copied token works for up to 24 hours, also after a role change.

**Root cause:** Tokens are checked without the database, which was a deliberate choice.

**Current behavior:** Valid until it expires.

**Expected behavior:** For a real product, a way to end sessions.

**Evidence:** `jwt.verify` and a shape check are the only steps. `requireAdmin` trusts the role inside the token.

**Conditions:** A token is stolen.

**Technical impact:** Changing the secret logs everyone out. That is the only tool.

**User impact:** None today.

**Business impact:** Acceptable for a demo.

**Recommended solution:** Keep it for now. Later, add a version number to each user and check it for admin actions.

**Implementation approach:** One column, one claim, one lookup in `requireAdmin`.

**Possible side effects of the fix:** One query for each admin action.

**Verification and regression testing:** A test that an old token is refused after the number changes.

---

### INFRA-004: The local database is open to the whole network with a known password

| Field | Value |
|---|---|
| Category | Infrastructure |
| Status | Improvement |
| Evidence level | E2 Traced |
| Severity | Informational |
| Priority | P4 |
| Location | `docker-compose.yml:9-10` |
| Function or component | Service `postgres` |
| Estimated complexity | Small |
| Related | None |

**Description:** The port is opened on every network address of the laptop, with `postgres` as user and password.

**Root cause:** The short form of the port setting does that.

**Current behavior:** `"5432:5432"`.

**Expected behavior:** Only this computer.

**Evidence:** The line quoted.

**Conditions:** Someone on the same Wi-Fi, if the firewall allows it. It holds only test data.

**Technical impact:** None today.

**User impact:** None.

**Business impact:** Negligible.

**Recommended solution:** `"127.0.0.1:5432:5432"`

**Implementation approach:** One line.

**Possible side effects of the fix:** None.

**Verification and regression testing:** Setup still works.

---

### INFRA-005: Build steps from others are pinned to a movable version

| Field | Value |
|---|---|
| Category | Dependencies and pipeline |
| Status | Improvement |
| Evidence level | E2 Traced |
| Severity | Informational |
| Priority | P4 |
| Location | `.github/workflows/ci.yml:43,44,66,69` |
| Function or component | `uses:` lines |
| Estimated complexity | Small |
| Related | DEP-001 |

**Description:** `gitleaks/gitleaks-action@v3` and the two GitHub actions follow a tag that their owners can move.

**Root cause:** The common short form.

**Current behavior:** A changed tag would run at once with the token of the workflow.

**Expected behavior:** A fixed commit for actions of third parties.

**Evidence:** The lines named above. The token may only read, which limits the damage.

**Conditions:** The account of an action's owner is taken over.

**Technical impact:** None today.

**User impact:** None.

**Business impact:** Negligible.

**Recommended solution:** Pin the third-party action to a commit.

**Implementation approach:** `uses: gitleaks/gitleaks-action@<commit> # v3`

**Possible side effects of the fix:** Updates need a manual step or Dependabot.

**Verification and regression testing:** CI still passes.
