import type {
  ChallengeStore,
  Clock,
  CredentialRepository,
  CredentialSigner,
  DisclosureControl,
  HolderKeyring,
  IssuerRegistry,
  ProofEngine,
  Randomness,
} from '@zk-credential/core/src/application/index.js';
import {
  listScenarios,
  makeGenerateProof,
  makeGetIssuerProfile,
  makeIssueChallenge,
  makeIssueCredential,
  makeListChallenges,
  makeListCredentials,
  makeResolveFeatures,
  makeRunScenario,
  makeVerifyCredential,
} from '@zk-credential/core/src/application/index.js';
import type { FeatureSet, Issuer } from '@zk-credential/core/src/domain/index.js';
import { asIssuerId, defaultFeatureSet, isEnabled } from '@zk-credential/core/src/domain/index.js';
import { createPublicClient, createWalletClient, http, type PublicClient, type WalletClient } from 'viem';
import { privateKeyToAccount } from 'viem/accounts';
import { hardhat } from 'viem/chains';
import {
  createEddsaCredentialSigner,
  createInMemoryChallengeStore,
  createInMemoryCredentialRepository,
  createInMemoryHolderKeyring,
  createOnChainIssuerRegistry,
  createOnChainProofEngine,
  createSnarkjsProofEngine,
  cryptoRandomness,
  fullVariant,
  systemClock,
} from '../infrastructure.js';
import type { AppConfig, IdentityConfig } from './config.js';
import type { IdentityContainer } from './create-identity-container.js';
import { createIdentityContainer } from './create-identity-container.js';

/**
 * Composition root (P4.5): wires the real adapters to the use cases. Proofs are generated
 * off-chain with snarkjs and verified through `CredentialVerifier` on the local chain; the issuer
 * registry is read from chain; challenges and credentials stay in memory (hybrid enforcement).
 */
export interface ContainerOverrides {
  /** Persistent stores for the CLI; default to in-memory. */
  readonly credentials?: CredentialRepository;
  readonly challenges?: ChallengeStore;
  /**
   * Resolved feature flags. Defaults to the catalog defaults, never to the environment, so tests do not
   * depend on the machine; entry points pass `loadFeatures(process.env).features`.
   */
  readonly features?: FeatureSet;
  /** Holder-side cumulative disclosure control (P10); only wired when `disclosure-control` is enabled. */
  readonly disclosure?: DisclosureControl;
  /** Holder key source for the HTTP simulation server; defaults to a key that lives only in memory. */
  readonly holderKeyring?: HolderKeyring;
  /** Injected chain clients (e.g. the in-process Hardhat network in e2e tests). */
  readonly publicClient?: PublicClient;
  readonly walletClient?: WalletClient;
  /** P6 reference gas shown by the simulation on accepted verifications (see `loadP6GasReference`). */
  readonly verifyCredentialGas?: number;
  /** Identity container (P13); only wired when the `auth` feature flag is enabled. */
  readonly identity?: IdentityContainer;
}

interface UseCaseParts {
  readonly issuer: Issuer;
  readonly issuers: IssuerRegistry;
  readonly signer: CredentialSigner;
  readonly proofEngine: ProofEngine;
  readonly credentials: CredentialRepository;
  readonly challenges: ChallengeStore;
  readonly holderKeyring: HolderKeyring;
  readonly clock: Clock;
  readonly randomness: Randomness;
  readonly disclosure?: DisclosureControl;
  readonly verifyCredentialGas?: number;
  readonly features: FeatureSet;
}

/**
 * The decision stays in the composition root: the use case only receives a `DisclosureControl` (or
 * none), so `generateProof` never reads a flag (docs/architecture/feature-flag.md, section 3).
 */
export const disclosureFor = (features: FeatureSet, control: DisclosureControl | undefined): DisclosureControl | undefined =>
  isEnabled(features, 'disclosure-control') ? control : undefined;

