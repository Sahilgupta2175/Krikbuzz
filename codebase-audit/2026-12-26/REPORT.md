# Codebase audit: Krikbuzz Live

**What has been fixed since: [FIXES.md](FIXES.md).**

Commit `71ff67d` on `main`, audited on 26 December 2026. Details of every finding: [FINDINGS.md](FINDINGS.md). What was read: [COVERAGE.md](COVERAGE.md).

## 1. Summary

**The application itself is in good shape. The submission is not ready yet, for reasons that are mostly outside the code.**

I read all of the application code line by line, ran it in an isolated copy, and tried to break it. I found no way for a fan to gain admin rights, no lost or repeated ball, and no path that loses data. There are no Critical findings.

What matters most:

1. **The repository is still private, and the README has placeholders where the test passwords belong** (INFRA-001, DOC-001). The brief requires both, and the deadline is 27 December, 23:59 IST.
2. **Three settings of the live service could not be seen from outside and may be wrong** (AI-001, INFRA-002, INFRA-003): the AI key, the number of proxies, and a plan that does not sleep. The service has moved several times this week, and each move starts without them. All three can be checked in a few minutes.
3. **About 50 people on the landing page slow the whole site to seconds** (SCALE-001). The database seems to be far from the API, and the landing page asks it again for every visitor.
4. **Abuse can be posted through the display name** (SEC-001), and anyone with the public admin login can use up all matches (LOGIC-002). Both matter more once the logins are public.
5. **The "wait N seconds" message is wrong on the live site** (API-001). This is a one-line fix.

## 2. Production readiness

**Verdict: Not ready.** The list below is short, and most of it is settings.

| Must be done first | Why |
|---|---|
| INFRA-001, DOC-001 | The submission is incomplete without them |
| INFRA-002, INFRA-003, AI-001 | Check the setting. If it is wrong, a required feature fails or the site sleeps |
| LOGIC-002 | Before or together with publishing the admin password |

SCALE-001, OBS-001, SEC-001, API-001, PRIV-001, CONF-001 and AI-002 should follow before the evaluation period gets busy. The rest can wait.

## 3. Totals

| Severity | Confirmed issues | Potential risks | Improvements | All |
|---|---|---|---|---|
| Critical | 0 | 0 | 0 | 0 |
| High | 3 | 3 | 0 | 6 |
| Medium | 12 | 0 | 0 | 12 |
| Low | 29 | 2 | 0 | 31 |
| Informational | 0 | 0 | 3 | 3 |
| **Total** | **44** | **5** | **3** | **52** |

About a third of these were already named in the earlier audit in `docs/audit` and are still open. Each finding gives its "KB" number where there is one.

## 4. How it was done

**Settings:** all defaults of [the audit prompt](../../docs/MASTER-CODEBASE-AUDIT-PROMPT.md). Scope: everything under version control. Expected scale: 50 fans at once, taken from the project's own documents.

**Safety:** the local settings file points at a remote database, so nothing was started inside the repository. All runs used a copy in a temporary folder, with its own PostgreSQL 16 container. On the live site I only read public pages, about 20 requests. I did not log in there, send messages or create load.

**A disturbance:** for under a minute at about 15:48 UTC, a test run from another session used my test database by mistake. I repeated what it could have changed. SCALE-001 gave the same numbers. One suspected finding turned out to be caused by it and was removed (section 14).

| Check | Result |
|---|---|
| Install from the lock files | Both work. 0 known vulnerabilities in both |
| Lint, type check, build | Clean for both apps |
| API tests, run twice | 982 of 982 passed both times (94 s and 83 s) |
| Web tests, run twice | 547 of 547 passed both times |
| API coverage | 95% of lines, 91% of branches. Lowest: clean-up jobs (17%) and start-up code (51%) |
| Web coverage | Not measured: the tool failed to start with this test setup |
| 19 rules broken on purpose, one at a time | 17 noticed by tests, 2 not (TEST-003) |
| Load test of the project, 50 clients that drop and return, 45 s, local | Pass. p95 8 ms, 0 missed, 0 repeated, longest wait 2.7 s |
| Database frozen for 12 s | Clear 503 answers, balls went on by themselves after 12.4 s, no gap in the numbers |
| All database connections cut | Server stayed up |
| 9,000 broken connection attempts | Server stayed up, none left open |
| 15 pages in light and dark with axe, 375 px wide | 2 small findings (A11Y-003, UI-001) |
| 13 pages at 320 px | No sideways scrolling |
| Licences of all packages that ship | MIT, ISC, BSD, Apache, MPL and OFL. No conflict |
| Secrets in the history | None found by pattern search. CI also scans the full history |

## 5. Understanding of the system

