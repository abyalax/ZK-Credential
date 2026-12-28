import type { Issuer, Proof } from '@zk-credential/core/src/domain/index.js';
import {
  BN254_FIELD_ORDER,
  createEddsaCredentialSigner,
  type createOnChainIssuerRegistry,
  createOnChainProofEngine,
  createSnarkjsProofEngine,
  createStaticIssuerRegistry,
  fullVariant,
  generateHolderKeyPair,
  type HolderKeyPair,
  issuerKeyHash,
  loadContractArtifact,
  type SnarkjsProofEngine,
  toVerifyCredentialArgs,
  type VerifyCredentialArgs,
} from '@zk-credential/server/src/infrastructure.js';
import type { Address } from 'viem';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createHarness } from '../support/harness.js';
import { TestLifecycle } from '../support/lifecycle.js';
import { type TestResult, writeTestResults } from '../support/report/index.js';
import { deterministic, zkPolicy as policy } from '../support/zk-fixtures.js';
import { deployVerifierWithRegistry } from './support/deploy-verifier.js';
import { type LocalChain, startLocalChain } from './support/local-chain.js';

/**
 * P4.3: contract tests on the in-process Hardhat network with real Groth16 proofs of the `full`
 * circuit. Needs `pnpm setup:zk full`, `pnpm chain:sync` and `pnpm chain:build` (`pnpm test:chain`).
 */

let issuer: Issuer;
let signer: Awaited<ReturnType<typeof createEddsaCredentialSigner>>;
let holder: HolderKeyPair;
let snarkjsEngine: SnarkjsProofEngine;
let proof: Proof;
let args: VerifyCredentialArgs;
const lifecycle = new TestLifecycle();
const testResults: TestResult[] = [];

beforeAll(async () => {
  signer = await createEddsaCredentialSigner('22'.repeat(32));
  issuer = { id: 'issuer-p4' as Issuer['id'], name: 'P4 test issuer', publicKey: signer.publicKey };
  holder = await generateHolderKeyPair(deterministic(0x22));
  snarkjsEngine = await createSnarkjsProofEngine({
    variant: fullVariant,
    issuers: createStaticIssuerRegistry([issuer]),
  });
  lifecycle.track(snarkjsEngine);

  const h = createHarness({ proofEngine: snarkjsEngine, signer, issuer, holder });
  proof = await h.presentProof(await h.issueTestCredential(375));
  args = toVerifyCredentialArgs(JSON.parse(proof.payload));
});

afterAll(async () => {
  await lifecycle.close();
  // Write test results to files
  await writeTestResults('chain-credential-verifier', testResults);
});

interface Setup {
  readonly chain: LocalChain;
  readonly owner: Address;
  readonly stranger: Address;
  readonly registryAddress: Address;
  readonly verifierAddress: Address;
  readonly registry: ReturnType<typeof createOnChainIssuerRegistry>;
  readonly engine: ReturnType<typeof createOnChainProofEngine>;
  readonly callVerify: (pubSignals?: VerifyCredentialArgs['pubSignals'], pA?: VerifyCredentialArgs['pA']) => Promise<boolean>;
}

/** Fresh chain with the contracts deployed; the test issuer is registered only when asked. */
const setup = async ({ registerIssuer }: { registerIssuer: boolean }): Promise<Setup> => {
  const chain = lifecycle.track(await startLocalChain());
  const [owner, stranger] = chain.accounts as [Address, Address];
  const { deployed, registry } = await deployVerifierWithRegistry(chain, owner, issuer, { registerIssuer });

  const { abi } = await loadContractArtifact('CredentialVerifier');
  const engine = createOnChainProofEngine({
    generator: snarkjsEngine,
    variant: fullVariant,
    publicClient: chain.publicClient,
    credentialVerifierAddress: deployed.credentialVerifier,
  });
  return {
    chain,
    owner,
    stranger,
    registryAddress: deployed.issuerRegistry,
    verifierAddress: deployed.credentialVerifier,
    registry,
    engine,
    callVerify: async (pubSignals = args.pubSignals, pA = args.pA) =>
      (await chain.publicClient.readContract({
        address: deployed.credentialVerifier,
        abi,
        functionName: 'verifyCredential',
        args: [pA, args.pB, args.pC, pubSignals],
      })) as boolean,
  };
};

