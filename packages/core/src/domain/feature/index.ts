export type { FeatureDefinition, FeatureName, FeatureScope } from './feature-name.js';
export { definitionOf, FEATURE_DEFINITIONS, FEATURES, isFeatureName } from './feature-name.js';
export type { FeatureProfile, FeatureSet, FeatureSource, FeatureState } from './feature-set.js';
export {
  allOn,
  coreProfile,
  defaultFeatureSet,
  enabledFeatures,
  isEnabled,
  profileOf,
} from './feature-set.js';
export type { FeatureError, FeatureOverrides } from './overrides.js';
export { parseFeatureOverrides, parseFeatureOverridesDetailed, parseFeatureValue } from './overrides.js';
export type { FeatureLayers } from './resolve.js';
export { resolveFeatureSet } from './resolve.js';
