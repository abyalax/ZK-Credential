import { join } from 'node:path';
import { REPOSITORY_ROOT } from '@zk-credential/server/src/infrastructure.js';
import { createHardhatRuntimeEnvironment } from 'hardhat/hre';
import {
  type Account,
  type Address,
  type Chain,
  createPublicClient,
  createWalletClient,
  custom,
  type EIP1193RequestFn,
  type PublicClient,
  type Transport,
  type WalletClient,
} from 'viem';
import { hardhat } from 'viem/chains';
import hardhatConfig from '../../../contracts/hardhat.config.js';

export interface LocalChain {
  readonly publicClient: PublicClient;
  readonly accounts: readonly Address[];
  /** Wallet client acting as one of the unlocked Hardhat accounts. */
  readonly walletFor: (account: Address) => WalletClient<Transport, Chain, Account>;
  /** Releases the in-process Hardhat provider. */
  readonly close: () => Promise<void>;
}

/**
 * Starts the in-process simulated Hardhat network (no node process, no network access). Each call
 * gives a fresh chain, so tests do not share state.
 */
export const startLocalChain = async (): Promise<LocalChain> => {
  const hre = await createHardhatRuntimeEnvironment(
    hardhatConfig,
    { config: join(REPOSITORY_ROOT, 'contracts', 'hardhat.config.ts') },
    REPOSITORY_ROOT,
  );
  const connection = await hre.network.create({ network: 'hardhat', chainType: 'l1' });
  const transport = custom(connection.provider as unknown as { request: EIP1193RequestFn });
  const publicClient = createPublicClient({ chain: hardhat, transport });
  const accounts = await createWalletClient({ chain: hardhat, transport }).getAddresses();
  return {
    publicClient,
    accounts,
    walletFor: (account) => createWalletClient({ account, chain: hardhat, transport }),
    close: () => connection.close(),
  };
};