const withSignal = (index: number, value: bigint): VerifyCredentialArgs['pubSignals'] => {
  const copy = [...args.pubSignals] as [bigint, bigint, bigint, bigint];
  copy[index] = value;
  return copy;
};

/** Sets up a chain, then issues and presents a credential through a harness on that chain. */
const presentFor = async ({ registerIssuer }: { readonly registerIssuer: boolean }) => {
  const { engine } = await setup({ registerIssuer });
  const h = createHarness({ proofEngine: engine, signer, issuer, holder });
  return { h, presented: await h.presentProof(await h.issueTestCredential(375)) };
};

describe('CredentialVerifier: honest flow - basic verification', () => {
  it('accepts a valid proof from a registered issuer', async () => {
    const started = performance.now();
    const { callVerify } = await setup({ registerIssuer: true });
    const result = await callVerify();
    const durationMs = Math.round(performance.now() - started);
    const passed = result === true;

    testResults.push({
      testId: 'chain-valid-proof-registered-issuer',
      status: passed ? 'passed' : 'failed',
      durationMs,
      error: passed ? undefined : `Expected true, got ${result}`,
      metadata: { result },
    });

    expect(result).toBe(true);
  });
});

describe('CredentialVerifier: honest flow - public signal order', () => {
  it('matches the public signal order of the circuit', async () => {
    const started = performance.now();
    const { chain, verifierAddress } = await setup({ registerIssuer: true });
    const { abi } = await loadContractArtifact('CredentialVerifier');
    const position = (name: string) => chain.publicClient.readContract({ address: verifierAddress, abi, functionName: name });

    const positions = await Promise.all(['ISSUER_KEY_HASH', 'GPA_THRESHOLD', 'CHALLENGE', 'VERIFIER_ID'].map(position));
    const expectedPositions = [0n, 1n, 2n, 3n];
    const issuerHash = await issuerKeyHash(issuer.publicKey);
    const gpaThreshold = args.pubSignals[1];

    const durationMs = Math.round(performance.now() - started);
    const positionsMatch =
      positions.length === expectedPositions.length && positions.every((p, i) => (p as bigint) === expectedPositions[i]);
    const passed = positionsMatch && args.pubSignals[0] === issuerHash && gpaThreshold === 300n;

    testResults.push({
      testId: 'chain-public-signal-order',
      status: passed ? 'passed' : 'failed',
      durationMs,
      error: passed ? undefined : 'Public signal order mismatch',
      metadata: {
        positions: positions.map((p) => (p as bigint).toString()),
        expectedPositions: expectedPositions.map((p) => p.toString()),
        issuerHashMatch: args.pubSignals[0] === issuerHash,
        gpaThresholdMatch: gpaThreshold === 300n,
      },
    });

    expect(positions).toEqual(expectedPositions);
    expect(args.pubSignals[0]).toBe(issuerHash);
    expect(args.pubSignals[1]).toBe(300n);
  });
});

describe('CredentialVerifier: honest flow - domain integration', () => {
  it('runs the whole domain flow through the on-chain proof engine', async () => {
    const started = performance.now();
    const { h, presented } = await presentFor({ registerIssuer: true });

    const result = await h.verifyCredential({ proof: presented, policy });
    const durationMs = Math.round(performance.now() - started);
    const passed = result.ok === true;

    testResults.push({
      testId: 'chain-domain-flow',
      status: passed ? 'passed' : 'failed',
      durationMs,
      error: passed ? undefined : result.error,
      metadata: { result },
    });

    expect(result).toMatchObject({ ok: true });
  });
});

