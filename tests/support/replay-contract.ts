import type { Proof, VerificationPolicy } from '@zk-credential/core/src/domain/index.js';
import { afterAll, describe, expect, it } from 'vitest';
import { FORGED_PAYLOAD } from './fakes.js';
import type { createHarness } from './harness.js';
import { writeTestResults, type TestResult } from './test-results.js';

type ReplayHarness = ReturnType<typeof createHarness>;

const presentFresh = (createReplayHarness: () => ReplayHarness) => async () => {
  const harness = createReplayHarness();
  return { harness, proof: await harness.presentProof(await harness.issueTestCredential()) };
};

const testSingleUseRejection = async (
  presentFresh: () => Promise<{ harness: ReplayHarness; proof: Proof }>,
  policy: VerificationPolicy,
  testResults: TestResult[],
): Promise<void> => {
  const started = performance.now();
  const { harness, proof } = await presentFresh();

  const firstResult = await harness.verifyCredential({ proof, policy });
  const firstPassed = firstResult.ok === true;

  const secondResult = await harness.verifyCredential({ proof, policy });
  const secondPassed = secondResult.ok === false && (!secondResult.ok ? secondResult.error === 'CHALLENGE_ALREADY_USED' : false);

  const durationMs = Math.round(performance.now() - started);
  const passed = firstPassed && secondPassed;

  testResults.push({
    testId: 'replay-protection-single-use',
    status: passed ? 'passed' : 'failed',
    durationMs,
    error: passed ? undefined : `First: ${firstResult.ok}, Second: ${!secondResult.ok ? secondResult.error : 'Expected error'}`,
    metadata: {
      firstVerification: firstResult,
      secondVerification: secondResult,
    },
  });

  expect(firstResult.ok).toBe(true);
  expect(secondResult).toEqual({
    ok: false,
    error: 'CHALLENGE_ALREADY_USED',
  });
};

const testFailedProofNoConsume = async (
  presentFresh: () => Promise<{ harness: ReplayHarness; proof: Proof }>,
  policy: VerificationPolicy,
  testResults: TestResult[],
): Promise<void> => {
  const started = performance.now();
  const { harness, proof } = await presentFresh();

  const firstResult = await harness.verifyCredential({ proof: { ...proof, payload: FORGED_PAYLOAD }, policy });
  const firstPassed = firstResult.ok === false && (!firstResult.ok ? firstResult.error === 'PROOF_INVALID' : false);

  const secondResult = await harness.verifyCredential({ proof, policy });
  const secondPassed = secondResult.ok === true;

  const durationMs = Math.round(performance.now() - started);
  const passed = firstPassed && secondPassed;

  testResults.push({
    testId: 'replay-protection-failed-proof-no-consume',
    status: passed ? 'passed' : 'failed',
    durationMs,
    error: passed ? undefined : `First: ${!firstResult.ok ? firstResult.error : 'Expected error'}, Second: ${secondResult.ok}`,
    metadata: {
      firstVerification: firstResult,
      secondVerification: secondResult,
    },
  });

  expect(firstResult).toEqual({
    ok: false,
    error: 'PROOF_INVALID',
  });
  expect(secondResult.ok).toBe(true);
};

const testUnknownChallengeRejection = async (
  createReplayHarness: () => ReplayHarness,
  forgeUnknownChallenge: (proof: Proof) => Proof,
  policy: VerificationPolicy,
  testResults: TestResult[],
): Promise<void> => {
  const started = performance.now();
  const harness = createReplayHarness();
  const proof = await harness.presentProof(await harness.issueTestCredential());

  const result = await harness.verifyCredential({ proof: forgeUnknownChallenge(proof), policy });
  const passed = result.ok === false && (!result.ok ? result.error === 'CHALLENGE_UNKNOWN' : false);
  const durationMs = Math.round(performance.now() - started);

  testResults.push({
    testId: 'replay-protection-unknown-challenge',
    status: passed ? 'passed' : 'failed',
    durationMs,
    error: passed ? undefined : (!result.ok ? result.error : 'Expected error'),
    metadata: {
      verification: result,
    },
  });

  expect(result).toEqual({
    ok: false,
    error: 'CHALLENGE_UNKNOWN',
  });
};

/** Shared replay protections exercised with both fake and real proof engines. */
export const describeReplayRejections = (
  name: string,
  createReplayHarness: () => ReplayHarness,
  policy: VerificationPolicy,
  forgeUnknownChallenge: (proof: Proof) => Proof,
): void => {
  const testResults: TestResult[] = [];
  const fresh = presentFresh(createReplayHarness);

  describe(name, () => {
    afterAll(async () => {
      await writeTestResults('security-replay-protection', testResults);
    });

    it('allows a valid proof once and rejects its replay', async () => {
      await testSingleUseRejection(fresh, policy, testResults);
    });

    it('does not consume a challenge when proof verification fails', async () => {
      await testFailedProofNoConsume(fresh, policy, testResults);
    });

    it('rejects a proof with a challenge the verifier never issued', async () => {
      await testUnknownChallengeRejection(createReplayHarness, forgeUnknownChallenge, policy, testResults);
    });
  });
};
