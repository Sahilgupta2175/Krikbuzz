import type { Pool, PoolClient } from 'pg';
import { scoreSnapshot, type ScoreSnapshot } from './scoreboard.js';

type Db = Pool | PoolClient;

export type MatchRow = {
  id: string;
  title: string;
  team_a: string;
  team_b: string;
  format: string;
  overs_per_innings: number;
  status: 'scheduled' | 'live' | 'completed';
  is_demo: boolean;
  last_seq: string;
  current_innings: number;
  current_over: number;
  sim_state: unknown;
  created_at: Date;
};

export async function getMatchRow(db: Db, id: string): Promise<MatchRow | null> {
  const { rows } = await db.query<MatchRow>('select * from matches where id = $1', [id]);
  return rows[0] ?? null;
}

/** The match as a runner needs it: `held` means another one drives it right now (judged by the database clock) */
export async function getMatchForRunner(db: Db, id: string, owner: string): Promise<(MatchRow & { held: boolean }) | null> {
  const { rows } = await db.query<MatchRow & { held: boolean }>(
    `select *, coalesce(sim_owner <> $2 and sim_lease_until >= now(), false) as held from matches where id = $1`,
    [id, owner],
  );
  return rows[0] ?? null;
}

/**
 * Takes the match from whichever process drives it. The other one's next ball is refused by record_ball, and from then
 * on it only follows. `last_ball_ms` is how long ago the last ball was: 0 if one was stored while this waited for the
 * row, or if there is none yet.
 */
export async function takeMatch(db: Db, id: string, owner: string): Promise<(MatchRow & { last_ball_ms: number }) | null> {
  const { rows } = await db.query<MatchRow & { last_ball_ms: number }>(
    `update matches m set sim_owner = $2 where id = $1
     returning m.*, coalesce((select extract(epoch from now() - b.created_at)::float8 * 1000 from balls b where b.match_id = m.id and b.seq = m.last_seq), 0) as last_ball_ms`,
    [id, owner],
  );
  return rows[0] ?? null;
}

/** Lets the next process take over at once instead of waiting for the lease to run out */
export async function releaseMatch(db: Db, id: string, owner: string): Promise<void> {
  await db.query('update matches set sim_owner = null, sim_lease_until = null where id = $1 and sim_owner = $2', [id, owner]);
}

/** Remembers whether an admin wants this match to run, for the next time the server starts */
export async function setSimRunning(db: Db, id: string, running: boolean): Promise<void> {
  await db.query('update matches set sim_running = $2 where id = $1', [id, running]);
}

export async function matchesToResume(db: Db, limit: number): Promise<string[]> {
  const { rows } = await db.query<{ id: string }>(
    `select id from matches where sim_running and status <> 'completed' and not is_demo order by created_at limit $1`,
    [limit],
  );
  return rows.map((r) => r.id);
}

const MAX_GAMES = 20; // the admin login is public, so the matches it can play out must not fill the database

/**
 * A finished match cannot be started again. So once every match but the demo is finished, this adds one, and an admin
 * always finds a match to start. The oldest games make room for it, but never the first, which every server start adds
 * again. Numbers count on from the newest game. Two servers doing it at the same moment make the same id, so only one is added.
 */
export async function addNextMatch(db: Db): Promise<void> {
  await db.query(
    `with needed as (select 1 where not exists (select 1 from matches where not is_demo and status <> 'completed')),
          games as (select id, substring(id from '^final-2026-(\\d+)$')::int as n from matches where id ~ '^final-2026-\\d+$'),
          room as (delete from matches using needed
                    where id in (select id from games order by n desc offset $1 - 2)) -- the first game and the new one count too
     insert into matches (id, title, team_a, team_b)
     select 'final-2026-' || n, 'Krikbuzz Final 2026, game ' || n, 'Chennai Cyclones', 'Kolkata Comets'
       from needed, (select coalesce(max(n), 1) + 1 as n from games) as next
     on conflict (id) do nothing`,
    [MAX_GAMES],
  );
}

