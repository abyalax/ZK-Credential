import { deployOwnedStack } from '../chain/support/deploy-verifier.js';
import { startLocalChain } from '../chain/support/local-chain.js';
import type { TestLifecycle } from './lifecycle.js';

/** Starts a fresh in-process Hardhat chain and deploys the verifier contracts used by E2E tests. */
export const startDeployedChain = async (lifecycle: TestLifecycle) => {
  const chain = lifecycle.track(await startLocalChain());
  const { owner, walletClient, deployed } = await deployOwnedStack(chain);
  return { chain, owner, walletClient, deployed };
};
