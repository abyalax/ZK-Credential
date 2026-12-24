import type { Issuer } from '../issuer/index.js';
import type { ProofRequest, PublicSignals } from './proof.js';

/** Builds the public statement inputs shared by proof generation and verification. */
export const publicSignalsOf = (issuer: Issuer, request: ProofRequest): PublicSignals => ({
  issuerPublicKey: issuer.publicKey,
  gpaThreshold: request.gpaThreshold,
  challenge: request.challenge,
  verifierId: request.verifierId,
});
