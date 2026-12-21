-- 002_matches_balls: matches, innings and sequenced balls (docs/05 section 2).
create table matches (
  id                text primary key check (id ~ '^[a-z0-9-]{2,40}$'),
  title             text not null,
  team_a            text not null,
  team_b            text not null,
  format            text not null default 'T20',
  overs_per_innings int  not null default 20 check (overs_per_innings between 1 and 50),
  status            text not null default 'scheduled' check (status in ('scheduled', 'live', 'completed')),
  is_demo           boolean not null default false,
  -- seq allocator: bumped inside the same transaction as the ball insert, so it is gap-free
  last_seq          bigint not null default 0 check (last_seq >= 0),
  current_innings   int  not null default 0 check (current_innings >= 0),
  current_over      int  not null default 0 check (current_over >= 0),
  -- simulator cursor, saved with every ball so a restart continues exactly where it stopped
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
  summary       jsonb,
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
  dismissal         text     check (dismissal in ('bowled', 'caught', 'lbw', 'run out', 'stumped')),
  batter            text     not null,
  non_striker       text     not null,
  bowler            text     not null,
  commentary        text     check (char_length(commentary) <= 280),
  commentary_source text     check (commentary_source in ('llm', 'template')),
  created_at        timestamptz not null default now(),
  primary key (match_id, seq),
  foreign key (match_id, innings) references innings(match_id, number) on delete cascade,
  -- cricket legality: a row that breaks the rules cannot exist, whatever the application does
  check (legal = (extra_type is null or extra_type in ('bye', 'legbye'))),
  check (extra_type is not null or extras = 0),
  check (extra_type is null or extras >= 1),
  check (extra_type is distinct from 'wide' or runs_bat = 0),
  check (extra_type not in ('bye', 'legbye') or runs_bat = 0),
  check (wicket = (dismissal is not null))
);
create index balls_innings_over_idx on balls (match_id, innings, over_no);
