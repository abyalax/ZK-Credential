import type { FeatureName } from './feature-name.js';

export type FeatureSource = 'default' | 'file' | 'legacy-env' | 'env';

export interface FeatureState {
  readonly enabled: boolean;
  readonly source: FeatureSource;
}

export type FeatureSet = Readonly<Record<FeatureName, FeatureState>>;

/**
 * Check if a feature is enabled in the given feature set.
 */
export const isEnabled = (set: FeatureSet, name: FeatureName): boolean => set[name].enabled;

/**
 * Core profile: all optional features are disabled.
 * Used for measurement isolation (docs/architecture/feature-flag.md, section 9).
 */
export const coreProfile = (): FeatureSet =>
  ({
    auth: { enabled: false, source: 'default' },
    simulation: { enabled: false, source: 'default' },
    'manual-flow': { enabled: false, source: 'default' },
    'disclosure-control': { enabled: false, source: 'default' },
    'api-docs': { enabled: false, source: 'default' },
  }) as FeatureSet;

/**
 * All features enabled.
 * Used for tests T1 and T2 (docs/architecture/feature-flag.md, section 9).
 */
export const allOn = (): FeatureSet =>
  ({
    auth: { enabled: true, source: 'default' },
    simulation: { enabled: true, source: 'default' },
    'manual-flow': { enabled: true, source: 'default' },
    'disclosure-control': { enabled: true, source: 'default' },
    'api-docs': { enabled: true, source: 'default' },
  }) as FeatureSet;
