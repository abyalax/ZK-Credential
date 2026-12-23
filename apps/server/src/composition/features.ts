import { join, resolve } from 'node:path';
import type { DisclosurePolicy, FeatureOverrides, FeatureSet } from '@zk-credential/core/src/domain/index.js';
import {
  createDisclosurePolicy,
  FEATURES,
  isEnabled,
  parseFeatureOverrides,
  resolveFeatureSet,
} from '@zk-credential/core/src/domain/index.js';
import type { DisclosureParams } from '../infrastructure.js';
import { REPOSITORY_ROOT, readFeatureConfig } from '../infrastructure.js';

type Env = Readonly<Record<string, string | undefined>>;

export const DEFAULT_FEATURES_FILE = join(REPOSITORY_ROOT, 'features.config.json');

/** Parameters used when `disclosure-control` is switched on without `params` (docs/architecture/feature-flag.md, section 5). */
export const DEFAULT_DISCLOSURE_PARAMS = { thresholdStep: 25, minAnonymitySet: 50 } as const;

/** What the legacy variables defaulted to before they became aliases, so old setups behave the same. */
const LEGACY_FALLBACK = 1;

export interface LoadedFeatures {
  readonly features: FeatureSet;
  /** Present only when `disclosure-control` is enabled. */
  readonly disclosurePolicy?: DisclosurePolicy;
  /** Deprecation notices for the entry point to print on stderr. */
  readonly warnings: readonly string[];
}

const integer = (env: Env, name: string): number | undefined => {
  const raw = env[name]?.trim();
  if (!raw) return;
  if (!/^\d+$/.test(raw)) throw new TypeError(`${name} must be a non-negative integer`);
  return Number(raw);
};

/** An unset `ZK_FEATURES_FILE` means the committed default; an explicitly empty one means no file at all. */
const featuresFilePath = (env: Env): string | undefined => {
  const configured = env.ZK_FEATURES_FILE;
  if (configured === undefined) return DEFAULT_FEATURES_FILE;
  return configured.trim() ? resolve(configured.trim()) : undefined;
};

const parseEnvOverrides = (env: Env): FeatureOverrides => {
  const parsed = parseFeatureOverrides(env.ZK_FEATURES ?? '', FEATURES);
  if (!parsed.ok) throw new TypeError(`Invalid ZK_FEATURES: ${parsed.error}`);
  return parsed.value;
};

const buildPolicy = (params: Required<DisclosureParams>): DisclosurePolicy => {
  const policy = createDisclosurePolicy(params);
  if (!policy.ok) throw new TypeError(`Invalid disclosure policy: ${policy.error}`);
  return policy.value;
};

/**
 * Resolves the feature set once per process (defaults < file < legacy env aliases < `ZK_FEATURES`).
 * Fails fast on a corrupted file, an unknown name or an invalid value. `ZK_THRESHOLD_STEP` and
 * `ZK_MIN_ANONYMITY_SET` stay as deprecated aliases: they enable `disclosure-control` unless
 * `ZK_FEATURES` already decides it.
 */
export const loadFeatures = (env: Env): LoadedFeatures => {
  const path = featuresFilePath(env);
  const config = path ? readFeatureConfig(path) : undefined;
  const fromEnv = parseEnvOverrides(env);

  const legacyStep = integer(env, 'ZK_THRESHOLD_STEP');
  const legacyMin = integer(env, 'ZK_MIN_ANONYMITY_SET');
  const legacyApplies =
    (legacyStep !== undefined || legacyMin !== undefined) && fromEnv.flags['disclosure-control'] === undefined;

  const resolved = resolveFeatureSet({
    ...(config ? { file: config.overrides } : {}),
    ...(legacyApplies ? { legacyEnv: { flags: { 'disclosure-control': true } } } : {}),
    env: fromEnv,
  });
  if (!resolved.ok) throw new TypeError(`Invalid feature configuration: ${resolved.error}`);
  const features = resolved.value;

  const warnings = legacyApplies
    ? [
        'DEPRECATED: ZK_THRESHOLD_STEP and ZK_MIN_ANONYMITY_SET are aliases; set ZK_FEATURES=disclosure-control=on or edit features.config.json',
      ]
    : [];
  if (!isEnabled(features, 'disclosure-control')) return { features, warnings };

  const fallback = legacyApplies ? LEGACY_FALLBACK : undefined;
  const disclosurePolicy = buildPolicy({
    thresholdStep: legacyStep ?? config?.disclosure?.thresholdStep ?? fallback ?? DEFAULT_DISCLOSURE_PARAMS.thresholdStep,
    minAnonymitySet: legacyMin ?? config?.disclosure?.minAnonymitySet ?? fallback ?? DEFAULT_DISCLOSURE_PARAMS.minAnonymitySet,
  });
  return { features, disclosurePolicy, warnings };
};
