import { createHarness, gpa, verifierA } from '../support/harness.js';
import { describeReplayRejections } from '../support/replay-contract.js';

const policy = { verifierId: verifierA, requiredGpaThreshold: gpa(300) };

/** A harness with one credential presented under a fresh challenge. */
const presentFresh = async () => {
  const h = createHarness();
  return { h, proof: await h.presentProof(await h.issueTestCredential()) };
};

describeReplayRejections(
  'replay protection (adversarial)',
  () => createHarness(),
  policy,
  (proof) => ({
    ...proof,
    publicSignals: { ...proof.publicSignals, challenge: 'unknown' as never },
  }),
);
