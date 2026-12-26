import { describe, expect, it } from 'vitest';
import { shared } from '../../src/lib/single-flight.js';

const later = <T>(value: T) => new Promise<T>((resolve) => setTimeout(() => resolve(value), 5));

describe('shared', () => {
  it('callers that come while something is loading get that load, later ones a new one', async () => {
    let loads = 0;
    const load = () => later(++loads);
    expect(await Promise.all([shared('a', load), shared('a', load), shared('b', load)])).toEqual([1, 1, 2]);
    expect(await shared('a', load)).toBe(3);
  });
  it('a failure reaches everybody who waited, and is not kept', async () => {
    const fails = () => Promise.reject(new Error('down'));
    const all = await Promise.allSettled([shared('c', fails), shared('c', fails)]);
    expect(all.map((r) => r.status)).toEqual(['rejected', 'rejected']);
    expect(await shared('c', () => later('up'))).toBe('up');
  });
});
