# 11 · Performance and testing

All results are from 25 December 2026.

## Setup

- **LIVE:** from a laptop in India to the deployed link, without login.
- **LOCAL:** the built API, PostgreSQL 16 in Docker, clients on the same laptop. "170 ms database" means a small proxy added 85 ms in each direction, to copy the delay measured between the live API and its database (Oregon and Frankfurt).
- **Limits of local tests.** The laptop is much faster than the live plan (free: a tenth of a CPU, 512 MB). Clients and server shared one machine. Treat these results as a comparison, not as a promise.

## Automated tests

| Check | API | Web |
|---|---|---|
| Tests | 722 of 722 | **383 of 384** |
| Typecheck, lint, build | Pass | Pass |
| Known vulnerabilities | 0 | 0 |

**The failing test (KB-04).** [a11y.test.tsx:59](../../web/test/a11y.test.tsx#L59) looks for a time written as on 22 December. On any other day the page adds the date, so the test fails. With the clock moved to 22 December, it passes. The app is right and the test is wrong. CI will be red on the next push. The live service deploys anyway (KB-45).

## Live results

### 50 clients, 120 seconds, with forced reconnects

| Measure | Result | Requirement | |
|---|---|---|---|
| p50 | 237 ms | | |
| p95 | 287 ms | | |
| p99 | 321 ms | | |
| Max | 506 ms | 1,000 ms | Pass |
| Balls missed | 0 | 0 | Pass |
| Duplicates | 0 | 0 | Pass |
| Longest wait between balls | 2,799 ms | 3,000 ms | Pass |

The project's script prints FAIL for this run, because it holds itself to a stricter p95 of 250 ms. The brief's 1 second is met.

### Clients joining at the same instant

| Clients | Catch-up p50 | Catch-up max | Balls during catch-up | Balls after |
|---|---|---|---|---|
| 10 | 2,501 ms | 2,644 ms | up to 1,878 ms late | max 540 ms |
| 50 | 4,957 ms | 5,864 ms | **up to 5,632 ms late** | max 431 ms |

My laptop's clock was about 0.7 s ahead of the server. I measured and removed that difference; the remaining error is at most about 0.2 s. Before the correction, every ball looked late, which was false.

### Response times, new connection each time

| Request | Time |
|---|---|
| Health | 0.34 to 0.39 s |
| Match detail | 0.59 to 0.66 s |
| Leaderboard | 0.62 to 0.77 s |
| Ask | 1.06 to 1.09 s |
| 617 balls (308 kB) | 2.05 s |
| Web page, first byte | 0.34 to 0.83 s |

Health does no database work, so the difference of about 0.3 s is mostly the trip to Frankfurt.

## Local results

### Sending balls to many clients (database next door)

| Clients | Ball p50 | p95 | Max | CPU, one core | Memory |
|---|---|---|---|---|---|
| 50 | 4 ms | 17 ms | 17 ms | 1.7% | 73 MB |
| 500 | 9 ms | 16 ms | 18 ms | 5.9% | 107 MB |
| 1,000 | 15 ms | 28 ms | 40 ms | 8.8% | 81 MB |
| 2,500 | 31 ms | 59 ms | 71 ms | 19.5% | 155 MB |
| 5,000 | 61 ms | 117 ms | 143 ms | 32.0% | 210 MB |

No gaps at any size. CPU includes the cost of connecting. In the two largest runs, 18 clients failed to connect, and I did not find out why.

### Problems reproduced (170 ms database, except where noted)

| Scenario | Result | ID |
|---|---|---|
| 50 predictions at once | No ball for **14.9 s** | KB-09 |
| 200 predictions at once | No ball for **32.6 s**, 63 fans refused as too late | KB-09 |
| 500 reconnects at once | Catch-up up to 47.0 s; longest ball gap 2.8 s | KB-08 |
| 50 logged-in fans polling | Response p50 2.2 s | KB-14 |
| 100 logged-in fans polling | Response p50 9.3 s; a new fan waits 6.6 s to join | KB-14 |
| 50 signups at once (fast database) | Ball delay up to 5.0 s | KB-18 |
| Database connections ended | **Process exits, code 1** | KB-07 |
| Database frozen 20 s | Requests hang over 15 s; balls resume afterwards | KB-13 |
| Two instances | Chat, commentary and standings do not cross | KB-12 |
| Bowling instance killed | The other takes over in 7.4 s | Works |

### After the P0 fixes

LOCAL, 25 December, same laptop, same 170 ms database, about 800 stored balls. Live results follow below.

| Scenario | Before | After | ID |
|---|---|---|---|
| 50 predictions at once: longest time without a ball | 14.9 s | **2.4 s and 2.7 s** (two runs) | KB-09 |
| 200 predictions at once: longest time without a ball | 32.6 s | **2.6 s and 2.8 s** (two runs) | KB-09 |
| 200 predictions at once: all answered after | 54.7 s | 10.2 s and 10.3 s | KB-09 |
| 50, 200, 500 reconnects at once: last fan caught up after | 5.3 s, 18.9 s, 47.0 s | **0.6 s, 0.7 s, 0.9 s** | KB-08 |
| 200 fans asking for the whole history (about 800 balls) at once | 28.8 s | 3.9 s, with a health check never slower than 31 ms | KB-08 |
| Database ends the connections, twice | Process exits, code 1 | Process stays up, no ball missed, longest gap 2.7 s | KB-07 |
| Database restarted | Process exits, code 1 | Process stays up | KB-07 |
| 20 identical predictions at once | 1 created, 19 refused | Same | KB-09 |
| Scored predictions recomputed | 188, 0 wrong | 401, 0 wrong | KB-09 |
| Fan hopping between two instances 12 times | Not run | One unbroken sequence | KB-08 |
| API tests | 722 | 879 of 879 | |
| Web tests | 383 of 384 | 384 of 384 | KB-04 |

**What is still limited.**

- **A very large burst of predictions can still arrive too late.** 200 predictions need about 10 s through 4 connections to a distant database. In one run all 200 were stored. In the other an over started meanwhile, and 101 were refused with `OVER_LOCKED`. The feed is no longer affected, and no late prediction is accepted. Putting the database and the API in one region (KB-11) is the remedy.
- **The first version of the KB-08 fix had a fault of its own.** Reading from memory made every replay ready in the same instant, and sending them all in one go stopped the process for 3.3 s. Replays now take turns, and a test holds that in place.
- **Ask without a model is stricter.** A typo or an unusual wording is refused, where it might have been answered before.
- **The word list is still a list.** It cannot judge context, and there is still no labelled test set.

### After the P1 fixes

LOCAL, 25 December, same laptop, same 170 ms database. What could be checked on the live link follows [below](#on-the-live-link-after-the-p1-deploy).

**Logged-in fans who all predict every over (KB-14).** The first audit test only had fans who were logged in. This one also has them predict, which is what the game asks for. Each case ran twice; the table shows both runs where they differ.

| | 50 fans, before | 50 fans, after | 100 fans, before | 100 fans, after |
|---|---|---|---|---|
| Longest time without a ball | **8.5 and 7.7 s** | **2.7 and 2.8 s** | **19.5 s** | **2.8 s** |
| "My points", p50 | 14.6 and 13.2 s | 0.2 s | 28.3 and 30.7 s | 1.4 and 1.5 s |
| Someone else's request, p50 | 10.4 and 11.4 s | 0.4 s | 33.4 and 33.3 s | 1.5 and 1.3 s |
| Result on the fan's screen after the over, p50 and max | 18.5 s and 22.5 s | 1.5 s and 2.8 s | No result within the 75 s test | 2.5 s and 4.9 s |

Part of the "after" time is a deliberate random delay of up to 2 s, so that all fans do not ask at once. An old browser tab against the new server still polls: with 100 such fans, 6 to 11% of its requests got a 503, and the longest gap between balls stayed at 2.8 s.

**Database frozen for 20 s, 12 requests waiting (KB-13).**

| | Before | After |
|---|---|---|
| Answer | None after 15 s | 503 with "The server is busy. Try again in a moment.", after 5 to 10 s |
| First ball after the freeze | 2.2 s | 2.5 s |
| Missing balls, process | None, alive | None, alive |

200 predictions at the same moment take as long as before (10.4 s, no 503). **Many more than that would now get a 503 after 10 s** instead of waiting longer.

**What the AI may say (KB-16, KB-17).**

| Check | Result |
|---|---|
| The five false sentences of [09](09-AI-ARCHITECTURE.md), sent by a stand-in model | All five refused, the correct answer shown |
| 78,872 true sentences written by the code itself in 150 simulated matches | 0 refused. The old guard read "1 six" as the number 6 and would have refused about 2% of them from a model |
| Tests | API 926 of 926, web 387 of 387 |
| The project's own `live-check`, against the new version on this laptop | 14 of 14, including login, prediction, chat and admin |

**Limits.**

- **No real model was tested.** How many of its good lines the guard refuses is unknown. A refused line costs nothing but variety, because the template or computed answer is shown.
- If the message with the standings is lost, a fan sees the result up to 30 s late. A prediction made on another device shows up when the page is opened again.

### After the signup and restart fixes

LOCAL, 25 December, database on the same laptop. The small processor is a Linux container limited to a tenth of one, like the live free plan.

**Many signups at the same moment (KB-18).** One run each.

| | Before | After |
|---|---|---|
| Laptop, 10 signups: latest ball | 934 ms | **19 ms** |
| Laptop, 50 signups: latest ball | 4,978 ms | **31 ms** |
| Laptop, 50 signups: slowest health check | 4,950 ms | 10 ms |
| Laptop, 50 signups: all done after | 11.2 s | 2.8 s |
| Tenth of a processor, 10 signups: latest ball | 1,196 ms | **103 ms** |
| Tenth of a processor, 10 signups: all done after | 23.7 s | 20.8 s |
| Tenth of a processor, 50 signups: latest ball | **97.8 s** | **Not measured** |

**The signup itself stays slow on the free plan.** With 10 at once, half of the fans waited 16.7 s or longer, because the hashing needs the same processor time as before. It only no longer holds up the balls. A larger plan (KB-45) is the remedy.

**A match an admin started, across a restart (KB-20).** Real servers, stopped by killing the process.

| Check | Before | After |
|---|---|---|
| Server killed, new one started | Frozen at ball 4 | Goes on after 8.6 s |
| Two servers at once, the older one killed | Not tested | Goes on |
| Stopped by the admin, then a new server | Not tested | Stays paused |
| Ball numbers | No gap, none twice | No gap, none twice |

The 8.6 s are the lease: a killed server cannot hand its match over.

**Tests.** API 933 of 933. Web 396 of 396, but **not in every run on this laptop**: in 3 of 15 complete runs, 2 or 3 tests went over a time limit. The same tests take as long with the old code, which passed all of its 10 runs. I could not provoke the failure at first. **Added later the same day:** it then failed in every run, with and without the newest change, always in the first test of a file. With 4 test files at a time instead of one per processor core, all tests passed in both runs, so the laptop is overloaded, not the app. The checks on GitHub passed.

### After the deploy pause fix

LOCAL, 25 December. The real order of a deploy: the old server bowls, the new one starts, 1.5 s later the old one is killed without a signal. One fan is connected to the old server and joins the new one half a second after the cut. "Pause" is the longest time between two stored balls; the simulator bowls every 2.0 to 2.8 s.

| Case | Runs | Longest pause | Longest silence for the fan | Balls |
|---|---|---|---|---|
| Before | 4 | **8.9 s** | 8.9 s | Complete |
| After, both servers with the fix | 6 | **2.8 s** | 3.3 s | Complete |
| After, the old server without the fix, as at the first deploy | 3 | 2.8 s | 3.2 s | Complete |
| After, not on Render (a laptop) | 1 | 8.8 s, on purpose | 8.8 s | Complete |

"Complete" means no number missing and none twice. The shortest time between two balls was 2.0 s, so the change does not bowl a ball early.

**How to read this.** The database is next door here. On the live link it is on another continent, and the server has a tenth of a processor. So the live pause can be longer, and it is: 3.4 s, see [below](#on-the-live-link-after-the-deploy-pause-fix).

**Tests.** API 980 of 980. The web app is unchanged, so its tests were not run again.

### After the silent connection fix

LOCAL, 25 December, in a real Chromium browser. The page before and the page after the change were open side by side on the same match. Browser and server were connected through a stand-in for Render's network: new requests reach the new server at once, but a live connection to the killed server stays open and silent for 10.8 s, as measured on the live link. Three deploys, 27 s apart.

| Deploy | Score frozen, page before | Score frozen, page after |
|---|---|---|
| 1 | 12.1 s | **5.4 s** |
| 2 | 11.9 s | **6.2 s** |
| 3 | 14.9 s | **6.8 s** |

The second and third are slower on both pages because the waits between retries only start again from 0.5 s after 30 s of quiet running. No ball was missing in the database.

**A paused match** (nobody bowls for 80 s): the page asked four times, never reconnected, and kept saying "Live" until play went on.

**What it costs.** One small request per fan and deploy, spread over 2 s. On a match that is paused or over, one every 40 s; the page already asks for its ping every 20 s.

**What it does not do.** It cannot tell a dead connection from a paused match until a new ball exists, so a chat message sent in that time still arrives late. If the request itself fails, the page keeps its connection and asks again later.

**This result does not hold for a deploy on Render.** The stand-in passed new requests to the new server at once. Render's network does not, so the live freeze was still about 14 s ([below](#on-the-live-link-after-the-first-ball-and-page-fixes)). The numbers above only show what the page does when the connection dies and the network works.

**Tests.** Web 431 of 431, seven of them new.

### After the late first ball fix

LOCAL, 25 December. The same order of a deploy, but now with the database as far away as the real one: every message takes 85 ms each way, and a new connection needs three round trips more, for the encryption a local database does not have. "Pause" is the longest time between two stored balls.

| Case | Deploys | Longest pause | Median | The ball after it |
|---|---|---|---|---|
| Before | 6 | 4.0 s | **3.5 s** | After 1.2 to 1.5 s, too early |
| After, the first of them from a server without the fix | 10 | **2.8 s** | **2.7 s** | After 2.0 s or more |

No ball was missing in any of them. The simulator bowls every 2.0 to 2.8 s, so the handover can no longer be told apart from normal bowling.

**What this proves.** "Before" shows the same pattern as the live link (3.4 s, then 1.0 s). The time went into loading the match and opening the connection that stores the balls. Both happened only at the new server's first ball; now they happen before it takes the match, while the old one still bowls.

**What it does not prove.** The server's tenth of a processor is not part of this test. The live link later showed the same 2.8 s ([below](#on-the-live-link-after-the-first-ball-and-page-fixes)).

**Tests.** API 982 of 982, and the takeover and simulator tests 6 more times without a failure.

### On the live link after the deploy

LIVE, 25 December, 07:28 to 07:37 UTC, commit `e6b244e`, from a laptop in India, without login.

| Check | Before | After |
|---|---|---|
| 50 joins at once, 20 balls missed: total time, p50 and max | 4,957 and 5,864 ms | **1.5 to 2.3 s and 1.9 to 2.9 s** (6 runs) |
| of which waiting for the replay once connected, p50 and max | Not measured apart | 0.23 s and 0.27 to 0.66 s (4 runs) |
| "How many runs did Virat Kohli score?" | The team's score | Refused |
| Balls across the deploy | | No number missing, none twice. **One pause of 9.8 s** (KB-46) |
| Migration 006 | | Applied at 07:28:09 |
| Warnings or errors in the server log, first 6 minutes | | None |

**How to read this.**

- **Most of the remaining time is opening the connection, not the replay.** A single fan needs 1.1 to 1.3 s to connect from India to Oregon. No change in the code can shorten that; a closer region can (KB-11).
- **A ball bowled while a fan is still connecting arrives late**, up to 2.4 s in these runs. After the replay, every ball arrived within 446 ms.
- **50 fans asking for the whole history at once is still slow:** 581 balls each, p50 8.2 s, max 15.4 s, and 2 of 50 were not finished after 20 s. That is about 14 MB through one laptop connection to a server with a tenth of a CPU. I did not find out which of the two is the limit.
- **Not checked live:** predictions, chat, and a database disconnect. The first two need a login, and I do not provoke the third on purpose.

### On the live link after the P1 deploy

LIVE, 25 December, 09:05 to 09:12 UTC, commit `8694a87`, from a laptop in India, without login.

| Check | Result |
|---|---|
| Balls across the deploy, seen by one connected fan | 134 balls, none missing, none twice |
| Pause caused by the deploy | **9.9 s without a ball** (KB-46), 14.6 s on this fan's screen |
| Commentary lines that break the new rule | Before the deploy 193 of 391, after it **0 of 44** |
| 20 fans joining at once, 20 balls missed | All complete and in order, p50 1.5 s, max 2.3 s |
| Ask: score, top scorer, "Virat Kohli", "Who will win?" | Two answered, two refused, all correct |
| Warnings or errors in the server log, first 2.5 minutes | None |

**Not checked live:** KB-14 needs many logins, KB-13 a frozen database, and KB-17 a connected model. Balls bowled before the deploy keep their old line until their innings is deleted.

### On the live link after the signup and restart fixes

LIVE, 25 December, 10:27 to 10:42 UTC, commit `c426259`, without login.

| Check | Result |
|---|---|
| Balls across the deploy, read from the API | 494 balls, none missing, none twice |
| Pause caused by the deploy | **9.6 s without a ball** (KB-46) |
| Native `bcrypt` on Render | The server starts with it. No signup was made |
| `final-2026`, still since 22 December | Started by an admin at 10:40 UTC. The balls come in order, and both pages say "Live" |

**Not checked live:** many signups at once, the word "Paused", and an admin match across a restart. `final-2026` ended at 10:49 UTC, so the last one needs a new match (KB-47): start it, and the deploy after that shows it.

### On the live link after the deploy pause fix

LIVE, 25 December, 14:42 to 14:50 UTC, commit `96869fe`, one connected fan, without login.

| Check | Result |
|---|---|
| Stored balls across the deploy | 123, none missing, none twice |
| Longest time between two balls | **3.4 s** instead of 9.5 to 9.9 s. The target of 3 s is just missed |
| Longest silence for the connected fan | **14.6 s, no better than before** |
| Warnings or errors in the server log | None |

**How to read this.**

- **Why the fan saw nothing for so long.** The old server's side of the connection was closed at 14:45:28, the fan's side only at 14:45:39. For those 11 s the client believed it was connected. This was measured with a script, not a browser. The page had no check for it either; it has one now ([above](#after-the-silent-connection-fix)), but it did not shorten the next deploy ([below](#on-the-live-link-after-the-first-ball-and-page-fixes)).
- **Why 3.4 s.** The new server loaded the match and opened its connection for writing balls only with its first ball. The ball after it came after 1.0 s, earlier than the usual 2.0 s. Shown locally and fixed since ([above](#after-the-late-first-ball-fix)).
- **Not checked live:** login, new chat messages, predictions, and an admin's match across this deploy.

### On the live link after the first ball and page fixes

LIVE, 25 December, 16:56 to 17:01 UTC, commit `2dab24d`, which contains both fixes. Watched by the real page in a browser and by a test client without the page's new check.

| Check | Result |
|---|---|
| Stored balls across the deploy | 130, none missing, none twice |
| Longest time between two balls | **2.8 s**, the same as in normal bowling. Target of 3 s reached |
| Score frozen, real page with the new check | **About 14 s, no better than before** |
| Longest silence, test client without it | 13.5 s |
| Warnings or errors in the server log | None |

**How to read this.**

- **The page asked, but its question was held up.** The old connections were cut at 16:59:33.6. The page's question reached the new server only at 16:59:41.6, about 8 s later. A status request of the test client was held up for about 5 s in the same way. Page and test client were connected again at the same moment, 16:59:45.9.
- **So the cause is Render's network, not the app.** From the page I see no way around it. Whether a paid plan behaves better is not checked.
- **The 14 s come from the server log**, from the last ball before the cut to the new connection. The browser was closed before its own recording could be read.
- **What follows.** Only a change to the server causes this. Changes to the web app or to documents do not restart it: checked with commit `722709f`. So no server change while somebody is evaluating.
- **Not checked live:** the page's check when a connection dies and the network works (a laptop that wakes up), login, new chat messages, predictions, and an admin's match across this deploy.

### Correctness under pressure

| Check | Result |
|---|---|
| 20 identical predictions at once | 1 created, 19 refused |
| 188 scored predictions recomputed | 0 wrong |
| 235 balls across restarts | 0 gaps, 0 duplicates |

## Test types: what exists

| Type | Exists? | Next step |
|---|---|---|
| Unit, integration, contract | Yes, strong | |
| WebSocket and replay | Yes | |
| Load | Script, run by hand | Add a mode where all clients join at once |
| Concurrency, race | Yes, on a fast database | Repeat with a slow one |
| Failure recovery | A lost connection and a database that does not answer are tested since 25 December | |
| AI grounding | 20 questions, and since 25 December 24 about unknown names, other moments and the wrong side, with a stand-in model | A real model |
| Moderation | Word list tests | A labelled set in three languages |
| Accessibility | Automated checks | One pass with a screen reader |
| End to end in a browser | **No** (KB-21) | One Playwright path |
| Stress, spike, soak | **No** | The live server's 2.6 days of uptime is the closest thing to a soak test |

## What you still need to run

Logged-in flows on the live link. Set the passwords in your own terminal, then run the project's check from the `api` folder:

```powershell
$env:SEED_FAN_PASSWORD = Read-Host 'Fan password'
```

```powershell
$env:SEED_ADMIN_PASSWORD = Read-Host 'Admin password'
```

```powershell
npm run live-check -- --url https://krikbuzz-y2xb.onrender.com
```

This logs in as both users and tries the fan and admin rules. Then check by hand on a phone: a prediction, a chat message, and the scorecard in airplane mode.
