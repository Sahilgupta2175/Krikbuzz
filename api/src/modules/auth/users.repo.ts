import type { Pool, PoolClient } from 'pg';
import { AppError } from '../../lib/errors.js';
import type { Role } from './token.js';

type Db = Pool | PoolClient;

export type UserRow = {
  id: string;
  email: string;
  /** null for someone who only signs in with MyAuth */
  password_hash: string | null;
  myauth_sub: string | null;
  name: string;
  role: Role;
  created_at: Date;
};

// The only shape that ever leaves the API. password_hash is never part of it.
export type PublicUser = { id: string; email: string; name: string; role: Role; created_at: string };

export function toPublicUser(row: UserRow): PublicUser {
  return { id: row.id, email: row.email, name: row.name, role: row.role, created_at: row.created_at.toISOString() };
}

const UNIQUE_VIOLATION = '23505';

export async function insertFan(db: Db, u: { email: string; name: string; passwordHash: string }): Promise<UserRow> {
  try {
    const { rows } = await db.query<UserRow>(
      `insert into users (email, name, password_hash) values ($1, $2, $3) returning *`,
      [u.email, u.name, u.passwordHash],
    );
    return rows[0] as UserRow;
  } catch (err) {
    // The unique index is the real guard: two simultaneous signups cannot both win
    if ((err as { code?: string }).code === UNIQUE_VIOLATION) {
      throw new AppError(409, 'EMAIL_TAKEN', 'This email is already registered');
    }
    throw err;
  }
}

/** A fan who came from MyAuth. null when the email address or the MyAuth ID already has an account */
export async function insertMyAuthFan(db: Db, u: { email: string; name: string; sub: string }): Promise<UserRow | null> {
  const { rows } = await db.query<UserRow>('insert into users (email, name, myauth_sub) values ($1, $2, $3) on conflict do nothing returning *', [u.email, u.name, u.sub]);
  return rows[0] ?? null;
}

export async function findByMyAuth(db: Db, sub: string): Promise<UserRow | null> {
  const { rows } = await db.query<UserRow>('select * from users where myauth_sub = $1', [sub]);
  return rows[0] ?? null;
}

export const connectMyAuth = (db: Db, id: string, sub: string) => db.query('update users set myauth_sub = $2 where id = $1', [id, sub]);

export async function findByEmail(db: Db, email: string): Promise<UserRow | null> {
  const { rows } = await db.query<UserRow>('select * from users where email = $1', [email]);
  return rows[0] ?? null;
}

export async function findById(db: Db, id: string): Promise<UserRow | null> {
  const { rows } = await db.query<UserRow>('select * from users where id = $1', [id]);
  return rows[0] ?? null;
}

export const deleteUser = (db: Db, id: string) => db.query('delete from users where id = $1', [id]);

// Used by the boot-time seed only. The environment is the source of truth for demo accounts.
export async function upsertSeedUser(
  db: Db,
  u: { email: string; name: string; passwordHash: string; role: Role },
): Promise<void> {
  await db.query(
    `insert into users (email, name, password_hash, role) values ($1, $2, $3, $4)
     on conflict (email) do update
       set name = excluded.name, password_hash = excluded.password_hash, role = excluded.role`,
    [u.email, u.name, u.passwordHash, u.role],
  );
}
