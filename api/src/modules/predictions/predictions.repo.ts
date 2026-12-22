import type { Pool, PoolClient } from 'pg';
import { adjacentBuckets, bucketFor, type Bucket } from './buckets.js';

type Db = Pool | PoolClient;

export type PredictionRow = {
  id: string;
  match_id: string;
  innings: number;
  over_no: number;
  bucket: Bucket;
  actual_runs: number | null;
  points: number | null;
  status: 'open' | 'scored' | 'void';
  created_at: Date;
};

export type PublicPrediction = {
  id: number;
  match_id: string;
  innings: number;
  over: number;
  bucket: Bucket;
  actual_runs: number | null;
  points: number | null;
  status: PredictionRow['status'];
  created_at: string;
};

export const toPublicPrediction = (r: PredictionRow): PublicPrediction => ({
  id: Number(r.id),
  match_id: r.match_id,
  innings: r.innings,
  over: r.over_no,
  bucket: r.bucket,
  actual_runs: r.actual_runs,
  points: r.points,
  status: r.status,
  created_at: r.created_at.toISOString(),
});

const COLUMNS = 'id, match_id, innings, over_no, bucket, actual_runs, points, status, created_at';

/** null when this fan already predicted this over (the unique constraint decided, not application code) */
export async function insertPrediction(
  db: Db,
  p: { userId: string; matchId: string; innings: number; over: number; bucket: Bucket },
): Promise<PredictionRow | null> {
  const { rows } = await db.query<PredictionRow>(
    `insert into predictions (user_id, match_id, innings, over_no, bucket) values ($1, $2, $3, $4, $5)
     on conflict on constraint predictions_one_per_over do nothing
     returning ${COLUMNS}`,
    [p.userId, p.matchId, p.innings, p.over, p.bucket],
  );
  return rows[0] ?? null;
}

export async function overHasBalls(db: Db, matchId: string, innings: number, over: number): Promise<boolean> {
  const { rowCount } = await db.query('select 1 from balls where match_id = $1 and innings = $2 and over_no = $3 limit 1', [matchId, innings, over]);
  return (rowCount ?? 0) > 0;
}

export async function inningsStatus(db: Db, matchId: string, innings: number): Promise<'live' | 'completed' | null> {
  const { rows } = await db.query<{ status: 'live' | 'completed' }>('select status from innings where match_id = $1 and number = $2', [matchId, innings]);
  return rows[0]?.status ?? null;
}

export async function overRuns(db: Db, matchId: string, innings: number, over: number): Promise<number> {
  const { rows } = await db.query<{ runs: number }>(
    'select coalesce(sum(runs_bat + extras), 0)::int as runs from balls where match_id = $1 and innings = $2 and over_no = $3',
    [matchId, innings, over],
  );
  return rows[0]?.runs ?? 0;
}

/** 10 for the right bucket, 3 for an adjacent one, 0 otherwise. Re-running it changes nothing (only open rows are touched). */
export async function scoreOver(db: Db, matchId: string, innings: number, over: number, actualRuns: number): Promise<number> {
  const actual = bucketFor(actualRuns);
  const { rowCount } = await db.query(
    `update predictions
        set actual_runs = $4,
            points = case when bucket = $5 then 10 when bucket = any($6::text[]) then 3 else 0 end,
            status = 'scored', scored_at = now()
      where match_id = $1 and innings = $2 and over_no = $3 and status = 'open'`,
    [matchId, innings, over, actualRuns, actual, adjacentBuckets(actual)],
  );
  return rowCount ?? 0;
}

/** When an innings ends early, predictions for overs that will never be bowled are void */
export async function voidAfter(db: Db, matchId: string, innings: number, lastOver: number): Promise<number> {
  const { rowCount } = await db.query(
    `update predictions set status = 'void' where match_id = $1 and innings = $2 and over_no > $3 and status = 'open'`,
    [matchId, innings, lastOver],
  );
  return rowCount ?? 0;
}

export type LeaderboardRow = { rank: number; user_id: string; name: string; points: number; predictions: number; exact: number };

// Ties share a rank (dense rank on points, then exact predictions)
const BOARD = `
  with agg as (
    select u.id as user_id, u.name, sum(p.points)::int as points, count(*)::int as predictions,
           (count(*) filter (where p.points = 10))::int as exact
      from predictions p join users u on u.id = p.user_id
     where p.match_id = $1 and p.status = 'scored'
     group by u.id, u.name
  )
  select (dense_rank() over (order by points desc, exact desc))::int as rank, * from agg`;

export async function leaderboard(db: Db, matchId: string, limit: number): Promise<LeaderboardRow[]> {
  const { rows } = await db.query<LeaderboardRow>(`${BOARD} order by points desc, exact desc, name, user_id limit $2`, [matchId, limit]);
  return rows;
}

export async function rankOf(db: Db, matchId: string, userId: string): Promise<{ rank: number; points: number } | null> {
  const { rows } = await db.query<LeaderboardRow>(`select * from (${BOARD}) t where user_id = $2`, [matchId, userId]);
  return rows[0] ? { rank: rows[0].rank, points: rows[0].points } : null;
}

export async function listMine(db: Db, matchId: string, userId: string): Promise<{ rows: PredictionRow[]; totalPoints: number }> {
  const { rows } = await db.query<PredictionRow>(
    `select ${COLUMNS} from predictions where match_id = $1 and user_id = $2 order by created_at desc, id desc limit 50`,
    [matchId, userId],
  );
  const total = await db.query<{ total: number }>(
    `select coalesce(sum(points), 0)::int as total from predictions where match_id = $1 and user_id = $2 and status = 'scored'`,
    [matchId, userId],
  );
  return { rows, totalPoints: total.rows[0]?.total ?? 0 };
}
