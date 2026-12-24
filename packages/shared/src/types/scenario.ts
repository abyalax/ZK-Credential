export type ScenarioKind = 'honest' | 'attack';
export type ScenarioCategory = 'baseline' | 'threshold' | 'issuer' | 'holder' | 'replay' | 'malformed';
export type VariantName = 'threshold' | 'issuer' | 'holder' | 'full';

/** Metadata of one scenario, the same fields as `experiments/scenarios/types.ts`. */
export interface ScenarioInfo {
  readonly id: string;
  readonly title: string;
  readonly kind: ScenarioKind;
  readonly category: ScenarioCategory;
  /** Variants whose circuit leaves the attack open; it is accepted there and rejected elsewhere. */
  readonly openIn: readonly VariantName[];
  /** Expected reason in the `full` variant (B4). */
  readonly fullReason: string;
}
