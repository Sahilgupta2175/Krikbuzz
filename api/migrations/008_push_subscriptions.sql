-- 008_push_subscriptions: fans who asked to be told about wickets, also with the page closed (B1).
-- One row per browser: asking again, for this match or another, replaces it. A row counts for one hour (push.repo.ts).
create table push_subscriptions (
  endpoint   text primary key,
  user_id    uuid not null references users(id) on delete cascade,
  match_id   text not null references matches(id) on delete cascade,
  keys       jsonb not null,
  created_at timestamptz not null default now()
);
-- Supabase can also serve the tables of this schema over its own public API. Without a policy nobody reads this one there.
-- The server is the owner of the table, so it is not affected.
alter table push_subscriptions enable row level security;
