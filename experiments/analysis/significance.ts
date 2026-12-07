/**
 * P6.3 (statistics): per-step significance and run stability, from the raw samples of one report.
 * Pure: `buildSignificance` takes the `raw` array of `p6-benchmark*.json` and returns tables.
 */

import { percentile } from '../benchmarks/stats.js';
import type { WorkerResult } from '../benchmarks/worker.js';
import {
  bootstrapMedianDifference,
  type CliffMagnitude,
  cliffsDelta,
  halfShift,
  holmAdjust,
  lag1Autocorrelation,
  mannWhitneyU,
} from './inference.js';

export type Metric = 'prove' | 'verify';

/** The three ablation steps form one family for the multiple-comparison correction. */
const ABLATION_STEPS: readonly (readonly [string, string])[] = [
  ['B1', 'B2'],
  ['B2', 'B3'],
  ['B3', 'B4'],
];
const OTHER_STEPS: readonly (readonly [string, string])[] = [
  ['B1', 'B4'],
  ['A', 'B4'],
  ['SD', 'B4'],
];

export interface SignificanceRow {
  readonly metric: Metric;
  readonly step: string;
  readonly family: 'ablation' | 'context';
  readonly medianDeltaMs: number;
  readonly ciLo: number;
  readonly ciHi: number;
  readonly pValue: number;
  /** Holm-adjusted within the ablation family; equal to `pValue` for context rows. */
  readonly pAdjusted: number;
  readonly cliffsDelta: number;
  readonly magnitude: CliffMagnitude;
  /** The 95% interval of the median difference excludes 0 and the adjusted p is below 0.05. */
  readonly distinguishable: boolean;
  /**
   * False when either configuration's samples drift during the run (see `StabilityRow.unstable`)
   * and the two samples overlap. The tests assume interchangeable samples, so a "distinguishable"
   * result is then not evidence about the circuit: it can be the machine changing state between two
   * blocks of runs. Complete separation (|Cliff's delta| = 1, every run of one configuration slower
   * than every run of the other) stays reliable, because drift inside one block cannot reorder them.
   */
  readonly reliable: boolean;
}

export interface StabilityRow {
  readonly configuration: string;
  readonly metric: Metric;
  readonly n: number;
  readonly median: number;
  readonly p95: number;
  readonly lag1: number;
  readonly halfShift: number;
  /** |half shift| > 25% or lag-1 autocorrelation > 0.5: samples are not interchangeable draws. */
  readonly unstable: boolean;
}

const samples = (raw: readonly WorkerResult[], configuration: string, metric: Metric): readonly number[] | undefined => {
  const result = raw.find((item) => item.configuration === configuration);
  if (result === undefined) return;
  return metric === 'prove' ? result.proveMs : result.verifyMs;
};

const compare = (raw: readonly WorkerResult[], metric: Metric, [from, to]: readonly [string, string]) => {
  const a = samples(raw, from, metric);
  const b = samples(raw, to, metric);
  if (!(a && b)) return;
  const interval = bootstrapMedianDifference(a, b);
  const test = mannWhitneyU(a, b);
  const effect = cliffsDelta(a, b);
  return { step: `${from} -> ${to}`, interval, p: test.pValue, effect };
};

/** Unstable if either side of a step drifts and the samples overlap; computed from the same raw samples. */
const stepIsReliable = (raw: readonly WorkerResult[], metric: Metric, step: string, delta: number): boolean => {
  if (Math.abs(delta) === 1) return true;
  const unstable = new Set(
    buildStability(raw)
      .filter((row) => row.metric === metric && row.unstable)
      .map((row) => row.configuration),
  );
  return step.split(' -> ').every((configuration) => !unstable.has(configuration));
};

export const buildSignificance = (raw: readonly WorkerResult[]): SignificanceRow[] =>
  (['prove', 'verify'] as const).flatMap((metric) => {
    const ablation = ABLATION_STEPS.flatMap((pair) => compare(raw, metric, pair) ?? []);
    const adjusted = holmAdjust(ablation.map((row) => row.p));
    const context = OTHER_STEPS.flatMap((pair) => compare(raw, metric, pair) ?? []);
    const toRow = (
      comparison: NonNullable<ReturnType<typeof compare>>,
      family: SignificanceRow['family'],
      pAdjusted: number,
    ) => ({
      metric,
      step: comparison.step,
      family,
      medianDeltaMs: comparison.interval.estimate,
      ciLo: comparison.interval.lo,
      ciHi: comparison.interval.hi,
      pValue: comparison.p,
      pAdjusted,
      cliffsDelta: comparison.effect.delta,
      magnitude: comparison.effect.magnitude,
      distinguishable: (comparison.interval.lo > 0 || comparison.interval.hi < 0) && pAdjusted < 0.05,
      reliable: stepIsReliable(raw, metric, comparison.step, comparison.effect.delta),
    });
    return [
      ...ablation.map((comparison, index) => toRow(comparison, 'ablation', adjusted[index] ?? 1)),
      ...context.map((comparison) => toRow(comparison, 'context', comparison.p)),
    ];
  });