/** Binds the use cases to their ports. Pure wiring: it opens no connection and reads no file. */
const wireUseCases = (parts: UseCaseParts) => {
  const { issuer, issuers, signer, proofEngine, credentials, challenges, holderKeyring, clock, randomness } = parts;
  const { verifyCredentialGas, disclosure, features } = parts;
  const issueCredential = makeIssueCredential({ credentials, issuers, signer, clock, randomness });
  const issueChallenge = makeIssueChallenge({ challenges, clock, randomness });
  const generateProof = makeGenerateProof({ credentials, proofEngine, ...(disclosure ? { disclosure } : {}) });
  const verifyCredential = makeVerifyCredential({ challenges, issuers, proofEngine, clock });
  return {
    issuer,
    clock,
    holderKeyring,
    issueCredential,
    issueChallenge,
    generateProof,
    verifyCredential,
    resolveFeatures: makeResolveFeatures({ features }),
    getIssuerProfile: makeGetIssuerProfile({ issuer, issuers }),
    listCredentials: makeListCredentials({ credentials }),
    listChallenges: makeListChallenges({ challenges, clock }),
    // Pure catalog read; kept on the container so every operation names one use case (operations.ts).
    listScenarios,
    runScenario: makeRunScenario({
      issuer,
      issuers,
      holderKeyring,
      clock,
      issueCredential,
      issueChallenge,
      generateProof,
      verifyCredential,
      ...(verifyCredentialGas === undefined ? {} : { verifyCredentialGas }),
    }),
  };
};

const createChainClients = (config: AppConfig, overrides: ContainerOverrides) => {
  const { chain } = config;
  const publicClient = overrides.publicClient ?? createPublicClient({ chain: hardhat, transport: http(chain.rpcUrl) });
  const walletClient =
    overrides.walletClient ??
    createWalletClient({
      chain: hardhat,
      transport: http(chain.rpcUrl),
      ...(chain.registryOwnerPrivateKey ? { account: privateKeyToAccount(chain.registryOwnerPrivateKey) } : {}),
    });
  return { publicClient, walletClient };
};

const createIssuerSetup = async (config: AppConfig, publicClient: PublicClient, walletClient: WalletClient) => {
  const signer = await createEddsaCredentialSigner(config.issuer.privateKey);
  const issuer: Issuer = {
    id: asIssuerId(config.issuer.id),
    name: config.issuer.name,
    publicKey: signer.publicKey,
  };
  const issuers = createOnChainIssuerRegistry({
    publicClient,
    walletClient,
    contractAddress: config.chain.issuerRegistryAddress,
    issuers: [issuer],
  });
  return { issuer, issuers, signer };
};

const createProofEngineSetup = async (
  issuers: IssuerRegistry,
  publicClient: PublicClient,
  credentialVerifierAddress: `0x${string}`,
) => {
  const snarkjsEngine = await createSnarkjsProofEngine({ variant: fullVariant, issuers });
  const proofEngine = createOnChainProofEngine({
    generator: snarkjsEngine,
    variant: fullVariant,
    publicClient,
    credentialVerifierAddress,
  });
  return { snarkjsEngine, proofEngine };
};

export const createContainer = async (
  config: AppConfig,
  identityConfig: IdentityConfig | undefined,
  overrides: ContainerOverrides = {},
) => {
  const { publicClient, walletClient } = createChainClients(config, overrides);
  const { issuer, issuers, signer } = await createIssuerSetup(config, publicClient, walletClient);
  const { snarkjsEngine, proofEngine } = await createProofEngineSetup(
    issuers,
    publicClient,
    config.chain.credentialVerifierAddress,
  );

  const features = overrides.features ?? defaultFeatureSet();
  const disclosure = disclosureFor(features, overrides.disclosure);

  const identity =
    overrides.identity ?? (identityConfig && isEnabled(features, 'auth') ? createIdentityContainer(identityConfig) : undefined);

  const useCases = wireUseCases({
    features,
    issuer,
    issuers,
    signer,
    proofEngine,
    credentials: overrides.credentials ?? createInMemoryCredentialRepository(),
    challenges: overrides.challenges ?? createInMemoryChallengeStore(),
    holderKeyring: overrides.holderKeyring ?? createInMemoryHolderKeyring(),
    clock: systemClock,
    randomness: cryptoRandomness,
    ...(disclosure ? { disclosure } : {}),
    ...(overrides.verifyCredentialGas === undefined ? {} : { verifyCredentialGas: overrides.verifyCredentialGas }),
  });

  return {
    ...useCases,
    issuers,
    ...(identity ? { identity } : {}),
    close: async () => {
      await snarkjsEngine.close();
      identity?.close();
    },
  };
};

export type Container = Awaited<ReturnType<typeof createContainer>>;
