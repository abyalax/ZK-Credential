/**
 * Inference for the P6 benchmark: the harness reported mean, median and std only, so a difference
 * such as B2 -> B3 -> B4 could not be told apart from noise. Everything here is pure and seeded, so
 * the same raw data always gives the same table.
 */
import { mulberry32, percentile } from '../benchmarks/stats.js';

const sortAscending = (values: readonly number[]): number[] => [...values].sort((a, b) => a - b);
const medianOf = (values: readonly number[]): number => percentile(sortAscending(values), 0.5);

export { mulberry32 };

export interface Interval {
  readonly estimate: number;
  readonly lo: number;
  readonly hi: number;
}

const resample = (values: readonly number[], random: () => number): number[] =>
  Array.from({ length: values.length }, () => values[Math.floor(random() * values.length)] ?? 0);

/** Percentile-bootstrap confidence interval of `median(b) - median(a)`. */
export const bootstrapMedianDifference = (
  a: readonly number[],
  b: readonly number[],
  { resamples = 10_000, seed = 20_261_202, confidence = 0.95 } = {},
): Interval => {
  const random = mulberry32(seed);
  const differences = Array.from({ length: resamples }, () => medianOf(resample(b, random)) - medianOf(resample(a, random)));
  const sorted = sortAscending(differences);
  const tail = (1 - confidence) / 2;
  return { estimate: medianOf(b) - medianOf(a), lo: percentile(sorted, tail), hi: percentile(sorted, 1 - tail) };
};

/** Complementary error function, fractional error below 1.2e-7 (Numerical Recipes erfcc). */
const erfc = (x: number): number => {
  const z = Math.abs(x);
  const t = 1 / (1 + 0.5 * z);
  const polynomial = [0.17087277, -0.82215223, 1.48851587, -1.13520398].reduce((acc, coefficient) => acc * t + coefficient, 0);
  const inner = 1.00002368 + t * (0.37409196 + t * (0.09678418 + t * (-0.18628806 + t * (0.27886807 + t * polynomial))));
  const result = t * Math.exp(-z * z - 1.26551223 + t * inner);
  return x >= 0 ? result : 2 - result;
};

export interface MannWhitney {
  /** U statistic of the first sample, as scipy reports it. */
  readonly u: number;
  readonly z: number;
  /** Two-sided p-value, normal approximation with tie and continuity corrections. */
  readonly pValue: number;
}

/** Mann-Whitney U test (two-sided, asymptotic). Matches `scipy.stats.mannwhitneyu(method="asymptotic")`. */
export const mannWhitneyU = (a: readonly number[], b: readonly number[]): MannWhitney => {
  const n1 = a.length;
  const n2 = b.length;
  const pooled = [...a.map((value) => ({ value, first: true })), ...b.map((value) => ({ value, first: false }))].sort(
    (x, y) => x.value - y.value,
  );
  const ranks = new Array<number>(pooled.length).fill(0);
  let tieTerm = 0;
  for (let start = 0; start < pooled.length; ) {
    let end = start;
    while (end + 1 < pooled.length && pooled[end + 1]?.value === pooled[start]?.value) end += 1;
    const size = end - start + 1;
    for (let index = start; index <= end; index += 1) ranks[index] = (start + end) / 2 + 1;
    tieTerm += size ** 3 - size;
    start = end + 1;
  }
  const rankSum = pooled.reduce((sum, item, index) => sum + (item.first ? (ranks[index] ?? 0) : 0), 0);
  const u = rankSum - (n1 * (n1 + 1)) / 2;
  const mean = (n1 * n2) / 2;
  const n = n1 + n2;
  const variance = ((n1 * n2) / 12) * (n + 1 - tieTerm / (n * (n - 1)));
  if (variance === 0) return { u, z: 0, pValue: 1 };
  const z = (Math.abs(u - mean) - 0.5) / Math.sqrt(variance);
  return { u, z, pValue: Math.min(1, erfc(z / Math.SQRT2)) };
};

export type CliffMagnitude = 'negligible' | 'small' | 'medium' | 'large';

/** Cliff's delta, `P(b > a) - P(b < a)`: positive when `b` tends to be larger than `a`. */
export const cliffsDelta = (a: readonly number[], b: readonly number[]): { delta: number; magnitude: CliffMagnitude } => {
  let greater = 0;
  let less = 0;
  for (const x of a) {
    for (const y of b) {
      if (y > x) greater += 1;
      else if (y < x) less += 1;
    }
  }
  const delta = (greater - less) / (a.length * b.length);
  const size = Math.abs(delta);
  let magnitude: CliffMagnitude = 'large';
  if (size < 0.147) magnitude = 'negligible';
  else if (size < 0.33) magnitude = 'small';
  else if (size < 0.474) magnitude = 'medium';
  return { delta, magnitude };
};

/** Holm-Bonferroni adjusted p-values, returned in the input order. */
export const holmAdjust = (pValues: readonly number[]): number[] => {
  const order = pValues.map((p, index) => ({ p, index })).sort((x, y) => x.p - y.p);
  const adjusted = new Array<number>(pValues.length).fill(1);
  let running = 0;
  order.forEach(({ p, index }, rank) => {
    running = Math.max(running, Math.min(1, (pValues.length - rank) * p));
    adjusted[index] = running;
  });
  return adjusted;
};

/** Lag-1 autocorrelation of a series in run order; near 0 for independent samples. */
export const lag1Autocorrelation = (series: readonly number[]): number => {
  const n = series.length;
  if (n < 3) return 0;
  const mean = series.reduce((sum, value) => sum + value, 0) / n;
  const denominator = series.reduce((sum, value) => sum + (value - mean) ** 2, 0);
  if (denominator === 0) return 0;
  const numerator = series.slice(1).reduce((sum, value, index) => sum + (value - mean) * ((series[index] ?? 0) - mean), 0);
  return numerator / denominator;
};

/** Median of the second half over the median of the first half, minus 1: a regime shift during the run. */
export const halfShift = (series: readonly number[]): number => {
  const middle = Math.floor(series.length / 2);
  const first = medianOf(series.slice(0, middle));
  return first === 0 ? 0 : medianOf(series.slice(middle)) / first - 1;
};
