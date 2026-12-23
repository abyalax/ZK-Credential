import type { DisclosurePolicy, GpaKnowledge } from '@zk-credential/core/src/domain/index.js';
import {
  anonymitySetSize,
  createDisclosurePolicy,
  evaluateDisclosure,
  formatDisclosureRejection,
  GPA_MAX,
  GPA_MIN,
  INITIAL_GPA_KNOWLEDGE,
  leakedBits,
  narrowKnowledge,
} from '@zk-credential/core/src/domain/index.js';
import { describe, expect, it } from 'vitest';

const policy = (thresholdStep: number, minAnonymitySet: number): DisclosurePolicy => {
  const result = createDisclosurePolicy({ thresholdStep, minAnonymitySet });
  if (!result.ok) throw new Error(result.error);
  return result.value;
};

/** Bisecting adversary: asks the midpoint of the remaining range until it is refused or knows the GPA. */
const bisect = (gpa: number, rules?: DisclosurePolicy) => {
  let knowledge: GpaKnowledge = INITIAL_GPA_KNOWLEDGE;
  let answered = 0;
  while (anonymitySetSize(knowledge) > 1) {
    const mid = Math.ceil((knowledge.lo + knowledge.hi + 1) / 2);
    const threshold = rules ? Math.ceil(mid / rules.thresholdStep) * rules.thresholdStep : mid;
    if (rules && !evaluateDisclosure({ policy: rules, knowledge, threshold }).ok) break;
    knowledge = narrowKnowledge(knowledge, threshold, gpa >= threshold);
    answered += 1;
  }
  return { knowledge, answered };
};

/**
 * Clairvoyant upper bound: it knows the GPA and applies the most informative allowed threshold each
 * step, so a guarantee that holds against it holds against every real adversary.
 */
const exhaust = (gpa: number, rules: DisclosurePolicy): GpaKnowledge => {
  let knowledge: GpaKnowledge = INITIAL_GPA_KNOWLEDGE;
  while (true) {
    let best: GpaKnowledge | undefined;
    for (let threshold = GPA_MIN; threshold <= GPA_MAX; threshold += 1) {
      if (!evaluateDisclosure({ policy: rules, knowledge, threshold }).ok) continue;
      const next = narrowKnowledge(knowledge, threshold, gpa >= threshold);
      if (anonymitySetSize(next) < anonymitySetSize(best ?? knowledge)) best = next;
    }
    if (!best) return knowledge;
    knowledge = best;
  }
};

describe('threshold-oracle leakage (the gap)', () => {
  it('lets a bisecting verifier recover every GPA exactly in at most 9 requests when nothing limits it', () => {
    for (let gpa = GPA_MIN; gpa <= GPA_MAX; gpa += 1) {
      const { knowledge, answered } = bisect(gpa);
      expect(knowledge).toEqual({ lo: gpa, hi: gpa });
      expect(answered).toBeLessThanOrEqual(Math.ceil(Math.log2(GPA_MAX - GPA_MIN + 1)));
    }
  });

  it('measures leakage in bits', () => {
    expect(leakedBits(INITIAL_GPA_KNOWLEDGE)).toBe(0);
    expect(leakedBits({ lo: 375, hi: 375 })).toBeCloseTo(Math.log2(401), 10);
  });
});

