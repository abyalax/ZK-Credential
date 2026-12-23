// Solidity compiler and network settings shared by the root and contracts Hardhat configs.
export const solidity = {
  version: '0.8.24',
  settings: { optimizer: { enabled: true, runs: 200 } },
};

export const networks = {
  hardhat: { type: 'edr-simulated', chainType: 'l1' },
  localhost: { type: 'http', chainType: 'l1', url: 'http://127.0.0.1:8545' },
} as const;
