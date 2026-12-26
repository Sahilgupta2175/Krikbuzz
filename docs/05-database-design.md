# 05 · Database Design

PostgreSQL 15+ (Supabase). Tags: **[PDF]** · **[REC]** · **[ASM]**.

The PDF fixes the **balls** fields [PDF p3]: `match_id, seq, innings, over, ball_in_over, legal, runs_bat, extras, extra_type, wicket, batter, bowler, commentary, created_at`, plus the predictions unique rule `(user, match, innings, over)` [PDF p4]. Everything else is [REC].

> **Naming note [REC]:** `OVER` is an SQL keyword (window functions). We store it as **`over_no`** and expose it as **`over`** in JSON, so the API matches the PDF while the SQL needs no quoting.

---

## 1. Entity Relationship Diagram

```mermaid
erDiagram
  USERS ||--o{ PREDICTIONS : makes
  USERS ||--o{ CHAT_MESSAGES : writes
  USERS ||--o{ PUSH_SUBSCRIPTIONS : "has (B1)"
  MATCHES ||--o{ INNINGS : has
  MATCHES ||--o{ PREDICTIONS : "is predicted in"
  MATCHES ||--o{ CHAT_MESSAGES : "has chat"
  INNINGS ||--o{ BALLS : contains

  USERS {
    uuid id PK
    text email UK "lower-case"
    text password_hash "bcrypt"
    text name
    text role "fan | admin"
    timestamptz created_at
  }
  MATCHES {
    text id PK "demo, ind-aus-final"
    text title
    text team_a
    text team_b
    text format "T20"
    int overs_per_innings
    text status "scheduled | live | completed"
    bool is_demo
    bigint last_seq "seq allocator"
    int current_innings
    int current_over
    jsonb sim_state "simulator cursor"
    timestamptz created_at
  }
  INNINGS {
    text match_id PK,FK
    int number PK "monotonic, never resets"
    text batting_team
    text bowling_team
    int target "null in 1st innings"
    text status "live | completed"
    text result
    jsonb summary "G2"
    timestamptz started_at
    timestamptz ended_at
  }
  BALLS {
    text match_id PK,FK
    bigint seq PK "strictly increasing per match"
    int innings FK
    int over_no "0-based"
    int ball_in_over "1-6"
    bool legal
    smallint runs_bat
    smallint extras
    text extra_type "wide | noball | bye | legbye"
    bool wicket
    text dismissal
    text batter
    text non_striker
    text bowler
    text commentary "filled later"
    text commentary_source "llm | template"
    timestamptz created_at
  }
  PREDICTIONS {
    bigint id PK
    uuid user_id FK
    text match_id FK
    int innings
    int over_no
    text bucket "0-5 | 6-10 | 11+"
    int actual_runs
    smallint points "0 | 3 | 10"
    text status "open | scored | void"
    timestamptz created_at
    timestamptz scored_at
  }
  CHAT_MESSAGES {
    bigint id PK
    text match_id FK
    uuid user_id FK
    text text
    text moderation "llm | wordlist | cache"
    timestamptz created_at
  }
  PUSH_SUBSCRIPTIONS {
    text endpoint PK
    uuid user_id FK
    text match_id FK
    jsonb keys
    timestamptz created_at
  }
```

---

## 2. Schema (DDL)

> **Delivery note:** migrations are added feature by feature. `001_users.sql` shipped with auth and `002_matches_balls.sql` (`matches`, `innings`, `balls`) with the simulator `003_predictions.sql` with predictions and `004_chat.sql` with chat. The runner creates `schema_migrations` itself. The combined DDL here is the target schema.

