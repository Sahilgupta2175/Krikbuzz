-- 004_chat: accepted fan chat messages (docs/05 section 2, M5).
-- Only messages that passed rate limiting and moderation are stored; blocked text is never persisted.
create table chat_messages (
  id         bigint generated always as identity primary key,
  match_id   text not null references matches(id) on delete cascade,
  user_id    uuid not null references users(id) on delete cascade,
  text       text not null check (char_length(text) between 1 and 280),
  moderation text not null check (moderation in ('llm', 'wordlist', 'cache')),
  created_at timestamptz not null default now()
);
create index chat_match_recent_idx on chat_messages (match_id, id desc);
