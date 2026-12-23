import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  type Clock,
  type CredentialUseCaseDeps,
  type HolderKeyring,
  listScenarios,
  makeGetIssuerProfile,
  makeListChallenges,
  makeListCredentials,
  makeResolveFeatures,
  makeRunScenario,
  type ProofEngine,
  wireCoreUseCases,
} from '@zk-credential/core/src/application/index.js';
import type { FeatureSet, HolderKeys, Issuer, Proof } from '@zk-credential/core/src/domain/index.js';
import {
  asHolderPrivateKey,
  asHolderPublicKey,
  asProofPayload,
  defaultFeatureSet,
} from '@zk-credential/core/src/domain/index.js';
import { createDiplomaServices } from '@zk-credential/server/src/composition/diploma.js';
import type { HttpServices } from '@zk-credential/server/src/http/index.js';
import {
  createInMemoryChallengeStore,
  createInMemoryCredentialRepository,
  createStaticIssuerRegistry,
} from '@zk-credential/server/src/infrastructure.js';
import { InfrastructureError } from '@zk-credential/shared/src/index.js';
import { createFakeClock, createFakeRandomness, createFakeSigner, type FakeClock, testIssuer } from './fakes.js';

/** Decimal private keys, because the alias attack adds the field order to the secret. */
export const simulationHolder: HolderKeys = {
  publicKey: asHolderPublicKey('12345'),
  privateKey: asHolderPrivateKey('424242'),
};
export const attackerHolder: HolderKeys = {
  publicKey: asHolderPublicKey('99999'),
  privateKey: asHolderPrivateKey('777777'),
};

/** Numeric text for any string, so the payload looks like decimal public signals. */
const numeric = (text: string): string => BigInt(`0x${Buffer.from(text).toString('hex')}`).toString();

const signalsOf = (claims: Proof['publicSignals']): string[] => [
  numeric(claims.issuerPublicKey),
  String(claims.gpaThreshold),
  numeric(claims.challenge),
  numeric(claims.verifierId),
];

const isWellFormed = (value: unknown): value is { proof: { pi_a: string[] }; publicSignals: string[] } => {
  const shape = value as { proof?: { pi_a?: unknown }; publicSignals?: unknown } | null;
  return Array.isArray(shape?.proof?.pi_a) && Array.isArray(shape.publicSignals);
};

const parse = (payload: string): unknown => {
  try {
    return JSON.parse(payload);
  } catch {
    return;
  }
};

/**
 * Stands in for snarkjs with the same shape of payload (`proof.pi_a`, `publicSignals`) and the same
 * bindings: only the owner key proves, and a proof verifies only for the exact claims it was made for.
 * Nothing here is cryptographic; the real-proof run lives in tests/zk.
 */
export const createBindingFakeEngine = (issuer: Issuer = testIssuer): ProofEngine => ({
  generate: async ({ holderPrivateKey, request }) => {
    if (holderPrivateKey !== simulationHolder.privateKey) throw new InfrastructureError('witness refused');
    const publicSignals = {
      issuerPublicKey: issuer.publicKey,
      gpaThreshold: request.gpaThreshold,
      challenge: request.challenge,
      verifierId: request.verifierId,
    };
    const payload = JSON.stringify({ proof: { pi_a: ['2', '3', '1'] }, publicSignals: signalsOf(publicSignals) });
    return { protocol: 'groth16', payload: asProofPayload(payload), publicSignals };
  },
  verify: async (proof) => {
    const parsed = parse(proof.payload);
    if (!isWellFormed(parsed)) return false;
    return (
      parsed.proof.pi_a[0] === '2' && JSON.stringify(parsed.publicSignals) === JSON.stringify(signalsOf(proof.publicSignals))
    );
  },
});

export interface SimulationServices {
  readonly services: HttpServices;
  readonly clock: FakeClock;
  /** The set `services.resolveFeatures` reports; hand it to `createApp({ services, features })` so both agree. */
  readonly features: FeatureSet;
}

/** Wires the credential use cases to the simulation ports, signing with the fake signer. */
const wireSimulationUseCases = (ports: Omit<CredentialUseCaseDeps, 'signer'>) =>
  wireCoreUseCases({ ...ports, signer: createFakeSigner() });

/** The HTTP slice of the container, wired to in-memory adapters and the binding fake engine. */
export const createSimulationServices = (
  overrides: Partial<HttpServices> = {},
  options: { readonly verifyCredentialGas?: number; readonly features?: FeatureSet } = {},
): SimulationServices => {
  const clock = createFakeClock();
  const features = options.features ?? defaultFeatureSet();
  const randomness = createFakeRandomness();
  const credentials = createInMemoryCredentialRepository();
  const challenges = createInMemoryChallengeStore();
  const issuers = createStaticIssuerRegistry([testIssuer]);
  const proofEngine = createBindingFakeEngine();
  const holderKeyring: HolderKeyring = { current: async () => simulationHolder, generate: async () => attackerHolder };

  const { issueCredential, issueChallenge, generateProof, verifyCredential } = wireSimulationUseCases({
    credentials,
    issuers,
    challenges,
    proofEngine,
    clock,
    randomness,
  });
  const runClock: Clock = clock;

  return {
    clock,
    features,
    services: {
      clock: runClock,
      issuer: testIssuer,
      holderKeyring,
      issueCredential,
      issueChallenge,
      generateProof,
      verifyCredential,
      diplomas: createDiplomaServices({
        stateDir: join(tmpdir(), 'zk-diploma-unused'),
        issuer: testIssuer,
        issuers,
        credentials,
      }),
      getIssuerProfile: makeGetIssuerProfile({ issuer: testIssuer, issuers }),
      listCredentials: makeListCredentials({ credentials }),
      listChallenges: makeListChallenges({ challenges, clock }),
      listScenarios,
      resolveFeatures: makeResolveFeatures({ features }),
      runScenario: makeRunScenario({
        issuer: testIssuer,
        issuers,
        holderKeyring,
        clock,
        issueCredential,
        issueChallenge,
        generateProof,
        verifyCredential,
        ...(options.verifyCredentialGas === undefined ? {} : { verifyCredentialGas: options.verifyCredentialGas }),
      }),
      ...overrides,
    },
  };
};
