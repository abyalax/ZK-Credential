import { describe, expect, it } from 'vitest';
import { FORGED_PAYLOAD } from '../support/fakes.js';
import { createHarness, gpa, verifierA } from '../support/harness.js';
import { describeReplayRejections } from '../support/replay-contract.js';

const policy = { verifierId: verifierA, requiredGpaThreshold: gpa(300) };

/** A harness with one credential presented under a fresh challenge. */
const presentFresh = async () => {
  const h = createHarness();
  return { h, proof: await h.presentProof(await h.issueTestCredential()) };
};

describeReplayRejections('replay protection (adversarial)', () => createHarness(), policy);

describe('replay protection (adversarial)', () => {
  it('rejects a proof with a challenge the verifier never issued', async () => {
    const { h, proof } = await presentFresh();
    const forged = {
      ...proof,
      publicSignals: { ...proof.publicSignals, challenge: 'unknown' as never },
    };

    expect(await h.verifyCredential({ proof: forged, policy })).toEqual({
      ok: false,
      error: 'CHALLENGE_UNKNOWN',
    });
  });

  it('does not burn the challenge when the proof is invalid', async () => {
    const { h, proof } = await presentFresh();
    const forged = { ...proof, payload: FORGED_PAYLOAD };

    expect(await h.verifyCredential({ proof: forged, policy })).toEqual({
      ok: false,
      error: 'PROOF_INVALID',
    });
    // The legitimate holder can still use the same challenge afterwards.
    expect((await h.verifyCredential({ proof, policy })).ok).toBe(true);
  });
});
