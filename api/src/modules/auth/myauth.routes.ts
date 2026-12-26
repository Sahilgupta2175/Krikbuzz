import { createHash } from 'node:crypto';
import { Router, type ErrorRequestHandler } from 'express';
import { LOGIN_SECONDS, MyAuth, MyAuthError, type LoginState } from 'myauth-node';
import { z } from 'zod';
import { env } from '../../config/env.js';
import { AppError } from '../../lib/errors.js';
import { parseInput } from '../../lib/validate.js';
import { LoginBody, SignupBody } from './auth.schemas.js';
import { loginWithMyAuth } from './auth.service.js';

// Sign in with MyAuth (https://myauth-sg.vercel.app/docs/sdk-reference). The page and this API are different sites and the
// session is our own token, so the SDK's cookie session does not fit. Instead:
//   page -> /start -> MyAuth -> /callback -> page with a sealed code in its address -> /session -> { token, user }
// The code works only together with the `verifier` that the page kept, so one that leaks or is planted is worth nothing.
const CALLBACK = '/api/auth/myauth/callback';
const COOKIE = 'myauth_login';

/** null: not set up on this server */
export const myauth = env.MYAUTH_CLIENT_ID
  ? new MyAuth({
      issuer: env.MYAUTH_ISSUER,
      clientId: env.MYAUTH_CLIENT_ID,
      clientSecret: env.MYAUTH_CLIENT_SECRET,
      baseUrl: env.MYAUTH_BASE_URL,
      secret: env.MYAUTH_SECRET,
      callbackPath: CALLBACK,
    })
  : null;

const challenge = z.string().regex(/^[0-9a-f]{64}$/); // SHA-256 of the verifier
const StartQuery = z.object({ challenge });
const Person = z.object({
  sub: z.string().min(1).max(255),
  email: SignupBody.shape.email,
  email_verified: z.literal(true),
  given_name: z.string().optional(),
  name: z.string().optional(),
});
const Code = z.object({ sub: z.string(), email: z.string(), name: z.string(), challenge });
const SessionBody = z.object({ code: z.string().max(4000), verifier: z.string().max(100), password: LoginBody.shape.password.optional() });

const PAGE = `${(env.CORS_ORIGINS.split(',')[0] as string).trim()}/auth/myauth`;

export function myAuthRoutes(client: MyAuth): Router {
  const router = Router();
  const cookie = { httpOnly: true, sameSite: 'lax', secure: client.secureCookies, path: CALLBACK } as const;

  // GET /api/auth/myauth/start?challenge= -> MyAuth's sign-in page
  router.get('/start', async (req, res) => {
    const query = parseInput(StartQuery, req.query);
    const { url, state } = await client.startLogin();
    res.cookie(COOKIE, await client.seal({ ...state, ...query }, LOGIN_SECONDS), { ...cookie, maxAge: LOGIN_SECONDS * 1000 });
    res.redirect(url);
  });

  // GET /api/auth/myauth/callback -> back to the page
  router.get('/callback', async (req, res) => {
    const sealed = /(?:^|;\s*)myauth_login=([^;]+)/.exec(req.headers.cookie ?? '')?.[1];
    const login = await client.unseal<LoginState & { challenge: string }>(sealed);
    res.clearCookie(COOKIE, cookie); // each sign-in can be finished once
    const { user } = await client.finishLogin(new URL(req.originalUrl, client.baseUrl), login);
    const person = Person.parse(user);
    // The first name alone: everybody who follows a match reads it. Long enough for the person to type a password (below)
    const code = { sub: person.sub, email: person.email, name: (person.given_name ?? person.name ?? '').slice(0, 100), challenge: login?.challenge };
    res.redirect(`${PAGE}#code=${await client.seal(code, LOGIN_SECONDS)}`);
  });

  // Both are opened by the browser itself, so a failure is told on a page and not in JSON
  router.use(((err, req, res, _next) => {
    const known = err instanceof MyAuthError && (err.code === 'access_denied' || err.code === 'login_expired');
    if (!known) req.log.error({ err }, 'sign-in with MyAuth failed');
    res.redirect(`${PAGE}?error=${known ? err.code : 'failed'}`);
  }) satisfies ErrorRequestHandler);

  // POST /api/auth/myauth/session { code, verifier, password? } -> { token, user, has_password }
  router.post('/session', async (req, res) => {
    const body = parseInput(SessionBody, req.body);
    const code = Code.safeParse(await client.unseal(body.code));
    if (!code.success || createHash('sha256').update(body.verifier).digest('hex') !== code.data.challenge) {
      throw new AppError(400, 'SIGN_IN_EXPIRED', 'This sign-in is too old. Start again.');
    }
    res.json(await loginWithMyAuth(code.data, body.password));
  });
  return router;
}
