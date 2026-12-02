import { describe, expect, it } from 'vitest';
import { bisectionAdversary, measurePolicy } from '../../../experiments/privacy/leakage.js';

describe('P10 threshold-leakage experiment', () => {
  it('without a policy, bisection recovers every GPA exactly within 9 requests', () => {
    const row = measurePolicy(undefined);
    expect(row.exactlyIdentified).toBe(1);
    expect(row.maxAnsweredRequests).toBe(9);
    expect(row.meanLeakedBits).toBeCloseTo(Math.log2(401), 10);
  });

  it('a minimum anonymity set of 50 holds against bisection and against the clairvoyant bound', () => {
    const row = measurePolicy({ thresholdStep: 25, minAnonymitySet: 50 });
    expect(row.exactlyIdentified).toBe(0);
    expect(row.minFinalSet).toBeGreaterThanOrEqual(50);
    expect(row.clairvoyantMinSet).toBeGreaterThanOrEqual(50);
    expect(row.commonThresholdsServed).toEqual([200, 250, 300, 350]);
  });

  it('the adversary never ends outside the truth', () => {
    const run = bisectionAdversary(321, { thresholdStep: 1, minAnonymitySet: 25 });
    expect(run.knowledge.lo).toBeLessThanOrEqual(321);
    expect(run.knowledge.hi).toBeGreaterThanOrEqual(321);
  });
});
