import type { FeatureName } from '@zk-credential/core/src/domain/feature/index.js';
import type { Container } from './composition/index.js';

/**
 * Single list of operations (docs/architecture/cli-first.md, section 7). The CLI, HTTP and UI
 * tables in the docs, and the parity tests, are derived from it.
 */
export interface Operation {
  readonly id: string;
  /** Key of the `Container`: the use case both adapters call. */
  readonly useCase: keyof Container | 'diplomas';
  /** CLI command name. */
  readonly cli: string;
  /** Routes that carry the operation, as `METHOD /path`; none for CLI-only operations. */
  readonly http?: readonly string[];
  /** Feature that owns the operation; omitted for core operations, which are always available. */
  readonly feature?: FeatureName;
}

/** Routes that are documentation, not operations. */
export const EXEMPT_ROUTES: readonly string[] = ['GET /api/docs', 'GET /api/openapi.json'];

export const OPERATIONS: readonly Operation[] = [
  { id: 'issuer.profile', useCase: 'getIssuerProfile', cli: 'issuer-info', http: ['GET /api/issuer'] },
  { id: 'credential.issue', useCase: 'issueCredential', cli: 'issue', http: ['POST /api/issuer/credentials'] },
  { id: 'credential.list-issued', useCase: 'listCredentials', cli: 'credentials', http: ['GET /api/issuer/credentials'] },
  { id: 'credential.list-held', useCase: 'listCredentials', cli: 'credentials --mine', http: ['GET /api/holder/credentials'] },
  {
    id: 'diploma.publish',
    useCase: 'diplomas',
    cli: 'diploma-issue',
    http: ['GET /api/issuer/credentials/:id/diploma'],
  },
  { id: 'diploma.verify', useCase: 'diplomas', cli: 'diploma-verify', http: ['POST /api/verifier/diplomas'] },
  { id: 'proof.create', useCase: 'generateProof', cli: 'prove', http: ['POST /api/holder/proofs'] },
  { id: 'challenge.issue', useCase: 'issueChallenge', cli: 'challenge', http: ['POST /api/verifier/challenges'] },
  { id: 'challenge.list', useCase: 'listChallenges', cli: 'challenges', http: ['GET /api/verifier/challenges'] },
  { id: 'verification.run', useCase: 'verifyCredential', cli: 'verify', http: ['POST /api/verifier/verifications'] },
  { id: 'scenario.list', useCase: 'listScenarios', cli: 'scenarios', http: ['GET /api/scenarios'], feature: 'simulation' },
  {
    id: 'scenario.run',
    useCase: 'runScenario',
    cli: 'run',
    http: ['POST /api/runs', 'GET /api/runs/:id/events'],
    feature: 'simulation',
  },
  { id: 'features.show', useCase: 'resolveFeatures', cli: 'features', http: ['GET /api/features'] },
  // Identity operations will be added to the manifest after the identity container is implemented (P13.4)
];

/** The command name without flags: `credentials --mine` -> `credentials`. */
export const commandOf = (operation: Operation): string => operation.cli.split(' ')[0] ?? operation.cli;