describe('CredentialVerifier: rejections - unregistered issuer', () => {
  it('reverts for an issuer that is not registered', async () => {
    const started = performance.now();
    const { callVerify, engine } = await setup({ registerIssuer: false });

    let reverted = false;
    try {
      await callVerify();
    } catch (error) {
      reverted = /UntrustedIssuer/.test((error as Error).message);
    }
    const engineResult = await engine.verify(proof);
    const durationMs = Math.round(performance.now() - started);
    const passed = reverted && engineResult === false;

    testResults.push({
      testId: 'chain-unregistered-issuer-revert',
      status: passed ? 'passed' : 'failed',
      durationMs,
      error: passed ? undefined : `Reverted: ${reverted}, Engine verify: ${engineResult}`,
      metadata: { reverted, engineResult },
    });

    await expect(callVerify()).rejects.toThrow(/UntrustedIssuer/);
    expect(engineResult).toBe(false);
  });

  it('turns an unregistered issuer into PROOF_INVALID in the domain flow', async () => {
    const started = performance.now();
    const { h, presented } = await presentFor({ registerIssuer: false });

    const result = await h.verifyCredential({ proof: presented, policy });
    const durationMs = Math.round(performance.now() - started);
    const passed = result.ok === false && (!result.ok ? result.error === 'PROOF_INVALID' : false);

    testResults.push({
      testId: 'chain-unregistered-issuer-domain-flow',
      status: passed ? 'passed' : 'failed',
      durationMs,
      error: passed ? undefined : !result.ok ? result.error : 'Expected error',
      metadata: { result },
    });

    expect(result).toEqual({
      ok: false,
      error: 'PROOF_INVALID',
    });
  });
});

describe('CredentialVerifier: rejections - tampered proofs', () => {
  it('rejects a tampered proof point', async () => {
    const started = performance.now();
    const { callVerify } = await setup({ registerIssuer: true });
    const result = await callVerify(undefined, [args.pA[0] + 1n, args.pA[1]]);
    const durationMs = Math.round(performance.now() - started);
    const passed = result === false;

    testResults.push({
      testId: 'chain-tampered-proof-point',
      status: passed ? 'passed' : 'failed',
      durationMs,
      error: passed ? undefined : `Expected false, got ${result}`,
      metadata: { result },
    });

    expect(result).toBe(false);
  });
});

describe('CredentialVerifier: rejections - tampered signals', () => {
  it.each([
    ['gpaThreshold', 1, 200n],
    ['challenge', 2, 12345n],
    ['verifierId', 3, 12345n],
  ])('rejects a tampered %s public signal', async (_name, index, value) => {
    const started = performance.now();
    const { callVerify } = await setup({ registerIssuer: true });
    const result = await callVerify(withSignal(index, value));
    const durationMs = Math.round(performance.now() - started);
    const passed = result === false;
    testResults.push({
      testId: `chain-tampered-signal-${_name}`,
      status: passed ? 'passed' : 'failed',
      durationMs,
      error: passed ? undefined : `Expected false, got ${result}`,
      metadata: { signalName: _name, index, value, result },
    });
    expect(result).toBe(false);
  });

  it('rejects another registered issuer swapped into the signals', async () => {
    const started = performance.now();
    const { callVerify, registry } = await setup({ registerIssuer: true });
    const otherKey = '3:4';
    await registry.addIssuer(otherKey);
    const result = await callVerify(withSignal(0, await issuerKeyHash(otherKey)));
    const durationMs = Math.round(performance.now() - started);
    const passed = result === false;
    testResults.push({
      testId: 'chain-swapped-issuer-signal',
      status: passed ? 'passed' : 'failed',
      durationMs,
      error: passed ? undefined : `Expected false, got ${result}`,
      metadata: { result },
    });
    expect(result).toBe(false);
  });

  it('rejects a public signal outside the BN254 field', async () => {
    const started = performance.now();
    const { callVerify } = await setup({ registerIssuer: true });
    const result = await callVerify(withSignal(3, args.pubSignals[3] + BN254_FIELD_ORDER));
    const durationMs = Math.round(performance.now() - started);
    const passed = result === false;
    testResults.push({
      testId: 'chain-signal-outside-field',
      status: passed ? 'passed' : 'failed',
      durationMs,
      error: passed ? undefined : `Expected false, got ${result}`,
      metadata: { result },
    });
    expect(result).toBe(false);
  });
});

