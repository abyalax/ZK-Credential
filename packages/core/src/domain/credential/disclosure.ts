import type { Result } from '@zk-credential/shared/src/index.js';
import { err, ok } from '@zk-credential/shared/src/index.js';
import { GPA_MAX, GPA_MIN } from './gpa.js';

/**
 * Cumulative disclosure control for the threshold predicate "GPA >= T".
 *
 * One proof reveals one bit about the GPA. A verifier (or verifiers that pool their transcripts)
 * that may ask for any threshold can bisect the GPA range: with `GPA_MAX - GPA_MIN + 1 = 401` values,
 * `ceil(log2(401)) = 9` adaptive requests identify the GPA exactly, although each single proof
 * "reveals nothing but T". The helpers below bound what the answers can add up to.
 *
 * Threat model: the adversary sees every answer given for one credential, whichever verifier id it
 * was addressed to (verifier ids are free to mint, so a per-verifier budget would not hold). An
 * answer is either a proof (`gpa >= T`) or the holder's refusal because it cannot prove (`gpa < T`).
 *
 * The decision to answer depends only on this public knowledge and the requested threshold, never
 * on the GPA itself, so a refusal carries no extra information.
 */

/** What every verifier together can conclude about the GPA: `lo <= gpa <= hi`, inclusive, scaled by 100. */
export interface GpaKnowledge {
  readonly lo: number;
  readonly hi: number;
}

export const INITIAL_GPA_KNOWLEDGE: GpaKnowledge = { lo: GPA_MIN, hi: GPA_MAX };

/** Number of GPA values still possible: the anonymity set of the holder over the GPA domain. */
export const anonymitySetSize = (knowledge: GpaKnowledge): number => knowledge.hi - knowledge.lo + 1;

/** Information gained so far, in bits, relative to knowing nothing: `log2(401) - log2(size)`. */
export const leakedBits = (knowledge: GpaKnowledge): number =>
  Math.log2(anonymitySetSize(INITIAL_GPA_KNOWLEDGE)) - Math.log2(anonymitySetSize(knowledge));

/**
 * Knowledge after one answered request: a proof proves `gpa >= threshold`, a refusal because the
 * GPA is too low proves `gpa < threshold`. Throws when the answer contradicts the knowledge, which
 * means the ledger mixes credentials with different GPAs.
 */
export const narrowKnowledge = (knowledge: GpaKnowledge, threshold: number, satisfied: boolean): GpaKnowledge => {
  const next = satisfied
    ? { lo: Math.max(knowledge.lo, threshold), hi: knowledge.hi }
    : { lo: knowledge.lo, hi: Math.min(knowledge.hi, threshold - 1) };
  if (next.lo > next.hi) throw new RangeError('Answer contradicts the recorded GPA knowledge');
  return next;
};

export interface DisclosurePolicy {
  /** Requested thresholds must be multiples of this many scaled points (25 = 0.25). 1 accepts any threshold. */
  readonly thresholdStep: number;
  /**
   * Smallest anonymity set the verifiers' joint knowledge may shrink to (scaled points). 1 allows the
   * exact GPA to leak; 50 keeps the GPA hidden inside a window of at least 0.50 grade points.
   */
  readonly minAnonymitySet: number;
}

export type DisclosurePolicyError = 'INVALID_THRESHOLD_STEP' | 'INVALID_MIN_ANONYMITY_SET';

export const createDisclosurePolicy = (policy: DisclosurePolicy): Result<DisclosurePolicy, DisclosurePolicyError> => {
  if (!Number.isInteger(policy.thresholdStep) || policy.thresholdStep < 1 || policy.thresholdStep > GPA_MAX) {
    return err('INVALID_THRESHOLD_STEP');
  }
  if (!Number.isInteger(policy.minAnonymitySet) || policy.minAnonymitySet < 1 || policy.minAnonymitySet > GPA_MAX + 1) {
    return err('INVALID_MIN_ANONYMITY_SET');
  }
  return ok(policy);
};

export type DisclosureRejection = 'THRESHOLD_NOT_ON_GRID' | 'DISCLOSURE_BUDGET_EXHAUSTED';

export interface DisclosureCheck {
  readonly policy: DisclosurePolicy;
  readonly knowledge: GpaKnowledge;
  readonly threshold: number;
}

/**
 * Formats a disclosure rejection with user-friendly message and tradeoff hint.
 * When the budget is exhausted, explains the privacy tradeoff and how to disable.
 */
export const formatDisclosureRejection = (error: DisclosureRejection): string => {
  if (error === 'THRESHOLD_NOT_ON_GRID') {
    return 'Requested threshold does not satisfy the configured step.';
  }
  if (error === 'DISCLOSURE_BUDGET_EXHAUSTED') {
    return (
      'Disclosure budget exhausted for this credential.\n' +
      '\n' +
      'Tradeoff: This limit protects your GPA from being identified through adaptive queries.\n' +
      'Each proof request reveals information, and multiple requests could narrow down your exact GPA.\n' +
      '\n' +
      'To disable this protection and allow unlimited proofs:\n' +
      '  CLI: Set ZK_FEATURES=disclosure-control=off or edit features.config.json\n' +
      '  HTTP: Disable the disclosure-control feature flag\n' +
      '\n' +
      'Warning: Disabling disclosure control allows verifiers to potentially identify your exact GPA\n' +
      'through multiple adaptive queries (e.g., by asking for different thresholds).'
    );
  }
  return `Unknown disclosure rejection: ${error}`;
};

/**
 * Whether the holder may answer a request. Both outcomes that are still possible given the public
 * knowledge are checked, so the decision cannot depend on the secret GPA. An outcome that adds no
 * information (the threshold is at or below `lo`, or above `hi`) is always allowed.
 */
export const evaluateDisclosure = ({ policy, knowledge, threshold }: DisclosureCheck): Result<number, DisclosureRejection> => {
  if (threshold % policy.thresholdStep !== 0) return err('THRESHOLD_NOT_ON_GRID');

  const current = anonymitySetSize(knowledge);
  const outcomes: number[] = [];
  if (threshold <= knowledge.hi) outcomes.push(anonymitySetSize(narrowKnowledge(knowledge, threshold, true)));
  if (threshold > knowledge.lo) outcomes.push(anonymitySetSize(narrowKnowledge(knowledge, threshold, false)));

  const safe = outcomes.every((size) => size === current || size >= policy.minAnonymitySet);
  return safe ? ok(threshold) : err('DISCLOSURE_BUDGET_EXHAUSTED');
};
