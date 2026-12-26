import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { beforeEach, describe, expect, it, vi } from 'vitest';

// Runs the real sw/sw.js against a fake worker scope, a fake cache store and a fake network
const TEMPLATE = readFileSync(join(process.cwd(), 'sw', 'sw.js'), 'utf8') // vitest runs from web/;
const ORIGIN = 'https://app.test';

type Handler = (event: unknown) => void;
const SHELL = '<!doctype html><html><body><div id="root"></div></body></html>';

class FakeCache {
  entries = new Map<string, Response>();
  key = (r: string | { url: string }) => new URL(typeof r === 'string' ? r : r.url, ORIGIN).href;
  async match(r: string | { url: string }) {
    return this.entries.get(this.key(r))?.clone();
  }
  async put(r: string | { url: string }, res: Response) {
    this.entries.set(this.key(r), res);
  }
  async addAll(reqs: Request[]) {
    for (const r of reqs) {
      const res = await network(r);
      if (!res.ok) throw new TypeError(`bad status for ${r.url}`);
      await this.put(r, res);
    }
  }
}
let stores: Map<string, FakeCache>;
let online: boolean;
let answer: Promise<void> | undefined; // the network answers when this is done
let routes: Record<string, () => Response>;
const fetched: { url: string; cache?: string }[] = [];

const network = async (r: { url: string; cache?: string }): Promise<Response> => {
  fetched.push({ url: r.url, cache: r.cache });
  await answer;
  if (!online) throw new TypeError('Failed to fetch');
  const make = routes[new URL(r.url).pathname];
  return make ? make() : new Response('missing', { status: 404 });
};
const basic = (body: string, type = 'text/html') => {
  const res = new Response(body, { status: 200, headers: { 'content-type': type } });
  Object.defineProperty(res, 'type', { value: 'basic' });
  return res;
};

// in a worker, relative URLs resolve against the worker's own origin
class ScopedRequest extends Request {
  constructor(input: string, init?: RequestInit) {
    super(new URL(input, ORIGIN).href, init);
  }
}

function load(precache = ['/', '/assets/app.js'], version = 'v1') {
  const handlers: Record<string, Handler> = {};
  const claim = vi.fn(async () => undefined);
  const skipWaiting = vi.fn(async () => undefined);
  const showNotification = vi.fn(async () => undefined);
  const openWindow = vi.fn(async () => null);
  const pages: { url: string; focus: () => Promise<void> }[] = [];
  const clients = { claim, openWindow, matchAll: async () => pages };
  const self = { location: { origin: ORIGIN }, addEventListener: (t: string, h: Handler) => (handlers[t] = h), skipWaiting, clients, registration: { showNotification } };
  const caches = {
    open: async (n: string) => {
      if (!stores.has(n)) stores.set(n, new FakeCache());
      return stores.get(n) as FakeCache;
    },
    keys: async () => [...stores.keys()],
    delete: async (n: string) => stores.delete(n),
  };
  const code = TEMPLATE.replace("/*__VERSION__*/ 'dev'", JSON.stringify(version)).replace("/*__PRECACHE__*/ ['/']", JSON.stringify(precache));
  new Function('self', 'caches', 'fetch', 'Request', 'Response', code)(self, caches, network, ScopedRequest, Response);
  return { handlers, claim, skipWaiting, showNotification, openWindow, pages };
}

/** Fires a fetch event; returns the response the worker gave, or 'ignored' when it left the request to the browser */
async function request(handlers: Record<string, Handler>, url: string, init: { method?: string; mode?: string } = {}) {
  let given: Promise<Response> | undefined;
  const req = { url: new URL(url, ORIGIN).href, method: init.method ?? 'GET', mode: init.mode ?? 'no-cors' };
  (handlers.fetch as Handler)({ request: req, respondWith: (p: Promise<Response>) => (given = p), waitUntil: () => undefined });
  return given ? await given.catch((e: unknown) => e) : 'ignored';
}
const nav = (h: Record<string, Handler>, path = '/') => request(h, path, { mode: 'navigate' });

beforeEach(() => {
  stores = new Map();
  online = true;
  answer = undefined;
  fetched.length = 0;
  routes = { '/': () => basic(SHELL), '/match/demo': () => basic(SHELL), '/assets/app.js': () => basic('console.log(1)', 'text/javascript') };
});

describe('the template the build fills in', () => {
  it('has both markers exactly once, so the build cannot silently ship an unstamped worker', () => {
    expect(TEMPLATE.split("/*__VERSION__*/ 'dev'")).toHaveLength(2);
    expect(TEMPLATE.split("/*__PRECACHE__*/ ['/']")).toHaveLength(2);
  });
});

