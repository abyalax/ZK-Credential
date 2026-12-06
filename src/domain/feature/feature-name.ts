/**
 * Feature catalog (docs/architecture/feature-flag.md, section 3).
 * Pure domain model: no packages, no Node built-ins.
 */

export const FEATURES = ['auth', 'simulation', 'manual-flow', 'disclosure-control', 'api-docs'] as const;

export type FeatureName = (typeof FEATURES)[number];

export interface FeatureDefinition {
  readonly name: FeatureName;
  readonly default: boolean;
  readonly scope: 'server' | 'client' | 'both';
  readonly description: string;
}

export const FEATURE_DEFINITIONS: readonly FeatureDefinition[] = [
  {
    name: 'auth',
    default: false,
    scope: 'both',
    description: 'Identity container, /api/auth/*, authenticate middleware, user-* and session-revoke commands',
  },
  {
    name: 'simulation',
    default: true,
    scope: 'both',
    description: 'Scenario runner, /api/scenarios, /api/runs, SSE, Simulator page',
  },
  {
    name: 'manual-flow',
    default: true,
    scope: 'both',
    description: 'Manual protocol flows: /api/issuer, /api/holder, /api/verifier',
  },
  {
    name: 'disclosure-control',
    default: false,
    scope: 'server',
    description: 'Disclosure control policy and ledger in proof generation',
  },
  {
    name: 'api-docs',
    default: true,
    scope: 'server',
    description: 'OpenAPI documentation at /api/docs and /api/openapi.json',
  },
] as const;
