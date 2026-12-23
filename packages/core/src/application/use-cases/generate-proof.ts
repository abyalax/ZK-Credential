import type { Result } from '@zk-credential/shared/src/index.js';
import { err, ok } from '@zk-credential/shared/src/index.js';
import type {
  CredentialId,
  DisclosurePolicy,
  DisclosureRejection,
  HolderPrivateKey,
  Proof,
  ProofRequest,
} from '../../domain/index.js';
import { evaluateDisclosure, narrowKnowledge, satisfiesGpaThreshold } from '../../domain/index.js';
import type { CredentialRepository, DisclosureLedger, ProofEngine } from '../ports/index.js';

/** Holder-side cumulative disclosure control; see `domain/credential/disclosure.ts`. */
export interface DisclosureControl {
  readonly policy: DisclosurePolicy;
  readonly ledger: DisclosureLedger;
}

export interface GenerateProofDeps {
  readonly credentials: CredentialRepository;
  readonly proofEngine: ProofEngine;
  /** Omit to answer every request, which lets a verifier bisect the exact GPA in 9 adaptive requests. */
  readonly disclosure?: DisclosureControl;
}

export interface GenerateProofInput {
  readonly credentialId: CredentialId;
  readonly holderPrivateKey: HolderPrivateKey;
  readonly request: ProofRequest;
}

export type GenerateProofError = 'CREDENTIAL_NOT_FOUND' | 'ATTRIBUTE_BELOW_THRESHOLD' | DisclosureRejection;

/** Holder side: builds a proof for a verifier's request. */
export const makeGenerateProof =
  (deps: GenerateProofDeps) =>
  async (input: GenerateProofInput): Promise<Result<Proof, GenerateProofError>> => {
    const signedCredential = await deps.credentials.findById(input.credentialId);
    if (!signedCredential) return err('CREDENTIAL_NOT_FOUND');

    const { gpaThreshold } = input.request;
    const satisfied = satisfiesGpaThreshold(signedCredential.credential, gpaThreshold);

    if (deps.disclosure) {
      const { policy, ledger } = deps.disclosure;
      // Recorded before proving, so a crash or a refusal below can only over-count what leaked.
      const decision = await ledger.update<Result<number, DisclosureRejection>>(input.credentialId, (knowledge) => {
        const allowed = evaluateDisclosure({ policy, knowledge, threshold: gpaThreshold });
        return allowed.ok ? { next: narrowKnowledge(knowledge, gpaThreshold, satisfied), result: allowed } : { result: allowed };
      });
      if (!decision.ok) return err(decision.error);
    }

    // Fail fast: an unsatisfiable statement can never yield a valid proof.
    if (!satisfied) return err('ATTRIBUTE_BELOW_THRESHOLD');

    const proof = await deps.proofEngine.generate({
      signedCredential,
      holderPrivateKey: input.holderPrivateKey,
      request: input.request,
    });
    return ok(proof);
  };
