-- 001_users: accounts for fans and admins (docs/05 section 2).
-- gen_random_uuid() is built into PostgreSQL 13+.
create table users (
  id            uuid primary key default gen_random_uuid(),
  email         text not null unique
                check (email = lower(email) and char_length(email) between 3 and 254),
  password_hash text not null,
  name          text not null check (char_length(name) between 1 and 40),
  role          text not null default 'fan' check (role in ('fan', 'admin')),
  created_at    timestamptz not null default now()
);
