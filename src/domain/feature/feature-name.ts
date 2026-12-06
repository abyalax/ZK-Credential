/** Every feature flag the application knows about. Unknown names are rejected at resolution time. */
export const FEATURES = ['auth', 'simulation', 'manual-flow', 'disclosure-control', 'api-docs'] as const;
export type FeatureName = (typeof FEATURES)[number];

export type FeatureScope = 'server' | 'client' | 'both';

export interface FeatureDefinition {
  readonly name: FeatureName;
  readonly default: boolean;
  readonly scope: FeatureScope;
  readonly description: string;
  /** Who answers for the flag; the catalog keeps flags from accumulating without an owner. */
  readonly owner: string;
}

/** Single source of truth for defaults, scope and ownership (docs/architecture/feature-flag.md, section 3). */
export const FEATURE_DEFINITIONS: readonly FeatureDefinition[] = [
  {
    name: 'auth',
    default: false,
    scope: 'both',
    owner: 'P13',
    description: 'Identity container, /api/auth/*, authentication middleware and identity-management commands',
  },
  {
    name: 'simulation',
    default: true,
    scope: 'both',
    owner: 'P6',
    description: 'Scenario runs: /api/scenarios, /api/runs, SSE, the scenarios and run commands, Simulator page',
  },
  {
    name: 'manual-flow',
    default: true,
    scope: 'both',
    owner: 'P4',
    description: '/api/issuer, /api/holder, /api/verifier and the Issuer, Holder and Verifier pages',
  },
  {
    name: 'disclosure-control',
    default: false,
    scope: 'server',
    owner: 'P10',
    description: 'Holder-side cumulative disclosure control wired into generateProof',
  },
  {
    name: 'api-docs',
    default: true,
    scope: 'server',
    owner: 'P4',
    description: 'GET /api/docs and GET /api/openapi.json',
  },
];

const KNOWN: ReadonlySet<string> = new Set(FEATURES);

export const isFeatureName = (value: string): value is FeatureName => KNOWN.has(value);

export const definitionOf = (name: FeatureName): FeatureDefinition => {
  const found = FEATURE_DEFINITIONS.find((definition) => definition.name === name);
  if (!found) throw new TypeError(`Feature missing from the catalog: ${name}`);
  return found;
};
