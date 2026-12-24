import { gpa, verifierA } from './harness.js';

/** Deterministic randomness for reproducible keys and proofs: every byte of the requested size is `byte`. */
export const deterministic = (byte: number) => (size: number) => new Uint8Array(size).fill(byte);

/** The verifier policy of the ZK tests: verifier A and a GPA threshold of 3.00. */
export const zkPolicy = { verifierId: verifierA, requiredGpaThreshold: gpa(300) };
