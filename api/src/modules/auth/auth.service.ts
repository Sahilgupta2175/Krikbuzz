import bcrypt from 'bcryptjs';
import { env } from '../../config/env.js';
import { pool } from '../../db/pool.js';
import { AppError } from '../../lib/errors.js';
import type { LoginInput, SignupInput } from './auth.schemas.js';
import { signToken } from './token.js';
import { findByEmail, findById, insertFan, toPublicUser, type PublicUser } from './users.repo.js';

export type AuthResult = { token: string; user: PublicUser };

// Unknown emails are compared against this hash so "no such user" takes as long as "wrong password".
let dummyHash: Promise<string> | undefined;
const getDummyHash = () => (dummyHash ??= bcrypt.hash('krikbuzz-timing-equaliser', env.BCRYPT_COST));

function result(row: Parameters<typeof toPublicUser>[0]): AuthResult {
  return { token: signToken({ id: row.id, role: row.role, name: row.name }), user: toPublicUser(row) };
}

// Role is not an input: every signup is a fan. Admins only exist through the seed (docs/07 section 2.2).
export async function signup(input: SignupInput): Promise<AuthResult> {
  const passwordHash = await bcrypt.hash(input.password, env.BCRYPT_COST);
  return result(await insertFan(pool, { email: input.email, name: input.name, passwordHash }));
}

export async function login(input: LoginInput): Promise<AuthResult> {
  const row = await findByEmail(pool, input.email);
  const matches = await bcrypt.compare(input.password, row?.password_hash ?? (await getDummyHash()));
  // One message for both failures so the response never reveals which emails exist
  if (!row || !matches) throw new AppError(401, 'INVALID_CREDENTIALS', 'Incorrect email or password');
  return result(row);
}

export async function currentUser(id: string): Promise<PublicUser> {
  const row = await findById(pool, id);
  if (!row) throw new AppError(401, 'UNAUTHENTICATED', 'Your session is no longer valid');
  return toPublicUser(row);
}
