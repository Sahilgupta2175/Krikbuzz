import { createHash, randomUUID } from 'node:crypto';
import jwt from 'jsonwebtoken';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app.js';
import { env } from '../../src/config/env.js';
import { pool } from '../../src/db/pool.js';
import { SEED_ADMIN_EMAIL, seed } from '../../src/db/seed.js';
import { startFakeMyAuth } from '../helpers/fake-myauth.js';

const app = createApp();
const PASSWORD = 'correct-horse-battery';
const PAGE = 'http://localhost:5173/auth/myauth';
const uniqueEmail = () => `ma+${randomUUID()}@test.krikbuzz.live`;
const sha256 = (s: string) => createHash('sha256').update(s).digest('hex');
let myauth: Awaited<ReturnType<typeof startFakeMyAuth>>;

beforeAll(async () => {
  await seed(pool, { adminPassword: env.SEED_ADMIN_PASSWORD, fanPassword: env.SEED_FAN_PASSWORD, cost: env.BCRYPT_COST });
  myauth = await startFakeMyAuth(9911, env.MYAUTH_CLIENT_SECRET as string);
});
beforeEach(() => {
  myauth.person = { sub: randomUUID(), email: uniqueEmail(), email_verified: true, name: 'Riya Sharma', given_name: 'Riya' };
});
afterAll(async () => {
  await myauth.close();
  await pool.query(`delete from users where email like 'ma+%@test.krikbuzz.live'`);
  await pool.end();
});

/** What the browser does up to the moment MyAuth sends it back: the callback's address and the cookie to bring */
async function visitMyAuth(verifier: string) {
  const start = await request(app).get('/api/auth/myauth/start').query({ challenge: sha256(verifier) });
  expect(start.status).toBe(302);
  const back = (await fetch(start.headers.location as string, { redirect: 'manual' })).headers.get('location') as string;
  return { start, back: new URL(back), cookie: (start.headers['set-cookie'] as unknown as string[])[0] as string };
}
const comeBack = (back: URL, cookie = '') => request(app).get(back.pathname + back.search).set('Cookie', cookie.split(';')[0] as string);
const session = (body: object) => request(app).post('/api/auth/myauth/session').send(body);

/** The whole way. Returns the code the page gets and the answer to the first try at a session */
async function signIn() {
  const verifier = randomUUID();
  const { back, cookie } = await visitMyAuth(verifier);
  const page = await comeBack(back, cookie);
  const code = new URLSearchParams(new URL(page.headers.location as string).hash.slice(1)).get('code') as string;
  return { code, verifier, page, res: await session({ code, verifier }) };
}

describe('Sign in with MyAuth', () => {
  it('sends the browser to MyAuth with PKCE, state and nonce, and keeps them in a cookie only the callback gets', async () => {
    const { start, cookie } = await visitMyAuth(randomUUID());
    const url = new URL(start.headers.location as string);
    expect(url.origin + url.pathname).toBe('http://localhost:9911/authorize');
    expect(Object.fromEntries(url.searchParams)).toMatchObject({
      client_id: 'app_test', response_type: 'code', scope: 'openid profile email', code_challenge_method: 'S256',
      redirect_uri: 'http://localhost:8080/api/auth/myauth/callback', state: expect.any(String), nonce: expect.any(String),
    });
    expect(cookie).toMatch(/^myauth_login=/);
    for (const flag of [/HttpOnly/, /SameSite=Lax/, /Path=\/api\/auth\/myauth\/callback/]) expect(cookie).toMatch(flag);
  });

  it('makes a fan with the first name only, and gives the same session as a login', async () => {
    const { page, res } = await signIn();
    expect(page.headers.location).toMatch(new RegExp(`^${PAGE}#code=`));
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ user: { email: myauth.person.email, name: 'Riya', role: 'fan' }, has_password: false });
    const me = await request(app).get('/api/auth/me').set('Authorization', `Bearer ${res.body.token}`);
    expect(me.body.user).toEqual(res.body.user);
  });

  it('finds the person again by their MyAuth ID, also with a new email address', async () => {
    const first = (await signIn()).res.body.user;
    myauth.person = { ...myauth.person, email: uniqueEmail() };
    expect((await signIn()).res.body.user).toEqual(first);
  });

  it('two answers to one sign-in make one account', async () => {
    const verifier = randomUUID();
    const { back, cookie } = await visitMyAuth(verifier);
    const code = new URL((await comeBack(back, cookie)).headers.location as string).hash.slice('#code='.length);
    const both = await Promise.all([session({ code, verifier }), session({ code, verifier })]);
    expect(both.map((r) => r.status)).toEqual([200, 200]);
    expect(both[0]?.body.user.id).toBe(both[1]?.body.user.id);
  });

  it.each([
    ['reserved', { name: 'Admin', given_name: 'Admin' }],
    ['abusive', { name: 'fucking idiot', given_name: 'fucking idiot' }],
    ['missing', { name: undefined, given_name: undefined }],
    ['too long', { name: 'x'.repeat(41), given_name: undefined }],
  ])('a name that is %s becomes "Fan"', async (_what, names) => {
    myauth.person = { ...myauth.person, ...names };
    expect((await signIn()).res.body.user.name).toBe('Fan');
  });

  it('gives nothing to an email address that MyAuth did not verify', async () => {
    myauth.person.email_verified = false;
    const { back, cookie } = await visitMyAuth(randomUUID());
    expect((await comeBack(back, cookie)).headers.location).toBe(`${PAGE}?error=failed`);
  });
});

