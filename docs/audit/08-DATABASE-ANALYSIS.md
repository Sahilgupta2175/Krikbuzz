# 08 · Database analysis

> **Update, 25 December.** KB-04 and KB-06 to KB-10 are fixed and live since 07:28 UTC (commit `e6b244e`). **The text below describes the state before that.** Results are in [11](11-PERFORMANCE-TESTING.md#after-the-p0-fixes). Line numbers in this report refer to commit `f1ac06f`.

PostgreSQL on Supabase, plain SQL, five migrations. The schema is very good. The connection to it is the weak point.

## Schema

| Table | Key | Purpose | Important rules |
|---|---|---|---|
| `users` | `id` (uuid) | Accounts | Unique lower-case email; role is `fan` or `admin` |
| `matches` | `id` (text) | Match, simulator state, lease | `last_seq` never below 0 |
| `innings` | `(match_id, number)` | One innings | Target, result, status |
| `balls` | `(match_id, seq)` | Every ball: the event log | Checks refuse impossible balls |
| `predictions` | `id` | One guess per fan and over | Unique `(user_id, match_id, innings, over_no)` |
| `chat_messages` | `id` | Chat | 1 to 280 characters |

The diagram is number 3 in [13](13-ARCHITECTURE-DIAGRAMS.md).

**Normalisation.** Good. Totals are calculated from balls, so the score cannot disagree with them. Player names are stored as text on each ball, which is a sensible shortcut for simulated players.

**Integrity in the database, not only in code.** For example, `check (legal = (extra_type is null or extra_type in ('bye','legbye')))` makes a "legal wide" impossible, whatever the code does. This is a strong point to show in the walkthrough.

## Indexes

Every frequent query has one: `balls_pkey` for replay, `balls_innings_over_idx` for scoring, `predictions_one_per_over` for duplicates, `predictions_open_over_idx` for settling, `predictions_board_idx` for the leaderboard, `chat_match_recent_idx` for history. I found none missing.

## Query speed

Measured on the server itself, without network distance (LOCAL):

| Query | Data | Time |
|---|---|---|
| Replay | 200 or so balls | 1.0 ms |
| Leaderboard | 200,000 scored predictions, 20,000 fans | 54 ms |
| Score one over | 100,000 open predictions | 991 ms |

Compare with the **170 ms network trip** to Frankfurt. For normal sizes, distance is more than 99% of the waiting time.

The replay query adds up running totals over all kept balls and then throws most rows away. With at most about 1,000 kept balls that is fine.

## Problems

### KB-11 · The database is on another continent

The API runs in Oregon, whatever [render.yaml:7](../../render.yaml#L7) says (KB-45). The connection string points to `eu-central-1`, which is Frankfurt. The project's plan said Singapore for both. Every query pays for the distance, and each transaction pays several times.

Putting both in the **same region** is the single most effective change available. Moving only the database to Singapore, which I recommended first, would gain nothing while the API is in Oregon. Neither can be moved in place: each needs a new project or service. The data is a demo match and test accounts, so starting fresh is acceptable. The two options are in the [roadmap](15-IMPLEMENTATION-ROADMAP.md#kb-11--the-database-is-on-another-continent).

### KB-09 · Predictions block the ball

`createPrediction` ([predictions.service.ts:22](../../api/src/modules/predictions/predictions.service.ts#L22)) does this in one transaction:

`begin` → lock the match row `FOR SHARE` → read the innings → check for balls → insert → `commit`

That is about six network trips, and the lock is held for about four of them. Storing a ball must update the same row, so it waits for every open prediction. New predictions can keep joining the shared lock while the ball waits.

| Fans predicting at once | Longest gap between balls | All predictions answered after | Refused as locked |
|---|---|---|---|
| None | 2.8 s | | |
| 50 | **14.9 s** | 15.6 s | 0 |
| 200 | **32.6 s** | 54.7 s | 63 |

LOCAL, with 85 ms added in each direction.

The locking idea is right, and it gives a correct order across servers. Only the duration is wrong. The fix is the pattern already used for balls: one function, `place_prediction()`, does the checks and the insert inside the database. The lock then lasts under a millisecond, and the rules do not change.

### KB-07 and KB-13 · No error listener and no timeouts

[pool.ts](../../api/src/db/pool.ts) sets only the pool size.

- A dropped connection ends the process (LOCAL).
- During a 20 s database freeze, a request waited past 15 s with no answer (LOCAL). Requests pile up, and nothing fails quickly.

Recommended: connect within 5 s, stop a statement after 10 s, and stop an idle transaction after 10 s. **What was built** on 25 December: the API waits 5 s for an answer and 10 s for a free connection, then says 503. The reasons are in [15](15-IMPLEMENTATION-ROADMAP.md#kb-13--no-database-time-limits).

### KB-29 · Prediction history grows for ever

Old innings and their balls are deleted, but predictions stay. The demo leaderboard adds up every match since the first one, so early players can never be caught, and the query slowly gets more expensive. Decide whether the board should show the current match only. I recommend that, and it is a small change.

Also, scoring runs inside the ball's transaction. With 100,000 predictions it adds about a second to that ball. That is fine now, and should become a separate step at large scale.

### KB-31 · The laptop is connected to production

`api/.env` holds the production connection string. `npm run dev` would run migrations there, reset both demo passwords, and take part in the lease. It never takes the match from the live server (only a server on Render does that, KB-46), but it does take over if the live one stops for 8.4 s. Use the local database from `docker-compose.yml` for development.

### KB-32 · The certificate is not checked

`DATABASE_SSL=no-verify` encrypts the traffic but does not prove that the other side is Supabase. Supabase publishes its certificate, so full checking is possible.

## Topics from the request

| Topic | Verdict |
|---|---|
| Sequence generation | Correct and gap-free. A PostgreSQL sequence would leave gaps after a rollback, so `last_seq` on the match row is the better choice |
| Race conditions | None found in 20-way tests |
| Duplicate records | Prevented by unique keys |
| Transactions | Correct. Predictions hold theirs too long |
| Cursor pagination | Balls: yes, `since` is a cursor. Chat: only the latest messages (KB-35) |
| Connection pooling | Correct idea, limited by distance |
| Read replicas | **Not needed.** Reads repeat the same data, so a memory cache is better, and a replica adds delay |
| Partitioning | **Not needed.** Old innings are deleted. Partition `balls` by match only with a permanent archive |
| Sharding | **Not needed.** One match writes one ball every 2.4 s. If ever required, `match_id` is a natural key |
| Retention | Balls: current innings plus three. Chat: 48 hours. Predictions: never deleted |
| Archival | None. A real product would export finished matches |
| Backup and recovery | **Unverified.** Supabase's free plan has limited backups. For demo data, migrations and the seed rebuild everything |

## Thousands of fans on one match

- **Writes** do not grow with the audience, except predictions and chat.
- **Reads** grow with joins and polling. Today that is the bottleneck. With the ring of recent balls, watching a match needs no database at all.
- **The hot row** is `matches.demo`. Every ball updates it and every prediction locks it. With short locks this is fine well past the sizes discussed here.
