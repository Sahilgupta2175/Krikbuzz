import { describe, expect, it } from 'vitest';
import { adjacentBuckets, BUCKETS, bucketFor, pointsFor } from '../../src/modules/predictions/buckets.js';

describe('bucketFor: the boundaries are exact', () => {
  it.each([
    [0, '0-5'], [5, '0-5'], [6, '6-10'], [10, '6-10'], [11, '11+'], [36, '11+'],
  ] as const)('%i runs is %s', (runs, bucket) => expect(bucketFor(runs)).toBe(bucket));
});

describe('adjacentBuckets', () => {
  it('the ends have one neighbour and the middle has two', () => {
    expect(adjacentBuckets('0-5')).toEqual(['6-10']);
    expect(adjacentBuckets('6-10')).toEqual(['0-5', '11+']);
    expect(adjacentBuckets('11+')).toEqual(['6-10']);
  });
});

describe('pointsFor: 10 exact, 3 adjacent, 0 otherwise (the full table)', () => {
  const expected: Record<string, Record<string, number>> = {
    '0-5': { '0-5': 10, '6-10': 3, '11+': 0 },
    '6-10': { '0-5': 3, '6-10': 10, '11+': 3 },
    '11+': { '0-5': 0, '6-10': 3, '11+': 10 },
  };
  for (const predicted of BUCKETS) {
    for (const actual of BUCKETS) {
      it(`predicted ${predicted}, actual ${actual} is ${expected[predicted]?.[actual]}`, () => {
        expect(pointsFor(predicted, actual)).toBe(expected[predicted]?.[actual]);
      });
    }
  }
  it('the SQL scoring rule (exact, adjacent list) agrees with pointsFor for every pair', () => {
    for (const predicted of BUCKETS) {
      for (const actual of BUCKETS) {
        const sql = predicted === actual ? 10 : adjacentBuckets(actual).includes(predicted) ? 3 : 0;
        expect(sql).toBe(pointsFor(predicted, actual));
      }
    }
  });
});
