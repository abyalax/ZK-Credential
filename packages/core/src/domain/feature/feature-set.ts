import type { FeatureName } from './feature-name.js';
import { FEATURE_DEFINITIONS, FEATURES } from './feature-name.js';

/** Where the effective value of a flag came from, lowest precedence first. */
export type FeatureSource = 'default' | 'file' | 'legacy-env' | 'env';

export interface FeatureState {
  readonly enabled: boolean;
  readonly source: FeatureSource;
}

/** Immutable result of resolution: one state per known flag. Resolved once per process. */
export type FeatureSet = Readonly<Record<FeatureName, FeatureState>>;

export const isEnabled = (set: FeatureSet, name: FeatureName): boolean => set[name].enabled;

export const enabledFeatures = (set: FeatureSet): readonly FeatureName[] => FEATURES.filter((name) => set[name].enabled);

const uniform = (enabled: boolean, source: FeatureSource): FeatureSet =>
  Object.fromEntries(FEATURES.map((name) => [name, { enabled, source }])) as FeatureSet;

/** Catalog defaults, as a container uses them when no feature set is injected. */
export const defaultFeatureSet = (): FeatureSet =>
  Object.fromEntries(
    FEATURE_DEFINITIONS.map(({ name, default: enabled }) => [name, { enabled, source: 'default' as const }]),
  ) as FeatureSet;

/** Measurement profile: every optional flag off. */
export const coreProfile = (): FeatureSet => uniform(false, 'default');

/** Every flag on; used by the CLI-first tests T1 and T2. */
export const allOn = (): FeatureSet => uniform(true, 'default');

/** `core` when no flag is enabled, `all` when every flag is, `custom` otherwise. */
export type FeatureProfile = 'core' | 'all' | 'custom';

export const profileOf = (set: FeatureSet): FeatureProfile => {
  const enabled = enabledFeatures(set).length;
  if (enabled === 0) return 'core';
  return enabled === FEATURES.length ? 'all' : 'custom';
};
