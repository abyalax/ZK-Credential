import type { Proof } from '@zk-credential/core/src/domain/index.js';
import { gpa, verifierA } from './harness.js';

/** Deterministic randomness for reproducible keys and proofs: every byte of the requested size is `byte`. */
export const deterministic = (byte: number) => (size: number) => new Uint8Array(size).fill(byte);

/** The verifier policy of the ZK tests: verifier A and a GPA threshold of 3.00. */
export const zkPolicy = { verifierId: verifierA, requiredGpaThreshold: gpa(300) };

/** The JSON payload of a proof, as the engine serializes it. */
export interface ZkPayload {
  proof: { pi_a: string[]; pi_b: string[][]; pi_c: string[]; protocol: string; curve: string };
  publicSignals: string[];
}

/** Returns a copy of the proof whose serialized payload is edited by `change`. */
export const withZkPayload = (proof: Proof, change: (payload: ZkPayload) => void): Proof => {
  const payload = JSON.parse(proof.payload) as ZkPayload;
  change(payload);
  return { ...proof, payload: JSON.stringify(payload) as Proof['payload'] };
};
