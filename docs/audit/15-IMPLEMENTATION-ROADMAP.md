# 15 · Implementation roadmap

**State on 25 December.** The P0 code fixes are live since 07:28 UTC, commit `e6b244e`, four P1 fixes since 09:08 UTC, commit `8694a87`, and three more since 10:27 UTC, commit `c426259`.

| P0 | State |
|---|---|
| KB-04, KB-06, KB-07, KB-08, KB-09, KB-10 | **Fixed and live.** KB-06 and KB-08 are checked on the live link; KB-07, KB-09 and KB-10 only locally |
| KB-05 | `render.yaml` names the variables. **You** still add the key by hand under Environment, because Render ignores new `sync: false` names on a service that already exists |
| KB-01, KB-03 | **Waiting for you** |
| KB-45 (new) | Auto-Deploy now waits for CI (you changed it). **Still waiting for you:** plan, `NODE_ENV`, `TRUST_PROXY` |
| KB-02 | Depends on committing in steps until the deadline |
| KB-13, KB-14, KB-16, KB-17 | **Fixed and live.** KB-16 is checked on the live link; the others only locally |
| KB-18, KB-20 | **Fixed and live.** On the live link only the new page and a match started by an admin are checked; the rest only locally |
| KB-19 | **Decided by you:** the check stays. The README and the API document now explain it |
| KB-22 | **Voice for Ask: live** since 11:24 UTC, commit `745be61`, **but not yet tried with a real voice.** It was tested with a fake recogniser, because a test cannot speak. **Wicket alerts: live** since 11:55 UTC, commit `bd3d294`, but no real alert from the live link is confirmed yet. On a local copy, a real Chrome got real alerts through Google's push service, also with the match page closed. Firefox, Safari, Edge and phones are not tried |
| KB-46 | **Server half live** since 14:45 UTC, commit `96869fe`: 3.4 s without a ball instead of 9.5 to 9.9 s, so the target of 3 s was just missed. The late first ball behind that is fixed (locally 2.8 s). **Page half live** since 16:39 UTC, commit `722709f`: a connected fan still saw nothing for 14.6 s at the first of these deploys, and the page now reconnects by itself. **Neither the first-ball fix nor the page half is measured at a live deploy yet** |
| KB-48 (new) | **Fixed and live** since 12:18 UTC, commit `e95d00f`. The old tables are closed to Supabase's own API |
| KB-11, KB-12, KB-15, KB-21, and the rest of P2 to P4 | Not started, except KB-46 and KB-47 |

