import type { Pool, PoolClient } from 'pg';
import { type Bucket } from './buckets.js';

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

/** A prediction that arrives as JSON, which has no dates */
type StoredPrediction = Omit<PredictionRow, 'created_at'> & { created_at: string };
const fromJson = (p: StoredPrediction) => toPublicPrediction({ ...p, created_at: new Date(p.created_at) });

const COLUMNS = 'id, match_id, innings, over_no, bucket, actual_runs, points, status, created_at';

export type Placed =
  | { outcome: 'placed'; prediction: PublicPrediction }
  | { outcome: 'bad_over'; last_over: number }
  | { outcome: 'exists' | 'locked' | 'bad_innings' | 'match_completed' | 'match_not_found' };

/** Checks and stores a prediction in one round trip (migration 006). The unique constraint decides 'exists'. */
export async function placePrediction(
  db: Db,
  p: { userId: string; matchId: string; innings: number; over: number; bucket: Bucket },
): Promise<Placed> {
  const { rows } = await db.query<{ r: Exclude<Placed, { outcome: 'placed' }> | { outcome: 'placed'; prediction: StoredPrediction } }>(
    'select place_prediction($1, $2, $3, $4, $5) as r',
    [p.userId, p.matchId, p.innings, p.over, p.bucket],
  );
  const { r } = rows[0] as (typeof rows)[0];
  if (r.outcome !== 'placed') return r;
  return { outcome: 'placed', prediction: fromJson(r.prediction) };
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

/** The fan's last 50 predictions and all their points, in one round trip. null if there is no such match. */
export async function listMine(db: Db, matchId: string, userId: string): Promise<{ predictions: PublicPrediction[]; total_points: number } | null> {
  const { rows } = await db.query<{ predictions: StoredPrediction[]; total_points: number }>(
    `select (select coalesce(json_agg(p order by p.created_at desc, p.id desc), '[]')
               from (select ${COLUMNS} from predictions where match_id = m.id and user_id = $2 order by created_at desc, id desc limit 50) p) as predictions,
            (select coalesce(sum(points), 0)::int from predictions where match_id = m.id and user_id = $2 and status = 'scored') as total_points
       from matches m where m.id = $1`,
    [matchId, userId],
  );
  return rows[0] ? { predictions: rows[0].predictions.map(fromJson), total_points: rows[0].total_points } : null;
}
