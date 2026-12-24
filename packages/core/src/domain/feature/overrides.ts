import { err, ok, type Result } from '@zk-credential/shared/src/index.js';
import { FEATURES, type FeatureName, isFeatureName } from './feature-name.js';

export type FeatureError = 'UNKNOWN_FEATURE' | 'INVALID_VALUE' | 'UNSUPPORTED_VERSION';

/** One layer of overrides; a flag absent from `flags` is left to the lower layers. */
export interface FeatureOverrides {
  readonly flags: Readonly<Partial<Record<FeatureName, boolean>>>;
}

const TRUE_VALUES: ReadonlySet<string> = new Set(['on', 'true', '1']);
const FALSE_VALUES: ReadonlySet<string> = new Set(['off', 'false', '0']);

export const parseFeatureValue = (text: string): Result<boolean, FeatureError> => {
  const value = text.trim().toLowerCase();
  if (TRUE_VALUES.has(value)) return ok(true);
  if (FALSE_VALUES.has(value)) return ok(false);
  return err('INVALID_VALUE');
};

/** `profile:core` turns every flag off and `profile:all` turns every one on; later tokens win. */
const PROFILES: Readonly<Record<string, boolean>> = { 'profile:core': false, 'profile:all': true };

export type Flags = Partial<Record<FeatureName, boolean>>;

/** Applies one token to `flags`; returns an error code when the token is malformed. */
const applyToken = (token: string, flags: Flags, names: readonly FeatureName[]): FeatureError | undefined => {
  const profile = PROFILES[token.toLowerCase()];
  if (profile !== undefined) {
    for (const name of names) flags[name] = profile;
    return;
  }
  const separator = token.indexOf('=');
  if (separator < 0) return token.includes(':') ? 'INVALID_VALUE' : 'UNKNOWN_FEATURE';
  const name = token.slice(0, separator).trim();
  if (!isFeatureName(name)) return 'UNKNOWN_FEATURE';
  const value = parseFeatureValue(token.slice(separator + 1));
  if (!value.ok) return value.error;
  flags[name] = value.value;
};

/** A parse that failed names the token that caused it, so the caller can show the typo. */
export type FeatureOverridesParse =
  | { readonly ok: true; readonly flags: Flags }
  | { readonly ok: false; readonly error: FeatureError; readonly token: string };

/**
 * Parses the `ZK_FEATURES` syntax: `auth=on,simulation=off` and the `profile:core|all` tokens.
 * Tokens apply left to right, so `profile:core,auth=on` is the core profile plus `auth`.
 */
export const parseFeatureOverridesDetailed = (text: string, names: readonly FeatureName[] = FEATURES): FeatureOverridesParse => {
  const flags: Flags = {};
  for (const raw of text.split(',')) {
    const token = raw.trim();
    if (!token) continue;
    const error = applyToken(token, flags, names);
    if (error) return { ok: false, error, token };
  }
  return { ok: true, flags };
};

export const parseFeatureOverrides = (
  text: string,
  names: readonly FeatureName[] = FEATURES,
): Result<FeatureOverrides, FeatureError> => {
  const parsed = parseFeatureOverridesDetailed(text, names);
  return parsed.ok ? ok({ flags: parsed.flags }) : err(parsed.error);
};
