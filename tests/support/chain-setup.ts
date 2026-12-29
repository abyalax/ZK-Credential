import { deployOwnedStack } from '../chain/support/deploy-verifier.js';
import { startLocalChain } from '../chain/support/local-chain.js';
import { useRecordedSuite } from '../security/test-recorder.js';
import type { TestLifecycle } from './lifecycle.js';

/** Starts a fresh in-process Hardhat chain and deploys the verifier contracts used by E2E tests. */
const startDeployedChain = async (lifecycle: TestLifecycle) => {
  const chain = lifecycle.track(await startLocalChain());
  const { owner, walletClient, deployed } = await deployOwnedStack(chain);
  return { chain, owner, walletClient, deployed };
};

/** A recorded suite that can start a deployed chain, closed together with the suite's resources. */
export const useChainSuite = (suite: string) => {
  const { lifecycle, record } = useRecordedSuite(suite);
  return { lifecycle, record, startChain: () => startDeployedChain(lifecycle) };
};
