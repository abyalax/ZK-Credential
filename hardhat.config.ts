import { defineConfig } from 'hardhat/config';
import { networks, solidity } from './contracts/hardhat.shared.js';

export default defineConfig({
  solidity,
  paths: {
    sources: './contracts/src',
    artifacts: './contracts/artifacts',
    cache: './contracts/cache',
  },
  networks,
});
