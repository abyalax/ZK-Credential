import { describe, expect, it } from 'vitest';
import { executePlan, mergeRounds, planRounds, shuffled } from '../../../experiments/benchmarks/isolated.js';
import type { WorkerResult } from '../../../experiments/benchmarks/worker.js';

const result = (configuration: string, runs: number, base: number, peak: number): WorkerResult => ({
  configuration,
  runs,
  warmup: 1,
  constraints: null,
  proofBytes: 1,
  payloadBytes: 1,
  rssBeforeSetupMb: 100,
  peakRssMb: peak,
  issueMs: Array.from({ length: runs }, () => 1),
  proveMs: Array.from({ length: runs }, (_, index) => base + index),
  verifyMs: Array.from({ length: runs }, () => 2),
  features: { profile: 'core', enabled: [] },
});

describe('interleaved benchmark plan', () => {
  it('shuffles reproducibly for a seed and keeps every configuration in every round', () => {
    const ids = ['A', 'B1', 'B2', 'B3', 'B4', 'SD'];
    expect(shuffled(ids, 7)).toEqual(shuffled(ids, 7));
    const plan = planRounds(ids, 30, 3, 7);
    expect(plan.runsPerRound).toBe(10);
    for (const order of plan.order) expect([...order].sort()).toEqual([...ids].sort());
    expect(new Set(plan.order.map((order) => order.join())).size).toBeGreaterThan(1);
  });

  it('rejects a run count that the rounds cannot divide', () => {
    expect(() => planRounds(['A'], 30, 4, 1)).toThrow(RangeError);
  });

  it('merges rounds in order, tags samples with their round and takes the median peak memory', () => {
    const merged = mergeRounds([result('B1', 2, 10, 400), result('B1', 2, 20, 500), result('B1', 2, 30, 450)]);
    expect(merged.runs).toBe(6);
    expect(merged.proveMs).toEqual([10, 11, 20, 21, 30, 31]);
    expect(merged.round).toEqual([1, 1, 2, 2, 3, 3]);
    expect(merged.peakRssMb).toBe(450);
  });

  it('runs one configuration at a time, never two at once', async () => {
    let active = 0;
    let maxActive = 0;
    const visited: string[] = [];
    const plan = planRounds(['A', 'B1', 'B2'], 4, 2, 3);
    const results = await executePlan({
      plan,
      warmup: 1,
      log: () => undefined,
      run: async (id, runs, _warmup, _allowFeatures) => {
        active += 1;
        maxActive = Math.max(maxActive, active);
        visited.push(id);
        await new Promise((resolve) => setTimeout(resolve, 2));
        active -= 1;
        return result(id, runs, 1, 100);
      },
    });
    expect(maxActive).toBe(1);
    expect(visited).toHaveLength(6);
    expect(results.map((item) => item.configuration).sort()).toEqual(['A', 'B1', 'B2']);
    expect(results.every((item) => item.runs === 4 && item.round?.length === 4)).toBe(true);
  });
});
