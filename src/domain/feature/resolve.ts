import { FEATURE_DEFINITIONS } from './feature-name.js';
import type { FeatureSet } from './feature-set.js';

export type FeatureError = 'UNKNOWN_FEATURE' | 'INVALID_VALUE' | 'UNSUPPORTED_VERSION';

export interface FeatureLayers {
  readonly defaults: FeatureSet;
  readonly file?: FeatureSet;
  readonly legacyEnv?: FeatureSet;
  readonly env?: FeatureSet;
}

/**
 * Resolve the final feature set from the layered configuration.
 * Precedence (rightmost wins): defaults < file < legacy-env < env.
 * Each flag carries its source, so `pnpm cli features` can explain where its value came from.
 */
export const resolveFeatureSet = (layers: FeatureLayers): FeatureSet => {
  const result = { ...layers.defaults };

  // Apply file layer if present
  if (layers.file) {
    for (const [name, state] of Object.entries(layers.file)) {
      (result as Record<string, unknown>)[name] = state;
    }
  }

  // Apply legacy env layer if present
  if (layers.legacyEnv) {
    for (const [name, state] of Object.entries(layers.legacyEnv)) {
      (result as Record<string, unknown>)[name] = state;
    }
  }

  // Apply env layer if present (highest precedence)
  if (layers.env) {
    for (const [name, state] of Object.entries(layers.env)) {
      (result as Record<string, unknown>)[name] = state;
    }
  }

  return result;
};

/**
 * Parse feature override string like "auth=on,simulation=off" or "profile:core".
 */
export const parseFeatureOverrides = (input: string): FeatureSet | 'profile:core' | 'profile:all' => {
  if (input === 'profile:core') {
    return 'profile:core';
  }
  if (input === 'profile:all') {
    return 'profile:all';
  }

  const overrides: Partial<FeatureSet> = {};
  const pairs = input.split(',');

  for (const pair of pairs) {
    const [name, value] = pair.split('=').map((s) => s.trim());
    if (!(name && value)) continue;

    const enabled = value === 'on' || value === 'true' || value === '1';
    const disabled = value === 'off' || value === 'false' || value === '0';

    if (!(enabled || disabled)) {
      throw new Error(`Invalid value for feature ${name}: ${value}`);
    }

    (overrides as Record<string, unknown>)[name] = { enabled, source: 'env' };
  }

  return overrides as FeatureSet;
};

/**
 * Create the default feature set from the catalog definitions.
 */
export const defaultFeatureSet = (): FeatureSet => {
  const set: Partial<FeatureSet> = {};
  for (const def of FEATURE_DEFINITIONS) {
    (set as Record<string, unknown>)[def.name] = { enabled: def.default, source: 'default' };
  }
  return set as FeatureSet;
};
