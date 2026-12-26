# What became of the findings

State of the branch `fix/audit-findings` on top of `3ce2272`, 26 December 2026. [FINDINGS.md](FINDINGS.md) and [REPORT.md](REPORT.md) describe the code before it (commit `71ff67d`) and were not changed.

| State | Number | Meaning |
|---|---|---|
| Fixed | 44 | In the code, tests, configuration or documents |
| Prepared | 2 | The code is ready, a setting of the live service is missing: INFRA-002, SEC-004 |
| Done by the owner | 1 | AI-001 |
| Only the owner can do it | 3 | DOC-001, INFRA-001, INFRA-003 |
| Left as it is, on purpose | 2 | PERF-002, AUTH-002 |

Every change of behavior has a test that failed first. Nothing is live before the branch is merged and deployed.

## Only the owner can do these

| Finding | What to do |
|---|---|
| INFRA-001 | GitHub: Settings, General, Danger Zone, Change visibility. Before that, decide whether the candid documents in `docs/audit/` and `codebase-audit/` should be public too |
| DOC-001 | README, section on the test logins: put the two demo passwords where the placeholders are |
| INFRA-002 | Render, Environment: `TRUST_PROXY` = `3`. Check it with step 7 of section 5 in `docs/15-deploy-guide.md`. New services get it from `render.yaml` |
| INFRA-003 | Render, Settings: the plan must be Starter or higher, and Auto-Deploy must be "After CI Checks Pass". The version `3ce2272` was running at 16:34:19 UTC (seen by another session), its checks ended at 16:36:29, so the live service did not wait for them. Events: the reason of the restarts without a new version, such as 15:07:49, 16:06:54, 16:35:56 and 16:51:51 UTC on 26 December. The last two left no pause in the balls, so they were a clean change of servers and not a sleep. The one at 16:06:54 left a pause of 30 s |
| SEC-004 | Render, Environment: `DATABASE_CA` = the certificate from Supabase, then `DATABASE_SSL` = `verify` (section 1, step 6 of the deploy guide). Tried against a Supabase pooler: its certificate is accepted with that root |

## Done by the owner

**AI-001: the model works on the live service.** Checked on 26 December at 17:16 UTC with one connected viewer: 15 of 31 commentary lines in 75 seconds came from the model. An earlier version of this file said it did not, because all stored balls had a template line. That proves nothing: commentary asks the model only while somebody watches, and at most 10 times a minute. Not checked live with the model: Ask, chat moderation and the summary of an innings.

## Left as it is

| Finding | Why |
|---|---|
| PERF-002 | The leaderboard counts all predictions of a match, for ever. A shorter period changes who leads, so that is a decision about the game. The query stays on the connection of the balls: moving it was tried in KB-14 and held up the match. With today's numbers it is fast |
| AUTH-002 | A token still lives for 24 hours. As the audit recommended: later, a version number for each user. Deleting the account does end access |

## Fixed

