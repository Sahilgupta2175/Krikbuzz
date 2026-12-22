import type { Bucket } from '../types/api';

export const BUCKETS: readonly Bucket[] = ['0-5', '6-10', '11+'];

// The API value is "0-5"; people read an en dash
export const bucketLabel = (b: Bucket) => b.replace('-', '–');
