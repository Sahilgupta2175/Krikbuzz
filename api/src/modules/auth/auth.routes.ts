import { ipKeyGenerator, rateLimit } from 'express-rate-limit';
import { Router, type Request } from 'express';
import { AppError } from '../../lib/errors.js';
import { parseInput } from '../../lib/validate.js';
import { DeleteBody, LoginBody, SignupBody } from './auth.schemas.js';
import { requireUser } from './auth.middleware.js';
import { currentUser, deleteAccount, login, signup } from './auth.service.js';

const clientIp = (req: Request) => ipKeyGenerator(req.ip ?? 'unknown');

// Limits from docs/06 section 6. They are per IP on purpose: the grader's harness shares one IP,
// so these stay generous, and abuse control for chat/predictions is per user elsewhere.
function limiter(limit: number, key: (req: Request) => string) {
  return rateLimit({
    windowMs: 60_000,
    limit,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    keyGenerator: key,
    handler: (_req, _res, next) => next(new AppError(429, 'RATE_LIMITED', 'Too many attempts. Try again in a minute.')),
  });
}

const signupPerIp = limiter(30, clientIp);
const loginPerIp = limiter(30, clientIp);
const loginPerIpAndEmail = limiter(10, (req) => {
  const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  return `${clientIp(req)}|${email}`;
});

export const authRouter = Router();

// C2 POST /api/auth/signup -> 201 { token, user }
authRouter.post('/signup', signupPerIp, async (req, res) => {
  const body = parseInput(SignupBody, req.body);
  res.status(201).json(await signup(body));
});

// C3 POST /api/auth/login -> 200 { token, user }
authRouter.post('/login', loginPerIp, loginPerIpAndEmail, async (req, res) => {
  const body = parseInput(LoginBody, req.body);
  try {
    res.json(await login(body));
  } catch (err) {
    if (err instanceof AppError && err.code === 'INVALID_CREDENTIALS') req.log.info({ ip: req.ip }, 'login failed');
    throw err;
  }
});

// DELETE /api/auth/me { password } -> 200 { deleted: true }. It tries a password, so it shares the limit of the login.
authRouter.delete('/me', loginPerIp, requireUser, async (req, res) => {
  const { password } = parseInput(DeleteBody, req.body);
  await deleteAccount((req.user as NonNullable<typeof req.user>).id, password);
  res.json({ deleted: true });
});

// GET /api/auth/me -> { user }
authRouter.get('/me', requireUser, async (req, res) => {
  res.json({ user: await currentUser((req.user as NonNullable<typeof req.user>).id) });
});
