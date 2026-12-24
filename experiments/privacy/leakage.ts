import type { DisclosurePolicy, GpaKnowledge } from '@zk-credential/core/src/domain/index.js';
import {
  anonymitySetSize,
  evaluateDisclosure,
  GPA_MAX,
  GPA_MIN,
  INITIAL_GPA_KNOWLEDGE,
  leakedBits,
  narrowKnowledge,
} from '@zk-credential/core/src/domain/index.js';

/** `undefined` policy = today's behaviour: every threshold is answered. */
export type Rules = DisclosurePolicy | undefined;

export interface AdversaryRun {
  readonly gpa: number;
  readonly answered: number;
  readonly knowledge: GpaKnowledge;
}

const allowed = (rules: Rules, knowledge: GpaKnowledge, threshold: number): boolean =>
  rules === undefined || evaluateDisclosure({ policy: rules, knowledge, threshold }).ok;

/** Repeats one adversary step until it has no allowed question left, counting the answers it gets. */
const adaptiveRun = (gpa: number, nextKnowledge: (knowledge: GpaKnowledge) => GpaKnowledge | undefined): AdversaryRun => {
  let knowledge = INITIAL_GPA_KNOWLEDGE;
  let answered = 0;
  for (;;) {
    const next = nextKnowledge(knowledge);
    if (!next) return { gpa, answered, knowledge };
    knowledge = next;
    answered += 1;
  }
};

/**
 * Realistic adaptive adversary: it does not know the GPA. At every step it asks the allowed
 * threshold that splits the remaining range most evenly (the best strategy against an unknown GPA)
 * and stops when every remaining request is refused or adds nothing. Without a policy this is plain
 * bisection and needs `ceil(log2(401)) = 9` requests. Verifiers that pool transcripts are the same
 * adversary, because the model counts answers per credential, not per verifier.
 */
export const bisectionAdversary = (gpa: number, rules: Rules): AdversaryRun =>
  adaptiveRun(gpa, (knowledge) => {
    let bestThreshold: number | undefined;
    let bestWorstCase = anonymitySetSize(knowledge);
    for (let threshold = knowledge.lo + 1; threshold <= knowledge.hi; threshold += 1) {
      if (!allowed(rules, knowledge, threshold)) continue;
      const worstCase = Math.max(threshold - knowledge.lo, knowledge.hi - threshold + 1);
      if (worstCase < bestWorstCase) {
        bestWorstCase = worstCase;
        bestThreshold = threshold;
      }
    }
    return bestThreshold === undefined ? undefined : narrowKnowledge(knowledge, bestThreshold, gpa >= bestThreshold);
  });

/**
 * Upper bound on leakage: a clairvoyant adversary that knows the GPA and so always asks the single
 * most informative allowed threshold. No real verifier can do better, so a minimum anonymity set that
 * holds against it holds against every adversary.
 */
export const clairvoyantAdversary = (gpa: number, rules: Rules): AdversaryRun =>
  adaptiveRun(gpa, (knowledge) => {
    let best: GpaKnowledge | undefined;
    for (let threshold = GPA_MIN; threshold <= GPA_MAX; threshold += 1) {
      if (!allowed(rules, knowledge, threshold)) continue;
      const next = narrowKnowledge(knowledge, threshold, gpa >= threshold);
      if (anonymitySetSize(next) < anonymitySetSize(best ?? knowledge)) best = next;
    }
    return best;
  });

export interface LeakageRow {
  readonly thresholdStep: number | 'none';
  readonly minAnonymitySet: number | 'none';
  /** Bisection adversary: share of the 401 GPA values pinned down exactly. */
  readonly exactlyIdentified: number;
  readonly meanFinalSet: number;
  readonly minFinalSet: number;
  readonly meanLeakedBits: number;
  /** Most requests the bisection adversary got answered. */
  readonly maxAnsweredRequests: number;
  /** Clairvoyant upper bound: smallest anonymity set any adversary can reach, over all 401 GPAs. */
  readonly clairvoyantMinSet: number;
  /** Share of grid thresholds a verifier can ask first on a fresh credential. */
  readonly usableFirstRequest: number;
  /** Which common policy thresholds (2.00, 2.50, 3.00, 3.50, 3.75) can still be proven on a fresh credential. */
  readonly commonThresholdsServed: readonly number[];
}

const COMMON_THRESHOLDS = [200, 250, 300, 350, 375] as const;

export const measurePolicy = (rules: Rules): LeakageRow => {
  const runs: AdversaryRun[] = [];
  const bound: number[] = [];
  for (let gpa = GPA_MIN; gpa <= GPA_MAX; gpa += 1) {
    runs.push(bisectionAdversary(gpa, rules));
    bound.push(anonymitySetSize(clairvoyantAdversary(gpa, rules).knowledge));
  }

  const sizes = runs.map((run) => anonymitySetSize(run.knowledge));
  const grid: number[] = [];
  for (let threshold = GPA_MIN; threshold <= GPA_MAX; threshold += 1) {
    if (rules === undefined || threshold % rules.thresholdStep === 0) grid.push(threshold);
  }
  const usable = grid.filter((threshold) => allowed(rules, INITIAL_GPA_KNOWLEDGE, threshold));
  const mean = (values: readonly number[]) => values.reduce((sum, value) => sum + value, 0) / values.length;

  return {
    thresholdStep: rules?.thresholdStep ?? 'none',
    minAnonymitySet: rules?.minAnonymitySet ?? 'none',
    exactlyIdentified: sizes.filter((size) => size === 1).length / sizes.length,
    meanFinalSet: mean(sizes),
    minFinalSet: Math.min(...sizes),
    meanLeakedBits: mean(runs.map((run) => leakedBits(run.knowledge))),
    maxAnsweredRequests: Math.max(...runs.map((run) => run.answered)),
    clairvoyantMinSet: Math.min(...bound),
    usableFirstRequest: usable.length / grid.length,
    commonThresholdsServed: COMMON_THRESHOLDS.filter((threshold) => usable.includes(threshold)),
  };
};

export const POLICY_GRID: readonly Rules[] = [
  undefined,
  ...[1, 5, 25].flatMap((thresholdStep) =>
    [10, 25, 50, 100].map((minAnonymitySet): DisclosurePolicy => ({ thresholdStep, minAnonymitySet })),
  ),
];