```sql
-- target schema  (gen_random_uuid() is built into PostgreSQL 13+)

create table users (
  id            uuid primary key default gen_random_uuid(),
  email         text not null unique
                check (email = lower(email) and char_length(email) between 3 and 254),
  password_hash text not null,
  name          text not null check (char_length(name) between 1 and 40),
  role          text not null default 'fan' check (role in ('fan', 'admin')),
  created_at    timestamptz not null default now()
);

create table matches (
  id                text primary key check (id ~ '^[a-z0-9-]{2,40}$'),
  title             text not null,
  team_a            text not null,
  team_b            text not null,
  format            text not null default 'T20',
  overs_per_innings int  not null default 20 check (overs_per_innings between 1 and 50),
  status            text not null default 'scheduled'
                    check (status in ('scheduled', 'live', 'completed')),
  is_demo           boolean not null default false,
  last_seq          bigint not null default 0 check (last_seq >= 0),
  current_innings   int  not null default 0 check (current_innings >= 0),
  current_over      int  not null default 0 check (current_over >= 0),
  sim_state         jsonb,
  created_at        timestamptz not null default now()
);

create table innings (
  match_id      text not null references matches(id) on delete cascade,
  number        int  not null check (number >= 1),
  batting_team  text not null,
  bowling_team  text not null,
  target        int  check (target > 0),
  status        text not null default 'live' check (status in ('live', 'completed')),
  result        text,
  summary       jsonb,                    -- G2: {text, highlights[3], source}
  started_at    timestamptz not null default now(),
  ended_at      timestamptz,
  primary key (match_id, number)
);

create table balls (
  match_id          text     not null,
  seq               bigint   not null check (seq > 0),
  innings           int      not null,
  over_no           int      not null check (over_no >= 0),
  ball_in_over      int      not null check (ball_in_over between 1 and 6),
  legal             boolean  not null,
  runs_bat          smallint not null default 0 check (runs_bat between 0 and 6),
  extras            smallint not null default 0 check (extras between 0 and 7),
  extra_type        text     check (extra_type in ('wide', 'noball', 'bye', 'legbye')),
  wicket            boolean  not null default false,
  dismissal         text     check (dismissal in ('bowled','caught','lbw','run out','stumped')),
  batter            text     not null,
  non_striker       text     not null,
  bowler            text     not null,
  commentary        text     check (char_length(commentary) <= 280),
  commentary_source text     check (commentary_source in ('llm', 'template')),
  created_at        timestamptz not null default now(),
  primary key (match_id, seq),
  foreign key (match_id, innings) references innings(match_id, number) on delete cascade,
  -- integrity rules that make the scoreboard maths trustworthy:
  check (legal = (extra_type is null or extra_type in ('bye', 'legbye'))),
  check (extra_type is not null or extras = 0),
  check (extra_type is null or extras >= 1),
  check (extra_type <> 'wide' or runs_bat = 0),
  check (extra_type not in ('bye','legbye') or runs_bat = 0),
  check (wicket = (dismissal is not null))
);
create index balls_innings_over_idx on balls (match_id, innings, over_no);

create table predictions (
  id          bigint generated always as identity primary key,
  user_id     uuid not null references users(id) on delete cascade,
  match_id    text not null references matches(id) on delete cascade,
  innings     int  not null check (innings >= 1),
  over_no     int  not null check (over_no >= 0),
  bucket      text not null check (bucket in ('0-5', '6-10', '11+')),
  actual_runs int  check (actual_runs >= 0),
  points      smallint check (points in (0, 3, 10)),
  status      text not null default 'open' check (status in ('open', 'scored', 'void')),
  created_at  timestamptz not null default now(),
  scored_at   timestamptz,
  constraint predictions_one_per_over unique (user_id, match_id, innings, over_no),
  check ((status = 'scored') = (points is not null))
);
create index predictions_open_over_idx on predictions (match_id, innings, over_no) where status = 'open';
create index predictions_board_idx on predictions (match_id, user_id) include (points) where status = 'scored';

create table chat_messages (
  id          bigint generated always as identity primary key,
  match_id    text not null references matches(id) on delete cascade,
  user_id     uuid not null references users(id) on delete cascade,
  text        text not null check (char_length(text) between 1 and 280),
  moderation  text not null check (moderation in ('llm', 'wordlist', 'cache')),
  created_at  timestamptz not null default now()
);
create index chat_match_recent_idx on chat_messages (match_id, id desc);

create table schema_migrations (
  version    text primary key,
  applied_at timestamptz not null default now()
);
```

`008_push_subscriptions.sql` (B1):

```sql
create table push_subscriptions (
  endpoint   text primary key,
  user_id    uuid not null references users(id) on delete cascade,
  match_id   text not null references matches(id) on delete cascade,
  keys       jsonb not null,
  created_at timestamptz not null default now()
);
alter table push_subscriptions enable row level security; -- nobody reads it over Supabase's own API
```

---

## 3. Tables, data types and rationale

| Table | Rows (steady state) | Key decisions |
|---|---|---|
| `users` | tens to hundreds | `uuid` ids (non-enumerable). Email normalised to lower-case in code and enforced by `check`. `role` is a check-constrained text (simpler than an enum to migrate). |
| `matches` | < 10 | **`text` id** because the contract requires the id `demo` [PDF]. `last_seq` is the **seq allocator**. `current_innings`/`current_over` are denormalised for O(1) lock checks. `sim_state` stores the simulator cursor (striker, bowler rotation, RNG state) so restarts resume seamlessly. `sim_running` (migration 007) remembers that an admin started the match, so a restarted server goes on with it. |
| `innings` | grows ~6/hour for demo | Composite PK `(match_id, number)`. `number` is **monotonic forever** for `demo` (D5). `summary` jsonb holds G2 output. |
| `balls` | ≤ ~600 for demo (retention) + other matches | **PK `(match_id, seq)`** gives uniqueness per match **and** the replay index. Check constraints encode cricket legality so bad rows can't exist. |
| `predictions` | grows slowly | **Unique `(user_id, match_id, innings, over_no)`** = "one per fan per over" [PDF], enforced by the DB. Partial index for scoring open predictions. |
| `chat_messages` | ≤ few thousand (retention 48 h) | Only **accepted** messages are stored. Blocked text is never persisted (privacy). |
| `push_subscriptions` | one per browser with alerts on | The browser's push address is the key, so asking again replaces the row. A row counts for one hour. |