describe('IssuerRegistry - owner access control', () => {
  it('lets only the owner register issuers', async () => {
    const started = performance.now();
    const { chain, owner, stranger, registryAddress } = await setup({ registerIssuer: false });
    const { abi } = await loadContractArtifact('IssuerRegistry');
    const hash = await issuerKeyHash(issuer.publicKey);

    let reverted = false;
    try {
      await chain.walletFor(stranger).writeContract({
        address: registryAddress,
        abi,
        functionName: 'addIssuer',
        args: [hash],
      });
    } catch (error) {
      reverted = /NotOwner/.test((error as Error).message);
    }

    const isTrusted = await chain.publicClient.readContract({
      address: registryAddress,
      abi,
      functionName: 'isTrusted',
      args: [hash],
    });

    const contractOwner = await chain.publicClient.readContract({
      address: registryAddress,
      abi,
      functionName: 'owner',
    });

    const durationMs = Math.round(performance.now() - started);
    const passed = reverted && isTrusted === false && contractOwner === owner;

    testResults.push({
      testId: 'chain-registry-owner-only',
      status: passed ? 'passed' : 'failed',
      durationMs,
      error: passed ? undefined : `Reverted: ${reverted}, isTrusted: ${isTrusted}, owner: ${contractOwner}`,
      metadata: { reverted, isTrusted, contractOwner: (contractOwner as bigint).toString() },
    });

    await expect(
      chain.walletFor(stranger).writeContract({
        address: registryAddress,
        abi,
        functionName: 'addIssuer',
        args: [hash],
      }),
    ).rejects.toThrow(/NotOwner/);
    expect(isTrusted).toBe(false);
    expect(contractOwner).toBe(owner);
  });
});

describe('IssuerRegistry - duplicate prevention', () => {
  it('rejects the same issuer twice and emits an event on success', async () => {
    const started = performance.now();
    const { chain, registry, registryAddress } = await setup({ registerIssuer: true });
    const { abi } = await loadContractArtifact('IssuerRegistry');

    let rejected = false;
    try {
      await registry.addIssuer(issuer.publicKey);
    } catch {
      rejected = true;
    }

    const logs = await chain.publicClient.getContractEvents({
      address: registryAddress,
      abi,
      eventName: 'IssuerAdded',
      fromBlock: 0n,
    });

    const expectedHash = await issuerKeyHash(issuer.publicKey);
    const logArgs = logs[0]?.args as { publicKeyHash?: bigint } | undefined;
    const durationMs = Math.round(performance.now() - started);
    const passed = rejected && logs.length === 1 && logArgs?.publicKeyHash === expectedHash;

    testResults.push({
      testId: 'chain-registry-duplicate-rejection',
      status: passed ? 'passed' : 'failed',
      durationMs,
      error: passed ? undefined : `Rejected: ${rejected}, logs: ${logs.length}`,
      metadata: {
        rejected,
        logCount: logs.length,
        logArgs: logArgs ? { publicKeyHash: logArgs.publicKeyHash?.toString() } : undefined,
      },
    });

    await expect(registry.addIssuer(issuer.publicKey)).rejects.toThrow();
    expect(logs).toHaveLength(1);
    expect(logs[0]?.args).toMatchObject({ publicKeyHash: expectedHash });
  });
});

describe('IssuerRegistry - trust reporting', () => {
  it('reports trust to the domain through list()', async () => {
    const started = performance.now();
    const { registry } = await setup({ registerIssuer: true });
    const result = await registry.list();
    const durationMs = Math.round(performance.now() - started);
    const passed = result.length === 1 && result[0]?.id === issuer.id && result[0]?.name === issuer.name;

    testResults.push({
      testId: 'chain-registry-list',
      status: passed ? 'passed' : 'failed',
      durationMs,
      error: passed ? undefined : `Expected [issuer], got ${JSON.stringify(result)}`,
      metadata: { result: result.map((r) => ({ id: r.id, name: r.name })) },
    });

    expect(result).toEqual([issuer]);
  });
});
