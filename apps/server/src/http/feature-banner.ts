import type { FeatureSet } from '@zk-credential/core/src/domain/index.js';
import { enabledFeatures, profileOf } from '@zk-credential/core/src/domain/index.js';

/** One startup line with the effective configuration, so the server log always shows which features run. */
export const formatFeatureBanner = (features: FeatureSet): string => {
  const enabled = enabledFeatures(features);
  return `Features: ${enabled.length > 0 ? enabled.join(', ') : 'none'} (profile: ${profileOf(features)})`;
};
