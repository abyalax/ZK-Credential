import { join } from 'node:path';
import { createFileReadSlice } from '@zk-credential/cli/src/context.js';
import type { CliContext } from '@zk-credential/cli/src/index.js';
import { runCli } from '@zk-credential/cli/src/index.js';
import { defaultFeatureSet } from '@zk-credential/core/src/domain/feature/index.js';
import { createContainer, loadConfig } from '@zk-credential/server/src/composition/index.js';
import { createFileChallengeStore, createFileCredentialRepository } from '@zk-credential/server/src/infrastructure.js';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { startDeployedChain } from '../support/chain-setup.js';
import { TestLifecycle } from '../support/lifecycle.js';
import { createTestRecorder } from '../security/test-recorder.js';

/**
 * P7: the whole simulation through the CLI against the in-process Hardhat chain, with real Groth16
 * proofs. Needs `pnpm setup:zk full`, `pnpm chain:sync` and `pnpm chain:build` (`pnpm test:e2e`).
 */

const VERIFIER = 'verifier-e2e';

let stateDir: string;
let context: CliContext;
const lifecycle = new TestLifecycle();
const { record, flush } = createTestRecorder('e2e-cli-flow');

const run = async (...argv: string[]) => {
  const out: string[] = [];
  const errors: string[] = [];
  const code = await runCli(argv, { stdout: (t) => out.push(t), stderr: (t) => errors.push(t) }, context);
  const text = out.join('\n');
  return { code, errors: errors.join('\n'), json: text ? JSON.parse(text) : undefined };
};

/** Requests a fresh challenge, then proves the credential against it at the given GPA threshold. */
const proveAt = async (credentialId: string, threshold: string) => {
  const { json: challenge } = await run('challenge', `--verifier-id=${VERIFIER}`);
  return run(
    'prove',
    `--credential-id=${credentialId}`,
    `--challenge=${challenge.value}`,
    `--verifier-id=${VERIFIER}`,
    `--threshold=${threshold}`,
  );
};

beforeAll(async () => {
  const { chain, walletClient, deployed } = await startDeployedChain(lifecycle);

  stateDir = await lifecycle.temporaryDirectory('zk-credential-e2e-');
  const config = loadConfig({
    ISSUER_REGISTRY_ADDRESS: deployed.issuerRegistry,
    CREDENTIAL_VERIFIER_ADDRESS: deployed.credentialVerifier,
    ISSUER_PRIVATE_KEY: '33'.repeat(32),
  });
  context = {
    stateDir,
    features: defaultFeatureSet(),
    runBench: async () => 0,
    openReadSlice: () => createFileReadSlice(stateDir),
    openContainer: () =>
      createContainer(config, undefined, {
        credentials: createFileCredentialRepository(join(stateDir, 'credentials.json')),
        challenges: createFileChallengeStore(join(stateDir, 'challenges.json')),
        publicClient: chain.publicClient,
        walletClient,
      }),
    openIdentityContainer: async () => undefined,
  };
});

afterAll(async () => {
  await lifecycle.close();
  await flush();
});

let credentialId: string;
let proofFile: string;

describe('CLI -> local chain -> accepted', () => {
  it('keygen, register-issuer and issue', async () => {
    const started = performance.now();
    expect((await run('keygen')).code).toBe(0);
    expect((await run('register-issuer')).json).toMatchObject({ registered: true });
    const issued = await run(
      'issue',
      '--student-number=2210001',
      '--name=Test Student',
      '--degree=S1 Teknik Komputer',
      '--graduation-date=2026-08-01',
      '--gpa=3.75',
    );
    expect(issued.code).toBe(0);
    credentialId = issued.json.credentialId;
    const durationMs = Math.round(performance.now() - started);

    record({
      testId: 'e2e-cli-keygen-register-issue',
      passed: true,
      durationMs,
      metadata: { credentialId },
    });
  });

  it('challenge -> prove -> verify accepts, and never prints the holder private key', async () => {
    const started = performance.now();
    const proved = await proveAt(credentialId, '3.50');
    expect(proved.code).toBe(0);
    expect(JSON.stringify(proved.json)).not.toContain('privateKey');
    proofFile = proved.json.proofFile;

    const verified = await run('verify', `--proof=${proofFile}`, `--verifier-id=${VERIFIER}`, '--threshold=3.50');
    expect(verified.code).toBe(0);
    expect(verified.json).toMatchObject({ accepted: true, verifierId: VERIFIER });
    const durationMs = Math.round(performance.now() - started);

    record({
      testId: 'e2e-cli-challenge-prove-verify',
      passed: true,
      durationMs,
      metadata: { accepted: verified.json.accepted, verifierId: verified.json.verifierId },
    });
  });
});

describe('CLI -> local chain -> rejected', () => {
  it('rejects replay of the same proof (exit code 2)', async () => {
    const started = performance.now();
    const replay = await run('verify', `--proof=${proofFile}`, `--verifier-id=${VERIFIER}`, '--threshold=3.50');
    expect(replay.code).toBe(2);
    expect(replay.json).toMatchObject({ accepted: false, stage: 'verify', reason: 'CHALLENGE_ALREADY_USED' });
    const durationMs = Math.round(performance.now() - started);

    record({
      testId: 'e2e-cli-replay-rejection',
      passed: true,
      durationMs,
      metadata: { accepted: replay.json.accepted, reason: replay.json.reason },
    });
  });

  it('refuses to prove a threshold above the GPA', async () => {
    const started = performance.now();
    const proved = await proveAt(credentialId, '3.90');
    expect(proved.code).toBe(1);
    expect(proved.errors).toContain('ATTRIBUTE_BELOW_THRESHOLD');
    const durationMs = Math.round(performance.now() - started);

    record({
      testId: 'e2e-cli-threshold-above-gpa',
      passed: true,
      durationMs,
      metadata: { errorCode: proved.code, errorContains: 'ATTRIBUTE_BELOW_THRESHOLD' },
    });
  });
});
