/**
 * Client copy of the feature catalog (`src/domain/feature/feature-name.ts` on the server). `web/` must not import
 * from `src/`, so `tests/unit/web/feature-catalog-sync.test.ts` fails when the two drift apart.
 * Client flags are UX only: the server decides what is allowed (docs/architecture/feature-flag.md, section 8).
 */
export const FEATURE_NAMES = ['auth', 'simulation', 'manual-flow', 'disclosure-control', 'api-docs'] as const;
export type FeatureName = (typeof FEATURE_NAMES)[number];

export type FeatureScope = 'server' | 'client' | 'both';

export interface FeatureDefinition {
  readonly name: FeatureName;
  readonly default: boolean;
  readonly scope: FeatureScope;
}

export const FEATURE_DEFINITIONS: readonly FeatureDefinition[] = [
  { name: 'auth', default: false, scope: 'both' },
  { name: 'simulation', default: true, scope: 'both' },
  { name: 'manual-flow', default: true, scope: 'both' },
  { name: 'disclosure-control', default: false, scope: 'server' },
  { name: 'api-docs', default: true, scope: 'server' },
];

/** One entry of `GET /api/features`. */
export interface FeatureView {
  readonly name: string;
  readonly enabled: boolean;
}

export type FeatureFlags = Readonly<Record<FeatureName, boolean>>;

const KNOWN: ReadonlySet<string> = new Set(FEATURE_NAMES);

export const isFeatureName = (value: string): value is FeatureName => KNOWN.has(value);

/** Catalog defaults, which `mock` and `replay` use when `VITE_FEATURES` says nothing. */
export const defaultFeatureFlags = (): FeatureFlags =>
  Object.fromEntries(FEATURE_DEFINITIONS.map(({ name, default: enabled }) => [name, enabled])) as FeatureFlags;

/**
 * Flags from the server's answer. A name the client does not know is ignored (a newer server cannot break an older
 * client) and a flag the server did not report keeps its catalog default.
 */
export const flagsFromViews = (views: readonly FeatureView[]): FeatureFlags => {
  const flags: Record<FeatureName, boolean> = { ...defaultFeatureFlags() };
  for (const { name, enabled } of views) if (isFeatureName(name)) flags[name] = enabled;
  return flags;
};

export type FeatureOverrideError = 'UNKNOWN_FEATURE' | 'INVALID_VALUE';

const TRUE_VALUES: ReadonlySet<string> = new Set(['on', 'true', '1']);
const FALSE_VALUES: ReadonlySet<string> = new Set(['off', 'false', '0']);

const parseValue = (text: string): boolean | undefined => {
  const value = text.trim().toLowerCase();
  if (TRUE_VALUES.has(value)) return true;
  if (FALSE_VALUES.has(value)) return false;
};

const PROFILES: Readonly<Record<string, boolean>> = { 'profile:core': false, 'profile:all': true };

export type FeatureOverrideResult =
  | { readonly ok: true; readonly flags: FeatureFlags }
  | { readonly ok: false; readonly error: FeatureOverrideError; readonly token: string };

type Flags = Record<FeatureName, boolean>;

/** Applies one token to `flags`; returns an error code when the token is malformed. */
const applyToken = (token: string, flags: Flags): FeatureOverrideError | undefined => {
  const profile = PROFILES[token.toLowerCase()];
  if (profile !== undefined) {
    for (const name of FEATURE_NAMES) flags[name] = profile;
    return;
  }
  const separator = token.indexOf('=');
  if (separator < 0) return token.includes(':') ? 'INVALID_VALUE' : 'UNKNOWN_FEATURE';
  const name = token.slice(0, separator).trim();
  if (!isFeatureName(name)) return 'UNKNOWN_FEATURE';
  const value = parseValue(token.slice(separator + 1));
  if (value === undefined) return 'INVALID_VALUE';
  flags[name] = value;
};

/**
 * Applies the `VITE_FEATURES` syntax (same as the server's `ZK_FEATURES`: `auth=on,simulation=off`, `profile:core`,
 * `profile:all`) on top of the catalog defaults. Tokens apply left to right. Unknown names are rejected, so a typo
 * cannot silently leave a page visible or hidden.
 */
export const applyFeatureOverrides = (text: string): FeatureOverrideResult => {
  const flags: Flags = { ...defaultFeatureFlags() };
  for (const raw of text.split(',')) {
    const token = raw.trim();
    if (!token) continue;
    const error = applyToken(token, flags);
    if (error) return { ok: false, error, token };
  }
  return { ok: true, flags };
};

/** Pages of the client and the feature each one belongs to (section 3 of the feature-flag document). */
export const PAGE_FEATURE = {
  simulator: 'simulation',
  issuer: 'manual-flow',
  holder: 'manual-flow',
  verifier: 'manual-flow',
} as const satisfies Record<string, FeatureName>;
export type PageId = keyof typeof PAGE_FEATURE;

export const PAGE_IDS = Object.keys(PAGE_FEATURE) as readonly PageId[];

export type ClientMode = 'mock' | 'http' | 'replay';

/** The role pages need a live server (or the in-browser mock), so a replay never offers them. */
const NEEDS_SERVER: ReadonlySet<PageId> = new Set(['issuer', 'holder', 'verifier']);

/**
 * The effective flag on the client: the feature flag combined with the mode's capabilities. `manual-flow` may be
 * on while `replay` still hides the role pages, because there is no server to talk to.
 */
export const visiblePages = (flags: FeatureFlags, mode: ClientMode): readonly PageId[] =>
  PAGE_IDS.filter((page) => flags[PAGE_FEATURE[page]] && !(mode === 'replay' && NEEDS_SERVER.has(page)));

/** A hash that points to a hidden page falls back to the first visible one; `undefined` when no page is visible. */
export const resolvePage = (requested: PageId, visible: readonly PageId[]): PageId | undefined =>
  visible.includes(requested) ? requested : visible[0];
