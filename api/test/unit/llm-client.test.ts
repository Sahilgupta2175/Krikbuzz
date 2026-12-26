import { describe, expect, it, vi } from 'vitest';
import { createLlmClient, type CompleteOptions, type Provider } from '../../src/modules/ai/llm-client.js';

const primary: Provider = { name: 'primary', baseUrl: 'https://llm.example/v1/', apiKey: 'key-primary-1', model: 'model-a' };
const fallback: Provider = { name: 'fallback', baseUrl: 'https://other.example/v1', apiKey: 'key-fallback-1', model: 'model-b' };
const opts: CompleteOptions = { purpose: 'test', system: 'sys', user: 'hello', maxTokens: 20, timeoutMs: 500, json: true };

const ok = (content: unknown) => new Response(JSON.stringify({ choices: [{ message: { content } }] }), { status: 200 });
const status = (code: number, headers: Record<string, string> = {}) => new Response('{}', { status: code, headers });

describe('createLlmClient', () => {
  it('sends an OpenAI-style request with the key, model, limits and JSON mode, and returns the text', async () => {
    const fetchFn = vi.fn(async () => ok('{"verdict":"allow"}'));
    const c = createLlmClient([primary], { fetchFn: fetchFn as unknown as typeof fetch });
    expect(await c.complete(opts)).toBe('{"verdict":"allow"}');

    const [url, init] = fetchFn.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('https://llm.example/v1/chat/completions'); // trailing slash handled
    expect((init.headers as Record<string, string>).Authorization).toBe('Bearer key-primary-1');
    expect(JSON.parse(init.body as string)).toEqual({
      model: 'model-a', messages: [{ role: 'system', content: 'sys' }, { role: 'user', content: 'hello' }],
      max_tokens: 20, temperature: 0, response_format: { type: 'json_object' },
    });
    expect(init.signal).toBeInstanceOf(AbortSignal); // a hard timeout is always set
  });

  it('switches the thinking of gpt-6-luna off, which refuses max_tokens and, while it thinks, a temperature', async () => {
    const fetchFn = vi.fn(async () => ok('fine'));
    const c = createLlmClient([{ ...primary, model: 'gpt-6-luna' }], { fetchFn: fetchFn as unknown as typeof fetch });
    await c.complete({ ...opts, temperature: 0.4 });

    const [, init] = fetchFn.mock.calls[0] as unknown as [string, RequestInit];
    expect(JSON.parse(init.body as string)).toEqual({
      model: 'gpt-6-luna', messages: [{ role: 'system', content: 'sys' }, { role: 'user', content: 'hello' }],
      max_completion_tokens: 20, reasoning_effort: 'none', temperature: 0.4, response_format: { type: 'json_object' },
    });
  });

  it('is not configured and never calls out when there are no providers', async () => {
    const fetchFn = vi.fn();
    const c = createLlmClient([], { fetchFn: fetchFn as unknown as typeof fetch });
    expect(c.configured).toBe(false);
    expect(await c.complete(opts)).toBeNull();
    expect(fetchFn).not.toHaveBeenCalled();
  });

  it('tries the fallback when the primary fails', async () => {
    const fetchFn = vi.fn(async (url: string) => (url.startsWith('https://llm') ? status(500) : ok('from fallback')));
    const c = createLlmClient([primary, fallback], { fetchFn: fetchFn as unknown as typeof fetch });
    expect(await c.complete(opts)).toBe('from fallback');
  });

  it.each([
    ['a network error', () => Promise.reject(new TypeError('offline'))],
    ['a timeout', () => Promise.reject(Object.assign(new Error('t'), { name: 'TimeoutError' }))],
    ['an HTTP 500', () => Promise.resolve(status(500))],
    ['a body that is not JSON', () => Promise.resolve(new Response('<html>', { status: 200 }))],
    ['no choices', () => Promise.resolve(new Response('{}', { status: 200 }))],
    ['empty content', () => Promise.resolve(ok('  '))],
    ['non-text content', () => Promise.resolve(ok(42))],
  ])('returns null (never throws) on %s', async (_label, respond) => {
    const c = createLlmClient([primary], { fetchFn: respond as unknown as typeof fetch });
    await expect(c.complete(opts)).resolves.toBeNull();
  });

  it('stops asking a provider for a minute after 3 failures in a row, then tries again', async () => {
    let t = 0;
    const fetchFn = vi.fn(async () => status(500));
    const c = createLlmClient([primary], { fetchFn: fetchFn as unknown as typeof fetch, now: () => t });
    for (let i = 0; i < 3; i++) await c.complete(opts);
    expect(fetchFn).toHaveBeenCalledTimes(3);

    t = 30_000;
    await c.complete(opts);
    expect(fetchFn).toHaveBeenCalledTimes(3); // the circuit is open: no call, no wait

    t = 61_000;
    await c.complete(opts);
    expect(fetchFn).toHaveBeenCalledTimes(4); // one trial after a minute
    await c.complete(opts);
    expect(fetchFn).toHaveBeenCalledTimes(4); // it failed again, so it is closed again straight away
  });

  // Commentary makes most of the calls and matters least. The budget keeps room for the others; so must the breaker.
  it('failing commentary does not stop moderation, but a 429 stops both, because it counts for the account', async () => {
    let answer = () => status(500);
    const fetchFn = vi.fn(async () => answer());
    const c = createLlmClient([primary], { fetchFn: fetchFn as unknown as typeof fetch });
    for (let i = 0; i < 4; i++) await c.complete({ ...opts, purpose: 'commentary' });
    expect(fetchFn).toHaveBeenCalledTimes(3); // the fourth was not sent
    answer = () => ok('block');
    expect(await c.complete({ ...opts, purpose: 'moderation' })).toBe('block');

    answer = () => status(429);
    await c.complete({ ...opts, purpose: 'ask' });
    const calls = fetchFn.mock.calls.length;
    await c.complete({ ...opts, purpose: 'moderation' });
    expect(fetchFn).toHaveBeenCalledTimes(calls);
  });

  it('the time limit is for the whole call, also with two providers that never answer', async () => {
    const asked: string[] = [];
    const never = (url: string, init: RequestInit) => (asked.push(url), new Promise<Response>((_, reject) => init.signal?.addEventListener('abort', () => reject(new Error('aborted')))));
    const c = createLlmClient([primary, fallback], { fetchFn: never as unknown as typeof fetch });
    const alive = setInterval(() => undefined, 50); // AbortSignal.timeout alone does not keep the process running
    const started = Date.now();
    expect(await c.complete({ ...opts, timeoutMs: 300 })).toBeNull();
    clearInterval(alive);
    expect(asked).toHaveLength(2); // the first one leaves time for the second
    expect(Date.now() - started).toBeLessThan(450);
  });

  it('a success resets the failure count', async () => {
    const answers = [status(500), status(500), ok('fine'), status(500), status(500), ok('fine')];
    const fetchFn = vi.fn(async () => answers.shift() as Response);
    const c = createLlmClient([primary], { fetchFn: fetchFn as unknown as typeof fetch });
    for (let i = 0; i < 6; i++) await c.complete(opts);
    expect(fetchFn).toHaveBeenCalledTimes(6); // never 3 in a row, so never opened
  });

  it('a 429 stops requests at once, for as long as Retry-After says', async () => {
    let t = 0;
    const fetchFn = vi.fn(async () => status(429, { 'retry-after': '20' }));
    const c = createLlmClient([primary], { fetchFn: fetchFn as unknown as typeof fetch, now: () => t });
    await c.complete(opts);
    t = 19_000;
    await c.complete(opts);
    expect(fetchFn).toHaveBeenCalledTimes(1);
    t = 21_000;
    await c.complete(opts);
    expect(fetchFn).toHaveBeenCalledTimes(2);
  });
});
