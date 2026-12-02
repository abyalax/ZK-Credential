export interface Summary {
  readonly n: number;
  readonly mean: number;
  readonly median: number;
  /** Sample standard deviation (n - 1); 0 when there is a single value. */
  readonly std: number;
  /** 95th percentile, linear interpolation between closest ranks (R type 7). */
  readonly p95: number;
  readonly min: number;
  readonly max: number;
}

/** Percentile `q` in [0, 1] of an ascending-sorted sample, linear interpolation (R type 7). */
export const percentile = (sorted: readonly number[], q: number): number => {
  if (sorted.length === 0) throw new RangeError('Cannot take a percentile of an empty sample');
  const position = (sorted.length - 1) * q;
  const lower = Math.floor(position);
  const upper = Math.ceil(position);
  const low = sorted[lower] ?? 0;
  const high = sorted[upper] ?? 0;
  return low + (high - low) * (position - lower);
};

export const summarize = (values: readonly number[]): Summary => {
  if (values.length === 0) throw new RangeError('Cannot summarize an empty sample');
  const sorted = [...values].sort((a, b) => a - b);
  const n = sorted.length;
  const mean = sorted.reduce((sum, value) => sum + value, 0) / n;
  const middle = Math.floor(n / 2);
  const median = n % 2 === 0 ? ((sorted[middle - 1] ?? 0) + (sorted[middle] ?? 0)) / 2 : (sorted[middle] ?? 0);
  const variance = n > 1 ? sorted.reduce((sum, value) => sum + (value - mean) ** 2, 0) / (n - 1) : 0;
  return {
    n,
    mean,
    median,
    std: Math.sqrt(variance),
    p95: percentile(sorted, 0.95),
    min: sorted[0] ?? 0,
    max: sorted[n - 1] ?? 0,
  };
};

/** Small seeded PRNG (mulberry32), so shuffles and bootstrap intervals are reproducible. */
export const mulberry32 = (seed: number): (() => number) => {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};
