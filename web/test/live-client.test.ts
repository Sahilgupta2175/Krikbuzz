import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { LiveClient, type ConnState } from '../src/lib/live-client';
import type { Ball } from '../src/types/api';
import { FakeSocket, makeBall } from './helpers';

const flush = async () => {
  for (let i = 0; i < 60; i++) await Promise.resolve(); // let the client's message queue drain
};

function setup(o: { since?: number; fetchBalls?: (since: number) => Promise<Ball[]> } = {}) {
  const messages: { type: string }[] = [];
  const balls: number[] = [];
  const states: ConnState[] = [];
  const caughtUp: number[] = [];
  let ready = 0;
  const client = new LiveClient({
    matchId: 'demo',
    since: o.since ?? 0,
    wsUrl: (id, since) => `ws://test/ws?matchId=${id}&since=${since}`,
    fetchBalls: o.fetchBalls ?? (async () => []),
    onBall: (b) => balls.push(b.seq),
    onMessage: (m) => messages.push(m),
    onState: (s) => states.push(s),
    onCaughtUp: (n) => caughtUp.push(n),
    onReady: () => ready++,
    createSocket: (url) => new FakeSocket(url),
    random: () => 0.5, // no jitter, so delays are exact
  });
  client.start();
  return { client, balls, states, caughtUp, messages, ready: () => ready };
}
const deliver = async (...seqs: number[]) => {
  for (const s of seqs) FakeSocket.last.send(makeBall(s));
  await flush();
};
const replayComplete = async (last: number) => {
  FakeSocket.last.send({ type: 'replay_complete', match_id: 'demo', last_seq: last });
  await flush();
};

beforeEach(() => {
  vi.useFakeTimers();
  FakeSocket.reset();
});
afterEach(() => vi.useRealTimers());

