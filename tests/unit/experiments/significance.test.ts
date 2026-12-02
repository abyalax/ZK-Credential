import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { buildSignificance, buildStability } from '../../../experiments/analysis/significance.js';
import type { WorkerResult } from '../../../experiments/benchmarks/worker.js';

const REPORT = join(import.meta.dirname, '../../../experiments/results/2026-11-22-081902/gas/p6-benchmark.json');
const raw = (JSON.parse(readFileSync(REPORT, 'utf8')) as { raw: WorkerResult[] }).raw;

describe('P6 significance on the committed run', () => {
  const rows = buildSignificance(raw);
  const find = (metric: string, step: string) => rows.find((row) => row.metric === metric && row.step === step);

  it('trusts the signature-in-circuit step: every B2 run is slower than every B1 run', () => {
    const row = find('prove', 'B1 -> B2');
    expect(row?.reliable).toBe(true);
    expect(row?.distinguishable).toBe(true);
    expect(row?.cliffsDelta).toBe(1);
  });

  it('does not let a drifting run turn B3 -> B4 (+2 constraints) into a "significant" speed-up', () => {
    const row = find('prove', 'B3 -> B4');
    expect(row?.distinguishable).toBe(true);
    expect(row?.reliable).toBe(false);
    expect(find('prove', 'B2 -> B3')?.reliable).toBe(false);
  });

  it('flags B3 and B4 prove times as unstable', () => {
    const unstable = buildStability(raw)
      .filter((row) => row.metric === 'prove' && row.unstable)
      .map((row) => row.configuration);
    expect(unstable).toContain('B3');
    expect(unstable).toContain('B4');
  });

  it('applies Holm only inside the ablation family', () => {
    for (const row of rows.filter((item) => item.family === 'context')) expect(row.pAdjusted).toBe(row.pValue);
    for (const row of rows.filter((item) => item.family === 'ablation')) expect(row.pAdjusted).toBeGreaterThanOrEqual(row.pValue);
  });
});
