import { describe, expect, it } from 'vitest';
import { ReplayChannel, type LiveMessage } from '../../src/modules/realtime/replay.js';

const ball = (seq: number): LiveMessage => ({ type: 'ball', seq });
const commentary = (seq: number): LiveMessage => ({ type: 'commentary', seq, text: `line ${seq}` });

function setup(since: number, extra: { maxBuffer?: number } = {}) {
  const sent: LiveMessage[] = [];
  let overflowed = 0;
  const channel = new ReplayChannel({
    matchId: 'm',
    since,
    emit: (text) => sent.push(JSON.parse(text)),
    onOverflow: () => overflowed++,
    ...extra,
  });
  const live = (msg: LiveMessage) => channel.deliver(msg, JSON.stringify(msg));
  const ballSeqs = () => sent.filter((m) => m.type === 'ball').map((m) => m.seq);
  return { channel, sent, live, ballSeqs, overflowed: () => overflowed };
}

// A fake database: the stored balls, returned in pages after a given seq
const store = (upTo: number, pageSize = 1000) => async (after: number) =>
  Array.from({ length: Math.max(0, upTo - after) }, (_, i) => ball(after + i + 1)).slice(0, pageSize);

describe('ReplayChannel (M3 reconnect guarantee)', () => {
  it('replays every stored ball after since, in order, then reports replay_complete', async () => {
    const { channel, sent, ballSeqs } = setup(3);
    await channel.run(store(8));
    expect(ballSeqs()).toEqual([4, 5, 6, 7, 8]);
    expect(sent.at(-1)).toEqual({ type: 'replay_complete', match_id: 'm', last_seq: 8 });
  });

  it('sends everything stored when since is 0', async () => {
    const { channel, ballSeqs } = setup(0);
    await channel.run(store(4));
    expect(ballSeqs()).toEqual([1, 2, 3, 4]);
  });

  it('sends nothing to replay when the client is already up to date', async () => {
    const { channel, sent } = setup(8);
    await channel.run(store(8));
    expect(sent).toEqual([{ type: 'replay_complete', match_id: 'm', last_seq: 8 }]);
  });

  it('a since beyond the last stored ball replays nothing, and the closing message says where the match really is', async () => {
    const { channel, sent } = setup(500);
    await channel.run(store(8), 1, 8);
    expect(sent).toEqual([{ type: 'replay_complete', match_id: 'm', last_seq: 8 }]);
  });

  it('THE RACE: a ball committed while the replay query runs arrives once, in order', async () => {
    const { channel, live, ballSeqs, sent } = setup(2);
    // The replay query sees balls up to 6. While it runs, balls 6 (already in the query result) and 7 are published.
    const run = channel.run(async (after) => {
      live(ball(6)); // committed before the query snapshot: in BOTH the replay and the buffer
      live(ball(7)); // committed after: only in the buffer
      return after < 6 ? store(6)(after) : [];
    });
    await run;
    live(ball(8)); // a live ball after the replay is complete
    expect(ballSeqs()).toEqual([3, 4, 5, 6, 7, 8]); // no gap, no duplicate, in order
    // replay_complete comes after the replayed 3,4,5,6 AND the flushed 7, and before the later live 8
    expect(sent.map((m) => (m.type === 'ball' ? m.seq : m.type))).toEqual([3, 4, 5, 6, 7, 'replay_complete', 8]);
  });

  it('replay_complete comes after the replayed balls and the flushed buffer, before any later live ball', async () => {
    const { channel, live, sent } = setup(0);
    await channel.run(async (after) => {
      if (after === 0) live(ball(3));
      return store(2)(after);
    });
    live(ball(4));
    expect(sent.map((m) => (m.type === 'ball' ? m.seq : m.type))).toEqual([1, 2, 3, 'replay_complete', 4]);
  });

  it('keeps non-ball messages in order and never drops or dedupes them', async () => {
    const { channel, live, sent } = setup(0);
    await channel.run(async (after) => {
      if (after === 0) {
        live(commentary(1));
        live(ball(3));
        live(commentary(3));
      }
      return store(2)(after);
    });
    expect(sent.map((m) => (m.type === 'ball' ? `b${m.seq}` : m.type === 'commentary' ? `c${m.seq}` : m.type))).toEqual([
      'b1', 'b2', 'c1', 'b3', 'c3', 'replay_complete',
    ]);
  });

  it('pages through a long replay', async () => {
    const { channel, ballSeqs } = setup(0);
    await channel.run(store(23, 5));
    expect(ballSeqs()).toEqual(Array.from({ length: 23 }, (_, i) => i + 1));
  });

  it('picks up balls committed between replay pages', async () => {
    const { channel, ballSeqs } = setup(0);
    let calls = 0;
    await channel.run(async (after) => {
      calls++;
      return store(calls === 1 ? 5 : 9, 5)(after); // the match advanced while paging
    });
    expect(ballSeqs()).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9]);
  });

  // Seen with 50 fans joining at once: queries queued for longer than the gap between balls
  it('a short page ends the replay even if the match moves on before the next query', async () => {
    const { channel, ballSeqs } = setup(0);
    let calls = 0;
    await channel.run(async (after) => {
      if (++calls > 5) throw new Error('chasing the live feed');
      return store(3 + calls, 500)(after); // one more ball by the time of every query
    }, 500);
    expect(calls).toBe(1);
    expect(ballSeqs()).toEqual([1, 2, 3, 4]);
  });

  it('ignores a live ball it has already sent', async () => {
    const { channel, live, ballSeqs } = setup(0);
    await channel.run(store(5));
    live(ball(5));
    live(ball(3));
    live(ball(6));
    expect(ballSeqs()).toEqual([1, 2, 3, 4, 5, 6]);
  });

  it('goes straight through once live', async () => {
    const { channel, live, ballSeqs } = setup(0);
    await channel.run(store(0));
    for (const n of [1, 2, 3]) live(ball(n));
    expect(ballSeqs()).toEqual([1, 2, 3]);
  });

  it('asks the caller to drop a client whose buffer overflows during a slow replay', async () => {
    const { channel, live, sent, overflowed } = setup(0, { maxBuffer: 3 });
    await channel.run(async () => {
      for (const n of [1, 2, 3, 4, 5]) live(ball(n));
      return [];
    });
    expect(overflowed()).toBe(1);
    expect(sent).toEqual([]); // the connection is dropped, nothing half-sent
  });

  it('sends nothing after close()', async () => {
    const { channel, live, sent } = setup(0);
    const run = channel.run(async () => {
      channel.close();
      return store(3)(0);
    });
    await run;
    live(ball(9));
    expect(sent).toEqual([]);
  });

  it('every ball is sent exactly once under 500 random interleavings', async () => {
    let seed = 1;
    const rand = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32);
    for (let trial = 0; trial < 500; trial++) {
      const since = Math.floor(rand() * 10);
      const stored = since + Math.floor(rand() * 15); // balls committed before the query snapshot
      const published = stored + Math.floor(rand() * 6); // balls published before the channel goes live
      const { channel, live, ballSeqs } = setup(since);
      await channel.run(async (after) => {
        // the buffer holds some balls that are also in the query result, and some newer ones
        const firstBuffered = Math.max(since + 1, stored - Math.floor(rand() * 4));
        if (after === since) for (let n = firstBuffered; n <= published; n++) live(ball(n));
        return store(stored)(after);
      });
      for (let n = published + 1; n <= published + 3; n++) live(ball(n));
      const expected = Array.from({ length: Math.max(published, stored) + 3 - since }, (_, i) => since + i + 1);
      expect(ballSeqs()).toEqual(expected);
    }
  });
});
