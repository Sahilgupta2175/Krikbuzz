import { z } from 'zod';

// Validated once at boot. Crash early with a readable message instead of failing later.
// Each feature branch adds the variables it needs (LLM keys, Redis...).
// An empty value in .env ("LLM_PRIMARY_API_KEY=") means "not set"
const optional = <T extends z.ZodType>(schema: T) => z.preprocess((v) => (v === '' ? undefined : v), schema.optional());

const EnvSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(8080),
  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent']).default('info'),
  CORS_ORIGINS: z.string().default('http://localhost:5173'),
  // How many reverse proxies sit in front of the API. 0 uses the socket address.
  // Wrong values make every user share one rate-limit bucket (too high a number lets clients spoof IPs).
  TRUST_PROXY: z.coerce.number().int().min(0).max(5).default(0),

  DATABASE_URL: z.url(),
  // auto = verify the server certificate except for localhost. no-verify = encrypted but unverified
  // (only if the host's certificate chain cannot be verified). Do not add ?sslmode= to DATABASE_URL.
  DATABASE_SSL: z.enum(['auto', 'verify', 'no-verify', 'disable']).default('auto'),
  // The certificate (PEM) that signed the database's own, for a host that Node does not know. Used with `verify`.
  DATABASE_CA: optional(z.string().includes('BEGIN CERTIFICATE')),
  // A server that is not in production changes the database at every start, so a remote one has to be asked for
  ALLOW_REMOTE_DB: z.enum(['yes', 'no']).default('no'),

  // At least 32 random bytes: `openssl rand -base64 48`
  JWT_SECRET: z.string().min(32, 'JWT_SECRET must be at least 32 characters'),
  BCRYPT_COST: z.coerce.number().int().min(4).max(15).default(12),
  // Sign in with MyAuth. Off without a client ID. The first three come from its developer console, the base URL is the public
  // address of this API, and the secret (32 random characters of its own) seals the sign-in while the person is away.
  MYAUTH_ISSUER: z.preprocess((v) => v || undefined, z.url().default('https://myauth-sg.vercel.app')),
  MYAUTH_CLIENT_ID: optional(z.string()),
  MYAUTH_CLIENT_SECRET: optional(z.string()),
  MYAUTH_BASE_URL: optional(z.url()),
  MYAUTH_SECRET: optional(z.string().min(32, 'MYAUTH_SECRET must be at least 32 characters')),
  SEED_ADMIN_PASSWORD: z.string().min(8),
  SEED_FAN_PASSWORD: z.string().min(8),

  // OpenAI-compatible LLM endpoints (Groq primary, Gemini fallback). All optional: without them chat moderation
  // uses the word list alone and the AI features answer from templates. Keys never leave the server.
  LLM_PRIMARY_BASE_URL: optional(z.url()),
  LLM_PRIMARY_API_KEY: optional(z.string().min(8)),
  LLM_PRIMARY_MODEL: optional(z.string().min(1)),
  LLM_FALLBACK_BASE_URL: optional(z.url()),
  LLM_FALLBACK_API_KEY: optional(z.string().min(8)),
  LLM_FALLBACK_MODEL: optional(z.string().min(1)),
  // Free-tier budget. Commentary gets what is left after moderation and Ask are served.
  LLM_MAX_RPM: z.coerce.number().int().min(1).default(25),
  LLM_RESERVE_RPM: z.coerce.number().int().min(0).default(8),
  LLM_COMMENTARY_PER_MIN: z.coerce.number().int().min(0).default(10),
  LLM_MAX_PER_DAY: z.coerce.number().int().min(1).default(8000),
  // Per-ball commentary (LLM when budget allows, template otherwise). Off = no commentary at all.
  COMMENTARY: z.enum(['on', 'off']).default('on'),

  // The brief needs at least one ball every 3 seconds, so the ceiling is a hard 3000 ms
  SIM_BALL_MIN_MS: z.coerce.number().int().min(100).default(2000),
  SIM_BALL_MAX_MS: z.coerce.number().int().max(3000).default(2800),
}).refine((e) => e.SIM_BALL_MIN_MS <= e.SIM_BALL_MAX_MS, {
  path: ['SIM_BALL_MIN_MS'],
  message: 'SIM_BALL_MIN_MS must not exceed SIM_BALL_MAX_MS',
}).superRefine((e, ctx) => {
  for (const key of ['MYAUTH_CLIENT_SECRET', 'MYAUTH_BASE_URL', 'MYAUTH_SECRET'] as const) {
    if (e.MYAUTH_CLIENT_ID && !e[key]) ctx.addIssue({ code: 'custom', path: [key], message: 'is needed with MYAUTH_CLIENT_ID' });
  }
  if (e.NODE_ENV !== 'production') return;
  // The values of .env.example are long enough to pass the checks above, and everybody can read them
  for (const key of ['JWT_SECRET', 'SEED_ADMIN_PASSWORD', 'SEED_FAN_PASSWORD'] as const) {
    if (/^(replace-with|change-me)/.test(e[key])) ctx.addIssue({ code: 'custom', path: [key], message: 'still has the value of .env.example' });
  }
  if (e.BCRYPT_COST < 10) ctx.addIssue({ code: 'custom', path: ['BCRYPT_COST'], message: 'must be at least 10 in production' });
});

export type Env = z.infer<typeof EnvSchema>;

export function loadEnv(source: NodeJS.ProcessEnv = process.env): Env {
  const parsed = EnvSchema.safeParse(source);
  if (!parsed.success) {
    const problems = parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ');
    throw new Error(`Invalid environment: ${problems}`);
  }
  return parsed.data;
}

const LOCAL = ['localhost', '127.0.0.1', '[::1]'];
export const isLocalDatabase = (url: string) => LOCAL.includes(new URL(url).hostname);

/** Starting migrates the schema and resets the demo logins. `onRender`: a real server, also if its NODE_ENV was forgotten. */
export function assertOwnDatabase(e: Env, onRender: boolean): void {
  if (e.NODE_ENV === 'production' || onRender || e.ALLOW_REMOTE_DB === 'yes' || isLocalDatabase(e.DATABASE_URL)) return;
  throw new Error('DATABASE_URL is a remote database, and starting this server would change it. Use the local one (docker compose up -d), or set ALLOW_REMOTE_DB=yes if you mean it.');
}

export const env = loadEnv();