describe('a sign-in that does not finish goes back to the page with a reason', () => {
  it('the person said no', async () => {
    myauth.refuse = 'access_denied';
    const { back, cookie } = await visitMyAuth(randomUUID());
    expect((await comeBack(back, cookie)).headers.location).toBe(`${PAGE}?error=access_denied`);
  });
  it('it was started in another browser', async () => {
    const { back } = await visitMyAuth(randomUUID());
    expect((await comeBack(back)).headers.location).toBe(`${PAGE}?error=login_expired`);
  });
  it('MyAuth refuses the code, and the page is told nothing about why', async () => {
    const { back, cookie } = await visitMyAuth(randomUUID());
    back.searchParams.set('code', 'made-up');
    expect((await comeBack(back, cookie)).headers.location).toBe(`${PAGE}?error=failed`);
  });
  it('the start without a challenge', async () => {
    expect((await request(app).get('/api/auth/myauth/start')).headers.location).toBe(`${PAGE}?error=failed`);
  });
});

describe('the code in the address is worth nothing alone', () => {
  it('needs the secret of the browser that started', async () => {
    const { code } = await signIn();
    const res = await session({ code, verifier: randomUUID() });
    expect([res.status, res.body.error.code]).toEqual([400, 'SIGN_IN_EXPIRED']);
  });
  it('cannot be changed or made up, and the cookie is not one', async () => {
    const { code, verifier } = await signIn();
    const { cookie } = await visitMyAuth(verifier);
    for (const wrong of [`${code.slice(0, -4)}AAAA`, 'nonsense', cookie.split(';')[0]?.slice('myauth_login='.length)]) {
      expect((await session({ code: wrong, verifier })).body.error.code).toBe('SIGN_IN_EXPIRED');
    }
  });
});

describe('an email that already has a password account', () => {
  const signup = (email: string) => request(app).post('/api/auth/signup').send({ email, password: PASSWORD, name: 'Priya' });

  it('is not handed over: anybody could have signed up with that address', async () => {
    await signup(myauth.person.email as string);
    const { res } = await signIn();
    expect([res.status, res.body.error.code]).toEqual([409, 'PASSWORD_REQUIRED']);
    expect(res.body.token).toBeUndefined();
  });
  it('is connected with its password, once. Then both ways lead to it', async () => {
    const email = myauth.person.email as string;
    const { user } = (await signup(email)).body;
    const { code, verifier } = await signIn();
    const wrong = await session({ code, verifier, password: 'not-the-password' });
    expect([wrong.status, wrong.body.error.code]).toEqual([401, 'INVALID_CREDENTIALS']);
    expect((await signIn()).res.status).toBe(409); // the wrong one connected nothing

    expect((await session({ code, verifier, password: PASSWORD })).body).toMatchObject({ user, has_password: true });
    expect((await signIn()).res.body.user).toEqual(user);
    expect((await request(app).post('/api/auth/login').send({ email, password: PASSWORD })).status).toBe(200);
  });
  it('never connects the demo accounts, whose passwords are public', async () => {
    myauth.person.email = SEED_ADMIN_EMAIL;
    const { code, verifier, res } = await signIn();
    expect([res.status, res.body.error.code]).toEqual([409, 'EMAIL_TAKEN']);
    expect((await session({ code, verifier, password: env.SEED_ADMIN_PASSWORD })).status).toBe(409);
  });
  it('is not given to a second MyAuth account', async () => {
    await signIn();
    myauth.person = { ...myauth.person, sub: randomUUID() };
    expect((await signIn()).res.body.error.code).toBe('EMAIL_TAKEN');
  });
});

describe('an account without a password', () => {
  it('cannot be logged into with one, not even the one that unknown emails are compared with', async () => {
    await signIn();
    for (const password of ['krikbuzz-timing-equaliser', 'null', PASSWORD]) {
      const res = await request(app).post('/api/auth/login').send({ email: myauth.person.email, password });
      expect([res.status, res.body.error.code]).toEqual([401, 'INVALID_CREDENTIALS']);
    }
  });
  it('is deleted after a fresh sign-in, not with an old token', async () => {
    const { user, token } = (await signIn()).res.body;
    const remove = (t: string) => request(app).delete('/api/auth/me').set('Authorization', `Bearer ${t}`).send({});
    const old = jwt.sign({ role: 'fan', name: 'Riya', iat: Math.floor(Date.now() / 1000) - 11 * 60 }, env.JWT_SECRET, { subject: user.id, expiresIn: '24h' });
    const refused = await remove(old);
    expect([refused.status, refused.body.error.code]).toEqual([403, 'SIGN_IN_AGAIN']);
    expect((await remove(token)).body).toEqual({ deleted: true });
  });
  it('and one with a password still needs it, however fresh the login', async () => {
    const { token } = (await request(app).post('/api/auth/signup').send({ email: uniqueEmail(), password: PASSWORD, name: 'Priya' })).body;
    expect((await request(app).delete('/api/auth/me').set('Authorization', `Bearer ${token}`).send({})).status).toBe(400);
  });
});
