import type { NodeId } from '@/domain';

const LABELS: Readonly<Record<string, string>> = {
  'credential.issued': 'simulator.steps.credentialIssued',
  'challenge.issued': 'simulator.steps.challengeIssued',
  'witness.computed': 'simulator.steps.witnessComputed',
  'proof.generated': 'simulator.steps.proofGenerated',
  'presentation.sent': 'simulator.steps.presentationSent',
  'preconditions.checked': 'simulator.steps.preconditionsChecked',
  'issuer.checked': 'simulator.steps.issuerChecked',
  'proof.verified': 'simulator.steps.proofVerified',
  'challenge.consumed': 'simulator.steps.challengeConsumed',
};

export const stepLabel = (step: string): string => LABELS[step] ?? step;

export const NODE_LABEL: Readonly<Record<NodeId, string>> = {
  issuer: 'simulator.nodes.issuer',
  holder: 'simulator.nodes.holder',
  verifier: 'simulator.nodes.verifier',
  contract: 'simulator.nodes.contract',
};
