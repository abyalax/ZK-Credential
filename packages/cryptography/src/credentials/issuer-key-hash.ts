import { buildPoseidon } from 'circomlibjs';
import { parseIssuerPublicKey } from './eddsa-credential-signer.js';

/**
 * `Poseidon(Ax, Ay)` of an issuer's canonical `Ax:Ay` public key: the `issuerKeyHash` public
 * signal of the circuit, and the key under which the on-chain `IssuerRegistry` records trust.
 */
let poseidonPromise: ReturnType<typeof buildPoseidon> | undefined;
export const issuerKeyHash = async (publicKey: string): Promise<bigint> => {
  if (!poseidonPromise) poseidonPromise = buildPoseidon();
  const poseidon = await poseidonPromise;
  const [Ax, Ay] = parseIssuerPublicKey(publicKey);
  return BigInt(poseidon.F.toObject(poseidon([Ax, Ay])));
};