Types: `timestamptz` everywhere (UTC in DB, rendered in IST/local in UI). `smallint` for per-ball runs. `bigint` for seq (no overflow concerns ever).

---

## 4. Relationships and integrity

- `balls → innings` composite FK guarantees every ball belongs to a real innings of the same match.
- `predictions → matches/users` FK. **No FK to innings**, because a fan may predict over 0 of the *next* innings before that innings row exists.
- `on delete cascade` from matches/users keeps cleanup simple. Users are never hard-deleted in MVP except on a deletion request.
- **Seq integrity (strictly increasing, gap-free) [PDF]:** allocated by `UPDATE matches SET last_seq = last_seq + 1 … RETURNING last_seq` **inside the same transaction** as the ball insert. If the insert fails, the rollback also reverts the counter, so no gaps. The UPDATE's row lock serialises writers per match, so values are strictly increasing in commit order.

---

## 5. Core queries

### 5.1 Record a ball (insert → commit → publish)

```sql
BEGIN;
UPDATE matches
   SET last_seq = last_seq + 1, current_innings = $2, current_over = $3
 WHERE id = $1
RETURNING last_seq;                                   -- → $seq

INSERT INTO balls (match_id, seq, innings, over_no, ball_in_over, legal, runs_bat,
                   extras, extra_type, wicket, dismissal, batter, non_striker, bowler)
VALUES ($1, $seq, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)
RETURNING *;
COMMIT;            -- only now: hub.publish(match_id, toBallMessage(row, score))
```

### 5.2 Replay (REST `?since=` and WS)

```sql
SELECT * FROM balls
 WHERE match_id = $1 AND seq > $2
 ORDER BY seq
 LIMIT $3;          -- default 2000 (retention keeps this ≈ 520 for demo)
```
Uses the PK index `(match_id, seq)` as a range scan.

### 5.3 Scoreboard (boot/rebuild; the live path folds in memory)

```sql
SELECT coalesce(sum(runs_bat + extras), 0)::int     AS runs,
       count(*) FILTER (WHERE wicket)::int           AS wickets,
       count(*) FILTER (WHERE legal)::int            AS legal_balls
  FROM balls WHERE match_id = $1 AND innings = $2;
```
Overs `O.B` = `floor(legal/6) || '.' || legal % 6`. Run rate = `runs / (legal/6)` (0 when legal = 0). This is computed in `scoreboard.ts` and unit-tested.

### 5.4 Prediction with race-safe lock

```sql
BEGIN;
SELECT current_innings, current_over, overs_per_innings
  FROM matches WHERE id = $1 FOR SHARE;        -- waits for an in-flight ball txn

-- locked if: the over has any ball, or (innings, over) is before the current position
SELECT EXISTS (SELECT 1 FROM balls
                WHERE match_id = $1 AND innings = $2 AND over_no = $3) AS started;

INSERT INTO predictions (user_id, match_id, innings, over_no, bucket)
VALUES ($4, $1, $2, $3, $5)
ON CONFLICT ON CONSTRAINT predictions_one_per_over DO NOTHING
RETURNING *;                                   -- no row → 409 PREDICTION_EXISTS
COMMIT;
```

**As built:** these statements are the body of `place_prediction()` (migration 006), so all of it is one round trip. In a `VOLATILE` PL/pgSQL function each statement still takes a new snapshot, which the argument below needs.

**Why it's correct:** the ball transaction does `UPDATE matches` (row lock). `FOR SHARE` conflicts with that lock, so a prediction either (a) commits before the ball's transaction takes the lock (prediction legitimately preceded the ball), or (b) waits, then its next statement (READ COMMITTED → new snapshot) sees the committed first ball and returns 409. Concurrent predictions share the lock and don't block each other.

### 5.5 Score an over (idempotent)

```sql
UPDATE predictions
   SET actual_runs = $4,
       points = CASE WHEN bucket = $5 THEN 10
                     WHEN bucket = ANY($6::text[]) THEN 3
                     ELSE 0 END,
       status = 'scored', scored_at = now()
 WHERE match_id = $1 AND innings = $2 AND over_no = $3 AND status = 'open';
```
`$5` = actual bucket, `$6` = adjacent buckets (computed in `buckets.ts`). `status = 'open'` makes re-runs harmless. Overs never bowled (innings ended early) → `UPDATE … SET status='void'` for `over_no > last over`.