export const buildStability = (raw: readonly WorkerResult[]): StabilityRow[] =>
  raw.flatMap((result) =>
    (['prove', 'verify'] as const).map((metric) => {
      const series = metric === 'prove' ? result.proveMs : result.verifyMs;
      const sorted = [...series].sort((a, b) => a - b);
      const shift = halfShift(series);
      const lag1 = lag1Autocorrelation(series);
      return {
        configuration: result.configuration,
        metric,
        n: series.length,
        median: percentile(sorted, 0.5),
        p95: percentile(sorted, 0.95),
        lag1,
        halfShift: shift,
        unstable: Math.abs(shift) > 0.25 || lag1 > 0.5,
      };
    }),
  );

const fixed = (value: number, digits = 2): string => value.toFixed(digits);
const formatP = (value: number): string => (value < 0.0001 ? '<0.0001' : value.toFixed(4));

export const significanceCsv = (rows: readonly SignificanceRow[]): string =>
  `${[
    'metric,step,family,median_delta_ms,ci95_lo,ci95_hi,p_value,p_holm,cliffs_delta,magnitude,distinguishable,reliable',
    ...rows.map((row) =>
      [
        row.metric,
        row.step,
        row.family,
        fixed(row.medianDeltaMs),
        fixed(row.ciLo),
        fixed(row.ciHi),
        row.pValue.toPrecision(4),
        row.pAdjusted.toPrecision(4),
        fixed(row.cliffsDelta, 3),
        row.magnitude,
        row.distinguishable,
        row.reliable,
      ].join(','),
    ),
  ].join('\n')}\n`;

export const stabilityCsv = (rows: readonly StabilityRow[]): string =>
  `${[
    'configuration,metric,n,median_ms,p95_ms,lag1_autocorrelation,half_shift,unstable',
    ...rows.map((row) =>
      [
        row.configuration,
        row.metric,
        row.n,
        fixed(row.median),
        fixed(row.p95),
        fixed(row.lag1, 3),
        fixed(row.halfShift, 3),
        row.unstable,
      ].join(','),
    ),
  ].join('\n')}\n`;

const verdict = (row: SignificanceRow): string => {
  if (!row.reliable) return 'unreliable (unstable samples)';
  return row.distinguishable ? 'distinguishable' : 'not distinguishable';
};

export const significanceMarkdown = (significance: readonly SignificanceRow[], stability: readonly StabilityRow[]): string =>
  [
    '# P6 statistics',
    '',
    'Median difference with a 95% percentile-bootstrap interval (10,000 resamples, seeded), two-sided',
    'Mann-Whitney U (normal approximation), Holm correction over the three ablation steps per metric, and',
    "Cliff's delta (positive: the second configuration is slower).",
    '',
    '## Step significance',
    '',
    '| Metric | Step | Family | Median Δ (ms) | 95% CI | p | p (Holm) | Cliff δ | Verdict |',
    '| --- | --- | --- | --- | --- | --- | --- | --- | --- |',
    ...significance.map(
      (row) =>
        `| ${row.metric} | ${row.step} | ${row.family} | ${fixed(row.medianDeltaMs)} | [${fixed(row.ciLo)}, ${fixed(row.ciHi)}] | ${formatP(row.pValue)} | ${formatP(row.pAdjusted)} | ${fixed(row.cliffsDelta, 2)} (${row.magnitude}) | ${verdict(row)} |`,
    ),
    '',
    '## Run stability',
    '',
    'Mann-Whitney and the bootstrap assume interchangeable samples. A large half shift or a high lag-1',
    'autocorrelation means the machine changed state during the run, so the p-values above describe that',
    'state change as much as the circuit. Treat rows marked unstable as indicative only.',
    '',
    '| Config | Metric | n | Median (ms) | p95 (ms) | Lag-1 | Half shift | Unstable |',
    '| --- | --- | --- | --- | --- | --- | --- | --- |',
    ...stability.map(
      (row) =>
        `| ${row.configuration} | ${row.metric} | ${row.n} | ${fixed(row.median)} | ${fixed(row.p95)} | ${fixed(row.lag1, 2)} | ${fixed(row.halfShift * 100, 0)}% | ${row.unstable ? 'yes' : 'no'} |`,
    ),
    '',
  ].join('\n');
