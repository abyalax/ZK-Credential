/**
 * On-chain gas of the hybrid model, measured from real transaction receipts on the in-process
 * Hardhat network (no node process, no network access):
 *   - one-time deployment of IssuerRegistry, Groth16Verifier and CredentialVerifier
 *   - addIssuer, paid every time a new issuer is registered (a state-changing transaction)
 * verifyCredential is a view call and costs no gas; gas.ts measures its estimate separately.
 *
 * Usage: pnpm experiment:chain-gas [--issuers=10]
 * Needs: pnpm setup:zk full, pnpm chain:sync and pnpm chain:build (for the contract artifacts).
 */
import { loadContractArtifact } from '@zk-credential/proof-system/src/chain/contract-artifacts.js';
import { type Address, type Hex, keccak256, toHex } from 'viem';
import { runMain } from '../../scripts/utils/run-main.js';
import { type LocalChain, startLocalChain } from '../../tests/chain/support/local-chain.js';
import { type TestResult, writeTestResults } from '../../tests/support/report/index.js';

const DEFAULT_ISSUER_COUNT = 10;

export interface DeploymentGas {
  readonly contract: string;
  readonly gasUsed: number;
  readonly creationBytes: number;
}

export interface AddIssuerGas {
  readonly perIssuer: readonly number[];
  readonly first: number;
  readonly meanAfterFirst: number;
}

export interface ChainGasReport {
  readonly generatedAt: string;
  readonly network: 'hardhat-in-process';
  readonly deployments: readonly DeploymentGas[];
  readonly deploymentTotal: number;
  readonly addIssuer: AddIssuerGas;
}

const runSequentially = <T, R>(items: readonly T[], task: (item: T) => Promise<R>): Promise<R[]> =>
  items.reduce<Promise<R[]>>(async (previous, item) => [...(await previous), await task(item)], Promise.resolve([]));

const confirmed = async (chain: LocalChain, hash: Hex, failure: string) => {
  const receipt = await chain.publicClient.waitForTransactionReceipt({ hash });
  if (receipt.status !== 'success') throw new Error(failure);
  return receipt;
};

const deployMeasured = async (
  chain: LocalChain,
  owner: Address,
  name: string,
  args: readonly unknown[] = [],
): Promise<{ readonly address: Address; readonly gas: DeploymentGas }> => {
  const { abi, bytecode } = await loadContractArtifact(name);
  const walletClient = chain.walletFor(owner);
  const hash = await walletClient.deployContract({
    abi,
    bytecode,
    args,
    account: walletClient.account,
    chain: walletClient.chain,
  });
  const receipt = await confirmed(chain, hash, `Deployment of ${name} failed`);
  if (!receipt.contractAddress) throw new Error(`Deployment of ${name} returned no address`);
  return {
    address: receipt.contractAddress,
    gas: { contract: name, gasUsed: Number(receipt.gasUsed), creationBytes: (bytecode.length - 2) / 2 },
  };
};

/** Deploys in the same order as `deployCredentialVerifierStack`, so the wiring is identical. */
const deployStack = async (chain: LocalChain, owner: Address) => {
  const registry = await deployMeasured(chain, owner, 'IssuerRegistry');
  const groth16 = await deployMeasured(chain, owner, 'Groth16Verifier');
  const verifier = await deployMeasured(chain, owner, 'CredentialVerifier', [registry.address, groth16.address]);
  return {
    registry: registry.address,
    deployments: [registry.gas, groth16.gas, verifier.gas] satisfies DeploymentGas[],
  };
};

const addIssuerMeasured = async (chain: LocalChain, owner: Address, registry: Address, index: number): Promise<number> => {
  const { abi } = await loadContractArtifact('IssuerRegistry');
  const walletClient = chain.walletFor(owner);
  // Gas does not depend on the key's value, so a distinct 256-bit hash per issuer is enough here.
  const publicKeyHash = BigInt(keccak256(toHex(`issuer-${index}`)));
  const hash = await walletClient.writeContract({
    address: registry,
    abi,
    functionName: 'addIssuer',
    args: [publicKeyHash],
    account: walletClient.account,
    chain: walletClient.chain,
  });
  const receipt = await confirmed(chain, hash, `addIssuer #${index} reverted`);
  return Number(receipt.gasUsed);
};