**Purpose.** A live cricket match page. A simulator bowls a ball every 2 to 2.8 seconds in a demo match that never ends. Fans follow it live, predict the runs of coming overs, chat, and ask questions that are answered from the recorded balls.

**Users.** Visitors without a login (follow, ask), fans (also predict and chat), and admins (also run other matches).

### Rules it must keep

| Rule | Text | Source | Holds? |
|---|---|---|---|
| R1 | Public repository, working live link, test logins in the README | Stated: SUB1 to SUB8 | **No:** INFRA-001, DOC-001 |
| R2 | Every signup is a fan | Stated: M1 | Yes |
| R3 | Admin actions: 401 without a login, 403 for fans | Stated: M1 | Yes |
| R4 | Ball numbers rise by one, without gaps. A ball is shown only after it is stored | Stated: M2 | Yes |
| R5 | Wides and no-balls do not count as balls of the over | Stated: M2 | Yes |
| R6 | The scoreboard is right to the ball | Stated: M2 | Yes. Wording: CODE-001, LOGIC-004 |
| R7 | The demo bowls at least one ball every 3 s, for ever | Stated: SIM1 | Yes. A deploy or outage interrupts it |
| R8 | Every ball reaches 50 fans within 1 s | Stated: M3 | Yes, local. Not repeated live |
| R9 | After a reconnect, all missed balls arrive in order | Stated: M3 | Yes. One special case: REL-002 |
| R10 | One prediction for each over, only before its first ball. Overs never bowled are void | Stated: M4 | Mostly: LOGIC-001 |
| R11 | 10, 3 or 0 points. The leaderboard is pushed | Stated: M4 | Yes |
| R12 | Chat: 5 messages in 10 s, then 429. Abuse gives 422 | Stated: M5 | Mostly: API-001, SEC-001, SEC-007 |
| R13 | One line of commentary for each ball, never delaying it | Stated: M6 | Mostly: REL-003 |
| R14 | Ask answers only from the match data and never invents a number | Stated: M6 | Mostly: AI-004, LOGIC-006 |
| R15 | Trouble with the AI never affects balls or chat. Moderation and Ask come first | Stated: NFR6, architecture | Mostly: AI-002, AI-003 |
| R16 | The last scorecard opens without a network | Stated: B2 | Yes by tests. REL-004 |
| R17 | An admin can start, stop and step other matches | Stated: SIM4 | Until used up: LOGIC-002 |
| R18 | Agreed addresses, shapes and error codes | Stated: `docs/06` | Mostly: API-002, API-003, REL-001 |
| R19 | Online until 31 January, on a host that never sleeps | Stated: NFR3 | **Unknown:** INFRA-003 |
| R20 | Limits apply to each visitor | Stated: `docs/06` section 6 | **Unknown:** INFRA-002. SEC-006 |
| R21 | Usable with keyboard and screen reader | Stated: M7 | Mostly: A11Y-001 to A11Y-003 |

### How it is built

```mermaid
flowchart LR
  B[Browser: React app and offline worker] -- files --> V[Vercel]
  B -- HTTPS and WebSocket --> P[Render proxy]
  P --> N[One Node process: API, live feed, simulator, AI jobs]
  N --> D[(PostgreSQL on Supabase)]
  N -.-> L[AI provider, optional]
  N -.-> S[Push services of the browsers]
```

**Ways in:** 18 HTTP routes, one WebSocket address, the simulator timer, a clean-up every 10 minutes, and two command-line scripts.

**Where data crosses a boundary:** request bodies, addresses and headers, the reply of the AI provider, the push address that a browser sends, and everything the browser reads back from its own storage. Each is checked on arrival, with the exceptions named in API-002, API-003 and SEC-002.

**Source of truth:** PostgreSQL. Copies in memory: recent balls for replays, chat limits, request limits, the AI budget and two small AI caches. They are lost on a restart, which is acceptable, and they are the reason why a second server would need shared storage.

## 6. Assessment by area

