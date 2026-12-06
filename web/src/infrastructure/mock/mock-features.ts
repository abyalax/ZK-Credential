import type { FeatureGateway } from '@/application';
import { applyFeatureOverrides, defaultFeatureFlags } from '@/domain';

/**
 * Flags for `mock` and `replay`: the catalog defaults, overridden by `VITE_FEATURES` (same syntax as the server's
 * `ZK_FEATURES`). A malformed value fails fast, as an unknown name does on the server.
 */
export const createStaticFeatures = (overrides = ''): FeatureGateway => ({
  features: () => {
    if (overrides.trim() === '') return Promise.resolve(defaultFeatureFlags());
    const result = applyFeatureOverrides(overrides);
    return result.ok ? Promise.resolve(result.flags) : Promise.reject(new Error(`FEATURES_${result.error}: ${result.token}`));
  },
});