const summarizeAddIssuer = (perIssuer: readonly number[]): AddIssuerGas => {
  const [first = 0, ...later] = perIssuer;
  const total = later.reduce((sum, value) => sum + value, 0);
  return { perIssuer, first, meanAfterFirst: later.length === 0 ? 0 : Math.round(total / later.length) };
};

const measureChainGas = async (issuerCount: number): Promise<ChainGasReport> => {
  const chain = await startLocalChain();
  try {
    const owner = chain.accounts[0];
    if (!owner) throw new Error('local chain has no accounts');
    const stack = await deployStack(chain, owner);
    const indices = Array.from({ length: issuerCount }, (_, index) => index + 1);
    const perIssuer = await runSequentially(indices, (index) => addIssuerMeasured(chain, owner, stack.registry, index));
    return {
      generatedAt: new Date().toISOString(),
      network: 'hardhat-in-process',
      deployments: stack.deployments,
      deploymentTotal: stack.deployments.reduce((sum, deployment) => sum + deployment.gasUsed, 0),
      addIssuer: summarizeAddIssuer(perIssuer),
    };
  } finally {
    await chain.close();
  }
};

const parseIssuerCount = (args: readonly string[]): number => {
  const raw = args.find((arg) => arg.startsWith('--issuers='))?.split('=')[1];
  const value = raw === undefined ? DEFAULT_ISSUER_COUNT : Number(raw);
  if (!Number.isInteger(value) || value < 2) throw new Error('--issuers must be an integer >= 2');
  return value;
};

const formatReport = (report: ChainGasReport): string => {
  const row = (label: string, gas: number): string => `  ${label.padEnd(24)} ${String(gas).padStart(10)} gas`;
  return [
    'Deployment (one-time):',
    ...report.deployments.map((deployment) => row(deployment.contract, deployment.gasUsed)),
    row('total', report.deploymentTotal),
    '',
    'addIssuer (per registration):',
    row('first issuer', report.addIssuer.first),
    row('later issuers (mean)', report.addIssuer.meanAfterFirst),
  ].join('\n');
};

const convertToTestResults = (report: ChainGasReport, _issuerCount: number): TestResult[] => {
  const results: TestResult[] = [];

  // Add deployment results
  for (const deployment of report.deployments) {
    results.push({
      testId: `deployment-${deployment.contract}`,
      status: 'passed',
      metadata: {
        contract: deployment.contract,
        gasUsed: deployment.gasUsed,
        creationBytes: deployment.creationBytes,
      },
    });
  }

  // Add addIssuer results
  for (let i = 0; i < report.addIssuer.perIssuer.length; i++) {
    const gas = report.addIssuer.perIssuer[i];
    results.push({
      testId: `add-issuer-${i + 1}`,
      status: 'passed',
      metadata: {
        issuerIndex: i + 1,
        gasUsed: gas,
      },
    });
  }

  // Add summary results
  results.push({
    testId: 'deployment-total',
    status: 'passed',
    metadata: {
      totalGas: report.deploymentTotal,
    },
  });

  results.push({
    testId: 'add-issuer-first',
    status: 'passed',
    metadata: {
      gasUsed: report.addIssuer.first,
    },
  });

  results.push({
    testId: 'add-issuer-mean-after-first',
    status: 'passed',
    metadata: {
      gasUsed: report.addIssuer.meanAfterFirst,
    },
  });

  return results;
};

const main = async (): Promise<void> => {
  const issuerCount = parseIssuerCount(process.argv.slice(2));
  const report = await measureChainGas(issuerCount);
  const testResults = convertToTestResults(report, issuerCount);

  const testReport = await writeTestResults('chain-gas', testResults, {
    issuerCount,
    network: report.network,
    deployments: report.deployments,
    deploymentTotal: report.deploymentTotal,
    addIssuer: report.addIssuer,
  });

  process.stdout.write(`${formatReport(report)}\n\nReport saved to: ${testReport.generatedAt}\n`);
};

await runMain(main);
