import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  bootstrapMedianDifference,
  cliffsDelta,
  halfShift,
  holmAdjust,
  lag1Autocorrelation,
  mannWhitneyU,
  mulberry32,
} from '../../../experiments/analysis/inference.js';
import { percentile, summarize } from '../../../experiments/benchmarks/stats.js';

/** Reference values below come from scipy 1.x / numpy, computed independently of this code. */
const A = [1.1, 2.2, 2.2, 3.3, 4.4, 5.0];
const B = [2.2, 3.3, 6.1, 7.2, 8.3, 9.4, 3.3];

const RAW = join(import.meta.dirname, '../../../experiments/results/2026-11-22-081902/gas/p6-benchmark-raw.csv');
const prove = (configuration: string): number[] =>
  readFileSync(RAW, 'utf8')
    .trim()
    .split('\n')
    .slice(1)
    .map((line) => line.split(','))
    .filter((cells) => cells[0] === configuration)
    .map((cells) => Number(cells[2]));

describe('percentiles', () => {
  it('matches numpy linear interpolation', () => {
    expect(summarize(Array.from({ length: 30 }, (_, i) => i + 1)).p95).toBeCloseTo(28.55, 10);
    expect(percentile([1, 2, 3, 7, 10], 0.95)).toBeCloseTo(9.4, 10);
    expect(() => percentile([], 0.5)).toThrow(RangeError);
  });
});

describe('Mann-Whitney U', () => {
  it('matches scipy on a sample with ties', () => {
    const result = mannWhitneyU(A, B);
    expect(result.u).toBe(9);
    expect(result.pValue).toBeCloseTo(0.09667054340670089, 6);
  });

  it('matches scipy on the committed P6 prove times (B2 vs B3, B3 vs B4)', () => {
    expect(mannWhitneyU(prove('B2'), prove('B3')).pValue).toBeCloseTo(2.87897208006701e-6, 10);
    expect(mannWhitneyU(prove('B3'), prove('B4')).pValue).toBeCloseTo(0.0162848089481173, 6);
  });

  it('returns p = 1 for identical constant samples', () => {
    expect(mannWhitneyU([1, 1, 1], [1, 1, 1]).pValue).toBe(1);
  });
});

describe('effect size and corrections', () => {
  it("computes Cliff's delta with its magnitude label", () => {
    expect(cliffsDelta(A, B).delta).toBeCloseTo(0.5714285714285714, 10);
    expect(cliffsDelta(A, B).magnitude).toBe('large');
    expect(cliffsDelta([1, 2, 3], [1, 2, 3]).magnitude).toBe('negligible');
  });

  it('applies the Holm correction in input order', () => {
    expect(holmAdjust([0.01, 0.04, 0.03])).toEqual([0.03, 0.06, 0.06]);
  });
});

describe('time-series diagnostics', () => {
  it('computes lag-1 autocorrelation like numpy', () => {
    expect(lag1Autocorrelation([3, 5, 4, 8, 9, 7, 12, 11, 15, 14])).toBeCloseTo(0.5832904884318767, 10);
  });

  it('flags a regime shift inside one run', () => {
    expect(halfShift([100, 101, 99, 100, 200, 201, 199, 200])).toBeCloseTo(1, 1);
    expect(halfShift([100, 101, 99, 100, 100, 101, 99, 100])).toBeCloseTo(0, 1);
  });

  it('shows the committed B3 and B4 prove times shift during the run, which breaks the i.i.d. assumption', () => {
    expect(halfShift(prove('B3'))).toBeGreaterThan(0.25);
    expect(halfShift(prove('B4'))).toBeGreaterThan(0.25);
  });
});

describe('bootstrap', () => {
  it('is reproducible for a seed and brackets the difference of medians', () => {
    const first = bootstrapMedianDifference(prove('B2'), prove('B3'), { resamples: 2000 });
    const second = bootstrapMedianDifference(prove('B2'), prove('B3'), { resamples: 2000 });
    expect(first).toEqual(second);
    expect(first.lo).toBeLessThanOrEqual(first.estimate);
    expect(first.hi).toBeGreaterThanOrEqual(first.estimate);
    expect(first.lo).toBeGreaterThan(0);
  });

  it('has a deterministic PRNG', () => {
    const a = mulberry32(7);
    const b = mulberry32(7);
    expect([a(), a(), a()]).toEqual([b(), b(), b()]);
  });
});
