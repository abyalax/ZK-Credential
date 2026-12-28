import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { RunSummary } from '@zk-credential/core/src/application/index.js';
import { defaultFeatureSet } from '@zk-credential/core/src/domain/index.js';
import {
  type Container,
  createContainer,
  createDiplomaServices,
  loadConfig,
} from '@zk-credential/server/src/composition/index.js';
import { createApp } from '@zk-credential/server/src/http/index.js';
import { createInMemoryCredentialRepository } from '@zk-credential/server/src/infrastructure.js';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startDeployedChain } from '../support/chain-setup.js';
import { httpJson, startLoopbackServer } from '../support/http-client.js';
import { TestLifecycle } from '../support/lifecycle.js';
import { createTestRecorder } from '../security/test-recorder.js';

/**
 * U1: the simulation server end to end, with real Groth16 proofs and the in-process Hardhat chain, as
 * docs/ui/contract.md asks ("Tes kontrak", sisi server). Needs `pnpm setup:zk full`, `pnpm chain:sync`
 * and `pnpm chain:build` (`pnpm test:e2e`). Runs on one machine at a time: peak memory is the B4 prover's.
 */

let container: Container;
let base: string;
const lifecycle = new TestLifecycle();
const { record, flush } = createTestRecorder('e2e-http-flow');

beforeAll(async () => {
  const { chain, walletClient, deployed } = await startDeployedChain(lifecycle);
  const credentials = createInMemoryCredentialRepository();
  container = await createContainer(
    loadConfig({
      ISSUER_REGISTRY_ADDRESS: deployed.issuerRegistry,
      CREDENTIAL_VERIFIER_ADDRESS: deployed.credentialVerifier,
      ISSUER_PRIVATE_KEY: '33'.repeat(32),
    }),
    undefined,
    { publicClient: chain.publicClient, walletClient, credentials },
  );
  lifecycle.track(container);
  await container.issuers.addIssuer(container.issuer.publicKey);

  const { app } = await createApp({
    services: {
      ...container,
      diplomas: createDiplomaServices({
        stateDir: join(tmpdir(), 'zk-e2e-diploma'),
        issuer: container.issuer,
        issuers: container.issuers,
        credentials,
      }),
    },
    features: defaultFeatureSet(),
  });
  ({ base } = await startLoopbackServer(app, lifecycle));
});

afterAll(async () => {
  await lifecycle.close();
  await flush();
});

function call<T>(method: string, path: string, body?: unknown): Promise<T> {
  return httpJson<T>(base, method, path, body);
}

/** Starts a run and reads its stream to the end. */
const runScenario = async (scenarioId: string): Promise<RunSummary> => {
  const { runId } = await call<{ runId: string }>('POST', '/api/runs', { configuration: 'B4', scenarioId });
  const text = await (await fetch(`${base}/api/runs/${runId}/events`)).text();
  const block = text.split('\n\n').find((part) => part.startsWith('event: run.completed'));
  if (!block) throw new Error(`run ${runId} ended without run.completed`);
  return JSON.parse(block.split('\n')[1]?.slice(6) ?? '') as RunSummary;
};

type Envelope<T> = { ok: true; value: T } | { ok: false; error: string };

describe('role endpoints with real proofs', () => {
  it('issues, challenges, proves and verifies; the replay is rejected', async () => {
    const started = performance.now();
    expect(await call('GET', '/api/issuer')).toMatchObject({ registered: true });
    const issued = await call<Envelope<{ id: string }>>('POST', '/api/issuer/credentials', {
      studentNumber: '2210001',
      fullName: 'E2E Student',
      degree: 'S.Kom.',
      graduationDate: '2026-08-01',
      gpa: 375,
    });
    if (!issued.ok) throw new Error(issued.error);
    const challenge = await call<{ value: string }>('POST', '/api/verifier/challenges', {
      verifierId: 'verifier-e2e',
      ttlMs: 60_000,
    });
    const proof = await call<Envelope<unknown>>('POST', '/api/holder/proofs', {
      credentialId: issued.value.id,
      challenge: challenge.value,
      verifierId: 'verifier-e2e',
      threshold: 300,
    });
    if (!proof.ok) throw new Error(proof.error);

    const body = { proof: proof.value, verifierId: 'verifier-e2e', requiredThreshold: 300 };
    const firstVerify = await call('POST', '/api/verifier/verifications', body);
    expect(firstVerify).toMatchObject({ accepted: true, reason: 'ACCEPTED' });
    const secondVerify = await call('POST', '/api/verifier/verifications', body);
    expect(secondVerify).toMatchObject({
      accepted: false,
      reason: 'CHALLENGE_ALREADY_USED',
    });
    const durationMs = Math.round(performance.now() - started);

    record({
      testId: 'e2e-http-role-endpoints',
      passed: true,
      durationMs,
      metadata: {
        firstVerification: firstVerify,
        secondVerification: secondVerify,
      },
    });
  });
});

describe('simulation runs with real proofs: same outcome as P5 on B4', () => {
  it.each([
    ['valid-accepted', 'ACCEPTED'],
    ['holder-without-key', 'PROVE_FAILED'],
    ['gpa-below-threshold', 'PROVE_FAILED'],
    ['replay-same-proof', 'CHALLENGE_ALREADY_USED'],
    ['replay-relabelled-challenge', 'PROOF_INVALID'],
    ['proof-bytes-tampered', 'PROOF_INVALID'],
    ['challenge-expired', 'CHALLENGE_EXPIRED'],
  ])('%s -> %s', async (scenarioId, reason) => {
    const started = performance.now();
    const result = await runScenario(scenarioId);
    expect(result.outcome.reason).toBe(reason);
    const durationMs = Math.round(performance.now() - started);

    record({
      testId: `e2e-http-simulation-${scenarioId}`,
      passed: true,
      durationMs,
      metadata: { scenarioId, expectedReason: reason, actualReason: result.outcome.reason },
    });
  });
});