type ListRow = MatchRow & {
  batting_team: string | null;
  target: number | null;
  runs: number;
  wickets: number;
  legal_balls: number;
};

export type MatchListItem = {
  id: string;
  title: string;
  status: MatchRow['status'];
  is_demo: boolean;
  format: string;
  overs_per_innings: number;
  team_a: string;
  team_b: string;
  current_innings: number;
  last_seq: number;
  score: (ScoreSnapshot & { batting_team: string }) | null;
};

// The current innings of every match with its totals, summed from the ball rows
const LIST_SQL = `
  select m.*, i.batting_team, i.target,
         coalesce(t.runs, 0)::int as runs, coalesce(t.wickets, 0)::int as wickets, coalesce(t.legal_balls, 0)::int as legal_balls
    from matches m
    left join innings i on i.match_id = m.id and i.number = m.current_innings
    left join lateral (
      select sum(b.runs_bat + b.extras) as runs,
             count(*) filter (where b.wicket) as wickets,
             count(*) filter (where b.legal) as legal_balls
        from balls b where b.match_id = m.id and b.innings = m.current_innings
    ) t on true`;

function toItem(r: ListRow): MatchListItem {
  return {
    id: r.id,
    title: r.title,
    status: r.status,
    is_demo: r.is_demo,
    format: r.format,
    overs_per_innings: r.overs_per_innings,
    team_a: r.team_a,
    team_b: r.team_b,
    current_innings: r.current_innings,
    last_seq: Number(r.last_seq),
    score:
      r.current_innings > 0 && r.batting_team
        ? {
            batting_team: r.batting_team,
            ...scoreSnapshot(
              { runs: r.runs, wickets: r.wickets, legalBalls: r.legal_balls },
              { innings: r.current_innings, target: r.target, oversPerInnings: r.overs_per_innings },
            ),
          }
        : null,
  };
}

// Live first with the demo pinned on top, then scheduled, then completed
export async function listMatches(db: Db): Promise<MatchListItem[]> {
  const { rows } = await db.query<ListRow>(
    `${LIST_SQL} order by case m.status when 'live' then 0 when 'scheduled' then 1 else 2 end, m.is_demo desc, m.created_at desc`,
  );
  return rows.map(toItem);
}

export async function getMatchItem(db: Db, id: string): Promise<MatchListItem | null> {
  const { rows } = await db.query<ListRow>(`${LIST_SQL} where m.id = $1`, [id]);
  return rows[0] ? toItem(rows[0]) : null;
}

export type InningsItem = ScoreSnapshot & {
  number: number;
  batting_team: string;
  bowling_team: string;
  status: 'live' | 'completed';
  result: string | null;
  summary: unknown;
};

export async function listInnings(db: Db, matchId: string, oversPerInnings: number): Promise<InningsItem[]> {
  const { rows } = await db.query<{
    number: number; batting_team: string; bowling_team: string; target: number | null; status: 'live' | 'completed';
    result: string | null; summary: unknown; runs: number; wickets: number; legal_balls: number;
  }>(
    `select i.number, i.batting_team, i.bowling_team, i.target, i.status, i.result, i.summary,
            coalesce(t.runs, 0)::int as runs, coalesce(t.wickets, 0)::int as wickets, coalesce(t.legal_balls, 0)::int as legal_balls
       from innings i
       left join lateral (
         select sum(b.runs_bat + b.extras) as runs, count(*) filter (where b.wicket) as wickets, count(*) filter (where b.legal) as legal_balls
           from balls b where b.match_id = i.match_id and b.innings = i.number
       ) t on true
      where i.match_id = $1
      order by i.number`,
    [matchId],
  );
  return rows.map((r) => ({
    number: r.number,
    batting_team: r.batting_team,
    bowling_team: r.bowling_team,
    status: r.status,
    result: r.result,
    summary: r.summary,
    ...scoreSnapshot({ runs: r.runs, wickets: r.wickets, legalBalls: r.legal_balls }, { innings: r.number, target: r.target, oversPerInnings }),
  }));
}
