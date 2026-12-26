import bcrypt from 'bcrypt';
import { env } from '../../config/env.js';
import { pool } from '../../db/pool.js';
import { SEED_ADMIN_EMAIL, SEED_FAN_EMAIL } from '../../db/seed.js';
import { AppError } from '../../lib/errors.js';
import { moderator } from '../chat/moderation.js';
import type { LoginInput, SignupInput } from './auth.schemas.js';
import { signToken } from './token.js';
import { deleteUser, findByEmail, findById, insertFan, toPublicUser, type PublicUser } from './users.repo.js';

export type AuthResult = { token: string; user: PublicUser };

// Unknown emails are compared against this hash so "no such user" takes as long as "wrong password".
let dummyHash: Promise<string> | undefined;
const getDummyHash = () => (dummyHash ??= bcrypt.hash('krikbuzz-timing-equaliser', env.BCRYPT_COST));

function result(row: Parameters<typeof toPublicUser>[0]): AuthResult {
  return { token: signToken({ id: row.id, role: row.role, name: row.name }), user: toPublicUser(row) };
}

// Role is not an input: every signup is a fan. Admins only exist through the seed (docs/07 section 2.2).
export async function signup(input: SignupInput): Promise<AuthResult> {
  if ((await moderator.moderate(input.name)).blocked) {
    throw new AppError(400, 'VALIDATION_ERROR', 'Some fields are invalid', [{ field: 'name', message: 'Choose another name' }]);
  }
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

/** Deletes the account. Its predictions, messages and alerts go with it (`on delete cascade`). */
export async function deleteAccount(id: string, password: string): Promise<void> {
  const row = await findById(pool, id);
  if (!row) throw new AppError(401, 'UNAUTHENTICATED', 'Your session is no longer valid');
  // Their passwords are public (README), so anybody could take them away from everybody else
  if ([SEED_ADMIN_EMAIL, SEED_FAN_EMAIL].includes(row.email)) throw new AppError(403, 'FORBIDDEN', 'The demo accounts are shared and cannot be deleted');
  if (!(await bcrypt.compare(password, row.password_hash))) throw new AppError(401, 'INVALID_CREDENTIALS', 'Incorrect password');
  await deleteUser(pool, id);
}

export async function currentUser(id: string): Promise<PublicUser> {
  const row = await findById(pool, id);
  if (!row) throw new AppError(401, 'UNAUTHENTICATED', 'Your session is no longer valid');
  return toPublicUser(row);
}
