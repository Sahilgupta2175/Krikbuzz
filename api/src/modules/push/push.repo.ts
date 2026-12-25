import type { Pool, PoolClient } from 'pg';

type Db = Pool | PoolClient;

/** What a browser hands out when it subscribes. Whoever knows it can ring that browser, so it never goes into a log. */
export type Subscription = { endpoint: string; keys: { p256dh: string; auth: string } };

// The demo match never ends and loses a wicket about every minute, so the alerts have to end by themselves
const HOURS = 1;
// shortcut: only the 100 newest fans of a match are told, enough for this event. For more, send from a queue in its own process.
const MAX_FANS = 100;

/** Returns until when the alerts are on */
export async function saveSubscription(db: Db, userId: string, matchId: string, sub: Subscription): Promise<Date> {
  const { rows } = await db.query<{ until: Date }>(
    `insert into push_subscriptions (endpoint, user_id, match_id, keys) values ($1, $2, $3, $4)
     on conflict (endpoint) do update
       set user_id = excluded.user_id, match_id = excluded.match_id, keys = excluded.keys, created_at = now()
     returning created_at + make_interval(hours => $5) as until`,
    [sub.endpoint, userId, matchId, sub.keys, HOURS],
  );
  return (rows[0] as { until: Date }).until;
}

export async function subscriptionsOf(db: Db, matchId: string): Promise<Subscription[]> {
  const { rows } = await db.query<Subscription>(
    `select endpoint, keys from push_subscriptions
      where match_id = $1 and created_at > now() - make_interval(hours => $2) order by created_at desc limit $3`,
    [matchId, HOURS, MAX_FANS],
  );
  return rows;
}

export const deleteSubscription = (db: Db, endpoint: string) => db.query('delete from push_subscriptions where endpoint = $1', [endpoint]);

export async function prunePush(db: Db): Promise<number> {
  const { rowCount } = await db.query('delete from push_subscriptions where created_at < now() - make_interval(hours => $1)', [HOURS]);
  return rowCount ?? 0;
}
