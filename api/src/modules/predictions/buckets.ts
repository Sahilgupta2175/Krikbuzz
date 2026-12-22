// Pure prediction rules (M4, docs/13 section 3). No I/O.
export const BUCKETS = ['0-5', '6-10', '11+'] as const;
export type Bucket = (typeof BUCKETS)[number];

export const POINTS_EXACT = 10;
export const POINTS_ADJACENT = 3;

/** Which bucket a finished over falls in. `runs` counts every run of the over, extras included. */
export function bucketFor(runs: number): Bucket {
  return runs <= 5 ? '0-5' : runs <= 10 ? '6-10' : '11+';
}

/** The neighbouring buckets: 0-5 and 11+ have one, 6-10 has two. */
export function adjacentBuckets(bucket: Bucket): Bucket[] {
  const i = BUCKETS.indexOf(bucket);
  return BUCKETS.filter((_, j) => Math.abs(i - j) === 1);
}

export function pointsFor(predicted: Bucket, actual: Bucket): 10 | 3 | 0 {
  if (predicted === actual) return POINTS_EXACT;
  return adjacentBuckets(actual).includes(predicted) ? POINTS_ADJACENT : 0;
}