describe('install and activate', () => {
  it('saves every listed file, skipping the browser cache, then takes over at once', async () => {
    const { handlers, skipWaiting } = load(['/', '/assets/app.js']);
    const waits: Promise<unknown>[] = [];
    handlers.install?.({ waitUntil: (p: Promise<unknown>) => waits.push(p) });
    await Promise.all(waits);
    expect([...(stores.get('krikbuzz-v1')?.entries.keys() ?? [])]).toEqual([`${ORIGIN}/`, `${ORIGIN}/assets/app.js`]);
    expect(fetched.map((f) => f.cache)).toEqual(['reload', 'reload']);
    expect(skipWaiting).toHaveBeenCalled();
  });

  it('fails the install if a listed file is missing, so a half-saved version never goes live', async () => {
    const { handlers } = load(['/', '/assets/gone.js']);
    const waits: Promise<unknown>[] = [];
    handlers.install?.({ waitUntil: (p: Promise<unknown>) => waits.push(p) });
    await expect(Promise.all(waits)).rejects.toThrow(/bad status/);
  });

  it('on activate removes older Krikbuzz caches only, keeps its own and strangers, and claims open pages', async () => {
    stores.set('krikbuzz-old', new FakeCache());
    stores.set('someone-elses-cache', new FakeCache());
    const { handlers, claim } = load(['/'], 'v2');
    stores.set('krikbuzz-v2', new FakeCache());
    const waits: Promise<unknown>[] = [];
    handlers.activate?.({ waitUntil: (p: Promise<unknown>) => waits.push(p) });
    await Promise.all(waits);
    expect([...stores.keys()].sort()).toEqual(['krikbuzz-v2', 'someone-elses-cache']);
    expect(claim).toHaveBeenCalled();
  });
});

describe('pages (navigations)', () => {
  it('online: gives the network page and saves the shell', async () => {
    const { handlers } = load();
    const res = (await nav(handlers, '/match/demo')) as Response;
    expect(await res.text()).toBe(SHELL);
    expect(await stores.get('krikbuzz-v1')?.match('/')?.then((r) => r?.text())).toBe(SHELL);
  });

  it('offline: any page path opens the saved shell', async () => {
    const { handlers } = load();
    await nav(handlers, '/');
    online = false;
    for (const path of ['/', '/match/demo', '/match/final-2026?tab=ask', '/login']) {
      const res = (await nav(handlers, path)) as Response;
      expect(await res.text(), path).toBe(SHELL);
    }
  });

  it('offline with nothing saved: a plain network error, not a made-up page', async () => {
    const { handlers } = load();
    online = false;
    const res = (await nav(handlers)) as Response;
    expect(res.type).toBe('error');
  });

  it('does not save a captive portal login page (200 text/html that is not ours) as the shell', async () => {
    const { handlers } = load();
    await nav(handlers, '/');
    routes['/'] = () => basic('<html><form>Wi-Fi login</form></html>');
    await nav(handlers, '/');
    online = false;
    expect(await ((await nav(handlers, '/')) as Response).text()).toBe(SHELL);
  });

  it('does not save error pages or non-HTML answers as the shell', async () => {
    const { handlers } = load();
    routes['/'] = () => new Response('oops', { status: 502, headers: { 'content-type': 'text/html' } });
    await nav(handlers, '/');
    routes['/match/demo'] = () => basic('{"a":1}', 'application/json');
    await nav(handlers, '/match/demo');
    expect(await stores.get('krikbuzz-v1')?.match('/')).toBeUndefined();
  });

  it('a network that hardly answers: the saved shell after three seconds, and the new one is still saved when it comes', async () => {
    vi.useFakeTimers();
    const { handlers } = load();
    await nav(handlers, '/');
    let arrive = () => undefined as void;
    answer = new Promise((resolve) => (arrive = resolve));
    const NEW = SHELL.replace('<body>', '<body><!-- v2 -->');
    routes['/'] = () => basic(NEW);
    let shown: Response | undefined;
    void nav(handlers, '/').then((r) => (shown = r as Response));
    await vi.advanceTimersByTimeAsync(2900);
    expect(shown).toBeUndefined(); // a new deploy still gets its chance
    await vi.advanceTimersByTimeAsync(200);
    expect(await shown?.text()).toBe(SHELL);

    arrive();
    await vi.advanceTimersByTimeAsync(0);
    expect(await stores.get('krikbuzz-v1')?.match('/')?.then((r) => r?.text())).toBe(NEW);
    vi.useRealTimers();
  });

  it('a slow network with nothing saved: waits for the page', async () => {
    vi.useFakeTimers();
    const { handlers } = load();
    let arrive = () => undefined as void;
    answer = new Promise((resolve) => (arrive = resolve));
    const page = nav(handlers, '/');
    await vi.advanceTimersByTimeAsync(5000);
    arrive();
    expect(await ((await page) as Response).text()).toBe(SHELL);
    vi.useRealTimers();
  });

  it('a new deploy shows at once: the newest shell replaces the saved one', async () => {
    const { handlers } = load();
    await nav(handlers, '/');
    const NEW = SHELL.replace('<body>', '<body><!-- v2 -->');
    routes['/'] = () => basic(NEW);
    await nav(handlers, '/');
    online = false;
    expect(await ((await nav(handlers, '/')) as Response).text()).toBe(NEW);
  });
});

