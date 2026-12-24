import type { Issuer } from '@zk-credential/core/src/domain/index.js';
import { createOnChainIssuerRegistry } from '@zk-credential/database/src/persistence/on-chain-issuer-registry.js';
import { deployCredentialVerifierStack } from '@zk-credential/proof-system/src/chain/deploy.js';
import type { Address } from 'viem';
import type { LocalChain } from './local-chain.js';

/** Deploys the verifier stack and an issuer registry on `chain`; the issuer is registered only when asked. */
export const deployVerifierWithRegistry = async (
  chain: LocalChain,
  owner: Address,
  issuer: Issuer,
  { registerIssuer }: { readonly registerIssuer: boolean },
) => {
  const deployed = await deployCredentialVerifierStack({
    publicClient: chain.publicClient,
    walletClient: chain.walletFor(owner),
  });
  const registry = createOnChainIssuerRegistry({
    publicClient: chain.publicClient,
    walletClient: chain.walletFor(owner),
    contractAddress: deployed.issuerRegistry,
    issuers: [issuer],
  });
  if (registerIssuer) await registry.addIssuer(issuer.publicKey);
  return { deployed, registry };
};

/** Deploys the verifier stack from the chain's first account; returns that account and its wallet too. */
export const deployOwnedStack = async (chain: LocalChain) => {
  const owner = chain.accounts[0];
  if (!owner) throw new Error('local chain has no accounts');
  const walletClient = chain.walletFor(owner);
  const deployed = await deployCredentialVerifierStack({ publicClient: chain.publicClient, walletClient });
  return { owner, walletClient, deployed };
};