describe('disclosure policy', () => {
  it('validates its parameters', () => {
    expect(createDisclosurePolicy({ thresholdStep: 0, minAnonymitySet: 1 })).toEqual({
      ok: false,
      error: 'INVALID_THRESHOLD_STEP',
    });
    expect(createDisclosurePolicy({ thresholdStep: 2.5, minAnonymitySet: 1 })).toEqual({
      ok: false,
      error: 'INVALID_THRESHOLD_STEP',
    });
    expect(createDisclosurePolicy({ thresholdStep: 1, minAnonymitySet: 0 })).toEqual({
      ok: false,
      error: 'INVALID_MIN_ANONYMITY_SET',
    });
    expect(createDisclosurePolicy({ thresholdStep: 1, minAnonymitySet: 402 }).ok).toBe(false);
    expect(createDisclosurePolicy({ thresholdStep: 25, minAnonymitySet: 50 }).ok).toBe(true);
  });

  it('rejects thresholds off the grid', () => {
    const result = evaluateDisclosure({ policy: policy(25, 1), knowledge: INITIAL_GPA_KNOWLEDGE, threshold: 310 });
    expect(result).toEqual({ ok: false, error: 'THRESHOLD_NOT_ON_GRID' });
  });

  it('refuses a request when one possible answer would shrink the anonymity set below the minimum', () => {
    const rules = policy(1, 50);
    expect(evaluateDisclosure({ policy: rules, knowledge: INITIAL_GPA_KNOWLEDGE, threshold: 350 }).ok).toBe(true);
    expect(evaluateDisclosure({ policy: rules, knowledge: INITIAL_GPA_KNOWLEDGE, threshold: 360 })).toEqual({
      ok: false,
      error: 'DISCLOSURE_BUDGET_EXHAUSTED',
    });
    expect(evaluateDisclosure({ policy: rules, knowledge: INITIAL_GPA_KNOWLEDGE, threshold: 40 })).toEqual({
      ok: false,
      error: 'DISCLOSURE_BUDGET_EXHAUSTED',
    });
  });

  it('always allows answers that add no information', () => {
    const rules = policy(1, 401);
    expect(evaluateDisclosure({ policy: rules, knowledge: INITIAL_GPA_KNOWLEDGE, threshold: 0 }).ok).toBe(true);
    expect(evaluateDisclosure({ policy: rules, knowledge: { lo: 300, hi: 400 }, threshold: 250 }).ok).toBe(true);
    expect(evaluateDisclosure({ policy: rules, knowledge: { lo: 300, hi: 400 }, threshold: 300 }).ok).toBe(true);
  });
});

describe('disclosure policy against adversaries', () => {
  it('keeps every GPA inside an anonymity set of at least the minimum against an exhaustive adversary', () => {
    for (const rules of [policy(1, 50), policy(25, 50), policy(5, 25)]) {
      for (let gpa = GPA_MIN; gpa <= GPA_MAX; gpa += 1) {
        const knowledge = exhaust(gpa, rules);
        expect(anonymitySetSize(knowledge)).toBeGreaterThanOrEqual(rules.minAnonymitySet);
        expect(knowledge.lo).toBeLessThanOrEqual(gpa);
        expect(knowledge.hi).toBeGreaterThanOrEqual(gpa);
      }
    }
  });

  it('stops the bisecting verifier of the gap above', () => {
    const rules = policy(25, 50);
    for (let gpa = GPA_MIN; gpa <= GPA_MAX; gpa += 1) {
      expect(anonymitySetSize(bisect(gpa, rules).knowledge)).toBeGreaterThanOrEqual(50);
    }
  });

  it('decides without the GPA: the same request gets the same answer for every holder', () => {
    const rules = policy(1, 50);
    const outcome = evaluateDisclosure({ policy: rules, knowledge: { lo: 100, hi: 400 }, threshold: 380 });
    expect(outcome).toEqual({ ok: false, error: 'DISCLOSURE_BUDGET_EXHAUSTED' });
  });

  it('throws when an answer contradicts the recorded knowledge', () => {
    expect(() => narrowKnowledge({ lo: 300, hi: 400 }, 200, false)).toThrow(RangeError);
    expect(() => narrowKnowledge({ lo: 100, hi: 200 }, 300, true)).toThrow(RangeError);
  });
});

describe('formatDisclosureRejection', () => {
  it('formats THRESHOLD_NOT_ON_GRID with a clear message', () => {
    const message = formatDisclosureRejection('THRESHOLD_NOT_ON_GRID');
    expect(message).toContain('threshold');
    expect(message).toContain('step');
  });

  it('formats DISCLOSURE_BUDGET_EXHAUSTED with tradeoff explanation and disable hints', () => {
    const message = formatDisclosureRejection('DISCLOSURE_BUDGET_EXHAUSTED');
    expect(message).toContain('Disclosure budget exhausted');
    expect(message).toContain('Tradeoff');
    expect(message).toContain('protects your GPA');
    expect(message).toContain('adaptive queries');
    expect(message).toContain('ZK_FEATURES');
    expect(message).toContain('features.config.json');
    expect(message).toContain('Warning');
  });
});
