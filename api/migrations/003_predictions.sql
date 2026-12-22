-- 003_predictions: one runs-bucket guess per fan per over (docs/05 section 2, M4).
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
  -- "one per fan per over" is enforced here, by the database, not only in application code
  constraint predictions_one_per_over unique (user_id, match_id, innings, over_no),
  -- points exist exactly when an over has been scored (a void prediction has none)
  check ((status = 'scored') = (points is not null))
);
create index predictions_open_over_idx on predictions (match_id, innings, over_no) where status = 'open';
create index predictions_board_idx on predictions (match_id, user_id) include (points) where status = 'scored';
