import type { Pool, PoolClient } from 'pg';

type Db = Pool | PoolClient;

type ChatRow = { id: string; match_id: string; user_id: string; name: string; text: string; created_at: Date };

export type ChatMessage = {
  id: number;
  match_id: string;
  user: { id: string; name: string };
  text: string;
  created_at: string;
};

const toMessage = (r: ChatRow): ChatMessage => ({
  id: Number(r.id),
  match_id: r.match_id,
  user: { id: r.user_id, name: r.name },
  text: r.text,
  created_at: r.created_at.toISOString(),
});

export async function insertMessage(
  db: Db,
  m: { matchId: string; userId: string; text: string; moderation: 'llm' | 'wordlist' | 'cache' },
): Promise<ChatMessage> {
  const { rows } = await db.query<ChatRow>(
    `with ins as (
       insert into chat_messages (match_id, user_id, text, moderation) values ($1, $2, $3, $4)
       returning id, match_id, user_id, text, created_at
     )
     select ins.*, u.name from ins join users u on u.id = ins.user_id`,
    [m.matchId, m.userId, m.text, m.moderation],
  );
  return toMessage(rows[0] as ChatRow);
}

/** The latest `limit` messages, oldest first */
export async function recentMessages(db: Db, matchId: string, limit: number): Promise<ChatMessage[]> {
  const { rows } = await db.query<ChatRow>(
    `select * from (
       select c.id, c.match_id, c.user_id, c.text, c.created_at, u.name
         from chat_messages c join users u on u.id = c.user_id
        where c.match_id = $1 order by c.id desc limit $2
     ) t order by id asc`,
    [matchId, limit],
  );
  return rows.map(toMessage);
}

export async function pruneChat(db: Db, olderThanHours: number): Promise<number> {
  const { rowCount } = await db.query(`delete from chat_messages where created_at < now() - make_interval(hours => $1)`, [olderThanHours]);
  return rowCount ?? 0;
}
