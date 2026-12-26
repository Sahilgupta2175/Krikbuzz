// A crowd signing up must not hold up the match: hashing a password takes about a quarter of a second of computing
import { afterAll, describe, expect, it, vi } from 'vitest';

// Close to production's cost of 12. The other tests use 4, where nobody would notice a blocked process.
vi.mock('../../src/config/env.js', async (original) => {
  const real = await original<typeof import('../../src/config/env.js')>();
  return { ...real, env: { ...real.env, BCRYPT_COST: 11 } };
});
const { pool } = await import('../../src/db/pool.js');
const { login, signup } = await import('../../src/modules/auth/auth.service.js');

const mail = (i: number | string) => `burst-${i}-${process.pid}-${Date.now()}@test.local`;
afterAll(async () => {
  await pool.query("delete from users where email like 'burst-%@test.local'");
  await pool.end();
});

/** The longest time the process could do nothing else while `work` ran */
async function longestPause(work: () => Promise<unknown>): Promise<number> {
  let last = performance.now();
  let longest = 0;
  const look = () => {
    const now = performance.now();
    longest = Math.max(longest, now - last);
    last = now;
  };
  const timer = setInterval(look, 5);
  await work();
  look();
  clearInterval(timer);
  return longest;
}

describe('many signups at once (KB-18)', () => {
  it('leaves the process free to send balls meanwhile', async () => {
    const pause = await longestPause(() => Promise.all(Array.from({ length: 12 }, (_, i) => signup({ email: mail(i), password: 'a-long-password-1', name: 'Fan' }))));
    expect(pause).toBeLessThan(250);
  });

  it('so do logins, also for an email nobody has', async () => {
    const pause = await longestPause(() => Promise.allSettled(Array.from({ length: 12 }, () => login({ email: mail('nobody'), password: 'a-long-password-1' }))));
    expect(pause).toBeLessThan(250);
  });

  it('accepts a password stored before the change of library', async () => {
    const email = mail('old');
    await pool.query("insert into users (email, name, password_hash) values ($1, 'Old fan', $2)", [email, '$2b$04$076ivcBPQgWvpiR1u3z.Uej5hZ40Qn0oFhViF5TEUsw2LSLWT.1YO']);
    expect((await login({ email, password: 'made-by-bcryptjs-ß' })).user.email).toBe(email);
    await expect(login({ email, password: 'made-by-bcryptjs-s' })).rejects.toThrow('Incorrect email or password');
  });
});
