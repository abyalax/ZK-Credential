import type { Proof, VerificationPolicy } from '@zk-credential/core/src/domain/index.js';
import { afterAll, describe, expect, it } from 'vitest';
import { FORGED_PAYLOAD } from './fakes.js';
import type { createHarness } from './harness.js';
import { type TestResult, writeTestResults } from './report/index.js';

type ReplayHarness = ReturnType<typeof createHarness>;

type Verification = Awaited<ReturnType<ReplayHarness['verifyCredential']>>;

interface Attempt {
  readonly proof: Proof;
  /** `ACCEPTED`, or the rejection code the verifier must return. */
  readonly expected: string;
}

interface ReplayContext {
  readonly createReplayHarness: () => ReplayHarness;
  readonly policy: VerificationPolicy;
  readonly testResults: TestResult[];
}

/** Presents one honest proof, verifies the attempts derived from it in order, then records them. */
const runReplayCase = async (
  testId: string,
  { createReplayHarness, policy, testResults }: ReplayContext,
  attemptsFor: (honest: Proof) => readonly Attempt[],
): Promise<void> => {
  const started = performance.now();
  const harness = createReplayHarness();
  const attempts = attemptsFor(await harness.presentProof(await harness.issueTestCredential()));
  const verifications = await attempts.reduce<Promise<Verification[]>>(
    async (previous, { proof }) => [...(await previous), await harness.verifyCredential({ proof, policy })],
    Promise.resolve([]),
  );

  const outcomes: string[] = verifications.map((result) => (result.ok ? 'ACCEPTED' : result.error));
  const expected = attempts.map((attempt) => attempt.expected);
  const passed = outcomes.join() === expected.join();

  testResults.push({
    testId,
    status: passed ? 'passed' : 'failed',
    durationMs: Math.round(performance.now() - started),
    error: passed ? undefined : `Expected ${expected.join(', ')}; got ${outcomes.join(', ')}`,
    metadata: { verifications },
  });

  expect(outcomes).toEqual(expected);
};

/** Shared replay protections exercised with both fake and real proof engines. */
export const describeReplayRejections = (
  name: string,
  createReplayHarness: () => ReplayHarness,
  policy: VerificationPolicy,
  forgeUnknownChallenge: (proof: Proof) => Proof,
): void => {
  const testResults: TestResult[] = [];
  const context: ReplayContext = { createReplayHarness, policy, testResults };

  describe(name, () => {
    afterAll(async () => {
      await writeTestResults('security-replay-protection', testResults);
    });

    it('allows a valid proof once and rejects its replay', async () => {
      await runReplayCase('replay-protection-single-use', context, (proof) => [
        { proof, expected: 'ACCEPTED' },
        { proof, expected: 'CHALLENGE_ALREADY_USED' },
      ]);
    });

    it('does not consume a challenge when proof verification fails', async () => {
      await runReplayCase('replay-protection-failed-proof-no-consume', context, (proof) => [
        { proof: { ...proof, payload: FORGED_PAYLOAD }, expected: 'PROOF_INVALID' },
        { proof, expected: 'ACCEPTED' },
      ]);
    });

    it('rejects a proof with a challenge the verifier never issued', async () => {
      await runReplayCase('replay-protection-unknown-challenge', context, (proof) => [
        { proof: forgeUnknownChallenge(proof), expected: 'CHALLENGE_UNKNOWN' },
      ]);
    });
  });
};
