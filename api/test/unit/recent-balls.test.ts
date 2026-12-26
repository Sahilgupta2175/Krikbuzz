import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { BallMessage } from '../../src/modules/matches/serializers.js';
import { RecentBalls } from '../../src/modules/realtime/recent-balls.js';

const ball = (seq: number, commentary: string | null = null) => ({ type: 'ball', seq, commentary, commentary_source: commentary && 'template' }) as BallMessage;
const range = (from: number, to: number) => Array.from({ length: Math.max(0, to - from + 1) }, (_, i) => from + i);
const seqs = (balls: BallMessage[] | null) => balls?.map((b) => b.seq);

/** A fake database holding balls `from`..`to`. `slow` holds the answer back until release() */
function setup(from: number, to: number) {
  const db = { from, to };
  let release: () => void = () => undefined;
  let gate: Promise<void> | null = null;
  const load = vi.fn(async (): Promise<BallMessage[] | null> => {
    const balls = range(db.from, db.to).map((s) => ball(s)); // the query sees this moment, the answer arrives later
    if (gate) await gate;
    return balls;
  });
  const recent = new RecentBalls(load);
  return { db, load, recent, slow: () => (gate = new Promise((r) => (release = r))), release: () => release() };
}

beforeEach(() => void vi.useFakeTimers({ toFake: ['Date'] }));
afterEach(() => void vi.useRealTimers());

describe('RecentBalls: a crowd joining together costs one load (KB-08)', () => {
  it('fifty fans joining at once share one load, each getting what they missed', async () => {
    const { recent, load, slow, release } = setup(1, 100);
    slow();
    const joins = Array.from({ length: 50 }, (_, i) => recent.after(50 + i));
    release();
    const got = await Promise.all(joins);
    expect(load).toHaveBeenCalledTimes(1);
    got.forEach((balls, i) => expect(seqs(balls)).toEqual(range(51 + i, 100)));
  });

  it('serves live balls to later joiners without loading again', async () => {
    const { recent, load } = setup(1, 10);
    await recent.after(0);
    for (const s of range(11, 40)) {
      vi.advanceTimersByTime(2_500); // the pace of the match
      recent.take(ball(s));
    }
    expect(seqs(await recent.after(35))).toEqual(range(36, 40));
    expect(load).toHaveBeenCalledTimes(1);
  });

  it('starts from the oldest ball kept when since is older, and is empty for a fan who is up to date or ahead', async () => {
    const { recent } = setup(500, 600);
    expect(seqs(await recent.after(0))).toEqual(range(500, 600));
    expect(await recent.after(600)).toEqual([]);
    expect(await recent.after(99_999_999)).toEqual([]);
  });

  it('a fan ahead of the copy makes it load again, because another server may have stored more', async () => {
    const { recent, db, load } = setup(1, 10);
    await recent.after(0);
    db.to = 12;
    expect(await recent.after(12)).toEqual([]);
    expect([recent.last, load.mock.calls.length]).toEqual([12, 2]);
    expect(await recent.after(500)).toEqual([]); // ahead of the match itself: the database was put back
    expect(recent.last).toBe(12);
  });

  it('works from the first ball of a match that has none yet', async () => {
    const { recent, load } = setup(1, 0);
    expect(await recent.after(0)).toEqual([]);
    recent.take(ball(1));
    expect(seqs(await recent.after(0))).toEqual([1]);
    expect(load).toHaveBeenCalledTimes(1);
  });
});

describe('RecentBalls: never a gap, a duplicate or an old line', () => {
  it('a ball published while the load runs is there once, in order', async () => {
    const { recent, slow, release } = setup(1, 6);
    slow();
    const join = recent.after(4);
    recent.take(ball(6)); // in the query's answer too
    recent.take(ball(7)); // only published
    release();
    expect(seqs(await join)).toEqual([5, 6, 7]);
  });

  it('a line written later is on the replayed ball, and one written during the load is not lost', async () => {
    const { recent, slow, release } = setup(1, 6);
    slow();
    const join = recent.after(4);
    recent.take({ type: 'commentary', match_id: 'm', seq: 5, text: 'during the load', source: 'llm' });
    release();
    expect((await join)?.map((b) => b.commentary)).toEqual(['during the load', null]);
    recent.take({ type: 'commentary', match_id: 'm', seq: 6, text: 'later', source: 'template' });
    expect((await recent.after(5))?.[0]).toMatchObject({ seq: 6, commentary: 'later', commentary_source: 'template' });
  });

  it('does not change the ball other fans are being sent', async () => {
    const { recent } = setup(1, 0);
    await recent.after(0);
    const published = ball(1);
    recent.take(published);
    recent.take({ type: 'commentary', match_id: 'm', seq: 1, text: 'line', source: 'llm' });
    expect(published.commentary).toBeNull();
  });

  it('loads again after a jump in the numbers', async () => {
    const { recent, load, db } = setup(1, 10);
    await recent.after(0);
    db.to = 15;
    recent.take(ball(15)); // 11 to 14 never came this way
    expect(seqs(await recent.after(8))).toEqual(range(9, 15));
    expect(load).toHaveBeenCalledTimes(2);
  });

  it('loads again when no ball has come for 5 seconds: another process may drive this match', async () => {
    const { recent, load, db } = setup(1, 10);
    await recent.after(0);
    db.to = 12;
    vi.advanceTimersByTime(5_000);
    expect(seqs(await recent.after(10))).toEqual([11, 12]);
    expect(load).toHaveBeenCalledTimes(2);
  });

  it('forgets balls the database has pruned instead of growing for as long as somebody watches', async () => {
    const { recent, db } = setup(1, 600);
    await recent.after(0);
    db.from = 400;
    for (const s of range(601, 900)) {
      db.to = s;
      recent.take(ball(s));
    }
    expect(seqs(await recent.after(0))).toEqual(range(400, 900));
  });
});

describe('RecentBalls: when there is nothing to serve', () => {
  it('is null for a match that does not exist', async () => {
    expect(await new RecentBalls(async () => null).after(0)).toBeNull();
  });

  it('passes a database failure on, and tries again for the next fan', async () => {
    const load = vi.fn<() => Promise<BallMessage[]>>().mockRejectedValueOnce(new Error('down')).mockResolvedValue([ball(1)]);
    const recent = new RecentBalls(load);
    await expect(recent.after(0)).rejects.toThrow('down');
    expect(seqs(await recent.after(0))).toEqual([1]);
  });
});