| Area | Rating | Reason |
|---|---|---|
| Architecture | Good | Clear layers, rules in pure functions, one atomic database function for each critical write |
| Business logic | Needs work | The core is right. Edges are not: LOGIC-001 to LOGIC-006 |
| Code quality | Good | Small files, consistent style, comments that explain why. CODE-001 |
| Frontend | Good | Every loading, empty and error state exists. UI-001 to UI-003 |
| State management | Good | One store for each concern, old connections are ignored. STATE-001 |
| APIs and integrations | Needs work | Consistent and validated, with gaps: API-001 to API-003 |
| Database | Good | Strong constraints, fitting indexes, tested locking |
| Data integrity | Good | A ball, its number, the state and the scoring are one transaction |
| Identity and access | Good | All 6 protected actions are checked on the server. AUTH-001, AUTH-002 |
| Security | Needs work | No serious hole. SEC-001 to SEC-007 |
| Privacy | Needs work | Little data and short storage, but no notice: PRIV-001 |
| Concurrency | Good | Races for predictions and for two servers are handled and tested |
| Performance | Needs work | The live feed is fast, public reads are not: SCALE-001, PERF-001, PERF-002 |
| Caching | Needs work | Replays are cached well, the match list not at all. CONF-002 |
| Scalability | Needs work | One process by design. The first limit is the four database connections |
| Reliability and errors | Good | Survived every fault I caused. REL-001 to REL-004 |
| Background jobs | Good | Failures are caught and logged. REL-003 |
| Memory and resources | Good | Every list has a limit. No connection left over after 9,000 broken attempts. No long run was made |
| Dependencies | Good | Few, current, no known weakness. DEP-001 |
| Configuration | Needs work | Checked at start-up, but unsafe defaults pass: CONF-001, SEC-005, INFRA-002 |
| Infrastructure | Needs work | The live service is not controlled by its file: INFRA-002, INFRA-003 |
| Logging and monitoring | Needs work | Good logs without secrets, but nobody would be told: OBS-001 |
| User experience | Good | Clear, quick and calm on a phone and on a wide screen |
| Accessibility | Good | Far above average. A11Y-001 is the one that hurts |
| Language and region | Not applicable | English only, by decision. Times follow the device |
| AI features | Needs work | A careful design that has never met a real model: AI-001 to AI-004 |
| Documentation | Needs work | Excellent in depth, wrong in places: DOC-001, DOC-002 |
| Tests | Good | 1,529 fast and meaningful tests. Missing: a real browser (TEST-001) |
| Maintainability | Good | A new developer can follow it. Knowledge sits with one person |

## 7. Index of findings

Sorted by priority, then severity. The first location is given here, all of them are in FINDINGS.md.

