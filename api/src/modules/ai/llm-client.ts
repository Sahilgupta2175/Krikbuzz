// A small gateway to OpenAI-compatible chat endpoints (Groq primary, Gemini fallback; docs/12 section 2).
// Called only from the server, so the keys never reach a browser. Every call has a hard timeout and
// returns null on any failure: callers always have a deterministic fallback and never wait on the LLM.
import { env } from '../../config/env.js';
import { logger } from '../../lib/logger.js';
import { LlmBudget } from './budget.js';

export type Provider = { name: string; baseUrl: string; apiKey: string; model: string };

export type CompleteOptions = {
  /** For logs only: "moderation", "commentary"... Never the prompt itself, which may hold fans' text. */
  purpose: string;
  system: string;
  user: string;
  maxTokens: number;
  temperature?: number;
  /** For the whole call, however many providers are asked */
  timeoutMs: number;
  /** Ask for a JSON object (the caller still validates what comes back) */
  json?: boolean;
};

export type LlmClient = {
  readonly configured: boolean;
  complete(o: CompleteOptions): Promise<string | null>;
};

// Every call is counted here, so commentary can see how much of the minute moderation and Ask have used
export const llmBudget = new LlmBudget({
  maxRpm: env.LLM_MAX_RPM,
  reserveRpm: env.LLM_RESERVE_RPM,
  commentaryPerMin: env.LLM_COMMENTARY_PER_MIN,
  maxPerDay: env.LLM_MAX_PER_DAY,
});

const FAILURES_TO_OPEN = 3;
const OPEN_FOR_MS = 60_000;

// gpt-6-luna thinks unless told not to. While it does, it refuses a temperature, and its thinking counts towards
// the limit, which would leave nothing of our short answers. Other providers do not all know these two fields.
// shortcut: one model by name, make it a setting when a second model needs it
const limitFields = (model: string, maxTokens: number) =>
  model === 'gpt-6-luna' ? { max_completion_tokens: maxTokens, reasoning_effort: 'none' } : { max_tokens: maxTokens };

export function createLlmClient(
  providers: Provider[],
  deps: { fetchFn?: typeof fetch; now?: () => number } = {},
): LlmClient {
  const fetchFn = deps.fetchFn ?? fetch;
  const now = deps.now ?? Date.now;
  // Circuit breaker: after 3 failures in a row a provider is skipped for a minute, so a dead one costs nothing instead of a
  // timeout on every message. Counted for each purpose, because commentary makes most of the calls and matters least:
  // its failures must not switch moderation off. A 429 is a limit of the account, so that pause is for all of them.
  const circuit = new Map<string, { failures: number; openUntil: number }>();
  const limitedUntil = new Map<string, number>();

  async function call(p: Provider, o: CompleteOptions): Promise<string | null> {
    const key = `${p.name} ${o.purpose}`;
    const state = circuit.get(key) ?? { failures: 0, openUntil: 0 };
    circuit.set(key, state);
    if (now() < Math.max(state.openUntil, limitedUntil.get(p.name) ?? 0)) return null;

    const started = now();
    llmBudget.record(o.purpose);
    let outcome = 'ok';
    try {
      const res = await fetchFn(`${p.baseUrl.replace(/\/$/, '')}/chat/completions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${p.apiKey}` },
        body: JSON.stringify({
          model: p.model,
          messages: [{ role: 'system', content: o.system }, { role: 'user', content: o.user }],
          ...limitFields(p.model, o.maxTokens),
          temperature: o.temperature ?? 0,
          ...(o.json ? { response_format: { type: 'json_object' } } : {}),
        }),
        signal: AbortSignal.timeout(o.timeoutMs),
      });
      if (!res.ok) {
        outcome = String(res.status);
        if (res.status === 429) {
          const wait = Number(res.headers.get('retry-after'));
          limitedUntil.set(p.name, now() + (Number.isFinite(wait) && wait > 0 ? wait * 1000 : OPEN_FOR_MS)); // rate limited: stop asking
        }
        throw new Error(`HTTP ${res.status}`);
      }
      const body = (await res.json()) as { choices?: { message?: { content?: unknown } }[] };
      const text = body.choices?.[0]?.message?.content;
      if (typeof text !== 'string' || text.trim() === '') {
        outcome = 'empty';
        throw new Error('no content');
      }
      state.failures = 0;
      return text;
    } catch (err) {
      if (outcome === 'ok') outcome = (err as Error).name === 'TimeoutError' || (err as Error).name === 'AbortError' ? 'timeout' : 'error';
      state.failures += 1;
      if (state.failures >= FAILURES_TO_OPEN) state.openUntil = Math.max(state.openUntil, now() + OPEN_FOR_MS);
      return null;
    } finally {
      logger.info({ purpose: o.purpose, provider: p.name, model: p.model, ms: now() - started, outcome }, 'llm');
    }
  }

  return {
    configured: providers.length > 0,
    async complete(o) {
      const end = now() + o.timeoutMs;
      for (const [i, p] of providers.entries()) {
        const left = end - now();
        if (left <= 0) break;
        // The limit is for the whole call, so one provider may not use up the time of the next
        const text = await call(p, { ...o, timeoutMs: Math.ceil(i < providers.length - 1 ? left * 0.6 : left) });
        if (text !== null) return text;
      }
      return null;
    },
  };
}

export function providersFromEnv(): Provider[] {
  const out: Provider[] = [];
  if (env.LLM_PRIMARY_BASE_URL && env.LLM_PRIMARY_API_KEY && env.LLM_PRIMARY_MODEL) {
    out.push({ name: 'primary', baseUrl: env.LLM_PRIMARY_BASE_URL, apiKey: env.LLM_PRIMARY_API_KEY, model: env.LLM_PRIMARY_MODEL });
  }
  if (env.LLM_FALLBACK_BASE_URL && env.LLM_FALLBACK_API_KEY && env.LLM_FALLBACK_MODEL) {
    out.push({ name: 'fallback', baseUrl: env.LLM_FALLBACK_BASE_URL, apiKey: env.LLM_FALLBACK_API_KEY, model: env.LLM_FALLBACK_MODEL });
  }
  return out;
}

export const llm: LlmClient = createLlmClient(providersFromEnv());