Measured results are in [11](11-PERFORMANCE-TESTING.md#after-the-p0-fixes), for P1 [here](11-PERFORMANCE-TESTING.md#after-the-p1-fixes). Line numbers below refer to commit `f1ac06f`.

**Priorities.** P0: can fail the evaluation, corrupt data, or break the core. P1: a missing or incorrect requirement, or a major limit. P2: reliability and performance. P3: polish. P4: future scale.

**Size.** Small: one or two files and a test. Medium: several files or a migration. Large: a new part of the system.

**Compatibility.** No fix changes an endpoint name, a response shape or a scoring rule. Database changes only add things.

## Order of work

| Step | Issues | Who |
|---|---|---|
| 1 | KB-04, so that anything can deploy | Me |
| 2 | KB-06, KB-07, KB-08, KB-09, KB-10 | Me |
| 3 | KB-05 key, KB-01 public repository, KB-03 passwords | **You** |
| 4 | KB-13 to KB-20 | Me |
| 5 | KB-11 new database, KB-15 check | You, with my instructions |
| 6 | KB-22 voice Ask, then KB-12 Redis | Me; you add the Redis service |
| 7 | KB-21 full check on the live link and a phone | Both |
| 8 | P2 with the time left | Me |

Each step becomes its own set of real commits, which also helps KB-02.

---

## P0

### KB-01 · The repository is private

- **Affected:** GitHub settings.
- **Root cause:** it was created as private.
- **Now / expected:** private / public, as the checklist demands.
- **Technical impact:** none.
- **Business impact:** graders cannot open the code.
- **Solution:** make it public. The full history was scanned and holds no secrets.
- **Approach:** GitHub, Settings, General, Change visibility. Do it yourself, because it cannot be fully undone once people have copied it.
- **Size:** minutes. **Depends on:** nothing.
- **Verify:** open the link in a private window.

### KB-02 · Commits on only two days

- **Affected:** Git history.
- **Root cause:** the work was done on 21 and 22 December.
- **Now / expected:** 2 days / commits across the 5 days.
- **Technical impact:** none.
- **Business impact:** may look like one bulk upload.
- **Solution:** real commits on the remaining days. Never change dates.
- **Approach:** one commit for each fix below.
- **Size:** none extra. **Depends on:** the other work.
- **Verify:** `git log --format=%ad --date=short | sort | uniq -c`

### KB-03 · No test logins in the README

- **Affected:** [README.md:95](../../README.md#L95).
- **Root cause:** a placeholder was never replaced.
- **Now / expected:** placeholder / two working logins.
- **Technical impact:** none.
- **Business impact:** graders cannot test predictions, chat or admin.
- **Solution:** publish the demo passwords, as the brief asks.
- **Approach:** choose two passwords you use nowhere else, set them in Render, and put them in the README.
- **Size:** minutes, by you. **Depends on:** nothing.
- **Verify:** log in with them from a private window.

### KB-04 · A test that works on one day only

- **Affected:** [a11y.test.tsx:59](../../web/test/a11y.test.tsx#L59). The app code, `formatWhen`, is right.
- **Root cause:** a fixed date and the real clock.
- **Now / expected:** fails on every day except 22 December 2026 / always passes.
- **Technical impact:** CI is red. I first wrote that Render then does not deploy; the live service does not wait for CI (KB-45).
- **Business impact:** a red check on the last commit, in front of graders.
- **Solution:** freeze the clock in that test.
- **Approach:** set the test's system time to the fixture's date, and restore it afterwards.
- **Size:** small. **Depends on:** nothing. Do it first.
- **Verify:** run the web tests today and with the clock moved.

### KB-05 · No AI in production

- **Affected:** Render environment; [render.yaml](../../render.yaml); limits in [env.ts:37](../../api/src/config/env.ts#L37).
- **Root cause:** no key was ever set. The blueprint does not mention it.
- **Now / expected:** templates everywhere / AI lines, AI phrasing, AI moderation.
- **Technical impact:** the AI code has never met a real model.
- **Business impact:** most of 18 marks, and part of chat's 10.
- **Solution:** add a provider, then raise the commentary limit.
- **Approach:** you create the key and enter it in Render as `LLM_PRIMARY_BASE_URL`, `LLM_PRIMARY_API_KEY` and `LLM_PRIMARY_MODEL`. I add the names to `render.yaml` without values. Set `LLM_COMMENTARY_PER_MIN` to about 30 if the provider allows it.
- **Size:** minutes by you, small by me. **Depends on:** KB-04 for the blueprint change; ideally KB-06 and KB-17.
- **Verify:** `commentary_source` is `llm` for new balls. Run the question set against the live link.

### KB-06 · Ask answers about the wrong person or moment

- **Affected:** `answerFromFacts`, [answer-from-facts.ts:108](../../api/src/modules/ai/answer-from-facts.ts#L108).
- **Root cause:** it looks for topic words and ignores the words it does not know.
- **Now / expected:** "How many runs did Virat Kohli score?" gives the team's score / a refusal.
- **Technical impact:** a false answer marked `refused: false`.
- **Business impact:** this is the exact thing the brief forbids, and an easy question to try.
- **Solution:** answer without AI only when every meaningful word is understood.
- **Approach:** a list of allowed words (cricket terms, question words, common Hinglish), plus the teams and players of this match. Any other word leads to a refusal. Handle "after N overs" and "powerplay" as refusals. Make "sixes" and "fours" with a player's name answer for that player.
- **Size:** small to medium. **Depends on:** nothing.
- **Verify:** add every row of the table in [09](09-AI-ARCHITECTURE.md#ask-the-match) to the question set, in all three AI modes.

### KB-07 · A dropped database connection stops the server

- **Affected:** [pool.ts:22](../../api/src/db/pool.ts#L22) and line 26.
- **Root cause:** no `error` listener on either pool.
- **Now / expected:** process exits with code 1 / a logged warning and a new connection.
- **Technical impact:** all sockets close, and work in memory is lost.
- **Business impact:** a visible outage, at a moment nobody chooses.
- **Solution:** `pool.on('error', ...)` for both pools.
- **Approach:** log and continue. Do not add a catch-all `uncaughtException` handler, because it would hide real bugs.
- **Size:** small. **Depends on:** nothing.
- **Verify:** a test that ends the connections with `pg_terminate_backend` and then expects new balls.

### KB-08 · Joining is slow when many arrive together

- **Affected:** `onConnection` in [ws-server.ts](../../api/src/modules/realtime/ws-server.ts); `ballsSince` in [balls.repo.ts](../../api/src/modules/matches/balls.repo.ts).
- **Root cause:** two database queries for each join, 4 connections, a distant database.
- **Now / expected:** 50 joins take up to 5.9 s / well under 1 s.
- **Technical impact:** late balls, and a queue that slows every other request.
- **Business impact:** breaks "every ball within 1 s" if a grader connects 50 at once.
- **Solution:** a ring of recent balls per match, in memory.
- **Approach:** fill it from the database once, then from the hub. Serve a replay from it when `since` is inside the ring, and from the database otherwise. If numbers do not continue, reload. The existing order (subscribe, replay, flush) stays.
- **As built:** all stored balls of the match are kept, not only recent ones, because retention limits them to a few hundred. So there is one path and no second one through the database. It also reloads after 5 s without a ball and after 250 new balls. See [recent-balls.ts](../../api/src/modules/realtime/recent-balls.ts).
- **Size:** medium. **Depends on:** nothing. Later used by KB-12.
- **Verify:** the join test at 50 and 500, with a slow database and on the live link. All replay tests still pass.

### KB-09 · A crowd of predictions stops the feed

- **Affected:** `createPrediction`, [predictions.service.ts:17](../../api/src/modules/predictions/predictions.service.ts#L17); a new migration.
- **Root cause:** a shared lock on the match row, held during about four network trips.
- **Now / expected:** 14.9 s without a ball at 50 predictions / no effect.
- **Technical impact:** the simulator waits, and 63 of 200 fans are refused as too late.
- **Business impact:** breaks "at least one ball every 3 s". Fans lose predictions they made in time.
- **Solution:** a `place_prediction()` function in the database.
- **Approach:** the same checks in the same order, with the same error codes. The service turns the result into today's responses.
- **Size:** medium. **Depends on:** nothing.
- **Verify:** existing prediction tests unchanged, plus the burst test with a slow database: longest gap under 3 s.

### KB-10 · Moderation is wrong in both directions

- **Affected:** [wordlist.ts:28](../../api/src/modules/chat/wordlist.ts#L28) to line 39.
- **Root cause:** a word made only of symbols matches anything. The threat and link rules are too broad. The list has no plain insults and no Devanagari.
- **Now / expected:** "SIX !!!" is refused and "you are an idiot" is accepted / the reverse.
- **Technical impact:** wrong 422 and wrong 201.
- **Business impact:** the first friendly test message may be refused.
- **Solution:** correct the rules and extend the list.
- **Approach:** require a real letter for a symbol match. Let "beat" be a threat only with "I will ... you". Match links only without a space before the ending, and only for real addresses. Add insults aimed at a person, and common Hindi words in both scripts.
- **As built:** "I will beat you" is a threat, but "I will beat you on the leaderboard" is not, because the app has one. Mobile numbers are blocked too.
- **Size:** small. **Depends on:** nothing. KB-05 handles the subtle cases.
- **Verify:** both columns of the table in [09](09-AI-ARCHITECTURE.md#moderation) as tests.

### KB-45 · The live service does not follow `render.yaml`

Found after the P0 deploy, by reading the service's settings in Render.

| Setting | [render.yaml](../../render.yaml) | Live service |
|---|---|---|
| Region | Singapore | **Oregon** |
| Plan | Starter, never sleeps | **Free** |
| Deploys | After CI passes | On every commit. Since 25 December, after CI passes |
| `NODE_ENV` | `production` | `development` (the default) |

- **Affected:** the Render service.
- **Root cause:** it was most likely created by hand and not from the blueprint, so changes to `render.yaml` have no effect on it.
- **Technical impact:** [Render's free plan](https://render.com/docs/free) sleeps after 15 minutes without traffic. It also shares 750 hours a month between all free services of the workspace and suspends them all when the hours are used up. One service that never sleeps needs 744 hours in a 31-day month.
- **Business impact:** the link can go dark in the evaluation weeks, for a reason outside this project.
- **Solution, smallest:** in the service's settings, change the plan to Starter ($7 a month) and Auto-Deploy to "After CI Checks Pass". Add `NODE_ENV=production` and `TRUST_PROXY=3`.
- **Solution, complete:** create a new service from the blueprint in Singapore, together with KB-11. The address changes, so `VITE_API_URL` and `VITE_WS_URL` in Vercel and the README have to follow.
- **Size:** minutes for the smallest, about an hour for the complete one, by you. **Depends on:** nothing.
- **Verify:** `/api/status` answers at once after 20 quiet minutes.

---

## P1

### KB-11 · The database is on another continent

- **Affected:** Supabase project, `DATABASE_URL` on Render.
- **Root cause:** the database was created in Frankfurt and the API in Oregon, although the plan said Singapore for both.
- **Now / expected:** about 170 ms a query / about 2 ms.
- **Technical impact:** makes KB-08, KB-09 and KB-14 far worse.
- **Business impact:** every action feels slow.
- **Solution:** both in one region. **Correction:** I first recommended moving only the database to Singapore. With the API in Oregon that would gain nothing.
- **Option A, quick:** a new Supabase project in the western United States, near the API. Fans in India still need over a second to connect.
- **Option B, better for fans in India:** a new Supabase project and a new Render service, both in Singapore (see KB-45).
- **Approach:** you create it and replace the variable. The server builds the schema and accounts when it starts. The demo begins again at ball 1.
- **Size:** small, by you. **Depends on:** KB-25, because browsers will remember larger ball numbers.
- **Verify:** match detail about as fast as health.

### KB-12 · Two instances with Redis (G1)

- **Affected:** [hub.ts](../../api/src/modules/realtime/hub.ts), [rate-limiter.ts](../../api/src/modules/chat/rate-limiter.ts), [env.ts](../../api/src/config/env.ts).
- **Root cause:** not built. The hub was designed for it.
- **Now / expected:** chat, commentary and standings stay on one server / they reach everyone.
- **Technical impact:** only one instance can be run properly.
- **Business impact:** a listed requirement, and a strong answer on scaling.
- **Solution:** Redis Pub/Sub behind the current `Hub`, and a shared chat limit.
- **Approach:** if `REDIS_URL` is empty or Redis is down, work exactly as today. Needs one new package, the Redis client.
- **Size:** medium. **Depends on:** KB-08; a Redis service and a second instance, which cost money.
- **Verify:** the two-instance test: equal message counts, exactly 5 messages allowed. Then stop Redis, and balls continue.

### KB-13 · No database time limits

- **Affected:** [pool.ts](../../api/src/db/pool.ts).
- **Root cause:** defaults, which wait for ever.
- **Now / expected:** requests hang for over 15 s / a clear 503 within a few seconds.
- **Technical impact:** requests pile up, and one stuck query can hold the simulator.
- **Business impact:** endless loading instead of a message.
- **Solution:** limits for connecting, for statements and for idle transactions.
- **Approach:** 5 s, 10 s and 10 s. A longer limit for migrations.
- **Size:** small. **Depends on:** KB-07.
- **Verify:** repeat the freeze test.
- **Done differently:** 5 s for a query and 10 s to get a connection, measured by the API itself. The database's own statement and idle-transaction limits were left out: they are settings a connection pooler may refuse, and no transaction with several steps is left except migrations, which get 5 minutes for each statement. A query the API gives up on still finishes in the database.

### KB-14 · Polling fills the pool

- **Affected:** [queries.ts:56](../../web/src/lib/queries.ts#L56), [use-live-feed.ts](../../web/src/features/live/use-live-feed.ts), `use-scored-notices.ts`.
- **Root cause:** polling was kept after the live messages were added.
- **Now / expected:** 3 queries every 5 s for each logged-in fan / one request after each scored over.
- **Technical impact:** 50 fans fill the pool; at 100, responses take 9.3 s.
- **Business impact:** the site slows down exactly when it is popular.
- **Solution:** use the pushed message.
- **Approach:** put the pushed list into the query cache. Refetch my points only on that message, after a random delay of up to 2 s, and only if I have an open prediction.
- **Size:** small. **Depends on:** nothing.
- **Verify:** network tab during two overs, and the polling test.
- **Found while fixing:** it was worse than reported here. The simulator waited for the standings query, which stood in the same line as the fans' requests. With 100 fans who all predict, no ball was bowled for 19.5 s. Standings are now read on the simulator's own connection.

### KB-15 · All visitors may share one address

- **Affected:** `TRUST_PROXY` on Render, [render.yaml](../../render.yaml).
- **Root cause:** default 0 behind a proxy. **Confirmed:** the live server logs `trustProxy: 0`.
- **Now / expected:** one shared limit / one limit per visitor.
- **Technical impact:** 200 connections and 30 signups a minute for the whole world.
- **Business impact:** real fans see "too many requests".
- **Solution:** set `TRUST_PROXY=3` and write it in the blueprint. In 6 of 6 logged requests the visitor was the third address from the server.
- **Approach:** set it in Render, then check it with [docs/15-deploy-guide.md:192](../15-deploy-guide.md).
- **Size:** minutes, by you. **Depends on:** nothing.
- **Verify:** the log shows your own address.

### KB-16 · Lines that invent details

- **Affected:** [templates.ts:26](../../api/src/modules/ai/templates.ts#L26) to line 44.
- **Root cause:** variety was preferred over strictness.
- **Now / expected:** "strays down the leg side" / only recorded facts. A run-out is not credited to the bowler.
- **Technical impact:** none.
- **Business impact:** breaks "from the ball data only".
- **Solution:** rewrite about nine lines.
- **Approach:** keep two wordings per case, using only fields of the ball.
- **Size:** small. **Depends on:** nothing.
- **Verify:** a test that checks each template against a list of words that need evidence.
- **Done as planned.** The prompt for a real model gets the same two rules.

### KB-17 · The guard checks only numbers

- **Affected:** [number-guard.ts](../../api/src/modules/ai/number-guard.ts), and its use in Ask, commentary and summary.
- **Root cause:** designed for numbers alone.
- **Now / expected:** "Virat Kohli is the top scorer with 8" passes / it is refused.
- **Technical impact:** a real model could state false things.
- **Business impact:** weakens the main AI safety claim.
- **Solution:** also check names and claim words.
- **Approach:** capitalised names must be in the facts. *Century, fifty, hat-trick, maiden, won, record* need support from them.
- **Size:** medium. **Depends on:** best done before KB-05.
- **Verify:** the five false sentences in [09](09-AI-ARCHITECTURE.md) as tests.
- **Done, and a little more:** a sentence about one player may use only his own numbers. What it still cannot tell is in [09](09-AI-ARCHITECTURE.md).

### KB-18 · Hashing passwords delays the balls

- **Affected:** [auth.service.ts](../../api/src/modules/auth/auth.service.ts), [seed.ts](../../api/src/db/seed.ts).
- **Root cause:** `bcryptjs` runs on the only thread.
- **Now / expected:** 50 signups delay balls by up to 5 s / no effect.
- **Technical impact:** everything waits, even the health check.
- **Business impact:** the start of a popular match is the worst moment.
- **Solution:** the native `bcrypt` package, which uses other threads.
- **Approach:** replace the import. Existing hashes stay valid. If it does not install on Render, run two hashes at a time at most.
- **Size:** small. **Depends on:** nothing.
- **Verify:** the signup test: ball p95 under 100 ms.
- **Done with the native package.** It installs on Render, and existing passwords still work. 50 signups at once now delay a ball by at most 31 ms on this laptop. On a tenth of a processor the signup itself is still slow: 10 at once take about 20 s. Figures and what is not measured are in [11](11-PERFORMANCE-TESTING.md#after-the-signup-and-restart-fixes).

### KB-19 · Common passwords are refused

- **Affected:** [auth.schemas.ts:15](../../api/src/modules/auth/auth.schemas.ts#L15).
- **Root cause:** a good security rule that a grader's script may not expect.
- **Now / expected:** `password123` gives 400 / **your decision.**
- **Technical impact:** none.
- **Business impact:** if their script uses such a password, every logged-in test fails.
- **Solution:** I recommend allowing signup and keeping the length rule, because the risk to marks is larger than the benefit on a demo.
- **Approach:** remove the check, or keep it and explain it in the README.
- **Size:** small. **Depends on:** your choice.
- **Verify:** sign up with `password123`.
- **Your decision, 25 December: keep the check.** The [README](../../README.md#test-logins) and the [API document](../06-api-design.md) now say that such passwords get a 400, and the README gives one that works. The risk stays: a script that nobody adapts fails at signup.

### KB-20 · Admin matches freeze and still look live

- **Affected:** [manager.ts](../../api/src/modules/simulator/manager.ts), match status.
- **Root cause:** only the demo is started again at boot. Status becomes `live` with the first ball and never changes back.
- **Now / expected:** `final-2026` "live" with one ball for 62 hours / resumed, or shown as paused.
- **Technical impact:** none.
- **Business impact:** the second item on the home page looks broken.
- **Solution:** resume running matches at boot, and show a match without a recent ball as paused.
- **Approach:** store "should be running" on the match. The page uses the time of the last ball.
- **Size:** medium. **Depends on:** nothing.
- **Verify:** start it, restart the server, and see it continue.
- **Done.** The match remembers that an admin started it ([007](../../api/migrations/007_sim_running.sql)), and the server goes on with it. A match that was stopped stays paused. The match page says "Paused" 20 s after the last ball; the home page asks `/api/status`.
- **What it does not do:** a match started before this change is not remembered, so an admin has to start it once more. With two servers, a stop that reaches the one that is not bowling still does not stop the match, and the home page could call a match paused that the other server bowls. Both belong to KB-12.

### KB-21 · Logged-in flows were never checked on the live link

- **Affected:** tests, live link.
- **Root cause:** no browser test, and no passwords for me.
- **Now / expected:** verified locally only / verified where marks are given.
- **Technical impact:** a wrong setting would go unnoticed.
- **Business impact:** "count only if they work on your live link".
- **Solution:** run the live check, and add one browser test.
- **Approach:** the commands are in [11](11-PERFORMANCE-TESTING.md#what-you-still-need-to-run). The browser test covers signup, prediction, chat and Ask on a local copy.
- **Size:** medium. **Depends on:** the P0 fixes.
- **Verify:** 0 skipped checks.

### KB-22 · Two bonus features are missing

- **Affected:** Ask panel; for push, the service worker and a new table.
- **Root cause:** left for the end.
- **Now / expected:** one of three / two or three of three.
- **Technical impact:** none.
- **Business impact:** up to 20 marks (assuming 10 each).
- **Solution:** voice Ask first, push only if time remains.
- **Approach:** the browser's speech recognition fills the question box, and the fan presses send. Hide the button where it is not supported.
- **Size:** small for voice, large for push. **Depends on:** KB-06.
- **Verify:** Chrome on Android, on the live link.

---

## P2

| ID | Problem and where | Root cause | Now / expected | Impact, technical and business | Fix and approach | Size | Depends on | Verify |
|---|---|---|---|---|---|---|---|---|
| KB-23 | A dead socket looks live. [live-client.ts](../../web/src/lib/live-client.ts) | No timer in the browser | "Live" with no balls / reconnects | Stale score; fans lose trust | No message for 10 s in a running match: close and reconnect | Small | None | Fake-timer test |
| KB-24 | Client mistakes give 500. [errors.ts:43](../../api/src/lib/errors.ts#L43) | Only two error types are recognised | 500 / 400 or 415 | False alarms; looks careless | Use the error's own 4xx status | Small | None | The two requests from [03](03-CODEBASE-AUDIT.md#error-handling) |
| KB-25 | `since` ahead of the match gives silence. [replay.ts:34](../../api/src/modules/realtime/replay.ts#L34) | The value is trusted | No balls / balls | Hits every fan after a database reset | If above `last_seq`, start from the oldest kept ball, and tell the browser to clear its list | Small | None | WebSocket test |
| KB-26 | Lines lost on restart. [commentary.ts:61](../../api/src/modules/ai/commentary.ts#L61), [server.ts:37](../../api/src/server.ts#L37) | Queue in memory | Empty line / filled in | Small gaps in the feed | Finish the queue on shutdown, and fill gaps each minute | Small | None | Restart test: 0 empty |
| KB-27 | No metrics, alerts or readiness | Not built | Logs only / early warning | Problems are found by users | `/api/ready` with a database check, a few numbers in `/api/status`, a free uptime monitor | Small | KB-13 | Stop the database: ready fails, health passes |
| KB-28 | AI waits add up; only commentary has a budget. [llm-client.ts:96](../../api/src/modules/ai/llm-client.ts#L96) | One time limit per provider | Chat waits up to 3 s / 1.5 s in total | Slow chat; provider limits reached | One time limit for the whole call; count every purpose | Small | KB-05 | Stand-in provider that hangs |
| KB-29 | Endless prediction history; the leaderboard query can delay a ball. [balls.service.ts:29](../../api/src/modules/matches/balls.service.ts#L29) | No retention; done inside the ball step | All matches mixed / current match | Slower over time; new fans cannot win | Board for the current match; run the query after the ball step; delete old rows | Medium | Your choice of rule | Compare with a manual sum |
| KB-30 | Saves 150 kB on every ball. `use-snapshot-saver.ts` | Simplest approach | Every 2.4 s / every 10 s and on hide | Stutter on cheap phones | Wait 10 s between saves | Small | None | Offline test still passes |
| KB-31 | The laptop uses the production database. `api/.env` | One shared file | Changes production / local database | Could reset live passwords | You change your `.env`. I add a guard that refuses a remote database in development | Small | **KB-45: the live service runs as `development` today, so this guard would stop it** | `npm run dev` refuses |
| KB-32 | Token, script policy, certificate. [vercel.json:42](../../web/vercel.json#L42), `DATABASE_SSL` | Convenient defaults | Broad / narrow | Second line of defence only | Exact API host in the policy; Supabase certificate | Small | None | Header check, connection test |
| KB-33 | Balls list stops at 2,000 silently. [matches.routes.ts:38](../../api/src/modules/matches/matches.routes.ts#L38) | Safety limit | Silent / announced | Not reached today: about 600 kept | Add `has_more` | Small | None | Contract test |
| KB-46 | A deploy pauses the feed. [server.ts:37](../../api/src/server.ts#L37) | The old server does not hand the match over, so the new one waits for the 8.4 s lease. Its log has no "shutting down" line and just stops when the new one goes live. Why the stop signal does not arrive is **not known**; the fix does not need it | 9.5 to 9.9 s without a ball at the deploys on 25 December / under 3 s. At the second, a connected fan saw nothing for 14.6 s, because the old connection was dropped late | Breaks "a ball every 3 s" once per deploy | **Server half, live:** a server that starts on Render takes the match over as soon as it listens. The old one's next ball is refused, and it passes the new balls on until it is stopped. If the new server dies right after its start, the old one takes the match back after the lease, so a deploy that fails this way costs one pause per attempt. It loads the match and opens its writing connection before that, so its first ball is not late. **Page half, live:** after 5 s without a message the page asks over REST for newer balls, and reconnects if there are any | Small | None | Between balls: live 3.4 s ([11](11-PERFORMANCE-TESTING.md#after-the-deploy-pause-fix)); with the first-ball fix 2.8 s locally with a distant database, live still to be measured. On the fan's screen: locally 5.4 to 6.8 s instead of 11.9 to 14.9 s, live still to be measured |
| KB-47 | No match left for an admin. [seed.ts](../../api/src/db/seed.ts) | A finished match cannot be started again, and nothing adds another | Since `final-2026` ended on 25 December at 10:49 UTC, start and step on it give a 409, and the demo cannot be stopped / always a match to start, stop and step | A grader cannot try start and stop | Once every match but the demo is finished, a new one is added. **At server start: live** since 10:57 UTC, commit `24463ed`, and `final-2026-2` is on the live link. **When a match ends: live** since 11:06 UTC, commit `7f5962a`, but not yet seen on the live link, because no match has ended since. At most 20 games, because the admin login is public and could fill the database | Small | None | Play a match out, start the new one |
| KB-47 | The heartbeat checks Render's proxy, not the fan. See [07](07-REALTIME-ARCHITECTURE.md#kb-47--the-heartbeat-checks-renders-proxy-not-the-fan) | The proxy seems to answer pings | Some dead connections stay counted / dropped | Uses up the shared limit of 200 (KB-15) | Set `TRUST_PROXY` first; then let the browser send a small sign of life | Small | KB-15 | Killed clients disappear within a minute |
| KB-48 (new) | The older tables have no Row Level Security. [migrations](../../api/migrations/001_users.sql) | Supabase can serve every table in `public` over its own API, and we never use that API. The audit missed this | Whoever has the project's public API key could read emails and password hashes, and change rows / nobody can. **Live** since 12:18 UTC, commit `e95d00f`: migration 009, and a test that fails for any new table without the lock. The key is not in the repository or on the site. Whether the API is switched on is **not checked**: I have no access to that project | Second line of defence; serious if the key gets out | Switch Row Level Security on for each table, as the new table for wicket alerts already has. The server owns the tables, so it is not affected | Small | None | Done: the API tests as an ordinary database role; a role with all rights reads 0 rows. Live: the server reads and stores balls as before. **Still for you:** Supabase's Security Advisor lists no table without Row Level Security |

## P3

| ID | Problem | Fix | Size |
|---|---|---|---|
| KB-34 | One JavaScript file for all pages | Load the admin and login pages on demand | Small |
| KB-35 | Chat has no older pages and no protection against sending twice | `before` parameter; a key per message | Medium |
| KB-36 | "won by 1 wickets", [engine.ts:174](../../api/src/modules/simulator/engine.ts#L174) | Singular form | Small |
| KB-37 | The service worker waits for ever on a slow network | Use the saved page after 3 s | Small |
| KB-38 | Documents say the API and the database are in Singapore | Correct after KB-11 | Small |
| KB-39 | Chart bars are 17 px wide on phones | Larger touch area | Small |

For all of P3 the business impact is polish, there are no dependencies except where named, and each is verified by a small test or by looking at the page.

## P4 · Only for real scale

| ID | Change | When |
|---|---|---|
| KB-40 | Simulator as its own process | More than 3 instances |
| KB-41 | CDN cache for public reads | More than 10,000 fans |
| KB-42 | Predictions written in batches, scored after the ball | More than 10,000 predictions an over |
| KB-43 | Leaderboard in a Redis Sorted Set | Hundreds of thousands of players |
| KB-44 | Regional clusters or a managed push service | More than 500,000 fans |

**Not recommended at any stage we can foresee:** Kafka, Kubernetes, microservices, sharding, read replicas, a vector database.

## Decisions I need from you

1. **KB-19:** allow common passwords? I recommend yes.
2. **KB-29:** should the leaderboard show only the current match? I recommend yes.
3. **KB-12:** pay for a second instance and Redis, or show it working locally?
4. **KB-11 and KB-45:** only change the settings of today's service, or also move API and database to Singapore? I recommend the settings today, and the move only if you have a free hour well before the deadline.