| Finding | What changed | Checked by |
|---|---|---|
| SCALE-001 | Visitors who ask for the same thing at the same moment share one database query (`lib/shared.ts`) | Measured with 75 ms to the database each way, median reply with 20, 50 and 100 visitors: 322, 3,096 and 6,622 ms before; 157, 158 and 116 ms after. A login meanwhile takes about 220 ms |
| AI-002 | Failures are counted for each purpose, so commentary cannot switch moderation off. A 429 still pauses all | `llm-client.test.ts` |
| AI-003 | One time limit for the whole call, however many providers | `llm-client.test.ts` |
| AI-004 | Each part of a sentence may only use the numbers of the players it names, or of the team | `number-guard.test.ts` |
| API-001 | The browser may read `Retry-After` and `X-Request-Id` | `health.test.ts`, browser journey |
| API-002, API-003 | Upper limits for innings and over; one rule for match ids everywhere | `push.test.ts`, `predictions.test.ts` |
| REL-001 | A broken body or address is a 400, an unknown character set a 415 | `health.test.ts` |
| REL-002 | The closing message of a replay says where the match really is; the page then starts again from zero | `replay`, `recent-balls`, `ws`, `live-client` tests |
| REL-003 | Lost commentary is written later from the template; a stopping server waits up to 3 s for the last lines | `commentary.test.ts` |
| REL-004 | The saved page opens after 3 s when the network does not answer | Chrome, a server that never answers: open after 3.9 s; before, not within 50 s |
| LOGIC-001 | No predictions for a third innings of a match that ends (page and database, migration 010); those already made are void | `predictions`, `redirect` tests |
| LOGIC-002, LOGIC-003 | A finished match always leaves a new one; the 20 newest are kept, numbers go on | `seed-matches.test.ts` |
| LOGIC-004, CODE-001 | No wicket on the winning ball, so no win "by 0 wickets"; "1 wicket", not "1 wickets" | `engine.test.ts`, `ask.test.ts` |
| LOGIC-005 | A match with teams the simulator does not know is refused with 409 `UNKNOWN_TEAMS` | `simulator.test.ts` |
| LOGIC-006 | "Has not started" only before the first ball, also after an opening wide | `ask.test.ts` |
| CONF-001 | A development server refuses a database on another computer, unless `ALLOW_REMOTE_DB=yes`. The tests refuse it always | `health.test.ts`, tried by hand |
| CONF-002 | The version of the offline copy also covers files without a hash in their name | `build.test.ts` |
| OBS-001 | `GET /api/ready` answers 503 when the database is silent or no ball came for 15 s | `status.test.ts` |
| PRIV-001 | The page `/privacy`; deleting the account, with the password, in the settings | `account` tests in both apps, tried in a browser |
| SEC-001, SEC-002 | Names go through moderation, invisible characters are removed, names that look official are refused | `auth-schemas`, `account` tests |
| SEC-003 | The page may only talk to its own API. A build for another host stops with an error | `build.test.ts` |
| SEC-005 | Production refuses the example secrets and a low `BCRYPT_COST` | `health.test.ts`, tried by hand |
| SEC-006 | A general limit for each address: 3,000 requests a minute, not the 600 of the old document. An open landing page asks 24 times a minute, so 600 would be 25 people behind one mobile network | `health.test.ts` |
| SEC-007 | Names such as Shitij pass; "trash", "go die" and look-alike letters do not. Lund and Randi stay blocked: they are common Hindi insults | `wordlist.test.ts` |
| A11Y-001, A11Y-002, A11Y-003 | The focus stays in the prediction card; "Target reached" is announced; heading levels in order | `account`, `predict-panel`, `spoken` tests, tried with the keyboard |
| UI-001, UI-002, UI-003 | Title and heading for "Match not found"; "Not started"; names that start with an emoji | `match-centre`, `admin`, `account` tests |
| STATE-001, AUTH-001 | The countdown stops at zero; a wrong password no longer ends a session | `use-cooldown`, `account` tests |
| PERF-001 | Files with a hash in their name are kept for a year | `build.test.ts` |
| INFRA-004, INFRA-005 | The local database listens on this computer only; the secret scan is pinned to a commit | `docker compose config` |
| DEP-001 | `npm audit` in CI; a daily check of the live service and the packages (`daily.yml`) | First run after the merge |
| TEST-001 | Three journeys in Chrome through page, API and database (`web/e2e`), also in CI | 4 full runs in a row passed |
| TEST-002 | `npm run coverage`. Lines covered: API 96%, web 94% | |
| TEST-003 | Tests for the two protections; each was removed on purpose and the test failed | `ask.test.ts`, `auth.test.ts` |
| DOC-002 | Commands, settings, header and regions corrected in the documents; unused `REDIS_URL` removed | Links checked |

## Found while fixing

**REL-005, chat message lost when the page opens (Medium, fixed).** Somebody who opened a match on the Chat tab read the history before the live connection was there. A message sent in between was never shown until the next reload; on a slow phone that gap could be seconds. The new browser journey found it. The page now reads the history again when the connection is ready (`use-live-feed.ts`, `chat-panel.test.tsx`).
