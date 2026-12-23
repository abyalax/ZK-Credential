import type { CredentialSignatureVerifier } from '@zk-credential/core/src/application/index.js';
import { buildEddsa, buildPoseidon } from 'circomlibjs';
import { credentialCommitmentInputs } from './credential-encoding.js';
import { parseIssuerPublicKey, parseIssuerSignature } from './eddsa-credential-signer.js';

/** Off-circuit check of the same EdDSA-Poseidon signature the circuit enforces. */
export const createEddsaCredentialVerifier = async (): Promise<CredentialSignatureVerifier> => {
  const [eddsa, poseidon] = await Promise.all([buildEddsa(), buildPoseidon()]);
  return {
    async verify(signed, issuerPublicKey) {
      try {
        const { R8x, R8y, S } = parseIssuerSignature(signed.signature);
        const [Ax, Ay] = parseIssuerPublicKey(issuerPublicKey);
        const commitment = poseidon(credentialCommitmentInputs(signed.credential));
        return eddsa.verifyPoseidon(commitment, { R8: [eddsa.F.e(R8x), eddsa.F.e(R8y)], S }, [eddsa.F.e(Ax), eddsa.F.e(Ay)]);
      } catch {
        return false;
      }
    },
  };
};
