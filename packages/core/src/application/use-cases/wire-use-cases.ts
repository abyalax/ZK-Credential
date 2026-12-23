import { type GenerateProofDeps, makeGenerateProof } from './generate-proof.js';
import { makeIssueChallenge } from './issue-challenge.js';
import { makeIssueCredential } from './issue-credential.js';
import { makeVerifyCredential } from './verify-credential.js';

/** Every port the credential use cases need; a composition root or a test harness supplies all of them. */
export type CredentialUseCaseDeps = Parameters<typeof makeIssueCredential>[0] &
  Parameters<typeof makeIssueChallenge>[0] &
  Parameters<typeof makeVerifyCredential>[0] &
  GenerateProofDeps;

/** Binds the credential use cases to one set of ports, so every composition root wires them the same way. */
export const wireCoreUseCases = (deps: CredentialUseCaseDeps) => ({
  issueCredential: makeIssueCredential(deps),
  issueChallenge: makeIssueChallenge(deps),
  generateProof: makeGenerateProof(deps),
  verifyCredential: makeVerifyCredential(deps),
});
