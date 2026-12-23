import type { FeatureName, FeatureProfile, FeatureSet, FeatureSource } from '../../domain/index.js';
import { FEATURE_DEFINITIONS, FEATURES, profileOf } from '../../domain/index.js';

export interface FeatureView {
  readonly name: FeatureName;
  readonly enabled: boolean;
  readonly source: FeatureSource;
  readonly scope: 'server' | 'client' | 'both';
  readonly description: string;
}

export interface FeatureSetView {
  readonly profile: FeatureProfile;
  readonly features: readonly FeatureView[];
}

export interface ResolveFeaturesDeps {
  readonly features: FeatureSet;
}

/**
 * Reads the feature set resolved at startup (`features.show` in the operation manifest). It only
 * reports the flags; no use case ever branches on them (docs/architecture/feature-flag.md, section 3).
 */
export const makeResolveFeatures =
  ({ features }: ResolveFeaturesDeps) =>
  (): FeatureSetView => ({
    profile: profileOf(features),
    features: FEATURES.map((name) => {
      const definition = FEATURE_DEFINITIONS.find((candidate) => candidate.name === name);
      return {
        name,
        enabled: features[name].enabled,
        source: features[name].source,
        scope: definition?.scope ?? 'both',
        description: definition?.description ?? '',
      };
    }),
  });