describe('static files', () => {
  it('saves a file the first time and then serves it from the saved copy, even offline', async () => {
    const { handlers } = load();
    await request(handlers, '/assets/app.js');
    online = false;
    expect(await ((await request(handlers, '/assets/app.js')) as Response).text()).toBe('console.log(1)');
  });

  it('uses the saved copy without asking the network when it has one', async () => {
    const { handlers } = load();
    await request(handlers, '/assets/app.js');
    fetched.length = 0;
    await request(handlers, '/assets/app.js');
    expect(fetched).toHaveLength(0);
  });

  it('offline and not saved: the request fails as it would without a worker', async () => {
    const { handlers } = load();
    online = false;
    expect(await request(handlers, '/assets/never-seen.js')).toBeInstanceOf(TypeError);
  });

  it('does not save failures or responses that are not same-origin basic ones', async () => {
    const { handlers } = load();
    await request(handlers, '/assets/missing.js'); // 404
    routes['/assets/odd.js'] = () => new Response('x', { status: 200 }); // type "default", not "basic"
    await request(handlers, '/assets/odd.js');
    expect([...(stores.get('krikbuzz-v1')?.entries.keys() ?? [])]).toEqual([]);
  });
});

describe('what it leaves alone', () => {
  it.each([
    ['a POST', 'https://app.test/assets/app.js', { method: 'POST' }],
    ['the API on another host', 'https://krikbuzz-api.onrender.com/api/matches/demo', {}],
    ['the API health ping on another host', 'https://krikbuzz-api.onrender.com/api/health', {}],
    ['an /api/ path on this origin', 'https://app.test/api/matches', {}],
    ['a page on another origin', 'https://elsewhere.test/', { mode: 'navigate' }],
  ])('%s is left to the browser', async (_name, url, init) => {
    const { handlers } = load();
    expect(await request(handlers, url, init)).toBe('ignored');
    expect(fetched).toHaveLength(0);
  });
});

describe('wicket alerts (B1)', () => {
  const run = async (handler: Handler | undefined, event: object) => {
    const waits: Promise<unknown>[] = [];
    handler?.({ ...event, waitUntil: (p: Promise<unknown>) => waits.push(p) });
    await Promise.all(waits);
  };
  const press = async (handlers: Record<string, Handler>) => {
    const close = vi.fn();
    await run(handlers.notificationclick, { notification: { data: '/match/demo', close } });
    expect(close).toHaveBeenCalled();
  };

  it('shows each push at once, in place of the last one for that match', async () => {
    const { handlers, showNotification } = load();
    await run(handlers.push, { data: { json: () => ({ title: 'Wicket: Delhi Dynamos 28/2 after 2.3 overs', body: 'R. Malhotra, caught. Bowler: T. Patkar', url: '/match/demo' }) } });
    expect(showNotification).toHaveBeenCalledExactlyOnceWith('Wicket: Delhi Dynamos 28/2 after 2.3 overs', {
      body: 'R. Malhotra, caught. Bowler: T. Patkar', icon: '/icon-192.png', tag: '/match/demo', renotify: true, data: '/match/demo',
    });
  });

  it('a press goes to the open match page, or opens it', async () => {
    const { handlers, openWindow, pages } = load();
    pages.push({ url: `${ORIGIN}/`, focus: vi.fn() });
    await press(handlers);
    expect(openWindow).toHaveBeenCalledExactlyOnceWith('/match/demo');
    const focus = vi.fn();
    pages.push({ url: `${ORIGIN}/match/demo?tab=chat`, focus });
    await press(handlers);
    expect(focus).toHaveBeenCalledOnce();
    expect(openWindow).toHaveBeenCalledOnce();
  });
});
