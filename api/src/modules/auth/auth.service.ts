import bcrypt from 'bcrypt';
import { env } from '../../config/env.js';
import { pool } from '../../db/pool.js';
import { SEED_ADMIN_EMAIL, SEED_FAN_EMAIL } from '../../db/seed.js';
import { AppError } from '../../lib/errors.js';
import { moderator } from '../chat/moderation.js';
import { SignupBody, type LoginInput, type SignupInput } from './auth.schemas.js';
import { signToken } from './token.js';
import { connectMyAuth, deleteUser, findByEmail, findById, findByMyAuth, insertFan, insertMyAuthFan, toPublicUser, type PublicUser, type UserRow } from './users.repo.js';

export type AuthResult = { token: string; user: PublicUser };

// Unknown emails, and accounts without a password, are compared against this hash so they take as long as a wrong password.
let dummyHash: Promise<string> | undefined;
const getDummyHash = () => (dummyHash ??= bcrypt.hash('krikbuzz-timing-equaliser', env.BCRYPT_COST));

const isDemo = (row: UserRow) => [SEED_ADMIN_EMAIL, SEED_FAN_EMAIL].includes(row.email);

function result(row: UserRow): AuthResult {
  return { token: signToken({ id: row.id, role: row.role, name: row.name }), user: toPublicUser(row) };
}

// Role is not an input: every signup is a fan. Admins only exist through the seed.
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
  // One message for every failure so the response never reveals which emails exist. Without a hash nothing matches, not even
  // the text behind the dummy, which anybody can read above.
  if (!row?.password_hash || !matches) throw new AppError(401, 'INVALID_CREDENTIALS', 'Incorrect email or password');
  return result(row);
}

/** The name MyAuth knows, if it passes the rules of a signup. The person cannot correct it here, so it never stops them. */
async function nameOf(name: string): Promise<string> {
  const parsed = SignupBody.shape.name.safeParse(name);
  return parsed.success && !(await moderator.moderate(parsed.data)).blocked ? parsed.data : 'Fan';
}

/** `person` comes from MyAuth, which has verified the email address. */
export async function loginWithMyAuth(person: { sub: string; email: string; name: string }, password?: string): Promise<AuthResult & { has_password: boolean }> {
  const { sub, email } = person;
  let row = (await findByMyAuth(pool, sub)) ?? (await insertMyAuthFan(pool, { sub, email, name: await nameOf(person.name) })) ?? (await findByMyAuth(pool, sub));
  if (!row) {
    // The address has an account. A signup never proved that the address was theirs, so whoever made it may be somebody else
    // who still knows the password: the two are only connected by someone who has both.
    row = await findByEmail(pool, email);
    if (!row?.password_hash || row.myauth_sub || isDemo(row)) throw new AppError(409, 'EMAIL_TAKEN', 'This email already belongs to another account');
    if (password === undefined) throw new AppError(409, 'PASSWORD_REQUIRED', 'This email already has an account. Enter its password once to connect it.');
    if (!(await bcrypt.compare(password, row.password_hash))) throw new AppError(401, 'INVALID_CREDENTIALS', 'Incorrect password');
    await connectMyAuth(pool, row.id, sub);
  }
  return { ...result(row), has_password: row.password_hash !== null };
}

const FRESH_S = 10 * 60;

/** Deletes the account. Its predictions, messages and alerts go with it (`on delete cascade`). */
export async function deleteAccount(id: string, password: string | undefined, signedInSecondsAgo: number): Promise<void> {
  const row = await findById(pool, id);
  if (!row) throw new AppError(401, 'UNAUTHENTICATED', 'Your session is no longer valid');
  // Their passwords are public (README), so anybody could take them away from everybody else
  if (isDemo(row)) throw new AppError(403, 'FORBIDDEN', 'The demo accounts are shared and cannot be deleted');
  if (row.password_hash === null) {
    // Nothing to ask for, so a copied token or an open laptop is kept out by its age
    if (signedInSecondsAgo > FRESH_S) throw new AppError(403, 'SIGN_IN_AGAIN', 'Sign in with MyAuth again, then delete the account within 10 minutes.');
  } else {
    if (password === undefined) throw new AppError(400, 'VALIDATION_ERROR', 'Some fields are invalid', [{ field: 'password', message: 'Enter your password' }]);
    if (!(await bcrypt.compare(password, row.password_hash))) throw new AppError(401, 'INVALID_CREDENTIALS', 'Incorrect password');
  }
  await deleteUser(pool, id);
}

export async function currentUser(id: string): Promise<PublicUser> {
  const row = await findById(pool, id);
  if (!row) throw new AppError(401, 'UNAUTHENTICATED', 'Your session is no longer valid');
  return toPublicUser(row);
}
