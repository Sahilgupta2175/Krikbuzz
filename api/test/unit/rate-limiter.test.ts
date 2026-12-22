import { describe, expect, it } from 'vitest';
import { SlidingWindowLimiter } from '../../src/modules/chat/rate-limiter.js';

const make = () => new SlidingWindowLimiter(5, 10_000);

describe('SlidingWindowLimiter: 5 messages per rolling 10 seconds (M5)', () => {
  it('allows 5 and refuses the 6th, with the exact wait', () => {
    const l = make();
    for (let i = 0; i < 5; i++) expect(l.hit('u', 1000 + i * 100).allowed).toBe(true);
    const sixth = l.hit('u', 2000);
    expect(sixth.allowed).toBe(false);
    expect(sixth.retryAfterMs).toBe(1000 + 10_000 - 2000); // when the oldest message leaves the window
  });

  it('is a rolling window, not fixed buckets', () => {
    const l = make();
    for (const t of [0, 1000, 2000, 3000, 4000]) l.hit('u', t);
    expect(l.hit('u', 9999).allowed).toBe(false); // the t=0 message is still inside the window
    expect(l.hit('u', 10_001).allowed).toBe(true); // it has just left; the other four remain, so one more fits
    expect(l.hit('u', 10_002).allowed).toBe(false);
    expect(l.hit('u', 11_001).allowed).toBe(true); // t=1000 left
  });

  it('a message exactly 10 seconds old no longer counts', () => {
    const l = make();
    for (let i = 0; i < 5; i++) l.hit('u', 0);
    expect(l.hit('u', 9999).allowed).toBe(false);
    expect(l.hit('u', 10_000).allowed).toBe(true);
  });

  it('refused attempts are not recorded, so a fan who keeps tapping gets in as soon as the window frees', () => {
    const l = make();
    for (let i = 0; i < 5; i++) l.hit('u', i);
    for (let t = 100; t < 9000; t += 100) expect(l.hit('u', t).allowed).toBe(false); // hammering
    expect(l.hit('u', 10_000).allowed).toBe(true); // the first message left at 10_000; hammering did not extend the ban
  });

  it('keeps every fan separate', () => {
    const l = make();
    for (let i = 0; i < 5; i++) l.hit('a', 0);
    expect(l.hit('a', 1).allowed).toBe(false);
    expect(l.hit('b', 1).allowed).toBe(true);
  });

  it('sweep forgets fans who have gone quiet and keeps active ones', () => {
    const l = make();
    l.hit('quiet', 0);
    l.hit('active', 9000);
    expect(l.trackedUsers).toBe(2);
    l.sweep(12_000);
    expect(l.trackedUsers).toBe(1);
    expect(l.hit('active', 12_001).allowed).toBe(true);
  });
});
