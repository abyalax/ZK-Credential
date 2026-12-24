import type { Proof, VerificationPolicy } from '@zk-credential/core/src/domain/index.js';
import { describe, expect, it } from 'vitest';
import { FORGED_PAYLOAD } from './fakes.js';
import type { createHarness } from './harness.js';

type ReplayHarness = ReturnType<typeof createHarness>;

/** Shared replay protections exercised with both fake and real proof engines. */
export const describeReplayRejections = (
  name: string,
  createReplayHarness: () => ReplayHarness,
  policy: VerificationPolicy,
  forgeUnknownChallenge: (proof: Proof) => Proof,
): void => {
  describe(name, () => {
    const presentFresh = async () => {
      const harness = createReplayHarness();
      return { harness, proof: await harness.presentProof(await harness.issueTestCredential()) };
    };

    it('allows a valid proof once and rejects its replay', async () => {
      const { harness, proof } = await presentFresh();

      expect((await harness.verifyCredential({ proof, policy })).ok).toBe(true);
      expect(await harness.verifyCredential({ proof, policy })).toEqual({
        ok: false,
        error: 'CHALLENGE_ALREADY_USED',
      });
    });

    it('does not consume a challenge when proof verification fails', async () => {
      const { harness, proof } = await presentFresh();

      expect(await harness.verifyCredential({ proof: { ...proof, payload: FORGED_PAYLOAD }, policy })).toEqual({
        ok: false,
        error: 'PROOF_INVALID',
      });
      expect((await harness.verifyCredential({ proof, policy })).ok).toBe(true);
    });

    it('rejects a proof with a challenge the verifier never issued', async () => {
      const harness = createReplayHarness();
      const proof = await harness.presentProof(await harness.issueTestCredential());

      expect(await harness.verifyCredential({ proof: forgeUnknownChallenge(proof), policy })).toEqual({
        ok: false,
        error: 'CHALLENGE_UNKNOWN',
      });
    });
  });
};
