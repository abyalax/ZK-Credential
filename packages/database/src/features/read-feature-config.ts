import { readFileSync } from 'node:fs';
import type { FeatureName, FeatureOverrides } from '@zk-credential/core/src/domain/index.js';
import { FEATURES, isFeatureName } from '@zk-credential/core/src/domain/index.js';

export const FEATURE_CONFIG_VERSION = 1;

/** Optional parameters of `disclosure-control`; the only flag that carries any. */
export interface DisclosureParams {
  readonly thresholdStep?: number;
  readonly minAnonymitySet?: number;
}

export interface FeatureConfig {
  readonly overrides: FeatureOverrides;
  readonly disclosure?: DisclosureParams;
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const isNotFound = (error: unknown): boolean => error instanceof Error && 'code' in error && error.code === 'ENOENT';

const fail = (path: string, reason: string): never => {
  throw new TypeError(`Invalid feature config ${path}: ${reason}`);
};

const parseJson = (path: string, text: string): unknown => {
  try {
    return JSON.parse(text);
  } catch {
    return fail(path, 'not valid JSON');
  }
};

const parseParams = (path: string, raw: unknown): DisclosureParams => {
  if (!isRecord(raw)) return fail(path, 'INVALID_VALUE: "params" of disclosure-control must be an object');
  const params: { thresholdStep?: number; minAnonymitySet?: number } = {};
  for (const [key, value] of Object.entries(raw)) {
    if (key !== 'thresholdStep' && key !== 'minAnonymitySet') return fail(path, `INVALID_VALUE: unknown param "${key}"`);
    if (!(typeof value === 'number' && Number.isInteger(value) && value >= 0))
      return fail(path, `INVALID_VALUE: param "${key}" must be a non-negative integer`);
    params[key] = value;
  }
  return params;
};

const parseEntry = (path: string, name: FeatureName, raw: unknown): { enabled: boolean; params?: DisclosureParams } => {
  if (!(isRecord(raw) && typeof raw.enabled === 'boolean'))
    return fail(path, `INVALID_VALUE: feature "${name}" needs a boolean "enabled"`);
  if (raw.params === undefined) return { enabled: raw.enabled };
  if (name !== 'disclosure-control') return fail(path, `INVALID_VALUE: feature "${name}" takes no params`);
  return { enabled: raw.enabled, params: parseParams(path, raw.params) };
};

/** Validates the parsed file. Unknown names, versions and malformed values are rejected, never ignored. */
const toFeatureConfig = (path: string, document: unknown): FeatureConfig => {
  if (!isRecord(document)) return fail(path, 'INVALID_VALUE: the top level must be an object');
  if (document.version !== FEATURE_CONFIG_VERSION)
    return fail(path, `UNSUPPORTED_VERSION: expected version ${FEATURE_CONFIG_VERSION}`);
  const entries = document.features;
  if (!isRecord(entries)) return fail(path, 'INVALID_VALUE: "features" must be an object');

  const flags: Partial<Record<FeatureName, boolean>> = {};
  let disclosure: DisclosureParams | undefined;
  for (const [name, raw] of Object.entries(entries)) {
    if (!isFeatureName(name)) return fail(path, `UNKNOWN_FEATURE: ${name} (known: ${FEATURES.join(', ')})`);
    const entry = parseEntry(path, name, raw);
    flags[name] = entry.enabled;
    if (entry.params) disclosure = entry.params;
  }
  return { overrides: { flags }, ...(disclosure ? { disclosure } : {}) };
};

/**
 * Reads and validates `features.config.json`. A missing file means catalog defaults (`undefined`);
 * a corrupted one fails fast with a `TypeError`, like `loadConfig` does for the environment.
 */
export const readFeatureConfig = (path: string): FeatureConfig | undefined => {
  let text: string;
  try {
    text = readFileSync(path, 'utf8');
  } catch (error) {
    if (isNotFound(error)) return;
    throw error;
  }
  return toFeatureConfig(path, parseJson(path, text));
};
