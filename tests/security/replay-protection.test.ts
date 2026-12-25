import { createHarness, gpa, verifierA } from '../support/harness.js';
import { describeReplayRejections } from '../support/replay-contract.js';

const policy = { verifierId: verifierA, requiredGpaThreshold: gpa(300) };

describeReplayRejections(
  'replay protection (adversarial)',
  () => createHarness(),
  policy,
  (proof) => ({
    ...proof,
    publicSignals: { ...proof.publicSignals, challenge: 'unknown' as never },
  }),
);
