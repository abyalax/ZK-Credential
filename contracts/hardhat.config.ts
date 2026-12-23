import { defineConfig } from 'hardhat/config';
import { networks, solidity } from './hardhat.shared.js';

/**
 * Local-only chain setup (P4.1). Everything runs offline: tests use the in-process `hardhat`
 * network, `pnpm chain:node` serves the same simulated network on http://127.0.0.1:8545.
 * Run Hardhat through the package scripts, which pass `--config contracts/hardhat.config.ts`.
 */
export default defineConfig({
  solidity,
  paths: {
    sources: './src',
    artifacts: './artifacts',
    cache: './cache',
  },
  networks,
});