### 5.6 Leaderboard

```sql
SELECT u.id AS user_id, u.name,
       sum(p.points)::int                          AS points,
       count(*)::int                               AS predictions,
       count(*) FILTER (WHERE p.points = 10)::int  AS exact
  FROM predictions p JOIN users u ON u.id = p.user_id
 WHERE p.match_id = $1 AND p.status = 'scored'
 GROUP BY u.id, u.name
 ORDER BY points DESC, exact DESC, min(p.scored_at) ASC
 LIMIT $2;                                         -- 20 for REST, 10 for WS push
```
The result is cached in memory per match and invalidated after each scoring.

---

## 6. Indexing strategy

| Index | Serves | Notes |
|---|---|---|
| `balls` PK `(match_id, seq)` | Replay range scans, uniqueness | Most important index |
| `balls_innings_over_idx (match_id, innings, over_no)` | Over totals, lock check `EXISTS`, facts per innings | |
| `users.email` unique | Login lookup | |
| `predictions_one_per_over` unique | Double-prediction rule + `ON CONFLICT` | |
| `predictions_open_over_idx` partial `WHERE status='open'` | Scoring an over | Stays tiny |
| `predictions_board_idx (match_id, user_id) INCLUDE (points)` partial | Leaderboard aggregate | Index-only scans |
| `chat_match_recent_idx (match_id, id desc)` | Latest N messages | |

No other indexes: write volume is tiny and every query above is covered.

---

## 7. Data validation layers

| Layer | What |
|---|---|
| Client | Shape and length hints (UX only, never trusted) |
| API (zod) | Types, ranges, enums, trimming, unknown keys stripped (so `role` in signup is ignored) |
| Domain | Cricket rules (legal ball, bucket mapping, lock window) in pure modules |
| Database | `check`, `unique`, FKs. **The last line of defence**, so even a bug can't write an illegal ball or a second prediction. |

---

## 8. Retention, consistency and integrity operations

| Job (every 10 min, in-process, advisory-locked) | SQL | Why |
|---|---|---|
| Prune old demo balls | `DELETE FROM balls WHERE match_id='demo' AND innings < (SELECT current_innings FROM matches WHERE id='demo') - 3;` | Bounded storage (500 MB cap) and bounded `since=0` replay (~520 balls) |
| Prune chat | `DELETE FROM chat_messages WHERE created_at < now() - interval '48 hours';` | Privacy + storage |
| Prune alerts | `DELETE FROM push_subscriptions WHERE created_at < now() - interval '1 hour';` | A browser's address is kept only while its alerts are on |
| Void unplayed overs | `UPDATE predictions SET status='void' WHERE status='open' AND (match_id, innings) IN (completed innings) AND over_no > last bowled over` | Clean leaderboard |

**Replay semantics with retention [REC]:** `since` returns every *stored* ball with `seq > since` (the PDF's wording). If `since` is older than the retention floor, the client receives balls from the oldest retained seq. This is documented as a trade-off in `ARCHITECTURE.md`.

**Consistency model:** single primary Postgres, READ COMMITTED. All multi-step writes (ball+seq, prediction check+insert, over scoring) are single transactions. The in-memory score cache is rebuilt from SQL at boot, and every ball message carries the authoritative post-ball score.

---

## 9. Migrations and seed

- `api/migrations/NNN_name.sql`, applied in order by `db/migrate.ts` at boot, under `pg_advisory_lock(<migrate key>)` (safe with 2 instances), recorded in `schema_migrations`.
- Forward-only during the hackathon (no down migrations). Changes are additive.
- A migration runs while the old server still bowls. One that locks several existing tables commits after each (`commit; begin;`), as in 009. In one transaction the two block each other: 3 of 60 tries failed under load, and then the new server does not start.
- Every table needs `enable row level security` (migration 009), because Supabase can serve this schema over its own public API. `table-access.test.ts` fails for a new table without it.
- The seed runs at every boot, after the migrations (idempotent `INSERT … ON CONFLICT DO NOTHING`):

| Seed | Value |
|---|---|
| Admin user | `admin@krikbuzz.live` / password from `SEED_ADMIN_PASSWORD` env (published in README as a **test login**) |
| Fan user | `fan@krikbuzz.live` / `SEED_FAN_PASSWORD` (published in README) |
| Match `demo` | `is_demo=true`, `status='live'`, T20, fictional teams rotate per loop |
| Match `final-2026` | Scheduled T20 for admin simulate demos. A finished match cannot be started again, so once every match but the demo is finished, `final-2026-2` is added, then `final-2026-3`, up to 20 games. This happens when a match ends and at every server start |

The test logins are demo credentials and intentionally public [PDF]. They protect nothing sensitive. The admin account can only start/stop/step simulations, and stopping `demo` is refused ([07](07-security-privacy.md)).