| ID | Title | Status | Severity | Priority | Effort | Location |
|---|---|---|---|---|---|---|
| [DOC-001](FINDINGS.md#doc-001-the-readme-does-not-give-the-test-logins-it-promises) | The README does not give the test logins it promises | Confirmed | High | P0 | Small | `README.md:96-97` |
| [INFRA-001](FINDINGS.md#infra-001-the-github-repository-is-still-private) | The GitHub repository is still private | Confirmed | High | P0 | Small | GitHub repository settings (not a file) |
| [AI-001](FINDINGS.md#ai-001-the-live-site-shows-no-sign-of-a-working-ai-model) | The live site shows no sign of a working AI model | Potential risk | High | P0 | Small | Render environment |
| [INFRA-002](FINDINGS.md#infra-002-behind-renders-proxy-all-visitors-may-share-one-rate-limit-bucket) | Behind Render's proxy all visitors may share one rate-limit bucket | Potential risk | High | P0 | Small | `render.yaml:18-50` (no `TRUST_PROXY`) |
| [INFRA-003](FINDINGS.md#infra-003-the-live-api-may-be-on-a-plan-that-sleeps-and-it-restarted-without-a-visible-reason) | The live API may be on a plan that sleeps, and it restarted without a visible reason | Potential risk | High | P0 | Small | Render service settings |
| [SCALE-001](FINDINGS.md#scale-001-about-50-visitors-on-the-landing-page-slow-every-request-to-seconds-at-the-live-database-distance) | About 50 visitors on the landing page slow every request to seconds, at the live database distance | Confirmed | High | P1 | Medium | `api/src/db/pool.ts:30` |
| [AI-002](FINDINGS.md#ai-002-failing-commentary-switches-off-chat-moderation-and-ask-for-a-minute) | Failing commentary switches off chat moderation and Ask for a minute | Confirmed | Medium | P1 | Small | `api/src/modules/ai/llm-client.ts:46-50,84-88` |
| [API-001](FINDINGS.md#api-001-the-browser-cannot-read-retry-after-so-the-countdown-is-wrong-and-a-second-refusal-follows) | The browser cannot read `Retry-After`, so the countdown is wrong and a second refusal follows | Confirmed | Medium | P1 | Small | `api/src/app.ts:40` |
| [CONF-001](FINDINGS.md#conf-001-starting-the-api-on-the-owners-laptop-would-work-on-a-remote-database) | Starting the API on the owner's laptop would work on a remote database | Confirmed | Medium | P1 | Small | `api/.env` (not in version control) |
| [LOGIC-002](FINDINGS.md#logic-002-anyone-with-the-public-admin-login-can-use-up-every-match-that-can-ever-be-started) | Anyone with the public admin login can use up every match that can ever be started | Confirmed | Medium | P1 | Small | `api/src/modules/matches/matches.repo.ts:68-84` |
| [OBS-001](FINDINGS.md#obs-001-the-planned-monitors-would-not-notice-that-the-match-has-stopped) | The planned monitors would not notice that the match has stopped | Confirmed | Medium | P1 | Small | `api/src/app.ts:44` |
| [PRIV-001](FINDINGS.md#priv-001-the-promised-privacy-notice-does-not-exist-and-an-account-cannot-be-deleted) | The promised privacy notice does not exist, and an account cannot be deleted | Confirmed | Medium | P1 | Small for the notice | `web/src/pages/AuthPage.tsx:90-137` |
| [SEC-001](FINDINGS.md#sec-001-names-are-not-moderated-so-abuse-can-be-posted-through-the-name) | Names are not moderated, so abuse can be posted through the name | Confirmed | Medium | P1 | Small | `api/src/modules/auth/auth.schemas.ts:16-21` |
| [A11Y-001](FINDINGS.md#a11y-001-keyboard-users-lose-their-place-after-every-prediction) | Keyboard users lose their place after every prediction | Confirmed | Medium | P2 | Small | `web/src/features/predict/PredictKeys.tsx:12,23-27` |
| [AI-004](FINDINGS.md#ai-004-the-check-on-ai-answers-accepts-numbers-of-the-wrong-player) | The check on AI answers accepts numbers of the wrong player | Confirmed | Medium | P2 | Medium | `api/src/modules/ai/number-guard.ts:118-146` |
| [LOGIC-001](FINDINGS.md#logic-001-fans-can-predict-an-innings-that-will-never-be-played-and-the-prediction-waits-for-ever) | Fans can predict an innings that will never be played, and the prediction waits for ever | Confirmed | Medium | P2 | Small | `api/migrations/006_place_prediction.sql:21` |
| [SEC-006](FINDINGS.md#sec-006-the-documented-overall-request-limit-does-not-exist) | The documented overall request limit does not exist | Confirmed | Medium | P2 | Small | `api/src/app.ts:21-61` |
| [TEST-001](FINDINGS.md#test-001-no-test-runs-the-page-against-the-real-api-in-a-browser) | No test runs the page against the real API in a browser | Confirmed | Medium | P2 | Medium | `web/test/` |
| [AI-003](FINDINGS.md#ai-003-with-two-providers-the-waiting-times-add-up-to-twice-the-promised-limit) | With two providers the waiting times add up to twice the promised limit | Confirmed | Low | P2 | Small | `api/src/modules/ai/llm-client.ts:66,94-102` |
| [API-002](FINDINGS.md#api-002-very-large-prediction-numbers-cause-a-server-error) | Very large prediction numbers cause a server error | Confirmed | Low | P2 | Small | `api/src/modules/predictions/predictions.routes.ts:17-18` |
| [CODE-001](FINDINGS.md#code-001-wrong-singulars-in-results-and-answers-won-by-1-wickets) | Wrong singulars in results and answers: "won by 1 wickets" | Confirmed | Low | P2 | Small | `api/src/modules/simulator/engine.ts:174,176` |
| [CONF-002](FINDINGS.md#conf-002-a-changed-colour-script-icon-or-picture-never-reaches-returning-visitors) | A changed colour script, icon or picture never reaches returning visitors | Confirmed | Low | P2 | Small | `web/vite.config.ts:16-18` |
| [DEP-001](FINDINGS.md#dep-001-ci-lacks-the-dependency-check-and-the-daily-live-check-that-the-documents-describe) | CI lacks the dependency check and the daily live check that the documents describe | Confirmed | Low | P2 | Small | `.github/workflows/ci.yml` |
| [LOGIC-003](FINDINGS.md#logic-003-after-deleting-old-games-no-new-match-is-added) | After deleting old games, no new match is added | Confirmed | Low | P2 | Small | `api/src/modules/matches/matches.repo.ts:73-81` |
| [REL-001](FINDINGS.md#rel-001-mistakes-by-the-caller-are-reported-as-server-failures) | Mistakes by the caller are reported as server failures | Confirmed | Low | P2 | Small | `api/src/lib/errors.ts:38-58` |
| [REL-002](FINDINGS.md#rel-002-a-viewer-whose-ball-number-is-ahead-of-the-server-sees-live-and-no-balls) | A viewer whose ball number is ahead of the server sees "Live" and no balls | Confirmed | Low | P2 | Small on each side | `api/src/modules/realtime/replay.ts:42,83,99` |
| [SEC-002](FINDINGS.md#sec-002-names-can-be-invisible-reversed-or-copy-admin) | Names can be invisible, reversed, or copy "Admin" | Confirmed | Low | P2 | Small | `api/src/modules/auth/auth.schemas.ts:16-21` |
| [SEC-005](FINDINGS.md#sec-005-the-example-secret-from-the-repository-is-accepted-in-production) | The example secret from the repository is accepted in production | Confirmed | Low | P2 | Small | `api/src/config/env.ts:23` |
| [A11Y-002](FINDINGS.md#a11y-002-the-end-of-a-match-is-often-not-announced-to-screen-readers) | The end of a match is often not announced to screen readers | Confirmed | Low | P3 | Small | `web/src/lib/spoken.ts:10-18` |
| [API-003](FINDINGS.md#api-003-wicket-alerts-accept-a-match-id-that-breaks-the-query) | Wicket alerts accept a match id that breaks the query | Confirmed | Low | P3 | Small | `api/src/modules/push/push.routes.ts:26` |
| [DOC-002](FINDINGS.md#doc-002-several-documents-describe-things-that-do-not-exist-or-are-out-of-date) | Several documents describe things that do not exist or are out of date | Confirmed | Low | P3 | Small | `docs/01-prd.md:202` |
| [LOGIC-004](FINDINGS.md#logic-004-a-chase-can-end-with-won-by-0-wickets) | A chase can end with "won by 0 wickets" | Confirmed | Low | P3 | Small | `api/src/modules/simulator/engine.ts:208-212,225-229,174` |
| [LOGIC-006](FINDINGS.md#logic-006-ask-says-the-match-hasnt-started-yet-after-an-opening-wide) | Ask says "The match hasn't started yet" after an opening wide | Confirmed | Low | P3 | Small | `api/src/modules/ai/answer-from-facts.ts:135` |
| [PERF-001](FINDINGS.md#perf-001-files-that-never-change-are-checked-again-on-every-visit) | Files that never change are checked again on every visit | Confirmed | Low | P3 | Small | `web/vercel.json:8-22` |
| [REL-003](FINDINGS.md#rel-003-a-ball-loses-its-commentary-line-when-the-server-stops-at-the-wrong-moment) | A ball loses its commentary line when the server stops at the wrong moment | Confirmed | Low | P3 | Small | `api/src/modules/ai/commentary.ts:62,91-93` |
| [REL-004](FINDINGS.md#rel-004-on-a-very-slow-network-the-saved-app-does-not-open) | On a very slow network the saved app does not open | Confirmed | Low | P3 | Small | `web/sw/sw.js:37-51` |
| [SEC-003](FINDINGS.md#sec-003-the-page-may-send-data-to-any-app-hosted-on-render) | The page may send data to any app hosted on Render | Confirmed | Low | P3 | Small | `web/vercel.json:42` |
| [SEC-004](FINDINGS.md#sec-004-the-database-servers-identity-is-not-checked-in-production) | The database server's identity is not checked in production | Confirmed | Low | P3 | Small | `render.yaml:32-33` |
| [SEC-007](FINDINGS.md#sec-007-the-word-list-refuses-real-indian-names-and-lets-plain-insults-through) | The word list refuses real Indian names and lets plain insults through | Confirmed | Low | P3 | Small | `api/src/modules/chat/wordlist.ts:9-39` |
| [STATE-001](FINDINGS.md#state-001-after-a-rate-limit-the-page-keeps-redrawing-four-times-a-second) | After a rate limit the page keeps redrawing four times a second | Confirmed | Low | P3 | Small | `web/src/lib/use-cooldown.ts:8-12` |
| [TEST-003](FINDINGS.md#test-003-two-protections-can-be-removed-without-any-test-noticing) | Two protections can be removed without any test noticing | Confirmed | Low | P3 | Small | `api/test/unit/ask.test.ts` ("rejects LLM output that contains a banned word") |
| [UI-001](FINDINGS.md#ui-001-the-match-not-found-page-keeps-the-previous-title-and-has-no-main-heading) | The "Match not found" page keeps the previous title and has no main heading | Confirmed | Low | P3 | Small | `web/src/pages/MatchCentrePage.tsx:15-64` |
| [PERF-002](FINDINGS.md#perf-002-the-leaderboard-adds-up-all-predictions-ever-made-on-the-connection-that-stores-the-balls) | The leaderboard adds up all predictions ever made, on the connection that stores the balls | Potential risk | Low | P3 | Medium | `api/src/modules/matches/balls.service.ts:33-39` |
| [A11Y-003](FINDINGS.md#a11y-003-the-settings-page-skips-a-heading-level) | The settings page skips a heading level | Confirmed | Low | P4 | Small | `web/src/pages/SettingsPage.tsx:12,25,42` |
| [AUTH-001](FINDINGS.md#auth-001-a-wrong-password-on-the-login-page-ends-the-session-of-someone-already-logged-in) | A wrong password on the login page ends the session of someone already logged in | Confirmed | Low | P4 | Small | `web/src/lib/api.ts:44` |
| [TEST-002](FINDINGS.md#test-002-coverage-is-a-target-but-is-never-measured) | Coverage is a target but is never measured | Confirmed | Low | P4 | Small | `api/vitest.config.ts` |
| [UI-002](FINDINGS.md#ui-002-match-control-says-paused-for-a-match-that-never-started) | Match control says "Paused" for a match that never started | Confirmed | Low | P4 | Small | `web/src/pages/AdminPage.tsx:127` |
| [UI-003](FINDINGS.md#ui-003-a-name-that-starts-with-an-emoji-shows-a-broken-character-in-the-menu) | A name that starts with an emoji shows a broken character in the menu | Confirmed | Low | P4 | Small | `web/src/components/AccountMenu.tsx:39` |
| [LOGIC-005](FINDINGS.md#logic-005-matches-against-mumbai-or-between-unknown-teams-would-be-played-by-the-wrong-sides) | Matches against Mumbai, or between unknown teams, would be played by the wrong sides | Potential risk | Low | P4 | Small | `api/src/modules/simulator/runner.ts:62-64` |
| [AUTH-002](FINDINGS.md#auth-002-a-token-cannot-be-cancelled-before-it-expires) | A token cannot be cancelled before it expires | Improvement | Informational | P4 | Medium | `api/src/modules/auth/token.ts:11-30` |
| [INFRA-004](FINDINGS.md#infra-004-the-local-database-is-open-to-the-whole-network-with-a-known-password) | The local database is open to the whole network with a known password | Improvement | Informational | P4 | Small | `docker-compose.yml:9-10` |
| [INFRA-005](FINDINGS.md#infra-005-build-steps-from-others-are-pinned-to-a-movable-version) | Build steps from others are pinned to a movable version | Improvement | Informational | P4 | Small | `.github/workflows/ci.yml:43,44,66,69` |

## 8. Journeys and bad conditions

### Following a match

| Step | Where | If it fails here |
|---|---|---|
| Read the match | `GET /api/matches/:id` | Saved scorecard, or a message with "Try again" |
| Load the last 300 balls | `use-live-feed.ts`, `GET /balls` | After 5 s the live connection sends them instead |
| Connect | `ws-server.ts` | Tries again after 0.5, 1, 2, then 5 s |
| Join first, then read stored balls | `replay.ts`, `recent-balls.ts` | No gap and no repeat. One special case: REL-002 |
| Show a ball | `live-match.ts` | Older numbers are ignored |

### A ball

| Step | Where | If it fails here |
|---|---|---|
| Work out the delivery | `engine.ts`, no outside input | Same state, same ball |
| Store it | `record_ball()`, one transaction | Nothing is stored, the same ball is tried again |
| The answer gets lost | `runner.ts:122-131` | The retry is refused, the stored ball is loaded and sent |
| Send it | `hub.ts` | One faulty listener does not stop the others |
| Commentary, alerts | `commentary.ts`, `push.service.ts` | Logged, never blocks. REL-003 |

### A prediction

| Step | Where | If it fails here |
|---|---|---|
| Choose, 3 s to undo | `use-prediction.ts` | Leaving the page sends it |
| Check and store | `place_prediction()` with a lock on the match | Refused with a clear reason. LOGIC-001 |
| Score | `settle_over()`, together with the ball | Both or neither |
| Show the points | A push, then one question to the server | Asks again every 30 s |

### Signing up, chat, deletion

Signup and login checks, the order of the chat checks (match, limit, moderation, store, send) and the role check all behave as documented. There is no payment and no deletion by users. PRIV-001 covers account deletion.

### Bad conditions

| Situation | Result |
|---|---|
| Unusual user behavior | Good: double predictions, two tabs, Back and refresh are handled. AUTH-001 |
| Bad or extreme input | Refused correctly in most places. API-002, API-003, REL-001, SEC-002 give 500 or pass |
| Network trouble | Good. A very slow network: REL-004 |
| Simultaneous actions | Good: tested with 20 equal predictions, 40 fans around a first ball, and two servers |
| Dependency trouble | Good for the database. AI: AI-002, AI-003 |
| Growth | SCALE-001, SEC-006. The live feed itself has plenty of room |
| Restarts | Balls continue. A deploy freezes the page for about 14 s on Render, as the project measured itself |
| Time | Tokens and alerts expire correctly. Times are stored in UTC |
| Full or exhausted | Connections: 503 after 10 s. Browser storage full: ignored safely (read, not run). Disk and memory: not tested |

## 9. Access table

| Action | Visitor | Fan | Admin | Checked in |
|---|---|---|---|---|
| Health, status, matches, balls, summary, chat history, leaderboard, push key, live feed | Yes | Yes | Yes | Public on purpose |
| Ask | Yes, 5 a minute | Yes, 10 a minute | Yes, 10 a minute | `optionalAuth` |
| Sign up, log in | Yes | Yes | Yes | Limits only |
| Own account, own predictions | 401 | Own only | Own only | `requireUser` |
| Predict, chat, switch on alerts | 401 | Yes | Yes | `requireUser` |
| Start, stop, step a match | 401 | 403 | Yes | `requireAdmin` |

I found no gap. Records of other people cannot be reached, because the user always comes from the token and never from the request.

## 10. Tests

| Method | State | Note |
|---|---|---|
| Unit | Present | Rules, engine, guard, word list, stores |
| Integration | Present | Against a real PostgreSQL |
| API contract | Present | One file for each endpoint |
| End-to-end in a browser | **Missing** | TEST-001 |
| Functional | Present | Nearly every rule above has a test |
| Regression | Present | Earlier faults carry their number in the test name |
| Smoke | Partial | `npm run live-check`, started by hand |
| Sanity | Partial | The same script |
| User acceptance | Partial | Written criteria in `docs/01-prd.md`, not signed off |
| Exploratory and usability | Partial | By the owner. No other people |
| Database | Present | Constraints, locks, migrations forwards. No way back, by decision |
| Data validation, boundary and negative | Present | Missing upper limits: API-002 |
| Performance and load | Partial | Live feed only. Nothing for public reads (SCALE-001) |
| Stress and spike | Partial | Bursts of joins, signups and predictions were measured once |
| Soak | Missing | Useful once: the live service runs for weeks |
| Volume and scalability | Missing | Low value at this size |
| Failure recovery and fault injection | Present | Lost connections, frozen database, killed server |
| Backup restore | Missing | `docs/14` names a command that does not exist (DOC-002) |
| Concurrency | Present | Exact and timed races |
| Authentication and authorization | Present | Includes forged tokens |
| Security scanning | Partial | Secrets yes, packages no (DEP-001) |
| Abuse cases and fuzzing | Partial | 10,000 random balls, evasions of the word list |
| Cross-browser, responsive, compatibility | Missing | Only Chrome was used. Safari and real phones not yet |
| Accessibility | Present | Automatic checks. No real screen reader yet |
| Visual regression | Missing | Optional |
| Language and region | Not applicable | |
| Configuration | Partial | SEC-005 |
| Deployment and rollback | Partial | Measured by hand several times |
| Checks of the live system | Missing | OBS-001, DEP-001 |
| AI evaluation | Partial | 20 questions with a stand-in, none with a real model |

**Quality.** The tests check behavior, use a real database, and noticed 17 of 19 faults that I planted. The weak spot is the seam between the two apps.

**Missing tests, most useful first**

1. Browser: chat until the limit, then wait and send again (API-001).
2. 50 visitors ask for the match list at once: one query (SCALE-001).
3. A prediction for innings 3 of a normal match (LOGIC-001).
4. 25 games in a row, and one can still be started (LOGIC-002, LOGIC-003).
5. A name with abuse, and one without visible characters (SEC-001, SEC-002).
6. Failed commentary does not switch off moderation (AI-002).
7. Focus after a prediction (A11Y-001).
8. The two gaps in TEST-003.

## 11. Patterns

| Pattern | Findings | One change that prevents it |
|---|---|---|
| **Settings that live only in someone's head.** Each new service starts without them | INFRA-002, INFRA-003, AI-001, CONF-001 | Create the service from `render.yaml` and put every setting in it |
| **The plan was not marked where it was not built** | SEC-006, PRIV-001, DEP-001, TEST-001, OBS-001, DOC-002 | A "not built" list in one place |
| **Each side tested alone** | API-001, A11Y-001 | Three browser tests |
| **Rules made for the endless demo match, used for matches that end** | LOGIC-001, LOGIC-002, LOGIC-003 | Test each rule with both kinds |
| **A protection at one door and not at the next** | SEC-001, SEC-002, API-002, API-003 | Shared checks for names, ids and numbers |

## 12. Suggested order of work

This is advice. You decide what to fix, and when.

**Stage 1: before you submit, without code**
1. Look at the current Render service: plan and restart (INFRA-003), `TRUST_PROXY` (INFRA-002), AI key (AI-001).
2. Decide whether `docs/audit`, `docs/11` and this report should be public. Then make the repository public (INFRA-001).
3. Publish the test logins (DOC-001), ideally after stage 2, because of LOGIC-002.

**Stage 2: small fixes, all in one deploy.** Each deploy freezes the page for about 14 s, so do not spread them out.
API-001, LOGIC-002 with LOGIC-003, SEC-001 with SEC-002, AI-002, CODE-001, REL-001 with API-002, SEC-005.

**Stage 3: before the site gets busy**
SCALE-001, OBS-001, PRIV-001, CONF-001, DEP-001, then SEC-006.

**Stage 4: when there is time**
A11Y-001, LOGIC-001, AI-004, TEST-001, REL-002, CONF-002, AI-003, then the rest by the index.

| Depends on | |
|---|---|
| SEC-006 | needs INFRA-002 first, otherwise all visitors share the new limit |
| AI-002, AI-003, AI-004 | matter once AI-001 is solved |
| CONF-001 | first check that the live service has `NODE_ENV=production` |
| LOGIC-003 | is solved by the fix for LOGIC-002 |

**Quick and valuable:** API-001, SEC-001, CODE-001, INFRA-002.
**Needs your decision:** open questions 1 to 5.

## 13. What works well

Keep these when you change things around them.

- **`record_ball()` and `place_prediction()`.** One round trip, one transaction. The lock that orders predictions against balls is short and tested.
- **Replay.** Join first, read second, skip by number. It held in every test.
- **The handover between two servers,** with a lease that the database decides.
- **Time limits everywhere on the database,** with a clear answer when it is down.
- **Saved data in the browser is checked before use.** A damaged entry can never break the page.
- **The push address check.** Only the services of real browsers are accepted, so the server cannot be pointed at other targets.
- **Comments that explain why,** often with the fault that led to the line.
- **Honest documents.** The README says what is not verified.

## 14. Checked and dismissed

| Suspicion | Why it is fine |
|---|---|
| A reset connection during the handshake could crash the server | 9,000 broken attempts, server alive |
| Innings of the endless match pile up | Deleted every 10 minutes together with their balls |
| Two servers bowl at once | The database refuses the second one. Tested |
| Finished overs could be predicted after old balls are deleted | Refused by innings number, not by balls |
| Open redirect after login | `safeNext` accepts only paths of this site |
| A script inside chat or names | React escapes it, raw HTML is banned by lint |
| SQL injection | All values are parameters |
| Signup shows whether an email exists | Normal for a signup form, limited to 30 a minute |
| Saving 150 kB on every ball slows the page (KB-30) | 0.2 ms on this laptop. A cheap phone was not tested |
| axe: name of the Chat tab does not match its text | The badge stands beside the word. The name contains both |
| axe: low contrast on the Ask tab in dark | Measured in the middle of a colour change. Not there in the other runs |
| A test about time limits (`db-timeout.test.ts`) fails on a busy machine | It failed once here. The cause was the clean-up of another test run that used the same database by mistake. Under heavy load it passed 6 of 6 times. With a foreign clean-up beside it, it failed 3 of 3 times |
| The landing story counts with 20 overs | Every match has 20 overs |
| A caller can choose the request id | It is only written to the log as text |
| No index on the match of a push subscription | At most a few rows, deleted after one hour |

## 15. Not verified

| What | Why | How to check |
|---|---|---|
| Settings of the live service | No access to Render | Section 12, stage 1 |
| Whether the 74 ms on the live link are distance | It could be a difference between two clocks | Compare the regions in Render and Supabase |
| Speed and replay with 50 clients on the live link | I put no load on the live site | `npm run load-test` with the live address. It only listens |
| Logged-in actions on the live link | I do not enter passwords on live sites | `npm run live-check` with both passwords |
| Anything with a real AI model | No key was used | Set a key locally and run the 20 questions |
| The 14 s pause at a deploy (KB-46), and whether Render's proxy hides dead connections (KB-47) | Needs a deploy and the proxy | Watch the page during the next deploy |
| The offline worker in a real browser | The browser used here does not register workers | Load the page, go offline, reload |
| Safari, Firefox, phones, screen readers, voice, real alerts | Not available here | By hand |
| Web coverage | The tool failed to start | Set it up properly (TEST-002) |
| Long runs and memory over days | No time | The memory graph in Render |
| Images, fonts, the old clickable preview and most planning documents | Not read in full, see COVERAGE.md | |

## 16. Open questions

1. **What should the leaderboard cover?** Today it adds up all predictions since the start of the endless demo match, so a new fan can never catch up. PERF-002 depends on the answer.
2. **Is 5 anonymous questions a minute enough for the evaluators' test?** If their script sends more from one address without a login, the sixth gets 429. The limit is your own choice, not a rule of the brief.
3. **What caused the restart of the live API at 15:07 UTC on 26 December?** INFRA-003 depends on it.
4. **Should the planning, strategy and audit documents be public?** INFRA-001 depends on it.
5. **Should fans be able to delete their account, or is an email address enough?** PRIV-001.
6. **Commits exist for 21, 22, 25 and 26 December, none for 23 and 24.** The README says "commits every day". This cannot be changed honestly, so be ready to explain it.

## 17. Coverage

See [COVERAGE.md](COVERAGE.md) for every file.

| Depth | Files |
|---|---|
| Line by line | 198 |
| Read | 15 |
| Searched | 140 |
| Excluded | 33 |
| **All** | **386** |

**Not examined:** images, fonts, old patches and the clickable preview. **Only searched:** the bodies of most tests, the lock files, and the planning documents that hold no rules for the code.
