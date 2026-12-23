import { err, ok, type Result } from '@zk-credential/shared/src/index.js';
import { FEATURES, isFeatureName } from './feature-name.js';
import { defaultFeatureSet, type FeatureSet, type FeatureSource, type FeatureState } from './feature-set.js';
import type { FeatureError, FeatureOverrides } from './overrides.js';

/** Layers in increasing precedence: defaults < file < legacy env aliases < `ZK_FEATURES`. */
export interface FeatureLayers {
  readonly file?: FeatureOverrides;
  readonly legacyEnv?: FeatureOverrides;
  readonly env?: FeatureOverrides;
}

const ORDER: readonly (readonly [keyof FeatureLayers, FeatureSource])[] = [
  ['file', 'file'],
  ['legacyEnv', 'legacy-env'],
  ['env', 'env'],
];

/**
 * Pure resolution: the rightmost layer that mentions a flag wins and the winning layer is recorded
 * as the flag's `source`. Unknown names are rejected rather than ignored, so a typo cannot silently
 * leave a feature on or off.
 */
export const resolveFeatureSet = (layers: FeatureLayers): Result<FeatureSet, FeatureError> => {
  const states: Record<string, FeatureState> = { ...defaultFeatureSet() };
  for (const [layerName, source] of ORDER) {
    const layer = layers[layerName];
    if (!layer) continue;
    for (const [name, enabled] of Object.entries(layer.flags)) {
      if (!isFeatureName(name)) return err('UNKNOWN_FEATURE');
      if (typeof enabled !== 'boolean') return err('INVALID_VALUE');
      states[name] = { enabled, source };
    }
  }
  const complete = FEATURES.every((name) => states[name] !== undefined);
  return complete ? ok(states as FeatureSet) : err('UNKNOWN_FEATURE');
};