describe('LiveClient', () => {
  it('connects with the since it was given and goes live on replay_complete', async () => {
    const { states, ready } = setup({ since: 40 });
    expect(FakeSocket.last.url).toBe('ws://test/ws?matchId=demo&since=40');
    FakeSocket.last.open();
    await deliver(41, 42);
    await replayComplete(42);
    expect(states).toEqual(['connecting', 'live']);
    expect(ready()).toBe(1);
  });

  it('hands balls to the page in order and ignores a repeat', async () => {
    const { balls } = setup();
    FakeSocket.last.open();
    await deliver(1, 2, 3, 3, 2, 4);
    expect(balls).toEqual([1, 2, 3, 4]);
  });

  it('ignores malformed frames and passes other message types to the page', async () => {
    const { balls, messages } = setup();
    FakeSocket.last.open();
    FakeSocket.last.send({ type: 'leaderboard', match_id: 'demo', leaderboard: [] });
    FakeSocket.last.send({ type: 'commentary', seq: 1, text: 'x' });
    FakeSocket.last.onmessage?.({ data: '{not json' });
    await deliver(1);
    await replayComplete(1);
    expect(balls).toEqual([1]);
    expect(messages.map((m) => m.type)).toEqual(['leaderboard', 'commentary']); // balls and replay_complete are handled, not forwarded
  });

  it('reconnects with its last seq after a drop, with the 0.5 s backoff', async () => {
    const { states } = setup();
    FakeSocket.last.open();
    await deliver(1, 2, 3);
    await replayComplete(3);
    FakeSocket.last.drop();
    expect(states.at(-1)).toBe('reconnecting');
    expect(FakeSocket.all).toHaveLength(1);

    vi.advanceTimersByTime(499);
    expect(FakeSocket.all).toHaveLength(1);
    vi.advanceTimersByTime(1);
    expect(FakeSocket.all).toHaveLength(2);
    expect(FakeSocket.last.url).toContain('since=3');
  });

  it('backs off 0.5, 1, 2, 5, 5 seconds while the server stays unreachable', async () => {
    setup();
    const delays: number[] = [];
    for (let i = 0; i < 5; i++) {
      const before = FakeSocket.all.length;
      FakeSocket.last.drop();
      let waited = 0;
      while (FakeSocket.all.length === before && waited < 10_000) {
        vi.advanceTimersByTime(50);
        waited += 50;
      }
      delays.push(waited);
    }
    expect(delays).toEqual([500, 1000, 2000, 5000, 5000]);
  });

  it('applies jitter within plus or minus 20%', async () => {
    const lows: number[] = [];
    for (const r of [0, 1]) {
      FakeSocket.reset();
      const c = new LiveClient({
        matchId: 'demo', since: 0, wsUrl: () => 'ws://x', fetchBalls: async () => [], onBall: () => undefined, onState: () => undefined,
        createSocket: (u) => new FakeSocket(u), random: () => r,
      });
      c.start();
      FakeSocket.last.drop();
      let waited = 0;
      while (FakeSocket.all.length === 1) {
        vi.advanceTimersByTime(10);
        waited += 10;
      }
      lows.push(waited);
      c.close();
    }
    expect(lows).toEqual([400, 600]); // 500 ms +/- 20%
  });

  it('resets the backoff once a connection has stayed up for 30 seconds', async () => {
    setup();
    FakeSocket.last.drop();
    vi.advanceTimersByTime(500);
    FakeSocket.last.drop();
    vi.advanceTimersByTime(1000);
    FakeSocket.last.open();
    vi.advanceTimersByTime(30_000);
    FakeSocket.last.drop();
    const before = FakeSocket.all.length;
    vi.advanceTimersByTime(500); // back to the first step, not 2 s
    expect(FakeSocket.all.length).toBe(before + 1);
  });

  it('reports "catching up" then "Caught up N balls" after a reconnect', async () => {
    const { states, caughtUp } = setup();
    FakeSocket.last.open();
    await deliver(1, 2, 3);
    await replayComplete(3);
    expect(caughtUp).toEqual([]); // the first load is not a catch-up

    FakeSocket.last.drop();
    vi.advanceTimersByTime(500);
    FakeSocket.last.open();
    expect(states.at(-1)).toBe('catching_up');
    await deliver(4, 5, 6, 7);
    await replayComplete(7);
    expect(states.at(-1)).toBe('live');
    expect(caughtUp).toEqual([4]);
  });

  it('says nothing about catching up when no ball was missed', async () => {
    const { caughtUp } = setup();
    FakeSocket.last.open();
    await replayComplete(0);
    FakeSocket.last.drop();
    vi.advanceTimersByTime(500);
    FakeSocket.last.open();
    await replayComplete(0);
    expect(caughtUp).toEqual([]);
  });

  it('backfills a gap over REST before delivering the ball that skipped ahead', async () => {
    const fetchBalls = vi.fn(async (since: number) => [makeBall(since + 1), makeBall(since + 2), makeBall(since + 3)]);
    const { balls } = setup({ fetchBalls });
    FakeSocket.last.open();
    await deliver(1, 2);
    await deliver(6); // 3, 4, 5 never arrived
    expect(fetchBalls).toHaveBeenCalledWith(2);
    expect(balls).toEqual([1, 2, 3, 4, 5, 6]);
  });

  it('keeps order when messages arrive while a backfill is running', async () => {
    let release!: (b: Ball[]) => void;
    const fetchBalls = () => new Promise<Ball[]>((r) => (release = r));
    const { balls } = setup({ fetchBalls });
    FakeSocket.last.open();
    await deliver(1);
    FakeSocket.last.send(makeBall(4));
    FakeSocket.last.send(makeBall(5));
    await flush();
    expect(balls).toEqual([1]); // waiting for the backfill, nothing delivered out of order
    release([makeBall(2), makeBall(3)]);
    await flush();
    expect(balls).toEqual([1, 2, 3, 4, 5]);
  });

  it('reconnects to let the server replay if the REST backfill fails', async () => {
    const { balls } = setup({ fetchBalls: async () => Promise.reject(new Error('offline')) });
    FakeSocket.last.open();
    await deliver(1);
    await deliver(5);
    expect(balls).toEqual([1]);
    expect(FakeSocket.all[0]?.closeCalled).toBe(true);
  });

  it.each([4404, 4400])('gives up for good on close %s', async (code) => {
    const { states } = setup();
    FakeSocket.last.drop(code);
    vi.advanceTimersByTime(60_000);
    expect(states.at(-1)).toBe('failed');
    expect(FakeSocket.all).toHaveLength(1);
  });

  it('backs off hard on 4429 (too many connections)', async () => {
    setup();
    FakeSocket.last.drop(4429);
    vi.advanceTimersByTime(4999);
    expect(FakeSocket.all).toHaveLength(1);
    vi.advanceTimersByTime(1);
    expect(FakeSocket.all).toHaveLength(2);
  });

  it('close() stops everything: no reconnect, no late balls', async () => {
    const { client, balls } = setup();
    FakeSocket.last.open();
    await deliver(1);
    client.close();
    expect(FakeSocket.all[0]?.closedWith).toBe(1000);
    FakeSocket.all[0]?.drop();
    vi.advanceTimersByTime(60_000);
    expect(FakeSocket.all).toHaveLength(1);
    FakeSocket.all[0]?.send(makeBall(2));
    await flush();
    expect(balls).toEqual([1]);
  });

  it('ignores events from a socket it has already replaced', async () => {
    const { balls } = setup();
    const old = FakeSocket.last;
    old.drop();
    vi.advanceTimersByTime(500);
    expect(FakeSocket.all).toHaveLength(2);
    old.send(makeBall(1)); // a late message from the dead socket
    await flush();
    expect(balls).toEqual([]);
  });

  it('reconnectNow() skips the wait once the browser is back online', async () => {
    const { client, states } = setup();
    FakeSocket.last.drop();
    client.notifyOffline();
    expect(states.at(-1)).toBe('offline');
    client.reconnectNow();
    expect(FakeSocket.all).toHaveLength(2);
  });

  // Chrome keeps an open socket alive through an outage and never reports a close, so nothing may wait for one
  it('gives up the socket when the browser goes offline, then replays from the last ball it showed', async () => {
    const { client, balls, states, caughtUp } = setup();
    const old = FakeSocket.last;
    old.open();
    await deliver(1, 2);
    await replayComplete(2);

    const onLine = vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
    client.notifyOffline();
    expect(old.closeCalled).toBe(true);
    old.send(makeBall(3)); // still talking: ignored, the replay brings it
    vi.advanceTimersByTime(500);
    FakeSocket.last.drop(); // a retry while there is no network is refused
    expect(states).toEqual(['connecting', 'live', 'offline', 'offline']); // never "reconnecting"

    onLine.mockReturnValue(true);
    client.reconnectNow();
    expect(FakeSocket.last.url).toBe('ws://test/ws?matchId=demo&since=2');
    FakeSocket.last.open();
    await deliver(3, 4);
    await replayComplete(4);
    expect(balls).toEqual([1, 2, 3, 4]);
    expect(caughtUp).toEqual([2]);
    expect(states.slice(-3)).toEqual(['reconnecting', 'catching_up', 'live']);
    onLine.mockRestore();
  });

  it('reconnectNow() does nothing while a socket is already connected', async () => {
    const { client } = setup();
    FakeSocket.last.open();
    client.reconnectNow();
    expect(FakeSocket.all).toHaveLength(1);
  });

  // Seen on the live site at a deploy: the server was gone, and the browser was told 11 s later (KB-46)
  describe('when the connection goes silent', () => {
    const live = async (fetchBalls: (since: number) => Promise<Ball[]>) => {
      const s = setup({ fetchBalls });
      FakeSocket.last.open();
      await deliver(1, 2);
      await replayComplete(2);
      return s;
    };
    const wait = async (ms: number) => {
      vi.advanceTimersByTime(ms);
      await flush();
    };

    it('asks for newer balls after 5 seconds and reconnects if there are any', async () => {
      const fetchBalls = vi.fn(async (since: number) => [makeBall(since + 1)]);
      const { balls, states, caughtUp } = await live(fetchBalls);
      const old = FakeSocket.last;

      await wait(4999);
      expect(fetchBalls).not.toHaveBeenCalled();
      await wait(1);
      expect(fetchBalls).toHaveBeenCalledWith(2);
      expect(old.closeCalled).toBe(true);
      expect(states.at(-1)).toBe('reconnecting');

      await wait(500);
      expect(FakeSocket.all).toHaveLength(2);
      expect(FakeSocket.last.url).toContain('since=2');
      FakeSocket.last.open();
      await deliver(3, 4);
      await replayComplete(4);
      expect(balls).toEqual([1, 2, 3, 4]);
      expect(caughtUp).toEqual([2]);
      expect(states.at(-1)).toBe('live');
    });

    it('stays connected when nobody is bowling, and asks less and less often', async () => {
      const asked: number[] = [];
      const start = Date.now();
      const { states } = await live(async () => {
        asked.push((Date.now() - start) / 1000);
        return [];
      });
      for (let i = 0; i < 200; i++) await wait(1000);
      expect(asked).toEqual([5, 15, 35, 75, 115, 155, 195]);
      expect(states).toEqual(['connecting', 'live']);
      expect(FakeSocket.all).toHaveLength(1);

      await deliver(3); // play goes on: quick to notice again
      await wait(5000);
      expect(asked).toHaveLength(8);
    });

    it('asks nothing while anything arrives', async () => {
      const fetchBalls = vi.fn(async () => []);
      await live(fetchBalls);
      for (let i = 0; i < 10; i++) {
        await wait(4000);
        FakeSocket.last.send({ type: 'chat', message: {} });
        await flush();
      }
      expect(fetchBalls).not.toHaveBeenCalled();
    });

    it('keeps the connection if it speaks while the question is on its way', async () => {
      let answer!: (b: Ball[]) => void;
      const { balls, states } = await live(() => new Promise<Ball[]>((r) => (answer = r)));
      await wait(5000);
      await deliver(3);
      answer([makeBall(3)]);
      await flush();
      expect(balls).toEqual([1, 2, 3]);
      expect(states).toEqual(['connecting', 'live']);
    });

    it('keeps the connection when the question fails, and asks again', async () => {
      const fetchBalls = vi.fn(async () => Promise.reject(new Error('server busy')));
      const { states } = await live(fetchBalls);
      await wait(5000);
      await wait(10_000);
      expect(fetchBalls).toHaveBeenCalledTimes(2);
      expect(states).toEqual(['connecting', 'live']);
    });

    it('also notices when the server vanishes before the replay is complete', async () => {
      setup({ fetchBalls: async (since) => [makeBall(since + 1)] });
      FakeSocket.last.open();
      await wait(5000);
      expect(FakeSocket.last.closeCalled).toBe(true);
      await wait(500);
      expect(FakeSocket.all).toHaveLength(2);
    });

    it('asks nothing after the page is closed or the connection is gone', async () => {
      const fetchBalls = vi.fn(async () => []);
      const { client } = await live(fetchBalls);
      FakeSocket.last.drop();
      await wait(20_000);
      client.close();
      await wait(20_000);
      expect(fetchBalls).not.toHaveBeenCalled();
    });
  });
});

describe('a database that was put back', () => {
  it('starts again from the first kept ball when the server is behind what the page has', async () => {
    const rewound = vi.fn();
    const balls: number[] = [];
    const client = new LiveClient({
      matchId: 'demo', since: 5000, wsUrl: (id, since) => `ws://test/ws?matchId=${id}&since=${since}`, fetchBalls: async () => [],
      onBall: (b) => balls.push(b.seq), onState: () => undefined, onRewound: rewound, createSocket: (url) => new FakeSocket(url), random: () => 0.5,
    });
    client.start();
    FakeSocket.last.open();
    await replayComplete(120);
    expect(rewound).toHaveBeenCalledTimes(1);

    await vi.advanceTimersByTimeAsync(500);
    expect(FakeSocket.last.url).toBe('ws://test/ws?matchId=demo&since=0');
    FakeSocket.last.open();
    await deliver(119, 120);
    await replayComplete(120);
    await deliver(121);
    expect(balls).toEqual([119, 120, 121]);
    expect(rewound).toHaveBeenCalledTimes(1);
    client.close();
  });
});
